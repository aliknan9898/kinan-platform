'use strict';
// Fixed synthetic parcels only. Never return credentials, provider messages or wholesale fees.
const { request, getRate, usage, countryServices, divisionOf, handling } = require('./sfcRates');
const destinations = [
  ['GB', 'London', 'SW1A 1AA'], ['DE', 'Berlin', '10115'], ['FR', 'Paris', '75001'],
  ['IT', 'Roma', '00118'], ['ES', 'Madrid', '28001'], ['LY', 'Tripoli', '']
];
const requirements = ['SFC_APP_KEY', 'SFC_API_TOKEN', 'SFC_CUSTOMER_CODE', 'SFC_RATE_SERVICE'];
function inventory(listings) {
  let warehouse = 0, variants = 0, measured = 0;
  for (const l of listings) {
    if (l.fulfillment === 'direct') continue;
    warehouse++;
    for (const sku of l.skus || []) {
      variants++;
      if (['weight_kg', 'length_cm', 'width_cm', 'height_cm'].every(k => {
        const n = Number(sku[k] ?? l[k]);
        return Number.isFinite(n) && n > 0;
      })) measured++;
    }
  }
  return { warehouse, variants, measured };
}
async function probe(env, send) {
  const missing = requirements.filter(k => !env[k]?.trim());
  if (env.SFC_RATES_ENABLED === 'true' && !handling(env)) missing.push('SFC_HANDLING_CNY');
  const result = { enabled: env.SFC_RATES_ENABLED === 'true', missing, routes: [] };
  if (missing.length) return { ...result, status: 'Missing settings' };
  const perCountry = countryServices(env);
  if (!perCountry) return { ...result, missing: ['SFC_RATE_SERVICES'], status: 'Missing settings' };
  const divisionId = divisionOf(env);
  try {
    const data = await request('getShipTypes', { divisionId }, env, send);
    const types = Array.isArray(data) ? data : data?.shiptypes;
    if (!Array.isArray(types) || !types.length || (data.ask && data.ask !== 'Success')) {
      return { ...result, status: 'Service list unavailable' };
    }
    const listed = new Set(types.map(t => t?.method_code));
    if (![env.SFC_RATE_SERVICE, ...Object.values(perCountry).flat()].every(code => listed.has(code))) {
      return { ...result, status: 'Configured service missing' };
    }
  } catch { return { ...result, status: 'Connection failed' }; }
  const jobs = destinations.flatMap(([country, state, zip_code]) =>
    ['0.5', '2'].map(weight => ({ country, state, zip_code, weight, length: '20', width: '15', height: '10', priceType: '1', divisionId })));
  for (let i = 0; i < jobs.length; i += 3) {
    const batch = await Promise.all(jobs.slice(i, i + 3).map(async info => {
      const row = { country: info.country, kg: info.weight };
      try {
        const rate = await getRate(info, env, send);
        return { ...row, status: rate ? 'Live rate received' : 'No verified rate' };
      } catch { return { ...row, status: 'Connection failed' }; }
    }));
    result.routes.push(...batch);
  }
  return { ...result, status: 'Service listed' };
}
let last;
function check(listings) {
  if (!last || Date.now() >= last.until) {
    last = { until: Date.now() + 60000, report: probe(process.env, fetch) };
  }
  return last.report.then(report => ({ ...report, ...inventory(listings), usage: usage() }));
}
module.exports = { probe, inventory, check };
