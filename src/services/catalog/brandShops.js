// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Specialised shops run by the company itself (KINAN COMMERCE LTD), each under its own brand name: one shop per
 * kind of product, filled from the Kinan catalogue (the products Kinan sources and reviews) at Kinan's retail price.
 *
 * - The owner creates them once from Admin → Shops. Each gets a seller login (shop e-mail + a random temporary
 *   password). The passwords are generated on the server and returned once, inside a PDF for the owner; only their
 *   hashes are stored. They must be changed at the first sign-in. They are never in the code, the logs or the chat.
 * - Every shop page says the shop is operated by KINAN COMMERCE LTD (the trader behind it: UK/EU consumer law).
 * - fill(): adds the catalogue products of the shop's departments that it does not have yet (a daily job).
 */
const crypto = require('crypto');
const db = require('../../db');
const auth = require('../../auth');
const { config } = require('../../config');

const SHOPS = [
  { slug: 'casanova', name: 'Casa Nova', depts: ['home-kitchen'], colors: ['#C2410C', '#FFF4EC'],
    en: 'Smart kitchen tools, cookware, storage and everything that makes home life easier — practical, good-looking and easy to clean.',
    ar: 'أدوات مطبخ ذكية، وأواني طبخ، وتنظيم وتخزين، وكل ما يسهّل الحياة في البيت — عملية وجميلة وسهلة التنظيف.' },
  { slug: 'lumenloft', name: 'Lumen & Loft', depts: ['home-decor'], colors: ['#7C5C2E', '#FBF6EC'],
    en: 'Lighting, wall décor, bedding and fragrance to make every room warm and personal.',
    ar: 'إضاءة، وديكور جدران، ومفروشات، وروائح تجعل كل غرفة دافئة وتشبهك.' },
  { slug: 'greenpatio', name: 'Green Patio', depts: ['garden-outdoor'], colors: ['#2F6B3A', '#EFF7EE'],
    en: 'Solar lights, gardening tools, camping and patio essentials for life outdoors.',
    ar: 'إضاءة شمسية، وأدوات الحدائق، ومستلزمات التخييم والجلسات الخارجية.' },
  { slug: 'pawhaven', name: 'Paw Haven', depts: ['pets'], colors: ['#B45309', '#FFF7E6'],
    en: 'Toys, beds, feeding and grooming for dogs and cats — chosen for happy, comfortable pets.',
    ar: 'ألعاب، وأسرّة، وتغذية، وعناية للكلاب والقطط — مختارة لراحة وسعادة حيواناتك.' },
  { slug: 'glowtheory', name: 'Glow Theory', depts: ['beauty'], colors: ['#BE185D', '#FDF0F6'],
    en: 'Hair styling, skin-care tools, nails and wellness — beauty tools for every day.',
    ar: 'تصفيف الشعر، وأدوات العناية بالبشرة، والأظافر، والاسترخاء — أدوات جمال لكل يوم.' },
  { slug: 'peakmotion', name: 'Peak Motion', depts: ['sports'], colors: ['#1D4ED8', '#EEF3FF'],
    en: 'Home fitness, cycling, swimming and running gear to keep you moving.',
    ar: 'معدات اللياقة المنزلية، والدراجات، والسباحة، والجري لتبقى في حركة دائماً.' },
  { slug: 'voltcorner', name: 'Volt Corner', depts: ['electronics', 'phone'], colors: ['#0E7490', '#ECFBFE'],
    en: 'Audio, smart gadgets, chargers, cases and phone accessories that work with your devices.',
    ar: 'سماعات، وأجهزة ذكية، وشواحن، وأغطية، وإكسسوارات هواتف تناسب أجهزتك.' },
  { slug: 'drivegear', name: 'Drive Gear', depts: ['car'], colors: ['#374151', '#F2F4F7'],
    en: 'Car organisers, phone holders, cleaning and in-car tech for every journey.',
    ar: 'منظمات السيارة، وحوامل الهاتف، والتنظيف، وتقنيات السيارة لكل رحلة.' },
  { slug: 'littlenest', name: 'Little Nest', depts: ['baby-kids', 'toys'], colors: ['#7C3AED', '#F5F0FF'],
    en: 'Baby care, feeding, kids room and toys that are safe, fun and made to last.',
    ar: 'العناية بالرضّع، والتغذية، وغرفة الأطفال، وألعاب آمنة وممتعة وتدوم.' },
  { slug: 'urbanthread', name: 'Urban Thread', depts: ['fashion'], colors: ['#111827', '#F6F5F2'],
    en: 'Bags, watches, jewellery and everyday accessories with a clean modern style.',
    ar: 'حقائب، وساعات، ومجوهرات، وإكسسوارات يومية بأسلوب عصري أنيق.' },
  // Dec 2026: every department has its own shop. Logos and covers: scripts/make-shop-art.js
  { slug: 'motoforge', name: 'Moto Forge', depts: ['motorcycle'], colors: ['#B42318', '#FDF1EF'],
    en: 'Motorcycle spare parts, lights, riding gear and accessories for the road and the workshop.',
    ar: 'قطع غيار الدراجات النارية، والإضاءة، ومعدات الركوب، والإكسسوارات للطريق والورشة.' },
  { slug: 'partsdepot', name: 'Parts Depot', depts: ['auto-parts'], colors: ['#1F3A5F', '#EDF3FA'],
    en: 'Car spare parts, bulbs, filters and diagnostic tools to keep your car running.',
    ar: 'قطع غيار السيارات، والمصابيح، والفلاتر، وأدوات الفحص لتبقى سيارتك جاهزة.' },
  { slug: 'spokeworks', name: 'Spoke Works', depts: ['bikes'], colors: ['#0F766E', '#ECFAF7'],
    en: 'Bicycle parts, repair tools and accessories for every ride.',
    ar: 'قطع الدراجات الهوائية، وأدوات الإصلاح، والإكسسوارات لكل رحلة.' },
  { slug: 'reelharbor', name: 'Reel Harbor', depts: ['fishing'], colors: ['#075985', '#EAF6FD'],
    en: 'Fishing lures, reels, rods and tackle boxes for sea and lake.',
    ar: 'طُعم الصيد، والبكرات، والقصبات، وصناديق الأدوات للبحر والبحيرة.' },
  { slug: 'chordhouse', name: 'Chord House', depts: ['music'], colors: ['#7C2D12', '#FCF3EC'],
    en: 'Instruments, strings, tuners and accessories for players of every level.',
    ar: 'آلات موسيقية، وأوتار، وأجهزة ضبط، وإكسسوارات لكل المستويات.' },
  { slug: 'safenest', name: 'Safe Nest', depts: ['home-security'], colors: ['#1E40AF', '#EEF3FF'],
    en: 'Cameras, doorbells, alarms and locks to look after your home.',
    ar: 'كاميرات، وأجراس، وإنذارات، وأقفال للعناية بأمان بيتك.' },
  { slug: 'brightbrew', name: 'Bright Brew', depts: ['appliances'], colors: ['#9A3412', '#FFF4EC'],
    en: 'Small appliances for the kitchen and home: blenders, kettles, steamers and more.',
    ar: 'أجهزة صغيرة للمطبخ والبيت: خلاطات، وغلايات، ومكاوي بخار، وغيرها.' },
  { slug: 'fixtureworks', name: 'Fixture Works', depts: ['hardware'], colors: ['#334155', '#F1F5F9'],
    en: 'Switches, electrical accessories, taps, showers and bathroom fittings.',
    ar: 'مفاتيح، ومستلزمات كهربائية، وحنفيات، ودُش، وتجهيزات الحمّام.' },
  { slug: 'handybench', name: 'Handy Bench', depts: ['tools-diy'], colors: ['#A16207', '#FEFAEB'],
    en: 'Hand tools, drill accessories and workshop storage for every repair.',
    ar: 'عدد يدوية، وملحقات المثاقب، وتنظيم الورشة لكل إصلاح.' },
  { slug: 'deskory', name: 'Deskory', depts: ['office'], colors: ['#4338CA', '#F0F0FF'],
    en: 'Desk organisers, stationery and study essentials.',
    ar: 'منظمات المكتب، والقرطاسية، ومستلزمات الدراسة.' },
  { slug: 'calmroot', name: 'Calm Root', depts: ['health-wellness'], colors: ['#166534', '#EFFAF2'],
    en: 'Relaxation, sleep, posture and personal-care products for everyday comfort.',
    ar: 'منتجات للاسترخاء، والنوم، ودعم القوام، والعناية الشخصية لراحة كل يوم.' },
  { slug: 'roamkit', name: 'Roam Kit', depts: ['travel'], colors: ['#0279B7', '#EBF7FE'],
    en: 'Packing cubes, travel pillows, adapters and luggage accessories.',
    ar: 'مكعبات تنظيم الحقائب، ووسائد السفر، والمحوّلات، وإكسسوارات الأمتعة.' },
  { slug: 'confettilane', name: 'Confetti Lane', depts: ['party-crafts'], colors: ['#A21CAF', '#FCF0FE'],
    en: 'Party decorations, craft kits and gift ideas for every occasion.',
    ar: 'زينة الحفلات، وأطقم الحِرف، وأفكار الهدايا لكل مناسبة.' },
  { slug: 'pixelden', name: 'Pixel Den', depts: ['gaming'], colors: ['#5B21B6', '#F4F0FF'],
    en: 'Controller stands, gaming mice, keyboards and console accessories.',
    ar: 'حوامل أذرع التحكم، وفأرات ولوحات مفاتيح الألعاب، وإكسسوارات الأجهزة.' }
];
const MIN_PRODUCTS = 12; // live products a department needs before its shop is opened by itself

