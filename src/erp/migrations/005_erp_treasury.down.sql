-- Rollback for 005 (owner only). Run before the 004…001 down files.
DROP VIEW IF EXISTS erp_order_profitability;
DROP TABLE IF EXISTS procurement_approvals;
DELETE FROM erp_schema_migrations WHERE filename = '005_erp_treasury.sql';
