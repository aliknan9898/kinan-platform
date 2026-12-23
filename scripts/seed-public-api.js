// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Seed data for a local or test server: warehouses, shipping providers and a demo partner with a sandbox key.
 *   PUBLIC_API_ENABLED=1 DATABASE_URL=postgres://... node scripts/seed-public-api.js
 * Safe to repeat. The key and secret are printed once, only when the demo partner is created. Refuses production. */
'use strict';
if (process.env.NODE_ENV === 'production' || process.env.RENDER) { console.error('Not for production servers: create partners in the admin panel.'); process.exit(1); }
if (process.env.PUBLIC_API_ENABLED !== '1' || !process.env.DATABASE_URL) { console.error('Set PUBLIC_API_ENABLED=1 and DATABASE_URL first.'); process.exit(1); }
(async () => {
  const db = require('../src/db'); if (db.init) await db.init();
  const k = await require('../src/publicApi/seed').demo();
  if (db.flush) await db.flush();
  console.log(k ? `KINAN_API_KEY=${k.api_key}\nKINAN_API_SECRET=${k.api_secret}` : 'The demo partner already exists: create another key in the admin panel.');
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
