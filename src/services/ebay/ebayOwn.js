'use strict';
/**
 * eBay: the owner's own stock (not a CJ product). One Buy It Now listing with colour options, each colour with its own
 * photo and quantity, a fixed price, buyer-paid MaltaPost postage from Malta, and the description written by the owner.
 * Admin → eBay → "Own stock". Nothing is sent to eBay until the owner presses Publish.
 *
 *  - drafts are kept in settings `ebay_own` (one per product key); the dog lead is the first one
 *  - publish(): item location (Malta) → payment/return policies → a postage policy (UK + Europe, flat rate) →
 *    category + item specifics checked against eBay's list → one inventory item per colour → offers → variation group
 *    (photos vary by colour) → publish. Publishing again updates the same listing.
 */
const db = require('../../db');
const ebay = require('../../ebay/client');
const config = require('../../config');

const SID = 'ebay_own';
const MK = 'EBAY_GB'; const CUR = 'GBP'; const LANG = 'en-GB';
const LOCATION_KEY = 'kinan-own-mt';
const list = (v) => (Array.isArray(v) ? v : []);
const httpError = (status, message) => Object.assign(new Error(message), { status });
const base = () => (config.publicBaseUrl || 'https://kinan.shop').replace(/\/+$/, '');
const money = (v) => Number(v).toFixed(2);

const LEASH_DESCRIPTION = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222;max-width:800px">
<h2 style="font-size:20px">5m Retractable Dog Lead with LED Torch, Brake Lock &amp; Poo Bag Dispenser</h2>
<p>An all-in-one walking lead for small and medium dogs: a retractable lead, a built-in LED torch for evening walks and a detachable poo bag dispenser, all in one comfortable handle.</p>
<p><b>Colours:</b> Mint Green, Blue, Pink</p>
<ul>
<li><b>Brake &amp; lock:</b> press the button to stop the lead at the length you want, then use the lock/free switch to hold it there or release it.</li>
<li><b>360&deg; tangle-free:</b> the lead turns freely so it does not twist while your dog moves around you.</li>
<li><b>LED torch:</b> built into the top of the handle for walks in the dark.</li>
<li><b>Poo bag dispenser:</b> detachable holder; turn it gently to fit it back onto the handle.</li>
<li><b>5 m (16 ft) reflective lead:</b> nylon lead with reflective trim for better visibility at night, and a metal clip.</li>
<li><b>Comfortable grip:</b> textured, non-slip handle.</li>
</ul>
<p><b>Suitable for:</b> small and medium dogs.</p>
<p><b>Please note:</b> the torch takes <b>AG8 (LR1120) button cell</b> batteries, which are <b>not included</b> due to postage restrictions on batteries.</p>
<p><b>Specifications:</b> lead length 5 m (16 ft) &middot; size approx. 15.5 &times; 14 cm &middot; weight approx. 350 g &middot; ABS handle, nylon lead.</p>
<p><b>Postage:</b> sent from Malta with MaltaPost, tracked. Buyers outside the EU may have to pay import VAT or duties.</p>
<p><b>Warranty:</b> 1-year seller warranty against manufacturing faults. This does not affect your statutory rights.</p>
<p><b>In the box:</b> 1 &times; retractable lead with LED torch and poo bag dispenser. Poo bags and batteries are not included.</p>
</div>`;

/** The first product: the owner's retractable dog lead (9 in stock in Malta). */
const DEFAULTS = {
  leash: {
    key: 'leash', sku: 'KNN-LEASH',
    title: '5m Retractable Dog Lead with LED Torch, Brake Lock & Poo Bag Dispenser',
    price: 19.99, postage_uk: 8.5, postage_europe: 8.5, handling_days: 3, weight_kg: 0.5,
    description: LEASH_DESCRIPTION,
    images: ['/assets/ebay-leash-all-colours.jpg', '/assets/ebay-leash-mint-lifestyle.jpg'],
    variants: [
      { colour: 'Mint Green', qty: 5, image: '/assets/ebay-leash-mint.jpg' },
      { colour: 'Blue', qty: 1, image: '/assets/ebay-leash-blue.jpg' },
      { colour: 'Pink', qty: 3, image: '/assets/ebay-leash-pink.jpg' }
    ],
    // item specifics wanted; each is checked against eBay's own list for the category before it is sent
    aspects: {
      Brand: ['Unbranded'], MPN: ['Does Not Apply'], Type: ['Retractable Lead', 'Retractable Leash', 'Lead'],
      Material: ['Nylon', 'Plastic'], 'Dog Size': ['Small', 'Medium'], Size: ['Small', 'Medium'],
      Features: ['Retractable', 'Reflective', 'With Light', 'LED', 'Lockable', 'Adjustable'],
      'Suitable For': ['Dog'], 'Lead Length': ['5 m'], Length: ['5 m'], 'Country/Region of Manufacture': ['China']
    },
    category_query: 'retractable dog lead'
  }
};

function store() { return db.settings.get(SID) || { id: SID, items: {} }; }
function put(key, patch) {
  const s = store(); const items = { ...(s.items || {}), [key]: { ...(s.items?.[key] || {}), ...patch } };
  if (db.settings.get(SID)) db.settings.update(SID, { items }); else db.settings.insert({ id: SID, items });
  return items[key];
}
function draft(key) {
  const d = DEFAULTS[key];
  if (!d) throw httpError(404, 'Unknown product');
  const saved = store().items?.[key] || {};
  return { ...d, ...saved, aspects: d.aspects, category_query: d.category_query, sku: d.sku, key };
}
const abs = (u) => (/^https:\/\//.test(u) ? u : `${base()}${u.startsWith('/') ? '' : '/'}${u}`);
const listingUrl = (id) => (ebay.env() === 'production' ? `https://www.ebay.co.uk/itm/${id}` : `https://sandbox.ebay.co.uk/itm/${id}`);

