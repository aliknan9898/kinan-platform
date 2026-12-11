-- ERP Phase 6: automated reverse logistics (RMA), supplier disputes, UK/EU local return hub stock, carrier tracking
-- events (failed delivery / pickup / return to sender). Additive; constraints are widened, never narrowed.
ALTER TABLE rma_requests
  ADD COLUMN IF NOT EXISTS rma_code              text,
  ADD COLUMN IF NOT EXISTS customer_id           text,
  ADD COLUMN IF NOT EXISTS line_refs             text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS item_value_order      numeric(14,2) CHECK (item_value_order >= 0),   -- in the order (sale) currency
  ADD COLUMN IF NOT EXISTS order_currency        char(3),
  ADD COLUMN IF NOT EXISTS destination_country   char(2),
  ADD COLUMN IF NOT EXISTS delivered_at          timestamptz,
  ADD COLUMN IF NOT EXISTS offers                jsonb,
  ADD COLUMN IF NOT EXISTS return_hub            text,
  ADD COLUMN IF NOT EXISTS return_label_ref      text,
  ADD COLUMN IF NOT EXISTS inspection_condition  text CHECK (inspection_condition IN ('RESELLABLE', 'REFURBISH', 'WRITE_OFF')),
  ADD COLUMN IF NOT EXISTS stripe_refund_id      text,
  ADD COLUMN IF NOT EXISTS refund_amount_order   numeric(14,2) CHECK (refund_amount_order >= 0),
  ADD COLUMN IF NOT EXISTS store_credit_amount   numeric(14,2) CHECK (store_credit_amount >= 0),
  ADD COLUMN IF NOT EXISTS replacement_order_id  text,
  ADD COLUMN IF NOT EXISTS tracking_no           text,
  ADD COLUMN IF NOT EXISTS carrier_status        text,
  ADD COLUMN IF NOT EXISTS customer_alerted_at   timestamptz,
  ADD COLUMN IF NOT EXISTS pickup_deadline       timestamptz,
  ADD COLUMN IF NOT EXISTS decided_by            text,
  ADD COLUMN IF NOT EXISTS decided_at            timestamptz,
  ADD COLUMN IF NOT EXISTS note                  text CHECK (length(note) <= 1000);
CREATE UNIQUE INDEX IF NOT EXISTS rma_requests_code ON rma_requests (rma_code) WHERE rma_code IS NOT NULL;
ALTER TABLE rma_requests DROP CONSTRAINT IF EXISTS rma_requests_resolution_path_check;
ALTER TABLE rma_requests ADD CONSTRAINT rma_requests_resolution_path_check CHECK (resolution_path IN (
  'FULL_REFUND', 'PARTIAL_REFUND', 'REPLACEMENT', 'RESHIP', 'RETURN_TO_WAREHOUSE', 'STORE_CREDIT', 'REJECTED',
  'RETURN_TO_LOCAL_HUB', 'RESCHEDULE_DELIVERY'));
ALTER TABLE rma_requests DROP CONSTRAINT IF EXISTS rma_requests_status_check;
ALTER TABLE rma_requests ADD CONSTRAINT rma_requests_status_check CHECK (status IN (
  'OPEN', 'AWAITING_EVIDENCE', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'REFUNDED', 'CLOSED',
  'OFFERED', 'AWAITING_RETURN', 'RESOLVED'));
DROP INDEX IF EXISTS rma_requests_one_open;
CREATE UNIQUE INDEX IF NOT EXISTS rma_requests_one_open
  ON rma_requests (order_id, rma_type) WHERE status NOT IN ('REJECTED', 'REFUNDED', 'CLOSED', 'RESOLVED');

-- A defect claim against the China supplier (TaoWorld / Taobao / 1688), opened when a DAMAGED_DEFECTIVE RMA is approved.
CREATE TABLE IF NOT EXISTS supplier_disputes (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rma_id             uuid NOT NULL UNIQUE REFERENCES rma_requests (id) ON DELETE RESTRICT,
  order_id           text NOT NULL,
  supplier_platform  text NOT NULL CHECK (supplier_platform IN ('TAOWORLD', 'TAOBAO', '1688', 'UNKNOWN')),
  cn_tracking_no     text,
  claim_amount_cnh   numeric(14,4) CHECK (claim_amount_cnh >= 0),
  evidence_urls      text[] NOT NULL DEFAULT '{}',
  status             text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'SUBMITTED', 'WON', 'LOST', 'WITHDRAWN')),
  notes              text CHECK (length(notes) <= 2000),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS supplier_disputes_touch ON supplier_disputes;
CREATE TRIGGER supplier_disputes_touch BEFORE UPDATE ON supplier_disputes FOR EACH ROW EXECUTE FUNCTION erp_touch_updated_at();