const emailOf = (s) => `${s.slug}@kinan.shop`;
const findShop = (s) => db.sellers.find((x) => x.brand_slug === s.slug);
function companyAccount(seller, shop = SHOPS.find((entry) => entry.slug === seller?.brand_slug)) {
  if (!shop || seller?.operated_by_company !== true) return null;
  const user = db.users.get(seller.user_id);
  return user?.role === 'seller' && user.email === emailOf(shop) && user.seller_id === seller.id ? user : null;
}

function isCompanyApproved(seller) {
  return Boolean(seller?.company_approval && companyAccount(seller));
}

function approvePending(owner) {
  const pending = SHOPS.map((shop) => findShop(shop)).filter((seller) => seller?.status === 'pending');
  if (pending.some((seller) => !companyAccount(seller) || ['submitted', 'rejected'].includes(seller.kyc?.state))) {
    throw auth.httpError(409, 'Review company shop accounts before activation');
  }
  const company_approval = { by: owner, at: Date.now() };
  for (const seller of pending) {
    db.sellers.update(seller.id, { status: 'active', company_approval, kyc_required_at: null });
  }
  return pending.length;
}

/** A random temporary password: 14 characters, letters and digits that are easy to read (no 0/O, 1/l/I). */
function tempPassword() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = ''; const bytes = crypto.randomBytes(32);
  for (let i = 0; out.length < 14; i++) out += A[bytes[i] % A.length];
  return `${out.slice(0, 5)}-${out.slice(5, 10)}-${out.slice(10)}`;
}
const description = (s) => `${s.en}\n\n${s.ar}`;

