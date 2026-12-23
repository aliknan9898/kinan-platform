-- ERP Phase 1: link orders to consolidation groups and logistics cost. Additive and idempotent.
--
-- IMPORTANT: in the current codebase there is NO relational `orders` table. Orders are JSONB documents in
-- kinan_docs (coll = 'orders', id = 'ord_…'), loaded into memory by src/db.js. ALTER TABLE orders would fail.
--
-- So this migration:
--   (a) creates the side table `order_logistics` (one row per order id), which is what Phase 2 will use; and
--   (b) only if a real `orders` table exists in this schema (future migration off kinan_docs), adds the three
--       requested columns to it with ADD COLUMN IF NOT EXISTS. Today (b) is a no-op.
-- Neither path reads or writes kinan_docs.

CREATE TABLE IF NOT EXISTS order_logistics (
  order_id                      text PRIMARY KEY CHECK (order_id ~ '^[a-z]+_[0-9a-f]{6,64}$'),
  consolidation_group_id        uuid REFERENCES consolidation_groups (id) ON DELETE RESTRICT,
  shipping_paid_gbp             numeric(14,2) NOT NULL DEFAULT 0 CHECK (shipping_paid_gbp >= 0),
  allocated_logistics_cost_gbp  numeric(14,2) CHECK (allocated_logistics_cost_gbp >= 0),
  created_at                    timestamptz NOT NULL DEFAULT now(),
  updated_at                    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_logistics_group ON order_logistics (consolidation_group_id);
DROP TRIGGER IF EXISTS order_logistics_touch ON order_logistics;
CREATE TRIGGER order_logistics_touch BEFORE UPDATE ON order_logistics
  FOR EACH ROW EXECUTE FUNCTION erp_touch_updated_at();

DO $$
BEGIN
  IF to_regclass(format('%I.orders', current_schema())) IS NOT NULL
     AND (SELECT relkind FROM pg_class WHERE oid = to_regclass(format('%I.orders', current_schema()))) IN ('r', 'p') THEN
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS consolidation_group_id uuid;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_paid_gbp numeric(14,2);
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS allocated_logistics_cost_gbp numeric(14,2);
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                    WHERE conname = 'orders_consolidation_group_fk'
                      AND conrelid = to_regclass(format('%I.orders', current_schema()))) THEN
      -- NOT VALID: no full-table scan or long lock on a large existing table; new rows are still checked.
      ALTER TABLE orders ADD CONSTRAINT orders_consolidation_group_fk
        FOREIGN KEY (consolidation_group_id) REFERENCES consolidation_groups (id) ON DELETE RESTRICT NOT VALID;
    END IF;
    CREATE INDEX IF NOT EXISTS orders_consolidation_group ON orders (consolidation_group_id);
  END IF;
END;
$$;