function view() {
  return {
    connected: ebay.connected(), env: ebay.env(), account: ebay.connected() ? ebay.status().account || null : null,
    items: Object.keys(DEFAULTS).map((k) => {
      const d = draft(k);
      return { key: k, title: d.title, price: d.price, postage_uk: d.postage_uk, postage_europe: d.postage_europe, handling_days: d.handling_days, description: d.description,
        images: d.images.map(abs), variants: d.variants.map((v) => ({ ...v, image: abs(v.image) })), listing_id: d.listing_id || null, url: d.listing_id ? listingUrl(d.listing_id) : null,
        published_at: d.published_at || null, ended_at: d.ended_at || null, last_error: d.last_error || null, notes: d.notes || [] };
    })
  };
}

/** Owner edits from the admin form (only these fields). */
function save(key, b = {}) {
  const d = draft(key);
  const patch = {};
  if ('title' in b) { const t = String(b.title || '').trim(); if (!t || t.length > 80) throw httpError(400, 'Title: 1 to 80 characters'); patch.title = t; }
  if ('price' in b) { const n = Number(b.price); if (!(n >= 0.99 && n <= 5000)) throw httpError(400, 'Price: £0.99 to £5,000'); patch.price = Math.round(n * 100) / 100; }
  for (const f of ['postage_uk', 'postage_europe']) if (f in b) { const n = Number(b[f]); if (!(n >= 0 && n <= 100)) throw httpError(400, 'Postage: £0 to £100'); patch[f] = Math.round(n * 100) / 100; }
  if ('handling_days' in b) { const n = Number(b.handling_days); if (!(Number.isInteger(n) && n >= 1 && n <= 10)) throw httpError(400, 'Handling time: 1 to 10 days'); patch.handling_days = n; }
  if ('description' in b) { const t = String(b.description || '').trim(); if (t.length < 50 || t.length > 20000) throw httpError(400, 'Description: 50 to 20,000 characters'); if (/<script|javascript:|\bon\w+\s*=/i.test(t)) throw httpError(400, 'eBay does not allow scripts in descriptions'); patch.description = t; }
  if ('variants' in b) {
    const want = list(b.variants);
    patch.variants = d.variants.map((v) => {
      const n = want.find((x) => x && x.colour === v.colour);
      const q = n ? Number(n.qty) : v.qty;
      if (!(Number.isInteger(q) && q >= 0 && q <= 999)) throw httpError(400, `${v.colour}: quantity 0 to 999`);
      return { ...v, qty: q };
    });
    if (!patch.variants.some((v) => v.qty > 0)) throw httpError(400, 'At least one colour needs stock');
  }
  put(key, patch);
  return view();
}

// ---------------- eBay pieces ----------------

