-- Rollback for 003 (owner only, after confirming there are no live RMA rows).
DROP TABLE IF EXISTS rma_requests;
DELETE FROM erp_schema_migrations WHERE filename = '003_erp_rma.sql';
