/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan Shop route module "cart" — loaded on demand by core.js (lazyRoute). Shared helpers and state live in core.js
   as global script bindings; this file holds the route pages and the helpers only they use. Moved verbatim from shop.html. */
/** "Add €8 more for free delivery" — items from European/UK warehouses (Kinan pays that delivery above the threshold). */
function freeBar(items, byId) {
  const over = Number(cfg.free_shipping_over) || 0;
  const eu = items.filter((x) => byId.get(x.listing_id)?.ships_from);
  if (!over || !eu.length) return '';
  const sub = eu.reduce((a, x) => a + x.price * x.qty, 0);
  const pct = Math.min(100, Math.round(sub / over * 100));
  const cur = eu[0].currency || cfg.currency;
  return `<div class="freebar ${pct >= 100 ? 'done' : ''}"><div class="fbtext">${pct >= 100 ? `${KinanLang.t('Free delivery on items from European warehouses')}` : `${KinanLang.t('Add')} <b>${money(over - sub, cur)}</b> ${KinanLang.t('more for free delivery on items from European warehouses')}`}</div><div class="fbtrack"><span style="width:${pct}%"></span></div></div>`;
}

// Mockup override (design v2): "Your cart is empty — Browse products now" / «السلة فارغة — تصفّح المنتجات الآن».
const emptyCart = () => KinanUI.renderEmpty({ art: 'cart', title: KinanLang.t('Your cart is empty'), desc: KinanLang.t('Browse products now'),
  actionsHtml: `<a class="kn-btn kn-btn--primary" href="#/" data-empty-browse>${esc(KinanLang.t('Browse products'))}</a><a class="kn-btn kn-btn--secondary" href="#/deals">${esc(KinanLang.t('Today’s deals'))}</a><a class="kn-btn kn-btn--secondary" href="#/saved">${esc(KinanLang.t('Saved items'))}</a><a class="kn-btn kn-btn--ghost" href="#/request">${esc(KinanLang.t('Request any product by link'))}</a>` });