function localizedDescription(seller, lang) {
  const definition = seller.operated_by_company && SHOPS.find((shop) => shop.slug === seller.brand_slug);
  // Keep seller-authored edits intact. Existing seeded descriptions contain both languages.
  if (!definition || seller.description !== description(definition)) return seller.description;
  return lang === 'ar' ? definition.ar : definition.en;
}


/**
 * Create the shops that do not exist yet; with `reset`, give every brand shop a new temporary password.
 * `slugs` limits both to these shops (the other shops keep their password and stay signed in).
 */
function create({ reset = false, shared = false, owner = null, slugs = null } = {}) {
  const chosen = slugs ? SHOPS.filter((s) => slugs.includes(s.slug)) : SHOPS;
  if (slugs && chosen.length !== new Set(slugs).size) throw auth.httpError(404, 'Unknown company shop');
  if (reset) {
    const existing = chosen.map(findShop).filter(Boolean);
    if (existing.some((seller) => !companyAccount(seller))) {
      throw auth.httpError(409, 'Review company shop accounts before resetting passwords');
    }
    if (shared && existing.length !== chosen.length) {
      throw auth.httpError(409, 'Create all company shops before setting a shared password');
    }
  }
  const sharedPassword = reset && shared ? tempPassword() : null;
  const out = [];
  for (const s of chosen) {
    let seller = findShop(s); let password = null;
    if (!seller) {
      password = tempPassword();
      const email = emailOf(s);
      if (auth.usersByEmail(email).length) throw auth.httpError(409, `${email} is already used by another account`);
      const user = db.users.insert({ email, name: s.name, role: 'seller', status: 'active', pass: auth.hashPassword(password), must_change_password: true, created_by: 'brand_shops' });
      seller = db.sellers.insert({
        user_id: user.id, shop_name: s.name, brand_slug: s.slug, operated_by_company: true, status: 'active', company_approval: { by: owner, at: Date.now() },
        commission_pct: 0, auto_pay: false, taobao: null, description: description(s), return_policy: '',
        logo: `/assets/shop-${s.slug}-logo.png`, cover: `/assets/shop-${s.slug}-cover.jpg`,
        terms: { version: auth.SELLER_TERMS_VERSION, accepted_at: Date.now(), by: 'company' }
      });
      db.users.update(user.id, { seller_id: seller.id });
    } else if (reset) {
      password = sharedPassword || tempPassword();
      db.users.update(seller.user_id, { pass: auth.hashPassword(password), must_change_password: true });
      for (const x of db.sessions.all((y) => y.user_id === seller.user_id)) db.sessions.remove(x.id);
    }
    out.push({ slug: s.slug, name: s.name, id: seller.id, email: emailOf(s), password, specialty: s.en.split(' — ')[0].split('.')[0] });
  }
  return out;
}

