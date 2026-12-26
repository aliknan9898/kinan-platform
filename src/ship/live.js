// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Shared helpers for Kinan Ship's live carrier providers: settings check, JSON over HTTPS with the caller's abort signal,
   transit days. Errors never contain credentials, addresses or request bodies. */

const has = (k) => Boolean(String(process.env[k] || '').trim());
const missingOf = (keys) => () => keys.filter((k) => !has(k));

async function postJson(name, url, { headers = {}, body, signal }) {
  let r;
  try {
    r = await fetch(url, { method: 'POST', signal, headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers }, body: JSON.stringify(body) });
  } catch (e) { throw new Error(`${name}: ${e.name === 'AbortError' ? 'timeout' : 'unreachable'}`); }
  const text = await r.text();
  let j = {}; try { j = text ? JSON.parse(text) : {}; } catch { j = {}; }
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}${providerMessage(j)}`);
  return j;
}

/** The provider's own error text (e.g. "Invalid address"), short and on one line; never the request. */
function providerMessage(j) {
  const m = j && (j.error?.message || j.error?.code || j.message || j.detail || j.title);
  // DHL puts the real reason in additionalDetails ("7008: … 'DD' is not available") and only a general line in detail
  const more = Array.isArray(j?.additionalDetails) ? j.additionalDetails.filter((x) => typeof x === 'string').slice(0, 3).join('; ') : '';
  const all = [m && String(m).replace(/\s+/g, ' ').slice(0, 160), more.replace(/\s+/g, ' ').slice(0, 240)].filter(Boolean).join(' ');
  return all ? ` — ${all}` : '';
}

async function getJson(name, url, { headers = {}, signal } = {}) {
  let r;
  try { r = await fetch(url, { method: 'GET', signal, headers: { Accept: 'application/json', ...headers } }); } catch (e) { throw new Error(`${name}: ${e.name === 'AbortError' || e.name === 'TimeoutError' ? 'timeout' : 'unreachable'}`); }
  const text = await r.text();
  let j = {}; try { j = text ? JSON.parse(text) : {}; } catch { j = {}; }
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}${providerMessage(j)}`);
  return j;
}

/** Whole days from now to an ISO date, at least 1; null when unknown. */
function daysUntil(iso, now = Date.now()) {
  const t = Date.parse(iso || '');
  return Number.isFinite(t) ? Math.max(1, Math.ceil((t - now) / 86400e3)) : null;
}
const int = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 && v !== null && v !== '' ? Math.round(Number(v)) : null);

/** Tomorrow 10:00 UTC, the planned collection time used for quotes. */
function collection(now = Date.now()) {
  const d = new Date(now + 86400e3); d.setUTCHours(10, 0, 0, 0);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1); // couriers do not collect at the weekend
  return d;
}

module.exports = { has, missingOf, postJson, getJson, providerMessage, daysUntil, int, collection };
