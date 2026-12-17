/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan Shop route module "request" — loaded on demand by core.js (lazyRoute). Shared helpers and state live in core.js
   as global script bindings; this file holds the route pages and the helpers only they use. Moved verbatim from shop.html. */
/** A link that fills the cart (e.g. Kinan's test order): adds the products, then opens the cart. */
async function addLink(spec) {
  $('#view').innerHTML = skeletonGrid();
  const d = await api(`/api/catalog/lines?items=${encodeURIComponent(decodeURIComponent(spec))}`);
  for (const it of d.items) { const c = Cart.get(); if (!c.some((x) => x.listing_id === it.listing_id && x.mp_sku_id === it.mp_sku_id)) Cart.add(it); }
  toast(d.items.length ? `${d.items.length} products added to your cart` : 'These products are not available any more');
  location.replace('#/cart');
}

async function requestPage() {
  if (!requireBuyer('/request')) return;
  const list = await api('/api/buyer/requests');
  const loc = Locale.get();
  $('#view').innerHTML = `<div class="pagehead"><div><a class="back" href="#/">${ICONS.back} Shop</a><h1 style="margin-top:6px">Buy for me</h1><p class="muted">Paste a product link from a supported marketplace. We buy it, check it at our China warehouse and ship it to you.</p></div></div>
    <ol class="bfm-steps" aria-label="${esc(KinanLang.t('How Buy for me works'))}">${[['Paste a link', 'From a supported marketplace or the Share text.'], ['Get a price first', 'We confirm the final price, usually within a day.'], ['We buy, check and ship', 'Pay only if you accept. Tracking is included.']].map(([b, t], i) => `<li><span class="bfm-n" aria-hidden="true">${i + 1}</span><span><b>${esc(KinanLang.t(b))}</b><small>${esc(KinanLang.t(t))}</small></span></li>`).join('')}</ol>
    <div class="two"><form class="panel stack" id="rf" autocomplete="off">
      <label class="field">Product link<textarea name="link" rows="3" placeholder="Paste the link or the text copied when you tap Share" required></textarea></label>
      <div id="plat" class="small"></div>
      <label class="field">Product name <span class="muted">(optional)</span><input name="title" maxlength="200"></label>
      <div class="row" style="gap:10px;align-items:end">
        <label class="field" style="flex:1">Price on the page (¥)<input name="price_cny" type="number" min="0" step="0.01" inputmode="decimal" placeholder="e.g. 129"></label>
        <label class="field" style="width:110px">Quantity<input name="qty" type="number" min="1" max="999" value="1"></label>
      </div>
      <label class="field">Size, colour or option<input name="variant" maxlength="200" placeholder="e.g. Black, XL"></label>
      <label class="field">Notes for Kinan <span class="muted">(optional)</span><textarea name="note" rows="2" maxlength="1000"></textarea></label>
      <div id="est"></div>
      <div class="error" id="re"></div>
      <button class="btn" id="rgo">Send to Kinan</button>
      <p class="muted small">Kinan checks the item and confirms the final price, usually within a day. You pay only after you accept it.</p>
    </form>
    <aside class="panel"><h3 style="margin-bottom:6px">Your requests</h3>${list.length ? list.map((r) => { const [t, c] = REQ[r.status] || [r.status, '']; return `<div class="stack" style="gap:4px;padding:12px 0;border-bottom:1px solid var(--line)">
        <div class="row between"><span class="muted small">${date(r.created_at, false)}${r.platform_name ? ` · ${esc(K.supplierCopy(r.platform_name))}` : ''} · Qty ${r.qty}</span>${pill(t, c)}</div>
        ${r.title ? `<b class="small">${esc(r.title)}</b>` : ''}
        ${r.link ? `<a class="small" href="${esc(/^https?:/i.test(r.link) ? r.link : 'https://item.taobao.com/item.htm?id=' + r.link)}" target="_blank" rel="noopener noreferrer" style="word-break:break-all">Open supplier link</a>` : ''}
        ${r.variant ? `<span class="small">${esc(r.variant)}</span>` : ''}${r.note ? `<span class="small muted">${esc(r.note)}</span>` : ''}
        ${r.estimate && r.status === 'new' ? `<span class="small muted">Estimate: ${money(r.estimate.total, r.currency)} delivered</span>` : ''}
        ${r.quote ? `<span><b>${money(r.quote, r.currency)}</b> <span class="muted small">per item · shipping added at checkout</span>${localPrice(r.quote) ? ` <span class="lp">${localPrice(r.quote)}</span>` : ''}</span>` : ''}
        ${r.reply ? `<span class="small" style="background:var(--chip);padding:8px 10px;border-radius:var(--r-md)"><b>Kinan:</b> ${esc(r.reply)}</span>` : ''}
        ${r.status === 'quoted' ? `<button class="btn sm" data-accept="${esc(r.id)}" style="justify-self:start">Buy now</button>` : ''}
        ${r.listing_id && r.status === 'listed' ? `<a class="btn sm" href="#/p/${esc(r.listing_id)}" style="justify-self:start">View product</a>` : ''}</div>`; }).join('') : '<p class="muted">No requests yet.</p>'}</aside></div>`;
  const f = $('#rf'); let pt = null; let et = null;
  const showEstimate = async () => {
    const box = $('#est'); const cny = Number(f.price_cny.value);
    if (!(cny > 0)) { box.innerHTML = ''; return; }
    const e = await api('/api/buyforme/estimate', 'POST', { price_cny: cny, qty: Number(f.qty.value) || 1, country_code: loc.country }).catch(() => null);
    if (!e) return;
    box.innerHTML = `<div class="landed small"><button class="locchip" type="button"></button>
      <div class="sum"><div><span>Item${e.qty > 1 ? `s × ${e.qty}` : ''}</span><span>${money(e.items, e.currency)}</span></div>
      <div><span>Delivery to our China warehouse</span><span>${money(e.china_shipping, e.currency)}</span></div>
      <div><span>Kinan service (${e.fee_pct}%)</span><span>${money(e.service_fee, e.currency)}</span></div>
      <div><span>International shipping (estimate)</span><span>${money(e.international_shipping, e.currency)}</span></div>
      <div class="total"><span>Estimated total</span><span>${money(e.total, e.currency)}${localPrice(e.total) ? `<div class="lp" style="font-weight:400">${localPrice(e.total)}</div>` : ''}</span></div></div>
      <div class="muted">Arrives in about ${esc(e.days || '10–15')} days after we buy it. Shipping is confirmed by the real weight.</div></div>`;
    renderLocaleChip(); box.querySelector('.locchip').onclick = () => addressDialog(requestPage);
  };
  f.link.oninput = () => { clearTimeout(pt); pt = setTimeout(async () => {
    const v = f.link.value.trim(); const el = $('#plat'); if (!v) { el.innerHTML = ''; return; }
    try { const r = await api('/api/buyforme/parse', 'POST', { text: v }); el.innerHTML = `${pill(K.supplierCopy(r.platform_name), 'ok')}${r.item_id ? ` <span class="muted">Item ${esc(r.item_id)}</span>` : ''}`; if (r.title && !f.title.value) f.title.value = r.title; }
    catch (err) { el.innerHTML = `<span class="error">${esc(err.message)}</span>`; }
  }, 350); };
  f.price_cny.oninput = f.qty.oninput = () => { clearTimeout(et); et = setTimeout(showEstimate, 300); };
  f.onsubmit = async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(f));
    $('#rgo').disabled = true; $('#re').textContent = '';
    try { await api('/api/buyer/requests', 'POST', { ...d, qty: Number(d.qty) || 1, country_code: loc.country }); toast('Sent — Kinan will confirm the price soon'); requestPage(); }
    catch (err) { $('#re').textContent = err.message; $('#rgo').disabled = false; }
  };
  $$('[data-accept]').forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { const it = await api(`/api/buyer/requests/${b.dataset.accept}/accept`, 'POST'); Cart.add({ listing_id: it.listing_id, mp_sku_id: it.mp_sku_id, qty: it.qty, title: it.title, props: '', price: it.price, currency: cfg.currency, image: it.image }); location.hash = '#/cart'; }
    catch (err) { toast(err.message); b.disabled = false; }
  });
}

export { requestPage, addLink };
