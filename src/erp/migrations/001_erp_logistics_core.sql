-- ERP / logistics Phase 1: rate cards, packaging stock, consolidation groups, inbound supplier parcels, outbound packages.
-- Additive and idempotent: every object uses IF NOT EXISTS / CREATE OR REPLACE, so running this file twice is a no-op.
-- Touches no existing table. Run inside one transaction (psql --single-transaction, or the runner's BEGIN/COMMIT).
-- Requires PostgreSQL 13+ (gen_random_uuid() is built in). Production is PostgreSQL 17.
--
-- Order and customer ids are TEXT ('ord_…', 'usr_…'): orders and users live as JSONB documents in kinan_docs,
-- so they cannot be foreign keys here. Integrity against kinan_docs is enforced in application code (Phase 2).

-- Shared trigger function: keep updated_at current on every UPDATE.
CREATE OR REPLACE FUNCTION erp_touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Applied-migration bookkeeping (filename + SHA-256 of the file), written by the migration runner.
CREATE TABLE IF NOT EXISTS erp_schema_migrations (
  filename    text PRIMARY KEY,
  checksum    char(64) NOT NULL,
  applied_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Carrier rate cards (SFC, 4PX). One active card per carrier × service × destination.
-- ---------------------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shipping_rate_cards (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier_code               text NOT NULL CHECK (carrier_code IN ('SFC', '4PX')),
  service_code               text NOT NULL CHECK (service_code ~ '^[A-Z0-9_-]{1,40}$'),
  destination_country        char(2) NOT NULL CHECK (destination_country ~ '^[A-Z]{2}$'),
  volumetric_divisor         integer NOT NULL DEFAULT 8000 CHECK (volumetric_divisor > 0),
  weight_step_kg             numeric(8,3) NOT NULL DEFAULT 0.050 CHECK (weight_step_kg > 0),
  base_fee_usd               numeric(12,4) NOT NULL CHECK (base_fee_usd >= 0),
  per_kg_rate_usd            numeric(12,4) NOT NULL CHECK (per_kg_rate_usd >= 0),
  repack_fee_per_parcel_usd  numeric(12,4) NOT NULL DEFAULT 0 CHECK (repack_fee_per_parcel_usd >= 0),
  consolidation_box_fee_usd  numeric(12,4) NOT NULL DEFAULT 0 CHECK (consolidation_box_fee_usd >= 0),
  active                     boolean NOT NULL DEFAULT true,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  updated_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS shipping_rate_cards_one_active
  ON shipping_rate_cards (carrier_code, service_code, destination_country) WHERE active;
CREATE INDEX IF NOT EXISTS shipping_rate_cards_lookup
  ON shipping_rate_cards (destination_country, active);
DROP TRIGGER IF EXISTS shipping_rate_cards_touch ON shipping_rate_cards;
CREATE TRIGGER shipping_rate_cards_touch BEFORE UPDATE ON shipping_rate_cards
  FOR EACH ROW EXECUTE FUNCTION erp_touch_updated_at();

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Packaging materials stock, per warehouse (e.g. PKG-KINAN-BAG-M at SFC-Y7422). No rows are seeded:
--    dimensions and unit costs must come from the warehouse's real price list.
-- ---------------------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS packaging_materials_inventory (
  sku                  text NOT NULL CHECK (sku ~ '^PKG-[A-Z0-9-]{2,60}$'),
  warehouse_code       text NOT NULL CHECK (warehouse_code ~ '^[A-Z0-9-]{2,40}$'),
  l_cm                 numeric(8,2) NOT NULL CHECK (l_cm > 0),
  w_cm                 numeric(8,2) NOT NULL CHECK (w_cm > 0),
  h_cm                 numeric(8,2) NOT NULL CHECK (h_cm >= 0),   -- 0 allowed for flat items (cards, poly-mailers)
  max_weight_kg        numeric(8,3) NOT NULL CHECK (max_weight_kg > 0),
  unit_cost_usd        numeric(12,4) NOT NULL CHECK (unit_cost_usd >= 0),
  stock_qty            integer NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  low_stock_threshold  integer NOT NULL DEFAULT 100 CHECK (low_stock_threshold >= 0),
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sku, warehouse_code)
);
DROP TRIGGER IF EXISTS packaging_materials_inventory_touch ON packaging_materials_inventory;
CREATE TRIGGER packaging_materials_inventory_touch BEFORE UPDATE ON packaging_materials_inventory
  FOR EACH ROW EXECUTE FUNCTION erp_touch_updated_at();

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Consolidation groups: parcels for one customer and one delivery address, merged into one outbound box.
-- ---------------------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consolidation_groups (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_code             text NOT NULL UNIQUE CHECK (group_code ~ '^GRP-[0-9A-Z]{4,12}$'),
  customer_id            text NOT NULL,
  destination_country    char(2) NOT NULL CHECK (destination_country ~ '^[A-Z]{2}$'),
  address_fingerprint    char(64) NOT NULL CHECK (address_fingerprint ~ '^[0-9a-f]{64}$'),  -- SHA-256 hex of the normalised address
  expected_parcel_count  integer NOT NULL DEFAULT 0 CHECK (expected_parcel_count >= 0),
  arrived_parcel_count   integer NOT NULL DEFAULT 0 CHECK (arrived_parcel_count >= 0),
  merge_window_until     timestamptz NOT NULL,
  max_sla_deadline       timestamptz NOT NULL,
  carrier_locked         boolean NOT NULL DEFAULT false,
  status                 text NOT NULL DEFAULT 'COLLECTING'
                         CHECK (status IN ('COLLECTING', 'WAITING_PARCELS', 'READY_FOR_REPACK', 'DISPATCHED', 'EXCEPTION_HOLD')),
  version                integer NOT NULL DEFAULT 1,   -- optimistic locking for Phase 2 state transitions
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT consolidation_groups_window_before_sla CHECK (merge_window_until <= max_sla_deadline)
);
-- At most one COLLECTING group per customer + address: two concurrent checkouts cannot open duplicate groups.
-- A group whose merge window closed (WAITING_PARCELS) no longer accepts orders, so it does not block a new one.
CREATE UNIQUE INDEX IF NOT EXISTS consolidation_groups_one_open
  ON consolidation_groups (customer_id, address_fingerprint) WHERE status = 'COLLECTING';
CREATE INDEX IF NOT EXISTS consolidation_groups_status_deadline ON consolidation_groups (status, max_sla_deadline);
CREATE INDEX IF NOT EXISTS consolidation_groups_customer ON consolidation_groups (customer_id, created_at DESC);
DROP TRIGGER IF EXISTS consolidation_groups_touch ON consolidation_groups;
CREATE TRIGGER consolidation_groups_touch BEFORE UPDATE ON consolidation_groups
  FOR EACH ROW EXECUTE FUNCTION erp_touch_updated_at();

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Inbound supplier parcels (China domestic leg into the consolidation warehouse).
-- ---------------------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inbound_supplier_parcels (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                text NOT NULL,
  consolidation_group_id  uuid REFERENCES consolidation_groups (id) ON DELETE RESTRICT,
  cn_tracking_no          text NOT NULL UNIQUE CHECK (length(btrim(cn_tracking_no)) BETWEEN 4 AND 64),
  supplier_platform       text NOT NULL CHECK (supplier_platform IN ('TAOWORLD', 'TAOBAO', '1688')),
  cogs_cnh                numeric(14,4) NOT NULL CHECK (cogs_cnh >= 0),
  fx_cnh_to_gbp           numeric(18,8) CHECK (fx_cnh_to_gbp > 0),          -- rate captured at purchase time
  raw_weight_kg           numeric(8,3) CHECK (raw_weight_kg > 0),           -- NULL until weighed at the warehouse
  raw_l_cm                numeric(8,2) CHECK (raw_l_cm > 0),
  raw_w_cm                numeric(8,2) CHECK (raw_w_cm > 0),
  raw_h_cm                numeric(8,2) CHECK (raw_h_cm > 0),
  status                  text NOT NULL DEFAULT 'AWAITING_SUPPLIER_DISPATCH'
                          CHECK (status IN ('AWAITING_SUPPLIER_DISPATCH', 'IN_TRANSIT_CN', 'ARRIVED_WAREHOUSE',
                                            'MEASURED', 'CONSOLIDATED', 'EXCEPTION', 'RETURNED_TO_SUPPLIER', 'CANCELLED')),
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  -- A parcel counted as measured must carry all of its weight and dimensions.
  CONSTRAINT inbound_parcels_measured_complete CHECK (
    status NOT IN ('MEASURED', 'CONSOLIDATED')
    OR (raw_weight_kg IS NOT NULL AND raw_l_cm IS NOT NULL AND raw_w_cm IS NOT NULL AND raw_h_cm IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS inbound_supplier_parcels_order ON inbound_supplier_parcels (order_id);
CREATE INDEX IF NOT EXISTS inbound_supplier_parcels_group ON inbound_supplier_parcels (consolidation_group_id);
CREATE INDEX IF NOT EXISTS inbound_supplier_parcels_status ON inbound_supplier_parcels (status, created_at);
DROP TRIGGER IF EXISTS inbound_supplier_parcels_touch ON inbound_supplier_parcels;
CREATE TRIGGER inbound_supplier_parcels_touch BEFORE UPDATE ON inbound_supplier_parcels
  FOR EACH ROW EXECUTE FUNCTION erp_touch_updated_at();

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Outbound packages: exactly one international package per consolidation group.
-- ---------------------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS outbound_packages (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consolidation_group_id      uuid NOT NULL UNIQUE REFERENCES consolidation_groups (id) ON DELETE RESTRICT,
  carrier_code                text NOT NULL CHECK (carrier_code IN ('SFC', '4PX')),
  service_code                text NOT NULL CHECK (service_code ~ '^[A-Z0-9_-]{1,40}$'),
  carrier_order_id            text UNIQUE,
  international_tracking_no   text UNIQUE,
  packaging_sku               text,
  packaging_warehouse_code    text NOT NULL DEFAULT 'SFC-Y7422',   -- needed to reference packaging stock (composite key)
  final_l_cm                  numeric(8,2) CHECK (final_l_cm > 0),
  final_w_cm                  numeric(8,2) CHECK (final_w_cm > 0),
  final_h_cm                  numeric(8,2) CHECK (final_h_cm >= 0),
  actual_weight_kg            numeric(8,3) CHECK (actual_weight_kg > 0),
  volumetric_divisor          integer NOT NULL DEFAULT 8000 CHECK (volumetric_divisor > 0),
  volumetric_weight_kg        numeric(8,3) CHECK (volumetric_weight_kg >= 0),
  chargeable_weight_kg        numeric(8,3) CHECK (chargeable_weight_kg > 0),
  shipping_cost_usd           numeric(12,4) CHECK (shipping_cost_usd >= 0),
  repack_total_fee_usd        numeric(12,4) NOT NULL DEFAULT 0 CHECK (repack_total_fee_usd >= 0),
  packaging_cost_usd          numeric(12,4) NOT NULL DEFAULT 0 CHECK (packaging_cost_usd >= 0),
  fx_usd_to_gbp               numeric(18,8) CHECK (fx_usd_to_gbp > 0),
  total_logistics_cost_gbp    numeric(14,2) CHECK (total_logistics_cost_gbp >= 0),
  status                      text NOT NULL DEFAULT 'DRAFT'
                              CHECK (status IN ('DRAFT', 'PACKED', 'LABEL_CREATED', 'HANDED_TO_CARRIER', 'IN_TRANSIT',
                                                'DELIVERED', 'RETURNED_TO_SENDER', 'EXCEPTION', 'CANCELLED')),
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT outbound_packages_packaging_fk FOREIGN KEY (packaging_sku, packaging_warehouse_code)
    REFERENCES packaging_materials_inventory (sku, warehouse_code) ON DELETE RESTRICT,
  -- Chargeable weight can never be below the actual or the volumetric weight (it is rounded UP to the weight step).
  CONSTRAINT outbound_packages_chargeable_ge_actual CHECK (
    chargeable_weight_kg IS NULL OR actual_weight_kg IS NULL OR chargeable_weight_kg >= actual_weight_kg),
  CONSTRAINT outbound_packages_chargeable_ge_volumetric CHECK (
    chargeable_weight_kg IS NULL OR volumetric_weight_kg IS NULL OR chargeable_weight_kg >= volumetric_weight_kg),
  -- Once a label exists, cost and weight facts must be complete.
  CONSTRAINT outbound_packages_labelled_complete CHECK (
    status IN ('DRAFT', 'PACKED', 'CANCELLED')
    OR (chargeable_weight_kg IS NOT NULL AND shipping_cost_usd IS NOT NULL AND fx_usd_to_gbp IS NOT NULL
        AND total_logistics_cost_gbp IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS outbound_packages_status ON outbound_packages (status, created_at);
DROP TRIGGER IF EXISTS outbound_packages_touch ON outbound_packages;
CREATE TRIGGER outbound_packages_touch BEFORE UPDATE ON outbound_packages
  FOR EACH ROW EXECUTE FUNCTION erp_touch_updated_at();
