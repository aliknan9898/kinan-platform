/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan Shop route module "pdp" — loaded on demand by core.js (lazyRoute). Shared helpers and state live in core.js
   as global script bindings; this file holds the route pages and the helpers only they use. Moved verbatim from shop.html. */
const TD = (p) => (KinanLang.lang === 'ar' && p.description_ar) || p.description;

/** A direct link to a product that cannot be delivered to the chosen country: the reason, a country change, no cart. */
function unavailableProduct(p) {
  const cc = p.availability.country;
  $('#view').innerHTML = `<a class="back" href="#/">${ICONS.back} All products</a>
    <div class="pdp"><div class="gallery"><div class="main">${p.images[0] ? K.img(p.images[0], 700, 'alt=""') : noImg}</div></div>
      <div class="stack-lg" style="align-content:start">
        <h1 style="font-size:clamp(22px,3.4vw,30px)" dir="auto">${esc(T(p))}</h1>
        <div class="unavail" role="status" data-no-tr><h3>${esc(cs('unavailTitle', marketName(cc)))}</h3><p style="margin:0">${esc(cs(`why_${p.availability.reason}`) || cs('why_unavailable'))}</p>
          <div class="row"><button class="btn" type="button" id="uchange">${esc(cs('changeCountry'))}</button><a class="btn ghost" href="#/">${KinanLang.t('Keep shopping')}</a></div></div>
        <div class="row"><button class="btn" disabled aria-disabled="true" style="flex:1">Add to cart</button></div>
      </div></div><div id="similar"></div>`;
  $('#uchange').onclick = () => countrySelector();
  api(`/api/catalog/${encodeURIComponent(p.id)}/similar`).then((d) => { const el = $('#similar'); if (el && d.items.length) el.innerHTML = `<div class="sechead"><h2>${KinanLang.t('You may also like')}</h2></div><div class="grid">${d.items.slice(0, 8).map(productCard).join('')}</div>`; }).catch(() => {});
}

