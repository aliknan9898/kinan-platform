/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan Shop route module "account" — loaded on demand by core.js (lazyRoute). Shared helpers and state live in core.js
   as global script bindings; this file holds the route pages and the helpers only they use. Moved verbatim from shop.html. */
function paintBook() {
  const el = $('#addrbook'); if (!el) return; const list = Book.list(); const sel = Book.selectedId();
  el.innerHTML = `<div class="row between"><div><b>Delivery addresses</b><div class="muted small">Choose where your orders go. Prices with shipping follow the chosen address.</div></div></div>
    ${list.map((a) => `<div class="addr ${a.id === sel ? 'on' : ''}"><button type="button" class="addrpick" data-asel="${esc(a.id)}" aria-pressed="${a.id === sel}"><span class="dot"></span><span><b>${esc(a.label || a.name)}</b>${a.id === sel ? ' <span class="pill ok">Shipping here</span>' : ''}<span class="muted small" style="display:block">${esc(a.label ? `${a.name} · ` : '')}${esc(addrLine(a))}</span><span class="muted small" style="display:block" dir="ltr">${esc(a.phone)}</span></span></button>
      <div class="row" style="gap:6px"><button type="button" class="btn sm ghost" data-aedit="${esc(a.id)}">Edit</button><button type="button" class="btn sm quiet" data-adel="${esc(a.id)}">Remove</button></div></div>`).join('') || '<p class="muted small" style="margin:0">No address yet.</p>'}
    ${list.length < 10 ? '<button type="button" class="btn ghost" id="addaddr2">+ Add an address</button>' : ''}`;
  $$('[data-asel]').forEach((b) => b.onclick = () => { Book.select(b.dataset.asel); paintBook(); toast('Orders will ship to this address'); });
  $$('[data-aedit]').forEach((b) => b.onclick = () => addressDialog(paintBook, { edit: Book.list().find((x) => x.id === b.dataset.aedit) }));
  $$('[data-adel]').forEach((b) => b.onclick = () => { if (confirm(KinanLang.t('Remove this address?'))) { Book.remove(b.dataset.adel); paintBook(); } });
  const add = $('#addaddr2'); if (add) add.onclick = () => addressDialog(paintBook);
}

async function paintCards() {
  const el = $('#cardbox'); if (!el) return;
  const head = '<div><b>Payment cards</b><div class="muted small">Save a Visa or other card to pay faster. Your card is kept safely by Stripe — Kinan never sees the full number.</div></div>';
  if (cfg.payments === 'demo' || !cfg.stripe_publishable_key) { el.innerHTML = `${head}<p class="muted small" style="margin:0">Card payments are not switched on yet.</p>`; return; }
  el.innerHTML = `${head}<div class="skeleton" style="height:48px"></div>`;
  let list = [];
  try { list = await api('/api/buyer/cards'); } catch (e) { if (!el.isConnected) return; el.innerHTML = `${head}<div class="error">${esc(e.message)}</div>`; return; }
  if (!el.isConnected) return;
  el.innerHTML = `${head}
    ${list.map((c) => `<div class="cardrow"><span class="acticon">${CARD_ICON}</span><span><b><bdi dir="ltr">${esc(cardName(c))} •••• ${esc(c.last4)}</bdi></b><span class="muted small" style="display:block">Expires <span dir="ltr">${esc(cardExp(c))}</span></span></span><button type="button" class="btn sm quiet" data-cdel="${esc(c.id)}">Remove</button></div>`).join('') || '<p class="muted small" style="margin:0">No card saved yet.</p>'}
    ${list.length < 10 ? '<button type="button" class="btn ghost" id="addcard">+ Add a card</button>' : ''}`;
  el.querySelectorAll('[data-cdel]').forEach((b) => b.onclick = async () => {
    if (!confirm(KinanLang.t('Remove this card?'))) return;
    b.disabled = true;
    try { await api(`/api/buyer/cards/${encodeURIComponent(b.dataset.cdel)}`, 'DELETE'); toast('Card removed'); paintCards(); } catch (e) { toast(e.message); b.disabled = false; }
  });
  const add = $('#addcard'); if (add) add.onclick = () => addCardDialog(paintCards);
}

async function addCardDialog(after) {
  const d = document.createElement('dialog'); d.className = 'addrdlg';
  d.innerHTML = `<form class="stack" style="padding:20px;max-width:460px;box-sizing:border-box;min-width:0" novalidate><h2 style="margin:0">Add a card</h2>
    <p class="muted small" style="margin:0">Visa, Mastercard and other cards. Your bank may ask you to confirm. The card details go straight to Stripe, our payment partner.</p>
    <div id="card-element" class="cardfield"><div class="skeleton" style="height:44px"></div></div>
    <div class="error" id="cerr" style="overflow-wrap:anywhere"></div>
    <div class="row"><button class="btn" type="submit" id="csave" style="flex:1" disabled>Save card</button><button class="btn ghost" type="button" data-close>Cancel</button></div></form>`;
  document.body.append(d); d.showModal();
  const close = () => { d.close(); d.remove(); };
  d.querySelector('[data-close]').onclick = close;
  const f = d.querySelector('form'); const err = d.querySelector('#cerr'); const btn = d.querySelector('#csave');
  try {
    const [si, Stripe] = await Promise.all([api('/api/buyer/cards/setup', 'POST'), loadStripe()]);
    const stripe = Stripe(cfg.stripe_publishable_key, { locale: stripeLocale() });
    // Card only: Stripe's single secure card field (number, expiry, CVC)
    const dark = KinanTheme.isDark();
    const card = stripe.elements().create('card', { hidePostalCode: true, style: { base: { fontSize: '16px', color: dark ? '#eef0f7' : '#172923', '::placeholder': { color: '#9097b3' } }, invalid: { color: '#d93025' } } });
    d.querySelector('#card-element').innerHTML = '';
    card.mount('#card-element');
    card.on('change', (ev) => { err.textContent = ev.error ? ev.error.message : ''; });
    btn.disabled = false;
    f.onsubmit = async (e) => {
      e.preventDefault(); btn.disabled = true; err.textContent = '';
      const { error } = await stripe.confirmCardSetup(si.client_secret, { payment_method: { card, billing_details: { name: (me && me.name) || undefined, email: (me && me.email) || undefined } } });
      if (error) { err.textContent = error.message; btn.disabled = false; return; }
      toast('Card saved'); close(); if (after) after();
    };
  } catch (e) { err.textContent = e.message; }
}

