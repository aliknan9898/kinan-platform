-- ERP Phase 3: bill of packaging materials per outbound package (carton/mailer, thank-you card, sticker…).
-- Stock is reserved-checked when the box is packed and decremented when it is dispatched (consumed_at).
-- Additive and idempotent.
CREATE TABLE IF NOT EXISTS outbound_package_materials (
  package_id      uuid NOT NULL REFERENCES outbound_packages (id) ON DELETE RESTRICT,
  sku             text NOT NULL,
  warehouse_code  text NOT NULL,
  qty             integer NOT NULL CHECK (qty > 0),
  unit_cost_usd   numeric(12,4) NOT NULL CHECK (unit_cost_usd >= 0),
  role            text NOT NULL CHECK (role IN ('CARTON', 'INSERT')),
  consumed_at     timestamptz,                       -- set once, when stock is decremented at dispatch
  short_qty       integer NOT NULL DEFAULT 0 CHECK (short_qty >= 0), -- units the stock record did not have at dispatch
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (package_id, sku),
  FOREIGN KEY (sku, warehouse_code) REFERENCES packaging_materials_inventory (sku, warehouse_code) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS outbound_package_materials_unconsumed ON outbound_package_materials (package_id) WHERE consumed_at IS NULL;
