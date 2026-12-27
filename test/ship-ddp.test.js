// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship: door to door + DDP rules, duty/tax estimates and the live carrier providers (EasyPost, DHL Express, Aramex).
   No network: fetch is stubbed. Every key and account number below is fake test data. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-ddp-'));
const KEYS = ['KINAN_SHIP_MODE', 'EASYPOST_API_KEY', 'DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT', 'DHL_IMPORT_ACCOUNT', 'DHL_ACCOUNT_COUNTRY', 'DHL_TEST', 'ARAMEX_USERNAME', 'ARAMEX_PASSWORD', 'ARAMEX_ACCOUNT', 'ARAMEX_PIN', 'ARAMEX_DDP', 'ARAMEX_DDP_ROUTES', 'ARAMEX_TRANSIT_DAYS', 'UPS_CLIENT_ID', 'UPS_CLIENT_SECRET', 'UPS_ACCOUNT', 'EU_IOSS_NUMBER', 'UK_VAT_NUMBER', 'EUROSENDER_API_KEY', 'EASYSHIP_API_TOKEN'];
for (const k of KEYS) delete process.env[k];

const ddp = require('../src/ship/ddp');
const ship = require('../src/ship/quotes');
const settings = require('../src/ship/settings');

const withEnv = async (vars, fn) => {
  const prev = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  for (const [k, v] of Object.entries(vars)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  try { return await fn(); } finally { for (const [k, v] of Object.entries(prev)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
};
const realFetch = global.fetch;
const withFetch = async (impl, fn) => { global.fetch = impl; try { return await fn(); } finally { global.fetch = realFetch; } };
const reply = (j, status = 200) => ({ ok: status < 300, status, text: async () => JSON.stringify(j) });
const parcel = { weight_kg: 2, length_cm: 30, width_cm: 20, height_cm: 10 };
const shipment = (from, to, goods = { value: 100, description: 'Cotton T-shirts', items: 1 }) => ship.parseShipment({ from: { country: from, city: 'A', postal_code: '1000' }, to: { country: to, city: 'B' }, parcels: [parcel], goods });
const EP = { EASYPOST_API_KEY: 'EZTK_fake' };
const DHL = { DHL_API_KEY: 'k', DHL_API_SECRET: 's', DHL_ACCOUNT: '000000000' };
const ARX = { ARAMEX_USERNAME: 'u', ARAMEX_PASSWORD: 'p', ARAMEX_ACCOUNT: '1', ARAMEX_PIN: '2' };

test.beforeEach(() => settings.set({ ...settings.DEFAULTS }, null, []));

test('goods are required on customs routes only, with a message per field', () => {
  assert.throws(() => ship.parseShipment({ from: { country: 'GB', city: 'London' }, to: { country: 'US', city: 'NYC' }, parcels: [parcel] }),
    (e) => e.status === 400 && Boolean(e.details['goods.value'] && e.details['goods.description']));
  assert.throws(() => shipment('GB', 'US', { value: 20000, description: 'x', items: 99 }), (e) => Object.keys(e.details).sort().join() === 'goods.description,goods.items,goods.value');
  assert.equal(ship.parseShipment({ from: { country: 'DE', city: 'Berlin' }, to: { country: 'MT', city: 'Valletta' }, parcels: [parcel] }).goods.value, 0, 'EU to EU: no customs, no goods needed');
  assert.deepEqual(shipment('GB', 'US', { value: '99.999', description: ' Lamps ', items: '3' }).goods, { value: 100, description: 'Lamps', items: 3 });
});

test('duty and tax estimates: none inside the EU, EU flat duty up to €150, ad valorem above, US duty without VAT', () => {
  assert.deepEqual(ddp.estimate(shipment('DE', 'MT'), 1000), { duty_minor: 0, tax_minor: 0, fees_minor: 0, total_minor: 0, status: 'none' });
  const low = ddp.estimate(shipment('GB', 'MT', { value: 100, description: 'Shirts', items: 2 }), 2000);
  assert.equal(low.duty_minor, 600, '€3 per item line');
  assert.equal(low.tax_minor, Math.ceil((100 + 20 + 6) * 18), 'Malta VAT 18% on goods + shipping + duty');
  assert.equal(low.fees_minor, 400, '€2 EU handling fee per item line');
  assert.equal(low.total_minor, low.duty_minor + low.tax_minor + low.fees_minor);
  const high = ddp.estimate(shipment('GB', 'MT', { value: 500, description: 'Shirts', items: 1 }), 2000);
  assert.equal(high.duty_minor, Math.ceil((500 + 20) * 8), '8% of goods + shipping over €150');
  const us = ddp.estimate(shipment('CN', 'US'), 2000);
  assert.equal(us.tax_minor, 0); assert.ok(us.duty_minor > 0); assert.equal(us.status, 'estimated');
});

test('an offer is DDP when the carrier bills duties, when there is no border, or when the tax is prepaid at sale', async () => {
  const gbMt = shipment('GB', 'MT', { value: 50, description: 'Shirts', items: 1 });
  assert.equal(ddp.ddpAllowed({ ddp: true }, gbMt), true);
  assert.equal(ddp.ddpAllowed({ ddp: false }, gbMt), false);
  assert.equal(ddp.ddpAllowed({ ddp: false }, shipment('DE', 'MT')), true);
  await withEnv({ EU_IOSS_NUMBER: 'IM1234567890' }, async () => {
    assert.equal(ddp.prepaidScheme('MT', 50), 'IOSS');
    assert.equal(ddp.ddpAllowed({ ddp: false }, gbMt), true, 'IOSS: tax paid at sale');
    assert.equal(ddp.prepaidScheme('MT', 151), null, 'IOSS stops at €150');
  });
  await withEnv({ EU_IOSS_NUMBER: 'bad' }, async () => assert.equal(ddp.prepaidScheme('MT', 50), null));
  await withEnv({ UK_VAT_NUMBER: 'GB000000000' }, async () => { assert.equal(ddp.prepaidScheme('GB', 100), 'UK_VAT'); assert.equal(ddp.prepaidScheme('GB', 1000), null); });
  assert.equal(ddp.toEurMinor(12.345, 'EUR'), 1235);
  assert.ok(ddp.toEurMinor(10, 'USD') > 0);
});

test('drop-off offers without a drop-off service are left out; DDP needs evidence, a flag is not enough', async () => {
  const list = [{ id: 'x', quote: async () => [
    { code: 'door', carrier: 'A', service: 'S', cost_minor: 1000, currency: 'EUR', days_min: 1, days_max: 2, pickup: true, terms: { incoterm: 'DDP', evidence: { source: 'X', field: 'rate', value: 'DDP' } } },
    { code: 'dropoff', carrier: 'B', service: 'S', cost_minor: 500, currency: 'EUR', days_min: 1, days_max: 2, pickup: false, ddp: true },
    { code: 'dap', carrier: 'C', service: 'S', cost_minor: 600, currency: 'EUR', days_min: 1, days_max: 2, pickup: true, ddp: false }
  ] }];
  const body = { from: { country: 'GB', city: 'London' }, to: { country: 'US', city: 'NYC' }, parcels: [parcel], goods: { value: 100, description: 'Shirts' } };
  const internal = await ship.compareInternal(body, { list });
  assert.deepEqual(internal.options.map((o) => [o.id, o.incoterm, o.bookable]), [['x:door', 'DDP', true], ['x:dap', null, false]]);
  assert.deepEqual(internal.excluded, { switched_off: 0, not_door_to_door: 1, not_ddp: 0 });
  const pub = await ship.compare(body, { list });
  assert.equal(pub.options[0].door_to_door, true); assert.equal(pub.options[0].incoterm, 'DDP');
  assert.ok(pub.options[0].duties_taxes_minor > 0 && pub.options[0].duties_estimated, 'US duty is an estimate');
});

test('providers: live carriers replace the demo carriers once an account is configured', async () => {
  assert.deepEqual(ship.adminView().carriers.map((c) => [c.id, c.connected]), [['easypost', false], ['dhl', false], ['aramex', false], ['ups', false], ['eurosender', false], ['easyship', false], ['sendcloud', false], ['maltapost', false], ['nss', false]]);
  assert.equal(ship.adminView().live_providers, 0);
  await withEnv({ ...EP, ...DHL }, async () => {
    const v = ship.adminView();
    assert.equal(v.live_providers, 2);
    assert.deepEqual(v.carriers.find((c) => c.id === 'aramex').missing, ['ARAMEX_USERNAME', 'ARAMEX_PASSWORD', 'ARAMEX_ACCOUNT', 'ARAMEX_PIN']);
    assert.ok(!JSON.stringify(v).includes('EZTK_fake'), 'no key values in the admin view');
    assert.equal(ship.publicConfig().demo, false);
  });
  await withEnv({ ...EP, KINAN_SHIP_MODE: 'demo' }, async () => assert.equal(ship.publicConfig().demo, true, 'demo mode stays on examples'));
});

test('EasyPost: one order for all parcels, DDP incoterm, customs; rates converted to EUR with DDP and pickup flags', async () => {
  const seen = [];
  await withEnv(EP, () => withFetch(async (url, opts) => {
    seen.push(new URL(url).pathname);
    assert.equal(opts.headers.Authorization, 'Basic ' + Buffer.from('EZTK_fake:').toString('base64'));
    const o = JSON.parse(opts.body).order;
    assert.deepEqual(o.shipments.map((x) => x.options), [{ incoterm: 'DDP' }, { incoterm: 'DDP' }], 'the terms go on every shipment');
    assert.deepEqual([o.options, o.customs_info], [undefined, undefined], 'EasyPost ignores or deprecates these on the order');
    assert.deepEqual([o.from_address.country, o.to_address.country, ...o.shipments.map((x) => x.customs_info.customs_items[0].value)], ['GB', 'US', 50, 50]);
    return reply({ rates: [
      { carrier: 'FedEx', service: 'INTERNATIONAL_PRIORITY', rate: '80.00', currency: 'EUR', delivery_days: 3, incoterm: 'DDP' },
      { carrier: 'USPS', service: 'PriorityMailInternational', rate: '40.00', currency: 'USD', delivery_days: 8 },
      { carrier: 'UPS', service: 'Saver', rate: '70.00', currency: 'EUR', delivery_days: null, incoterm: 'DAP' }
    ] });
  }, async () => {
    const out = await ship.compareInternal({ from: { country: 'GB', city: 'London' }, to: { country: 'US', city: 'NYC' }, parcels: [parcel, parcel], goods: { value: 100, description: 'Shirts' } });
    assert.deepEqual(out.options.filter((o) => o.bookable).map((o) => [o.id, o.carrier, o.cost_minor, o.days_min, o.days_max, o.incoterm]).sort(), [['easypost:FedEx-INTERNATIONAL_PRIORITY', 'FedEx', 8000, 3, 3, 'DDP'], ['easypost:UPS-Saver', 'UPS', 7000, 2, 6, 'DAP']],
      'each rate keeps its own Incoterm; a rate without a transit time keeps the carrier\'s typical range');
    assert.deepEqual(out.options.filter((o) => !o.bookable).map((o) => [o.carrier, o.incoterm]), [['USPS', null]], 'no Incoterm on the rate: unconfirmed');
  }));
  assert.deepEqual(seen, ['/v2/orders']);
});

test('EasyPost customs: parcels share the declared value by weight, add up to it exactly, and domestic orders carry none', async () => {
  const ep = require('../src/ship/easypostProvider');
  const sent = async (shipment) => { let o; await withEnv(EP, () => withFetch(async (url, opts) => { o = JSON.parse(opts.body).order; return reply({ rates: [] }); }, () => ep.rawQuote(shipment))); return o.shipments; };
  const box = (weight_kg) => ({ weight_kg, length_cm: 10, width_cm: 10, height_cm: 10 });
  const base = { from: { country: 'GB', city: 'London' }, to: { country: 'US', city: 'NYC' }, goods: { value: 100.01, description: 'Shirts', items: 1 } };
  const items = (await sent({ ...base, parcels: [box(1), box(1), box(4)] })).map((x) => x.customs_info.customs_items[0]);
  assert.equal(items.reduce((a, i) => a + Math.round(i.value * 100), 0), 10001, 'declared once, not once per parcel');
  assert.ok(items[2].value > items[0].value && items.every((i) => i.value > 0 && i.quantity >= 1));
  assert.deepEqual(items.map((i) => i.weight), [35.27, 35.27, 141.1]);
  const home = await sent({ ...base, to: { country: 'GB', city: 'Leeds' }, parcels: [box(1)] });
  assert.equal(home[0].customs_info, undefined);
});

test('DHL Express: no customs inside the EU; without DD on a route the offers stay unconfirmed; other refusals are errors', async () => {
  const dhl = require('../src/ship/dhlProvider');
  const product = { productName: 'EXPRESS WORLDWIDE', productCode: 'P', totalPrice: [{ currencyType: 'BILLC', price: 40, priceCurrency: 'EUR' }], deliveryCapabilities: { totalTransitDays: '2' } };
  const run = async (route, answers) => { const sent = []; let out; let error; await withEnv(DHL, () => withFetch(async (url, o) => { sent.push(JSON.parse(o.body)); return answers[sent.length - 1]; }, async () => { try { out = await dhl.quote(route); } catch (e) { error = e; } })); return { sent, out, error }; };
  const eu = await run(shipment('MT', 'DE'), [reply({ products: [product] })]);
  assert.deepEqual([eu.sent[0].isCustomsDeclarable, eu.sent[0].valueAddedServices, eu.sent[0].monetaryAmount], [false, undefined, undefined]);
  const refused = reply({ status: 400, title: 'Bad request', detail: 'Multiple problems found, see Additional Details', additionalDetails: ["7008: The requested Special Service Code #/valueAddedServices/0/serviceCode 'DD' is not available between this origin and destination."] }, 400);
  const noDd = await run(shipment('MT', 'SA'), [refused, reply({ products: [product] })]);
  assert.deepEqual([noDd.sent.length, noDd.sent[1].valueAddedServices, noDd.sent[1].isCustomsDeclarable, noDd.out[0].terms.incoterm, noDd.out[0].ddp], [2, undefined, true, null, false]);
  const other = await run(shipment('MT', 'US'), [reply({ status: 401, detail: 'Unauthorized' }, 401)]);
  assert.equal(other.sent.length, 1, 'refused keys are not tried again'); assert.match(other.error.message, /HTTP 401/);
});

test('DHL Express: export account from its own country, import account from anywhere else; one account keeps working', async () => {
  const dhl = require('../src/ship/dhlProvider'); const check = require('../src/ship/dhlCheck');
  const two = { ...DHL, DHL_ACCOUNT: '111111111', DHL_IMPORT_ACCOUNT: ' 222222222 ', DHL_ACCOUNT_COUNTRY: undefined };
  const asked = async (env, from, to) => { let b; await withEnv(env, () => withFetch(async (url, o) => { b = JSON.parse(o.body); return reply({ products: [] }); }, () => dhl.quote(shipment(from, to)))); return b.accounts; };
  assert.deepEqual(await asked(two, 'GB', 'SA'), [{ typeCode: 'shipper', number: '111111111' }]);
  for (const [from, to] of [['CN', 'SA'], ['CN', 'GB'], ['DE', 'US']]) assert.deepEqual(await asked(two, from, to), [{ typeCode: 'shipper', number: '222222222' }], `${from}→${to}`);
  assert.deepEqual(await asked({ ...two, DHL_ACCOUNT_COUNTRY: 'mt' }, 'MT', 'US'), [{ typeCode: 'shipper', number: '111111111' }]);
  assert.deepEqual(await asked({ ...two, DHL_IMPORT_ACCOUNT: undefined }, 'CN', 'SA'), [{ typeCode: 'shipper', number: '111111111' }], 'no import account: as before');
  await withEnv(two, () => withFetch(async () => reply({ products: [] }), async () => {
    const booking = { ref: 'KS1', shipment: shipment('CN', 'SA'), option: { id: 'dhl:P', incoterm: 'DDP' }, sender: { country: 'CN' }, receiver: { country: 'SA' } };
    assert.equal(dhl.shipmentBody(booking).accounts[0].number, '222222222', 'the booking is billed to the account that was quoted');
    const res = await check.run();
    assert.deepEqual(res.rates.routes.map((r) => r.account), ['export', 'export', 'export', 'import', 'import']);
    const seen = JSON.stringify(res) + check.log(res).join();
    assert.ok(!seen.includes('111111111') && !seen.includes('222222222'), 'account numbers are never reported');
  }));
});

test('collection day: never at the weekend', () => {
  const { collection } = require('../src/ship/live');
  for (const [now, day] of [['2026-12-24T12:00:00Z', '2026-12-25'], ['2026-12-25T12:00:00Z', '2026-12-28'], ['2026-12-26T12:00:00Z', '2026-12-28'], ['2026-12-27T12:00:00Z', '2026-12-28']]) assert.equal(collection(Date.parse(now)).toISOString().slice(0, 10), day);
});

test('DHL Express: rates with Duties & Taxes Paid; DDP only where DHL priced DD', async () => {
  await withEnv(DHL, () => withFetch(async (url, opts) => {
    assert.equal(new URL(url).pathname, '/mydhlapi/rates');
    const b = JSON.parse(opts.body);
    assert.deepEqual(b.valueAddedServices, [{ serviceCode: 'DD' }]);
    assert.deepEqual([b.customerDetails.shipperDetails.countryCode, b.customerDetails.receiverDetails.countryCode, b.packages.length], ['CN', 'SA', 1]);
    assert.deepEqual(b.monetaryAmount, [{ typeCode: 'declaredValue', value: 100, currency: 'EUR' }]);
    return reply({ products: [
      { productName: 'EXPRESS WORLDWIDE', productCode: 'P', totalPrice: [{ currencyType: 'BILLC', price: 55.5, priceCurrency: 'EUR' }], detailedPriceBreakdown: [{ currencyType: 'BILLC', breakdown: [{ name: 'DUTY TAX PAID', serviceCode: 'DD', price: 15 }] }], deliveryCapabilities: { totalTransitDays: '3' } },
      { productName: 'NO PRICE', productCode: 'X', totalPrice: [], deliveryCapabilities: { totalTransitDays: '2' } }
    ] });
  }, async () => {
    const out = await ship.compare({ from: { country: 'CN', city: 'Guangzhou' }, to: { country: 'SA', city: 'Riyadh' }, parcels: [parcel], goods: { value: 100, description: 'Phone cases' } });
    assert.deepEqual(out.options.map((o) => [o.id, o.carrier, o.shipping_minor, o.days_min, o.incoterm]), [['dhl:P', 'DHL Express', 5550, 3, 'DDP']]);
    assert.ok(out.options[0].duties_taxes_minor > 0, 'Saudi duty and VAT are included');
  }));
});

test('Aramex: DDP only with the account arrangement AND the route it was confirmed for', async () => {
  const fake = async (url, opts) => {
    const b = JSON.parse(opts.body);
    assert.equal(b.ShipmentDetails.ProductGroup, 'EXP');
    return reply({ HasErrors: false, TotalAmount: { CurrencyCode: 'EUR', Value: 30 } });
  };
  const body = { from: { country: 'AE', city: 'Dubai' }, to: { country: 'SA', city: 'Riyadh' }, parcels: [parcel], goods: { value: 100, description: 'Perfume' } };
  await withEnv(ARX, () => withFetch(fake, async () => {
    const out = await ship.compareInternal(body);
    assert.deepEqual(out.options.map((o) => [o.incoterm, o.bookable]), [[null, false]]);
  }));
  for (const env of [{ ARAMEX_DDP: '1' }, { ARAMEX_DDP_ROUTES: 'AE-SA' }, { ARAMEX_DDP: '1', ARAMEX_DDP_ROUTES: 'AE-KW' }]) await withEnv({ ...ARX, ...env }, () => withFetch(fake, async () => assert.equal((await ship.compareInternal(body)).options[0].incoterm, null, JSON.stringify(env))));
  await withEnv({ ...ARX, ARAMEX_DDP: '1', ARAMEX_DDP_ROUTES: 'AE-KW, ae-sa', ARAMEX_TRANSIT_DAYS: '3-6' }, () => withFetch(fake, async () => {
    const out = await ship.compare(body);
    assert.deepEqual(out.options.map((o) => [o.id, o.shipping_minor, o.days_min, o.days_max]), [['aramex:PPX', 3000, 3, 6]]);
  }));
});

test('Aramex: a refusal says why and what is not set, never the credentials; the admin test asks a main Aramex route', async () => {
  const no = { HasErrors: true, Notifications: [{ Code: 'ERR01', Message: 'ClientInfo - Invalid username or password' }] };
  const secret = { ARAMEX_USERNAME: 'user_fake', ARAMEX_PASSWORD: 'pass_fake', ARAMEX_ACCOUNT: '60531487', ARAMEX_PIN: '654321', ARAMEX_ENTITY: undefined, ARAMEX_COUNTRY: undefined };
  const aramex = require('../src/ship/aramexProvider');
  const refused = (env) => withEnv(env, () => withFetch(async () => reply(no), () => aramex.quote(shipment('GB', 'AE')).then(() => null, (e) => e.message)));
  const bare = await refused(secret);
  assert.equal(bare, 'Aramex: rate refused — ERR01 ClientInfo - Invalid username or password (not set: ARAMEX_ENTITY, ARAMEX_COUNTRY)');
  for (const v of ['user_fake', 'pass_fake', '60531487', '654321']) assert.ok(!bare.includes(v));
  assert.equal(await refused({ ...secret, ARAMEX_ENTITY: 'LON', ARAMEX_COUNTRY: 'GB' }), 'Aramex: rate refused — ERR01 ClientInfo - Invalid username or password');
  let sent;
  await withEnv({ ...ARX, ARAMEX_ENTITY: 'LON', ARAMEX_COUNTRY: 'GB' }, () => withFetch(async (url, o) => { sent = JSON.parse(o.body); return reply({ HasErrors: false, TotalAmount: { CurrencyCode: 'EUR', Value: 30 } }); }, async () => assert.equal((await require('../src/ship/index').test('aramex')).ok, true)));
  assert.deepEqual([sent.OriginAddress.CountryCode, sent.DestinationAddress.CountryCode, sent.ClientInfo.AccountEntity, sent.ClientInfo.AccountCountryCode], ['GB', 'AE', 'LON', 'GB']);
});

test('one live carrier failing does not hide the others', async () => {
  await withEnv({ ...EP, ...DHL }, () => withFetch(async (url) => {
    if (new URL(url).hostname === 'api.easypost.com') return reply({ error: { message: 'down' } }, 500);
    return reply({ products: [{ productName: 'EXPRESS WORLDWIDE', productCode: 'P', totalPrice: [{ currencyType: 'BILLC', price: 40, priceCurrency: 'EUR' }], deliveryCapabilities: { totalTransitDays: '2' } }] });
  }, async () => {
    const warn = console.warn; console.warn = () => {};
    try {
      const out = await ship.compare({ from: { country: 'GB', city: 'London' }, to: { country: 'US', city: 'NYC' }, parcels: [parcel], goods: { value: 100, description: 'Shirts' } });
      assert.equal(out.partial, true);
      assert.deepEqual(out.options.map((o) => o.carrier), ['DHL Express']);
    } finally { console.warn = warn; }
  }));
});

test('admin can switch off a live offer seen in a price check, and set the customs clearance fee', () => {
  const v = ship.saveSettings({ disabled: ['easypost:FedEx-INTERNATIONAL_PRIORITY'], ddp_fee_minor: 250 }, null);
  assert.equal(v.ddp_fee_minor, 250);
  assert.equal(v.services.find((s) => s.id === 'easypost:FedEx-INTERNATIONAL_PRIORITY').on, false);
  assert.throws(() => ship.saveSettings({ disabled: ['evil:../x'] }, null), { status: 400 });
  assert.throws(() => ship.saveSettings({ ddp_fee_minor: 10001 }, null), { status: 400 });
});
