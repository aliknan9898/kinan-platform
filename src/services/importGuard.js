// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Protects the shop from running out of memory while products are imported.
 * Every product lives in the server's memory (src/db.js), so an import with no limit ends in an out-of-memory restart.
 * Imports pause above the threshold and start again by themselves once memory is free (or the server is larger).
 *   IMPORT_MEMORY_MAX_PCT  share of the memory imports may fill (default 85)
 */
const os = require('os');
const { getHeapStatistics } = require('node:v8');

const MIB = 1024 ** 2;
const maxPct = () => Math.min(95, Math.max(40, Number(process.env.IMPORT_MEMORY_MAX_PCT) || 85));

function containerLimit() {
  const total = os.totalmem();
  const limit = Number(process.constrainedMemory?.()) || 0;
  return limit > 0 && limit < total ? limit : total;
}

/** { ok, used_pct, … }: used_pct is the fuller of the two limits, the container's memory and the JavaScript heap. */
function evaluate({ rss, heapUsed, limit, heapLimit }, max = maxPct()) {
  const memoryPct = rss / limit * 100; const heapPct = heapUsed / heapLimit * 100;
  const used = Math.max(memoryPct, heapPct);
  return {
    ok: used < max, used_pct: Math.round(used), max_pct: max, by: heapPct > memoryPct ? 'heap' : 'memory',
    rss_mib: Math.round(rss / MIB), limit_mib: Math.round(limit / MIB), heap_mib: Math.round(heapUsed / MIB), heap_limit_mib: Math.round(heapLimit / MIB)
  };
}

function check() {
  const { rss, heapUsed } = process.memoryUsage();
  return evaluate({ rss, heapUsed, limit: containerLimit(), heapLimit: getHeapStatistics().heap_size_limit });
}

/** Garbage can make the heap look full for a moment: imports stop only when it is still full a few seconds later. */
async function full(waitMs = process.env.NODE_TEST_CONTEXT ? 0 : 3000) {
  for (let i = 0; i < 3; i++) {
    if (module.exports.check().ok) return false;
    if (i < 2) await new Promise((r) => setTimeout(r, waitMs));
  }
  return true;
}

module.exports = { check, evaluate, full };
