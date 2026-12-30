// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Admin → Shipping hub: one view over the shipping companies, lines, departures, warehouses, stock and collection plans, with
 * what needs a person now. Everything is read from the live records, so fixing a cause removes its line.
 */
const db = require('../db');
const { httpError } = require('../auth');
const companies = require('../ship/companies');
const collect = require('./collect');
const storedShip = require('./storedShip');
const customerWarehouses = require('./customerWarehouses');

const DAY = 86400e3;
/** The trading and shipping hubs of China: [English, Arabic, Chinese, province, what comes from there]. A checklist of places, never an address. */
const HUBS = [
  ['Yiwu', 'إييوو', '义乌', 'Zhejiang', 'Small goods'], ['Guangzhou', 'غوانزو', '广州', 'Guangdong', 'Clothes, bags, cosmetics'], ['Shenzhen', 'شنتشن', '深圳', 'Guangdong', 'Electronics; Hong Kong flights'],
  ['Dongguan', 'دونغوان', '东莞', 'Guangdong', 'Electronics, shoes'], ['Foshan', 'فوشان', '佛山', 'Guangdong', 'Furniture, ceramics'], ['Zhongshan', 'تشونغشان', '中山', 'Guangdong', 'Lighting'],
  ['Hangzhou', 'هانغتشو', '杭州', 'Zhejiang', 'Online shops, clothes'], ['Ningbo', 'نينغبو', '宁波', 'Zhejiang', 'Sea port, home goods'], ['Wenzhou', 'ونتشو', '温州', 'Zhejiang', 'Shoes, glasses'],
  ['Shanghai', 'شنغهاي', '上海', 'Shanghai', 'Air and sea hub'], ['Suzhou', 'سوتشو', '苏州', 'Jiangsu', 'Wedding clothes, silk'], ['Quanzhou', 'تشيوانتشو', '泉州', 'Fujian', 'Sportswear, shoes'],
  ['Xiamen', 'شيامن', '厦门', 'Fujian', 'Sea port'], ['Qingdao', 'تشينغداو', '青岛', 'Shandong', 'Sea port, hair goods'], ['Tianjin', 'تيانجين', '天津', 'Tianjin', 'Sea port of the north'],
  ['Beijing', 'بكين', '北京', 'Beijing', 'Air hub'], ['Baoding', 'باودينغ', '保定', 'Hebei', 'Bags'], ['Zhengzhou', 'تشنغتشو', '郑州', 'Henan', 'Rail and air hub'],
  ['Wuhan', 'ووهان', '武汉', 'Hubei', 'Central hub'], ['Chengdu', 'تشنغدو', '成都', 'Sichuan', 'Rail to Europe'], ['Chongqing', 'تشونغتشينغ', '重庆', 'Chongqing', 'Rail to Europe'],
  ["Xi'an", 'شيآن', '西安', 'Shaanxi', 'Rail to Europe'], ['Urumqi', 'أورومتشي', '乌鲁木齐', 'Xinjiang', 'Road and rail to Central Asia']
];
const plain = (s) => String(s || '').toLowerCase().replace(/[\s'’-]/g, '');
function coverage(warehouses) {
  const cn = warehouses.filter((w) => w.country === 'CN').map((w) => plain(`${w.city} ${w.line2} ${w.region} ${w.local_address || ''}`));
  return HUBS.map(([en, ar, zh, province, goods]) => ({ en, ar, zh, province, goods, warehouses: cn.filter((x) => x.includes(plain(en)) || x.includes(zh)).length }));
}

// ------------------------------------------------------------------ stock
const CAPACITY = 'set_warehouse_capacity';
const capacities = () => db.settings.get(CAPACITY)?.list || {};
const inHouse = (p) => ['received', 'qc_failed'].includes(p.status);
/** What a parcel is waiting for, in the order staff can act on it. */
function stateOf(p, o) {
  if (p.status === 'qc_failed') return 'qc_failed';
  if (!p.order_id && !p.customer_id) return 'unmatched';
  if (p.order_id) return !o ? 'unmatched' : ['cancelled', 'refunded'].includes(o.status) ? 'order_closed' : o.status === 'ready_to_ship' ? (o.hold ? 'held' : 'ready') : 'waiting_order';
  const b = storedShip.bookingOf(p); if (b) return b.tracking ? 'hand_over' : 'booked';
  if (storedShip.holdOf(p)) return 'service';
  return p.weight_g > 0 && p.length_cm > 0 ? 'stored' : 'measure';
}
function stock(warehouses, now = Date.now()) {
  const orders = new Map(); const order = (id) => { if (!orders.has(id)) orders.set(id, db.orders.get(id) || null); return orders.get(id); };
  const key = (p) => warehouses.find((w) => w.key === p.warehouse_key || (w.aliases || []).includes(p.warehouse_key))?.key || null;
  const rows = db.parcels.all(inHouse).map((p) => ({
    id: p.id, tracking: p.tracking, warehouse_key: key(p), warehouse: p.warehouse_name || null, location: p.location || null, weight_g: p.weight_g || null, received_at: p.received_at || null,
    age_days: p.received_at ? Math.floor((now - p.received_at) / DAY) : null, kinan_id: p.kinan_id || null, customer: p.customer_id ? db.users.get(p.customer_id)?.name || '' : null, order_ref: p.order_id ? p.order_id.slice(-8).toUpperCase() : null, state: stateOf(p, p.order_id ? order(p.order_id) : null)
  })).sort((a, b) => (a.received_at || 0) - (b.received_at || 0));
  const caps = capacities();
  const places = [...warehouses.map((w) => ({ key: w.key, name: w.name })), { key: null, name: null }].map((w) => {
    const mine = rows.filter((r) => r.warehouse_key === w.key); const capacity = w.key ? caps[w.key] || null : null;
    return { ...w, parcels: mine.length, weight_g: mine.reduce((n, r) => n + (r.weight_g || 0), 0), oldest_days: Math.max(0, ...mine.map((r) => r.age_days || 0)), capacity, used_pct: capacity ? Math.round(mine.length / capacity * 100) : null };
  }).filter((w) => w.key || w.parcels);
  return { places, total: rows.length, parcels: rows.slice(0, 500) };
}
/** Move a parcel to another shelf, or to another warehouse once it is really there. Kept in the parcel's own history. */
async function relocate(id, b, user) {
  const p = db.parcels.get(String(id)); if (!p || !inHouse(p)) throw httpError(404, 'This parcel is not in a warehouse');
  const location = String(b?.location ?? p.location ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 40) || null;
  const w = b?.warehouse_key ? await customerWarehouses.pick(b.warehouse_key) : null; const now = db.parcels.get(p.id);
  if (!inHouse(now)) throw httpError(409, 'This parcel has just left');
  const change = w && w.key !== now.warehouse_key;
  if (change) storedShip.assertFree(now); // its price and its box were made for the warehouse it is in
  db.parcels.update(p.id, { location, ...(change ? { warehouse_key: w.key, warehouse_name: w.name } : {}), moves: [...(now.moves || []), { at: Date.now(), by: user.id, from: [now.warehouse_name || null, now.location || null], to: [w?.name || now.warehouse_name || null, location] }].slice(-30) });
  return view();
}
async function setCapacity(b) {
  const w = await customerWarehouses.pick(b?.warehouse_key); if (!w) throw httpError(400, 'Choose a warehouse from the list');
  const n = b.capacity === null || b.capacity === '' ? null : Number(b.capacity); if (n !== null && (!Number.isInteger(n) || n < 1 || n > 1e6)) throw httpError(400, 'Capacity in parcels: a whole number from 1');
  const list = { ...capacities() }; if (n === null) delete list[w.key]; else list[w.key] = n;
  if (db.settings.get(CAPACITY)) db.settings.update(CAPACITY, { list }); else db.settings.insert({ id: CAPACITY, list });
  return view();
}

// ------------------------------------------------------------------ what to do now
/** Shop orders of one customer to one address that are all ready: one box instead of several. */
function orderGroups() {
  const ready = require('./warehouse').lists().orders.filter((o) => o.can_ship);
  const seen = new Set(); const out = [];
  for (const o of ready) {
    if (seen.has(o.id)) continue;
    const ids = [o.id, ...(o.combine_with || [])]; ids.forEach((x) => seen.add(x));
    if (ids.length > 1) out.push({ recipient: o.recipient, destination: o.destination, orders: ids.map((x) => x.slice(-8).toUpperCase()) });
  }
  return out;
}
function todo({ list, places, parcels, plans, groups, departures, warehouses }, now = Date.now()) {
  const n = (state) => parcels.filter((p) => p.state === state).length; const s = collect.settings(); const out = [];
  const add = (level, code, count, tab, detail = null) => { if (count) out.push({ level, code, count, tab, detail }); };
  const lines = list.flatMap((c) => c.lines.map((l) => ({ ...l, company: c.name })));
  add('bad', 'expired', lines.filter((l) => l.problem === 'expired').length, 'companies', lines.filter((l) => l.problem === 'expired').map((l) => `${l.company} · ${l.name}`).slice(0, 5).join(', '));
  add('warn', 'expires_soon', lines.filter((l) => l.expires_soon && !l.problem).length, 'companies');
  add('warn', 'terms', lines.filter((l) => l.problem === 'terms').length, 'companies');
  const closing = departures.filter((d) => d.cutoff_at - now <= DAY); add('warn', 'closing', closing.length, 'schedule', closing.map((d) => `${d.company} · ${d.line}`).slice(0, 5).join(', '));
  add('bad', 'hand_over', n('hand_over'), 'stock'); add('warn', 'measure', n('measure'), 'stock'); add('warn', 'unmatched', n('unmatched'), 'stock'); add('bad', 'qc_failed', n('qc_failed'), 'stock');
  add('warn', 'old', parcels.filter((p) => p.age_days >= s.free_days).length, 'stock');
  add('bad', 'full', places.filter((p) => p.used_pct >= 90).length, 'stock', places.filter((p) => p.used_pct >= 90).map((p) => p.name).join(', '));
  add('ok', 'order_groups', groups.length, 'collect'); add('ok', 'plans_ready', plans.filter((p) => p.status === 'ready').length, 'collect');
  add('warn', 'no_open_cn', warehouses.some((w) => w.country === 'CN' && w.open) ? 0 : 1, 'warehouses');
  const rank = { bad: 0, warn: 1, ok: 2 }; return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

async function view(now = Date.now()) {
  const warehouses = await customerWarehouses.staffList(); const list = companies.adminList(now); const departures = companies.schedule({ now });
  const st = stock(warehouses, now); const plans = await collect.adminList(); const groups = orderGroups();
  const api = require('../ship/carrierRegistry').list().filter((p) => p.can_switch).map(({ id, name, status, active }) => ({ id, name, status, active }));
  return {
    companies: list, api_companies: api, modes: companies.MODES, currencies: companies.CURRENCIES, countries: require('../countries').publicMarkets().map(([code, en, ar]) => [code, en, ar]),
    schedule: departures, closures: companies.closures(), warehouses: warehouses.map((w) => ({ key: w.key, name: w.name, country: w.country, city: w.city, region: w.region, open: w.open })), coverage: coverage(warehouses),
    stock: st, collect: { settings: collect.settings(), plans, groups }, steps: require('./journey').adminView(), offers: require('./weeklyOffers').adminView(),
    todo: todo({ list, places: st.places, parcels: st.parcels, plans, groups, departures, warehouses }, now)
  };
}
/** Prices of every company for one box from one of our warehouses, cheapest first, with Kinan's cost and profit. Nothing is booked. */
async function compare(b) {
  const w = (await customerWarehouses.staffList()).find((x) => x.key === b?.warehouse_key); if (!w) throw httpError(400, 'Choose a warehouse from the list');
  const box = b.box || {};
  return require('../ship/quotes').compareInternal({ from: { country: w.country, city: w.city, postal_code: w.postal_code }, to: { country: b.to_country, city: String(b.to_city || 'Main city'), postal_code: String(b.to_postal_code || '') }, parcels: [box], goods: { value: Number(b.value) || 50, description: 'General goods', items: 1 } }, { warehouse_key: w.key });
}

module.exports = { HUBS, coverage, stock, relocate, setCapacity, orderGroups, view, compare };
