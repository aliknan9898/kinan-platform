// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Transactional email via Brevo's HTTP API (no SMTP library needed).
 * Without BREVO_API_KEY + MAIL_FROM, messages are kept in the `mail` log with status "not_sent"
 * so nothing breaks and the admin can see what would have gone out.
 */
const db = require('./db');
const { config } = require('./config');

const DOMAIN_ID = 'mail_domain';
/** Once the site's own domain is authenticated in Brevo, mail goes out as noreply@<domain>; until then from MAIL_FROM. */
function sender() {
  const d = db.settings.get(DOMAIN_ID);
  if (d && d.authenticated && d.domain) return { email: `${config.mail.domainSender}@${d.domain}`, name: config.mail.fromName };
  return { email: config.mail.from, name: config.mail.fromName };
}
/**
 * The business address each subject is sent from (and answered at): hello / sellers / support / info @ the site's domain.
 * Only once that domain is authenticated in Brevo; until then every email leaves from sender().
 */
const DESKS = { shop: 'hello', seller: 'sellers', warehouse: 'support', api: 'info' };
function deskSender(desk) {
  const d = db.settings.get(DOMAIN_ID);
  return DESKS[desk] && d && d.authenticated && d.domain ? { email: `${DESKS[desk]}@${d.domain}`, name: config.mail.fromName } : null;
}
const enabled = () => Boolean(config.mail.brevoKey && sender().email);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Branded layout with the Kinan logo. `lines` are plain-text paragraphs; `button` is { text, url }.
 * `ar` = { title, lines, button } adds an Arabic version (shown first, right-to-left) above the English one.
 * `highlight` = { label, value } shows a boxed code (e.g. a discount code). `copy` = { text, url } adds a button to a page that copies it (an email cannot). With `copy` or `card: true` it is a code to use, in its own card above the message. `app` (a key of BRANDS) picks the logo, its label and the colours.
 */