async function product(id) {
  const v = $('#view');
  // Instant product page: a product fetched ahead (card seen or touched) opens at once; otherwise the card the
  // customer tapped is shown straight away (photo, name, price) while the rest arrives.
  let p = Pdp.fresh(id) || Pdp.embedded(id);
  if (!p) {
    const c = Pdp.card(id);
    v.innerHTML = c ? Pdp.preview(c) : `<div class="pdp"><div class="skeleton" style="aspect-ratio:1"></div><div class="stack"><div class="skeleton" style="height:32px"></div><div class="skeleton" style="height:120px"></div></div></div>`;
    p = await Pdp.load(id);
    if (!v.isConnected || location.hash !== `#/p/${id}`) return;
  } else Pdp.revalidate(id, p);
  if (p.availability && p.availability.available === false) { unavailableProduct(p); return; }
  let sku = p.skus.find((s) => s.in_stock) || p.skus[0]; let qty = 1; let imgIdx = 0;
  const desc = plain(TD(p));
  v.innerHTML = `<a class="back" href="${esc(displayedPage?.back || '#/')}">${ICONS.back} ${KinanLang.t('Back to shop')}</a>
    <div class="pdp">
      <div class="gallery">
        <div class="main" id="mainimg"></div>${p.images.length > 1 ? `<span class="pcount" id="pcount" aria-live="polite" data-no-tr><bdi dir="ltr">1/${p.images.length}</bdi></span>` : ''}
        ${p.images.length > 1 ? `<div class="thumbs">${p.images.map((u, i) => `<button data-i="${i}" aria-label="Photo ${i + 1}">${K.img(u, 120, 'alt=""  loading="lazy"')}</button>`).join('')}</div>` : ''}
      </div>
      <div class="stack-lg" style="align-content:start">
        <div class="stack">
          ${p.shop ? `<a href="#/s/${esc(p.shop.id)}" class="muted row" style="text-decoration:none;gap:8px">${shopLogo(p.shop, 'sm')}<span>Sold by <b>${esc(p.shop.name)}</b></span></a>` : ''}
          <h1 style="font-size:clamp(22px,3.4vw,30px)" dir="auto">${esc(T(p))}</h1>
          <div id="price"></div>
          <div class="arrive small" id="eta"></div><div class="landed small" id="landed"></div>
          ${p.deal ? `<div class="dealline"><span class="dealbadge" style="position:static">−${p.deal.pct}%</span><span>${KinanLang.t('Today’s deal · ends in')}</span><span class="countdown" data-countdown="${p.deal.ends}" data-no-tr></span></div>` : ''}
          <div id="ptsline" class="ptsline"></div>
          ${DeliveryCountry.get() && p.ships_from && Number(cfg.free_shipping_over) > 0 ? `<div class="small muted">🚚 ${KinanLang.t('Free delivery from European warehouses over')} ${money(cfg.free_shipping_over, p.currency)}</div>` : ''}
          <div id="klarna" class="klarna-msg"></div>
        </div>
        ${p.option_groups ? `<div class="stack" id="optgroups">${p.option_groups.map((g, gi) => `<div class="optgroup"><div class="oghead"><b>${esc(optName(g.name))}:</b><span data-ogsel="${gi}"></span></div>
          <div class="variants">${g.values.map((v) => `<button type="button" data-og="${gi}" data-ov="${esc(v.value)}" class="${v.image ? 'pic' : ''}">${v.image ? `${K.img(v.image, 120, 'alt="" loading="lazy"')}` : ''}<span>${esc(v.value)}</span></button>`).join('')}</div></div>`).join('')}</div>`
        : p.skus.length > 1 ? `<div class="stack"><h3>Option</h3><div class="variants" id="variants">${p.skus.map((s) => `<button data-sku="${esc(s.mp_sku_id)}" ${s.in_stock ? '' : 'disabled'}>${esc(variantLabel(s.props))}</button>`).join('')}</div></div>` : ''}
        <div class="row"><div class="qty"><button type="button" id="qm" aria-label="Less">−</button><input id="qv" inputmode="numeric" value="1" aria-label="Quantity"><button type="button" id="qp" aria-label="More">+</button></div><span class="muted" id="stock"></span></div>
        <div class="row"><button class="btn" id="add" style="flex:1">Add to cart</button><button class="btn ghost" id="buy" style="flex:1">Buy now</button></div>
        <div id="trust">${pdpTrust(p)}</div>
        <div class="row"><button class="btn quiet" id="share">${ICONS.share} Share</button><button class="btn quiet heart" id="save" type="button">${HEART} <span>Save</span></button>${p.rating ? `<a href="#reviews" class="small" style="text-decoration:none">${stars(p.rating, p.reviews)}</a>` : ''}</div>
        ${DeliveryCountry.get() ? `<details class="panel flat small" open><summary><b>${KinanLang.t('Shipping and delivery')}</b></summary><div class="stack" style="margin-top:8px">
          <div><b>Shipping:</b> priced for your address · tracking included</div>
          ${p.fulfillment === 'direct' ? `<div class="eta"><div><span class="muted">Delivery</span><b>${esc(realDays(p, Locale.get().country) || cfg.aliexpress?.delivery_days || '10–15')} days</b></div><div><span class="muted">Tracking</span><b>Included</b></div></div>
          <div class="muted">This item is sent in its own parcel, so it may arrive separately from your other items.</div>`
          : `<div class="eta"><div><span class="muted">Preparing your order</span><b>3–7 days</b></div><div><span class="muted">Delivery</span><b>7–15 days</b></div></div>
          <div class="muted">Every item is checked before it ships to you. You get a tracking number as soon as your parcel leaves.</div>`}
        </div></details>` : ''}
        ${p.safety ? `<details class="panel flat small"><summary><b>${KinanLang.t('Product safety')}</b></summary><div class="desc" style="margin-top:8px"><ul style="margin:0 0 8px;padding-inline-start:18px">${p.safety.warnings.map((w) => `<li dir="auto">${esc(w)}</li>`).join('')}</ul><p><b>${KinanLang.t('EU responsible person')}:</b> ${esc(p.safety.responsible.name)}, ${esc(p.safety.responsible.address)} · <a href="mailto:${esc(p.safety.responsible.email)}">${esc(p.safety.responsible.email)}</a></p>${p.safety.manufacturer ? `<p><b>${KinanLang.t('Manufacturer')}:</b> ${esc(p.safety.manufacturer.name)}${p.safety.manufacturer.address ? `, ${esc(p.safety.manufacturer.address)}` : ''}</p>` : ''}</div></details>` : ''}
        ${p.safety ? '' : `<details class="panel flat small"><summary><b>${KinanLang.t('Product safety and manufacturer')}</b></summary><p class="desc" style="margin-top:8px">${KinanLang.t('Manufacturer and EU responsible person details for this product are available on request.')} <a href="/contact">${KinanLang.t('Contact us')}</a></p></details>`}
        <details class="panel flat small"><summary><b>${KinanLang.t('Your right to cancel (EU/UK)')}</b></summary><p class="desc" style="margin-top:8px">${KinanLang.t('Your statutory rights apply. Cancellation deadlines, return costs and exceptions are in sections 7–9 of our Terms.')} <a href="/terms">${KinanLang.t('Terms of Service')}</a> · <a href="/refunds">${KinanLang.t('Returns and refunds')}</a></p></details>
        ${p.return_policy !== undefined ? `<details class="panel flat small"><summary><b>Returns</b></summary><p class="desc" style="margin-top:8px">${esc(p.return_policy || 'Returns are accepted only for items that arrive damaged or different from the listing. Contact Kinan support within 7 days of delivery with photos.')}</p></details>` : ''}
        ${desc ? `<details class="panel flat pdesc"><summary><b>${KinanLang.t('About this product')}</b></summary><p class="desc" dir="auto" style="margin-top:8px">${esc(desc)}</p></details>` : ''}
        <div class="stack" id="reviews"></div>
        <div class="stack" id="qa"></div>
        <div><button type="button" class="btn quiet sm" id="reportit">${KinanLang.t('Report this product')}</button></div>
      </div>
    </div>
    <div id="together"></div><div data-photo-alternatives="${esc(p.id)}">${photoAlternatives(p.id)}</div><div id="similar"></div><div id="seenrow"></div>`;
  Seen.add(p.id);
  $('#reportit').onclick = () => report('product', { id: p.id });
  loadQA(p);
  showEta(p.id);
  api(`/api/catalog/${encodeURIComponent(p.id)}/together`).then((d) => { if (v.isConnected) boughtTogether(p, d); }).catch(() => {});
  api(`/api/catalog/${encodeURIComponent(p.id)}/similar`).then((d) => { const el = v.querySelector('#similar'); if (el && d.items.length) el.innerHTML = stripSection(KinanLang.t('Similar products'), d.items); }).catch(() => {});
  fillSeen($('#seenrow'), p.id);
  const reviewsBox = $('#reviews'); // this product's own: a late answer never shows under the next one
  api(`/api/catalog/${encodeURIComponent(p.id)}/reviews`).then((r) => {
    if (!r.count) return;
    const shots = r.reviews.flatMap((x) => x.photos).slice(0, 12);
    const sm = r.summary ? `<div class="panel flat small revsum"><b>✨ ${KinanLang.t('Customers say')}</b><p dir="auto" style="margin:6px 0">${esc(KinanLang.lang === 'ar' && r.summary.text_ar ? r.summary.text_ar : r.summary.text)}</p>${(r.summary.tags || []).length ? `<div class="row" style="gap:6px;flex-wrap:wrap">${r.summary.tags.map((t) => `<span class="pill ${t.good ? 'ok' : 'warn'}">${t.good ? '✓' : '!'} ${esc(KinanLang.lang === 'ar' && t.label_ar ? t.label_ar : t.label)}</span>`).join('')}</div>` : ''}<div class="muted" style="margin-top:6px">${KinanLang.t('AI summary of')} ${r.summary.based_on} ${KinanLang.t('reviews')}</div></div>` : '';
    reviewsBox.innerHTML = `<h3>Reviews ${stars(r.average, r.count)}</h3>${sm}${shots.length ? `<div class="muted small">${KinanLang.t('Customer photos')}</div><div class="row" style="gap:6px;overflow-x:auto">${shots.map((u) => `<a href="${esc(u)}" target="_blank"><img src="${esc(u)}" alt="" loading="lazy" style="width:72px;height:72px;object-fit:cover;border-radius:10px"></a>`).join('')}</div>` : ''}<div>${r.reviews.map((x) => `<div class="rev"><div class="row between"><b>${esc(x.name)}</b><span>${'★'.repeat(x.rating)}<span class="muted">${'★'.repeat(5 - x.rating)}</span></span></div>
      ${x.text ? `<div dir="auto">${esc(x.text)}</div>` : ''}${x.photos.length ? `<div class="ph">${x.photos.map((u) => `<a href="${esc(u)}" target="_blank"><img src="${esc(u)}" alt="" loading="lazy"></a>`).join('')}</div>` : ''}
      <div class="row between"><span class="small"><b style="color:var(--brand,#0f7a5c)">✓</b> <span style="color:var(--brand,#0f7a5c)">Verified purchase</span> <span class="muted">· ${date(x.at, false)}</span></span>${flagButton(`data-revreport="${esc(x.id)}"`)}</div></div>`).join('')}</div>`;
    for (const f of $$('[data-revreport]', reviewsBox)) f.onclick = () => report('review', { id: f.dataset.revreport });
  }).catch(() => {});
  const sv = $('#save');
  const paintSave = (on) => { sv.classList.toggle('on', on); sv.querySelector('span').textContent = on ? 'Saved' : 'Save'; };
  if (me && me.role === 'buyer') api(`/api/buyer/wishlist/${p.id}`).then((r) => paintSave(r.saved)).catch(() => {});
  sv.onclick = async () => {
    if (!me || me.role !== 'buyer') { signin(encodeURIComponent(`/p/${p.id}`)); return; }
    const on = !sv.classList.contains('on');
    try { await api(`/api/buyer/wishlist/${p.id}`, on ? 'POST' : 'DELETE'); paintSave(on); toast(on ? 'Saved — we’ll tell you if the price drops' : 'Removed from saved items'); } catch (e) { toast(e.message); }
  };
  const paint = () => {
    const img = p.images[imgIdx];
    $('#mainimg').innerHTML = img ? K.img(img, 640, `alt="${esc(p.title)}" fetchpriority="high" decoding="async"`) : noImg; // the LCP element
    $$('.thumbs button').forEach((b) => b.classList.toggle('on', Number(b.dataset.i) === imgIdx));
    const pc = $('#pcount'); if (pc) pc.innerHTML = `<bdi dir="ltr">${imgIdx + 1}/${p.images.length}</bdi>`;
    landed();
    $$('#variants button').forEach((b) => b.classList.toggle('on', b.dataset.sku === sku.mp_sku_id));
    const noShip = (p.no_delivery || []).includes(DeliveryCountry.get());
    $('#stock').textContent = noShip ? `${KinanLang.t('Does not deliver to')} ${countryName(Locale.get().country)}` : sku.in_stock ? (sku.stock < 20 ? `Only ${sku.stock} left` : 'In stock') : 'Out of stock';
    $('#add').disabled = $('#buy').disabled = !sku.in_stock || noShip;
    $('#qv').value = qty;
    const pts = cfg.points?.per_unit ? Math.floor(sku.price * qty * cfg.points.per_unit) : 0;
    $('#ptsline').textContent = pts ? `★ Earn ${pts} Kinan points` : '';
    klarnaMsg(sku.price * qty, p.currency);
  };
  // The price shown is the full price to the customer's address: item + shipping for this quantity
  let lq = 0;
  async function landed() {
    const el = $('#landed'); const pr = $('#price'); if (!el || !pr) return; const my = ++lq;
    const country = DeliveryCountry.get();
    if (!country) {
      pr.innerHTML = `<span class="tag lg">${money(sku.price * qty, p.currency)}</span> <span class="muted small">${esc(cs('productOnly'))}</span>`;
      el.innerHTML = `<button type="button" class="btn ghost" id="choose-pdp-country">${esc(cs('field'))}</button>`;
      $('#choose-pdp-country').onclick = () => countrySelector();
      return;
    }
    pr.innerHTML = `<span class="tag lg" style="opacity:.55">…</span>`;
    const q = await api('/api/shipping/quote', 'POST', { items: [{ listing_id: p.id, mp_sku_id: sku.mp_sku_id, qty }], country_code: country }).catch(() => null);
    if (my !== lq || !pr.isConnected || country !== DeliveryCountry.get()) return;
    if (!q) { pr.innerHTML = `<span class="tag lg">${money(sku.price * qty, p.currency)}</span> <span class="muted small">+ shipping</span>`; return; }
    // 2+ of a Kinan product: import charges and fees are paid once for the line, the cart gives that back
    const itemTotal = Math.max(0, (q.pricing_subtotal ?? sku.price * qty) - (Number(q.consolidation_saving) || 0));
    const total = itemTotal + (q.fee || 0);
    const days = q.cj?.days ? String(q.cj.days).replace('-', '–') : realDays(p, country) || (p.fulfillment === 'direct' ? (cfg.aliexpress?.delivery_days || '10–15') : (() => { const m = String(q.days || '7–15').match(/(\d+)\D+(\d+)/); return m ? `${Number(m[1]) + 3}–${Math.min(15, Number(m[2]) + 7)}` : '10–15'; })());
    pr.innerHTML = `<span class="tag lg">${money(total, p.currency)}</span> <span class="muted small">${q.fee ? 'including shipping' : 'shipping included'}${qty > 1 ? ` · ${qty} pcs` : ''}</span>`
      + (sku.each2 && qty < 2 ? `<div class="multibuy"><b>${esc(KinanLang.t('Buy 2 or more'))}:</b> <span>${money(sku.each2, p.currency)}</span> <span>${esc(KinanLang.t('each'))}</span> <button type="button" class="btn ghost sm" id="buy2">${esc(KinanLang.t('Choose 2'))}</button></div>` : '')
      + (qty > 1 && q.consolidation_saving ? `<div class="multibuy">${esc(KinanLang.t('You save'))} <b>${money(q.consolidation_saving, p.currency)}</b> ${esc(KinanLang.t('on import charges by buying more than one'))}</div>` : '');
    const b2 = $('#buy2'); if (b2) b2.onclick = () => setQty(2);
    const inc = q.included || {};
    const incParts = [inc.duty > 0 ? `${KinanLang.t('import duty')} ${money(inc.duty, p.currency)}` : '', inc.handling > 0 ? `${KinanLang.t('customs handling fee')} ${money(inc.handling, p.currency)}` : '', inc.tax > 0 ? `${KinanLang.t('VAT / tax')} ${money(inc.tax, p.currency)}` : ''].filter(Boolean);
    el.innerHTML = `<button class="locchip" type="button"></button>
      <div><span>${q.fee ? `Item ${money(itemTotal, p.currency)} + shipping ${money(q.fee, p.currency)}` : 'Shipping included'}</span> · <span>arrives in about</span> <b>${esc(days)} days</b></div>
      ${q.weight_kg ? '<div class="muted">Shipping is checked by the real weight — if it weighs less, we refund the difference to your wallet.</div>' : ''}
      <div class="muted">${q.pricing_subtotal === undefined || q.fee ? (q.taxes_included ? `<span class="ddp" data-ddp>${esc(KinanLang.t('DDP · Duties included'))}</span> ` : '') : ''}${q.pricing_subtotal !== undefined && !q.fee ? 'Shipping and approved import charges are included in this price.' : q.taxes_included ? (incParts.length ? `${esc(KinanLang.t('Price includes'))} ${esc(incParts.join(' + '))} — ${esc(KinanLang.t('nothing more to pay on delivery.'))}` : 'Import duty and taxes for your country are included in this price — nothing more to pay on delivery.') : q.import_fee ? `Delivery includes the EU import duty (${money(q.import_fee, p.currency)}) — nothing more to pay on delivery.` : 'Import duties or VAT may be charged by your country’s customs on delivery.'}</div>`;
    renderLocaleChip();
  }
  $$('.thumbs button').forEach((b) => b.onclick = () => { imgIdx = Number(b.dataset.i); paint(); });
  // Choosing an option shows its own photo (colour, model…) when it has one
  const showSku = (s) => { const gi = (p.option_groups || []).findIndex((g) => g.values.some((v) => v.image)); const u = s?.image || (gi >= 0 && s?.pick ? p.option_groups[gi].values.find((v) => v.value === s.pick[gi])?.image : null); const i = u ? p.images.indexOf(u) : -1; if (i >= 0) imgIdx = i; };
  $$('#variants button').forEach((b) => b.onclick = () => { sku = p.skus.find((s) => s.mp_sku_id === b.dataset.sku); qty = Math.min(qty, Math.max(1, sku.stock)); showSku(sku); paint(); });
  // Grouped options (Color, Size…): one value per group; values with no stock for the current choice are faded
  if (p.option_groups) {
    let pick = [...(sku.pick || [])];
    const match = (pk) => p.skus.find((s) => s.pick && s.pick.every((v, i) => v === pk[i]));
    const paintOpts = () => {
      $$('[data-og]').forEach((b) => {
        const gi = Number(b.dataset.og); const v = b.dataset.ov;
        const t = match(pick.map((x, i) => (i === gi ? v : x)));
        b.classList.toggle('on', pick[gi] === v);
        b.classList.toggle('na', !t || !t.in_stock);
        b.disabled = !p.skus.some((s) => s.pick && s.pick[gi] === v && s.in_stock);
      });
      $$('[data-ogsel]').forEach((el) => { el.textContent = pick[Number(el.dataset.ogsel)] || ''; });
    };
    $$('[data-og]').forEach((b) => b.onclick = () => {
      const gi = Number(b.dataset.og); pick[gi] = b.dataset.ov;
      let s = match(pick);
      // That combination is missing or sold out: keep this choice and move the others to the nearest one in stock
      if (!s || !s.in_stock) {
        const ok = p.skus.filter((x) => x.pick && x.pick[gi] === pick[gi] && x.in_stock);
        s = ok.sort((a, b) => b.pick.filter((v, i) => v === pick[i]).length - a.pick.filter((v, i) => v === pick[i]).length)[0] || s;
        if (s) pick = [...s.pick];
      }
      if (s) { sku = s; qty = Math.min(qty, Math.max(1, sku.stock)); }
      if (s) showSku(s);
      paintOpts(); paint();
    });
    paintOpts();
  }
  const setQty = (n) => { qty = Math.max(1, Math.min(Number(n) || 1, sku.stock || 1, 999)); paint(); };
  $('#qm').onclick = () => setQty(qty - 1); $('#qp').onclick = () => setQty(qty + 1); $('#qv').onchange = (e) => setQty(e.target.value);
  const add = () => Cart.add({ listing_id: p.id, mp_sku_id: sku.mp_sku_id, qty, title: p.title, shop_id: p.shop?.id, direct: p.fulfillment === 'direct', props: p.skus.length > 1 ? variantLabel(sku.props) : '', price: sku.price, currency: p.currency, image: sku.image || p.images[0] || null });
  K.track('view_item', { currency: p.currency, value: sku.price, items: [{ item_id: p.id, item_name: p.title, price: sku.price }] });
  $('#add').onclick = () => { add(); K.track('add_to_cart', { currency: p.currency, value: sku.price * qty }); toast('Added to cart'); };
  if (p.images.length > 1) {
    let x0 = null;
    const mi = $('#mainimg');
    mi.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    mi.addEventListener('pointerup', (e) => {
      if (x0 === null) return; const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) < 40) return;
      const next = (dx < 0) !== (document.documentElement.dir === 'rtl'); // swipe toward the reading direction = next photo
      imgIdx = (imgIdx + (next ? 1 : p.images.length - 1)) % p.images.length; paint();
    });
  }
  stickyBuy(v);
  $('#share').onclick = () => shareLink(`${location.origin}/p/${p.id}`, p.title);
  $('#buy').onclick = () => { add(); location.hash = '#/cart'; };
  paint();
}

