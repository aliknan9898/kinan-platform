// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Every step a customer's order, parcel or shipment goes through, as one list: which message is sent and by which way.
 * `tell()` writes the bell of the app, sends the push and the email; `mail()` sends only the email, for steps whose push is
 * already written in src/notify.js. Each step and customer gets one email (`key`). Every step email
 * is off until an admin switches it on in Admin → Shipping hub → Step notifications; the push of a step can be switched off
 * there. The message stays in the app's bell, so nothing is lost.
 */
const db = require('../db');
const { httpError } = require('../auth');
const { config } = require('../config');

const SETTINGS = 'set_journey';
const date = (v, ar) => new Date(v).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { timeZone: 'Europe/Malta', weekday: 'long', day: 'numeric', month: 'long' });
/** id: [group, push is written elsewhere, English [title, text], Arabic [title, text], button]. */
const S = (group, elsewhere, en, ar, button = 'shipment') => ({ group, elsewhere, en, ar, button });
const STEPS = {
  order_procuring: S('order', true, ['We are preparing your order', () => 'We are buying your items from the seller. We will tell you when they reach our warehouse.'], ['نجهّز طلبك الآن', () => 'نشتري منتجاتك من البائع، وسنخبرك عند وصولها إلى مستودعنا.'], 'order'),
  order_parcel: S('order', false, ['A parcel of your order arrived at our warehouse', (v) => `${v.got} of ${v.total} parcels of this order are in our warehouse.`], ['وصل جزء من طلبك إلى مستودعنا', (v) => `وصل ${v.got} من ${v.total} من طرود هذا الطلب إلى مستودعنا.`], 'order'),
  order_ready: S('order', true, ['Your order is complete in our warehouse', () => 'Everything arrived. We will now pack it for shipping.'], ['اكتمل طلبك في مستودعنا', () => 'وصلت كل المنتجات، وسنجهّزها الآن للشحن.'], 'order'),
  order_cancelled: S('order', true, ['Your order was cancelled', (v) => (v.refunded ? 'The money goes back to the way you paid.' : 'Nothing was charged for it.')], ['أُلغي طلبك', (v) => (v.refunded ? 'يعود المبلغ إلى وسيلة الدفع التي استخدمتها.' : 'لم يُخصم أي مبلغ مقابله.')], 'order'),
  parcel_received: S('storage', true, ['Your parcel arrived at our warehouse', () => 'It is kept under your Kinan ID. We will measure it next.'], ['وصل طردك إلى مستودعنا', () => 'نحفظه باسم معرّف Kinan الخاص بك، وسنقيسه في الخطوة التالية.'], 'storage'),
  parcel_measured: S('storage', false, ['Your parcel is measured', (v) => `${v.kg} kg · ${v.size} cm. You can now compare shipping prices for it.`], ['تم قياس طردك', (v) => `${v.kg} كغ · ${v.size} سم. يمكنك الآن مقارنة أسعار شحنه.`], 'storage'),
  storage_ending: S('storage', false, ['Your free storage is ending', (v) => `Free storage ends on ${date(v.until)}. Send the parcel or combine it with others before then.`], ['التخزين المجاني على وشك الانتهاء', (v) => `ينتهي التخزين المجاني يوم ${date(v.until, true)}. أرسل الطرد أو اجمعه مع غيره قبل ذلك.`], 'storage'),
  collect_ready: S('storage', false, ['Your parcels are ready to go in one box', (v) => `${v.count} parcels are waiting. Confirm and we will pack them together.`], ['طرودك جاهزة للتجميع في صندوق واحد', (v) => `عدد الطرود المنتظرة: ${v.count}. أكّد لنجمعها معًا.`], 'storage'),
  collect_boxed: S('storage', true, ['Your parcels are in one box', () => 'We will measure the box, then you choose how to send it.'], ['جُمعت طرودك في صندوق واحد', () => 'سنقيس الصندوق، ثم تختار طريقة شحنه.'], 'storage'),
  collect_choose: S('storage', false, ['Your box is ready: choose a shipping line', (v) => (v.line ? `Best price now: ${v.line}. Next departure: ${date(`${v.departs_on}T12:00:00Z`)}.` : 'Compare the prices and book.')], ['صندوقك جاهز: اختر خط الشحن', (v) => (v.line ? `أفضل سعر الآن: ${v.line}. الرحلة القادمة: ${date(`${v.departs_on}T12:00:00Z`, true)}.` : 'قارن الأسعار ثم احجز.')], 'storage'),
  parcel_sent: S('shipment', false, ['Your parcel left our warehouse', (v) => `${v.carrier} · ${v.tracking}`], ['غادر طردك مستودعنا', (v) => `${v.carrier} · ${v.tracking}`]),
  ship_delivered: S('shipment', true, ['Your shipment was delivered', () => 'Thank you for shipping with Kinan.'], ['تم تسليم شحنتك', () => 'شكرًا لاختيارك Kinan للشحن.']),
  ship_cancelled: S('shipment', true, ['Your booking was cancelled', () => 'Nothing will be sent for this booking.'], ['أُلغي حجزك', () => 'لن يُرسل شيء بموجب هذا الحجز.']),
  ship_refunded: S('shipment', true, ['Your booking was refunded', () => 'The money goes back to the way you paid.'], ['أُعيد مبلغ حجزك', () => 'يعود المبلغ إلى وسيلة الدفع التي استخدمتها.']),
  ship_stage: S('shipment', true, ['Shipment update', (v) => v.en], ['تحديث على شحنتك', (v) => v.ar]),
  care_update: S('storage', true, ['Update on your parcel service', (v) => v.en], ['تحديث على خدمة طردك', (v) => v.ar], 'storage')
};
const BUTTON = { order: ['View your order', 'عرض طلبك'], storage: ['Open my parcels', 'فتح طرودي'], shipment: ['Follow the shipment', 'متابعة الشحنة'] };
const LOCAL = /^\/(?![/\\])/;