/** The customer's Kinan ID, the warehouse addresses that carry it, and the stamped welcome letter. */
async function paintKinanId() {
  const el = $('#kinanid'); if (!el) return; const t = (s) => KinanLang.t(s);
  let d; try { d = await api('/api/buyer/kinan-id'); } catch (e) { if (el.isConnected) el.innerHTML = `<div class="error">${esc(t(e.message))}</div>`; return; }
  if (!el.isConnected || !d.kinan_id) return;
  const text = (w) => [w.recipient, w.line1, w.line2, [w.city, w.region, w.postal_code].filter(Boolean).join(', '), w.country, w.phone].filter(Boolean).join('\n');
  el.innerHTML = `<div class="row between"><div><b>${t('Your Kinan ID')}</b><div class="muted small">${t('One ID for every Kinan app. Give it to support, and write it on your parcels.')}</div></div>
      <button type="button" class="btn ghost" data-copy="${esc(d.kinan_id)}"><bdi dir="ltr" translate="no">${esc(d.kinan_id)}</bdi></button></div>
    <a class="acrow" href="/api/buyer/welcome-letter" target="_blank" rel="noopener"><span class="acticon">${ROW_ICON.page}</span><span><b>${t('Your welcome letter')}</b><div class="muted small">${t('Stamped PDF')}</div></span><span class="muted flip-rtl">›</span></a>
    <div><b>${t('Your warehouse addresses')}</b><div class="muted small">${t(d.warehouses.length ? 'Write to support before you send your first parcel, so we can confirm the service and the fees.' : 'No warehouse is open for customer parcels yet. We will email you the addresses.')}</div></div>
    ${d.warehouses.map((w) => `<div class="panel flat stack" style="gap:8px"><b>${esc(w.name)}</b><bdi dir="ltr" translate="no" style="white-space:pre-line;overflow-wrap:anywhere;text-align:start">${esc(text(w))}</bdi><button type="button" class="btn sm ghost" data-copy="${esc(text(w))}">${t('Copy address')}</button></div>`).join('')}`;
  el.querySelectorAll('[data-copy]').forEach((b) => b.onclick = async () => { toast(await copyText(b.dataset.copy) ? 'Copied' : 'Could not copy'); });
}

/** Whether a code works, in words: for this customer when signed in, else for the account it was sent to. */
async function codeState(code) {
  const t = (s) => KinanLang.t(s); const yes = (label, more = '') => `<span class="pill ok">${t('Available')}</span> ${esc(t(label))}${more}`; const no = (why) => `<span class="pill bad">${t('Not available')}</span> ${esc(why)}`;
  try {
    if (me && me.role === 'buyer') return { ok: true, html: yes((await api('/api/buyer/coupon', 'POST', { code, subtotal: 1e6 })).label) };
    const d = await api(`/api/code-status?code=${encodeURIComponent(code)}`);
    return d.available ? { ok: true, html: yes(d.label, d.personal ? `<div class="muted small">${t('For the account that received the email')}</div>` : '') } : { ok: false, html: no(t('This code is not valid or was already used')) };
  } catch (e) { return { ok: false, html: e.status && e.status < 429 ? no(t(e.message)) : esc(t(e.message)) }; }
}

/** Where a discount code is pasted once: it is kept on the account and checkout applies it. */
async function paintCode(note = '') {
  const el = $('#mycode'); if (!el) return; const t = (s) => KinanLang.t(s);
  let d; try { d = await api('/api/buyer/my-code'); } catch { d = { code: null }; }
  if (!el.isConnected) return;
  const head = `<div><div class="muted small">${t(d.waiting ? 'On an order waiting for payment' : d.code ? 'It is applied by itself at checkout.' : 'Paste your code here. It is applied by itself at checkout.')}</div></div>`;
  el.innerHTML = d.code ? `<div class="row between">${head}<button type="button" class="btn sm quiet" id="mycodedel">${t('Remove')}</button></div>
      <div class="row" style="gap:8px"><b><bdi dir="ltr" translate="no">${esc(d.code)}</bdi></b>${d.label ? `<span class="pill ok">${esc(t(d.label))}</span>` : ''}</div><div class="small" role="status">${note}</div>`
    : `${head}<form class="row" id="mycodef" style="gap:8px;flex-wrap:nowrap"><input name="code" required dir="ltr" maxlength="40" placeholder="KINAN50XXXXXX" aria-label="${t('Discount code')}" autocomplete="off" style="flex:1;min-width:0;text-transform:uppercase"><button class="btn">${t('Add')}</button></form><div class="small" id="mycodem" role="alert"></div>`;
  const f = $('#mycodef'); const del = $('#mycodedel');
  if (f) {
    let timer = 0; // as soon as a code is pasted: available or not
    f.code.oninput = () => {
      clearTimeout(timer); const out = $('#mycodem'); out.textContent = ''; const code = f.code.value.trim(); if (code.length < 5) return;
      timer = setTimeout(async () => { const s = await codeState(code); if (out.isConnected && f.code.value.trim() === code) out.innerHTML = s.html; }, 350);
    };
  }
  if (f) f.onsubmit = async (e) => {
    e.preventDefault(); const b = f.querySelector('button'); b.disabled = true;
    try { await api('/api/buyer/my-code', 'PUT', { code: f.code.value }); await paintCode(`<span class="ok">✓ ${t('Code added to your account')}</span>`); } catch (err) { $('#mycodem').innerHTML = `<span class="error">${esc(t(err.message))}</span>`; b.disabled = false; }
  };
  if (del) del.onclick = async () => { del.disabled = true; try { await api('/api/buyer/my-code', 'DELETE'); await paintCode(); } catch (err) { toast(t(err.message)); del.disabled = false; } };
}

