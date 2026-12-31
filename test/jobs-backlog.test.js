// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* scripts/jobs-backlog.js counts waiting work without changing anything (temporary PostgreSQL database, KINAN_TEST_PG=1). */
const test = require('node:test');
const assert = require('node:assert/strict');

test('jobs backlog: counts what waits, changes nothing, prints no personal data', { skip: process.env.KINAN_TEST_PG !== '1' && 'needs KINAN_TEST_PG=1' }, async () => {
  const { Client } = require('pg'); const { backlog, CHECKS } = require('../scripts/jobs-backlog');
  const base = `postgresql://${process.env.KINAN_TEST_PG_USER || 'kinan_test'}@${process.env.KINAN_TEST_PG_HOST || '127.0.0.1'}:5432/`;
  const name = `kinan_backlog_${process.pid}`;
  const admin = new Client({ connectionString: `${base}postgres` }); await admin.connect(); await admin.query(`CREATE DATABASE ${name}`);
  const c = new Client({ connectionString: base + name }); await c.connect();
  const now = Date.now(); const HOUR = 3600e3; const DAY = 24 * HOUR;
  try {
    await c.query('CREATE TABLE kinan_docs (coll text NOT NULL, id text NOT NULL, doc jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (coll, id))');
    let n = 0; const add = (coll, doc, id = `x${n += 1}`) => c.query('INSERT INTO kinan_docs (coll, id, doc) VALUES ($1, $2, $3)', [coll, id, { id, created_at: now - HOUR, ...doc }]);
    const card = { provider: 'stripe', intent_id: 'pi_1' };
    await add('inbox', { source: 'stripe', processed: false }); await add('inbox', { source: 'stripe', processed: true });
    await add('orders', { status: 'pending_payment', payment: card });
    await add('orders', { status: 'pending_payment', payment: card, created_at: now - 5 * DAY });
    await add('users', { email: 'friend@example.test', referred_by: 'u0' }, 'u1'); await add('users', { referred_by: 'u0' }, 'u2');
    await add('orders', { status: 'delivered', buyer_id: 'u1' });
    await add('payouts', { status: 'requested' }); await add('payouts', { status: 'paid' });
    await add('broadcasts', { status: 'scheduled', send_at: now - 1 }); await add('broadcasts', { status: 'scheduled', send_at: now + DAY });
    await add('carts', { items: [{}], changed_at: now - 2 * HOUR }); await add('carts', { items: [], changed_at: now - 2 * HOUR });
    await add('sessions', { expires_at: now - 1 }); await add('sessions', { expires_at: now + DAY });
    const dump = async () => (await c.query('SELECT md5(string_agg(t::text, \',\' ORDER BY coll, id)) AS h FROM kinan_docs t')).rows[0].h;
    const before = await dump();
    const rows = await backlog(c, now);
    assert.equal(rows.length, CHECKS.length);
    assert.deepEqual(Object.fromEntries(rows.filter((r) => r.count).map((r) => [r.id, r.count])), { stripe_events: 1, unpaid_card_recent: 1, unpaid_card_old: 1,
      payout_requested: 1, referral_rewards: 1, points_to_give: 1, broadcasts_due: 1, cart_reminders: 1, expired_sessions: 1 });
    assert.equal(await dump(), before);
    assert.doesNotMatch(JSON.stringify(rows), /example\.test/);
  } finally { await c.end(); await admin.query(`DROP DATABASE ${name} WITH (FORCE)`); await admin.end(); }
});
