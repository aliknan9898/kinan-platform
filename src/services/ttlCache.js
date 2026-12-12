// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Small in-process cache with a hard size limit, used by the live supplier catalogue.
 *  - entries expire after `ttlMs`
 *  - at most `maxEntries` entries and about `maxBytes` of JSON are kept; the least recently used go first
 *  - `wrap(key, fn)` shares one in-flight call between concurrent callers of the same key
 * Nothing here is written to the database: the cache can always be dropped without losing data.
 */
class TtlCache {
  constructor({ ttlMs = 15 * 60e3, maxEntries = 500, maxBytes = 16 * 1024 * 1024 } = {}) {
    this.ttlMs = ttlMs; this.maxEntries = maxEntries; this.maxBytes = maxBytes;
    this.map = new Map(); this.bytes = 0; this.inflight = new Map();
    this.stats = { hits: 0, misses: 0, evictions: 0 };
  }

  static sizeOf(value) {
    try { return Buffer.byteLength(JSON.stringify(value) ?? '', 'utf8'); } catch { return 1024; }
  }

  get(key) {
    const e = this.map.get(key);
    if (!e) { this.stats.misses++; return undefined; }
    if (Date.now() >= e.expires) { this.delete(key); this.stats.misses++; return undefined; }
    // refresh recency: Map keeps insertion order, so re-inserting moves the entry to the newest end
    this.map.delete(key); this.map.set(key, e);
    this.stats.hits++;
    return e.value;
  }

  set(key, value, ttlMs = this.ttlMs) {
    const size = TtlCache.sizeOf(value);
    if (size > this.maxBytes) return value; // never cache a single value larger than the whole budget
    this.delete(key);
    this.map.set(key, { value, size, expires: Date.now() + ttlMs });
    this.bytes += size;
    while (this.map.size > this.maxEntries || this.bytes > this.maxBytes) {
      const oldest = this.map.keys().next().value;
      this.delete(oldest); this.stats.evictions++;
    }
    return value;
  }

  delete(key) {
    const e = this.map.get(key);
    if (e) { this.bytes -= e.size; this.map.delete(key); }
  }

  clear() { this.map.clear(); this.bytes = 0; }

  /** Cached value, or one shared call of `fn` for all concurrent callers of `key`. Failures are not cached. */
  async wrap(key, fn, ttlMs = this.ttlMs) {
    const hit = this.get(key);
    if (hit !== undefined) return hit;
    if (this.inflight.has(key)) return this.inflight.get(key);
    const p = (async () => { try { return this.set(key, await fn(), ttlMs); } finally { this.inflight.delete(key); } })();
    this.inflight.set(key, p);
    return p;
  }

  info() { return { entries: this.map.size, bytes: this.bytes, max_entries: this.maxEntries, max_bytes: this.maxBytes, inflight: this.inflight.size, ...this.stats }; }
}

module.exports = { TtlCache };
