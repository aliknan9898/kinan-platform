// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Tells the processes sharing one PostgreSQL which documents changed (LISTEN/NOTIFY). During a deploy the old and the
 * new server run together for a few minutes, each with its own copy of the data in memory (src/db.js).
 */
const CHANNEL = 'kinan_docs_changed';
const MAX_PAYLOAD = 7000; // PostgreSQL refuses payloads of 8000 bytes or more

/** Messages for `changes` ([{ coll, id }]), each small enough for one NOTIFY. */
function payloads(from, changes) {
  const byColl = new Map();
  for (const { coll, id } of changes) { if (!byColl.has(coll)) byColl.set(coll, []); byColl.get(coll).push(id); }
  const out = [];
  for (const [coll, ids] of byColl) {
    let part = []; let size = 0;
    for (const id of ids) {
      const bytes = Buffer.byteLength(JSON.stringify(id)) + 1;
      if (size + bytes > MAX_PAYLOAD - 200 && part.length) { out.push(JSON.stringify({ from, coll, ids: part })); part = []; size = 0; }
      part.push(id); size += bytes;
    }
    if (part.length) out.push(JSON.stringify({ from, coll, ids: part }));
  }
  return out;
}

/**
 * Keep one connection listening. `onChange(coll, ids)` gets the other processes' changes; `onReconnect(downMs)` runs
 * when listening starts again after a break (or late, after a failed first attempt): messages of that time are lost.
 */
function listen({ createClient, from, onChange, onReconnect, retryMs = 2000, pingMs = 30e3, log = console }) {
  let client = null; let stopped = false; let retry = null; let downSince = Date.now(); let first = true;
  const lost = (dead, why) => {
    if (dead !== client || stopped) return;
    client = null; downSince = Date.now();
    log.warn(`[db] change notifications lost (${why}); reconnecting`);
    dead.end().catch(() => {});
    again();
  };
  const again = () => { if (!stopped) { retry = setTimeout(connect, retryMs); retry.unref?.(); } };
  async function connect() {
    const c = createClient();
    c.on('error', (e) => lost(c, e.message));
    c.on('end', () => lost(c, 'connection closed'));
    c.on('notification', (m) => {
      if (m.channel !== CHANNEL) return;
      let msg; try { msg = JSON.parse(m.payload); } catch { return; }
      if (msg.from !== from && Array.isArray(msg.ids)) onChange(msg.coll, msg.ids);
    });
    try { await c.connect(); await c.query(`LISTEN ${CHANNEL}`); } catch (e) {
      log.warn(`[db] change notifications not available yet: ${e.message}`);
      c.end().catch(() => {});
      first = false; again(); return;
    }
    if (stopped) { c.end().catch(() => {}); return; }
    client = c;
    if (!first) onReconnect(Date.now() - downSince);
    first = false;
  }
  // A connection that died silently is noticed by the ping, not only when the system gives up on it
  const ping = setInterval(() => { const c = client; if (c) c.query('SELECT 1').catch((e) => lost(c, e.message)); }, pingMs);
  ping.unref?.();
  return {
    ready: connect(),
    async stop() { stopped = true; clearInterval(ping); clearTimeout(retry); const c = client; client = null; if (c) await c.end().catch(() => {}); }
  };
}

module.exports = { listen, payloads, CHANNEL };
