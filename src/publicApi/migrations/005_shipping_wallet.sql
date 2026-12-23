-- Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
-- Proprietary and confidential. See LICENSE.
-- Shipping providers are rows; the adapter column names the code that talks to the carrier.
CREATE TABLE shipping_providers (
  id               text PRIMARY KEY,
  name             text NOT NULL,
  adapter          text NOT NULL,                  -- see providers/shipping/registry.js
  env              text NOT NULL CHECK (env IN ('sandbox','live')),
  enabled          boolean NOT NULL DEFAULT false,
  priority         int NOT NULL DEFAULT 100,
  markup_pct       numeric(6,2) CHECK (markup_pct IS NULL OR markup_pct BETWEEN 0 AND 500), -- NULL: the general shipping markup
  countries        jsonb NOT NULL DEFAULT '[]',     -- empty: every destination
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE api_shipping_quotes (
  id         text PRIMARY KEY,
  partner_id text NOT NULL REFERENCES api_partners(id),
  env        text NOT NULL CHECK (env IN ('sandbox','live')),
  request    jsonb NOT NULL,                        -- destination country/city/postal code, parcels, goods; no names or streets
  options    jsonb NOT NULL,                        -- includes cost_minor, which is never returned by the API
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX api_shipping_quotes_partner ON api_shipping_quotes (partner_id, created_at DESC);

-- What the public API knows about an order beyond the shared partner_order row
CREATE TABLE api_order_links (
  order_id          text PRIMARY KEY REFERENCES partner_order(id),
  partner_id        text NOT NULL REFERENCES api_partners(id),
  key_id            text NOT NULL REFERENCES api_keys(id),
  env               text NOT NULL,
  source            text NOT NULL CHECK (source IN ('direct','warehouse')),
  payment_method    text NOT NULL CHECK (payment_method IN ('wallet','invoice')),
  shipping_quote_id text NOT NULL REFERENCES api_shipping_quotes(id),
  shipping_option   jsonb NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX api_order_links_partner ON api_order_links (partner_id, env, created_at DESC);

CREATE TABLE api_shipments (
  id              text PRIMARY KEY,
  partner_id      text NOT NULL REFERENCES api_partners(id),
  env             text NOT NULL CHECK (env IN ('sandbox','live')),
  order_id        text NOT NULL REFERENCES partner_order(id),
  provider_id     text NOT NULL REFERENCES shipping_providers(id),
  carrier         text NOT NULL,
  service         text NOT NULL,
  incoterm        text NOT NULL CHECK (incoterm IN ('DDP','DDU')),
  tracking_number text NOT NULL UNIQUE,
  tracking_url    text,
  state           text NOT NULL DEFAULT 'label_created' CHECK (state IN ('label_created','in_transit','out_for_delivery','delivered','exception','voided')),
  events          jsonb NOT NULL DEFAULT '[]',
  parcels         jsonb NOT NULL,
  label           jsonb NOT NULL,                   -- encrypted: a label shows the recipient's address
  version         int NOT NULL DEFAULT 1,
  shipped_at      timestamptz,
  delivered_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX api_shipments_one_open ON api_shipments (order_id) WHERE state <> 'voided';
CREATE INDEX api_shipments_partner ON api_shipments (partner_id, env, created_at DESC);

-- Wallet: append-only ledger. The balance is the last balance_after_minor of (partner, env, currency).
CREATE TABLE api_wallet_entries (
  id                  bigserial PRIMARY KEY,
  partner_id          text NOT NULL REFERENCES api_partners(id),
  env                 text NOT NULL CHECK (env IN ('sandbox','live')),
  currency            char(3) NOT NULL DEFAULT 'EUR',
  type                text NOT NULL CHECK (type IN ('topup','order','refund','fee','adjustment')),
  amount_minor        bigint NOT NULL CHECK (amount_minor <> 0),
  balance_after_minor bigint NOT NULL CHECK (balance_after_minor >= 0),
  reference           text NOT NULL,
  description         text NOT NULL DEFAULT '',
  created_by          text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (partner_id, env, type, reference),
  CHECK (type NOT IN ('topup','refund') OR amount_minor > 0),
  CHECK (type NOT IN ('order','fee') OR amount_minor < 0)
);
CREATE INDEX api_wallet_entries_partner ON api_wallet_entries (partner_id, env, currency, id DESC);
CREATE FUNCTION api_wallet_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'api_wallet_entries is append-only: write a correcting entry instead';
END $$;
CREATE TRIGGER api_wallet_no_change BEFORE UPDATE OR DELETE ON api_wallet_entries FOR EACH ROW EXECUTE FUNCTION api_wallet_append_only();

CREATE TABLE api_reels (
  id           text PRIMARY KEY,
  partner_id   text NOT NULL REFERENCES api_partners(id),
  env          text NOT NULL CHECK (env IN ('sandbox','live')),
  product_id   text NOT NULL,
  title        text NOT NULL,
  template     text NOT NULL,
  locale       text NOT NULL,
  scenes       jsonb NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX api_reels_partner ON api_reels (partner_id, env, created_at DESC, id DESC);
