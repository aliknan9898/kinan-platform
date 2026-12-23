// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const S = () => require('../services/reels'); const f = require('./fields'); const { TEMPLATES } = require('../services/reels');
module.exports = [
  { method: 'GET', path: '/reels', scope: 'reels:read', summary: 'List reels', query: [f.q('source', { type: 'string', enum: ['mine', 'kinan'] }, 'Your reels (default) or the public KINAN feed'), f.limit, f.cursor], ok: [200, 'ReelPage'], run: ({ ctx, query }) => S().list(ctx, query) },
  { method: 'POST', path: '/reels/generate', scope: 'reels:write', summary: 'Make a reel from a product', description: 'Builds an animated reel from the product’s photos and returns a player link and embed code. It is played in the browser; no video file is made.', body: f.obj({ product_id: { type: 'string', pattern: '^(prd|kp)_[A-Za-z0-9_]{1,80}$' }, template: { type: 'string', enum: Object.keys(TEMPLATES) }, locale: { type: 'string', pattern: '^[a-z]{2}$', example: 'en' }, captions: f.list(f.str(90), 1, 6) }, ['product_id']), ok: [201, 'Reel'], run: ({ ctx, body }) => S().generate(ctx, body) }
];
