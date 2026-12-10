-- Rollback for 008 (owner only). Run before the 007…001 down files.
DROP TABLE IF EXISTS warehouse_webhook_events;
DROP TABLE IF EXISTS carrier_requests;
DELETE FROM erp_schema_migrations WHERE filename = '008_erp_carrier_gateway.sql';
