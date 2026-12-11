-- Rollback for 006 (owner only). Run before the 005…001 down files.
DROP TABLE IF EXISTS outbound_package_materials;
DELETE FROM erp_schema_migrations WHERE filename = '006_erp_package_materials.sql';
