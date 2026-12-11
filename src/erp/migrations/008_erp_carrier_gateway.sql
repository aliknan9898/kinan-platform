-- ERP Phase 5: carrier gateway (SFC primary, 4PX fallback) and warehouse webhooks.
-- carrier_requests: one row per outbound call (ASN or consolidated DDP order), claimed before the HTTP call and closed
--   after it, so a retry or a second worker never submits the same thing twice. MOCK and LIVE rows are kept apart:
--   a mock acceptance on staging never counts as a live order. The recipient is NOT stored here (privacy): it stays in
--   the order documents and is only sent to the carrier.
-- warehouse_webhook_events: one row per carrier event id, written in the same transaction as its effects, so a
--   re-delivered webhook can never post to ledger_entries twice.
-- Additive and idempotent.
CREATE TABLE IF NOT EXISTS carrier_requests (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key         text NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 4 AND 200),
  kind                    text NOT NULL CHECK (kind IN ('ASN', 'DDP_ORDER')),
  carrier_code            text NOT NULL CHECK (carrier_code IN ('SFC', '4PX')),
  mode                    text NOT NULL CHECK (mode IN ('MOCK', 'LIVE')),
  consolidation_group_id  uuid REFERENCES consolidation_groups (id) ON DELETE RESTRICT,
  cn_tracking_no          text,
  request_sha256          char(64) NOT NULL CHECK (request_sha256 ~ '^[0-9a-f]{64}$'),
  request_summary         jsonb NOT NULL DEFAULT '{}'::jsonb,
  status                  text NOT NULL DEFAULT 'SUBMITTING' CHECK (status IN ('SUBMITTING', 'ACCEPTED', 'FAILED')),
  carrier_reference       text,
  response                jsonb,
  error                   text,
  attempts                integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'ACCEPTED' OR carrier_reference IS NOT NULL),
  CHECK (kind <> 'DDP_ORDER' OR consolidation_group_id IS NOT NULL),
  CHECK (kind <> 'ASN' OR cn_tracking_no IS NOT NULL)
);
DROP TRIGGER IF EXISTS carrier_requests_touch ON carrier_requests;
CREATE TRIGGER carrier_requests_touch BEFORE UPDATE ON carrier_requests FOR EACH ROW EXECUTE FUNCTION erp_touch_updated_at();
-- At most one accepted DDP order per group and mode.
CREATE UNIQUE INDEX IF NOT EXISTS carrier_requests_one_ddp ON carrier_requests (consolidation_group_id, mode)
  WHERE kind = 'DDP_ORDER' AND status = 'ACCEPTED';
CREATE INDEX IF NOT EXISTS carrier_requests_group ON carrier_requests (consolidation_group_id) WHERE consolidation_group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS carrier_requests_parcel ON carrier_requests (cn_tracking_no) WHERE cn_tracking_no IS NOT NULL;

CREATE TABLE IF NOT EXISTS warehouse_webhook_events (
  event_id        text PRIMARY KEY CHECK (event_id ~ '^[A-Za-z0-9._:-]{6,128}$'),
  carrier_code    text NOT NULL CHECK (carrier_code IN ('SFC', '4PX')),
  event_type      text NOT NULL CHECK (event_type IN ('PARCEL_ARRIVED', 'PACKAGE_DISPATCHED')),
  mode            text NOT NULL CHECK (mode IN ('MOCK', 'LIVE')),
  payload_sha256  char(64) NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  payload         jsonb NOT NULL,
  result          jsonb,
  received_at     timestamptz NOT NULL DEFAULT now()
);
