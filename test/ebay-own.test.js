'use strict';
/* eBay own stock: the dog lead goes out as one listing with a photo per colour, a fixed price, MaltaPost postage from
   Malta, only item specifics eBay accepts — and nothing is sent before Publish. The eBay client is mocked. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ebay-own-'));
const db = require('../src/db');

const calls = [];
const fake = {
  connected: () => true, env: () => 'production', status: () => ({ account: 'kn-test' }),
  kid: (el, n) => (el?.kids || []).find((k) => k.name === n), kidsOf: (el, n) => (el?.kids || []).filter((k) => k.name === n),
  async trading(call) {
    calls.push(['TRADING', call]);
    const svc = (code, intl, desc) => ({ name: 'ShippingServiceDetails', kids: [{ name: 'ShippingService', text: code }, { name: 'InternationalService', text: String(intl) }, { name: 'ValidForSellingFlow', text: 'true' }, { name: 'Description', text: desc }] });
    return { kids: [svc('UK_RoyalMailFirstClassStandard', false, 'Royal Mail 1st Class'), svc('UK_TrackedDeliveryFromAbroad', false, 'Tracked delivery from abroad'), svc('UK_IntlTrackedPostage', true, 'International tracked postage')] };
  },
  async api(method, p, body) {
    calls.push([method, p, body]);
    if (p.endsWith('_policy') && method === 'GET') return { paymentPolicies: [{ name: 'Kinan payment', paymentPolicyId: 'PAY1' }], returnPolicies: [{ name: 'Kinan 30-day returns', returnPolicyId: 'RET1', returnsAccepted: true, returnPeriod: { value: 30 } }], fulfillmentPolicies: [] };
    if (p === '/sell/account/v1/fulfillment_policy' && method === 'POST') return { fulfillmentPolicyId: 'SHIP1' };
    if (p.includes('get_default_category_tree_id')) return { categoryTreeId: '3' };
    if (p.includes('get_category_suggestions')) return { categorySuggestions: [{ category: { categoryId: '1', categoryName: 'Toys' } }, { category: { categoryId: '20748', categoryName: 'Leads' } }] };
    if (p.includes('get_item_aspects_for_category')) return { aspects: [
      { localizedAspectName: 'Brand', aspectConstraint: { aspectRequired: true, aspectMode: 'FREE_TEXT' }, aspectValues: [{ localizedValue: 'Unbranded' }] },
      { localizedAspectName: 'Type', aspectConstraint: { aspectRequired: true, aspectMode: 'SELECTION_ONLY' }, aspectValues: [{ localizedValue: 'Lead' }, { localizedValue: 'Retractable Lead' }] },
      { localizedAspectName: 'Colour', aspectConstraint: { aspectRequired: false, aspectMode: 'FREE_TEXT', aspectEnabledForVariations: true } },
      { localizedAspectName: 'Features', aspectConstraint: { aspectMode: 'SELECTION_ONLY', itemToAspectCardinality: 'MULTI' }, aspectValues: [{ localizedValue: 'Reflective' }, { localizedValue: 'Retractable' }, { localizedValue: 'Waterproof' }] },
      { localizedAspectName: 'Dog Size', aspectConstraint: { aspectMode: 'SELECTION_ONLY', itemToAspectCardinality: 'MULTI' }, aspectValues: [{ localizedValue: 'Small' }, { localizedValue: 'Medium' }, { localizedValue: 'Large' }] },
      { localizedAspectName: 'Pattern', aspectConstraint: { aspectRequired: true, aspectMode: 'SELECTION_ONLY' }, aspectValues: [{ localizedValue: 'Solid' }, { localizedValue: 'Other' }] }
    ] };
    if (p === '/sell/inventory/v1/offer' && method === 'POST') return { offerId: `OF-${body.sku}` };
    if (p.endsWith('publish_by_inventory_item_group')) return { listingId: '187654321098' };
    return {};
  }
};
require.cache[require.resolve('../src/ebay/client')] = { id: 'x', filename: 'x', loaded: true, exports: fake };
const own = require('../src/services/ebayOwn');

test('the draft is ready and nothing has been sent to eBay', () => {
  const v = own.view();
  const x = v.items.find((i) => i.key === 'leash');
  assert.strictEqual(x.title.length <= 80, true);
  assert.deepStrictEqual(x.variants.map((i) => [i.colour, i.qty]), [['Mint Green', 5], ['Blue', 1], ['Pink', 3]]);
  assert.ok(x.variants.every((i) => /^https:\/\/.+\/assets\/ebay-leash-/.test(i.image)));
  for (const f of x.variants.map((i) => i.image).concat(x.images)) assert.ok(fs.existsSync(path.join(__dirname, '../public/assets', path.basename(f))), f);
  assert.match(x.description, /AG8 \(LR1120\)/); assert.match(x.description, /not included/); assert.match(x.description, /1-year seller warranty/); assert.match(x.description, /5 m \(16 ft\)/);
  assert.strictEqual(x.listing_id, null);
  assert.strictEqual(calls.length, 0);
});

test('edits are checked', () => {
  assert.throws(() => own.save('leash', { title: 'x'.repeat(81) }), /80/);
  assert.throws(() => own.save('leash', { variants: [{ colour: 'Mint Green', qty: 0 }, { colour: 'Blue', qty: 0 }, { colour: 'Pink', qty: 0 }] }), /stock/);
  assert.throws(() => own.save('leash', { description: '<p>hello there this is long enough to pass the length check ok</p><img src=x onerror=alert(1)>' }), /scripts/);
  own.save('leash', { variants: [{ colour: 'Blue', qty: 2 }] });
  assert.strictEqual(own.view().items[0].variants.find((v) => v.colour === 'Blue').qty, 2);
  own.save('leash', { variants: [{ colour: 'Blue', qty: 1 }] });
});

test('publish: Malta location, MaltaPost postage UK + Europe, photo per colour, fixed price, accepted specifics only', async () => {
  const r = await own.publish('leash');
  assert.strictEqual(r.listing_id, '187654321098');
  assert.strictEqual(r.url, 'https://www.ebay.co.uk/itm/187654321098');
  const loc = calls.find((c) => /\/location\//.test(c[1]));
  assert.strictEqual(loc[2].location.address.country, 'MT');
  const ship = calls.find((c) => c[1] === '/sell/account/v1/fulfillment_policy' && c[0] === 'POST')[2];
  assert.strictEqual(ship.marketplaceId, 'EBAY_GB');
  const [home, abroad] = ship.shippingOptions;
  assert.deepStrictEqual([home.optionType, home.shippingServices[0].shippingServiceCode, home.shippingServices[0].shippingCost.value], ['DOMESTIC', 'UK_TrackedDeliveryFromAbroad', '8.50']);
  assert.deepStrictEqual([abroad.optionType, abroad.shippingServices[0].shippingServiceCode, abroad.shippingServices[0].shippingCost.value, abroad.shippingServices[0].shipToLocations.regionIncluded[0].regionName], ['INTERNATIONAL', 'UK_IntlTrackedPostage', '8.50', 'Europe']);
  const items = calls.filter((c) => c[0] === 'PUT' && c[1].includes('/inventory_item/'));
  assert.deepStrictEqual(items.map((c) => [decodeURIComponent(c[1].split('/').pop()), c[2].availability.shipToLocationAvailability.quantity, c[2].product.aspects.Colour[0]]),
    [['KNN-LEASH-MINT-GREEN', 5, 'Mint Green'], ['KNN-LEASH-BLUE', 1, 'Blue'], ['KNN-LEASH-PINK', 3, 'Pink']]);
  assert.match(items[1][2].product.imageUrls[0], /ebay-leash-blue\.jpg$/, 'each colour leads with its own photo');
  const a = items[0][2].product.aspects;
  assert.deepStrictEqual(a.Type, ['Retractable Lead']);
  assert.deepStrictEqual(a.Features.sort(), ['Reflective', 'Retractable']);
  assert.deepStrictEqual(a['Dog Size'], ['Small', 'Medium']);
  assert.deepStrictEqual(a.Pattern, ['Other'], 'a required specific is always filled');
  assert.ok(!('Material' in a), 'not a specific of this category');
  const offers = calls.filter((c) => c[1] === '/sell/inventory/v1/offer');
  assert.ok(offers.every((c) => c[2].pricingSummary.price.value === '19.99' && c[2].pricingSummary.price.currency === 'GBP' && c[2].categoryId === '20748' && c[2].format === 'FIXED_PRICE'));
  assert.deepStrictEqual(offers[0][2].listingPolicies, { paymentPolicyId: 'PAY1', returnPolicyId: 'RET1', fulfillmentPolicyId: 'SHIP1' });
  const group = calls.find((c) => c[1].includes('inventory_item_group'))[2];
  assert.deepStrictEqual(group.variesBy.aspectsImageVariesBy, ['Colour']);
  assert.deepStrictEqual(group.variesBy.specifications[0].values, ['Mint Green', 'Blue', 'Pink']);
  assert.strictEqual(own.view().items[0].listing_id, '187654321098');
});

test('a failure says at which step it stopped', async () => {
  const keep = fake.api;
  fake.api = async (m, p, b) => { if (p.endsWith('publish_by_inventory_item_group')) throw Object.assign(new Error('eBay: Overseas warehouse not approved'), { status: 400 }); return keep(m, p, b); };
  await assert.rejects(own.publish('leash'), /Stopped at “publish”: eBay: Overseas warehouse/);
  assert.strictEqual(own.view().items[0].last_error.stage, 'publish');
  fake.api = keep;
});

test('routes are admin-only', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/server.js'), 'utf8');
  for (const r of ["'GET', '/api/admin/ebay/own', ADMIN", "'PUT', '/api/admin/ebay/own/:key', ADMIN", "'POST', '/api/admin/ebay/own/:key/publish', ADMIN", "'POST', '/api/admin/ebay/own/:key/end', ADMIN"]) assert.ok(src.includes(r), r);
});
