# SFC warehouse API (inbound, inspection, repacking)

SFC is an additional warehouse next to NextSmartShip. `src/services/shipping/carriers/sfcWarehouse.js` speaks its SOAP API
(SFC Warehouse Fulfillment Service API, 2025-10-29). The admin page and shop orders use it through `src/services/shipping/sfcFulfil.js`.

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

`src/services/shipping/carriers/sfcProducts.js` prepares the data: `productOf()` and `orderOf()` return `problems` that must be
empty first, and `labels()` gives a printable label page. Orders are created as drafts unless `submit` is true.

## Admin → SFC warehouse

Choose products typed in by hand, complete their data, open and print the labels, then register them. After "Ship its
orders from SFC", paid orders with only such products are reserved: nothing is bought and NextSmartShip is not used.
Each reserved order waits until an admin sends it, because SFC then ships it and charges the account. Tracking is read
every 30 minutes. A refund waits until SFC confirms that the parcel was stopped. Orders that also contain other items,
ask for inspection photos, or were paid in test mode follow the usual steps, and staff get a notice.

For a registered product the page also announces supplier parcels (with or without inspection) and requests add-on work
such as repacking. Arrival, inspection counts and fees are read every 30 minutes. SFC names the fee after its review; the
API has no call to accept or refuse it, so agree prices with the account manager first. SFC's API returns no photos, and
Kinan's own stock count is not changed by an arrival.

Not covered yet: replacement orders, eBay listings
and the partner Shopify/WooCommerce orders. SFC's document does not say which currency declared values use: confirm it.

A write that times out is marked `unconfirmed`: look it up at SFC first, a second call could create a duplicate.
Every SKU must exist at SFC before an inbound notice. SKUs in notices have at most 16 characters.