async function cart() {
  const v = $('#view'); await Cart.migrate(); let items = Cart.get();
  if (!items.length) { v.innerHTML = emptyCart(); return; }
  v.innerHTML = KinanUI.renderPageHead({ title: 'Shopping cart' }) + '<div class="skeleton" style="height:200px"></div>';
  // Refresh prices and availability
  const country = DeliveryCountry.get();
  const [fresh, check] = await Promise.all([
    Promise.all([...new Set(items.map((x) => x.listing_id))].map((id) => api(`/api/catalog/${id}`).catch(() => null))),
    country ? api('/api/cart/check', 'POST', { country, items: items.map(({ listing_id, mp_sku_id, qty }) => ({ listing_id, mp_sku_id, qty })) }).catch(() => null) : null
  ]);
  const byId = new Map(fresh.filter(Boolean).map((p) => [p.id, p]));
  const why = new Map((check?.lines || []).filter((x) => !x.ok && x.reason !== 'not_available').map((x) => [`${x.listing_id}|${x.mp_sku_id}`, x.reason]));
  const notes = [];
  items = items.map((x) => {
    const p = byId.get(x.listing_id); const s = p?.skus.find((k) => k.mp_sku_id === x.mp_sku_id);
    // not deliverable to the chosen country: the line stays, with the reason, and checkout waits until it is resolved
    const reason = why.get(`${x.listing_id}|${x.mp_sku_id}`);
    if (p && reason) return { ...x, why: reason, max: x.qty };
    if (!p || !s || !s.in_stock) { notes.push(`${x.title} is no longer available and was removed.`); return null; }
    if (s.price !== x.price) notes.push(`The price of ${x.title} changed to ${money(s.price, p.currency)}.`);
    return { ...x, price: s.price, qty: Math.min(x.qty, s.stock), max: s.stock };
  }).filter(Boolean);
  Cart.set(items.map(({ max, why: _w, ...x }) => x));
  const blocked = items.filter((x) => x.why);
  const cur = items[0]?.currency || cfg.currency;
  const sub = items.reduce((a, x) => a + x.price * x.qty, 0);
  v.innerHTML = `<header class="kn-head cart-head"><h1>${KinanLang.t('Shopping cart')} <span class="muted" data-no-tr>(<bdi dir="ltr">${Cart.count()}</bdi>)</span></h1><a class="kn-btn kn-btn--ghost" href="#/">${KinanLang.t('Keep shopping')}</a></header>
    ${notes.length ? `<div class="panel flat warn small" style="margin-bottom:12px">${notes.map(esc).join('<br>')}</div>` : ''}
    <div class="two">
      <div class="panel">${items.length ? items.map((x, i) => `<div class="line">
          ${x.image ? `${K.img(x.image, 350, 'alt=""')}` : `<div class="thumb"></div>`}
          <div class="stack" style="gap:4px"><a href="#/p/${esc(x.listing_id)}" style="text-decoration:none;font-weight:600">${esc(x.title)}</a>${x.props ? `<span class="muted">${esc(x.props)}</span>` : ''}${x.direct ? '<span class="pill" style="justify-self:start">Ships separately</span>' : ''}${x.why ? `<span class="cline-why" data-no-tr>${esc(cs(`why_${x.why}`))}</span>` : ''}
            <div class="row"><div class="qty"><button data-dec="${i}" aria-label="Less">−</button><input value="${x.qty}" data-q="${i}" inputmode="numeric" aria-label="Quantity"><button data-inc="${i}" aria-label="More">+</button></div><span class="cart-acts">${me && me.role === 'buyer' ? `<button type="button" class="kn-link" data-later="${i}">${KinanLang.t('Save for later')}</button>` : ''}<button type="button" class="kn-link" data-rm="${i}">Remove</button></span></div></div>
          <b>${money(x.price * x.qty, x.currency)}</b></div>`).join('') : KinanUI.renderEmpty({ art: 'cart', title: 'Nothing left in your cart' })}</div>
      <aside class="panel sum">
        ${country ? freeBar(items, byId) : ''}
        <div><span>Subtotal</span><span>${money(sub, cur)}</span></div>
        <div><span>Shipping${country ? ` to ${esc(countryName(country))}` : ''}</span><span id="cship">${country ? '…' : 'At checkout'}</span></div>
        <div class="total"><span>Total</span><span id="ctot">${money(sub, cur)}${country ? '' : ` ${KinanLang.t('+ shipping')}`}</span></div>
        <section id="cdelivery" class="small" aria-live="polite" data-no-tr></section>
        ${blocked.length ? `<div class="cartblock" role="alert" data-no-tr>${esc(cs('cartBlocked', marketName(country)))} <button type="button" class="btn sm ghost" id="cartcc">${esc(cs('changeCountry'))}</button></div>` : ''}
        <p class="small muted cart-note">${KinanLang.t('Delivery, import charges or taxes and the delivery date are shown in full before you pay.')}</p>
        <a class="btn block" id="cgo" href="#/checkout" ${items.length && !blocked.length ? '' : 'aria-disabled="true" tabindex="-1" style="pointer-events:none;opacity:.5"'}>Check out</a>
      </aside>
    </div>
    ${items.length ? `<div class="cart-bar" id="cartbar"><span class="cart-bar__tot" id="cbartot" data-no-tr>${money(sub, cur)}</span><a class="kn-btn kn-btn--primary" href="#/checkout" ${blocked.length ? 'aria-disabled="true" tabindex="-1"' : ''}>${KinanLang.t('Continue to checkout')}</a></div>` : ''}`;
  document.body.classList.add('has-cartbar');
  window.addEventListener('hashchange', () => { if (location.hash !== '#/cart') document.body.classList.remove('has-cartbar'); }, { once: true });
  const deliverySummary = $('#cdelivery');
  const destination = savedAddress();
  if (country && items.length && !blocked.length) api('/api/shipping/quote', 'POST', { items: items.map(({ listing_id, mp_sku_id, qty }) => ({ listing_id, mp_sku_id, qty })), country_code: country, ...(destination.country_code === country ? { postal_code: destination.postal_code, state: destination.state } : {}) }).then((q) => {
    if (!deliverySummary.isConnected) return;
    deliverySummary.innerHTML = deliveryGroups(q, items);
    const quotedSub = q.pricing_subtotal ?? sub; $('#cship').textContent = q.fee ? money(q.fee, cur) : 'Included';
    const bd = Number(q.bundle_discount) || 0; const cs = Number(q.consolidation_saving) || 0;
    if (bd) $('#cship').parentElement.insertAdjacentHTML('afterend', `<div><span>${KinanLang.t('Bought together')}</span><span class="dealtxt">−${money(bd, cur)}</span></div>`);
    if (cs) $('#cship').parentElement.insertAdjacentHTML('afterend', `<div><span>${KinanLang.t('Combined shipping saving')}</span><span class="dealtxt">−${money(cs, cur)}</span></div>`);
    const ct = quotedSub + q.fee - bd - cs;
    $('#ctot').innerHTML = `${money(ct, cur)}${localPrice(ct) ? `<div class="lp" style="font-weight:400">${localPrice(ct)}</div>` : ''}`;
    const bt = $('#cbartot'); if (bt) bt.textContent = money(ct, cur);
    // DDP badge only when the quote says duties and taxes are included (design v2: product, cart and checkout)
    if (q.taxes_included) $('#ctot').parentElement.insertAdjacentHTML('afterend', `<div class="cart-ddp"><span class="ddp" data-ddp>${esc(KinanLang.t('DDP · Duties included'))}</span></div>`);
  }).catch((err) => {
    if (!deliverySummary.isConnected || !['LIVE_PRICE_UNAVAILABLE', 'NO_DELIVERY_METHOD', 'ADDRESS_NEEDED'].includes(err.code)) return;
    $('#cship').textContent = '—';
    deliverySummary.innerHTML = `<p class="muted small" role="status">${esc(KinanLang.t(err.message))}</p>`;
  });
  $('#cartcc')?.addEventListener('click', () => countrySelector());
  const upd = (i, q) => { if (q <= 0) { takeOut(i, 'Removed from your cart'); return; } const c = Cart.get(); c[i].qty = Math.min(q, items[i].max || 999); Cart.set(c); cart(); };
  $$('[data-dec]').forEach((b) => b.onclick = () => upd(+b.dataset.dec, items[+b.dataset.dec].qty - 1));
  $$('[data-inc]').forEach((b) => b.onclick = () => upd(+b.dataset.inc, items[+b.dataset.inc].qty + 1));
  $$('[data-q]').forEach((inp) => inp.onchange = () => upd(+inp.dataset.q, Math.floor(Number(inp.value)) || 0));
  // Remove / save for later: the line can be put back from the toast for a few seconds.
  const takeOut = (i, msg, after) => {
    const c = Cart.get(); const [line] = c.splice(i, 1); if (!line) return;
    Cart.set(c); cart();
    KinanUI.toast(KinanLang.t(msg), { actionLabel: KinanLang.t('Undo'), ms: 6000, onAction: async () => {
      const now = Cart.get(); now.splice(Math.min(i, now.length), 0, line); Cart.set(now);
      if (after) await after().catch(() => {});
      if (location.hash === '#/cart') cart();
    } });
  };
  $$('[data-rm]').forEach((b) => b.onclick = () => takeOut(+b.dataset.rm, 'Removed from your cart'));
  $$('[data-later]').forEach((b) => b.onclick = async () => {
    const i = +b.dataset.later; const id = items[i]?.listing_id; if (!id) return;
    try { await api(`/api/buyer/wishlist/${encodeURIComponent(id)}`, 'POST'); } catch (e) { toast(e.message); return; }
    takeOut(i, 'Moved to saved items', () => api(`/api/buyer/wishlist/${encodeURIComponent(id)}`, 'DELETE'));
  });
}

export { cart };
