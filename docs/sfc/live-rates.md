# SFC warehouse rates

The web cart uses the saved destination when it matches the selected country.
Checkout refreshes prices on postal code and state changes. Orders revalidate
against server-side SKU data. A different total requires confirmation in the web shop.

Set these on both web services in Render, using the same account and service.
Keep credentials out of Git and logs.

- SFC_CUSTOMER_CODE, SFC_APP_KEY, SFC_API_TOKEN: shipping gateway credentials.
- SFC_RATE_SERVICE: exact approved shiptypecode for warehouse orders.
- SFC_DIVISION_ID: distribution center. Defaults to Shenzhen (1).
- SFC_RATES_ENABLED: set to true to activate rating. Set to false to roll back.

Leave CARRIER_MOCK_MODE unchanged. This flow only reads getRates. It never books shipments.
It applies to weight-based warehouse delivery with SKU or listing dimensions in
centimetres, weight in kg and a postal code. It models one stacked parcel.
Use a service approved for the products and destinations offered.
The selected RMB/CNY freight total is converted using the store's CNY rate.
Existing import and packaging rules still apply. The private quotation workbook
is not required. The SOAP warehouse API uses separate credentials.

For verification, check POST /api/shipping/quote with a measured warehouse SKU,
country_code, state and postal_code. Confirm carrier is SFC and compare fee with
the carrier portal. Missing data, timeouts, missing service or unsupported currency
retain zone pricing. SFC orders are excluded from zone-based wallet adjustments.
Reconcile actual billed costs separately. No customer payments are needed to verify rates.
