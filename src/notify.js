// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Who gets which email. Every send has a key, so retries and re-syncs never email twice. */
const db = require('./db');
const { config } = require('./config');
const mailer = require('./mailer');

const base = () => config.publicBaseUrl;
const ref = (o) => o.id.slice(-8).toUpperCase();
const emailOf = (userId) => db.users.get(userId)?.email;
const sellerEmail = (sellerId) => emailOf(db.sellers.get(sellerId)?.user_id);
const fire = (p) => { Promise.resolve(p).catch(() => {}); };
const push = require('./push');
const sellerUser = (sellerId) => db.sellers.get(sellerId)?.user_id;
const money = (n, cur) => { try { return Number(n).toLocaleString('en-US', { style: 'currency', currency: String(cur || config.currency).toUpperCase() }); } catch { return `${n} ${cur}`; } };

/** A line's product page and photo (https only), for the email and for Gmail. */
function itemLinks(l) {
  const src = String(require('./services/media').hosted(l.image) || ''); const image = src.startsWith('/') ? base() + src : src;
  return { ...(l.listing_id ? { url: `${base()}/p/${l.listing_id}` } : {}), ...(/^https:\/\//.test(image) ? { image } : {}) };
}
/** The order at a glance on top of the buyer's and the seller's email. `unit`: the price of one, as a text. */
function orderCard(o, lines, amount, url, ar, sale, unit) {
  const n = lines.reduce((a, l) => a + l.qty, 0); const items = lines.map((l) => ({ title: l.title, qty: l.qty, props: l.props, price: unit(l.price), lineTotal: unit(l.price * l.qty), ...itemLinks(l) }));
  const placed = new Date(o.paid_at || o.created_at || Date.now()).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { timeZone: 'Europe/Malta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return {
    receipt: !sale, items, count: ar ? `عدد القطع: ${n} · من Kinan` : `${n} item${n === 1 ? '' : 's'} from Kinan`, status: sale ? (ar ? 'طلب جديد' : 'New order') : ar ? 'تم الطلب' : 'Order placed',
    facts: ar ? [['تاريخ الطلب', placed], ['رقم الطلب', ref(o)], [sale ? 'قيمة البيع' : 'المبلغ المدفوع', amount]] : [['Placed on', placed], ['Order number', ref(o)], [sale ? 'Sale value' : 'Total paid', amount]],
    buttons: [{ text: ar ? 'عرض الطلب' : 'View order', url }, ...(items[0]?.url ? [{ text: ar ? 'عرض المنتج' : 'View item', url: items[0].url }] : [])]
  };
}
/** The order's page by its number, on the site's own domain. It opens for its buyer only. */
const orderUrl = (o) => `${base()}/orders/${ref(o)}`;
/** The buyer's order for Gmail: "View order" and "Order placed" in the inbox list. Prices as charged; no address. */
function orderMarkup(o, paid, orderStatus = 'http://schema.org/OrderProcessing') {
  const priceCurrency = String(paid.currency).toUpperCase(); const url = orderUrl(o); const price = (n) => Number(n).toFixed(2);
  const orderDate = new Date(o.paid_at || o.created_at || Date.now()).toISOString(); const kinan = { '@type': 'Organization', name: 'KINAN' };
  return {
    '@type': 'Order', merchant: kinan, orderNumber: ref(o), orderDate, orderStatus, priceCurrency, price: price(paid.amount),
    priceSpecification: { '@type': 'PriceSpecification', validFrom: orderDate, price: price(paid.amount), priceCurrency }, url, potentialAction: { '@type': 'ViewAction', url },
    acceptedOffer: o.lines.map((l, i) => ({
      '@type': 'Offer',
      // sku: Kinan's product number; the supplier's own is never shown to customers. Every field is filled, so a checker has nothing to miss
      itemOffered: { '@type': 'Product', name: l.title, sku: String(l.listing_id || `${ref(o)}-${i + 1}`), url: `${base()}/shop`, image: `${base()}/assets/icon-512.png`, ...itemLinks(l) },
      price: price(l.price * (Number(paid.rate) || 1)), priceCurrency, eligibleQuantity: { '@type': 'QuantitativeValue', value: String(l.qty) }, seller: kinan
    }))
  };
}
/** The seller's sale: only a "View order" button. Not an Order, which Gmail would list among the seller's own purchases. */
const saleMarkup = (name, description) => ({ '@type': 'EmailMessage', description, potentialAction: { '@type': 'ViewAction', name, target: `${base()}/seller#/orders`, url: `${base()}/seller#/orders` } });

/** The buyer's confirmation of a paid order, with the invoice (PDF with the Kinan logo). `orderStatus`: a schema.org OrderStatus address. */
function orderConfirmation(o, { orderStatus } = {}) {
  const paid = require('./payments/stripe').chargeOf(o); const total = money(paid.amount, paid.currency);
  let attachments; try { const f = require('./services/ops').invoicePdf(o); attachments = [{ name: f.name, content: f.body.toString('base64') }]; } catch (e) { console.error('[invoice] pdf', e.message); }
  const card = (ar) => orderCard(o, o.lines, `${total} ${String(paid.currency).toUpperCase()}`, orderUrl(o), ar, false, (n) => money(n * (Number(paid.rate) || 1), paid.currency));
  return { kind: 'order', desk: 'shop', stamp: 'shop', markup: orderMarkup(o, paid, orderStatus), card: card(false), subject: `Kinan order confirmation: ${total} (${ref(o)})`, title: 'Thank you — your order is confirmed',
    ar: { card: card(true), subject: `تأكيد طلبك من Kinan: ${total} (${ref(o)}) ✅`, title: 'شكراً لك، تم تأكيد طلبك', lines: [`استلمنا دفعتك بقيمة ${total}.`, ...(attachments ? ['فاتورتك مرفقة بهذه الرسالة بصيغة PDF.'] : []), 'سنراسلك مجدداً عند شحن الطلب مع رقم التتبع.'] },
    lines: [`We received your payment of ${total}.`, ...(attachments ? ['Your invoice is attached to this email as a PDF.'] : []), 'We will email you again when it ships, with a tracking number.'], attachments };
}
function sendOrderConfirmationEmail(o, { lang, orderStatus } = {}) {
  return mailer.send({
    to: emailOf(o.buyer_id), key: `paid:${o.id}`,
    lang: lang ? mailer.mailLang(lang) : undefined,
    ...orderConfirmation(o, { orderStatus })
  });
}

/**
 * A 6-digit code to verify an email address. Short, and nothing else in it: no offer, no button.
 * The subject says what it is without the code: subjects are kept in the admin mail log and printed when email is not set up.
 */
function verificationCode(code, minutes) {
  if (!/^\d{6}$/.test(String(code))) throw new Error('A verification code has 6 digits');
  const c = String(code); const en = [`Your KINAN verification code is ${c}.`, `This code expires in ${minutes} minutes.`]; const ar = [`رمز التحقق الخاص بك من KINAN هو ${c}.`, `تنتهي صلاحية هذا الرمز خلال ${minutes} دقائق.`];
  return { desk: 'shop', app: 'shop', kind: 'verification', subject: 'Your KINAN verification code', title: 'Verify your email', preview: en.join(' '),
    otp: { label: 'Your verification code is:', code: c, text: en }, lines: [en[1], 'Do not share it with anyone. If you did not ask for it, ignore this email.'],
    ar: { subject: 'رمز التحقق الخاص بك من KINAN', title: 'تأكيد بريدك الإلكتروني', preview: ar.join(' '), otp: { label: 'رمز التحقق الخاص بك هو:', code: c, text: ar }, lines: [ar[1], 'لا تشاركه مع أحد. إذا لم تطلبه، فتجاهل هذه الرسالة.'] } };
}
/** `lang`: 'ar' or 'en'. The caller makes, stores (hashed), limits and checks the code. */
const sendVerificationCodeEmail = ({ to, code, lang, minutes = 10 }) => mailer.send({ to, lang: mailer.mailLang(lang), ...verificationCode(code, minutes) });

/** A seller's part of a paid order. */
function sellerMail(o, lines) {
  const n = lines.reduce((a, l) => a + l.qty, 0); const value = money(lines.reduce((a, l) => a + l.price * l.qty, 0), o.currency);
  const card = (ar) => orderCard(o, lines, value, `${base()}/seller#/orders`, ar, true, (x) => money(x, o.currency));
  return { kind: 'sale', app: 'seller', markup: saleMarkup('View order', `New order ${ref(o)}`), card: card(false), subject: `New order ${ref(o)} — ${n} item(s)`, title: 'You have a new order', lines: [],
    ar: { markup: saleMarkup('عرض الطلب', `طلب جديد ${ref(o)}`), card: card(true), subject: `طلب جديد ${ref(o)} — ${n} قطعة`, title: 'لديك طلب جديد 🎉', lines: [] } };
}
/** The confirmation code, welcome code, purchase and sale emails with example data, to one address, from Kinan's own senders. No order or code is created. */
async function samples(user, lang) {
  const l = db.listings.find((x) => x.status === 'active' && x.skus?.length && /^(https:|\/)/.test(x.images?.[0] || ''));
  const line = { title: l?.title || 'Example product', qty: 2, price: l?.skus[0].price || 10, image: l?.images[0], listing_id: l?.id };
  const subtotal = Math.round(line.qty * line.price * 100) / 100;
  const o = { id: `ord_${require('crypto').randomBytes(8).toString('hex')}`, buyer_id: user.id, created_at: Date.now(), paid_at: Date.now(), currency: config.currency, lines: [line], subtotal, shipping_fee: 5, total: subtotal + 5, payment: { provider: 'demo' }, shipping_address: { name: 'Example', country: 'Malta' } };
  const mark = (m) => ({ ...m, to: user.email, lang, kind: 'test', key: undefined, subject: `[Test] ${m.subject}`, ar: { ...m.ar, subject: `[اختبار] ${m.ar.subject}` } });
  // The confirmation code in both languages with its real subject: "[Test]" in it could stop Gmail from recognising the code
  const otp = (x) => { const m = verificationCode(require('crypto').randomInt(1e5, 1e6), 10); return { ...m, to: user.email, lang: x, kind: 'test', lines: [...m.lines, 'This is a test email. The code is an example.'], ar: { ...m.ar, lines: [...m.ar.lines, 'هذه رسالة اختبار، والرمز مثال فقط.'] } }; };
  const all = await Promise.all([customerWelcome({ ...user, lang }, { code: 'KINAN50SAMPLE', value: 50 }, mark), ...['ar', 'en'].map((x) => mailer.send(otp(x))), mailer.send(mark(orderConfirmation(o))), mailer.send(mark(sellerMail(o, o.lines)))]);
  return { to: user.email, sent: all.filter((m) => m?.status === 'sent').length, total: all.length, error: all.find((m) => m?.error)?.error || null };
}

function orderPaid(o) {
  const paid = require('./payments/stripe').chargeOf(o); const total = money(paid.amount, paid.currency);
  fire(sendOrderConfirmationEmail(o));
  push.toUser(o.buyer_id, { title: 'Order confirmed', body: `Order ${ref(o)} — ${total}`, url: `/#/orders/${o.id}`, tag: `o-${o.id}`, ar: { title: 'تم تأكيد طلبك ✅', body: `الطلب ${ref(o)} — ${total}` } });
  push.telegram(`🛒 New paid order ${ref(o)} — ${money(o.total, o.currency)}${o.charge ? ` (paid ${total})` : ''}${o.payment?.provider === 'demo' || o.payment?.mode === 'test' ? ' (TEST)' : ''}\n${o.lines.map((l) => `${l.qty} × ${l.title}`).slice(0, 5).join('\n')}\nTo: ${o.shipping_address?.city || ''}, ${o.shipping_address?.country || ''}\n${base()}/admin`);
  try { require('./services/adminNotifications').notify({ type: 'order', priority: 'info', title: `New paid order ${ref(o)} — ${money(o.total, o.currency)}`, message: o.lines.map((l) => `${l.qty} × ${l.title}`).slice(0, 3).join(', '), action_url: '/admin#section/orders', key: `order-paid:${o.id}`, ar: { title: `طلب جديد مدفوع ${ref(o)} — ${money(o.total, o.currency)}` } }); } catch { /* the feed never blocks an order */ }
  for (const sellerId of new Set(o.lines.map((l) => l.seller_id))) {
    const lines = o.lines.filter((l) => l.seller_id === sellerId); const n = lines.reduce((a, l) => a + l.qty, 0);
    push.toUser(sellerUser(sellerId), { title: 'New order', body: `Order ${ref(o)}: ${n} item(s)`, url: '/seller#/orders', tag: `s-${o.id}`, ar: { title: 'طلب جديد 🛍️', body: `الطلب ${ref(o)}: ${n} قطعة` } });
    fire(mailer.send({ to: sellerEmail(sellerId), key: `sale:${o.id}:${sellerId}`, ...sellerMail(o, lines) }));
  }
}

function shippingDetails(o, ar = false) {
  const label = ar ? ['الطلب', 'الشحن', 'الإجمالي'] : ['Order', 'Shipping', 'Total'];
  const rate = Number(o.charge?.rate) || 1;
  const currency = o.charge?.currency || o.currency;
  return [
    `${label[0]} ${ref(o)}`,
    ...(o.lines || []).map((l) => `${l.qty} × ${l.title}${l.props ? ' · ' + l.props : ''}${Number.isFinite(l.price) ? ' · ' + money(l.price * l.qty * rate, currency) : ''}`),
    ...(Number.isFinite(o.shipping_fee) ? [`${label[1]}: ${money(o.shipping_fee * rate, currency)}`] : []),
    ...(Number.isFinite(o.total) ? [`${label[2]}: ${money(o.charge?.total ?? o.total, currency)}`] : [])
  ];
}

function orderShipped(o, tracking = []) {
  const t = tracking.filter((x) => x && x.number);
  push.toUser(o.buyer_id, { title: 'Your order is on its way', body: `Order ${ref(o)}${t[0] ? ` · ${t[0].carrier || ''} ${t[0].number}` : ''}`, url: `/#/orders/${o.id}`, tag: `o-${o.id}`, ar: { title: 'طلبك في الطريق إليك 🚚', body: `الطلب ${ref(o)}${t[0] ? ` · ${t[0].carrier || ''} ${t[0].number}` : ''}` } });
  fire(mailer.send({ to: emailOf(o.buyer_id), key: `shipped:${o.id}:${t.map((x) => x.number).join(',')}`, kind: 'order', subject: `Order ${ref(o)} is on its way`, title: 'Your order has shipped',
    lines: [...shippingDetails(o), ...t.map((x) => `Tracking: ${x.carrier ? `${x.carrier} ` : ''}${x.number} — ${require('./services/couriers').trackingUrl(x.carrier, x.number)}`), 'You can follow every step in your Kinan orders.'],
    ar: { subject: `طلبك ${ref(o)} في الطريق 🚚`, title: 'تم شحن طلبك', lines: [...shippingDetails(o, true), ...t.map((x) => `رقم التتبع: ${x.carrier ? `${x.carrier} ` : ''}${x.number} — ${require('./services/couriers').trackingUrl(x.carrier, x.number)}`), 'يمكنك متابعة كل خطوة من صفحة طلباتك في Kinan.'], button: { text: 'تتبّع طلبك', url: `${base()}/#/orders/${o.id}` } },
    button: { text: 'Track your order', url: `${base()}/#/orders/${o.id}` } }));
}

function orderDelivered(o) {
  push.toUser(o.buyer_id, { title: 'Delivered', body: `Order ${ref(o)} was delivered. Tell us what you think!`, url: `/#/orders/${o.id}`, tag: `o-${o.id}`, ar: { title: 'تم التسليم 📦', body: `وصل طلبك ${ref(o)}. أخبرنا برأيك!` } });
  fire(mailer.send({ to: emailOf(o.buyer_id), key: `delivered:${o.id}`, kind: 'order', subject: `Order ${ref(o)} delivered`, title: 'Your order was delivered',
    lines: [...shippingDetails(o), 'We hope you love it. If something is wrong, you can request a return from your order page.'], button: { text: 'View order', url: `${base()}/#/orders/${o.id}` },
    ar: { subject: `تم تسليم طلبك ${ref(o)} 📦`, title: 'وصل طلبك', lines: [...shippingDetails(o, true), 'نتمنى أن ينال إعجابك. إذا كانت هناك مشكلة يمكنك طلب إرجاع من صفحة الطلب.'], button: { text: 'عرض الطلب', url: `${base()}/#/orders/${o.id}` } } }));
}

// The customer is notified only at the big moments of the journey (every step is still shown on the order page):
// left the country it ships from → arrived in their country → out for delivery → delivered / not delivered.
// Codes are CJ's tracking codes (other carriers are mapped to the same codes by services/tracking.js).
const STAGES = {
  1: ['Your parcel left the warehouse', 'غادر طردك المستودع'],
  2: ['Your parcel is with the shipping partner', 'طردك لدى شريك الشحن'],
  3: ['Your parcel is returning to the warehouse', 'طردك في طريق العودة إلى المستودع'],
  4: ['Your parcel was handed to the carrier', 'تسلّم الناقل طردك'],
  5: ['Your parcel departed the origin facility', 'غادر طردك مركز الشحن'],
  6: ['Your parcel reached the destination region', 'وصل طردك إلى منطقة الوجهة'],
  7: ['Your parcel is being cleared by customs', 'طردك قيد التخليص الجمركي'],
  8: ['Customs clearance is complete', 'اكتمل التخليص الجمركي لطردك'],
  9: ['The local carrier received your parcel', 'استلم الناقل المحلي طردك'],
  10: ['Your parcel is out for delivery', 'خرج طردك للتسليم'],
  11: ['Your parcel is ready for pickup', 'طردك جاهز للاستلام من المكتب'],
  12: ['One parcel of your order was delivered', 'تم تسليم أحد طرود طلبك'],
  13: ['The carrier could not deliver your parcel', 'تعذّر تسليم طردك'],
  14: ['Your parcel is returning to the sender', 'طردك في طريق العودة إلى المرسل'],
  90: ['Local carrier handoff is delayed', 'تأخر تسليم طردك إلى الناقل المحلي']
};
const ACTION = {
  11: ['Collect your parcel from the pickup office shown by the carrier before its stated deadline. If it is left uncollected, the carrier may return it to the sender under its holding policy.',
    'استلم طردك من مكتب الاستلام الذي حدده الناقل قبل المهلة الواردة في إشعاره. إذا لم تستلمه، فقد يعيده الناقل إلى المرسل وفق سياسة الاحتفاظ لديه.'],
  13: ['Check the carrier’s notice for redelivery or pickup. If the carrier confirms office pickup, collect your parcel before the stated deadline or it may be returned to the sender.',
    'راجع إشعار الناقل لمعرفة خيارات إعادة التوصيل أو الاستلام. إذا أكد الناقل إتاحة الاستلام من المكتب، استلم طردك قبل المهلة المحددة حتى لا يُعاد إلى المرسل.'],
  90: ['Your parcel is awaiting handoff to the local carrier. Follow the tracking page for the next update.',
    'طردك بانتظار التسليم إلى الناقل المحلي. تابع صفحة التتبع لمعرفة التحديث التالي.']
};

function trackingStage(o, sub, code, event) {
  const st = STAGES[code]; if (!o || !st) return;
  if (code === 12 && o.status === 'delivered') return;
  const key = `trk:${o.id}:${sub.outer_purchase_id || ''}:${code}`;
  if ((db.orders.get(o.id)?.notices || []).includes(key)) return;
  db.orders.update(o.id, (x) => ({ ...x, notices: [...(x.notices || []), key] }));
  const last = event || (sub.track?.events || [])[0];
  const instructions = ACTION[code] || [];
  const tracking = (sub.logistics || []).filter((x) => x.tracking);
  const details = (ar) => [
    ...(last?.at ? [`${ar ? 'وقت التحديث' : 'Update time'}: ${last.at}`] : []),
    ...(instructions[ar ? 1 : 0] ? [instructions[ar ? 1 : 0]] : []),
    ...tracking.map((x) => `${ar ? 'رقم التتبع' : 'Tracking'}: ${x.carrier || ''} ${x.tracking}`),
    ...shippingDetails(o, ar)
  ];
  const url = `/#/orders/${o.id}`;
  push.toUser(o.buyer_id, { title: st[0], body: instructions[0] || `Order ${ref(o)}`, url, tag: key,
    ar: { title: st[1], body: instructions[1] || `الطلب ${ref(o)}` } });
  fire(mailer.send({ to: emailOf(o.buyer_id), key, kind: 'order', subject: `${st[0]} — order ${ref(o)}`, title: st[0],
    lines: details(false), button: { text: 'Track your order', url: base() + url },
    ar: { subject: `${st[1]} — الطلب ${ref(o)}`, title: st[1], lines: details(true), button: { text: 'تتبّع طلبك', url: base() + url } } }));
}

function qcPhotos(o) {
  push.toUser(o.buyer_id, { title: 'Photos of your items are ready', body: `Order ${ref(o)} — check them before we ship`, url: `/#/orders/${o.id}`, tag: `qc-${o.id}`, ar: { title: 'صور منتجاتك جاهزة 📸', body: `الطلب ${ref(o)} — راجعها قبل أن نشحن` } });
  fire(mailer.send({ to: emailOf(o.buyer_id), key: `qc:${o.id}:${o.qc_at}`, kind: 'order', subject: `Photos of your order ${ref(o)} are ready`, title: 'Your items arrived at our warehouse',
    lines: [...shippingDetails(o), 'We checked your items and took photos. Have a look and tell us if everything is right before we ship.'],
    ar: { subject: `صور طلبك ${ref(o)} جاهزة 📸`, title: 'وصلت منتجاتك إلى مستودعنا', lines: [...shippingDetails(o, true), 'فحصنا منتجاتك والتقطنا لها صوراً. ألقِ نظرة وأخبرنا إن كان كل شيء صحيحاً قبل الشحن.'], button: { text: 'شاهد الصور', url: `${base()}/#/orders/${o.id}` } },
    button: { text: 'See the photos', url: `${base()}/#/orders/${o.id}` } }));
}

function qcApproved(order) {
  push.toRole('warehouse', { title: 'Photos approved: ready to continue', body: `Order ${ref(order)}`, url: '/warehouse', tag: `qca-${order.id}`, ar: { title: 'وافق المشتري على صور الفحص', body: `الطلب ${ref(order)} — يمكنك المتابعة` } });
  const uploader = db.users.get(order.qc_photos?.[0]?.by);
  if (!uploader || !['warehouse', 'admin'].includes(uploader.role) || !uploader.email) return;
  const title = 'The buyer approved the inspection photos';
  const arabicTitle = 'وافق المشتري على صور الفحص';
  const url = `${base()}/warehouse`;
  fire(mailer.send({ to: uploader.email, key: `qc-approved:${order.id}:${order.qc_at}`, app: 'warehouse',
    subject: `${title} — ${ref(order)}`, title,
    lines: [`Order ${ref(order)}. Open the warehouse dashboard to continue shipping when ready.`],
    button: { text: 'Open warehouse', url },
    ar: { subject: `${arabicTitle} — ${ref(order)}`, title: arabicTitle,
      lines: [`الطلب ${ref(order)}. افتح لوحة المستودع لمتابعة الشحن عند الجاهزية.`],
      button: { text: 'فتح المستودع', url } }
  }));
}

const firstName = (u) => String(u?.name || '').trim().split(/\s+/)[0] || '';

/** Seller sent their verification: "your account is under review". */
function sellerUnderReview(s) {
  push.toUser(s.user_id, { title: 'Your account is under review', body: 'We received your details and will answer soon.', url: '/seller', ar: { title: 'حسابك قيد المراجعة', body: 'استلمنا بياناتك وسنرد عليك قريباً.' } });
  const u = db.users.get(s.user_id); const n = firstName(u) || s.kyc?.details?.full_name?.split(' ')[0] || '';
  fire(mailer.send({ to: u?.email, key: `seller-review:${s.id}:${s.kyc?.submitted_at}`, kind: 'seller', app: 'seller',
    subject: 'Your Kinan seller account is under review',
    ar: { subject: 'حسابك في Kinan قيد المراجعة ⏳', title: `أهلاً ${n}، استلمنا طلبك 👋`, lines: [`شكراً لاختيارك Kinan لفتح متجرك «${s.shop_name}».`, 'وصلتنا بياناتك ووثيقة هويتك، وحسابك الآن قيد المراجعة. يراجع فريق Kinan الطلبات عادةً خلال يوم إلى يومي عمل.', 'سنرسل لك رسالة وإشعاراً فور فتح حسابك، وبعدها تستطيع إضافة منتجاتك مباشرة.'], button: { text: 'افتح مركز البائعين', url: `${base()}/seller` } },
    title: `Hi ${n}, we received your application`,
    lines: [`Thank you for choosing Kinan for your shop “${s.shop_name}”.`, 'Your details and identity document arrived and your account is now under review. Kinan usually reviews applications within 1–2 working days.', 'We will email you and send a notification as soon as your account is open — then you can add your products right away.'],
    button: { text: 'Open Seller Center', url: `${base()}/seller` } }));
}

/** Seller approved: warm welcome by email + app notification. */
function sellerApproved(s) {
  const u = db.users.get(s.user_id); const n = firstName(u);
  push.toUser(s.user_id, { title: 'Your shop is open 🎉', body: `Welcome to Kinan! “${s.shop_name}” is ready — add your first product now.`, url: '/seller#/add', ar: { title: 'تم فتح حسابك بنجاح 🎉', body: `مرحباً بك في Kinan! متجرك «${s.shop_name}» جاهز، أضف أول منتج الآن.` } });
  fire(mailer.send({ to: u?.email, key: `seller-approved:${s.id}`, kind: 'seller', app: 'seller',
    subject: '🎉 Your Kinan shop is open',
    ar: { subject: '🎉 تم فتح حسابك بنجاح', title: `مبروك ${n}! تم فتح حسابك بنجاح 🎉`, lines: [`يسعدنا أن نرحّب بك رسمياً في عائلة Kinan. متجرك «${s.shop_name}» أصبح مفعّلاً.`, 'ابدأ الآن باستيراد منتجاتك من الموردين المدعومين أو أضفها يدوياً. يراجع فريقنا كل منتج قبل ظهوره للعملاء.', 'نتمنى لك مبيعات كثيرة ونجاحاً كبيراً. نحن معك في كل خطوة، ويمكنك الرد على هذه الرسالة في أي وقت.'], button: { text: 'أضف أول منتج', url: `${base()}/seller#/add` } },
    title: `Congratulations ${n}! Your shop is open 🎉`,
    lines: [`We are delighted to welcome you to the Kinan family. Your shop “${s.shop_name}” is now active.`, 'Start importing products from supported suppliers or add them manually. Our team reviews each product before customers see it.', 'We wish you many sales and great success. We are with you every step — just reply to this email any time.'],
    button: { text: 'Add your first product', url: `${base()}/seller#/add` } }));
}

/** New customer account in Kinan Shop: a warm welcome, with their own 50% code (`gift`), else the general welcome discount when there is one. */
function customerWelcome(u, gift = null, change = (m) => m) {
  if (!u?.email) return null;
  // The stamped welcome letter, with the version of the terms this customer agreed to
  let attachments; try { const w = require('./services/welcomeDocs'); if (u.kinan_id) attachments = [w.attach(w.customerLetter(u))]; } catch (e) { console.error('[welcome] pdf', e.message); }
  const n = firstName(u);
  // /shop, not the introduction at /: it is also the link the Kinan Shop app opens itself (services/appLinks.js)
  const c = gift || db.coupons.find((x) => x.code === 'WELCOME10' && x.active !== false && (!x.expires_at || x.expires_at > Date.now()));
  const code = (label, own, copy) => (c ? { label: gift ? own : label, value: c.code, ...(gift ? { copy: { text: copy, url: `${base()}/code/${c.code}` } } : {}) } : undefined);
  const top = gift?.max_discount ? require('./services/growth').fmt(gift.max_discount) : null;
  // The code beside the subject in the inbox list; in the Promotions tab Gmail can show it as a deal
  const seen = (text, deal) => (gift ? { preview: `${text}: ${c.code}`, markup: { '@type': 'DiscountOffer', description: deal, discountCode: c.code } } : {});
  return mailer.send(change({ ...seen(`Your ${gift?.value}% code`, `${gift?.value}% off`), to: u.email, key: `welcome:${u.id}`, desk: 'shop', kind: 'account', app: 'shop', lang: mailer.mailLang(u.lang), highlight: code('Welcome code', `Your ${gift?.value}% code`, 'Copy the code'), attachments,
    subject: 'Welcome to Kinan 🎁',
    ar: { ...seen(`كود خصم ${gift?.value}% الخاص بك`, `خصم ${gift?.value}%`), highlight: code('كود الترحيب', `كود خصم ${gift?.value}% الخاص بك`, 'نسخ الكود'), subject: 'أهلاً بك في Kinan 🎁', title: `أهلاً وسهلاً ${n}، يسعدنا انضمامك إلى Kinan ✨`, lines: ['تم إنشاء حسابك بنجاح. صار بإمكانك الآن تسوّق آلاف المنتجات بأسعار ممتازة، مع شحن إلى باب بيتك وتتبّع لكل طلب.', ...(gift ? [`هدية ترحيب منا: خصم ${gift.value}% على منتجات طلبك الأول${top ? `، بحد أقصى ${top}` : ''}.`, 'انسخ الكود والصقه في حسابك على kinan.shop، فيُطبّق عند الدفع. الكود خاص بحسابك ويُستخدم مرة واحدة.', 'قد يكون الخصم أقل على بعض المنتجات المعروضة أصلاً بأقل سعر ممكن.'] : c ? [`هدية ترحيب منا: خصم ${c.value}% على طلبك الأول بكود ${c.code}.`] : []), 'نتمنى لك تجربة تسوّق رائعة، ولأي سؤال رد على هذه الرسالة وسنساعدك بكل سرور.', ...(attachments ? [`معرّفك في كل منصات Kinan: ${u.kinan_id}. تجد رسالة الترحيب المختومة مرفقة بصيغة PDF.`] : [])], button: { text: 'ابدأ التسوّق', url: `${base()}/shop` } },
    title: `Welcome to Kinan, ${n} ✨`,
    lines: ['Your account is ready. Shop thousands of products at great prices, delivered to your door with tracking for every order.', ...(gift ? [`A welcome gift from us: ${gift.value}% off the items of your first order${top ? `, up to ${top}` : ''}.`, 'Copy the code and paste it in your account on kinan.shop. It is then applied at checkout. It is for your account only and works once.', 'The discount can be smaller on some items that are already at their lowest price.'] : c ? [`A welcome gift from us: ${c.value}% off your first order with the code ${c.code}.`] : []), 'Happy shopping! For any question, just reply to this email and we will gladly help.', ...(attachments ? [`Your ID across Kinan: ${u.kinan_id}. Your stamped welcome letter is attached as a PDF.`] : [])],
    button: { text: 'Start shopping', url: `${base()}/shop` } }));
}

const idBox = (u, label = 'Kinan ID') => (u.kinan_id ? { label, value: u.kinan_id } : undefined);
const idBoxAr = (u) => idBox(u, 'معرّف Kinan');

/** After the welcome: how to sell on Kinan with the same account. Sent once, to new customers without a shop. */
function sellerInvite(u) {
  if (!u?.email) return null;
  const n = firstName(u); const url = `${base()}/seller`;
  return mailer.send({ to: u.email, key: `seller-invite:${u.id}`, desk: 'seller', kind: 'account', app: 'seller', lang: mailer.mailLang(u.lang), highlight: idBox(u),
    subject: 'Want to sell on Kinan?',
    ar: { highlight: idBoxAr(u), subject: 'هل تريد البيع على Kinan؟', title: `${n ? `${n}، ` : ''}افتح متجرك على Kinan`, lines: ['يمكنك البيع على Kinan بالحساب والمعرّف نفسيهما.', 'افتح مركز البائعين واقبل شروط البائعين، ثم أرسل بيانات التوثيق. يراجعها فريق Kinan قبل فتح المتجر.', 'إذا كنت تريد التسوّق فقط فتجاهل هذه الرسالة. لن نرسلها مرة أخرى.'], button: { text: 'افتح مركز البائعين', url } },
    title: `${n ? `${n}, open` : 'Open'} your shop on Kinan`,
    lines: ['You can sell on Kinan with the same account and the same ID.', 'Open the Seller Center, accept the Seller Terms and send your verification details. Kinan reviews them before your shop opens.', 'Only here to shop? Ignore this email. We will not send it again.'],
    button: { text: 'Open the Seller Center', url } });
}

/** Kinan's warehouses with this person's ID on every address (services/customerWarehouses.js: only the ones the admin opened). */
function warehouseAddresses(u, list) {
  const { lines } = require('./services/customerWarehouses'); const url = `${base()}/#/account`;
  const body = list.flatMap((w) => [`📦 ${w.name}`, lines(w).join(' — ')]);
  return mailer.send({ to: u.email, desk: 'warehouse', kind: 'account', app: 'warehouse', lang: mailer.mailLang(u.lang), highlight: idBox(u),
    subject: 'Your Kinan warehouse addresses',
    ar: { highlight: idBoxAr(u), subject: 'عناوينك في مستودعات Kinan', title: 'عناوينك في مستودعات Kinan', lines: ['اكتب معرّفك على كل طرد كما يظهر في العنوان. به يتعرّف المستودع عليك.', ...body, 'راسلنا قبل إرسال أول طرد لنؤكد لك الخدمة والرسوم.'], button: u.role === 'seller' ? { text: 'افتح مركز البائعين', url: `${base()}/seller` } : { text: 'افتح حسابي', url } },
    title: 'Your Kinan warehouse addresses',
    lines: ['Write your ID on every parcel exactly as the address shows. The warehouse uses it to recognise you.', ...body, 'Write to us before you send your first parcel, so we can confirm the service and the fees.'],
    button: u.role === 'seller' ? { text: 'Open the Seller Center', url: `${base()}/seller` } : { text: 'Open my account', url } });
}

/** The Seller Terms were accepted for the first time: congratulations, the stamped letter and the working guide. */
function sellerWelcome(s) {
  const u = db.users.get(s.user_id); if (!u?.email) return;
  const n = firstName(u) || s.shop_name;
  let attachments; try { const w = require('./services/welcomeDocs'); attachments = [w.attach(w.sellerLetter(s)), ...w.guides('seller', u.lang)]; } catch (e) { console.error('[welcome] seller pdf', e.message); }
  const url = `${base()}/seller`;
  fire(mailer.send({ to: u.email, key: `seller-welcome:${s.id}`, desk: 'seller', kind: 'seller', app: 'seller', lang: mailer.mailLang(u.lang), attachments, highlight: idBox(u),
    subject: 'Welcome to Kinan Seller',
    ar: { highlight: idBoxAr(u), subject: 'أهلًا بك في Kinan Seller', title: `مبروك ${n}، تم تسجيل متجرك`, lines: [`سُجّل متجرك «${s.shop_name}» وقبولك لشروط البائعين.`, 'الخطوة التالية: أرسل بيانات التوثيق من مركز البائعين. يُفتح المتجر بعد موافقة Kinan.', ...(attachments ? ['المرفقات: رسالة مختومة تؤكد موافقتك على الشروط، ودليل العمل خطوة بخطوة.'] : [])], button: { text: 'أكمل التوثيق', url } },
    title: `Congratulations ${n}, your shop is registered`,
    lines: [`Your shop “${s.shop_name}” and your acceptance of the Seller Terms are on record.`, 'Next: send your verification details in the Seller Center. The shop opens once Kinan approves it.', ...(attachments ? ['Attached: a stamped letter confirming the terms you accepted, and the step-by-step guide.'] : [])],
    button: { text: 'Complete verification', url } }));
}

function sellerKycRejected(s, reason) {
  push.toUser(s.user_id, { title: 'Please correct your verification', body: reason, url: '/seller', ar: { title: 'يرجى تصحيح طلب التوثيق' } });
  fire(mailer.send({ to: emailOf(s.user_id), key: `seller-kyc-rejected:${s.id}:${s.kyc?.decided_at}`, kind: 'seller', subject: 'Your Kinan seller verification needs a correction', title: 'Please correct your verification',
    lines: ['Kinan could not approve your seller application yet.', `What to correct: ${reason}`, 'Open the Seller Center, fix it and send it again.'], button: { text: 'Open Seller Center', url: `${base()}/seller` },
    ar: { subject: 'طلب التوثيق في Kinan يحتاج تصحيحاً', title: 'يرجى تصحيح طلبك', lines: ['لم نتمكن من الموافقة على طلبك بعد.', `المطلوب تصحيحه: ${reason}`, 'افتح مركز البائعين، صحّح البيانات وأرسلها من جديد.'], button: { text: 'افتح مركز البائعين', url: `${base()}/seller` } } }));
}

function listingDecision(l, approved, reason) {
  push.toUser(sellerUser(l.seller_id), { title: approved ? 'Product approved' : 'Product needs changes', body: l.title, url: '/seller#/products', ar: { title: approved ? 'تمت الموافقة على منتجك ✅' : 'منتجك يحتاج تعديلات' } });
  fire(mailer.send({ to: sellerEmail(l.seller_id), key: `listing:${l.id}:${l.review?.submitted_at || l.updated_at}:${approved ? 'ok' : 'no'}`, kind: 'seller',
    subject: approved ? `Approved: ${l.title}` : `Changes needed: ${l.title}`, title: approved ? 'Your product is live' : 'Your product needs changes',
    lines: approved ? [`“${l.title}” is now visible to customers in Kinan Shop.`] : [`“${l.title}” was not approved.`, `Kinan’s note: ${reason}`],
    ar: { subject: approved ? `تمت الموافقة: ${l.title}` : `مطلوب تعديل: ${l.title}`, title: approved ? 'منتجك أصبح ظاهراً للعملاء ✅' : 'منتجك يحتاج تعديلات', lines: approved ? [`«${l.title}» يظهر الآن للعملاء في Kinan Shop.`] : [`لم تتم الموافقة على «${l.title}».`, `ملاحظة Kinan: ${reason}`], button: { text: approved ? 'عرض منتجاتك' : 'تعديل المنتج', url: `${base()}/seller#/products` } },
    button: { text: approved ? 'See your products' : 'Edit product', url: `${base()}/seller#/products` } }));
}

function requestAnswered(r) {
  push.toUser(r.buyer_id, { title: 'Kinan answered your request', body: r.quote ? `Price: ${money(r.quote, config.currency)} per item` : (r.reply || 'See the answer'), url: '/#/request', tag: `r-${r.id}`,
    ar: { title: 'رد Kinan على طلبك', body: r.quote ? `السعر: ${money(r.quote, config.currency)} للقطعة` : (r.reply || 'اطّلع على الرد') } });
  fire(mailer.send({ to: emailOf(r.buyer_id), key: `request:${r.id}:${r.status}:${r.quote}:${r.reply}`, kind: 'request', subject: 'Kinan replied to your item request', title: 'We have an answer about your item',
    lines: [r.quote ? `Price: ${money(r.quote, config.currency)} per item (shipping not included).` : '', r.reply ? `Kinan: ${r.reply}` : ''].filter(Boolean),
    button: { text: r.listing_id ? 'View the product' : 'See your request', url: r.listing_id ? `${base()}/#/p/${r.listing_id}` : `${base()}/#/request` } }));
}

function passwordReset(user, url) {
  // One email can have a Kinan Shop account and a Seller Center account: say which one this is
  const which = user.role === 'seller' ? 'Seller Center' : user.role === 'buyer' ? 'Kinan Shop' : 'Kinan';
  return mailer.send({ to: user.email, kind: 'reset', subject: `Reset your ${which} password`, title: `Reset your ${which} password`,
    ar: { subject: `إعادة تعيين كلمة مرور ${user.role === 'seller' ? 'مركز البائعين' : 'Kinan Shop'}`, title: `إعادة تعيين كلمة مرور ${user.role === 'seller' ? 'مركز البائعين' : 'Kinan Shop'}`, lines: ['طلب أحدهم إعادة تعيين كلمة مرور هذا الحساب في Kinan. إذا كنت أنت فاستخدم الزر أدناه، والرابط صالح لمدة ساعة.', 'إذا لم تكن أنت فتجاهل هذه الرسالة، وستبقى كلمة مرورك كما هي.'], button: { text: 'اختر كلمة مرور جديدة', url } },
    lines: ['Someone asked to reset the password for this Kinan account. If it was you, use the button below — the link works for 1 hour.', 'If it wasn’t you, ignore this email; your password stays the same.'],
    button: { text: 'Choose a new password', url } });
}

function priceAlert(l, skus, paused) {
  const opts = skus.map((s) => `${s.props || 'Standard'}: your price ${money(s.price, config.currency)}, now costs ${money(s.cost, config.currency)}`);
  push.toUser(sellerUser(l.seller_id), { title: paused ? 'Product paused: it would sell at a loss' : 'A product now costs more than its price', body: l.title, url: '/seller#/products', tag: `price-${l.id}`, ar: { title: paused ? 'أُوقف منتج لأنه سيُباع بخسارة' : 'تكلفة منتج أصبحت أعلى من سعره', body: l.title } });
  fire(mailer.send({ to: sellerEmail(l.seller_id), key: `price:${l.id}:${skus.map((s) => s.cost).join(',')}`, kind: 'seller', subject: `Price check: ${l.title}`, title: paused ? 'We paused a product that would sell at a loss' : 'A product now costs more than its price',
    lines: [`The supplier price of “${l.title}” went up:`, ...opts, paused ? 'It is paused so nobody can buy it at a loss. Raise the price, then put it live again.' : 'Raise the price in Seller Center so you don’t lose money on new orders.'],
    button: { text: 'Update the price', url: `${base()}/seller#/products` } }));
}

function payoutUpdate(p) {
  const sum = money(p.amount, p.currency);
  push.toUser(sellerUser(p.seller_id), { title: p.status === 'paid' ? 'Your withdrawal was sent' : 'Your withdrawal request was declined', body: sum, url: '/seller#/earnings', tag: `payout-${p.id}`, ar: { title: p.status === 'paid' ? 'تم إرسال مبلغ السحب' : 'رُفض طلب السحب', body: sum } });
  fire(mailer.send({ to: sellerEmail(p.seller_id), key: `payout:${p.id}:${p.status}`, kind: 'payout', subject: `Withdrawal ${p.status === 'paid' ? 'sent' : 'update'} — ${money(p.amount, p.currency)}`,
    title: p.status === 'paid' ? 'Your withdrawal was sent' : 'Your withdrawal request was declined',
    lines: [p.status === 'paid' ? `${money(p.amount, p.currency)} was sent to your account${p.reference ? ` (reference ${p.reference})` : ''}.` : `Reason: ${p.note || '—'}. The amount is back in your available earnings.`],
    button: { text: 'Open earnings', url: `${base()}/seller#/earnings` } }));
}

// Payout accounts: an email whenever one is added (so a stolen login is noticed) and when Kinan sends the test payment
const PM_NAMES = { bank: 'bank account', paypal: 'PayPal account', payoneer: 'Payoneer account', wise: 'Wise account' };
function payoutMethodChanged(seller, m) {
  const label = m.type === 'bank' ? `IBAN ending ${String(m.iban).slice(-4)}` : String(m.email).replace(/^(.).*(@.*)$/, '$1•••$2');
  push.toUser(seller.user_id, { title: 'A payout account was added', body: `${label}. If this was not you, change your password now.`, url: '/seller#/earnings', tag: `pm-${m.id}`, ar: { title: 'أُضيف حساب سحب إلى متجرك', body: `${label}. إن لم تكن أنت، فغيّر كلمة المرور الآن.` } });
  fire(mailer.send({ to: emailOf(seller.user_id), key: `pm:${m.id}:added`, kind: 'payout', subject: `New payout account added to your Kinan shop`,
    title: 'A payout account was added', lines: [`A ${PM_NAMES[m.type]} (${label}) was added to ${seller.shop_name}.`, 'Kinan will send a small test payment to it. When it arrives, enter the exact amount in Earnings to confirm the account.', 'If this was not you, change your password now and write to us.'],
    button: { text: 'Open earnings', url: `${base()}/seller#/earnings` } }));
}
function payoutMethodUpdate(seller, m) {
  const t = { test_sent: ['Your test payment is on its way', 'Kinan sent a small test payment (less than 1) to your account. When it arrives (banks can take 1–2 working days), open Earnings and enter the exact amount to confirm the account.'],
    verified: ['Your payout account is confirmed', 'You can now withdraw your earnings to it.'], rejected: ['Your payout account could not be confirmed', `Reason: ${m.note || '—'}. You can add another account in Earnings.`] }[m.status];
  if (!t) return;
  push.toUser(seller.user_id, { title: t[0], body: t[1], url: '/seller#/earnings', tag: `pm-${m.id}`, ar: { title: { test_sent: 'أُرسلت الدفعة التجريبية', verified: 'تم تأكيد حساب السحب', rejected: 'تعذّر تأكيد حساب السحب' }[m.status], body: { test_sent: 'عند وصولها أدخل المبلغ بالضبط في صفحة الأرباح.', verified: 'يمكنك الآن سحب أرباحك إليه.', rejected: m.note || 'يمكنك إضافة حساب آخر.' }[m.status] } });
  fire(mailer.send({ to: emailOf(seller.user_id), key: `pm:${m.id}:${m.status}:${m.test_sent_at || ''}`, kind: 'payout', subject: t[0], title: t[0], lines: [t[1]], button: { text: 'Open earnings', url: `${base()}/seller#/earnings` } }));
}

/** The email of a step whose push is written here (services/journey.js). Never throws. */
const stepMail = (step, userId, opts) => { try { fire(require('./services/journey').mail(step, userId, opts)); } catch (e) { console.warn('[notify]', e.message); } };

/** Steps between payment and shipping: being bought for the customer, and complete in our warehouse (which is told to pack it). */
function orderStage(o) {
  const step = { procuring: 'order_procuring', ready_to_ship: 'order_ready' }[o.status];
  if (step) stepMail(step, o.buyer_id, { key: `${step}:${o.id}`, ref: ref(o), url: `/#/orders/${o.id}` });
  if (o.status === 'procuring') push.toUser(o.buyer_id, { title: 'We are preparing your order', body: `Order ${ref(o)}`, url: `/#/orders/${o.id}`, tag: `o-${o.id}`, ar: { title: 'نجهّز طلبك الآن', body: `الطلب ${ref(o)}` } });
  if (o.status !== 'ready_to_ship') return;
  push.toUser(o.buyer_id, { title: 'Your order is complete in our warehouse', body: `Order ${ref(o)} — we will pack it for shipping`, url: `/#/orders/${o.id}`, tag: `o-${o.id}`, ar: { title: 'اكتمل طلبك في مستودعنا', body: `الطلب ${ref(o)} — سنجهّزه للشحن` } });
  push.toRole('warehouse', { title: 'Order ready to pack', body: `Order ${ref(o)}`, url: '/warehouse', tag: `rts-${o.id}`, ar: { title: 'طلب جاهز للتغليف', body: `الطلب ${ref(o)}` } });
}

/** A parcel the customer sent to one of Kinan's warehouses has arrived (services/warehouse.js receive). */
function parcelReceived(p) {
  if (!p.customer_id || p.order_id) return;
  push.toUser(p.customer_id, { title: 'Your parcel arrived at our warehouse', body: String(p.tracking), url: '/#/account', tag: `pcl-${p.id}`, ar: { title: 'وصل طردك إلى مستودعنا', body: String(p.tracking) } });
  stepMail('parcel_received', p.customer_id, { key: `parcel_received:${p.id}`, ref: String(p.tracking), url: '/#/account' });
}

/** An order was cancelled (and refunded when it was paid): the buyer, and the sellers who had been told about the sale. */
function orderCancelled(o, wasPaid) {
  stepMail('order_cancelled', o.buyer_id, { key: `order_cancelled:${o.id}`, ref: ref(o), url: `/#/orders/${o.id}`, vars: { refunded: Boolean(wasPaid) } });
  push.toUser(o.buyer_id, { title: wasPaid ? 'Order cancelled and refunded' : 'Order cancelled', body: `Order ${ref(o)}`, url: `/#/orders/${o.id}`, tag: `o-${o.id}`, ar: { title: wasPaid ? 'أُلغي طلبك وأُعيد المبلغ' : 'أُلغي طلبك', body: `الطلب ${ref(o)}` } });
  if (!wasPaid) return;
  for (const id of new Set(o.lines.map((l) => l.seller_id))) push.toUser(sellerUser(id), { title: 'An order was cancelled', body: `Order ${ref(o)}`, url: '/seller#/orders', tag: `s-${o.id}`, ar: { title: 'أُلغي أحد طلباتك', body: `الطلب ${ref(o)}` } });
}

/** A customer asked to return items: the sellers of those items. */
function returnRequested(r, o) {
  for (const id of new Set(o.lines.filter((l) => r.lines.includes(l.line_no)).map((l) => l.seller_id))) push.toUser(sellerUser(id), { title: 'A customer asked for a return', body: `Order ${ref(o)}`, url: '/seller#/orders', tag: `ret-${r.id}`, ar: { title: 'طلب عميل إرجاع منتج', body: `الطلب ${ref(o)}` } });
}

/** A review was checked by Kinan: its writer, and the shop once it is public. */
function reviewDecision(x) {
  const ok = x.status === 'published';
  if (!ok && x.status !== 'rejected') return;
  push.toUser(x.user_id, { title: ok ? 'Your review is published' : 'Your review was not published', body: ok ? '' : x.reject_reason || '', url: '/#/orders', tag: `rev-${x.id}`, ar: { title: ok ? 'نُشر تقييمك' : 'لم يُنشر تقييمك', body: ok ? '' : x.reject_reason || '' } });
  if (ok) push.toUser(sellerUser(x.seller_id), { title: `New review: ${x.rating}/5`, body: String(x.text || '').slice(0, 120), url: '/seller', tag: `rev-${x.id}`, ar: { title: `تقييم جديد: ${x.rating}/5` } });
}

/** Kinan wallet: money added or taken by Kinan (refunds and adjustments; payments the customer makes are not repeated). */
function walletChanged(w) {
  const amount = money(Math.abs(w.amount), w.currency);
  push.toUser(w.user_id, { title: w.amount > 0 ? `${amount} added to your wallet` : `${amount} taken from your wallet`, body: w.reason || '', url: '/#/account', tag: `w-${w.id}`, ar: { title: w.amount > 0 ? `أُضيف ${amount} إلى محفظتك` : `خُصم ${amount} من محفظتك`, body: '' } });
}

/** Kinan Ship: every step of a booking, to the signed-in customer. */
const SHIP_STEPS = {
  paid: ['Payment received. We are booking the carrier', 'استلمنا الدفع، ونحجز شركة الشحن'],
  booked: ['Your shipment is booked', 'تم حجز شحنتك'],
  delivered: ['Your shipment was delivered', 'تم تسليم شحنتك'],
  cancelled: ['Your booking was cancelled', 'أُلغي حجزك'],
  refunded: ['Your booking was refunded', 'أُعيد مبلغ حجزك']
};
function shipBooking(b) {
  const ended = ['delivered', 'cancelled', 'refunded'].includes(b.status) ? `ship_${b.status}` : null; // paid and booked have their own emails (ship/bookings.js)
  if (ended) stepMail(ended, b.user_id, { key: `${ended}:${b.id}`, ref: b.ref, url: '/ship#mine', to: b.sender?.email, lang: b.lang });
  const t = SHIP_STEPS[b.status]; if (!t || !b.user_id) return;
  const terms = require('./ship/terms'); const sold = terms.of(b.option);
  push.toUser(b.user_id, { title: t[0], body: `${b.ref} · ${terms.label(sold)}`, url: '/ship#mine', tag: `ks-${b.id}-${b.status}`, ar: { title: t[1], body: `${b.ref} · ${terms.label(sold, 'ar')}` } });
}

const CARE_STEPS = {
  review: ['Photos of your parcel are ready', 'صور طردك جاهزة'], refunded: ['Your parcel service was refunded', 'أُعيد مبلغ خدمة طردك'], cancelled: ['Your parcel service was cancelled', 'أُلغيت خدمة طردك']
};
/** A service on a stored parcel moved on (services/parcelCare.js). */
function parcelService(j) {
  const t = j.status === 'done' && j.service === 'combine' ? ['Your parcels are in one box', 'جُمعت طرودك في صندوق واحد'] : CARE_STEPS[j.status];
  if (t) stepMail(j.status === 'done' ? 'collect_boxed' : 'care_update', j.user_id, { key: `care:${j.id}:${j.status}:${j.revision || 0}`, ref: j.ref, url: '/ship#storage', vars: { en: t[0], ar: t[1] } });
  if (t) push.toUser(j.user_id, { title: t[0], body: j.ref, url: '/ship#storage', tag: `kc-${j.id}-${j.status}-${j.revision || 0}`, ar: { title: t[1], body: j.ref } });
}
function parcelServiceWaiting(j) {
  push.toRole('warehouse', { title: 'A customer asked for a parcel service', body: j.ref, url: '/warehouse', tag: `kc-${j.id}`, ar: { title: 'طلب عميل خدمة على طرد', body: j.ref } });
}

/** A new stage on the way (collected, customs, out for delivery, a problem …). Delivered has its own notice above. */
function shipTracking(b, status, [en, ar]) {
  if (['label_created', 'in_transit'].includes(status)) return;
  stepMail('ship_stage', b.user_id, { key: `ship_stage:${b.id}:${status}`, ref: b.ref, url: '/ship#mine', to: b.sender?.email, lang: b.lang, vars: { en, ar } });
  if (!b.user_id) return;
  push.toUser(b.user_id, { title: en, body: b.ref, url: '/ship#mine', tag: `ks-${b.id}-t-${status}`, ar: { title: ar, body: b.ref } });
}

function returnUpdate(r) {
  const o = db.orders.get(r.order_id);
  push.toUser(r.buyer_id, { title: 'Return request update', body: `Order ${o ? ref(o) : ''}: ${r.status}`, url: `/#/orders/${r.order_id}`,
    ar: { title: 'تحديث على طلب الإرجاع', body: `الطلب ${o ? ref(o) : ''}: ${{ approved: 'تمت الموافقة', refunded: 'تم رد المبلغ', rejected: 'لم تتم الموافقة' }[r.status] || r.status}` } });
  fire(mailer.send({ to: emailOf(r.buyer_id), key: `return:${r.id}:${r.status}`, kind: 'return', subject: `Return request for order ${o ? ref(o) : ''}: ${r.status}`,
    title: { approved: 'Your return was approved', refunded: 'Your refund was issued', rejected: 'Your return request was declined' }[r.status] || 'Return request update',
    lines: [r.admin_note ? `Kinan: ${r.admin_note}` : '', r.refund_amount ? `Refund: ${money(r.refund_amount, config.currency)} ${r.refund_to === 'wallet' ? 'to your Kinan wallet' : 'to your card'}.` : ''].filter(Boolean),
    button: { text: 'View order', url: `${base()}/#/orders/${r.order_id}` } }));
}

function libyaTracking(order, event) {
  const path = '/ly#/orders';
  const key = 'ly-track:' + order.id + ':' + event.key;
  const body = 'KINAN order ' + ref(order);
  const arabicBody = 'طلب KINAN ' + ref(order);
  const advice = event.stage === 'delivery_attempted' ? ACTION[13] : [];
  const tracking = (order.deliveries || []).filter((parcel) => parcel.tracking);
  const summary = { ...order, lines: (order.lines || []).map((line) => ({ ...line, price: line.price_lyd })),
    shipping_fee: order.totals?.delivery_lyd, total: order.totals?.total_lyd };
  const details = (ar) => [
    ...advice.slice(ar ? 1 : 0, ar ? 2 : 1),
    ...tracking.map((parcel) => `${ar ? 'رقم التتبع' : 'Tracking'}: ${parcel.tracking}`),
    ...shippingDetails(summary, ar)
  ];
  push.toUser(order.buyer_id, { title: event.en, body: advice[0] || body, url: path, tag: key, ar: { title: event.ar, body: advice[1] || arabicBody } });
  fire(mailer.send({ to: emailOf(order.buyer_id), key, kind: 'order',
    subject: event.en + ' — ' + body, title: event.en, lines: details(false),
    ar: { subject: event.ar + ' — ' + arabicBody, title: event.ar, lines: details(true), button: { text: 'تتبع طلبك', url: base() + path } },
    button: { text: 'Track your order', url: base() + path } }));
}

module.exports = { parcelService, parcelServiceWaiting, orderStage, parcelReceived, orderCancelled, returnRequested, reviewDecision, walletChanged, shipBooking, shipTracking, samples, sendVerificationCodeEmail, sendOrderConfirmationEmail, qcApproved, libyaTracking, trackingStage, STAGES, priceAlert, orderPaid, orderShipped, orderDelivered, sellerApproved, sellerUnderReview, customerWelcome, sellerKycRejected, listingDecision, requestAnswered, passwordReset, payoutUpdate, payoutMethodChanged, payoutMethodUpdate, returnUpdate, qcPhotos, sellerInvite, warehouseAddresses, sellerWelcome };
