'use strict';

// Server-side estimates only. Never return the private rate card to clients.
function integer(value, name, minimum = 0) {
  if (!Number.isSafeInteger(value) || value < minimum) throw new RangeError(name);
  return value;
}

function estimate(card, input) {
  const { country, code, actualGrams, declaredUsdCents, units } = input;
  const routes = card.routes.filter(r => r.country === country && r.code === code);
  if (routes.length !== 1) throw new Error('Missing or ambiguous route');
  const route = routes[0];
  if (!['YES', 'NO'].includes(route.volume)) throw new Error('Unknown volume policy');
  const grams = Math.max(integer(actualGrams, 'actualGrams', 1),
    route.volume === 'YES' ? integer(input.volumeGrams, 'volumeGrams', 1) : 0);
  const shipping = integer(route.rates[grams], 'No exact rate for billable weight', 1);
  if (integer(declaredUsdCents, 'declaredUsdCents', 1) > integer(route.capUsdCents, 'cap', 1)) {
    throw new Error('Declaration exceeds service limit');
  }
  const f = card.fees;
  for (const key of ['first', 'extra', 'wrap', 'label', 'hour', 'minimumMinutes',
    'pallet', 'carton', 'insuranceBps', 'cbmDay']) integer(f[key], key);
  const count = key => input[key] === undefined ? 0 : integer(input[key], key);
  const minutes = count('serviceMinutes');
  // One inventory lot. Free days are confirmed by the account owner, not inferred.
  let storage = 0;
  if (input.lot !== undefined) {
    const { ageDays, freeDays, cubicCm } = input.lot;
    integer(ageDays, 'ageDays');
    integer(freeDays, 'freeDays');
    if (ageDays > 180) throw new Error('Long-term storage requires plan review');
    storage = Math.round(integer(integer(cubicCm, 'cubicCm', 1) *
      Math.max(0, ageDays - freeDays) * f.cbmDay, 'storage') / 1e6);
  }
  const linesFen = {
    shipping, storage,
    pickPack: f.first + (integer(units, 'units', 1) - 1) * f.extra,
    materials: count('wrapPieces') * f.wrap + count('otherMaterialsFen'),
    labels: count('labels') * f.label,
    receiving: count('pallets') * f.pallet + count('cartons') * f.carton,
    service: minutes ? Math.round(integer(Math.max(minutes, f.minimumMinutes) * f.hour, 'service') / 60) : 0,
    insurance: Math.round(integer(count('annualInsuredValueFen') * f.insuranceBps, 'insurance') / 10000)
  };
  if (route.vatPercent != null) {
    linesFen.vat = Math.round(integer(integer(input.vatBaseFen, 'vatBaseFen', 1) *
      integer(route.vatPercent, 'vatPercent'), 'vat') / 100);
  }
  const surchargeEurCents = integer(route.eurCentsPerHs, 'surcharge') ?
    integer(route.eurCentsPerHs * integer(input.hsCodeCount, 'hsCodeCount', 1), 'HS charge') : 0;
  const subtotalFen = integer(Object.values(linesFen).reduce((a,b) => a+b, 0), 'subtotal');
  return { estimateOnly: true, quoteDate: card.date, country, code, grams, linesFen,
    subtotalFen, surchargeEurCents, vatSpecified: route.vatPercent != null, terms: route.terms, days: route.days };
}

// Inject a trusted SOAP client. No automatic retries or network setup.
async function stockBySku(client, auth, sku, warehouseId) {
  if (typeof sku !== 'string' || !sku.trim() || sku.length > 32) throw new Error('Invalid SKU');
  const { customerId, appToken, appKey } = auth;
  if (![customerId, appToken, appKey].every(x => typeof x === 'string' && x.trim())) {
    throw new Error('Missing fulfillment credentials');
  }
  const result = await client.getStockBySKU({
    HeaderRequest: { customerId, appToken, appKey, langId: 2 },
    sku, warehouseId: integer(warehouseId, 'warehouseId', 1)
  });
  if (result?.ask !== 'Success' || result.data?.sku !== sku) throw new Error('Unverified SFC stock');
  const { stock, stockOnHold, putawayQuantity } = result.data;
  return { sku, available: integer(stock, 'stock'), held: integer(stockOnHold, 'stockOnHold'),
    pending: integer(putawayQuantity, 'putawayQuantity') };
}

module.exports = { estimate, stockBySku };
