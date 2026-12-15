'use strict';
// Contract: https://integrators.eurosender.com/apis/quote-endpoints
const endpoint = 'https://sandbox-api.eurosender.com/v1/quotes';
const id = 'eurosender-sandbox';
const types = { selection: 'Selection', flexi: 'Flexi', regular_plus: 'Regular Plus', express: 'Express' };
const modes = ['door_to_door', 'shop_to_door'];
const services = () => Object.keys(types).flatMap(name => modes.map(mode => ({
  code: name + '-' + mode, carrier: 'Sandbox service', service: types[name] + ' / ' + (mode === 'door_to_door' ? 'Door to door' : 'Drop-off to door')
})));

function enabled() {
  return process.env.NODE_ENV !== 'production' && process.env.KINAN_SHIP_SANDBOX === '1' &&
    Boolean(process.env.EUROSENDER_SANDBOX_KEY?.trim());
}

function request({ from, to, parcels, goods }) {
  const { length_cm: length, width_cm: width, height_cm: height, weight_kg: weight } = parcels[0];
  // Never invent a per-parcel declaration or round away declared cents.
  if (parcels.length !== 1 || !goods || goods.value_minor % 100 ||
      ![length, width, height].every(Number.isInteger)) return null;
  const address = ({ country, city, postal_code }) => ({ country, city, ...(postal_code && { zip: postal_code }) });
  return {
    shipment: { pickupAddress: address(from), deliveryAddress: address(to) },
    parcels: { packages: [{ parcelId: '1', quantity: 1, length, width, height, weight,
      content: goods.description, value: goods.value_minor / 100 }] },
    paymentMethod: 'credit', currencyCode: 'EUR'
  };
}

function offer(row) {
  const price = row?.price?.original;
  const service = services().find(s => s.code === row?.name + '-' + row?.serviceSubtype);
  if (!service || price?.currencyCode !== 'EUR' || typeof price.gross !== 'number') return null;
  const amount = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(price.gross));
  // VERIFY other edt formats and working-day semantics before expanding coverage.
  const days = typeof row.edt === 'string' && /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(row.edt.trim());
  if (!amount || !days) return null;
  return { ...service, currency: 'EUR', cost_minor: Number(amount[1] + (amount[2] || '').padEnd(2, '0')),
    days_min: Number(days[1]), days_max: Number(days[2] || days[1]), pickup: row.serviceSubtype === 'door_to_door' };
}

async function quote(shipment, { signal }) {
  if (!enabled()) return [];
  const body = request(shipment);
  if (!body) return [];
  const response = await fetch(endpoint, { method: 'POST', redirect: 'error', signal,
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.EUROSENDER_SANDBOX_KEY },
    body: JSON.stringify(body) });
  if (!response.ok) throw new Error('Sandbox quote failed');
  const rows = (await response.json())?.options?.serviceTypes;
  if (!Array.isArray(rows)) throw new Error('Invalid sandbox response');
  // No documented courier name. Avoid ambiguous selections sharing the same service code.
  const offers = rows.map(offer).filter(Boolean);
  return offers.filter(o => offers.filter(other => other.code === o.code).length === 1);
}

module.exports = { id, demo: true, enabled, services, quote };
