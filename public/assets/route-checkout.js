/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan Shop route module "checkout" — loaded on demand by core.js (lazyRoute). Shared helpers and state live in core.js
   as global script bindings; this file holds the route pages and the helpers only they use. Moved verbatim from shop.html. */
// Step indicator shared by checkout and payment (presentation only).
function checkoutSteps(at) {
  const labels = ['Cart', 'Delivery', 'Payment', 'Done'].map((x) => KinanLang.t(x));
  return `<nav class="co-steps" aria-label="${esc(KinanLang.t('Checkout steps'))}">${KinanUI.renderJourney({ ariaLabel: KinanLang.t('Checkout steps'), steps: labels.map((label, i) => ({ label, state: i < at ? 'done' : i === at ? 'current' : 'todo' })) })}</nav>`;
}

async function checkout() {
  if (!requireBuyer('/checkout')) return;
  const items = Cart.get(); if (!items.length) { location.hash = '#/cart'; return; }
  // lines that cannot be delivered to the chosen country are resolved in the cart first
  if (DeliveryCountry.get()) { const c = await api('/api/cart/check', 'POST', { country: DeliveryCountry.get(), items: items.map(({ listing_id, mp_sku_id, qty }) => ({ listing_id, mp_sku_id, qty })) }).catch(() => null); if (c && !c.ok) { location.hash = '#/cart'; return; } }
  if (cfg.payments_paused) { $('#view').innerHTML = KinanUI.renderEmpty({ art: 'waiting', title: KinanLang.t('Checkout is paused for a short while'), desc: KinanLang.t('Your cart is saved. Please come back soon to complete your order.'), actionsHtml: `<a class="btn" href="#/">${KinanLang.t('Keep shopping')}</a>` }); return; }
  const checkoutView = $('#view');
  const products = await Promise.all([...new Set(items.map((item) => item.listing_id))]
    .map((id) => api(`/api/catalog/${encodeURIComponent(id)}?prefetch=1`).catch(() => null)));
  if (!checkoutView.isConnected || location.hash !== '#/checkout') return;
  const inspectionAvailable = products.some((product) => product?.photo_inspection_available);
  const a = { name: me.name || '', ...savedAddress() };
  a.country_code ||= DeliveryCountry.get() || '';
  const cur = items[0].currency || cfg.currency;
  const sub = items.reduce((s, x) => s + x.price * x.qty, 0);
  $('#view').innerHTML = `${KinanUI.renderPageHead({ title: 'Delivery address', backHref: '#/cart', backLabel: 'Cart' })}
    ${checkoutSteps(1)}
    <div class="two"><form class="panel stack" id="af">
      ${Book.list().length > 1 ? `<label class="field">Saved addresses<select id="abook">${Book.list().map((x) => `<option value="${esc(x.id)}" ${x.id === Book.selectedId() ? 'selected' : ''}>${esc(x.label || x.name)} — ${esc(addrLine(x))}</option>`).join('')}<option value="">+ New address</option></select></label>` : ''}
      <fieldset class="co-sec"><legend>Who receives it</legend><div class="kn-form">
        <label class="field kn-half">Full name<input name="name" required autocomplete="name" value="${esc(a.name)}"></label>
        <label class="field kn-half">Phone<input name="phone" type="tel" required autocomplete="tel" value="${esc(a.phone)}"></label></div></fieldset>
      <fieldset class="co-sec"><legend>Where to deliver</legend><div class="kn-form">
        <div class="stack small" data-no-tr>
          <div class="row"><button type="button" class="btn sm ghost" id="checkout-locate">${esc(cs('loc'))}</button>
          <button type="button" class="btn sm" id="checkout-location-apply" hidden>${esc(cs('confirm'))}</button></div>
          <p class="muted" role="status" id="checkout-location-status"></p>
        </div>
        <label class="field kn-half">Country<select name="country_code" required autocomplete="country">${(cfg.countries || []).length ? `<option value="">Choose…</option>${KinanLang.sortCountries(cfg.countries).map(([c, n]) => `<option value="${c}" ${a.country_code === c || (!a.country_code && String(a.country || '').toLowerCase() === n.toLowerCase()) ? 'selected' : ''}>${esc(n)}</option>`).join('')}` : ''}</select></label>
        <label class="field kn-half">State / province (optional)<input name="state" autocomplete="address-level1" value="${esc(a.state)}"></label>
        <label class="field kn-pair">City<input name="city" required autocomplete="address-level2" value="${esc(a.city)}"></label>
        <label class="field kn-pair">Postal code<input name="postal_code" autocomplete="postal-code" value="${esc(a.postal_code)}"></label>
        <label class="field">Address<input name="line1" required autocomplete="address-line1" placeholder="Street and number" value="${esc(a.line1)}"></label>
        <label class="field">Apartment, building (optional)<input name="line2" autocomplete="address-line2" value="${esc(a.line2)}"></label>
        <label class="field" data-sa hidden>Short address (Saudi Arabia)<input name="short_address" maxlength="12" autocomplete="off" autocapitalize="characters" placeholder="RRRD2929" dir="ltr" value="${esc(a.short_address || '')}"></label></div></fieldset>
      ${items.some((x) => !x.direct) ? `<fieldset class="opts"><legend>Packing</legend>
        <label class="opt"><input type="radio" name="packaging" value="standard" checked><span><b>Standard</b><small>We pack your items safely.</small></span><span>Free</span></label>
        <label class="opt"><input type="radio" name="packaging" value="no_boxes"><span><b>Remove product boxes</b><small>Lighter parcel — cheaper shipping, often refunded to your wallet.</small></span><span>Free</span></label>
        <label class="opt"><input type="radio" name="packaging" value="protect"><span><b>Extra protection</b><small>Bubble wrap and a stronger box for fragile items.</small></span><span>${money((cfg.packaging || {}).protect || 2, cur)}</span></label>
      </fieldset>
      <label class="opt"><input type="checkbox" name="hold"><span><b>Store in the warehouse</b><small>Keep this order up to ${cfg.storage_days || 30} days and ship it in one box with your next orders. Tap “Ship now” any time.</small></span><span>Free</span></label>` : ''}
      ${inspectionAvailable ? '<label class="opt"><input type="checkbox" name="photo_inspection"><span><b>Request warehouse photo inspection</b><small>Applies to eligible items only. We’ll hold the warehouse shipment until you approve the photos.</small></span></label>' : ''}
      <div class="error" id="ce" role="alert"></div>
      <div class="co-total" aria-live="polite"><span>Total</span><span id="gotot">${money(sub, cur)}</span></div>
      <button class="btn" id="go">Continue to payment</button>
      <p class="muted">Your address is only used to deliver your order. By placing your order you agree to the <a href="/terms" target="_blank">Terms of Service</a>; import taxes may apply in your country.</p>
    </form>
    <aside class="panel sum" aria-label="Order summary"><div class="summeta small" id="kmeta" aria-live="polite">${esc(KinanLang.t('Choose a country to see delivery, taxes and the final total.'))}</div><section id="kdelivery" class="small" aria-live="polite" data-no-tr></section>${items.map((x) => `<div class="small"><span>${x.qty} × ${esc(x.title.slice(0, 40))}${x.title.length > 40 ? '…' : ''}</span><span>${money(x.price * x.qty, cur)}</span></div>`).join('')}
      <div class="subt"><span>Subtotal</span><span id="ksubtotal">${money(sub, cur)}</span></div>
      <div><span>Shipping</span><span id="kship">Choose a country</span></div>
      <div id="kimp" hidden><span>Import duty & handling</span><span id="kimpv"></span></div><div class="muted small" id="kshipnote"></div>
      <div id="kpack" hidden><span>Extra protection</span><span id="kpackv"></span></div>
      <div id="kdisc" hidden><span>Discount <code id="kcode"></code></span><span id="kdiscv" class="amt pos"></span></div>
      <div id="kbundle" hidden><span>${KinanLang.t('Bought together')}</span><span class="dealtxt"></span></div>
      <div id="kcons" hidden><span>${KinanLang.t('Combined shipping saving')}</span><span class="dealtxt"></span></div>
      <form class="row" id="cpf" style="gap:6px;flex-wrap:nowrap"><input name="code" placeholder="Discount code" autocomplete="off" style="flex:1;min-width:0;text-transform:uppercase"><button class="btn sm ghost">Apply</button></form><div class="small" id="cpm"></div>
      <div class="total"><span>Total</span><span id="ktot">${money(sub, cur)}</span></div><p class="muted small" id="ktax"></p></aside></div>`;
  let lastFee = 0;
  const extras = () => { const f = $('#af'); return f.packaging && f.packaging.value === 'protect' ? Number((cfg.packaging || {}).protect || 2) : 0; };
  let quotedSub = sub;
  let approvedPrice = false;
  let quoteRequest = 0;
  let coupon = null;
  let bundleOff = 0; let consOff = 0;
  let shownTotal = null; let quoted = false;
  let seenTotal = null; // the last checked total on screen; survives while a changed address is priced again
  const paintTotal = () => { const t = Math.max(0, quotedSub + lastFee + extras() - (coupon ? coupon.discount : 0) - bundleOff - consOff); { const kc = $('#kcons'); if (kc) { kc.hidden = !consOff; kc.querySelector('span:last-child').textContent = '−' + money(consOff, cur); } } shownTotal = quoted ? Math.round(t * 100) / 100 : null; { const kb = $('#kbundle'); if (kb) { kb.hidden = !bundleOff; kb.querySelector('span:last-child').textContent = '−' + money(bundleOff, cur); } } $('#kdisc').hidden = !coupon; if (coupon) { $('#kcode').textContent = coupon.code; $('#kdiscv').textContent = '−' + money(coupon.discount, cur); } $('#ktot').innerHTML = `${money(t, cur)}${localPrice(t) ? `<div class="lp" style="font-weight:400">${localPrice(t)}</div>` : ''}`; $('#kpack').hidden = !extras(); $('#kpackv').textContent = money(extras(), cur); const gt = $('#gotot'); if (gt) gt.innerHTML = $('#ktot').innerHTML; if (shownTotal !== null) seenTotal = shownTotal; };
  // The discount depends on the cart and the country: supplier-shipped items are never discounted under their cost
  const applyCode = async (code) => {
    try {
      coupon = await api('/api/buyer/coupon', 'POST', { code, subtotal: sub, items: items.map(({ listing_id, mp_sku_id, qty }) => ({ listing_id, mp_sku_id, qty })), country_code: $('#af').country_code.value, currency: Locale.get().currency });
      if ($('#cpm')) $('#cpm').innerHTML = `<span class="ok">${esc(coupon.label)} applied</span>${coupon.limited ? `<div class="muted">${esc(KinanLang.t('The discount is smaller on some items: they are already at their lowest price.'))}</div>` : ''}`;
    } catch (err) { coupon = null; if ($('#cpm')) $('#cpm').innerHTML = `<span class="error">${esc(KinanLang.t(err.message))}</span>`; }
  };
  const requote = async () => {
    const deliverySummary = $('#kdelivery');
    deliverySummary.replaceChildren();
    const code = $('#af').country_code.value; if (!code) return;
    const request = ++quoteRequest;
    quoted = false; shownTotal = null;
    try { const q = await api('/api/shipping/quote', 'POST', { items: items.map(({ listing_id, mp_sku_id, qty }) => ({ listing_id, mp_sku_id, qty })), country_code: code,
        postal_code: $('#af').postal_code.value, state: $('#af').state.value });
      if (request !== quoteRequest || !deliverySummary.isConnected) return;
      deliverySummary.innerHTML = deliveryGroups(q, items);
      approvedPrice = q.pricing_subtotal !== undefined;
      if (approvedPrice) coupon = null;
      $('#cpf').hidden = approvedPrice;
      quotedSub = q.pricing_subtotal ?? sub;
      $('#ksubtotal').textContent = money(quotedSub, cur);
      if (coupon) { await applyCode(coupon.code); if (request !== quoteRequest || !deliverySummary.isConnected) return; } // another country, another discount
      lastFee = q.fee || 0; bundleOff = Number(q.bundle_discount) || 0; consOff = Number(q.consolidation_saving) || 0; quoted = true;
      const imp = Number(q.import_fee) || 0; const ship = Math.max(0, (q.fee || 0) - imp);
      $('#kship').textContent = ship ? money(ship, cur) : KinanLang.t('Included');
      $('#kimp').hidden = !imp; if (imp) $('#kimpv').textContent = money(imp, cur);
      $('#kmeta').innerHTML = `<div><span>${esc(KinanLang.t('Deliver to'))}</span><b>${esc(KinanLang.t(countryName(code)))}</b></div><div><span>${esc(KinanLang.t('Currency'))}</span><b dir="ltr">${esc(String(cur).toUpperCase())}</b></div>`;
      // The promise needs every item covered (import_cover 'all'); a mixed cart names the items customs may charge for
      if (['part', 'unknown'].includes(q.import_cover)) $('#ktax').innerHTML = importNote(q, items);
      else {
        const all = q.import_cover === 'all';
        $('#ktax').textContent = all && approvedPrice && !q.fee ? 'Approved import charges are included in the item price.' : all && q.taxes_included ? KinanLang.t('Import duty and taxes are included in the prices above — nothing more to pay on delivery.') : all && imp ? KinanLang.t('EU import duty and handling are included in the total above.') : all ? KinanLang.t('Import duty and taxes are in your total.') : KinanLang.t('Import taxes or fees may apply in your country and are not included above.');
        if (all && !(approvedPrice && !q.fee)) $('#ktax').insertAdjacentHTML('afterbegin', `${importNote(q, items)} `);
      }
      $('#kshipnote').textContent = q.weight_kg && q.carrier !== 'SFC' ? KinanLang.t('If your parcel weighs less, we refund the difference to your wallet.') : '';
      paintTotal();
    } catch (err) {
      if (request !== quoteRequest || !deliverySummary.isConnected || !['LIVE_PRICE_UNAVAILABLE', 'NO_DELIVERY_METHOD'].includes(err.code)) return;
      // No live price: never leave an older shipping price or total on screen
      $('#kship').textContent = '—'; $('#kshipnote').textContent = KinanLang.t(err.message); deliverySummary.replaceChildren();
    }
  };
  if ($('#abook')) $('#abook').onchange = (e) => {
    if (e.target.value) { Book.select(e.target.value); checkout(); return; }
    const f = $('#af'); for (const k of ['name', 'phone', 'line1', 'line2', 'city', 'postal_code', 'state', 'short_address']) if (f[k]) f[k].value = k === 'name' ? (me.name || '') : '';
  };
  // Only parcels from the China warehouse need the Saudi short address: the carrier refuses them without it
  const saudi = () => { const f = $('#af'); const on = f.country_code.value === 'SA'; f.querySelector('[data-sa]').hidden = !on; f.short_address.required = on && items.some((x) => !x.direct); };
  saudi();
  $('#af').country_code.onchange = () => {
    saudi();
    const f = $('#af'); const code = f.country_code.value;
    if (code && currencyFor(code) !== Locale.get().currency) {
      // New currency: keep what was typed and show every amount again in the new currency
      const keep = Object.fromEntries(['name', 'phone', 'line1', 'line2', 'city', 'postal_code', 'state', 'short_address', 'country_code'].map((k) => [k, f[k] ? f[k].value : '']));
      try { localStorage.setItem('kinan_addr', JSON.stringify({ ...savedAddress(), ...keep })); } catch {}
      Locale.set({ country: code }); checkout(); return;
    }
    if (code) Locale.set({ country: code });
    requote();
  };
  const addressForm = $('#af');
  for (const field of [addressForm.postal_code, addressForm.state]) {
    field.oninput = () => { quoteRequest++; quoted = false; shownTotal = null; };
    field.onchange = requote;
  }
  const loc = $('#checkout-locate');
  const applyLoc = $('#checkout-location-apply');
  const locStatus = $('#checkout-location-status');
  loc.onclick = async () => {
    const original = addressForm.country_code.value;
    loc.disabled = true;
    applyLoc.hidden = true;
    locStatus.textContent = cs('locating');
    try {
      const { country } = await locateDeliveryCountry();
      if (!addressForm.isConnected || location.hash !== '#/checkout') return;
      if (!country || !Array.from(addressForm.country_code.options).some((option) => option.value === country)) {
        locStatus.textContent = cs('failed');
        return;
      }
      if (addressForm.country_code.value !== original) {
        locStatus.textContent = '';
        return;
      }
      locStatus.textContent = cs('found', marketName(country));
      applyLoc.hidden = false;
      applyLoc.onclick = () => {
        if (addressForm.country_code.value === original) {
          addressForm.country_code.value = country;
          addressForm.country_code.onchange();
        }
        applyLoc.hidden = true;
      };
    } catch (e) {
      locStatus.textContent = cs(e?.code === 1 ? 'denied' : 'failed');
    } finally { loc.disabled = false; }
  };
  requote();
  $$('#af [name=packaging]').forEach((r) => r.onchange = paintTotal);
  $('#cpf').onsubmit = async (e) => {
    e.preventDefault(); const code = e.target.code.value.trim(); $('#cpm').textContent = '';
    if (approvedPrice) return;
    if (!code) { coupon = null; paintTotal(); return; }
    await applyCode(code);
    if (!$('#cpm')) return;
    paintTotal();
  };
  // The code kept on the account is filled in and applied, unless the customer already typed one
  api('/api/buyer/my-code').then((d) => { const f = $('#cpf'); if (d.code && !d.waiting && f && !f.code.value && !approvedPrice) { f.code.value = d.code; f.requestSubmit(); } }).catch(() => {});
  $('#af').onsubmit = async (e) => {
    e.preventDefault();
    if (!quoted) {
      // The address changed just before the press: price it again and go on only when the customer already saw this total
      const seen = seenTotal; const goBtn = $('#go');
      goBtn.disabled = true; $('#ce').textContent = '';
      await requote();
      if (!goBtn.isConnected) return;
      goBtn.disabled = false;
      if (!quoted) { $('#ce').textContent = KinanLang.t('We could not check the delivery price. Please try again.'); return; }
      if (shownTotal !== seen) {
        $('#ce').innerHTML = `<span data-no-tr>${esc(cs('totalChanged', money(shownTotal, cur)))}</span> <button type="button" class="btn sm" id="ctconfirm" data-no-tr>${esc(cs('confirmTotal'))}</button>`;
        $('#ctconfirm').onclick = () => { $('#ce').textContent = ''; $('#af').requestSubmit(); };
        return;
      }
    }
    const { packaging = 'standard', hold, photo_inspection, ...addr } = Object.fromEntries(new FormData(e.target));
    if (addr.country_code !== 'SA') delete addr.short_address;
    else if (addr.short_address && !isShortAddress(addr.short_address)) { $('#ce').textContent = KinanLang.t('Check the short address: 4 letters and 4 digits, for example RRRD2929'); $('#af').short_address.focus(); return; }
    // Keep it in the address book: update the chosen address, or add it when it is a new one
    const sid = $('#abook') ? $('#abook').value : Book.selectedId();
    Book.upsert({ ...Object.fromEntries(ADDR_KEYS.map((k) => [k, addr[k] ?? (Book.list().find((x) => x.id === sid) || {})[k] ?? ''])), ...(sid ? { id: sid } : {}) });
    $('#go').disabled = true; $('#go').textContent = 'Placing order…';
    const place = async (expected) => {
      const o = await api('/api/buyer/checkout', 'POST', { items: items.map(({ listing_id, mp_sku_id, qty }) => ({ listing_id, mp_sku_id, qty })), shipping_address: addr, packaging, hold: Boolean(hold), photo_inspection: Boolean(photo_inspection), coupon: coupon ? coupon.code : '', currency: Locale.get().currency, ...(expected != null ? { expected_total: expected } : {}) });
      Cart.set([]);
      pushStore.set('sessionStorage', pushOrderKey, o.id);
      K.track('begin_checkout', { currency: o.currency, value: o.total });
      location.hash = `#/pay/${o.id}`;
    };
    const reset = () => { $('#go').disabled = false; $('#go').textContent = 'Continue to payment'; };
    try { await place(shownTotal); }
    catch (err) {
      // The server checked the real address: undeliverable lines are named; a changed total is shown for confirmation
      if (err.code === 'NOT_DELIVERABLE' && err.details) {
        $('#ce').innerHTML = `${esc(err.message)}<ul style="margin:6px 0 0;padding-inline-start:18px">${err.details.lines.map((x) => `<li>${esc(x.title)} — ${esc(cs(`why_${x.reason}`))}</li>`).join('')}</ul><a class="btn sm ghost" href="#/cart" style="margin-top:8px">${esc(KinanLang.t('Back to cart'))}</a>`;
      } else if (err.code === 'TOTAL_CHANGED' && err.details) {
        const t = err.details.total;
        $('#ce').innerHTML = `<span data-no-tr>${esc(cs('totalChanged', money(t, cur)))}</span> <button type="button" class="btn sm" id="ctconfirm" data-no-tr>${esc(cs('confirmTotal'))}</button>`;
        $('#ctconfirm').onclick = async () => { $('#ctconfirm').disabled = true; try { await place(t); } catch (e2) { $('#ce').textContent = e2.message; reset(); } };
      } else $('#ce').textContent = err.message;
      reset();
    }
  };
}

