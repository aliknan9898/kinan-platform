-- Removes the KINAN global core completely, including its commission history. Take a backup first.
DROP TABLE IF EXISTS kg_commission_entry;
DROP TABLE IF EXISTS kg_conversion;
DROP TABLE IF EXISTS kg_provider_event;
DROP TABLE IF EXISTS kg_click;
DROP TABLE IF EXISTS kg_decision;
DROP TABLE IF EXISTS kg_offer;
DROP TABLE IF EXISTS kg_provider_country;
DROP TABLE IF EXISTS kg_rule;
DROP TABLE IF EXISTS kg_provider;
DROP FUNCTION IF EXISTS kg_refuse_change();
DROP TABLE IF EXISTS kg_schema_migrations;
