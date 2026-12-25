# SFC warehouse API (inbound, inspection, repacking)

SFC is an additional warehouse next to NextSmartShip. `src/services/carriers/sfcWarehouse.js` speaks its SOAP API
(SFC Warehouse Fulfillment Service API, 2025-10-29). It is not connected to orders or to any page yet.

| Setting | Meaning |
| --- | --- |
| SFC_WMS_URL | Service address from SFC. Must be https: the public WSDL lists an http address, which would expose the credentials. |
| SFC_WMS_CUSTOMER_ID, SFC_WMS_APP_TOKEN, SFC_WMS_APP_KEY | Warehouse credentials, separate from the shipping API. |
| SFC_WMS_WAREHOUSE_ID | Warehouse ID printed by the check below. |
| SFC_WMS_WRITES | `true` allows the calls that create or stop something (products, notices, services, orders). Leave unset until a test parcel is agreed with SFC. |

## Order of work

1. SFC activates warehousing on the account and confirms the https address and the receiving address.
2. `node scripts/sfc-warehouse-check.js` (read-only) lists the warehouses and the add-on service IDs.
3. Agree inspection rules and fees for each service. SFC prices a service request after reviewing it.
4. Announce one test parcel, then compare `inboundStatus()` with the SFC portal.

## What SFC requires for receiving

Every product carries its SKU barcode, or the SKU is written clearly on the outer carton. Different SKUs never share a
carton unless each is in its own bag marked with its SKU. SFC may refuse anything else, so parcels that customers or
marketplace sellers send without our SKU do not belong at this warehouse.

`src/services/carriers/sfcProducts.js` prepares the data: `productOf()` and `orderOf()` return `problems` that must be
empty first, and `labels()` gives a printable label page. Orders are created as drafts unless `submit` is true.
Still open: which products are stocked at SFC, the admin page, and sending paid orders. Until then nothing is sent.

A write that times out is marked `unconfirmed`: look it up at SFC first, a second call could create a duplicate.
Every SKU must exist at SFC before an inbound notice. SKUs in notices have at most 16 characters.
