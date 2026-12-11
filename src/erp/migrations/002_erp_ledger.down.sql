-- Rollback for 002 (owner only). DESTROYS ACCOUNTING HISTORY: export ledger_entries first and confirm it holds no
-- live postings. Dropping the table also drops its triggers (the append-only guard does not block DROP TABLE).
DROP TABLE IF EXISTS ledger_entries;
DROP FUNCTION IF EXISTS ledger_entries_check_balance();
DROP FUNCTION IF EXISTS ledger_entries_append_only();
DELETE FROM erp_schema_migrations WHERE filename = '002_erp_ledger.sql';