function klarnaMsg(amount, cur) {
  clearTimeout(klarnaT);
  klarnaT = setTimeout(async () => {
    const box = $('#klarna'); const to = Locale.get().currency; const country = savedAddress().country_code || '';
    if (!box || cfg.payments !== 'stripe' || !cfg.stripe_publishable_key || !['EUR', 'GBP'].includes(to)) return;
    const r = cfg.fx?.rates?.[to]; if (!r) return;
    const minor = Math.round(Number(amount) * r * 100); if (minor < 100) return;
    try {
      const Stripe = await loadStripe();
      const stripe = Stripe(cfg.stripe_publishable_key, { locale: stripeLocale() });
      if (klarnaEl) { try { klarnaEl.destroy(); } catch { /* gone */ } }
      klarnaEl = stripe.elements().create('paymentMethodMessaging', { amount: minor, currency: to, paymentMethodTypes: ['klarna'], countryCode: /^[A-Z]{2}$/.test(country) ? country : (to === 'GBP' ? 'GB' : 'DE') });
      if ($('#klarna')) klarnaEl.mount('#klarna');
    } catch { /* Klarna not available here */ }
  }, 400);
}

// ---------- questions & answers ----------
async function loadQA(p) {
  const el = $('#qa'); if (!el) return;
  const d = await api(`/api/catalog/${encodeURIComponent(p.id)}/questions`).catch(() => ({ questions: [] }));
  // Only inside this product's own element: another page may be open by now
  el.innerHTML = `<h3>${KinanLang.t('Questions & answers')}</h3>
    <form class="row" id="qaf" style="gap:8px"><input name="q" maxlength="400" placeholder="${KinanLang.t('Ask about size, material, delivery…')}" style="flex:1;min-width:0" required><button class="btn">${KinanLang.t('Ask')}</button></form>
    <p class="muted small">${KinanLang.t('Kinan’s assistant answers right away from the product details; if it cannot, Kinan answers soon.')}</p>
    <div class="stack">${d.questions.map((q) => `<div class="rev"><div><b>Q:</b> <span dir="auto">${esc(q.question)}</span></div>${q.answer ? `<div><b>A:</b> <span dir="auto">${esc(q.answer)}</span> <span class="muted small">· ${q.by === 'ai' ? KinanLang.t('Answered by Kinan’s assistant') : KinanLang.t('Answered by Kinan')}</span></div>` : `<div class="muted small">${KinanLang.t('Waiting for an answer')}</div>`}</div>`).join('')}</div>`;
  el.querySelector('#qaf').onsubmit = async (e) => {
    e.preventDefault();
    if (!me || me.role !== 'buyer') { signin(encodeURIComponent(`/p/${p.id}`)); return; }
    const b = el.querySelector('#qaf button');
    if (!await aiConsent() || b.disabled) return; // a double tap sends one question
    b.disabled = true; b.textContent = KinanLang.t('Thinking…');
    try { await api(`/api/catalog/${encodeURIComponent(p.id)}/questions`, 'POST', { question: el.querySelector('#qaf').q.value }); loadQA(p); }
    catch (err) { toast(err.message); b.disabled = false; b.textContent = KinanLang.t('Ask'); }
  };
}

