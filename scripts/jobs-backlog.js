// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * What would the scheduled jobs do first if they were all switched on again (RUN_JOBS=1)?
 * Counts the work that piled up while only the catalogue jobs ran (RUN_JOBS=0 with IMPORT_JOBS=1, see src/jobOwner.js).
 *
 *   DATABASE_URL=… node scripts/jobs-backlog.js [--json]
 *
 * Runs no job and changes nothing: one READ ONLY transaction, enforced by PostgreSQL. Prints counts only, never names,
 * e-mails or order numbers. The conditions follow the jobs in src/jobs.js.
 */
const HOUR = 3600e3; const DAY = 24 * HOUR;

/** risk: money = moves or credits money · supplier = acts at a supplier or warehouse · message = reaches people · data = own records only */
const CHECKS = [
  ['stripe_events', 'money', 'Stripe events received but not finished (payments, refunds, disputes)', 'inbox', "doc->>'source' = 'stripe' AND doc->>'processed' = 'false'"],
  ['unpaid_card_recent', 'money', 'Unpaid card orders the hourly check would ask Stripe about (10 minutes to 3 days old)', 'orders', "doc->>'status' = 'pending_payment' AND doc->'payment'->>'provider' = 'stripe' AND doc->'payment'->>'intent_id' LIKE 'pi\\_%' AND (doc->>'created_at')::numeric BETWEEN $now - 3 * $day AND $now - 600000"],
  ['unpaid_card_old', 'money', 'Unpaid card orders older than 3 days: NO job checks these, compare them with Stripe by hand', 'orders', "doc->>'status' = 'pending_payment' AND doc->'payment'->>'provider' = 'stripe' AND doc->'payment'->>'intent_id' LIKE 'pi\\_%' AND (doc->>'created_at')::numeric < $now - 3 * $day"],
  ['refund_due', 'money', 'Customers still owed an automatic refund that failed', 'orders', "doc->'refund_due'->>'intent' IS NOT NULL"],
  ['payout_requested', 'money', 'Seller withdrawals waiting: sent on the next payout day when automatic payouts are on', 'payouts', "doc->>'status' = 'requested'"],
  ['payout_processing', 'money', 'PayPal payouts sent, result not read yet', 'payouts', "doc->>'status' = 'processing' AND doc->>'provider' = 'paypal'"],
  ['shipping_settlement', 'money', 'Shipping settlements to try again', 'orders', "doc->'shipping_settlement'->>'state' = 'retry_pending'"],
  ['referral_rewards', 'money', 'Referral rewards to credit to wallets (with an e-mail)', 'users', "coalesce(doc->>'referred_by', '') <> '' AND doc->>'ref_rewarded' IS NULL AND EXISTS (SELECT 1 FROM kinan_docs o WHERE o.coll = 'orders' AND o.doc->>'buyer_id' = d.id AND o.doc->>'status' = 'delivered')"],
  ['points_to_give', 'money', 'Delivered orders whose points were not given', 'orders', "doc->>'status' = 'delivered' AND doc->'points_awarded' IS NULL"],
  ['ship_unpaid', 'money', 'Kinan Ship bookings waiting for payment (under a day old: checked with Stripe)', 'ship_bookings', "doc->>'status' = 'pending_payment' AND (doc->>'created_at')::numeric > $now - $day"],
  ['ship_unpaid_old', 'money', 'Kinan Ship bookings unpaid for over a day: NO job checks these, compare them with Stripe by hand', 'ship_bookings', "doc->>'status' = 'pending_payment' AND doc->'payment'->>'checkout_id' IS NOT NULL AND (doc->>'created_at')::numeric <= $now - $day"],
  ['parcel_jobs_unpaid', 'money', 'Unpaid parcel services: payment checked, then cancelled when too old', 'parcel_jobs', "doc->>'status' = 'pending_payment'"],
  ['nss_open', 'supplier', 'NextSmartShip orders ready to be sent automatically', 'orders', "doc->'nss'->>'order_number' IS NOT NULL AND doc->'nss'->>'status' = 'open' AND doc->>'status' NOT IN ('cancelled', 'refunded', 'delivered')"],
  ['ebay_unfunded', 'supplier', "Orders from sellers' own eBay accounts waiting for the seller's money", 'orders', "doc->>'status' = 'pending_payment' AND doc->'ebay'->>'account' <> 'kinan'"],
  ['orders_to_sync', 'message', 'Open orders to refresh with suppliers (customers are told about each step that changed)', 'orders', "doc->>'status' IN ('procuring', 'awaiting_parcels', 'attention', 'ready_to_ship', 'shipped')"],
  ['storage_ended', 'data', 'Held orders past 30 days of storage: released for shipping', 'orders', "doc->>'hold' = 'true' AND (doc->>'paid_at')::numeric < $now - 30 * $day"],
  ['broadcasts_due', 'message', 'Scheduled notifications already due: SENT TO EVERYONE THEY NAME within a minute', 'broadcasts', "doc->>'status' = 'scheduled' AND coalesce((doc->>'send_at')::numeric, 0) <= $now"],
  ['cart_reminders', 'message', 'Abandoned carts that would get an e-mail and a push', 'carts', "jsonb_array_length(coalesce(doc->'items', '[]'::jsonb)) > 0 AND (doc->>'changed_at')::numeric BETWEEN $now - 7 * $day AND $now - 3600000 AND coalesce((doc->>'reminded_step')::int, 0) < 2 AND doc->>'reminded_at' IS NULL"],
  ['wishlist', 'message', 'Saved items compared with today’s price and stock (upper limit of alert e-mails)', 'wishlist', 'true'],
  ['collect_plans', 'message', 'Parcel collection plans to bring up to date', 'collect_plans', "doc->>'status' IN ('collecting', 'ready', 'combining', 'boxed', 'booked', 'shipped')"],
  ['expired_sessions', 'data', 'Expired sign-in sessions to delete', 'sessions', "(doc->>'expires_at')::numeric < $now"],
  ['expired_links', 'data', 'Expired one-time links and sign-in states to delete', ['tokens', 'oauth_states'], "coalesce((doc->>'expires_at')::numeric, 0) < $now"]
];