const orderRef = (o) => o.id.slice(-8).toUpperCase();
/** Plain facts under the pay button. The card lines are only true when Stripe takes the payment. */
function paySafe(demo) {
  const rows = [...(demo ? [] : ['Secure card payment with Stripe.', 'Your card number goes straight to Stripe. Kinan never sees it.']),
    'Nothing is bought until the payment goes through.', 'You can follow every step from your order page.'];
  return `<ul class="pay-safe">${rows.map((x) => `<li>${esc(KinanLang.t(x))}</li>`).join('')}</ul>`;
}

async function pay(id) {
  if (!requireBuyer(`/pay/${id}`)) return;
  const o = await api(`/api/buyer/orders/${id}`);
  if (o.status !== 'pending_payment') { location.hash = `#/orders/${id}`; return; }
  const demo = cfg.payments === 'demo';
  const wallet = await api('/api/buyer/wallet').catch(() => ({ balance: 0 }));
  const canWallet = wallet.balance >= o.total;
  $('#view').innerHTML = `${KinanUI.renderPageHead({ title: 'Payment', backHref: `#/orders/${id}`, backLabel: 'Order details' })}
    ${checkoutSteps(2)}
    <div class="two"><div class="panel stack">
      <div class="pay-sum"><span>${KinanLang.t('Amount to pay')}</span><b data-no-tr>${money(o.total, o.currency)}</b><small>${KinanLang.t('Order')} <bdi dir="ltr" data-no-tr>${esc(orderRef(o))}</bdi></small></div>
      ${demo ? `<div class="pill warn" style="justify-self:start">Test mode</div><p>Card payments are not switched on yet. Use the test payment to try the full order flow — no money is charged.</p><button class="btn" id="demo">Pay ${money(o.total, o.currency)} (test)</button>`
        : `<div id="savedcards" class="stack" hidden></div><div id="pay-element"></div><button class="btn" id="paybtn" disabled>Pay ${money(o.total, o.currency)}</button>`}
      ${o.wallet_applied ? `<div class="panel flat row between small"><span>${KinanLang.t('From your wallet')}: <b>−${money(o.wallet_applied, o.currency)}</b> · ${KinanLang.t('rest by card')}</span><button class="btn sm quiet" id="wundo">${KinanLang.t('Undo')}</button></div>`
        : wallet.balance > 0 ? `<div class="panel flat row between small"><span>Wallet balance: <b>${money(wallet.balance, o.currency)}</b></span>${canWallet ? `<button class="btn sm ghost" id="wpay">Pay with wallet</button>` : `<button class="btn sm ghost" id="wpart">${KinanLang.t('Use it, pay the rest by card')}</button>`}</div>` : ''}
      <div class="error" id="pe" role="alert"></div>
      ${paySafe(demo)}
      <a class="muted" href="#/orders/${esc(id)}">Pay later — the order stays in your orders</a>
    </div>
    <aside class="panel sum">${o.lines.map((l) => `<div class="small"><span>${l.qty} × ${esc(l.title.slice(0, 40))}</span><span>${money(l.price * l.qty, o.currency)}</span></div>`).join('')}
      <div><span>Shipping</span><span>${money(o.shipping_fee, o.currency)}</span></div><div class="total"><span>Total</span><span>${money(o.total, o.currency)}</span></div></aside></div>`;
  const wpart = $('#wpart'); if (wpart) wpart.onclick = async () => { wpart.disabled = true; try { await api(`/api/buyer/orders/${id}/apply-wallet`, 'POST'); pay(id); } catch (e) { $('#pe').textContent = e.message; wpart.disabled = false; } };
  const wundo = $('#wundo'); if (wundo) wundo.onclick = async () => { try { await api(`/api/buyer/orders/${id}/remove-wallet`, 'POST'); pay(id); } catch (e) { $('#pe').textContent = e.message; } };
  const wp = $('#wpay');
  if (wp) wp.onclick = async () => { wp.disabled = true; try { await api(`/api/buyer/orders/${id}/pay-wallet`, 'POST'); location.hash = `#/paid/${id}`; } catch (e) { $('#pe').textContent = e.message; wp.disabled = false; } };
  if (demo) {
    $('#demo').onclick = async () => { $('#demo').disabled = true; try { await api(`/api/buyer/orders/${id}/demo-pay`, 'POST'); location.hash = `#/paid/${id}`; } catch (e) { $('#pe').textContent = e.message; $('#demo').disabled = false; } };
    return;
  }
  try {
    if (!cfg.stripe_publishable_key) throw new Error('Card payments are not configured yet. Please try again later.');
    const [saved, Stripe] = await Promise.all([api('/api/buyer/cards').catch(() => []), K.inApp ? null : loadStripe()]);
    const cp = await api(`/api/buyer/orders/${id}/card-payment`, 'POST');
    if (cp.paid) { location.hash = `#/paid/${id}`; return; }
    const stripe = Stripe && Stripe(cfg.stripe_publishable_key, { locale: stripeLocale() });
    const elements = stripe && stripe.elements({ clientSecret: cp.client_secret, appearance: { theme: KinanTheme.isDark() ? 'night' : 'stripe', variables: { colorPrimary: '#016744', borderRadius: '10px' } } });
    if (!K.inApp) elements.create('payment').mount('#pay-element');
    // Saved cards: pick one, or "new card" to use the form
    let pick = saved.length ? saved[0].id : 'new';
    if (saved.length) {
      const box = $('#savedcards'); box.hidden = false;
      const paint = () => {
        box.innerHTML = `<b>Pay with</b>${saved.map((c) => `<button type="button" class="cardrow pickable ${pick === c.id ? 'on' : ''}" data-cpick="${esc(c.id)}" aria-pressed="${pick === c.id}"><span class="dot"></span><span class="acticon">${CARD_ICON}</span><span><b><bdi dir="ltr">${esc(cardName(c))} •••• ${esc(c.last4)}</bdi></b><span class="muted small" style="display:block">Expires <span dir="ltr">${esc(cardExp(c))}</span></span></span></button>`).join('')}
          <button type="button" class="cardrow pickable ${pick === 'new' ? 'on' : ''}" data-cpick="new" aria-pressed="${pick === 'new'}"><span class="dot"></span><span class="acticon">${ICONS.plus}</span><span><b>A new card or another way to pay</b></span></button>`;
        $('#pay-element').hidden = pick !== 'new';
        $$('[data-cpick]').forEach((b) => b.onclick = () => { pick = b.dataset.cpick; paint(); });
      };
      paint();
    }
    $('#paybtn').disabled = false;
    $('#paybtn').onclick = async () => {
      $('#paybtn').disabled = true; $('#pe').textContent = '';
      if (K.inApp && pick === 'new') {
        try {
          if (!await K.payNative(id, cp, o)) { $('#paybtn').disabled = false; return; }
          window.KinanNative.call('haptic', { kind: 'success' }).catch(() => {});
        } catch (e) {
          $('#pe').textContent = KinanLang.t(e.message);
          $('#paybtn').disabled = false;
          return;
        }
      } else {
        try {
          const paymentClient = stripe || (await loadStripe())(cfg.stripe_publishable_key, { locale: stripeLocale() });
          const { error } = pick !== 'new'
            ? await paymentClient.confirmCardPayment(cp.client_secret, { payment_method: pick, return_url: `${location.origin}/shop?order=${encodeURIComponent(id)}` })
            : await stripe.confirmPayment({ elements, redirect: 'if_required', confirmParams: { return_url: `${location.origin}/shop?order=${encodeURIComponent(id)}` } });
          if (error) { $('#pe').textContent = error.message; $('#paybtn').disabled = false; return; }
          await api(`/api/buyer/orders/${id}/confirm-card`, 'POST').catch(() => {});
        } catch (e) {
          $('#pe').textContent = e.message;
          $('#paybtn').disabled = false;
          return;
        }
      }
      K.track('purchase', { id, currency: (o.charge?.currency || o.currency || '').toUpperCase(), value: o.charge?.total ?? o.total }); // what the customer actually paid
      location.hash = `#/paid/${id}`;
    };
  } catch (e) { $('#pe').textContent = e.message; }
}