// ---------- delivery dates ("Arrives Thu 20 – Mon 24 Nov") ----------
function showEta(id) {
  const cc = savedAddress().country_code || Locale.get().country; if (!cc) return;
  const el = $('#eta');
  api(`/api/catalog/${encodeURIComponent(id)}/delivery?country=${encodeURIComponent(cc)}`).then((d) => {
    if (!el || !d.from) return;
    const loc = KinanLang.lang === 'ar' ? 'ar' : !KinanLang.lang || KinanLang.lang === 'en' ? 'en-GB' : KinanLang.lang;
    const f = (t, withMonth) => new Date(t).toLocaleDateString(loc, { weekday: 'short', day: 'numeric', ...(withMonth ? { month: 'short' } : {}), timeZone: 'Europe/Malta' });
    const sameMonth = new Date(d.from).getUTCMonth() === new Date(d.to).getUTCMonth();
    const range = `${f(d.from, !sameMonth)} – ${f(d.to, true)}`;
    const x = d.christmas;
    el.innerHTML = `🚚 <b>${KinanLang.t('Arrives')} ${range}</b> <span class="muted">· ${esc(countryName(d.country))}</span>${x ? `<div class="${x.before ? 'xmas-ok' : 'muted'}">${x.before ? `🎄 ${KinanLang.t('Arrives before Christmas')}${x.order_by > Date.now() ? ` — ${KinanLang.t('order by')} ${f(x.order_by, true)}` : ''}` : KinanLang.t('May arrive after Christmas')}</div>` : ''}`;
  }).catch(() => {});
}

