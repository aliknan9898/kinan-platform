// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const S = () => require('../services/products'); const jobs = () => require('../services/jobs');
const { SOURCES } = require('../services/sources');
const f = require('./fields');
module.exports = [
  { method: 'POST', path: '/products/import', scope: 'products:import', summary: 'Import products', description: 'Import 1 to 100 products by link, SKU or supplier product id. Runs in the background: poll `GET /jobs/{job_id}` or subscribe to `product.synced`. Importing a known product refreshes it. Sandbox keys get invented products and never call a supplier.',
    body: f.obj({ items: f.list(f.obj({ url: f.str(2000, { format: 'uri', example: 'https://cjdropshipping.com/product/desk-lamp-p-1234567890.html' }), sku: f.str(80, { description: 'SKU at the supplier. Name the source too, unless it is recognisable (CJ…)', example: 'CJQB188313305' }), source: { type: 'string', enum: SOURCES }, source_id: f.str(120), external_id: f.str(80, { description: 'Your own id for the product' }) }), 1, 100) }, ['items']),
    ok: [202, 'Job'], run: ({ ctx, body }) => jobs().enqueue(ctx, 'products.import', body.items) },
  { method: 'GET', path: '/products', scope: 'products:read', summary: 'List products', description: 'Your imported products, newest first. `source=kinan` lists the KINAN catalogue for the market given in `country` (default DE).',
    query: [f.q('source', { type: 'string', enum: SOURCES }), f.q('status', { type: 'string', enum: ['active', 'unavailable'] }), f.q('q', f.str(80), 'Words in the title'), f.q('country', f.country, 'Market of the KINAN catalogue'), f.limit, f.cursor], ok: [200, 'ProductPage'], run: ({ ctx, query }) => S().list(ctx, query) },
  { method: 'GET', path: '/products/:product_id', scope: 'products:read', summary: 'Get a product', query: [f.q('country', f.country, 'Market, for KINAN catalogue products')], ok: [200, 'Product'], run: ({ ctx, params, query }) => S().get(ctx, params.product_id, query) },
  { method: 'POST', path: '/products/sync', scope: 'products:import', summary: 'Refresh stock and prices', description: 'Refresh the given products, or the 200 that were refreshed longest ago. Sends `product.synced`, and `product.price_changed` when a price moved.',
    body: f.obj({ product_ids: f.list(f.id('prd'), 1, 200) }), ok: [202, 'Job'], run: ({ ctx, body }) => S().startSync(ctx, body.product_ids) },
  { method: 'POST', path: '/products/:product_id/process', scope: 'products:import', summary: 'Clean up texts with AI', description: 'Rewrites title and description without promotional noise and adds keywords; production also adds Arabic. Runs in the background.', body: f.obj({}), ok: [202, 'Job'], run: ({ ctx, params }) => S().startProcess(ctx, params.product_id) },
  { method: 'GET', path: '/jobs/:job_id', scope: 'products:read', summary: 'Get a background job', ok: [200, 'Job'], run: ({ ctx, params }) => jobs().get(ctx, params.job_id) }
];