/** Add the catalogue products of each brand shop's departments it does not have yet (up to `max` per shop per run). */
async function fill({ max = 60 } = {}) {
  const kc = require('./kinanCatalog'); const live = require('../suppliers/importEvents'); const guard = require('../suppliers/importGuard');
  const kinan = require('../orders/buyforme').systemSeller().id;
  const res = {};
  for (const s of SHOPS) {
    const seller = findShop(s); if (!seller || seller.status !== 'active') continue;
    if (await guard.full()) { live.emit('Shops', 'paused', { reason: 'Server memory is almost full' }); break; } // a shop's copy is a full product
    const have = new Set(db.listings.peek((l) => l.seller_id === seller.id && l.from_kinan && l.status !== 'removed').map((l) => l.from_kinan));
    const want = db.listings.peek((l) => l.seller_id === kinan && l.status === 'active' && ['cj', 'aliexpress'].includes(l.source) && !have.has(l.id)
      && (l.collections || []).some((c) => s.depts.includes(c)) && (l.images || []).length >= 3 && (l.skus || []).some((k) => k.stock > 0 && k.cost_sale > 0))
      .sort((a, b) => (Number(b.sourcing?.quality) || 0) - (Number(a.sourcing?.quality) || 0) || (b.created_at || 0) - (a.created_at || 0))
      .slice(0, max);
    let added = 0;
    for (const l of want) {
      // Same price as in the Kinan store; never under the Kinan price
      const prices = {};
      for (const k of l.skus || []) if (k.cost_sale > 0) { const kp = kc.kinanPrice(k, l); prices[k.mp_sku_id] = Math.round(Math.max(Number(k.price) || 0, kp * 1.15, kp + 1) * 100) / 100; }
      try { kc.add(seller, l.id, { prices }); added++; } catch { /* sold out or changed: next */ }
      if (added % 10 === 0) await new Promise((r) => setImmediate(r)); // keep the site responsive
    }
    res[s.slug] = added;
    if (added) live.emit('Shops', 'shop_filled', { title: s.name, dept: s.depts[0], count: added, id: seller.id });
  }
  return res;
}

// ---------------- a shop for every department, opened by itself ----------------
const AUTO_ID = 'set_brand_shops';
const autoEnabled = () => db.settings.get(AUTO_ID)?.auto !== false;
function setAuto(on) {
  const doc = { auto: Boolean(on) };
  if (db.settings.get(AUTO_ID)) db.settings.update(AUTO_ID, doc); else db.settings.insert({ id: AUTO_ID, ...doc });
  return autoEnabled();
}

