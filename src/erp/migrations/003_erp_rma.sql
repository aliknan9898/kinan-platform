-- ERP Phase 1: returns / refunds (RMA). Additive and idempotent.
-- Independent of the existing returns collection (kinan_docs coll='returns'), which is untouched.

CREATE TABLE IF NOT EXISTS rma_requests (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                 text NOT NULL,
  rma_type                 text NOT NULL CHECK (rma_type IN ('DAMAGED_DEFECTIVE', 'CHANGE_OF_MIND', 'UNDELIVERED_RTS')),
  item_value_gbp           numeric(14,2) NOT NULL CHECK (item_value_gbp >= 0),
  evidence_urls            text[] NOT NULL DEFAULT '{}'
                           CHECK (cardinality(evidence_urls) <= 20),
  resolution_path          text CHECK (resolution_path IN ('FULL_REFUND', 'PARTIAL_REFUND', 'REPLACEMENT', 'RESHIP',
                                                           'RETURN_TO_WAREHOUSE', 'STORE_CREDIT', 'REJECTED')),
  refund_amount_gbp        numeric(14,2) CHECK (refund_amount_gbp >= 0),
  supplier_dispute_status  text NOT NULL DEFAULT 'NOT_APPLICABLE'
                           CHECK (supplier_dispute_status IN ('NOT_APPLICABLE', 'PENDING', 'OPENED', 'WON', 'LOST', 'WITHDRAWN')),
  status                   text NOT NULL DEFAULT 'OPEN'
                           CHECK (status IN ('OPEN', 'AWAITING_EVIDENCE', 'UNDER_REVIEW', 'APPROVED', 'REJECTED',
                                             'REFUNDED', 'CLOSED')),
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  -- A refunded RMA must state what was refunded and how.
  CONSTRAINT rma_requests_refunded_complete CHECK (
    status <> 'REFUNDED' OR (refund_amount_gbp IS NOT NULL AND resolution_path IN ('FULL_REFUND', 'PARTIAL_REFUND')))
);
-- One active RMA per order and type, so a retried request cannot open a duplicate.
CREATE UNIQUE INDEX IF NOT EXISTS rma_requests_one_open
  ON rma_requests (order_id, rma_type) WHERE status NOT IN ('REJECTED', 'REFUNDED', 'CLOSED');
CREATE INDEX IF NOT EXISTS rma_requests_order ON rma_requests (order_id);
CREATE INDEX IF NOT EXISTS rma_requests_status ON rma_requests (status, created_at);
DROP TRIGGER IF EXISTS rma_requests_touch ON rma_requests;
CREATE TRIGGER rma_requests_touch BEFORE UPDATE ON rma_requests
  FOR EACH ROW EXECUTE FUNCTION erp_touch_updated_at();