/** After the payment. "Payment received" is shown only when the server says the order is paid: a bank check or a wallet app
    can send the customer back before Stripe has confirmed, so an unpaid order waits here and is looked up again. */
async function paid(id, failed) {
  if (!requireBuyer(`/paid/${id}`)) return;
  const v = $('#view'); const t = (x) => KinanLang.t(x);
  const here = () => v.isConnected && location.hash.startsWith(`#/paid/${id}`);
  const load = () => api(`/api/buyer/orders/${encodeURIComponent(id)}`);
  let o = await load();
  const order = `<a class="btn" href="#/orders/${esc(id)}">${esc(t('Follow your order'))}</a>`;
  const ref = `<span class="kn-tag">${esc(t('Order'))} <bdi dir="ltr" data-no-tr>${esc(orderRef(o))}</bdi></span><span class="kn-tag" data-no-tr>${money(o.total, o.currency)}</span>`;
  if (o.status === 'pending_payment') {
    if (failed) {
      v.innerHTML = KinanUI.renderEmpty({ art: 'payfail', role: 'alert', title: t('The payment did not go through'), desc: t('Your order is saved. You can try again or use another card.'),
        actionsHtml: `<a class="btn" href="#/pay/${esc(id)}">${esc(t('Try again'))}</a><a class="btn ghost" href="#/orders/${esc(id)}">${esc(t('Order details'))}</a>` });
      return;
    }
    v.innerHTML = KinanUI.renderEmpty({ art: 'waiting', title: t('Waiting for the payment confirmation'), desc: t('This can take a minute. Do not pay again. The order page shows the result.'),
      actionsHtml: `<a class="btn ghost" href="#/orders/${esc(id)}">${esc(t('Order details'))}</a>` });
    void (async () => {
      for (let i = 0; i < 20 && o.status === 'pending_payment'; i++) {
        await new Promise((next) => setTimeout(next, 3000));
        if (!here()) return;
        o = await load().catch(() => o);
      }
      if (here() && o.status !== 'pending_payment') show();
    })();
    return;
  }
  show();
  function show() {
    // Paid, but buying the item needs a person: the customer still gets the receipt, with a text that says so
    const checking = o.status === 'attention' && (o.timeline || []).some((e) => e.event === 'paid');
    const stages = K.stages(checking ? 'paid' : o.status, o.timeline);
    if (!stages) { location.replace(`#/orders/${id}`); return; } // cancelled or refunded: the order page explains it
    K.track('purchase', { id: o.id, currency: String(o.charge?.currency || o.currency || '').toUpperCase(), value: o.charge?.total ?? o.total });
    v.innerHTML = `<div class="paid">${KinanUI.renderBand({ role: 'status', title: t('Payment received'), desc: checking ? t('Thank you. Our team is checking your order and will message you.') : t('Thank you. We’re preparing your order now.'), art: 'parcel', metaHtml: ref })}
      <section class="panel stack"><h2>${esc(t('What happens next'))}</h2>${stages}<p class="muted">${esc(t('You can follow every step from your order page.'))}</p>
        <div class="paid-acts">${order}<a class="btn ghost" href="#/">${esc(t('Keep shopping'))}</a></div></section></div>`;
  }
}

export { checkout, pay, paid };
