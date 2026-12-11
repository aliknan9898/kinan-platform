-- Rollback for 009 (owner only). Run before the 008…001 down files. Drops the net-profitability view and restores the constraints;
-- RMA rows using the new statuses/paths must be closed or deleted first or the constraints will refuse.
DROP VIEW IF EXISTS erp_order_net_profitability;
ALTER TABLE warehouse_webhook_events DROP CONSTRAINT IF EXISTS warehouse_webhook_events_event_type_check;
ALTER TABLE warehouse_webhook_events ADD CONSTRAINT warehouse_webhook_events_event_type_check CHECK (event_type IN ('PARCEL_ARRIVED', 'PACKAGE_DISPATCHED'));
DROP TABLE IF EXISTS carrier_tracking_events;
DROP TABLE IF EXISTS local_hub_inventory;
DROP TABLE IF EXISTS supplier_disputes;
DROP INDEX IF EXISTS rma_requests_one_open;
CREATE UNIQUE INDEX IF NOT EXISTS rma_requests_one_open ON rma_requests (order_id, rma_type) WHERE status NOT IN ('REJECTED', 'REFUNDED', 'CLOSED');
ALTER TABLE rma_requests DROP CONSTRAINT IF EXISTS rma_requests_status_check;
ALTER TABLE rma_requests ADD CONSTRAINT rma_requests_status_check CHECK (status IN ('OPEN', 'AWAITING_EVIDENCE', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'REFUNDED', 'CLOSED'));
ALTER TABLE rma_requests DROP CONSTRAINT IF EXISTS rma_requests_resolution_path_check;
ALTER TABLE rma_requests ADD CONSTRAINT rma_requests_resolution_path_check CHECK (resolution_path IN ('FULL_REFUND', 'PARTIAL_REFUND', 'REPLACEMENT', 'RESHIP', 'RETURN_TO_WAREHOUSE', 'STORE_CREDIT', 'REJECTED'));
DROP INDEX IF EXISTS rma_requests_code;
ALTER TABLE rma_requests
  DROP COLUMN IF EXISTS rma_code, DROP COLUMN IF EXISTS customer_id, DROP COLUMN IF EXISTS line_refs, DROP COLUMN IF EXISTS item_value_order,
  DROP COLUMN IF EXISTS order_currency, DROP COLUMN IF EXISTS destination_country, DROP COLUMN IF EXISTS delivered_at, DROP COLUMN IF EXISTS offers,
  DROP COLUMN IF EXISTS return_hub, DROP COLUMN IF EXISTS return_label_ref, DROP COLUMN IF EXISTS inspection_condition, DROP COLUMN IF EXISTS stripe_refund_id,
  DROP COLUMN IF EXISTS refund_amount_order, DROP COLUMN IF EXISTS store_credit_amount, DROP COLUMN IF EXISTS replacement_order_id, DROP COLUMN IF EXISTS tracking_no,
  DROP COLUMN IF EXISTS carrier_status, DROP COLUMN IF EXISTS customer_alerted_at, DROP COLUMN IF EXISTS pickup_deadline, DROP COLUMN IF EXISTS decided_by,
  DROP COLUMN IF EXISTS decided_at, DROP COLUMN IF EXISTS note;
DELETE FROM erp_schema_migrations WHERE filename = '009_erp_rma_engine.sql';
