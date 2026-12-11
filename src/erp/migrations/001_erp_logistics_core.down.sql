-- Rollback for 001 (owner only, after confirming there are no live rows). Run 004, 003 and 002 down files first
-- (their tables reference consolidation_groups). Drops ERP logistics tables only; kinan_docs is untouched.
DROP TABLE IF EXISTS outbound_packages, inbound_supplier_parcels, consolidation_groups,
  packaging_materials_inventory, shipping_rate_cards, erp_schema_migrations;
DROP FUNCTION IF EXISTS erp_touch_updated_at();