async function ensureLocation() {
  // Malta only (no street address): eBay needs a city and a region, so both are "Malta"
  await ebay.api('POST', `/sell/inventory/v1/location/${LOCATION_KEY}`, {
    location: { address: { city: 'Malta', stateOrProvince: 'Malta', country: 'MT' } },
    locationTypes: ['WAREHOUSE'], name: 'Kinan Malta', merchantLocationStatus: 'ENABLED'
  }).catch((e) => { if (!/already exists|25803/i.test(`${e.message} ${list(e.errors).map((x) => x.errorId).join(' ')}`)) throw e; });
  return LOCATION_KEY;
}

let services = null;
/** eBay UK's postage services, from eBay itself: one for UK buyers (sent from abroad) and one for Europe. */
async function postageServices() {
  if (services) return services;
  const r = await ebay.trading('GeteBayDetails', '<DetailName>ShippingServiceDetails</DetailName>', { marketplace: MK });
  const all = ebay.kidsOf(r, 'ShippingServiceDetails').map((x) => ({
    code: ebay.kid(x, 'ShippingService')?.text, intl: ebay.kid(x, 'InternationalService')?.text === 'true', ok: ebay.kid(x, 'ValidForSellingFlow')?.text !== 'false',
    name: ebay.kid(x, 'Description')?.text || ''
  })).filter((x) => x.code && x.ok);
  const find = (arr, ...tests) => { for (const t of tests) { const hit = arr.find((x) => t.test(`${x.code} ${x.name}`)); if (hit) return hit.code; } return null; };
  const home = all.filter((x) => !x.intl); const abroad = all.filter((x) => x.intl);
  services = {
    uk: find(home, /^UK_TrackedDeliveryFromAbroad\b/, /FromAbroad.*Tracked|Tracked.*FromAbroad/i, /FromAbroad/i),
    europe: find(abroad, /Tracked/i, /Royal ?Mail ?International|IntlStandard|InternationalStandard/i, /Standard/i) || abroad[0]?.code || null
  };
  console.log(`[ebay-own] postage services: UK ${services.uk || 'none'} · Europe ${services.europe || 'none'}`);
  return services;
}

async function policiesFor(d) {
  const get = (kind) => ebay.api('GET', `/sell/account/v1/${kind}_policy`, undefined, { query: { marketplace_id: MK } }).then((j) => list(j[`${kind}Policies`]));
  const [pp, rp, fp] = await Promise.all([get('payment'), get('return'), get('fulfillment')]);
  const cat = [{ name: 'ALL_EXCLUDING_MOTORS_VEHICLES' }];
  let payment = pp.find((x) => x.name === 'Kinan payment') || pp[0];
  if (!payment) payment = await ebay.api('POST', '/sell/account/v1/payment_policy', { name: 'Kinan payment', marketplaceId: MK, categoryTypes: cat });
  let ret = rp.find((x) => x.name === 'Kinan 30-day returns') || rp.find((x) => x.returnsAccepted && Number(x.returnPeriod?.value) >= 14);
  if (!ret) ret = await ebay.api('POST', '/sell/account/v1/return_policy', { name: 'Kinan 30-day returns', marketplaceId: MK, categoryTypes: cat, returnsAccepted: true, returnPeriod: { value: 30, unit: 'DAY' }, refundMethod: 'MONEY_BACK', returnShippingCostPayer: 'BUYER' });
  const sv = await postageServices();
  if (!sv.uk) throw httpError(400, 'eBay UK offers no postage service for parcels sent from abroad on this account');
  const notes = [];
  const options = [{ optionType: 'DOMESTIC', costType: 'FLAT_RATE', shippingServices: [{ shippingServiceCode: sv.uk, freeShipping: Number(d.postage_uk) === 0, shippingCost: { value: money(d.postage_uk), currency: CUR }, sortOrder: 1 }] }];
  if (sv.europe) options.push({ optionType: 'INTERNATIONAL', costType: 'FLAT_RATE', shippingServices: [{ shippingServiceCode: sv.europe, shippingCost: { value: money(d.postage_europe), currency: CUR }, shipToLocations: { regionIncluded: [{ regionName: 'Europe' }] }, sortOrder: 1 }] });
  else notes.push('eBay offered no international service: posting to the UK only');
  const name = 'Kinan Malta - MaltaPost tracked';
  const body = {
    name, description: 'Sent from Malta with MaltaPost, tracked.', marketplaceId: MK, categoryTypes: cat,
    handlingTime: { value: d.handling_days, unit: 'DAY' }, localPickup: false, freightShipping: false, shippingOptions: options
  };
  const have = fp.find((x) => x.name === name);
  let fulfil;
  if (have) { await ebay.api('PUT', `/sell/account/v1/fulfillment_policy/${have.fulfillmentPolicyId}`, body); fulfil = have.fulfillmentPolicyId; }
  else fulfil = (await ebay.api('POST', '/sell/account/v1/fulfillment_policy', body)).fulfillmentPolicyId;
  return { listingPolicies: { paymentPolicyId: payment.paymentPolicyId, returnPolicyId: ret.returnPolicyId, fulfillmentPolicyId: fulfil }, notes };
}

