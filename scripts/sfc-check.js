'use strict';
/**
 * Read-only check of the SFC (SendFromChina) shipping API with the real credentials of this environment.
 *
 *   node scripts/sfc-check.js                 all destinations and weights
 *   node scripts/sfc-check.js GB LY           only these destinations
 *
 * Needs SFC_CUSTOMER_CODE, SFC_APP_KEY and SFC_API_TOKEN; SFC_RATE_SERVICE, SFC_RATE_SERVICES and
 * SFC_DIVISION_ID are optional.
 * It can only call the three read operations in READ_ONLY: it never creates an order, label or shipment and never touches
 * the shop database. Credentials are never printed. The output has SFC's private prices: do not publish it.
 * No dependencies on the app, so it also runs as a single copied file. Exit code 0 = authenticated and rated, 1 = not.
 */
const ENDPOINT = 'https://www.sfcservice.com/ishipsvc/http-api';
const READ_ONLY = new Set(['getShipTypes', 'getShiptypesByCountry', 'getRates']);
const NEEDED = ['SFC_CUSTOMER_CODE', 'SFC_APP_KEY', 'SFC_API_TOKEN'];
// Public landmark postcodes, no customer data
const DESTINATIONS = {
  GB: { state: 'London', zip: 'SW1A 1AA' }, DE: { state: 'Berlin', zip: '10117' }, FR: { state: 'Paris', zip: '75001' },
  IT: { state: 'Roma', zip: '00184' }, ES: { state: 'Madrid', zip: '28013' }, LY: { state: 'Tripoli', zip: '00000' }
};
const PARCELS = [[0.2, 15, 10, 5], [0.5, 20, 15, 10], [2, 30, 20, 15], [2, 60, 40, 40]]; // kg, cm; the last one is bulky

/** Remove every credential (raw, URL-encoded or JSON-escaped) from text that came from outside. */
function redact(text, env) {
  let out = String(text ?? '');
  const secrets = NEEDED.map((k) => env[k]).filter(Boolean)
    .flatMap((v) => [v, encodeURIComponent(v), JSON.stringify(v).slice(1, -1)]).sort((a, b) => b.length - a.length);
  for (const s of secrets) out = out.split(s).join('[hidden]');
  return out.replace(/\s+/g, ' ').slice(0, 200);
}

async function call(apiName, payload, { env, send }) {
  if (!READ_ONLY.has(apiName)) throw new Error(`${apiName} is not a read-only operation`);
  const HeaderRequest = { appKey: env.SFC_APP_KEY, token: env.SFC_API_TOKEN, userId: env.SFC_CUSTOMER_CODE };
  const body = new URLSearchParams({ apiName, parameter: JSON.stringify({ HeaderRequest, ...payload }) });
  const started = Date.now();
  try {
    const r = await send(ENDPOINT, { method: 'POST', body, redirect: 'error', signal: AbortSignal.timeout(20000) });
    const text = await r.text();
    const ms = Date.now() - started;
    let data; try { data = JSON.parse(text); } catch { return { error: `HTTP ${r.status}, not JSON`, ms }; }
    // SFC reports its own errors with HTTP 200 and { code, msg }
    const rows = Array.isArray(data) ? data : [data?.rates, data?.shiptypes, data?.data].find(Array.isArray);
    if (!r.ok || !rows) return { error: `HTTP ${r.status}, code ${redact(data?.code ?? data?.ask ?? '?', env)}: ${redact(data?.msg ?? data?.message ?? 'unexpected answer', env)}`, ms };
    return { rows, ms };
  } catch (e) { return { error: e?.name === 'TimeoutError' ? 'timeout' : 'network error', ms: Date.now() - started }; }
}