// ---------- frequently bought together ----------
function boughtTogether(p, d) {
  const el = $('#together'); if (!el || !d.items.length) return;
  const cheapest = (x) => [...x.skus].filter((k) => k.in_stock).sort((a, b) => a.price - b.price)[0];
  const all = [p, ...d.items].map((x) => ({ x, s: cheapest(x) })).filter((y) => y.s);
  if (all.length < 2) return;
  const on = new Set(all.map((y) => y.x.id));
  const paint = () => {
    const picked = all.filter((y) => on.has(y.x.id));
    const sum = picked.reduce((a, y) => a + y.s.price, 0);
    const save = picked.length > 1 ? picked.slice(1).reduce((a, y) => a + y.s.price * d.pct / 100, 0) : 0;
    el.innerHTML = `<section class="aisle panel" style="margin-top:14px"><div class="sechead"><h2>${KinanLang.t('Frequently bought together')}</h2></div>
      <div class="fbt">${all.map((y, i) => `${i ? '<span class="fbt-plus">+</span>' : ''}<label class="fbt-item"><input type="checkbox" data-fbt="${esc(y.x.id)}" ${on.has(y.x.id) ? 'checked' : ''} ${i === 0 ? 'disabled' : ''}>${K.img(y.x.images[0] || '', 120, 'alt="" loading="lazy"')}<span class="small" dir="auto">${i === 0 ? `<b>${KinanLang.t('This item')}:</b> ` : ''}${esc(T(y.x).slice(0, 60))}</span><b class="small">${money(y.s.price, y.x.currency)}</b></label>`).join('')}</div>
      <div class="row between" style="margin-top:10px"><div><b>${KinanLang.t('Total')}: ${money(sum - save, p.currency)}</b>${save > 0.009 ? ` <s class="muted small">${money(sum, p.currency)}</s> <span class="dealtxt small">${KinanLang.t('Save')} ${d.pct}% ${KinanLang.t('when bought together')}</span>` : ''}</div>
      <button class="btn" id="fbtadd" ${picked.length < 2 ? 'disabled' : ''}>${KinanLang.t('Add selected to cart')}</button></div></section>`;
    $$('[data-fbt]').forEach((c) => c.onchange = () => { if (c.checked) on.add(c.dataset.fbt); else on.delete(c.dataset.fbt); paint(); });
    $('#fbtadd').onclick = () => {
      for (const y of all.filter((z) => on.has(z.x.id))) Cart.add({ listing_id: y.x.id, mp_sku_id: y.s.mp_sku_id, qty: 1, title: y.x.title, shop_id: y.x.shop?.id, direct: y.x.fulfillment === 'direct', props: y.x.skus.length > 1 ? variantLabel(y.s.props) : '', price: y.s.price, currency: y.x.currency, image: y.x.images[0] || null });
      toast(KinanLang.t('Added to cart'));
    };
  };
  paint();
}


