-- Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
-- Proprietary and confidential. See LICENSE.
-- Warehouses are rows, not code: address, provider, services and priority are edited in the admin panel.
CREATE TABLE warehouse_locations (
  id           text PRIMARY KEY,
  code         text NOT NULL UNIQUE,
  name         text NOT NULL,
  provider     text NOT NULL,                      -- adapter id, see providers/warehouse/registry.js
  env          text NOT NULL CHECK (env IN ('sandbox','live')),
  address      jsonb NOT NULL,                     -- {recipient,line1,line2,city,region,postal_code,country,phone}
  services     jsonb NOT NULL DEFAULT '["qc","photos","repack","measure","consolidate"]',
  notes        text,
  active       boolean NOT NULL DEFAULT true,
  priority     int NOT NULL DEFAULT 100,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX warehouse_locations_env ON warehouse_locations (env, active, priority);

CREATE TABLE warehouse_consolidations (
  id             text PRIMARY KEY,
  partner_id     text NOT NULL REFERENCES api_partners(id),
  env            text NOT NULL CHECK (env IN ('sandbox','live')),
  location_id    text NOT NULL REFERENCES warehouse_locations(id),
  state          text NOT NULL DEFAULT 'requested' CHECK (state IN ('requested','ready','allocated','shipped','cancelled')),
  options        jsonb NOT NULL DEFAULT '{}',
  weight_grams   int CHECK (weight_grams > 0),
  length_mm      int CHECK (length_mm > 0),
  width_mm       int CHECK (width_mm > 0),
  height_mm      int CHECK (height_mm > 0),
  fee_minor      int NOT NULL DEFAULT 0 CHECK (fee_minor >= 0),
  order_id       text REFERENCES partner_order(id),
  version        int NOT NULL DEFAULT 1,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX warehouse_consolidations_partner ON warehouse_consolidations (partner_id, env, created_at DESC);

CREATE TABLE warehouse_parcels (
  id                   text PRIMARY KEY,
  partner_id           text NOT NULL REFERENCES api_partners(id),
  env                  text NOT NULL CHECK (env IN ('sandbox','live')),
  location_id          text NOT NULL REFERENCES warehouse_locations(id),
  tracking_number      text NOT NULL,
  carrier              text,
  reference            text,
  items                jsonb NOT NULL,              -- declared contents
  declared_value_minor int NOT NULL DEFAULT 0 CHECK (declared_value_minor >= 0),
  declared_grams       int CHECK (declared_grams > 0),
  state                text NOT NULL DEFAULT 'expected' CHECK (state IN ('expected','stored','problem','allocated','consolidated','shipped','cancelled')),
  weight_grams         int CHECK (weight_grams > 0),
  length_mm            int CHECK (length_mm > 0),
  width_mm             int CHECK (width_mm > 0),
  height_mm            int CHECK (height_mm > 0),
  problem              text,
  order_id             text REFERENCES partner_order(id),
  consolidation_id     text REFERENCES warehouse_consolidations(id),
  arrived_at           timestamptz,
  version              int NOT NULL DEFAULT 1,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE (partner_id, env, tracking_number),
  CHECK (state IN ('expected','cancelled','problem') OR weight_grams IS NOT NULL)
);
CREATE INDEX warehouse_parcels_partner ON warehouse_parcels (partner_id, env, created_at DESC, id DESC);
CREATE INDEX warehouse_parcels_state ON warehouse_parcels (env, state, created_at);
CREATE INDEX warehouse_parcels_tracking ON warehouse_parcels (tracking_number);
CREATE INDEX warehouse_parcels_consolidation ON warehouse_parcels (consolidation_id) WHERE consolidation_id IS NOT NULL;
CREATE INDEX warehouse_parcels_order ON warehouse_parcels (order_id) WHERE order_id IS NOT NULL;

CREATE TABLE warehouse_parcel_media (
  id         text PRIMARY KEY,
  parcel_id  text NOT NULL REFERENCES warehouse_parcels(id),
  kind       text NOT NULL CHECK (kind IN ('qc','label','damage','repack')),
  url        text NOT NULL,
  note       text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX warehouse_parcel_media_parcel ON warehouse_parcel_media (parcel_id);

CREATE TABLE warehouse_service_requests (
  id           text PRIMARY KEY,
  partner_id   text NOT NULL REFERENCES api_partners(id),
  env          text NOT NULL CHECK (env IN ('sandbox','live')),
  parcel_id    text NOT NULL REFERENCES warehouse_parcels(id),
  type         text NOT NULL CHECK (type IN ('qc','photos','repack','measure')),
  instructions text,
  state        text NOT NULL DEFAULT 'requested' CHECK (state IN ('requested','done','rejected')),
  result       jsonb NOT NULL DEFAULT '{}',
  fee_minor    int NOT NULL DEFAULT 0 CHECK (fee_minor >= 0),
  created_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz
);
CREATE INDEX warehouse_service_requests_open ON warehouse_service_requests (env, state, created_at);
CREATE UNIQUE INDEX warehouse_service_requests_once ON warehouse_service_requests (parcel_id, type) WHERE state = 'requested';