async function run({ env = process.env, send = fetch, print = console.log, only = [] } = {}) {
  const missing = NEEDED.filter((k) => !env[k]);
  if (missing.length) { print(`Missing settings: ${missing.join(', ')}`); return 1; }
  const unknown = only.filter((c) => !Object.hasOwn(DESTINATIONS, c));
  if (unknown.length) { print(`Unknown destination: ${unknown.join(', ')} (use ${Object.keys(DESTINATIONS).join(', ')})`); return 1; }
  const say = (s) => print(redactLine(s, env));
  const io = { env, send }; const divisionId = env.SFC_DIVISION_ID || '17'; const service = env.SFC_RATE_SERVICE || '';
  // Same format as src/services/shipping/carriers/sfcRates.js (repeated here: this file also runs on its own)
  const perCountry = {};
  for (const entry of String(env.SFC_RATE_SERVICES || '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = /^([A-Z]{2}):([A-Z0-9]+(?:\|[A-Z0-9]+)*)$/.exec(entry);
    if (!m || Object.hasOwn(perCountry, m[1])) { print('SFC_RATE_SERVICES is not valid (expected e.g. DE:WWMGR|STEXPTH,FR:WWMGR)'); return 1; }
    perCountry[m[1]] = m[2].split('|');
  }

  const types = await call('getShipTypes', { divisionId }, io);
  if (types.error) { say(`getShipTypes: FAILED (${types.error})`); return 1; }
  say(`getShipTypes: OK, ${types.rows.length} services at division ${divisionId} (${types.ms} ms)`);
  if (!types.rows.length) { say('No service returned: authentication is not proven.'); return 1; }
  const listed = new Set(types.rows.map((t) => t?.method_code ?? t?.shiptypecode));
  const known = listed.has(service);
  const absent = [...new Set(Object.values(perCountry).flat())].filter((code) => !listed.has(code));
  say(`SFC_RATE_SERVICE ${service || '(not set)'}: ${known ? 'exists' : 'NOT in this division’s list'}`);

  if (absent.length) say(`SFC_RATE_SERVICES: ${absent.join(', ')} NOT in this division’s list`);

  let failed = !known || absent.length > 0;
  for (const cc of only.length ? only : Object.keys(DESTINATIONS)) {
    const to = DESTINATIONS[cc];
    const list = await call('getShiptypesByCountry', { getShiptypesByCountryRequestInfo: { country: cc, divisionId } }, io);
    say(`\n${cc}: ${list.error ? `service list FAILED (${list.error})` : `${list.rows.length} services available`}`);
    for (const [kg, l, w, h] of PARCELS) {
      const label = `  ${kg} kg ${l}x${w}x${h} cm`;
      const r = await call('getRates', { ratesRequestInfo: { country: cc, state: to.state, zip_code: to.zip, divisionId, priceType: '1',
        weight: String(kg), length: String(l), width: String(w), height: String(h) } }, io);
      if (r.error) { say(`${label}: FAILED (${r.error})`); if (cc !== 'LY') failed = true; continue; }
      const priced = r.rows.filter((x) => Number(x?.totalfee) > 0).sort((a, b) => Number(a.totalfee) - Number(b.totalfee));
      const show = (x) => `${redact(x.shiptypecode, env)} ${Number(x.totalfee).toFixed(2)} ${redact(x.currency, env)}, ${redact(x.deliverytime || '?', env)} days, volumetric ${redact(x.isweight || '?', env)}, battery ${redact(x.isbattery || '?', env)}, VAT ${redact(x.is_VAT || '?', env)}, duty ${redact(x.is_Duty || '?', env)}, IOSS ${redact(x.is_IOSS || '?', env)}`;
      const mine = [...(perCountry[cc] || []), service].map((code) => priced.find((x) => x.shiptypecode === code)).find(Boolean);
      say(`${label}: ${priced.length} prices (${r.ms} ms)`);
      say(`    configured: ${mine ? show(mine) : 'NOT offered for this parcel'}`);
      if (priced[0] && priced[0] !== mine) say(`    cheapest:   ${show(priced[0])}`);
      if (!mine && cc !== 'LY') failed = true; // Libya is only checked for availability
    }
  }
  say(`\nResult: ${failed ? 'NOT ready: see the lines above' : 'authenticated, and the configured service is priced for every parcel'}`);
  return failed ? 1 : 0;
}
/** Last safety net on every printed line (redact() also shortens, so it is only used on single values). */
function redactLine(s, env) { let out = s; for (const k of ['SFC_APP_KEY', 'SFC_API_TOKEN']) if (env[k]) out = out.split(env[k]).join('[hidden]'); return out; }

module.exports = { run, call, redact };
if (require.main === module) run({ only: process.argv.slice(2).map((x) => x.toUpperCase()) }).then((code) => { process.exitCode = code; });