/** Category from eBay's suggestions (a lead/leash one first) and its item specifics list. */
async function categoryFor(d) {
  const t = await ebay.api('GET', `/commerce/taxonomy/v1/get_default_category_tree_id`, undefined, { user: false, query: { marketplace_id: MK } });
  const tid = t.categoryTreeId;
  const j = await ebay.api('GET', `/commerce/taxonomy/v1/category_tree/${tid}/get_category_suggestions`, undefined, { user: false, query: { q: d.category_query } });
  const sug = list(j.categorySuggestions).map((x) => x.category).filter(Boolean);
  const c = sug.find((x) => /lead|leash/i.test(x.categoryName)) || sug[0];
  if (!c) throw httpError(400, 'eBay found no category for this product');
  const a = await ebay.api('GET', `/commerce/taxonomy/v1/category_tree/${tid}/get_item_aspects_for_category`, undefined, { user: false, query: { category_id: c.categoryId } });
  return { id: c.categoryId, name: c.categoryName, aspects: list(a.aspects) };
}

/** Our wanted specifics, kept only where eBay's list for the category accepts them; required ones always filled. */
function specificsFor(d, cat) {
  const meta = new Map(cat.aspects.map((x) => [String(x.localizedAspectName).toLowerCase(), x]));
  const colourMeta = cat.aspects.find((x) => /^colou?r$/i.test(x.localizedAspectName));
  const colourName = colourMeta?.localizedAspectName || 'Colour';
  const out = {}; const skipped = [];
  for (const [name, wanted] of Object.entries(d.aspects)) {
    const m = meta.get(name.toLowerCase());
    if (!m) continue; // not a specific of this category
    const real = m.localizedAspectName;
    if (out[real] || real === colourName) continue;
    const allowed = list(m.aspectValues).map((v) => v.localizedValue);
    const multi = m.aspectConstraint?.itemToAspectCardinality === 'MULTI';
    let vals = wanted;
    if (m.aspectConstraint?.aspectMode === 'SELECTION_ONLY' && allowed.length) vals = wanted.map((w) => allowed.find((o) => o.toLowerCase() === w.toLowerCase())).filter(Boolean);
    else if (allowed.length) vals = wanted.map((w) => allowed.find((o) => o.toLowerCase() === w.toLowerCase()) || w);
    vals = [...new Set(vals)];
    if (!vals.length) { skipped.push(real); continue; }
    out[real] = multi ? vals.slice(0, 10) : [vals[0]];
  }
  for (const m of cat.aspects.filter((x) => x.aspectConstraint?.aspectRequired)) {
    const real = m.localizedAspectName;
    if (out[real] || real === colourName) continue;
    const allowed = list(m.aspectValues).map((v) => v.localizedValue);
    out[real] = [allowed.find((v) => /does not apply|unbranded|other/i.test(v)) || allowed[0] || 'Does Not Apply'];
    skipped.push(`${real} (filled with "${out[real][0]}")`);
  }
  return { aspects: out, colourName, skipped };
}

async function offerFor(body) {
  try { return (await ebay.api('POST', '/sell/inventory/v1/offer', body, { lang: LANG })).offerId; }
  catch (e) {
    if (body.regulatory && /regulator|responsible ?person|manufacturer|productSafety/i.test(e.message)) { const { regulatory, ...rest } = body; return offerFor(rest); }
    const have = await ebay.api('GET', '/sell/inventory/v1/offer', undefined, { query: { sku: body.sku, marketplace_id: MK } }).catch(() => ({}));
    const o = list(have.offers)[0];
    if (!o) throw e;
    await ebay.api('PUT', `/sell/inventory/v1/offer/${o.offerId}`, body, { lang: LANG });
    return o.offerId;
  }
}

