-- ERP Phase 2b: treasury guardrails and order profitability. Additive and idempotent.

-- One auto-pay decision per order before any supplier money is spent. AUTO_APPROVED rows count against the daily
-- auto-spend cap; PENDING_OWNER_APPROVAL rows wait for the owner (APPROVED / REJECTED).
CREATE TABLE IF NOT EXISTS procurement_approvals (
  order_id      text PRIMARY KEY,
  amount_cnh    numeric(14,4) NOT NULL CHECK (amount_cnh > 0),
  order_gbp     numeric(14,2) NOT NULL CHECK (order_gbp >= 0),
  status        text NOT NULL CHECK (status IN ('AUTO_APPROVED', 'PENDING_OWNER_APPROVAL', 'APPROVED', 'REJECTED')),
  reasons       text[] NOT NULL DEFAULT '{}',
  decided_by    text,
  decided_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT procurement_approvals_decided CHECK (status NOT IN ('APPROVED', 'REJECTED') OR (decided_by IS NOT NULL AND decided_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS procurement_approvals_status_time ON procurement_approvals (status, created_at);
DROP TRIGGER IF EXISTS procurement_approvals_touch ON procurement_approvals;
CREATE TRIGGER procurement_approvals_touch BEFORE UPDATE ON procurement_approvals
  FOR EACH ROW EXECUTE FUNCTION erp_touch_updated_at();

-- Net profit per order in GBP, from the ledger plus the order's share of its consolidated box.
--   revenue        = SALES_REVENUE + SHIPPING_COLLECTED (credits − debits, so refunds/reversals net off)
--   stripe_fees    = STRIPE_FEES (debits − credits)
--   cogs           = COGS_SUPPLIER (debits − credits)
--   logistics      = order_logistics.allocated_logistics_cost_gbp (box cost split by weight; NULL until packed)
--   net_profit     = revenue − stripe_fees − cogs − logistics
-- Treasury FX gains/losses are company-level and are not allocated to orders.
CREATE OR REPLACE VIEW erp_order_profitability AS
WITH per_order AS (
  SELECT order_id,
         SUM(CASE WHEN account_code IN ('SALES_REVENUE', 'SHIPPING_COLLECTED')
                  THEN CASE WHEN entry_type = 'CREDIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS revenue_gbp,
         SUM(CASE WHEN account_code = 'SHIPPING_COLLECTED'
                  THEN CASE WHEN entry_type = 'CREDIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS shipping_collected_gbp,
         SUM(CASE WHEN account_code = 'STRIPE_FEES'
                  THEN CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS stripe_fees_gbp,
         SUM(CASE WHEN account_code = 'COGS_SUPPLIER'
                  THEN CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS cogs_gbp,
         MIN(created_at) AS first_posted_at
    FROM ledger_entries
   WHERE order_id IS NOT NULL
   GROUP BY order_id
)
SELECT p.order_id,
       p.revenue_gbp,
       p.shipping_collected_gbp,
       p.stripe_fees_gbp,
       p.cogs_gbp,
       COALESCE(ol.allocated_logistics_cost_gbp, 0)                       AS logistics_gbp,
       (ol.allocated_logistics_cost_gbp IS NULL)                          AS logistics_pending,
       p.revenue_gbp - p.stripe_fees_gbp - p.cogs_gbp - COALESCE(ol.allocated_logistics_cost_gbp, 0) AS net_profit_gbp,
       CASE WHEN p.revenue_gbp > 0
            THEN round((p.revenue_gbp - p.stripe_fees_gbp - p.cogs_gbp - COALESCE(ol.allocated_logistics_cost_gbp, 0)) * 100 / p.revenue_gbp, 2)
       END                                                                AS net_margin_pct,
       p.first_posted_at
  FROM per_order p
  LEFT JOIN order_logistics ol ON ol.order_id = p.order_id;
