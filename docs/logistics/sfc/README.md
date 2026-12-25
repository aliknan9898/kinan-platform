# SFC shipping reference for Kinan

- [Searchable Arabic guide](Kinan-SFC.html) — download and open locally. The tables and samples retain their source language.
- [Structured reference](Kinan-SFC.json) — 27 sections indexed by the original anchors. Each section includes its source URL, notes, tables and examples. Examples are documentation strings, not executable fixtures or account data.

Sources: [English manual](https://www.sfcservice.com/webservice/lang/en#ship_type_list) and [Chinese manual](https://www.sfcservice.com/webservice/lang/cn). The Chinese manual supplies the missing country filter, per-service rates, shipping method update, proof of delivery and tracking/label upload sections.

## Adapter mapping

See [carrier adapters](../../../src/services/shipping/carriers/adapters.js) and [ERP notes](../ERP.md). Keep mock mode enabled for development.

| Server setting | SFC field under parameter.HeaderRequest |
| --- | --- |
| SFC_CUSTOMER_CODE | userId |
| SFC_APP_KEY | appKey |
| SFC_API_TOKEN | token |

The existing adapter sends credentials in HTTP headers and posts JSON to configured paths. The documented gateway at https://www.sfcservice.com/ishipsvc/http-api uses apiName and a JSON-serialized parameter containing HeaderRequest. Changing SFC_API_BASE_URL alone will not implement this contract. Verify encoding, response handling and account access in a sandbox before changing the adapter. Keep credentials and full request URLs out of logs.

## Validation checklist

1. Request getShipTypes for the configured division. Filter with getShiptypesByCountry and quote with getRates. Confirm zip_code versus zipCode and case differences in response keys. Never seed production rate cards from the examples.
2. Check method_code against shiptypecode, currency, totalfee, tracking and delivery estimates. Use the selected code as shippingMethod in addOrderRequestInfo.
3. Preserve customerOrderNo, orderCode and tracking numbers separately. Reconcile ambiguous submissions before retrying or falling back to another carrier.
4. Test labels, tracking batches of at most 40 numbers, and final fee reconciliation separately. Tracking has a dedicated endpoint. Verify the domestic ASN workflow independently of outbound orders.
