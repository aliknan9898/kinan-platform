-- KINAN global core: provider contracts, availability rules and decisions, affiliate offers, clicks and commission.
-- Additive only. Every table is prefixed kg_. Amounts are integers in millionths of the currency unit (micros), because
-- a percentage commission does not land on whole cents. Rollback: 001_core.down.sql.
CREATE TABLE kg_provider (
  id text PRIMARY KEY CHECK (id ~ '^[a-z][a-z0-9_]{1,39}$'),
  model text NOT NULL CHECK (model IN ('direct', 'affiliate', 'reseller')),
  status text NOT NULL DEFAULT 'disabled' CHECK (status IN ('disabled', 'active', 'suspended')),
  contract_note text,
  contract_confirmed_at timestamptz,
  last_refresh_started_at timestamptz,
  last_refresh_ok_at timestamptz,
  consecutive_failures integer NOT NULL DEFAULT 0 CHECK (consecutive_failures >= 0),
  last_error text,
  version integer NOT NULL DEFAULT 1,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'active' OR contract_confirmed_at IS NOT NULL)
);
INSERT INTO kg_provider (id, model) VALUES ('roamify', 'affiliate');

-- Rules are never edited: a new version closes the previous one, so an old decision can always be explained.
CREATE TABLE kg_rule (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('legal', 'payment', 'tax')),
  product_type text NOT NULL,
  country text NOT NULL CHECK (country = '*' OR country ~ '^[A-Z]{2}$'),
  effect text NOT NULL CHECK (effect IN ('allow', 'deny', 'review')),
  reason text NOT NULL CHECK (length(reason) >= 5),
  source text,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  superseded_at timestamptz
);
CREATE UNIQUE INDEX kg_rule_current ON kg_rule (kind, product_type, country) WHERE superseded_at IS NULL;

CREATE TABLE kg_provider_country (
  provider text NOT NULL REFERENCES kg_provider (id),
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  offered boolean NOT NULL,
  source text NOT NULL,
  confirmed_at timestamptz NOT NULL,
  PRIMARY KEY (provider, country)
);

CREATE TABLE kg_offer (
  id text PRIMARY KEY,
  provider text NOT NULL REFERENCES kg_provider (id),
  provider_ref text NOT NULL,
  product_type text NOT NULL,
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  name text NOT NULL,
  price_micros bigint NOT NULL CHECK (price_micros >= 0),
  validity_days integer CHECK (validity_days > 0),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  link text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  refreshed_at timestamptz NOT NULL,
  UNIQUE (provider, country, provider_ref)
);
CREATE INDEX kg_offer_country ON kg_offer (product_type, country) WHERE active;

-- One row per distinct decision per day, with the rule versions it used; repeats only raise the counter.
CREATE TABLE kg_decision (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fingerprint text NOT NULL,
  day date NOT NULL,
  app text NOT NULL,
  product_type text NOT NULL,
  provider text NOT NULL,
  customer_country text,
  use_country text,
  status text NOT NULL,
  reason text NOT NULL,
  steps jsonb NOT NULL,
  hits bigint NOT NULL DEFAULT 1,
  first_at timestamptz NOT NULL DEFAULT now(),
  last_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (fingerprint, day)
);
CREATE INDEX kg_decision_recent ON kg_decision (last_at DESC);

-- No IP address, account or device is stored with a click.
CREATE TABLE kg_click (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  app text NOT NULL,
  provider text NOT NULL REFERENCES kg_provider (id),
  offer_id text NOT NULL REFERENCES kg_offer (id),
  customer_country text,
  use_country text NOT NULL,
  decision_id bigint NOT NULL REFERENCES kg_decision (id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX kg_click_time ON kg_click (created_at);
CREATE INDEX kg_click_decision ON kg_click (decision_id);

-- A repeated delivery has the same digest and changes nothing. The body itself is not kept.
CREATE TABLE kg_provider_event (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider text NOT NULL REFERENCES kg_provider (id),
  digest text NOT NULL,
  event_type text NOT NULL,
  provider_order_id text,
  outcome text NOT NULL,
  deliveries integer NOT NULL DEFAULT 1,
  received_at timestamptz NOT NULL DEFAULT now(),
  last_delivery_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, digest)
);

CREATE TABLE kg_conversion (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider text NOT NULL REFERENCES kg_provider (id),
  provider_order_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  order_total_micros bigint NOT NULL CHECK (order_total_micros >= 0),
  commission_micros bigint NOT NULL CHECK (commission_micros >= 0),
  commission_rate numeric(9, 4),
  event_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_order_id)
);

-- Append-only. The sum of a conversion's entries is the commission KINAN expects from it.
CREATE TABLE kg_commission_entry (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversion_id bigint NOT NULL REFERENCES kg_conversion (id),
  event_id bigint NOT NULL REFERENCES kg_provider_event (id),
  kind text NOT NULL CHECK (kind IN ('accrual', 'adjustment', 'reversal')),
  amount_micros bigint NOT NULL CHECK (amount_micros <> 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversion_id, event_id)
);
CREATE FUNCTION kg_refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END $$;
CREATE TRIGGER kg_commission_entry_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON kg_commission_entry
  FOR EACH STATEMENT EXECUTE FUNCTION kg_refuse_change();
