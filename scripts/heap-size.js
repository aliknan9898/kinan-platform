// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Prints the V8 old-space size (MiB) for `npm start`.
 *
 * Node sizes its heap at about half of the container's memory: 259 MiB on a 512 MiB Render instance, while the shop
 * keeps its whole catalogue in memory (src/db.js). The server then ran out of heap every few minutes (Dec 2026) with a
 * quarter of the container's memory unused. This gives the old space HEAP_SHARE of the container limit instead (V8
 * adds the young generation on top: 307 MiB of old space is a 355 MiB heap), leaving the rest for buffers, native code
 * and the PostgreSQL client.
 *
 * Never lowers Node's own default (larger instances keep theirs). KINAN_HEAP_MIB overrides the computed value.
 */
const fs = require('fs');
const { getHeapStatistics } = require('v8');

const MIB = 1024 ** 2;
const HEAP_SHARE = 0.6;
const MAX_MIB = 8192;

/** Container memory limit in MiB (cgroup v2, then v1), or null when there is none. */
function containerLimitMib(read = (f) => fs.readFileSync(f, 'utf8')) {
  for (const file of ['/sys/fs/cgroup/memory.max', '/sys/fs/cgroup/memory/memory.limit_in_bytes']) {
    let raw;
    try { raw = read(file).trim(); } catch { continue; }
    const bytes = Number(raw);
    // "max" (v2) or a huge sentinel (v1) means no limit.
    if (!Number.isFinite(bytes) || bytes <= 0 || bytes >= 2 ** 60) return null;
    return Math.floor(bytes / MIB);
  }
  return null;
}

function heapSizeMib({ env = process.env, limitMib = containerLimitMib(), defaultMib = Math.round(getHeapStatistics().heap_size_limit / MIB) } = {}) {
  const override = Number(env.KINAN_HEAP_MIB);
  if (Number.isInteger(override) && override >= 64 && override <= MAX_MIB) return override;
  if (!limitMib) return defaultMib;
  return Math.min(MAX_MIB, Math.max(defaultMib, Math.floor(limitMib * HEAP_SHARE)));
}

if (require.main === module) process.stdout.write(String(heapSizeMib()));

module.exports = { heapSizeMib, containerLimitMib, HEAP_SHARE };