let busy = false;
/** Put the product on eBay UK (or update the live listing). Returns the eBay item ID and link. */
async function publish(key) {
  if (busy) throw httpError(409, 'Already publishing');
  if (!ebay.connected()) throw httpError(409, 'Kinan is not signed in to eBay (Connect eBay in Admin → eBay)');
  busy = true;
  const d = draft(key);
  let stage = 'location';
  try {
    if (!d.variants.some((v) => v.qty > 0)) throw httpError(400, 'No stock');
    const loc = await ensureLocation();
    stage = 'policies';
    const { listingPolicies, notes } = await policiesFor(d);
    stage = 'category';
    const cat = await categoryFor(d);
    const { aspects, colourName, skipped } = specificsFor(d, cat);
    if (skipped.length) notes.push(`Item specifics eBay did not take as written: ${skipped.join(', ')}`);
    const shared = d.images.map(abs);
    const reg = require('../catalog/gpsr').ebayRegulatory({});
    stage = 'items';
    const skus = [];
    for (const v of d.variants) {
      const sku = `${d.sku}-${v.colour.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`;
      const img = abs(v.image);
      await ebay.api('PUT', `/sell/inventory/v1/inventory_item/${encodeURIComponent(sku)}`, {
        availability: { shipToLocationAvailability: { quantity: v.qty } }, condition: 'NEW',
        product: { title: d.title, description: d.description, aspects: { ...aspects, [colourName]: [v.colour] }, imageUrls: [img, ...shared].slice(0, 12) },
        packageWeightAndSize: { weight: { value: d.weight_kg, unit: 'KILOGRAM' } }
      }, { lang: LANG });
      stage = `offer ${v.colour}`;
      await offerFor({
        sku, marketplaceId: MK, format: 'FIXED_PRICE', availableQuantity: v.qty, categoryId: cat.id, listingDescription: d.description,
        listingPolicies, merchantLocationKey: loc, pricingSummary: { price: { value: money(d.price), currency: CUR } },
        ...(reg ? { regulatory: reg } : {})
      });
      skus.push(sku);
    }
    stage = 'group';
    const gk = `${d.sku}-GROUP`;
    await ebay.api('PUT', `/sell/inventory/v1/inventory_item_group/${encodeURIComponent(gk)}`, {
      title: d.title, description: d.description, imageUrls: [...shared, ...d.variants.map((v) => abs(v.image))].slice(0, 12), aspects,
      variantSKUs: skus, variesBy: { aspectsImageVariesBy: [colourName], specifications: [{ name: colourName, values: d.variants.map((v) => v.colour) }] }
    }, { lang: LANG });
    stage = 'publish';
    const r = await ebay.api('POST', '/sell/inventory/v1/offer/publish_by_inventory_item_group', { inventoryItemGroupKey: gk, marketplaceId: MK });
    const id = r.listingId;
    put(key, { listing_id: id, group: gk, skus, category: cat.id, category_name: cat.name, published_at: Date.now(), ended_at: null, last_error: null, notes, env: ebay.env() });
    console.log(`[ebay-own] ${key} live: item ${id} (${cat.name}) ${listingUrl(id)}`);
    return { listing_id: id, url: listingUrl(id), category: cat.name, notes };
  } catch (e) {
    const msg = `${stage}: ${e.message}`.slice(0, 600);
    put(key, { last_error: { stage, message: e.message, at: Date.now() } });
    console.warn(`[ebay-own] ${key} failed at ${msg}`);
    throw Object.assign(httpError(e.status || 400, `Stopped at “${stage}”: ${e.message}`), { stage });
  } finally { busy = false; }
}

/** Take the listing off eBay (the draft stays). */
async function end(key) {
  const d = draft(key);
  if (!d.group || !d.listing_id) throw httpError(409, 'Not on eBay');
  await ebay.api('POST', '/sell/inventory/v1/offer/withdraw_by_inventory_item_group', { inventoryItemGroupKey: d.group, marketplaceId: MK });
  put(key, { ended_at: Date.now(), listing_id: null });
  console.log(`[ebay-own] ${key} ended`);
  return view();
}

module.exports = { view, save, publish, end, specificsFor, DEFAULTS, _reset: () => { services = null; busy = false; } };
