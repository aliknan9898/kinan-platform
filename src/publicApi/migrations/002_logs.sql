-- Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
-- Proprietary and confidential. See LICENSE.
-- Request log. Bodies are never stored: req/res hold only allow-listed fields (see middleware/requestLog.js).
CREATE TABLE api_request_logs (
  id          bigserial PRIMARY KEY,
  request_id  text NOT NULL UNIQUE,
  partner_id  text REFERENCES api_partners(id),
  key_id      text REFERENCES api_keys(id),
  env         text,
  module      text,
  method      text NOT NULL,
  route       text NOT NULL,
  path        text NOT NULL,
  status      int  NOT NULL,
  error_code  text,
  duration_ms int  NOT NULL,
  ip          text,
  user_agent  text,
  req         jsonb NOT NULL DEFAULT '{}',
  res         jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX api_request_logs_at ON api_request_logs (created_at DESC);
CREATE INDEX api_request_logs_key ON api_request_logs (key_id, created_at DESC);
CREATE INDEX api_request_logs_partner ON api_request_logs (partner_id, created_at DESC);
CREATE INDEX api_request_logs_status ON api_request_logs (status, created_at DESC);
CREATE INDEX api_request_logs_route ON api_request_logs (route, created_at DESC);