// `off`: phone notifications switched off. `mail_on`: emails switched on
const saved = () => { const s = db.settings.get(SETTINGS) || {}; return { off: s.off || [], mail_on: s.mail_on || [] }; };
const wants = (step, way) => (way === 'email' ? saved().mail_on.includes(step) : !saved().off.includes(`${step}:${way}`));
function build(step, { ref = null, vars = {} }) {
  const s = STEPS[step]; if (!s) throw new Error(`Unknown step ${step}`);
  const side = (l) => ({ title: ref && step === 'ship_stage' ? s[l][1](vars) : s[l][0], line: s[l][1](vars) });
  return { s, en: side('en'), ar: side('ar') };
}
/** The email of one step. `to`: for a booking made without an account. */
function mail(step, userId, { key, ref = null, url = '/', vars = {}, to = null, lang } = {}) {
  if (!wants(step, 'email')) return Promise.resolve(null);
  const u = userId ? db.users.get(userId) : null; const address = to || u?.email;
  if (!address || (u && u.status === 'deleted')) return Promise.resolve(null);
  const { s, en, ar } = build(step, { ref, vars }); const link = `${config.publicBaseUrl}${LOCAL.test(url) ? url : '/'}`; const [bEn, bAr] = BUTTON[s.button];
  const lines = (x, label) => [...(x.line && x.line !== x.title ? [x.line] : []), ...(ref ? [`${label}: ${ref}`] : [])];
  return require('../mailer').send({ to: address, key: key ? `journey:${key}` : undefined, kind: 'order', app: s.button === 'storage' ? 'warehouse' : undefined, lang: lang || undefined,
    subject: ref ? `${en.title} — ${ref}` : en.title, title: en.title, lines: lines(en, 'Reference'), button: { text: bEn, url: link },
    ar: { subject: ref ? `${ar.title} — ${ref}` : ar.title, title: ar.title, lines: lines(ar, 'المرجع'), button: { text: bAr, url: link } } }).catch(() => null);
}
/** Bell, push and email together. */
function tell(step, userId, { key, ref = null, url = '/', vars = {} } = {}) {
  if (!userId) return null;
  const { en, ar } = build(step, { ref, vars });
  require('../push').toUser(userId, { title: en.title, body: en.line, url, tag: key || step, ar: { title: ar.title, body: ar.line }, silent: !wants(step, 'push') });
  return mail(step, userId, { key, ref, url, vars });
}

/** Admin: the list with its switches. A push written in src/notify.js cannot be switched off here. */
function adminView() { return Object.entries(STEPS).map(([id, s]) => ({ id, group: s.group, title: s.en[0], title_ar: s.ar[0], push: wants(id, 'push'), push_fixed: s.elsewhere, email: wants(id, 'email') })); }
function set(step, way, on) {
  if (!Object.hasOwn(STEPS, step) || !['push', 'email'].includes(way) || typeof on !== 'boolean') throw httpError(400, 'Unknown notification');
  if (way === 'push' && STEPS[step].elsewhere) throw httpError(409, 'This phone notification is always on');
  const next = saved(); const [field, name, listed] = way === 'email' ? ['mail_on', step, on] : ['off', `${step}:${way}`, !on];
  next[field] = next[field].filter((x) => x !== name); if (listed) next[field].push(name);
  if (db.settings.get(SETTINGS)) db.settings.update(SETTINGS, next); else db.settings.insert({ id: SETTINGS, ...next });
  return adminView();
}

module.exports = { STEPS, tell, mail, wants, adminView, set };