-- Returned or uncollected goods held at the UK / EU local return hub (never shipped back to China).
CREATE TABLE IF NOT EXISTS local_hub_inventory (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rma_id        uuid NOT NULL REFERENCES rma_requests (id) ON DELETE RESTRICT,
  order_id      text NOT NULL,
  hub_code      text NOT NULL CHECK (hub_code ~ '^[A-Z0-9-]{2,40}$'),
  listing_id    text,
  line_ref      text,
  title         text,
  qty           integer NOT NULL CHECK (qty > 0),
  condition     text NOT NULL CHECK (condition IN ('RESELLABLE', 'REFURBISH', 'WRITE_OFF')),
  status        text NOT NULL CHECK (status IN ('IN_STOCK', 'REFURBISHING', 'WRITTEN_OFF', 'SOLD')),
  received_at   timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (rma_id, line_ref)
);
CREATE INDEX IF NOT EXISTS local_hub_inventory_stock ON local_hub_inventory (hub_code, status);
DROP TRIGGER IF EXISTS local_hub_inventory_touch ON local_hub_inventory;
CREATE TRIGGER local_hub_inventory_touch BEFORE UPDATE ON local_hub_inventory FOR EACH ROW EXECUTE FUNCTION erp_touch_updated_at();

-- Last-mile tracking events of outbound packages, once each (event id from the carrier / tracking provider).
CREATE TABLE IF NOT EXISTS carrier_tracking_events (
  event_id      text PRIMARY KEY CHECK (event_id ~ '^[A-Za-z0-9._:-]{6,128}$'),
  tracking_no   text NOT NULL,
  status        text NOT NULL CHECK (status IN ('IN_TRANSIT', 'FAILED_DELIVERY', 'AVAILABLE_FOR_PICKUP', 'RETURNED_TO_SENDER', 'DELIVERED')),
  occurred_at   timestamptz NOT NULL,
  location      text,
  received_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS carrier_tracking_events_tracking ON carrier_tracking_events (tracking_no, occurred_at);

ALTER TABLE warehouse_webhook_events DROP CONSTRAINT IF EXISTS warehouse_webhook_events_event_type_check;
ALTER TABLE warehouse_webhook_events ADD CONSTRAINT warehouse_webhook_events_event_type_check
  CHECK (event_type IN ('PARCEL_ARRIVED', 'PACKAGE_DISPATCHED', 'TRACKING_UPDATE'));

-- Net profitability: refunds, partial refunds and store credit (incl. its goodwill top-up) reduce net profit.
-- A separate view, so the 007 view (pre-returns) stays untouched and every migration file remains re-runnable.
-- Same columns as erp_order_profitability (net_profit_gbp / net_margin_pct net of returns), plus returns_gbp.
DROP VIEW IF EXISTS erp_order_net_profitability;
CREATE VIEW erp_order_net_profitability AS
WITH per_order AS (
  SELECT order_id,
         SUM(CASE WHEN account_code IN ('SALES_REVENUE', 'SHIPPING_COLLECTED', 'SHIPPING_COST_RECOVERY', 'SHIPPING_MARGIN')
                  THEN CASE WHEN entry_type = 'CREDIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS revenue_gbp,
         SUM(CASE WHEN account_code IN ('SHIPPING_COLLECTED', 'SHIPPING_COST_RECOVERY', 'SHIPPING_MARGIN')
                  THEN CASE WHEN entry_type = 'CREDIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS shipping_collected_gbp,
         SUM(CASE WHEN account_code = 'STRIPE_FEES'
                  THEN CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS stripe_fees_gbp,
         SUM(CASE WHEN account_code = 'COGS_SUPPLIER'
                  THEN CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS cogs_gbp,
         SUM(CASE WHEN account_code IN ('SALES_RETURNS_ALLOWANCES', 'RETURNS_GOODWILL_EXPENSE')
                  THEN CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS returns_gbp,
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
       p.revenue_gbp - p.stripe_fees_gbp - p.cogs_gbp - COALESCE(ol.allocated_logistics_cost_gbp, 0) - p.returns_gbp AS net_profit_gbp,
       CASE WHEN p.revenue_gbp > 0
            THEN round((p.revenue_gbp - p.stripe_fees_gbp - p.cogs_gbp - COALESCE(ol.allocated_logistics_cost_gbp, 0) - p.returns_gbp) * 100 / p.revenue_gbp, 2)
       END                                                                AS net_margin_pct,
       p.first_posted_at,
       p.returns_gbp
  FROM per_order p
  LEFT JOIN order_logistics ol ON ol.order_id = p.order_id;