/** Per shop: the live products its departments have in the Kinan catalogue, and whether it is open. */
function coverage() {
  const kinan = require('../orders/buyforme').SYSTEM_SELLER;
  const counts = {}; const copies = {};
  for (const l of db.listings.peek()) {
    if (l.status !== 'active') continue;
    if (l.seller_id === kinan) for (const c of l.collections || []) counts[c] = (counts[c] || 0) + 1;
    else if (l.from_kinan) copies[l.seller_id] = (copies[l.seller_id] || 0) + 1;
  }
  const sellers = new Map(db.sellers.peek((x) => x.brand_slug).map((x) => [x.brand_slug, x]));
  return {
    auto: autoEnabled(), min_products: MIN_PRODUCTS,
    shops: SHOPS.map((s) => {
      const seller = sellers.get(s.slug);
      return { slug: s.slug, name: s.name, logo: `/assets/shop-${s.slug}-logo.png`, dept: s.depts[0], id: seller?.id || null, status: seller?.status || null,
        available: s.depts.reduce((n, d) => n + (counts[d] || 0), 0), products: seller ? copies[seller.id] || 0 : 0 };
    })
  };
}

/**
 * Open the shops whose departments now have enough products. Nobody knows the password of a shop opened this way
 * (only its hash is stored): the owner makes a new one from Admin → Shops when a person must sign in to it.
 * Starts only after the owner has created the first company shops, and never re-opens a paused or suspended shop.
 */
function openReady() {
  const now = coverage();
  if (!now.auto || !now.shops.some((s) => s.id)) return [];
  const opened = [];
  for (const s of now.shops.filter((x) => !x.id && x.available >= MIN_PRODUCTS)) {
    try {
      const [made] = create({ slugs: [s.slug], owner: 'auto' });
      opened.push(made.slug);
      require('../suppliers/importEvents').emit('Shops', 'shop_opened', { title: s.name, dept: s.dept, count: s.available, id: made.id });
    } catch (e) { console.warn('[brand-shops] open', s.slug, e.message); }
  }
  return opened;
}

let ticking = false;
async function tick() {
  if (ticking) return null;
  ticking = true;
  try { const opened = openReady(); const filled = await fill({ max: 200 }); return { opened, filled }; } finally { ticking = false; }
}

/** The credentials PDF for the owner (only the shops whose password was just set). */
function credentialsPdf(list) {
  const { PDF } = require('../../pdf');
  const doc = new PDF({ title: 'Shop sign-in details', author: config.operator.name });
  const L = 48; const R = doc.w - 48; const INK = '#14213D'; const MUTED = '#5F6B7A';
  require('../../pdfBrand').letterhead(doc, 'admin', { title: 'CONFIDENTIAL', margin: L });
  doc.text('Shop sign-in details — CONFIDENTIAL', L, 114, { size: 16, bold: true, color: INK });
  doc.text(`${config.operator.name} · created ${new Date().toISOString().slice(0, 10)}`, L, 132, { size: 9, color: MUTED });
  let y = 156;
  for (const ln of doc.wrap('Sign in at https://kinan.shop/seller. Temporary passwords must be changed to a unique password for each shop at first sign-in. Keep this file private, give each person only their own line, and delete the file once the passwords are changed.', R - L, 9)) { doc.text(ln, L, y, { size: 9, color: MUTED }); y += 12; }
  y += 10;
  doc.text('Shop', L, y, { size: 9, bold: true, color: INK }); doc.text('Specialty', L + 120, y, { size: 9, bold: true, color: INK });
  doc.text('Username (e-mail)', L + 236, y, { size: 9, bold: true, color: INK }); doc.text('Temporary password', R, y, { size: 9, bold: true, color: INK, align: 'right' });
  y += 6; doc.line(L, y, R, y, { color: '#D0D5DD', width: 0.6 }); y += 16;
  for (const s of list.filter((x) => x.password)) {
    doc.text(s.name, L, y, { size: 10, bold: true, color: INK });
    doc.text(String(s.specialty).slice(0, 24), L + 120, y, { size: 8.5, color: MUTED });
    doc.text(s.email, L + 236, y, { size: 9.5, color: INK });
    doc.text(s.password, R, y, { size: 10.5, bold: true, color: INK, align: 'right' });
    y += 24;
  }
  return doc.toBuffer();
}

module.exports = { SHOPS, MIN_PRODUCTS, coverage, openReady, setAuto, tick, create, fill, credentialsPdf, tempPassword, approvePending, isCompanyApproved, localizedDescription };