// Trust cluster right under the buy buttons (shop update spec v1, C.7 / D.3). Plain facts only.
function pdpTrust(p) {
  const country = DeliveryCountry.get();
  const days = country ? (p.fulfillment === 'direct' ? (realDays(p, Locale.get().country) || cfg.aliexpress?.delivery_days || '10–15') : '10–22') : '';
  const rows = [
    country
      ? { kind: 'delivery', text: `${KinanLang.t('Delivery in about')} ${days} ${KinanLang.t('days')} · ${KinanLang.t('tracking included')}` }
      : { kind: 'delivery', text: KinanLang.t('Choose your delivery country to see the delivery time and full price.'), action: 'pick-country', actionLabel: KinanLang.t('Choose country') },
    { kind: 'returns', text: KinanLang.t('Returns: see the policy below and your rights to cancel.') },
    { kind: 'duty', text: KinanLang.t('Delivery and taxes are in your total before you pay — no hidden fees.') },
    { kind: 'payment', text: KinanLang.t('Secure card payment with Stripe.') }
  ];
  return KinanUI.renderTrustCluster({ heading: KinanLang.t('Delivery and buying with confidence'), rows });
}
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#trust [data-action="pick-country"]')) countrySelector(); });

// Sticky buy bar on phones: appears only once the real "Add to cart" button has scrolled out of view.
function stickyBuy(v) {
  const add = $('#add');
  if (!add || !('IntersectionObserver' in window)) return;
  document.querySelector('.kn-sticky-cta')?.remove();
  const bar = document.createElement('div');
  bar.className = 'kn-sticky-cta'; bar.hidden = true;
  bar.innerHTML = `<span class="kn-sticky-cta__price" id="stickyprice" data-no-tr></span><button type="button" class="kn-btn kn-btn--primary">${esc(KinanLang.t('Add to cart'))}</button>`;
  document.body.append(bar);
  const root = document.documentElement;
  // The bar can be open while the price is still loading or an option changes, so it copies every change.
  const sync = () => { const t = $('#price .tag'); bar.querySelector('#stickyprice').textContent = t ? t.textContent : ''; bar.querySelector('button').disabled = add.disabled; };
  const live = new MutationObserver(sync);
  live.observe($('#price'), { childList: true, subtree: true, characterData: true });
  live.observe(add, { attributes: true, attributeFilter: ['disabled'] });
  const show = (on) => {
    bar.hidden = !on;
    if (on) sync();
    root.style.setProperty('--sticky-cta-h', on ? '64px' : '0px');
  };
  // Price and button stay on screen whenever the page's own button is not: above it, below it or behind the bar itself.
  const io = new IntersectionObserver(([en]) => show(!en.isIntersecting && v.isConnected), { rootMargin: '-60px 0px -140px 0px' });
  io.observe(add);
  bar.querySelector('button').onclick = () => add.click();
  const stop = () => { io.disconnect(); live.disconnect(); bar.remove(); root.style.setProperty('--sticky-cta-h', '0px'); window.removeEventListener('hashchange', onHash); };
  const onHash = () => { if (!document.body.contains(add) || !location.hash.startsWith('#/p/')) stop(); };
  window.addEventListener('hashchange', onHash);
}

export { product };