let codeAdded = false; // the account then opens on the code
/** Opened from the button in the welcome email: the code, a real copy button, and the way to the account. */
function codePage(code) {
  const t = (s) => KinanLang.t(s); const c = String(code).toUpperCase();
  $('#view').innerHTML = `<div class="stack" style="max-width:460px;margin:24px auto"><div class="panel stack" style="text-align:center;gap:14px">
    <h1 style="margin:0;font-size:22px">${t('Your discount code')}</h1>
    <b dir="ltr" translate="no" id="codetext" style="font-size:26px;letter-spacing:1px;padding:14px;border:2px dashed currentColor;border-radius:12px;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all">${esc(c)}</b>
    <button type="button" class="btn" id="codecopy">${t('Copy the code')}</button>
    <div class="small" id="codetap" role="status">${t('Touch anywhere to copy the code')}</div>
    <div id="codestate" role="status">${t('Checking the code…')}</div>
    <p class="muted small" id="codehint" style="margin:0">${t('Or add it to your account with one tap. It is applied by itself at checkout.')}</p>
    <button type="button" class="btn ghost" id="codeadd">${t('Add it to my account')}</button><div class="small" id="codemsg" role="alert"></div></div></div>`;
  // The email's button should be enough: copied as soon as the page opens where the browser allows it (it must have the
  // focus, so again when it gets it), else at the first touch anywhere on the page.
  const btn = $('#codecopy'); let copied = false;
  const done = () => { copied = true; stop(); if (btn.isConnected) { btn.textContent = `✓ ${t('Copied')}`; $('#codetap').textContent = t('The code is copied. You can paste it now.'); } };
  const auto = () => { if (!btn.isConnected) stop(); else if (!copied && document.hasFocus()) navigator.clipboard?.writeText(c).then(done, () => {}); };
  const touch = async (e) => { if (!btn.isConnected) { stop(); return; } if (!copied && !btn.contains(e.target) && await copyText(c)) done(); };
  const stop = () => { window.removeEventListener('focus', auto); document.removeEventListener('visibilitychange', auto); document.removeEventListener('click', touch, true); };
  window.addEventListener('focus', auto); document.addEventListener('visibilitychange', auto); document.addEventListener('click', touch, true);
  auto();
  btn.onclick = async () => {
    if (await copyText(c)) { done(); return; }
    getSelection().selectAllChildren($('#codetext')); $('#codemsg').textContent = t('Press and hold the code, then choose Copy');
  };
  const check = () => codeState(c).then((s) => { const el = $('#codestate'); if (el) { el.innerHTML = s.html; $('#codeadd').hidden = !s.ok; $('#codehint').hidden = !s.ok; } });
  check();
  $('#codeadd').onclick = async (e) => {
    if (!requireBuyer(`/code/${c}`)) return;
    e.target.disabled = true;
    try { await api('/api/buyer/my-code', 'PUT', { code: c }); toast(t('Code added to your account')); codeAdded = true; location.hash = '#/account'; } catch (err) { $('#codemsg').innerHTML = `<span class="error">${esc(t(err.message))}</span>`; e.target.disabled = false; }
  };
}

