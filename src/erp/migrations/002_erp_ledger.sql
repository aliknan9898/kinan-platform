-- ERP Phase 1: double-entry general ledger in base currency GBP.
-- Additive and idempotent. Independent of the existing seller ledger (kinan_docs coll='ledger'), which is untouched.
--
-- Guarantees enforced by the database (not only by application code):
--   * every transaction_group_id balances: SUM(DEBIT amount_gbp) = SUM(CREDIT amount_gbp), with at least 2 lines;
--     checked at COMMIT (deferred constraint trigger), so all lines of a group must be inserted in one transaction;
--   * entries are append-only: UPDATE and DELETE are rejected. Corrections are posted as reversing entries.

CREATE TABLE IF NOT EXISTS ledger_entries (
  id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transaction_group_id    uuid NOT NULL,
  order_id                text,
  consolidation_group_id  uuid REFERENCES consolidation_groups (id) ON DELETE RESTRICT,
  account_code            text NOT NULL CHECK (account_code ~ '^[A-Z0-9][A-Z0-9_.:-]{1,63}$'),
  entry_type              text NOT NULL CHECK (entry_type IN ('DEBIT', 'CREDIT')),
  original_currency       char(3) NOT NULL CHECK (original_currency ~ '^[A-Z]{3}$'),
  original_amount         numeric(18,4) NOT NULL CHECK (original_amount > 0),
  fx_rate_to_gbp          numeric(18,8) NOT NULL CHECK (fx_rate_to_gbp > 0),
  amount_gbp              numeric(14,2) NOT NULL CHECK (amount_gbp > 0),
  description             text NOT NULL CHECK (length(description) BETWEEN 1 AND 500),
  created_at              timestamptz NOT NULL DEFAULT now(),
  -- A GBP line must carry rate 1 and the same amount.
  CONSTRAINT ledger_entries_gbp_identity CHECK (
    original_currency <> 'GBP' OR (fx_rate_to_gbp = 1 AND amount_gbp = round(original_amount, 2)))
);
CREATE INDEX IF NOT EXISTS ledger_entries_group ON ledger_entries (transaction_group_id);
CREATE INDEX IF NOT EXISTS ledger_entries_order ON ledger_entries (order_id) WHERE order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ledger_entries_consolidation ON ledger_entries (consolidation_group_id) WHERE consolidation_group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ledger_entries_account_time ON ledger_entries (account_code, created_at);

-- Balance check, run once per inserted row at COMMIT time.
CREATE OR REPLACE FUNCTION ledger_entries_check_balance() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  debit_total  numeric;
  credit_total numeric;
  line_count   integer;
BEGIN
  SELECT COALESCE(SUM(amount_gbp) FILTER (WHERE entry_type = 'DEBIT'), 0),
         COALESCE(SUM(amount_gbp) FILTER (WHERE entry_type = 'CREDIT'), 0),
         COUNT(*)
    INTO debit_total, credit_total, line_count
    FROM ledger_entries
   WHERE transaction_group_id = NEW.transaction_group_id;
  IF line_count < 2 OR debit_total <> credit_total THEN
    RAISE EXCEPTION 'ledger transaction % is unbalanced (debits % GBP, credits % GBP, % lines)',
      NEW.transaction_group_id, debit_total, credit_total, line_count
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS ledger_entries_balanced ON ledger_entries;
CREATE CONSTRAINT TRIGGER ledger_entries_balanced AFTER INSERT ON ledger_entries
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ledger_entries_check_balance();

-- Append-only.
CREATE OR REPLACE FUNCTION ledger_entries_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'ledger_entries is append-only: post a reversing transaction instead of % ', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
DROP TRIGGER IF EXISTS ledger_entries_no_update ON ledger_entries;
CREATE TRIGGER ledger_entries_no_update BEFORE UPDATE OR DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION ledger_entries_append_only();
DROP TRIGGER IF EXISTS ledger_entries_no_truncate ON ledger_entries;
CREATE TRIGGER ledger_entries_no_truncate BEFORE TRUNCATE ON ledger_entries
  FOR EACH STATEMENT EXECUTE FUNCTION ledger_entries_append_only();
