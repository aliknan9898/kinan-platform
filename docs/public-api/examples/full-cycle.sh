#!/usr/bin/env bash
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
# The full cycle with cURL (needs bash, curl, openssl, jq) and a sandbox key:
#   KINAN_API_KEY=kn_test_... KINAN_API_SECRET=kns_... KINAN_API_BASE=http://localhost:3000 bash docs/public-api/examples/full-cycle.sh
set -euo pipefail
: "${KINAN_API_KEY:?}" "${KINAN_API_SECRET:?}"; BASE="${KINAN_API_BASE:-https://kinan.shop}"; RUN=$(date +%s)
[[ $KINAN_API_KEY == kn_test_* ]] || { echo "Use a sandbox key (kn_test_...)" >&2; exit 1; }

# call METHOD PATH [BODY]: signs and sends one request, prints the answer
call() {
  local method=$1 path="/api/v1$2" body=${3-} ts nonce hash sig
  ts=$(date +%s); nonce=$(openssl rand -hex 16)
  hash=$(printf '%s' "$body" | openssl dgst -sha256 -r | cut -d' ' -f1)
  sig=$(printf '%s' "$ts.$nonce.$method.$path.$hash" | openssl dgst -sha256 -hmac "$KINAN_API_SECRET" -r | cut -d' ' -f1)
  local args=(-sS --fail-with-body -X "$method" "$BASE$path" -H "X-KINAN-API-KEY: $KINAN_API_KEY" -H "X-KINAN-Timestamp: $ts" -H "X-KINAN-Nonce: $nonce" -H "X-KINAN-Signature: $sig" -H "Idempotency-Key: $(openssl rand -hex 12)")
  [[ -n $body ]] && args+=(-H 'Content-Type: application/json' --data-raw "$body")
  curl "${args[@]}"
}

call POST /sandbox/wallet/topup '{"amount_minor":50000}' > /dev/null

echo "1. Import a product"
JOB=$(call POST /products/import "{\"items\":[{\"source\":\"cj\",\"sku\":\"DEMO-$RUN\"}]}" | jq -r .job_id)
until [[ $(call GET "/jobs/$JOB" | jq -r .state) == done ]]; do sleep 1; done
PRODUCT=$(call GET "/jobs/$JOB" | jq -r '.results[0].product_id'); call GET "/products/$PRODUCT" | jq '{title, price: .variants[0].price_minor}'

echo "2. Register a warehouse parcel; it arrives"
PARCEL=$(call POST /warehouse/inbound "{\"tracking_number\":\"YT$RUN\",\"items\":[{\"description\":\"Desk lamp\",\"quantity\":2,\"unit_value_minor\":1250}]}" | jq -r .parcel_id)
call POST "/sandbox/parcels/$PARCEL/arrive" '{}' | jq '{state, weight_grams, dimensions_mm}'

echo "3. Shipping quote"
QUOTE=$(call POST /shipping/quotes "{\"destination\":{\"country\":\"DE\",\"city\":\"Berlin\",\"postal_code\":\"10115\"},\"parcel_ids\":[\"$PARCEL\"],\"incoterm\":\"DDP\"}")
jq '.options[] | {option_id, carrier, days_max, total_minor}' <<< "$QUOTE"

echo "4. Create the order"
call POST /orders "$(jq -c --arg ref "CURL-$RUN" '{shipping_quote_id, option_id: .options[0].option_id, external_order_ref: $ref, payment_method: "wallet", shipping_address: {recipient: "Test Recipient", line1: "Example Street 1", city: "Berlin", postal_code: "10115", country: "DE"}}' <<< "$QUOTE")" | jq '{order_id, status, totals}'