const LINE = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ROW_ICON = {
  link: LINE('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  gift: LINE('<path d="M4 11h16v9H4zM3 7.5h18V11H3zM12 7.5V20M12 7.5S10.5 3.5 8.3 4 8 7.5 12 7.5zM12 7.5S13.5 3.5 15.7 4 16 7.5 12 7.5z"/>'),
  back: LINE('<path d="M8.5 5 4 9.5 8.5 14M4 9.5h10a5.5 5 0 0 1 0 10h-3"/>'),
  page: LINE('<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>'),
  lock: LINE('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  office: LINE('<path d="M5 21V4h10v17M15 9h4v12M3 21h18M8.5 8h3M8.5 12h3M8.5 16h3"/>'),
  mail: LINE('<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7.5 8 6 8-6"/>'),
  chat: LINE('<path d="M4 5h16v11H10l-5 4v-4H4zM8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/>'),
  star: LINE('<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>')
};
/** The places a customer opens most, each with its 3D object. */
const accountTiles = () => `<nav class="acct-tiles" aria-label="${esc(KinanLang.t('Shortcuts'))}">${[
  ['orders', 'parcel', 'Your orders'], ['wallet', 'wallet', 'Wallet'], ['points', 'points', 'Kinan points'],
  ['saved', 'heart', 'Saved items'], ['giftcards', 'party', 'Kinan gift cards'], ['request', 'inspect', 'Buy for me']
].map(([to, art, name]) => `<a href="#/${to}">${KinanUI.renderArt(art)}<b>${esc(KinanLang.t(name))}</b></a>`).join('')}</nav>`;

/** The Kinan ID on the green card; one tap copies it. Left out when it cannot be read. */
async function paintHeroId() {
  const b = $('#acctid'); if (!b) return;
  const id = me.kinan_id || (await api('/api/buyer/kinan-id').catch(() => ({}))).kinan_id;
  if (!b.isConnected || !id) return;
  b.innerHTML = `${ICONS.user}<span>${esc(KinanLang.t('Kinan ID'))}</span><b dir="ltr">${esc(id)}</b>${LINE('<rect x="8" y="8" width="12" height="13" rx="2.5"/><path d="M4 16V5.5A2.5 2.5 0 0 1 6.5 3H15"/>')}`;
  b.setAttribute('aria-label', `${KinanLang.t('Kinan ID')} ${id}. ${KinanLang.t('Copy')}`);
  b.onclick = async () => { toast(await copyText(id) ? 'Copied' : 'Could not copy'); };
  b.hidden = false;
}

function account(openSection = '') {
  if (!me || me.role !== 'buyer') { signin('/account'); return; }
  if (codeAdded) { openSection = 'code'; codeAdded = false; }
  const view = $('#view');
  const section = (id, title, content) => `<details class="panel acct-section" name="shop-account" data-section="${id}"${id === openSection ? ' open' : ''}>
    <summary>${esc(KinanLang.t(title))}</summary><div class="stack acct-body">${content}</div>
  </details>`;
  // The green card opens the page (owner decision): shop.css hides the store header on phones and the help button here.
  view.innerHTML = `<div class="stack acct">
      <section class="k3-band acct-hero" aria-label="${esc(KinanLang.t('Account'))}">
        <div class="acct-hero__top">${K.avatar(me, 'lg')}<div class="who"><h1 data-no-tr><bdi id="acctname">${esc(me.name || KinanLang.t('Kinan customer'))}</bdi></h1><bdi dir="ltr">${esc(me.email || me.phone || '')}</bdi></div>
          <a class="iconbtn" id="acct-cart" href="#/cart" aria-label="${esc(KinanLang.t('Cart'))}"></a></div>
        <div class="acct-hero__tiles"><button type="button" class="acct-glass" id="acctid" data-no-tr hidden></button><button type="button" class="acct-glass cchip" aria-haspopup="dialog" data-no-tr></button></div>
      </section>
      ${accountTiles()}
      ${section('code', 'Discount code', '<div class="stack" id="mycode"><div class="skeleton" style="height:48px"></div></div>')}
      ${section('services', 'Services', `<a class="acrow" href="#/request"><span class="acticon">${ROW_ICON.link}</span><span><b>${KinanLang.t('Request any product by link')}</b><div class="muted small">${KinanLang.t('Paste a product link from another site and get a price before you pay.')}</div></span><span class="muted flip-rtl">›</span></a>
        <a class="acrow" href="#/giftcards"><span class="acticon">${ROW_ICON.gift}</span><span><b>${KinanLang.t('Kinan gift cards')}</b><div class="muted small">${KinanLang.t('Send one, or add a code to your wallet')}</div></span><span class="muted flip-rtl">›</span></a>
        <a class="acrow" href="/refunds"><span class="acticon flip-rtl">${ROW_ICON.back}</span><span><b>${KinanLang.t('Clear returns')}</b><div class="muted small">${KinanLang.t('Orders, delivery, returns and refunds')}</div></span><span class="muted flip-rtl">›</span></a>`)}
      ${section('profile', 'Profile and security', `<form class="stack" id="acname"><label class="stack small" style="gap:4px"><b>${KinanLang.t('Your name')}</b><input name="name" maxlength="80" autocomplete="name" required value="${esc(me.name || '')}"></label>
          <div class="muted small">${KinanLang.t('E-mail')}: <bdi dir="ltr">${esc(me.email || me.phone || '')}</bdi></div><button class="btn sm" type="submit">${KinanLang.t('Save name')}</button></form>
        <details class="panel flat"><summary><b>${KinanLang.t('Change password')}</b></summary><form class="stack" id="acpass" style="margin-top:8px">
          <label class="stack small" style="gap:4px">${KinanLang.t('Current password')}<input type="password" name="current" autocomplete="current-password" required></label>
          <label class="stack small" style="gap:4px">${KinanLang.t('New password')}<input type="password" name="password" autocomplete="new-password" minlength="8" required></label>
          <p class="muted small" style="margin:0">${KinanLang.t('At least 8 characters. You stay signed in here; other devices are signed out.')}</p>
          <button class="btn sm" type="submit">${KinanLang.t('Change password')}</button></form></details>
        <details class="panel flat"><summary><b>${KinanLang.t('Delete my account')}</b></summary><p class="small"><a href="/delete-account">${KinanLang.t('Open the account deletion page')}</a></p><div class="stack" id="acdel" style="margin-top:8px"><div class="skeleton" style="height:40px"></div></div></details>`)}
      ${section('kinan-id', 'Kinan ID and warehouses', '<div class="stack" id="kinanid"><div class="skeleton" style="height:48px"></div></div>')}
      ${section('delivery', 'Delivery addresses', '<div class="stack" id="addrbook"><div class="skeleton" style="height:48px"></div></div>')}
      ${section('payments', 'Payments and rewards', `<div class="stack" id="cardbox"></div>
        <a class="acrow" href="#/wallet"><span class="acticon">${ICONS.wallet}</span><span><b>Wallet</b><div class="muted small">Refunds and shipping differences</div></span><b id="acwallet"></b></a>
        <a class="acrow" href="#/points"><span class="acticon">${ROW_ICON.star}</span><span><b>Kinan points</b><div class="muted small">Earn points on every order, turn them into discounts</div></span><b id="acpts"></b></a>`)}
      ${section('shopping', 'Saved items and shops', `<a class="acrow" href="#/shops"><span class="acticon">${ICONS.shop || ICONS.box}</span><span><b>Shops</b><div class="muted small">All Kinan shops</div></span><span class="muted flip-rtl">›</span></a>
        <a class="acrow" href="#/saved"><span class="acticon">${HEART}</span><span><b>Saved items</b><div class="muted small">We email you when a price drops or an item is back</div></span><span class="muted flip-rtl">›</span></a>`)}
      ${section('preferences', 'Preferences', `${KinanLang.folded('Language', 'The app and our emails use this language.', 'panel')}
        <div class="stack" id="curbox"><div><b>${KinanLang.t('Currency')}</b><div class="muted small">${KinanLang.t('Prices are shown and charged in this currency.')}</div></div>
        <div class="seg" role="group" aria-label="Currency" style="grid-template-columns:repeat(4,1fr)">${[['', `${KinanLang.t('Auto')} (${currencyFor(Locale.get().country)})`], ['USD', '$ USD'], ['EUR', '€ EUR'], ['GBP', '£ GBP']].map(([c, t]) => `<button type="button" data-cur="${c}" class="${(Locale.get().cur || '') === c ? 'on' : ''}" aria-pressed="${(Locale.get().cur || '') === c}">${esc(t)}</button>`).join('')}</div></div>
        ${KinanTheme.button('btn ghost', true)}
        <div class="stack" id="pushbox"></div>`)}
      ${section('invite', 'Invite friends', '<div class="stack" id="invite"><div class="skeleton" style="height:48px"></div></div>')}
      ${section('history', 'Browse history', '<div class="stack" id="achist"><div class="skeleton" style="height:120px"></div></div>')}
      ${section('help', 'Help and support', `<details class="panel flat"><summary><b>${KinanLang.t('How Kinan works')}</b></summary><ol class="small">
          <li><b>${KinanLang.t('Choose')}</b> — ${KinanLang.t('Order from any shop on Kinan, in your currency.')}</li>
          <li><b>${KinanLang.t('We check')}</b> — ${KinanLang.t('Your items are checked and packed together where possible.')}</li>
          <li><b>${KinanLang.t('At your door')}</b> — ${KinanLang.t('Delivered to your door, with tracking at every step.')}</li></ol></details>
        ${cfg.ai ? `<a class="acrow" href="#" id="acassist"><span class="acticon">${ROW_ICON.chat}</span><span><b>${KinanLang.t('Shopping assistant')}</b><div class="muted small">${KinanLang.t('Questions about products, orders and delivery')}</div></span><span class="muted flip-rtl">›</span></a>` : ''}
        <a class="acrow" href="#/orders"><span class="acticon">${ICONS.box}</span><span><b>${KinanLang.t('Track an order or ask for a return')}</b><div class="muted small">${KinanLang.t('Open the order, then Track parcel or Return')}</div></span><span class="muted flip-rtl">›</span></a>
        ${cfg.whatsapp ? `<a class="acrow" href="https://wa.me/${esc(cfg.whatsapp)}" target="_blank" rel="noopener"><span class="acticon">${ROW_ICON.chat}</span><span><b>${KinanLang.t('Help on WhatsApp')}</b></span><span class="muted flip-rtl">›</span></a>` : ''}
        <a class="acrow" href="mailto:support@kinan.shop"><span class="acticon">${ROW_ICON.mail}</span><span><b>${KinanLang.t('E-mail support')}</b><div class="muted small"><bdi dir="ltr">support@kinan.shop</bdi></div></span><span class="muted flip-rtl">›</span></a>`)}
      ${section('legal', 'Terms and privacy', `<a class="acrow" href="/terms" target="_blank" rel="noopener"><span class="acticon">${ROW_ICON.page}</span><span><b>${KinanLang.t('Terms of Service')}</b><div class="muted small">${KinanLang.t('Orders, delivery, returns and refunds')}</div></span><span class="muted flip-rtl">›</span></a>
        <a class="acrow" href="/privacy" target="_blank" rel="noopener"><span class="acticon">${ROW_ICON.lock}</span><span><b>${KinanLang.t('Privacy Policy')}</b><div class="muted small">${KinanLang.t('What we keep about you and why')}</div></span><span class="muted flip-rtl">›</span></a>
        <a class="acrow" href="/legal" target="_blank" rel="noopener"><span class="acticon">${ROW_ICON.office}</span><span><b>${KinanLang.t('Legal notice')}</b><div class="muted small">${KinanLang.t('Who runs Kinan')}</div></span><span class="muted flip-rtl">›</span></a>`)}
      <button class="btn danger" id="out" type="button">Sign out</button>
      <p class="muted">Want to sell on Kinan? <a href="/seller">Open the Seller Center</a></p>
    </div>`;
  updateBadge(); renderCountryChip(); paintHeroId();
  const panels = [...view.querySelectorAll('details[data-section]')];
  const loaders = {
    code: () => paintCode(),
    profile: async () => {
      const nf = view.querySelector('#acname');
      nf.onsubmit = async (e) => {
        e.preventDefault(); const b = nf.querySelector('button'); b.disabled = true;
        try { const u = await api('/api/buyer/profile', 'PATCH', { name: nf.name.value.trim() }); me = { ...me, ...u }; view.querySelector('#acctname').textContent = me.name; toast(KinanLang.t('Saved')); } catch (err) { toast(err.message); }
        b.disabled = false;
      };
      const pf = view.querySelector('#acpass');
      pf.onsubmit = async (e) => {
        e.preventDefault(); const b = pf.querySelector('button'); b.disabled = true;
        try { await api('/api/buyer/password', 'POST', { current: pf.current.value, password: pf.password.value }); pf.reset(); toast(KinanLang.t('Password changed')); } catch (err) { toast(err.message); }
        b.disabled = false;
      };
      const box = view.querySelector('#acdel');
      try {
        const c = await api('/api/buyer/account/delete');
        if (!box.isConnected) return;
        if (!c.can_delete) {
          box.innerHTML = `<p class="small">${KinanLang.t('You can delete your account once your open orders and returns are finished.')}${c.open_orders.length ? ` (${c.open_orders.length} ${KinanLang.t('open orders')})` : ''}</p>`;
          return;
        }
        box.innerHTML = `<p class="small">${KinanLang.t('Account deletion is permanent. Some order or payment records may be kept when required.')}</p>
          ${c.wallet_balance > 0 ? `<label class="small"><input type="checkbox" form="acdelf" name="forfeit_wallet" required> <b>${KinanLang.t('Your wallet balance will be lost')}: ${money(c.wallet_balance)}</b></label>` : ''}
          <form class="stack" id="acdelf">${c.needs_password ? `<label class="stack small" style="gap:4px">${KinanLang.t('Password')}<input type="password" name="password" autocomplete="current-password" required></label>` : ''}
          <label class="stack small" style="gap:4px">${KinanLang.t('Type DELETE to confirm')}<input name="confirm" autocomplete="off" required pattern="DELETE"></label>
          <button class="btn danger sm" type="submit">${KinanLang.t('Delete my account')}</button></form>`;
        const df = box.querySelector('#acdelf');
        df.onsubmit = async (e) => {
          e.preventDefault(); const b = df.querySelector('button'); b.disabled = true;
          try { await api('/api/buyer/account/delete', 'POST', { confirm: df.confirm.value, forfeit_wallet: Boolean(df.elements.forfeit_wallet?.checked), ...(df.password ? { password: df.password.value } : {}) }); me = null; toast(KinanLang.t('Your account was deleted')); location.hash = '#/'; } catch (err) { b.disabled = false; toast(err.message); }
        };
      } catch (err) { if (box.isConnected) box.innerHTML = `<div class="error" role="alert">${esc(err.message)}</div>`; }
    },
    history: async () => {
      const box = view.querySelector('#achist');
      const ids = Seen.get().slice(0, 24);
      const d = ids.length ? await api(`/api/catalog/many?ids=${encodeURIComponent(ids.join(','))}`).catch(() => ({ items: [] })) : { items: [] };
      if (!box.isConnected) return;
      if (!d.items.length) { box.innerHTML = `<p class="muted small">${KinanLang.t('Products you open appear here. Only this device keeps this list.')}</p>`; return; }
      box.innerHTML = `<div class="xstrip">${d.items.map(productCard).join('')}</div>
        <div class="row" style="justify-content:space-between;align-items:center"><span class="muted small">${KinanLang.t('Only this device keeps this list.')}</span><button class="btn sm ghost" type="button" id="achistclear">${KinanLang.t('Clear history')}</button></div>`;
      box.querySelector('#achistclear').onclick = () => { try { localStorage.removeItem('kinan_seen'); } catch { /* private mode */ } box.innerHTML = `<p class="muted small">${KinanLang.t('History cleared')}</p>`; };
    },
    'kinan-id': paintKinanId,
    delivery: async () => {
      const box = view.querySelector('#addrbook');
      await Book.sync();
      if (box.isConnected) paintBook();
    },
    payments: () => {
      paintCards();
      const wallet = view.querySelector('#acwallet');
      const points = view.querySelector('#acpts');
      api('/api/buyer/wallet').then((d) => { if (wallet.isConnected) wallet.textContent = money(d.balance, d.currency); }).catch(() => {});
      api('/api/buyer/points').then((d) => { if (points.isConnected) points.textContent = `★ ${d.balance.toLocaleString()}${d.pending ? ` (+${d.pending.toLocaleString()})` : ''}`; }).catch(() => {});
    },
    preferences: () => K.pushPanel(view.querySelector('#pushbox'), 'shop'),
    invite: async () => {
      const invite = view.querySelector('#invite');
      try {
        const r = await api('/api/buyer/referral');
        if (!invite.isConnected) return;
        invite.innerHTML = `<h3>Invite friends, earn ${money(r.reward, r.currency)}</h3>
          <p class="muted small">Share your link. When a friend’s first order is delivered, we add ${money(r.reward, r.currency)} to your wallet. New customers get 10% off their first order with the code WELCOME10.</p>
          <div class="row" style="gap:6px;flex-wrap:nowrap"><input readonly dir="ltr" value="${esc(r.link)}" style="flex:1;min-width:0" id="reflink"><button class="btn sm" id="refshare" type="button">Share</button></div>
          <div class="muted small">${r.invited} friend(s) joined · ${money(r.earned, r.currency)} earned</div>`;
        invite.querySelector('#refshare').onclick = () => shareLink(r.link, 'Shop with Kinan — get 10% off your first order');
      } catch (e) {
        if (invite.isConnected) invite.innerHTML = `<div class="error" role="alert">${esc(e.message)}</div>`;
      }
    }
  };
  const activate = (panel) => {
    if (!panel.open || !panel.isConnected) return;
    // Keep a single section open on browsers that predate named details groups.
    for (const other of panels) if (other !== panel) other.open = false;
    const load = loaders[panel.dataset.section];
    if (load) {
      delete loaders[panel.dataset.section];
      Promise.resolve().then(load).catch(() => {});
    }
  };
  for (const panel of panels) {
    panel.addEventListener('toggle', () => activate(panel));
    activate(panel);
  }
  view.querySelectorAll('#curbox [data-cur]').forEach((b) => b.onclick = () => {
    const currency = b.dataset.cur || null;
    Locale.set({ cur: currency });
    if (me?.role === 'buyer') api('/api/buyer/profile', 'PATCH', { display_currency: currency }).catch(() => {});
    Book.sync?.();
    toast(`${KinanLang.t('Currency')}: ${Locale.get().currency}`);
    account('preferences');
    view.querySelector(`#curbox [data-cur="${b.dataset.cur}"]`)?.focus({ preventScroll: true });
  });
  view.querySelector('#acassist')?.addEventListener('click', (e) => { e.preventDefault(); toggleAssist(true); });
  view.querySelector('#out').onclick = async () => { if (K.inApp) await K.disablePush().catch(() => {}); await api('/api/auth/logout', 'POST').catch(() => {}); me = null; K.forgetAiConsent(); toast('Signed out'); location.hash = '#/'; };
  wireInstall();
}

async function savedPage() {
  if (!requireBuyer('/saved')) return;
  const t = (x) => KinanLang.t(x);
  let list = await api('/api/buyer/wishlist'); let only = false; // only = show the cheaper ones
  const cheaper = (x) => x.in_stock && x.price < x.price_when_saved;
  const note = (x) => (!x.in_stock ? `<span class="sv-note out">${t('Out of stock')} · ${t('We email you when it is back')}</span>`
    : cheaper(x) ? `<span class="sv-note drop">${t('Cheaper by')} <bdi>${money(x.price_when_saved - x.price, x.currency)}</bdi> ${t('since you saved it')}</span>` : `<span class="sv-note">${t('In stock')}</span>`);
  const card = (x) => `<li class="sv-card${x.in_stock ? '' : ' is-out'}" data-no-tr>
      <button type="button" class="sv-heart" data-no-icon data-unsave="${esc(x.listing_id)}" aria-label="${esc(`${t('Remove from saved items')}: ${T(x)}`)}">${HEART}</button>
      <a href="#/p/${esc(x.listing_id)}">${x.image ? K.img(x.image, 320, 'alt=""') : '<span class="thumb"></span>'}<span class="sv-title" dir="auto">${esc(T(x))}</span><b class="sv-price"><bdi>${money(x.price, x.currency)}</bdi></b>${note(x)}</a></li>`;
  const draw = () => {
    const drops = list.filter(cheaper).length; if (!drops) only = false;
    const chip = (on, label, n) => `<button type="button" class="kn-chip" data-no-icon data-only="${on ? 1 : ''}" aria-pressed="${only === on}">${t(label)} <span class="kn-chip__n">${n}</span></button>`;
    $('#view').innerHTML = `${KinanUI.renderPageHead({ title: 'Saved items', desc: 'We email you when one of these gets cheaper or comes back in stock.', backHref: '#/account', backLabel: 'Account' })}
    ${!list.length ? KinanUI.renderEmpty({ art: 'heart', title: 'Nothing saved yet', desc: 'Tap Save on any product to keep it here.', actionsHtml: '<a class="btn" href="#/">Browse products</a>' })
    : `${drops ? `<div class="kn-chips sv-chips" data-no-tr>${chip(false, 'All', list.length)}${chip(true, 'Price dropped', drops)}</div>` : ''}<ul class="sv-grid">${list.filter((x) => !only || cheaper(x)).map(card).join('')}</ul>`}`;
    $$('[data-only]').forEach((b) => b.onclick = () => { only = Boolean(b.dataset.only); draw(); $(`[data-only="${b.dataset.only}"]`)?.focus(); });
    $$('[data-unsave]').forEach((b) => b.onclick = () => remove(b.dataset.unsave, b));
  };
  const remove = async (id, b) => {
    const url = `/api/buyer/wishlist/${encodeURIComponent(id)}`; b.disabled = true;
    try { await api(url, 'DELETE'); } catch (e) { b.disabled = false; toast(e.message); return; }
    const at = [...document.querySelectorAll('[data-unsave]')].indexOf(b);
    list = list.filter((x) => x.listing_id !== id); draw();
    const left = $$('[data-unsave]'); (left[Math.min(at, left.length - 1)] || $('#view a.btn'))?.focus({ preventScroll: true });
    KinanUI.toast(t('Removed from saved items'), { actionLabel: t('Undo'), ms: 6000, onAction: async () => {
      try { await api(url, 'POST'); } catch (e) { toast(e.message); return; }
      if (location.hash === '#/saved') savedPage();
    } });
  };
  draw();
}

// ---------- Kinan points ----------
// ---------- gift cards ----------
async function giftcardsPage(code = '') {
  const v = $('#view');
  const loc = Locale.get(); const cur = (loc.currency || cfg.currency || 'EUR').toUpperCase();
  const amounts = [10, 25, 50, 100];
  v.innerHTML = `<a class="back" href="#/">${ICONS.back} ${KinanLang.t('Back to shop')}</a>
    ${KinanUI.renderBand({ title: KinanLang.t('Kinan gift cards'), desc: KinanLang.t('Sent by email in minutes. Spend it on anything at Kinan — it never expires.'), art: 'party' })}
    <div class="two"><form class="panel stack" id="gcf">
      <b>${KinanLang.t('Amount')}</b><div class="row" style="gap:8px;flex-wrap:wrap" id="gcamts">${amounts.map((a, i) => `<button type="button" class="btn ${i === 1 ? '' : 'ghost'}" data-amt="${a}">${money(a, cur)}</button>`).join('')}<input name="custom" inputmode="decimal" placeholder="${KinanLang.t('Other amount')}" style="width:130px"></div>
      <label class="field">${KinanLang.t('Their email')}<input name="to_email" type="email" required autocomplete="off"></label>
      <label class="field">${KinanLang.t('Their name')}<input name="to_name" maxlength="60"></label>
      <label class="field">${KinanLang.t('From')}<input name="from_name" maxlength="60" value="${esc(me?.name || '')}"></label>
      <label class="field">${KinanLang.t('Message (optional)')}<textarea name="message" maxlength="300" rows="3" placeholder="${KinanLang.t('Happy Christmas!')}"></textarea></label>
      <div id="gcpay" hidden><div id="gc-element"></div></div>
      <button class="btn" id="gcgo">${KinanLang.t('Continue to payment')}</button><div class="error" id="gce"></div>
    </form>
    <aside class="stack">
      <div class="gcard"><span>Kinan</span><b id="gcval">${money(25, cur)}</b><small>${KinanLang.t('Gift card')}</small></div>
      <form class="panel stack" id="gcr"><b>${KinanLang.t('Have a gift card?')}</b><input name="code" placeholder="KINAN-XXXX-XXXX" value="${esc(code)}" autocomplete="off" style="text-transform:uppercase"><button class="btn ghost">${KinanLang.t('Add to my wallet')}</button><div class="small" id="gcrm"></div></form>
      <div id="gcmine"></div>
    </aside></div>`;
  if (K.inApp && cfg.app_giftcards_purchase === false) $('#gcf').style.display = 'none';
  let amount = 25;
  const setAmt = (a) => { amount = a; $('#gcval').textContent = money(a || 0, cur); $$('[data-amt]').forEach((b) => b.classList.toggle('ghost', Number(b.dataset.amt) !== a)); };
  $$('[data-amt]').forEach((b) => b.onclick = () => { $('#gcf').custom.value = ''; setAmt(Number(b.dataset.amt)); });
  $('#gcf').custom.oninput = (e) => setAmt(Number(String(e.target.value).replace(',', '.')) || 0);
  $('#gcr').onsubmit = async (e) => {
    e.preventDefault(); if (!requireBuyer(`/giftcards/${encodeURIComponent(e.target.code.value.trim())}`)) return;
    try { const r = await api('/api/buyer/giftcards/redeem', 'POST', { code: e.target.code.value }); $('#gcrm').innerHTML = `<span class="xmas-ok">✓ ${KinanLang.t('Added to your wallet')}: ${money(r.face, r.face_currency)}</span>`; e.target.code.value = ''; } catch (err) { $('#gcrm').textContent = err.message; }
  };
  if (me && me.role === 'buyer') api('/api/buyer/giftcards').then((l) => { if (l.length && $('#gcmine')) $('#gcmine').innerHTML = `<div class="panel stack small"><b>${KinanLang.t('Gift cards you sent')}</b>${l.map((g) => `<div class="row between"><span>${money(g.amount, g.currency)} → ${esc(g.to_name || g.to_email)}</span><span class="pill ${g.redeemed ? 'ok' : ''}">${g.redeemed ? KinanLang.t('Used') : KinanLang.t('Sent')}</span></div>`).join('')}</div>`; }).catch(() => {});
  let gc = null; let stripe = null; let elements = null;
  $('#gcf').onsubmit = async (e) => {
    e.preventDefault(); $('#gce').textContent = '';
    if (!requireBuyer('/giftcards')) return;
    const f = e.target; $('#gcgo').disabled = true;
    try {
      if (!gc) {
        gc = await api('/api/buyer/giftcards', 'POST', { amount, currency: cur, to_email: f.to_email.value, to_name: f.to_name.value, from_name: f.from_name.value, message: f.message.value });
        if (gc.demo) { await api(`/api/buyer/giftcards/${gc.id}/confirm`, 'POST'); return done(f.to_email.value); }
        const Stripe = await loadStripe(); stripe = Stripe(cfg.stripe_publishable_key, { locale: stripeLocale() });
        elements = stripe.elements({ clientSecret: gc.client_secret, appearance: { theme: KinanTheme.isDark() ? 'night' : 'stripe', variables: { colorPrimary: '#016744', borderRadius: '10px' } } });
        elements.create('payment').mount('#gc-element'); $('#gcpay').hidden = false;
        $$('#gcf input, #gcf textarea, [data-amt]').forEach((x) => { x.disabled = true; });
        $('#gcgo').textContent = `${KinanLang.t('Pay')} ${money(gc.amount, gc.currency)}`; $('#gcgo').disabled = false; return;
      }
      const { error } = await stripe.confirmPayment({ elements, redirect: 'if_required', confirmParams: { return_url: `${location.origin}/shop#/giftcards` } });
      if (error) throw error;
      const r = await api(`/api/buyer/giftcards/${gc.id}/confirm`, 'POST');
      done(r.to_email);
    } catch (err) { $('#gce').textContent = err.message; $('#gcgo').disabled = false; }
  };
  const done = (to) => { v.innerHTML = KinanUI.renderEmpty({ art: 'party', title: KinanLang.t('Gift card sent'), desc: `${KinanLang.t('We emailed it to')} ${to}`, actionsHtml: `<a class="btn" href="#/">${KinanLang.t('Back to shop')}</a>` }); };
}

async function pointsPage() {
  if (!requireBuyer('/points')) return;
  const d = await api('/api/buyer/points');
  const can = d.balance >= d.min;
  $('#view').innerHTML = `<div class="acct-page"><a class="back" href="#/account">${ICONS.back} Account</a>
    ${KinanUI.renderBand({ title: 'Kinan points', art: 'points', metaHtml: `<span class="kn-band__num"><span class="kn-sr">Your points</span> <b class="num" data-no-tr>${d.balance.toLocaleString()}</b></span><span class="kn-tag"><span>Worth</span> <b class="num" data-no-tr>${money(d.value, d.currency)}</b></span>` })}
    <div class="stack">
      <div class="panel stack">
        ${d.pending ? `<div class="panel row pts-wait"><span><b>${d.pending.toLocaleString()} ${KinanLang.t('points on the way')}</b><div class="muted small">${KinanLang.t('Added to your balance when your order is delivered.')}</div></span></div>` : ''}
        <p class="muted small">You earn ${d.per_unit} points for every ${money(1, d.currency)} you spend on products, added when your order is delivered. ${d.example.points.toLocaleString()} points = ${money(d.example.worth, d.currency)} off. Turn ${d.min.toLocaleString()} points or more into a discount code for your next order.</p>
        <form class="row" id="redeemf" style="gap:8px;align-items:end"><label class="field" style="flex:1">Points to use<input name="points" type="number" min="${d.min}" max="${d.balance}" step="100" value="${Math.max(d.min, Math.floor(d.balance / 100) * 100)}" ${can ? '' : 'disabled'}></label><button class="btn" ${can ? '' : 'disabled'}>Get discount code</button></form>
        ${can ? '' : `<p class="muted small">You need ${d.min.toLocaleString()} points to get a code — ${(d.min - d.balance).toLocaleString()} to go.</p>`}
      </div>
      ${d.codes.length ? `<div class="panel stack"><h3>Your discount codes</h3>${d.codes.map((c) => `<div class="orderrow"><div><b data-no-tr>${esc(c.code)}</b><div class="muted small">Use at checkout · until ${date(c.expires_at)}</div></div><button class="btn ghost" data-copy="${esc(c.code)}">${money(c.value, d.currency)} · Copy</button></div>`).join('')}</div>` : ''}
      <div class="panel"><h3 style="margin-bottom:6px">History</h3>${d.log.length ? d.log.map((e) => `<div class="orderrow"><div><b>${esc(e.reason)}</b><div class="muted">${date(e.at)}</div></div><b class="amt ${e.pts > 0 ? 'pos' : 'neg'}"><bdi dir="ltr">${e.pts > 0 ? '+' : ''}${e.pts.toLocaleString()}</bdi></b></div>`).join('') : '<p class="muted">Your points appear here when your first order is delivered.</p>'}</div>
    </div></div>`;
  const f = $('#redeemf');
  f.onsubmit = async (e) => { e.preventDefault(); try { const r = await api('/api/buyer/points/redeem', 'POST', { points: Number(f.points.value) }); toast(`Your code ${r.code} — ${money(r.value, d.currency)} off`); await copyText(r.code); pointsPage(); } catch (err) { toast(err.message); } };
  $$('[data-copy]').forEach((b) => b.onclick = async () => { if (await copyText(b.dataset.copy)) toast('Code copied — use it at checkout'); else { toast(b.dataset.copy); } });
}

async function walletPage() {
  if (!requireBuyer('/wallet')) return;
  const w = await api('/api/buyer/wallet');
  $('#view').innerHTML = `<div class="acct-page"><a class="back" href="#/account">${ICONS.back} Account</a>
    ${KinanUI.renderBand({ title: 'Wallet', art: 'wallet', metaHtml: `<span class="kn-band__num"><span>Available balance</span> <b class="num" data-no-tr>${money(w.balance, w.currency)}</b></span>` })}
    <div class="stack">
      <p class="muted" style="margin:0">Refunds from cancelled orders and shipping differences after your parcel is weighed are added here. You can use the balance to pay for your next order.</p>
      <div class="panel"><h3 style="margin-bottom:6px">History</h3>${w.entries.length ? w.entries.map((e) => `<div class="orderrow"><div><b>${esc(e.reason)}</b><div class="muted">${date(e.created_at)}</div></div><b class="amt ${e.amount > 0 ? 'pos' : 'neg'}"><bdi dir="ltr">${e.amount > 0 ? '+' : ''}${money(e.amount, e.currency)}</bdi></b></div>`).join('') : '<p class="muted">No transactions yet.</p>'}</div>
    </div></div>`;
}

export { account, codePage, walletPage, pointsPage, giftcardsPage, savedPage };