/** Each platform's approved logo (design/tokens: logoMapping). The partner API has no logo of its own: like its pages, it uses the main one. */
const GREEN = { accent: '#016744', soft: '#e8f3ec' };
const BRANDS = {
  shop: { icon: 'icon-192.png', en: 'Shop', ar: 'المتجر', ...GREEN },
  seller: { icon: 'icon-seller-192.png', en: 'Seller Center', ar: 'مركز البائعين', accent: '#48278C', soft: '#f1ecfa' },
  warehouse: { icon: 'icon-warehouse-192.png', en: 'Warehouses', ar: 'المستودعات', accent: '#1d4ed8', soft: '#e8eefd', page: '#e8eefd' },
  api: { icon: 'icon-192.png', en: 'Partner API', ar: 'واجهة الشركاء API', ...GREEN }
};
/** Product cards: `products` = [{ title, image, price, qty, url }] — a medium photo (120 px) with name, quantity and price. */
function productRows(products, rtl) {
  const site = String(config.publicBaseUrl || '').replace(/\/$/, '');
  const abs = (u) => (/^https:\/\//.test(u || '') ? u : u && u.startsWith('/') && /^https:\/\//.test(site) ? site + u : '');
  const rows = products.slice(0, 6).map((p) => {
    const img = abs(p.image); const url = abs(p.url) || site;
    const pic = `<td width="120" style="width:120px;padding:${rtl ? '0 0 0 14px' : '0 14px 0 0'};vertical-align:top">${img ? `<a href="${esc(url)}"><img src="${esc(img)}" width="120" height="120" alt="${esc(p.title)}" style="display:block;width:120px;height:120px;object-fit:cover;border-radius:12px;border:1px solid #e1e5ee;background:#f4f6f9"></a>` : `<div style="width:120px;height:120px;border-radius:12px;background:#f4f6f9"></div>`}</td>`;
    const txt = `<td style="vertical-align:middle;text-align:${rtl ? 'right' : 'left'}"><a href="${esc(url)}" style="color:#141b3a;text-decoration:none;font-weight:600;font-size:15px;line-height:1.4">${esc(p.title)}</a>
      ${p.qty > 1 ? `<div style="font-size:13px;color:#6b7290;margin-top:4px">× ${esc(p.qty)}</div>` : ''}${p.price ? `<div style="font-size:16px;font-weight:800;color:#0e7c66;margin-top:6px">${esc(p.price)}</div>` : ''}</td>`;
    return `<tr><td style="padding:8px 0;border-top:1px solid #eef0f4"><table role="presentation" cellpadding="0" cellspacing="0" width="100%" dir="${rtl ? 'rtl' : 'ltr'}"><tr>${pic}${txt}</tr></table></td></tr>`;
  }).join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:12px 0 4px">${rows}</table>`;
}
/**
 * A discount or gift code, in a card of its own above the message: what it is, the code, the button. The code is one piece
 * of text, so a long press in a mail app selects all of it (boxes per character select one letter). Never called a verification code.
 */
function codeCard({ label, value, copy }, rtl) {
  const start = rtl ? 'right' : 'left';
  return `<div dir="${rtl ? 'rtl' : 'ltr'}" style="margin:0 0 22px;padding:20px 18px;border:1px solid #e1e5ee;border-radius:16px;background:#eef8f5;text-align:${start}"><div style="font-size:15px;line-height:1.6;font-weight:700;color:#141b3a;margin:0 0 12px">${esc(label)}</div>
    <div dir="ltr" style="padding:12px 8px;border-radius:10px;background:#fff;text-align:center;font-family:Consolas,Menlo,monospace;font-size:22px;line-height:1.3;font-weight:700;letter-spacing:2px;color:#141b3a;user-select:all;-webkit-user-select:all">${esc(value)}</div>
    ${copy ? `<div><a href="${esc(copy.url)}" style="display:inline-block;margin:14px 0 0;background:#0e7c66;color:#fff;text-decoration:none;font-weight:700;padding:12px 26px;border-radius:999px;font-size:15px">${esc(copy.text)}</a></div>` : ''}</div>`;
}
const hasCodeCard = (highlight) => Boolean(highlight?.copy || highlight?.card);
/**
 * A verification code: `otp` = { label, code, text }. In ONE element, never a tag per digit. Gmail finds such codes in the
 * words of the email by itself and may offer "Copy code"; Google documents no markup, header or registration that asks for it.
 */
const oneTimeCode = ({ label, code }) => `<p style="margin:0;line-height:1.65;font-size:15px;color:#2b3355">${esc(label)}</p>
<div dir="ltr" style="font-size:32px;font-weight:700;letter-spacing:6px;user-select:all;-webkit-user-select:all;text-align:center;margin:16px 0;padding:16px;border-radius:12px;background:#eef8f5;color:#141b3a">
${esc(code)}
</div>`;
/** A boxed value to read, below the text. */
const codeBox = (highlight) => `<div style="margin:14px 0;padding:14px;border:2px dashed #0e7c66;border-radius:12px;background:#eef8f5;text-align:center"><div style="font-size:12px;color:#4b5573;margin-bottom:4px">${esc(highlight.label)}</div><div style="font-size:24px;font-weight:800;letter-spacing:2px;color:#0e7c66;-webkit-user-select:all;user-select:all">${esc(highlight.value)}</div></div>`;
/**
 * The order at a glance, like the card Gmail draws itself: `card` = { items: [{ title, image, url, qty, props, price }], count, status,
 * facts: [[label, value]], buttons: [{ text, url }] }. In the email itself, so everyone sees it whatever their mail app does.
 */
function cardBlock({ items = [], count, status, facts = [], buttons = [] }, rtl) {
  const site = String(config.publicBaseUrl || '').replace(/\/$/, ''); const start = rtl ? 'right' : 'left'; const end = rtl ? 'left' : 'right';
  const abs = (u) => (/^https:\/\//.test(u || '') ? u : u && u.startsWith('/') && /^https:\/\//.test(site) ? site + u : '');
  const rows = items.map((p) => {
    const more = [p.qty ? `× ${p.qty}` : '', p.props, p.price].filter(Boolean).join(' · ');
    const img = abs(p.image); const link = (inner, style = '') => (p.url ? `<a href="${esc(p.url)}" style="color:#141b3a;text-decoration:none${style}">${inner}</a>` : inner);
    return `<tr><td style="vertical-align:top;padding:0 0 10px;text-align:${start};font-size:16px;font-weight:700;line-height:1.45;color:#141b3a">${link(esc(p.title))}${more ? `<div style="font-size:13px;font-weight:400;color:#4b5573;margin-top:2px"><bdi>${esc(more)}</bdi></div>` : ''}</td>${img ? `<td width="64" style="width:64px;vertical-align:top;padding:0 0 10px;padding-${start}:14px">${link(`<img src="${esc(img)}" width="64" height="64" alt="" style="display:block;width:64px;height:64px;object-fit:cover;border-radius:10px;border:0">`)}</td>` : ''}</tr>`;
  }).join('');
  return `<div style="margin:14px 0;padding:18px;border-radius:16px;background:#eef8f5">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" dir="${rtl ? 'rtl' : 'ltr'}">${rows}</table>
    ${count ? `<div style="font-size:14px;color:#4b5573">${esc(count)}</div>` : ''}
    <div style="font-size:26px;line-height:1.3;color:#141b3a;margin:16px 0 12px">${esc(status)}</div>
    ${facts.map(([label, value]) => `<div style="margin:0 0 10px;font-size:14px;line-height:1.5;color:#2b3355"><b>${esc(label)}</b><br><bdi>${esc(value)}</bdi></div>`).join('')}
    <div style="margin-top:14px">${buttons.map((b, i) => `<a href="${esc(b.url)}" style="display:inline-block;margin:0 0 6px;margin-${end}:8px;${i ? 'background:#fff;color:#0e7c66' : 'background:#0e7c66;color:#fff'};border:1px solid #0e7c66;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:999px;font-size:15px">${esc(b.text)}</a>`).join('')}</div></div>`;
}
function block({ title, lines = [], button, highlight, products, card, otp }, rtl) {
  const align = rtl ? 'right' : 'left';
  return `<div dir="${rtl ? 'rtl' : 'ltr'}" style="text-align:${align}">
  <h1 style="font-size:21px;line-height:1.35;margin:0 0 12px;color:#141b3a">${esc(title)}</h1>
  ${otp ? oneTimeCode(otp) : ''}${card ? cardBlock(card, rtl) : ''}
  ${lines.map((l) => `<p style="margin:0 0 10px;line-height:1.65;font-size:15px;color:#2b3355">${esc(l)}</p>`).join('')}
  ${products && products.length ? productRows(products, rtl) : ''}
  ${highlight && !hasCodeCard(highlight) ? codeBox(highlight) : ''}
  ${button ? `<p style="margin:18px 0 6px"><a href="${esc(button.url)}" style="display:inline-block;background:#0e7c66;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px;font-size:15px">${esc(button.text)}</a></p>` : ''}
  </div>`;
}
/**
 * What Gmail reads to draw a button beside the message in the inbox list (schema.org JSON-LD), e.g. "View order".
 * To show it to every customer, the sender must be registered with Google:
 * https://developers.google.com/gmail/markup/registering-with-google
 * Without registration it can be tested by an account that sends the email to itself. Gmail still decides what it shows.
 */
const jsonLd = (data) => (data ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'http://schema.org', ...data }).replace(/</g, '\\u003c')}</script>` : '');
/** The first words of the message in the inbox list, not shown inside the email. */
const previewText = (text) => (text ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(text)}${'&#847;&zwnj;&nbsp;'.repeat(60)}</div>` : '');
/** The same message as plain text, one fact per line: for mail apps that read or list an order without its design. */
function plainText({ title, lines = [], button, highlight, products, card, otp }) {
  const ar = /[\u0600-\u06FF]/.test(String(title)); const L = ar ? ['المنتج', 'الكمية', 'سعر القطعة'] : ['Item', 'Quantity', 'Item price'];
  return [...(otp ? [] : [title, '']), ...(otp ? [...otp.text, ''] : []),
    ...(card ? [card.status, ...card.facts.map(([k, v]) => `${k}: ${v}`), '', ...card.items.flatMap((p) => [`${L[0]}: ${p.title}${p.props ? ` (${p.props})` : ''}`, ...(p.qty ? [`${L[1]}: ${p.qty}`] : []), ...(p.price ? [`${L[2]}: ${p.price}`] : []), '']), ...card.buttons.map((b) => `${b.text}: ${b.url}`), ''] : []),
    ...(highlight ? [`${highlight.label}: ${highlight.value}`, ''] : []), ...lines.filter((l) => !otp?.text.includes(l)), ...(products || []).map((p) => `- ${p.title}${p.price ? ` · ${p.price}` : ''}`),
    ...(button ? ['', `${button.text}: ${button.url}`] : [])].join('\n').trim();
}
/** The site and the registered company, at the foot of every email. */
function companyFooter() {
  const site = config.publicBaseUrl || '';
  return `<p dir="ltr" style="font-size:12px;color:#6b7290;text-align:center;margin-top:16px;line-height:1.6">${site ? `<a href="${esc(site)}" style="color:#0e7c66;text-decoration:none;font-weight:600">${esc(site.replace(/^https?:\/\//, ''))}</a><br>` : ''}${esc(config.operator.tradingName)} · ${esc(config.operator.name)}${config.operator.companyNumber ? `<br><span style="font-size:11px">Registered in ${esc(config.operator.registeredIn)}, company no. ${esc(config.operator.companyNumber)}. Registered office: ${esc(config.operator.address)}.</span>` : ''}</p>`;
}
/** Standalone buyer template. Leave the shared brand layout for other messages. */
function orderReceipt({ items, status, facts = [], buttons }, markup, rtl, lines = []) {
  const dir = rtl ? 'rtl' : 'ltr';
  const end = rtl ? 'left' : 'right';
  const placed = facts[0]; const total = facts[2]; // the date, the order number and the amount paid (notify.orderCard)
  const rows = items.map((item) => `<tr>
    <td style="font-size:14px;padding:12px 0;overflow-wrap:anywhere">${esc(item.title)}${item.props ? ` (${esc(item.props)})` : ''} (${rtl ? '×' : 'x'}${esc(item.qty)})</td>
    <td style="font-size:14px;font-weight:600;text-align:${end};white-space:nowrap"><bdi>${esc(item.lineTotal)}</bdi></td>
  </tr>`).join('');
  return `<!DOCTYPE html>
<html lang="${rtl ? 'ar' : 'en'}" dir="${dir}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${rtl ? 'تأكيد الطلب من KINAN' : 'KINAN Order Confirmation'}</title>
  ${jsonLd(markup)}
</head>
<body dir="${dir}" style="margin:0;padding:24px;background-color:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" align="center" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px">
    <tr><td style="padding:28px;text-align:${rtl ? 'right' : 'left'}">
      <p style="margin:0 0 16px;font-size:20px;font-weight:700;letter-spacing:0.5px">KINAN</p>
      <p style="margin:0 0 8px;font-size:16px;font-weight:600">${esc(status)}</p>
      <p style="margin:0 0 16px;font-size:14px;color:#4b5563">${rtl ? 'رقم الطلب' : 'Order number'}: <strong dir="ltr">#${esc(markup.orderNumber)}</strong></p>
      ${placed ? `<p style="margin:-10px 0 16px;font-size:14px;color:#4b5563">${esc(placed[0])}: <bdi>${esc(placed[1])}</bdi></p>` : ''}
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb;margin-bottom:20px">${rows}${total ? `<tr>
    <td style="font-size:15px;font-weight:700;padding:12px 0;border-top:1px solid #e5e7eb">${esc(total[0])}</td>
    <td style="font-size:15px;font-weight:700;padding:12px 0;border-top:1px solid #e5e7eb;text-align:${end};white-space:nowrap"><bdi>${esc(total[1])}</bdi></td>
  </tr>` : ''}</table>
      ${lines.map((l) => `<p style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#4b5563">${esc(l)}</p>`).join('')}
      <a href="${esc(markup.url)}" style="display:inline-block;margin-top:10px;background:#111827;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:6px;font-size:14px;font-weight:600">${esc(buttons[0].text)}</a>
    </td></tr>
  </table>
  ${companyFooter()}
</body></html>`;
}

function layout({ title, lines = [], button, highlight, ar, app, products, stamp, markup, preview, card, otp, unsubscribe }) {
  const site = config.publicBaseUrl || ''; const brand = BRANDS[app] || BRANDS.shop;
  const arabic = !ar && /[\u0600-\u06FF]/.test(String(title)) && (!lines.length || /[\u0600-\u06FF]/.test(lines.join(' '))); // an Arabic-only email
  if (card?.receipt && markup?.['@type'] === 'Order') return orderReceipt(card, markup, arabic, lines);
  const logo = /^https:\/\//.test(site) ? `${site}/assets/${brand.icon}` : '';
  const label = arabic ? brand.ar : brand.en;
  const head = `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 18px"><tr>
    ${logo ? `<td style="padding-right:10px;vertical-align:middle"><img src="${esc(logo)}" width="44" height="44" alt="Kinan" style="display:block;border-radius:12px;border:0"></td>` : ''}
    <td style="vertical-align:middle"><div style="font-weight:800;font-size:24px;color:#141b3a;letter-spacing:-.3px;line-height:1">KINAN</div><div style="font-size:12px;color:#0e7c66;font-weight:600;margin-top:2px">${label}</div></td></tr></table>`;
  const en = block({ title, lines, button, highlight, products, card, otp }, /[\u0600-\u06FF]/.test(String(title)));
  const own = ar?.highlight || highlight; const codeTop = hasCodeCard(own) ? codeCard(own, Boolean(ar) || /[\u0600-\u06FF]/.test(String(title))) : '';
  const body = ar ? `${block({ highlight, products, card, ...ar }, true)}<hr style="border:0;border-top:1px solid #e1e5ee;margin:22px 0">${en}` : en;
  const storeStamp = stamp === 'shop' && /^https:\/\//.test(site) && config.operator.companyNumber === '17613327' &&
    config.operator.name.trim().toUpperCase() === 'KINAN COMMERCE LTD'
    ? `<img src="${esc(site)}/assets/kinan-stamp-shop.png" width="118" height="118" alt="KINAN SHOP" style="display:block;margin:18px auto 0;border:0">`
    : '';
  const html = `<!doctype html><html${ar ? '' : ` lang="${arabic ? 'ar' : 'en'}"`}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${jsonLd(markup)}</head><body style="margin:0;background:#f4f6f9;font-family:Segoe UI,Tahoma,Arial,sans-serif;color:#141b3a">${previewText(preview)}
  <div style="max-width:560px;margin:0 auto;padding:24px 14px">${codeTop}${head}<div style="background:#fff;border:1px solid #e1e5ee;border-radius:16px;padding:26px 22px">${body}${storeStamp}</div>
  ${unsubscribe ? `<p style="font-size:12px;text-align:center;margin:16px 0 0"><a href="${esc(unsubscribe.url)}" style="color:#6b7290">${esc(arabic ? unsubscribe.ar : unsubscribe.en)}</a></p>` : ''}
  ${companyFooter()}</div></body></html>`;
  const { accent, soft, page = '#f5f7f4' } = brand; // `page`: the background around the message
  return html.replace(/#0e7c66/g, accent).replace(/#eef8f5/g, soft).replace(/#141b3a/g, '#172923').replace(/#2b3355/g, '#2f3d38').replace(/#4b5573|#6b7290/g, '#55655e').replace(/#e1e5ee|#eef0f4/g, '#e3e9e4').replace(/#f4f6f9/g, page);
}

/** The recipient's language: what their app was set to (phone language or their choice). French, German… → English. Unknown → null. */
function langOf(to) { const u = db.users.find((x) => x.email === String(to).toLowerCase()); return u?.lang ? mailLang(u.lang) : null; }
/** The one language of an email and its files. */
const mailLang = (lang) => (lang === 'ar' ? 'ar' : 'en');

/** Send (or log) one email. Never throws; returns the log record. `key` makes the send idempotent. */
async function send({ to, subject, title, lines, button, key, kind = 'general', attachments, ar, highlight, app, lang, products, stamp, desk, markup, preview, card, otp, headers, unsubscribe }) {
  if (!to || /\.invalid$/i.test(String(to).trim())) return null; // no address, or a deleted account's placeholder
  // Arabic readers get only the Arabic version, English readers only the English one
  // (unknown language: both, except the emails of a desk, which are always in one language)
  const l = lang || langOf(to) || (desk ? 'en' : null);
  if (ar && l === 'ar') { title = ar.title; lines = ar.lines; button = ar.button || button; highlight = ar.highlight || highlight; markup = ar.markup || markup; preview = ar.preview || preview; card = ar.card || card; otp = ar.otp || otp; subject = ar.subject || subject; ar = undefined; }
  else if (ar && l === 'en') ar = undefined;
  else if (ar && ar.subject) subject = `${ar.subject} · ${subject}`;
  if (key) { const dup = db.mail.find((m) => m.key === key); if (dup) return dup; }
  const rec = db.mail.insert({ to, subject, kind, key: key || null, status: enabled() ? 'sending' : 'not_sent' });
  pruneLog();
  if (!enabled()) { console.log(`[mail] (not sent — email not set up) to=${to} subject="${subject}"${button ? ` link=${button.url}` : ''}`); return rec; }
  const from = deskSender(desk); const replyTo = from?.email || config.mail.replyTo;
  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { 'api-key': config.mail.brevoKey, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: from || sender(), ...(replyTo ? { replyTo: { email: replyTo } } : {}), to: [{ email: to }], ...(attachments ? { attachment: attachments } : {}), ...(headers ? { headers } : {}), subject, textContent: [...(ar ? [plainText({ highlight, products, card, ...ar })] : []), plainText({ title: title || subject, lines, button, highlight, products, card, otp }), ...(unsubscribe ? [`${unsubscribe[l === 'ar' ? 'ar' : 'en']}: ${unsubscribe.url}`] : []), config.publicBaseUrl || 'Kinan'].join('\n\n---\n'), htmlContent: layout({ title: title || subject, lines, button, ar, highlight, products, stamp, markup, preview, card, otp, unsubscribe, app: app || (kind === 'seller' ? 'seller' : 'shop') }) })
    });
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
    return db.mail.update(rec.id, { status: 'sent', sent_at: Date.now() });
  } catch (e) {
    const error = otp ? e.message.split(otp.code).join('******') : e.message; // a provider can answer with part of the message
    console.error('[mail] failed:', error);
    return db.mail.update(rec.id, { status: 'failed', error: error.slice(0, 300) });
  }
}

// ---------- domain authentication in Brevo (DKIM / Brevo code records in DNS) ----------
async function brevo(path, method = 'GET', body) {
  const r = await fetch(`https://api.brevo.com/v3${path}`, {
    method, signal: AbortSignal.timeout(15000),
    headers: { 'api-key': config.mail.brevoKey, accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await r.text(); let j = {}; try { j = text ? JSON.parse(text) : {}; } catch { j = { raw: text }; }
  return { ok: r.ok, status: r.status, body: j };
}

/**
 * Add the site's domain to Brevo (once), ask Brevo to check its DNS, and remember the result.
 * Logs the DNS records to add while the domain is not yet authenticated. Safe to call repeatedly.
 */
async function setupDomain() {
  if (!config.mail.brevoKey) return { skipped: 'no BREVO_API_KEY' };
  let host; try { host = new URL(config.publicBaseUrl).hostname; } catch { return { skipped: 'no PUBLIC_BASE_URL' }; }
  if (!/^https:/.test(config.publicBaseUrl) || /onrender\.com$|localhost/.test(host)) return { skipped: 'no custom domain' };
  const domain = host.replace(/^www\./, '');
  const saved = db.settings.get(DOMAIN_ID);
  if (saved && saved.domain === domain && saved.authenticated && saved.sender_ready) return saved;

  let info = await brevo(`/senders/domains/${encodeURIComponent(domain)}`);
  if (info.status === 404) {
    const created = await brevo('/senders/domains', 'POST', { name: domain });
    if (!created.ok) throw new Error(`Brevo: could not add ${domain}: ${JSON.stringify(created.body).slice(0, 200)}`);
    console.log(`[mail] domain ${domain} added to Brevo`);
    info = await brevo(`/senders/domains/${encodeURIComponent(domain)}`);
  }
  if (!info.ok) throw new Error(`Brevo: ${info.status} ${JSON.stringify(info.body).slice(0, 200)}`);
  if (!info.body.authenticated) {
    await brevo(`/senders/domains/${encodeURIComponent(domain)}/authenticate`, 'PUT');
    info = await brevo(`/senders/domains/${encodeURIComponent(domain)}`);
  }
  const authenticated = Boolean(info.body.authenticated);
  const doc = { domain, authenticated, verified: Boolean(info.body.verified), dns_records: info.body.dns_records || null, checked_at: Date.now(), sender_ready: Boolean(saved && saved.domain === domain && saved.sender_ready) };
  if (authenticated && !doc.sender_ready) {
    const email = `${config.mail.domainSender}@${domain}`;
    const list = await brevo('/senders');
    if (!(list.body.senders || []).some((s) => String(s.email).toLowerCase() === email)) {
      const add = await brevo('/senders', 'POST', { name: config.mail.fromName, email });
      if (!add.ok) console.warn('[mail] could not add sender', email, JSON.stringify(add.body).slice(0, 200));
    }
    doc.sender_ready = true;
    console.log(`[mail] ${domain} authenticated — emails now go out from ${email}`);
  } else if (!authenticated) {
    console.log(`[mail] ${domain} not authenticated yet — DNS records to add: ${JSON.stringify(doc.dns_records)}`);
  }
  if (saved) db.settings.update(DOMAIN_ID, doc); else db.settings.insert({ id: DOMAIN_ID, ...doc });
  return doc;
}

function domainStatus() { return db.settings.get(DOMAIN_ID) || null; }

function pruneLog() {
  const all = db.mail.all();
  if (all.length > 500) for (const m of all.slice(0, all.length - 500)) db.mail.remove(m.id);
}

module.exports = { langOf, mailLang, send, enabled, layout, sender, setupDomain, domainStatus };
