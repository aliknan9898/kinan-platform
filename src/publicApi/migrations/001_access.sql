-- Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
-- Proprietary and confidential. See LICENSE.
-- Public API v1: partners, keys, replay protection, rate/quota counters and runtime configuration. Additive only.
-- A partner owns one store of the existing partner engine (document store ids, hence no foreign key on org_id/store_id).
CREATE TABLE api_partners (
  id            text PRIMARY KEY,
  name          text NOT NULL,
  contact_email text,
  country       char(2),
  notes         text,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deleted')),
  org_id        text NOT NULL,
  store_id      text NOT NULL UNIQUE,
  suite_code    text NOT NULL UNIQUE,
  markup_pct    numeric(6,2) CHECK (markup_pct IS NULL OR markup_pct BETWEEN 0 AND 500),
  created_by    text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE api_keys (
  id                text PRIMARY KEY,
  partner_id        text NOT NULL REFERENCES api_partners(id),
  env               text NOT NULL CHECK (env IN ('sandbox','live')),
  label             text NOT NULL DEFAULT '',
  key_prefix        text NOT NULL,
  key_hash          text NOT NULL UNIQUE,          -- SHA-256; the key itself is shown once
  secret_enc        jsonb,                         -- AES-256-GCM; HMAC checks need the original secret; removed on delete
  scopes            jsonb NOT NULL,
  status            text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deleted')),
  rate_per_min      int  NOT NULL CHECK (rate_per_min BETWEEN 1 AND 100000),
  daily_quota       int  NOT NULL CHECK (daily_quota BETWEEN 1 AND 100000000),
  ip_allowlist      jsonb NOT NULL DEFAULT '[]',
  expires_at        timestamptz,
  last_used_at      timestamptz,
  secret_rotated_at timestamptz,
  created_by        text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (status = 'deleted' OR secret_enc IS NOT NULL)
);
CREATE INDEX api_keys_partner ON api_keys (partner_id, status);

CREATE TABLE api_request_nonces (
  key_id  text NOT NULL REFERENCES api_keys(id),
  nonce   text NOT NULL,
  seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (key_id, nonce)
);
CREATE INDEX api_request_nonces_seen ON api_request_nonces (seen_at);

CREATE TABLE api_rate_counters (
  key_id       text PRIMARY KEY REFERENCES api_keys(id),
  window_start timestamptz NOT NULL,
  used         int NOT NULL
);

CREATE TABLE api_usage_daily (
  key_id   text NOT NULL REFERENCES api_keys(id),
  day      date NOT NULL,
  requests int  NOT NULL DEFAULT 0,
  PRIMARY KEY (key_id, day)
);

CREATE TABLE api_service_configs (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  version    int NOT NULL DEFAULT 1,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
