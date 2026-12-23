-- Rollback for 004 (owner only). Run before 003/002/001 down files.
-- Drops the order_logistics side table. If a relational `orders` table exists, removes only the columns 004 added.
DROP TABLE IF EXISTS order_logistics;
DO $$
BEGIN
  IF to_regclass(format('%I.orders', current_schema())) IS NOT NULL THEN
    ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_consolidation_group_fk;
    DROP INDEX IF EXISTS orders_consolidation_group;
    ALTER TABLE orders DROP COLUMN IF EXISTS allocated_logistics_cost_gbp;
    ALTER TABLE orders DROP COLUMN IF EXISTS shipping_paid_gbp;
    ALTER TABLE orders DROP COLUMN IF EXISTS consolidation_group_id;
  END IF;
END;
$$;
DELETE FROM erp_schema_migrations WHERE filename = '004_erp_order_logistics.sql';
