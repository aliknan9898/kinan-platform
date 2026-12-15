'use strict';
const { randomUUID } = require('node:crypto');

const TTL = 15 * 60 * 1000;
const records = new Map();

// Preview only. Explicitly allowlist fields so shipment details cannot enter the cache.
function issue({ id, price_minor, days_min, days_max, pickup }, currency) {
  const quote_id = randomUUID();
  const issued_at = Date.now();
  const expires_at = issued_at + TTL;
  const record = Object.freeze({ quote_id, issued_at, expires_at, id, price_minor, currency, days_min, days_max, pickup });
  records.set(quote_id, record);
  setTimeout(() => records.delete(quote_id), TTL).unref();
  return { quote_id, issued_at, expires_at };
}

function get(id) {
  const row = records.get(id);
  if (row && Date.now() >= row.expires_at) records.delete(id);
  return records.get(id);
}

module.exports = { issue, get };