async function backlog(client, now = Date.now()) {
  const out = [];
  await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    for (const [id, risk, what, coll, where] of CHECKS) {
      const sql = `SELECT count(*)::int AS n, min((doc->>'created_at')::numeric) AS oldest FROM kinan_docs d WHERE d.coll = ANY($1) AND ${where.replaceAll('$now', String(Number(now))).replaceAll('$day', `${DAY}::bigint`)}`;
      const { rows: [r] } = await client.query(sql, [[].concat(coll)]);
      out.push({ id, risk, what, count: r.n, oldest: r.n && r.oldest ? new Date(Number(r.oldest)).toISOString().slice(0, 10) : null });
    }
  } finally { await client.query('ROLLBACK'); }
  return out;
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error('DATABASE_URL is not set'); return 2; }
  const { Client } = require('pg');
  const external = /\.render\.com$/.test(new URL(url).hostname) || /sslmode=(require|verify)/.test(url);
  const client = new Client({ connectionString: url, ssl: external ? { rejectUnauthorized: true } : false, statement_timeout: 60e3 });
  await client.connect();
  try {
    const rows = await backlog(client);
    if (process.argv.includes('--json')) { console.log(JSON.stringify(rows, null, 2)); return 0; }
    for (const risk of ['money', 'supplier', 'message', 'data']) {
      console.log(`\n${risk.toUpperCase()}`);
      for (const r of rows.filter((x) => x.risk === risk)) console.log(`${String(r.count).padStart(7)}  ${r.what}${r.oldest ? ` — oldest ${r.oldest}` : ''}`);
    }
    console.log('\nNot counted (decided outside this database or by settings): new eBay orders, weekly offers, deal announcements,\nTelegram report and outbox, product translation, partner and public API queues.');
    return 0;
  } finally { await client.end(); }
}

if (require.main === module) main().then((code) => { process.exitCode = code; }, (e) => { console.error(e.message); process.exitCode = 1; });
module.exports = { backlog, CHECKS };
