-- Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
-- Proprietary and confidential. See LICENSE.
-- Background jobs (import, sync, AI clean-up) and the partner's own imported products.
CREATE TABLE api_jobs (
  id           text PRIMARY KEY,
  partner_id   text NOT NULL REFERENCES api_partners(id),
  env          text NOT NULL CHECK (env IN ('sandbox','live')),
  type         text NOT NULL CHECK (type IN ('products.import','products.sync','products.process')),
  state        text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','running','done','failed')),
  input        jsonb NOT NULL,                    -- list of items to handle
  results      jsonb NOT NULL DEFAULT '[]',       -- one result per handled item
  total        int NOT NULL,
  succeeded    int NOT NULL DEFAULT 0,
  failed       int NOT NULL DEFAULT 0,
  attempts     int NOT NULL DEFAULT 0,
  error        text,
  lease_until  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz
);
CREATE INDEX api_jobs_due ON api_jobs (created_at) WHERE state IN ('queued','running');
CREATE INDEX api_jobs_partner ON api_jobs (partner_id, env, created_at DESC);

CREATE TABLE api_partner_products (
  id           text PRIMARY KEY,
  partner_id   text NOT NULL REFERENCES api_partners(id),
  env          text NOT NULL CHECK (env IN ('sandbox','live')),
  source       text NOT NULL,
  source_ref   text NOT NULL,
  source_url   text,
  external_id  text,                              -- the partner's own id for the product
  title        text NOT NULL,
  description  text NOT NULL DEFAULT '',
  original     jsonb NOT NULL,                    -- supplier title/description before AI clean-up
  translations jsonb NOT NULL DEFAULT '{}',
  keywords     jsonb NOT NULL DEFAULT '[]',
  images       jsonb NOT NULL DEFAULT '[]',
  variants     jsonb NOT NULL,                    -- includes cost_minor (EUR cents), which is never returned by the API
  category     text,
  weight_grams int,
  status       text NOT NULL DEFAULT 'active' CHECK (status IN ('active','unavailable')),
  ai_state     text NOT NULL DEFAULT 'none' CHECK (ai_state IN ('none','queued','done','failed')),
  version      int NOT NULL DEFAULT 1,
  synced_at    timestamptz NOT NULL DEFAULT now(),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (partner_id, env, source, source_ref)
);
CREATE INDEX api_partner_products_list ON api_partner_products (partner_id, env, created_at DESC, id DESC);
