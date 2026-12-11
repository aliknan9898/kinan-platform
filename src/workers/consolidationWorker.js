// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Consolidation background worker: every 15 minutes
     - releases groups whose merge window expired and whose parcels all arrived (READY_FOR_REPACK, carrier locked);
     - moves groups whose window expired with parcels still missing to WAITING_PARCELS;
     - flags overdue groups (max_sla_deadline passed, parcels missing) as EXCEPTION_HOLD and alerts the admin.
   Safe to run in several processes: groups are claimed with FOR UPDATE SKIP LOCKED, and each tick is one transaction.
   Alerts are sent only after the transaction commits.
   Starts only when ERP_ENABLED=1 and ERP_CONSOLIDATION_WORKER=1 (owner approval). Not registered in src/server.js yet.
   One-off run: ERP_ENABLED=1 node src/workers/consolidationWorker.js --once */
'use strict';
const INTERVAL_MS = 15 * 60e3;
let timer = null; let running = null; let log = console;

/** Default admin alert: Telegram when linked. Never throws. */
function defaultNotify(alert) {
  try { const push = require('../push'); if (push.tgOn && push.tgOn()) push.telegram(`⚠️ ${alert.message}`); } catch (e) { log.warn(`[consolidation] alert not sent: ${e.message}`); }
}

/** One tick. Returns { released, waiting, exceptions } (group codes), after alerting on new EXCEPTION_HOLD groups. */
async function runOnce({ now = new Date(), notify = defaultNotify, limit = 500 } = {}) {
  const erp = require('../erp/pg');
  const { sweep } = require('../erp/consolidation');
  const moved = await erp.tx((c) => sweep(c, now, limit));
  const by = (s) => moved.filter((m) => m.to === s);
  const out = { released: by('READY_FOR_REPACK').map((m) => m.group_code), waiting: by('WAITING_PARCELS').map((m) => m.group_code), exceptions: by('EXCEPTION_HOLD').map((m) => m.group_code) };
  for (const m of by('EXCEPTION_HOLD')) {
    const alert = { level: 'warning', group_code: m.group_code, group_id: m.group_id, customer_id: m.customer_id,
      missing_parcels: Math.max(0, m.expected_parcel_count - m.arrived_parcel_count),
      message: `Consolidation ${m.group_code} passed its SLA with ${m.arrived_parcel_count}/${m.expected_parcel_count} parcels: EXCEPTION_HOLD — decide to ship what arrived or chase the supplier` };
    log.warn(`[consolidation] ${alert.message}`);
    try { await notify(alert); } catch (e) { log.warn(`[consolidation] alert not sent: ${e.message}`); }
  }
  if (moved.length) log.log(`[consolidation] released ${out.released.length}, waiting ${out.waiting.length}, exception ${out.exceptions.length}`);
  return out;
}

/** Start the 15-minute schedule (idempotent). Returns false when not enabled. A slow tick is never overlapped. */
function start({ intervalMs = INTERVAL_MS, notify, logger } = {}) {
  if (logger) log = logger;
  if (process.env.ERP_ENABLED !== '1' || process.env.ERP_CONSOLIDATION_WORKER !== '1') return false;
  if (timer) return true;
  const tick = () => {
    if (running) return;
    running = runOnce({ notify }).catch((e) => log.error(`[consolidation] tick failed: ${e.message}`)).finally(() => { running = null; });
  };
  timer = setInterval(tick, intervalMs);
  if (timer.unref) timer.unref();
  tick();
  return true;
}

async function stop() { clearInterval(timer); timer = null; if (running) await running; }
function setLogger(l) { log = l || console; }

module.exports = { INTERVAL_MS, runOnce, start, stop, setLogger };

if (require.main === module && process.argv.includes('--once')) {
  require('../db').init()
    .then(() => runOnce())
    .then((r) => { console.log(JSON.stringify(r)); return require('../db').close(); })
    .catch((e) => { console.error(e.message); process.exitCode = 1; });
}
