/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan Shop route module "orders" — loaded on demand by core.js (lazyRoute). Shared helpers and state live in core.js
   as global script bindings; this file holds the route pages and the helpers only they use. Moved verbatim from shop.html. */
// ---------- router ----------
// ---------- public order tracking (reference + email, no sign-in) ----------
async function trackPage(refArg) {
  const v = $('#view');
  const ref0 = refArg ? decodeURIComponent(refArg) : '';
  const mine = me && me.role === 'buyer';
  v.innerHTML = `<div class="pagehead"><div><h1>Track your order</h1><p class="muted">Enter the order reference from your confirmation email and the email you used to order.</p></div></div>
    <form class="panel stack track-form" id="tf" novalidate style="max-width:560px">
      <label class="field"><span>Order reference</span><input id="tref" name="ref" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" placeholder="e.g. 1A2B3C4D" value="${esc(ref0)}" required aria-describedby="tref-h"><small class="muted" id="tref-h">The 8 characters after “Order” in your email.</small></label>
      <label class="field"><span>Email</span><input id="tmail" name="email" type="email" autocomplete="email" dir="ltr" required value="${mine ? esc(me.email || '') : ''}"></label>
      <p class="error" id="terr" role="alert" hidden></p>
      <div class="row"><button class="btn" id="tgo">Track order</button>${mine ? '<a class="btn ghost" href="#/orders">My orders</a>' : '<a class="btn ghost" href="#/signin/orders">Sign in to see all orders</a>'}</div>
    </form>
    <div id="tres" aria-live="polite"></div>`;
  const form = $('#tf'); const err = $('#terr'); const res = $('#tres'); const go = $('#tgo');
  form.onsubmit = async (ev) => {
    ev.preventDefault(); err.hidden = true;
    const ref = $('#tref').value.trim(); const email = $('#tmail').value.trim();
    if (!ref || !email || !/@/.test(email)) { err.textContent = KinanLang.t('Enter both the order reference and your email.'); err.hidden = false; (ref ? $('#tmail') : $('#tref')).focus(); return; }
    go.disabled = true; go.textContent = KinanLang.t('Checking…'); res.innerHTML = '';
    try {
      const t = await api('/api/track', 'POST', { ref, email });
      res.innerHTML = trackResult(t);
      bindParcelCopy(res);
      history.replaceState(null, '', `#/track/${encodeURIComponent(t.ref)}`);
      res.querySelector('h2')?.focus({preventScroll:true});
      res.scrollIntoView({block:'start'});
    } catch (e) { err.textContent = e.message; err.hidden = false; }
    finally { go.disabled = false; go.textContent = KinanLang.t('Track order'); }
  };
}

function parcelRoute(track) {
  const scan = track?.events?.[0];
  if (!scan || typeof scan.place !== 'string' || !scan.place.trim()) return '';
  const previous = track.events.slice(1).find(e => typeof e?.place === 'string' && e.place.trim() && e.place.trim() !== scan.place.trim());
  const stop = (label, place) => `<div><small>${esc(KinanLang.t(label))}</small><b dir="auto" translate="no">${esc(place)}</b></div>`;
  return `<div class="parcel-route">
    <strong dir="auto" translate="no">${esc(scan.text || scan.place)}</strong>
    <div class="parcel-stops">
      <div>${previous ? stop('Previous stop', previous.place) + '<i aria-hidden="true"></i>' : ''}
      ${stop('Latest carrier update', scan.place)}</div>
      <small>${esc(KinanLang.t('Illustrative route · Not live GPS'))}</small>
    </div>
  </div>`;
}

function copyParcel(number) {
  return number ? `<button type="button" class="parcel-copy" data-parcel-copy="${esc(number)}">${esc(KinanLang.t('Copy number'))}</button>` : '';
}

function bindParcelCopy(root) {
  root.querySelectorAll('[data-parcel-copy]').forEach(button => {
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.parcelCopy);
        toast(KinanLang.t('Tracking number copied'));
      } catch {
        toast(KinanLang.t('Select the number to copy it'));
      }
    };
  });
}

function trackResult(t) {
  const cls = ['delivered'].includes(t.status) ? 'ok' : ['attention', 'cancelled', 'refunded'].includes(t.status) ? 'bad' : 'warn';
  const parcel = (p) => `<div class="panel stack parcel-summary" style="gap:6px">${parcelRoute(p.track)}<div class="row between"><b>${esc(KinanLang.t(p.label))}</b><span class="muted small">${p.items} ${esc(KinanLang.t(p.items === 1 ? 'item' : 'items'))}</span></div>
    ${p.number ? `<div class="small">${esc(p.carrier || KinanLang.t('Carrier'))} · <bdi dir="ltr"><b>${esc(p.number)}</b></bdi>${copyParcel(p.number)}${p.url ? ` · <a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(KinanLang.t('Carrier tracking'))}</a>` : ''}</div>` : `<div class="small muted">${esc(KinanLang.t('A tracking number appears here when the parcel leaves.'))}</div>`}
    ${p.track ? K.journey(p.track, { key: p.number && t.ref + ':' + p.number }) : ''}</div>`;
  return `<section class="stack" style="max-width:720px;margin-top:16px">
    <div class="panel stack" style="gap:8px"><div class="row between"><h2 tabindex="-1">${esc(KinanLang.t('Order'))} <bdi dir="ltr">${esc(t.ref)}</bdi></h2>${pill(t.status_label, cls)}</div></div>
    ${t.parcels.map(parcel).join('') || `<p class="muted small">${esc(KinanLang.t('No parcel has left yet.'))}</p>`}
    <div class="panel stack">${orderMilestones(t.status,t.all_direct)}
      <p class="muted small">${esc(KinanLang.t('Placed'))} ${date(t.placed_at)} · ${t.items} ${esc(KinanLang.t(t.items === 1 ? 'item' : 'items'))}</p>
      <div class="nextstep"><div><b>${esc(KinanLang.t('What happens next'))}</b><div class="small">${esc(KinanLang.t(t.next))}</div></div></div>
      <ul class="small" style="margin:0;padding-inline-start:18px">${t.lines.map((l) => `<li dir="auto">${esc(l.title)} × ${l.qty}</li>`).join('')}</ul></div>

    ${t.timeline.length ? `<details class="panel"><summary><b>${esc(KinanLang.t('Order history'))}</b></summary><ul class="jrny-ev">${t.timeline.slice().reverse().map((x) => `<li><b>${esc(KinanLang.t(x.event))}</b><small>${date(x.at)}</small></li>`).join('')}</ul></details>` : ''}
  </section>`;
}

async function ordersList() {
  if (!requireBuyer('/orders')) return;
  const v = $('#view'); v.innerHTML = '<div class="pagehead"><h1>Your orders</h1></div><div class="skeleton" style="height:160px"></div>';
  const list = await api('/api/buyer/orders');
  const HIDEABLE = ['delivered', 'cancelled', 'refunded'];
  const canHide = list.some((o) => HIDEABLE.includes(o.status));
  v.innerHTML = `<div class="pagehead"><h1>Your orders</h1>${canHide ? '<button class="btn ghost sm" id="osel" type="button">Select</button>' : ''}</div>${list.length ? `<div class="panel" id="olist">${list.map((o) => {
    const [label, cls] = ORDER_STATUS[o.status] || [o.status_label, ''];
    const first = o.lines[0] || {}; const more = o.lines.length - 1;
    const pic = o.lines.map((l) => l.image).find(Boolean);
    return `<a class="orderrow olist" href="#/orders/${esc(o.id)}" data-oid="${esc(o.id)}" data-hide="${HIDEABLE.includes(o.status) ? 1 : 0}">
      <span class="ocheck"><input type="checkbox" tabindex="-1" aria-label="Select order" ${HIDEABLE.includes(o.status) ? '' : 'disabled'}></span>
      <span class="othumb">${pic ? K.img(pic, 120, 'alt="" loading="lazy"') : ''}</span>
      <div style="min-width:0"><div class="otitle" data-no-tr>${esc(first.title || '')}${more > 0 ? ` <span class="muted small">+${more}</span>` : ''}</div><div class="muted oref"><span data-no-tr>#${esc(o.id.slice(-8).toUpperCase())}</span> · ${date(o.created_at, false)} · ${o.lines.reduce((a, l) => a + l.qty, 0)} item(s)</div></div>
      <div style="text-align:end"><b>${money(o.total, o.currency)}</b><div>${pill(label, cls)}</div>${o.hold ? `<div>${pill('Stored', 'warn')}</div>` : ''}</div></a>`; }).join('')}</div>
    <div class="oselbar" id="oselbar" hidden><label class="row" style="gap:8px;align-items:center"><input type="checkbox" id="oall" style="width:20px;height:20px;accent-color:var(--jade)"><span>Select all</span></label><span class="muted small" id="ocount" data-no-tr></span><span class="row" style="gap:8px"><button class="btn ghost sm" id="ocancel" type="button">Cancel</button><button class="btn sm" id="odel" type="button" disabled>Delete</button></span></div>`
    : ly.length ? '' : `<div class="empty"><h3>No orders yet</h3><p>When you place an order, you can follow it here.</p><a class="btn" href="#/">Start shopping</a></div>`}`;
  wireOrderSelect();
}

/** Select-to-delete on the orders list. "Delete" only removes finished orders from the customer's own list; the order is kept. */
function wireOrderSelect() {
  const btn = $('#osel'); const box = $('#olist'); if (!btn || !box) return;
  const bar = $('#oselbar'); const all = $('#oall'); const del = $('#odel');
  const boxes = () => $$('#olist .orderrow[data-hide="1"] input');
  const sync = () => { const n = boxes().filter((c) => c.checked).length; del.disabled = !n; del.textContent = n ? `${KinanLang.t('Delete')} (${n})` : KinanLang.t('Delete'); $('#ocount').textContent = ''; all.checked = n > 0 && n === boxes().length; };
  const setMode = (on) => { box.classList.toggle('oselecting', on); bar.hidden = !on; btn.hidden = on; if (!on) boxes().forEach((c) => { c.checked = false; }); sync(); };
  btn.onclick = () => setMode(true);
  $('#ocancel').onclick = () => setMode(false);
  all.onchange = () => { boxes().forEach((c) => { c.checked = all.checked; }); sync(); };
  box.onclick = (e) => {
    if (!box.classList.contains('oselecting')) return;
    const row = e.target.closest('.orderrow'); if (!row) return;
    e.preventDefault();
    if (row.dataset.hide !== '1') { toast(KinanLang.t('Only delivered or cancelled orders can be deleted')); return; }
    const c = row.querySelector('input'); c.checked = !c.checked; sync();
  };
  del.onclick = async () => {
    const ids = $$('#olist .orderrow[data-hide="1"]').filter((r) => r.querySelector('input').checked).map((r) => r.dataset.oid);
    if (!ids.length || !confirm(KinanLang.t('Delete the selected orders from your list? Your receipts and records are kept.'))) return;
    del.disabled = true;
    try { await api('/api/buyer/orders/hide', 'POST', { ids }); toast(KinanLang.t('Deleted from your list')); ordersList(); }
    catch (e) { toast(e.message); del.disabled = false; }
  };
}

function returnsBox(o) {
  const rs = o.returns || [];
  const open = rs.some((r) => ['requested', 'approved'].includes(r.status));
  const delivered = (o.timeline || []).filter((t) => /delivered/.test(t.event)).map((t) => t.at).pop();
  const canAsk = o.status === 'delivered' && !open && (!delivered || Date.now() - delivered < (o.return_days || 14) * 86400e3);
  return `${rs.map((r) => `<div class="panel stack small"><div class="row between"><b>${esc(r.reason_label)}</b>${pill(...(RETURN_STATUS[r.status] || [r.status, '']))}</div>
      ${r.admin_note ? `<div><b>Kinan:</b> ${esc(r.admin_note)}</div>` : ''}${r.refund_amount ? `<div>Refunded ${money(r.refund_amount, o.currency)} ${r.refund_to === 'card' ? 'to your card' : 'to your Kinan wallet'}</div>` : ''}</div>`).join('')}
    ${canAsk ? `<button class="btn ghost" id="retbtn">Request a return</button><p class="muted small">Within ${o.return_days || 14} days of delivery. See each shop’s return policy.</p>` : ''}
    <div id="retform"></div>`;
}

function shrink(file) {
  return new Promise((ok, bad) => { const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 900 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.75)); };
    img.onerror = () => bad(new Error('Could not read that image')); img.src = u; });
}

function wireReturn(o) {
  const b = $('#retbtn'); if (!b) return;
  b.onclick = () => {
    b.hidden = true; const photos = [];
    $('#retform').innerHTML = `<form class="panel stack" id="rtf"><h3>Request a return</h3>
      <div class="stack" style="gap:6px">${o.lines.map((l) => `<label class="check"><input type="checkbox" name="ln" value="${esc(l.line_no)}" ${o.lines.length === 1 ? 'checked' : ''}><span>${l.qty} × ${esc(l.title)}</span></label>`).join('')}</div>
      <label class="field">Reason<select name="reason" required><option value="">Choose…</option>${RETURN_REASONS.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
      <label class="field">Tell us what happened<textarea name="note" rows="3" maxlength="1000"></textarea></label>
      <div class="stack" style="gap:6px"><span class="small">Photos (optional, up to 3)</span><div class="row" id="rph"></div><label class="btn sm quiet" style="cursor:pointer;justify-self:start">Add photos<input type="file" accept="image/*" multiple hidden id="rpf"></label></div>
      <div class="error" id="rte"></div><button class="btn">Send request</button></form>`;
    const paint = () => { $('#rph').innerHTML = photos.map((p) => `<img src="${p}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:8px">`).join(''); };
    $('#rpf').onchange = async (e) => { for (const f of [...e.target.files].slice(0, 3 - photos.length)) { try { photos.push(await shrink(f)); } catch (err) { toast(err.message); } } paint(); };
    $('#rtf').onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      try { await api(`/api/buyer/orders/${o.id}/returns`, 'POST', { lines: $$('[name=ln]:checked').map((x) => x.value), reason: f.reason.value, note: f.note.value, photos }); toast('Return request sent'); orderDetail(o.id); }
      catch (err) { $('#rte').textContent = err.message; }
    };
  };
}

function trackSteps(t, orderId, number) { return K.journey(t, { key: number && orderId.slice(-8).toUpperCase() + ':' + number }); }

async function orderDetail(id) {
  if (!requireBuyer(`/orders/${id}`)) return;
  const o = await api(`/api/buyer/orders/${id}`);
  // paid by a redirect (bank app, 3-D Secure) lands here: report the purchase once (K.track ignores repeats)
  if (!['pending_payment', 'cancelled'].includes(o.status) && Date.now() - (o.created_at || 0) < 2 * 86400e3) K.track('purchase', { id: o.id, currency: String(o.currency || '').toUpperCase(), value: o.total });
  const [label, cls] = ORDER_STATUS[o.status] || [o.status_label, ''];
  const ended = ['cancelled', 'refunded'].includes(o.status);
  const a = o.shipping_address;
  const t = (label) => esc(KinanLang.t(label));
  const parcels = [...new Set([o.tracking?.number, ...(o.direct || []).flatMap((delivery) => delivery.tracking.map((tracking) => tracking.number))].filter(Boolean))];
  const canReport = !ended && o.status !== 'pending_payment';
  const reportButton = (number) => canReport && number
    ? `<button type="button" class="btn sm ghost" data-report-parcel="${esc(number)}">${t('Report a delivery problem')}</button>`
    : '';
  $('#view').innerHTML = `<div class="pagehead"><div><a class="back" href="#/orders">${ICONS.back} Orders</a><h1 style="margin-top:6px">Order ${esc(o.id.slice(-8).toUpperCase())}</h1><p class="muted">Placed ${date(o.created_at)}</p></div>${pill(label, cls)}</div>
    <div class="two"><div class="stack-lg">
      ${o.status === 'pending_payment' ? `<div class="panel row between"><span>This order is waiting for payment.</span><a class="btn" href="#/pay/${esc(o.id)}">Pay now</a></div>` : ''}
      ${orderMilestones(o.status,o.all_direct)}<div id="ordpush"></div>
      ${(() => { const per = cfg?.points?.per_unit || 0; const pts = Math.floor(Math.max(0, (o.subtotal || 0) - (o.discount || 0)) * per); if (!per || !pts || ['pending_payment', 'cancelled', 'refunded'].includes(o.status)) return ''; return o.status === 'delivered' ? `<div class="panel row"><span>★ ${KinanLang.t('This order earned you')} <b>${pts.toLocaleString()}</b> ${KinanLang.t('Kinan points')}</span><a class="btn ghost sm" href="#/points">${KinanLang.t('Your points')}</a></div>` : `<div class="panel row"><span>⏳ ${KinanLang.t('You will earn')} <b>${pts.toLocaleString()}</b> ${KinanLang.t('Kinan points when this order is delivered')}</span></div>`; })()}
      ${(o.direct || []).map((d) => `<div class="panel stack"><div class="row between"><h3>${o.all_direct ? 'Delivery' : 'Separate parcel'}</h3>${pill(d.label, ['AE_SHIPPED', 'AE_DELIVERED'].includes(d.status) ? 'ok' : 'warn')}</div>
        <div class="muted small">${d.items.map(esc).join(' · ')}</div>
        ${parcelRoute(d.track)}${d.tracking.length ? d.tracking.map((t) => `<div class="row between"><span><b>${esc(t.carrier || 'Tracking')}</b> · <code>${esc(t.number)}</code></span>${copyParcel(t.number)}${t.url ? `<a class="btn sm" href="${esc(t.url)}" target="_blank" rel="noopener">Track parcel</a>` : ''}${reportButton(t.number)}</div>`).join('') : '<div class="muted small">You’ll get a tracking number as soon as it ships.</div>'}${trackSteps(d.track, o.id, d.tracking[0]?.number)}</div>`).join('')}
      ${o.hold && !ended ? `<div class="panel stack"><div class="row between"><h3>Stored in our warehouse</h3>${pill('Stored', 'warn')}</div><p class="muted small">We keep it${o.hold_until ? ` free until ${date(o.hold_until, false)}` : ''} and ship it in one box with your other stored orders.</p><button class="btn" id="shipnow">Ship my stored orders now</button></div>` : ''}
      ${o.qc.requested && !o.qc.photos && !['cancelled', 'refunded'].includes(o.status) ? '<p class="panel muted">Photo inspection requested. We’ll notify you when the photos are ready.</p>' : ''}
      ${o.qc.photos ? `<div class="panel stack"><div class="row between"><h3>Photos from our warehouse</h3>${o.qc.review === 'approved' ? pill('You approved', 'ok') : o.qc.review === 'problem' ? pill('Problem reported', 'bad') : o.qc.review === 'resolved' ? pill('Resolved', 'ok') : pill('Please check', 'warn')}</div>
        <div class="qcg">${Array.from({ length: o.qc.photos }, (_, i) => `<a href="/api/buyer/orders/${esc(o.id)}/qc/${i}?v=${esc(o.qc.revision || '')}" target="_blank"><img src="/api/buyer/orders/${esc(o.id)}/qc/${i}?v=${esc(o.qc.revision || '')}" alt="Photo ${i + 1}" loading="lazy"></a>`).join('')}</div>
        ${o.qc.review === 'pending' && !['shipped', 'delivered'].includes(o.status) ? `<p class="muted small">Your items arrived and we checked them. Is everything right?</p><div class="row"><button class="btn" id="qcok">Looks good — ship it</button><button class="btn ghost" id="qcbad">Something is wrong</button></div><div id="qcf"></div>` : ''}
        ${o.qc.review === 'problem' ? `<p class="small">Thanks — Kinan support will contact you before we ship.${o.qc.note ? ` <span class="muted">“${esc(o.qc.note)}”</span>` : ''}</p>` : ''}</div>` : ''}
      ${o.shipping_due ? `<div class="panel row between warn"><span>Your parcel weighed more than estimated. Extra shipping: <b>${money(o.shipping_due, o.currency)}</b></span><button class="btn sm" id="paydue">Pay from wallet</button></div>` : ''}
      ${o.shipping_settled?.result === 'credited' ? `<div class="panel flat small">Your parcel weighed ${o.shipping_settled.actual_weight_kg} kg, less than estimated — we added ${money(-o.shipping_settled.diff, o.currency)} to your <a href="#/wallet">wallet</a>.</div>` : ''}
      ${o.tracking ? `<div class="panel stack"><h3>Tracking</h3>${parcelRoute(o.tracking.track)}<div class="row between"><span><b>${esc(o.tracking.carrier)}</b> · <code>${esc(o.tracking.number)}</code></span>${copyParcel(o.tracking.number)}${o.tracking.url ? `<a class="btn sm" href="${esc(o.tracking.url)}" target="_blank" rel="noopener">Track parcel</a>` : ''}${reportButton(o.tracking.number)}</div><div class="muted">Shipped ${date(o.tracking.shipped_at)}</div>${trackSteps(o.tracking.track, o.id, o.tracking.number)}</div>` : ''}
      <div class="panel">${o.lines.map((l) => `<div class="line">${l.image ? `${K.img(l.image, 120, 'alt=""')}` : '<div class="thumb"></div>'}<div><a href="#/p/${esc(l.listing_id)}" style="text-decoration:none;font-weight:600">${esc(l.title)}</a><div class="muted">${esc(variantLabel(l.props, ''))} · Qty ${l.qty}</div></div><b>${money(l.price * l.qty, o.currency)}</b></div>`).join('')}</div>
    </div>
    <aside class="stack">
      <div class="panel sum"><div><span>Subtotal</span><span>${money(o.subtotal, o.currency)}</span></div><div><span>Shipping</span><span>${money(o.shipping_fee, o.currency)}</span></div>${o.discount ? `<div><span>Discount${o.coupon_code ? ` <code>${esc(o.coupon_code)}</code>` : ''}</span><span class="amt pos">−${money(o.discount, o.currency)}</span></div>` : ''}${o.packaging_fee ? `<div><span>Extra protection</span><span>${money(o.packaging_fee, o.currency)}</span></div>` : ''}${o.packaging === 'no_boxes' ? '<div class="muted small">Product boxes removed to save weight</div>' : ''}<div class="total"><span>Total</span><span>${money(o.total, o.currency)}</span></div>${o.payment?.provider === 'wallet' ? '<div class="muted small">Paid from your Kinan wallet</div>' : ''}</div>
      <div class="panel stack small"><h3>Delivery address</h3><div>${esc(a.name)}<br>${esc(a.line1)}${a.line2 ? `, ${esc(a.line2)}` : ''}<br>${esc(a.city)} ${esc(a.postal_code)}<br>${esc(a.country)}<br>${esc(a.phone)}</div></div>
      ${o.status !== 'pending_payment' ? `<a class="btn ghost" href="/invoice/${esc(o.id)}.pdf" target="_blank" rel="noopener">Invoice (PDF)</a>` : ''}
      ${['pending_payment', 'paid'].includes(o.status) ? '<button class="btn danger" id="cancel">Cancel order</button>' : ''}
      ${canReport ? `<details class="panel stack" id="deliveryreport" data-no-tr><summary>${t('Report a delivery problem')}</summary>
        <form class="stack" id="deliveryreportform">
          ${parcels.length ? `<label class="field">${t('Parcel')}<select name="parcel"><option value="">${t('Entire order')}</option>${parcels.map((number) => `<option value="${esc(number)}">${esc(number)}</option>`).join('')}</select></label>` : ''}
          <label class="field">${t('Reason')}<select name="reason" required><option value="">${t('Choose…')}</option>
            ${['Parcel is late', 'Marked delivered but not received', 'Parcel arrived damaged', 'Other delivery problem'].map((reason) => `<option value="${esc(reason)}">${t(reason)}</option>`).join('')}
          </select></label>
          <label class="field">${t('Tell us what happened')}<textarea name="details" maxlength="1500" rows="3" required></textarea></label>
          <p role="status" id="deliveryreportstatus" hidden></p>
          <button type="submit" class="btn">${t('Send to Kinan support')}</button>
        </form></details>` : ''}
      ${o.status !== 'pending_payment' ? '<div class="panel stack" id="msgbox"></div>' : ''}
      ${cfg.whatsapp ? `<a class="btn ghost" href="https://wa.me/${esc(cfg.whatsapp)}?text=${encodeURIComponent(`Hello Kinan, about my order ${o.id.slice(-8).toUpperCase()}: `)}" target="_blank" rel="noopener">${WA} Help on WhatsApp</a>` : ''}
      ${o.status === 'delivered' ? '<div class="panel stack" id="revbox"></div>' : ''}
      ${returnsBox(o)}
      <div class="error" id="oe"></div>
    </aside></div>`;
  bindParcelCopy($('#view'));
  wireReturn(o);
  const paintMsgs = async () => {
    const box = $('#msgbox'); if (!box) return;
    const d = await api(`/api/buyer/orders/${o.id}/messages`).catch(() => null); if (!d) return;
    const who = [['kinan', 'Kinan support'], ...d.shops.map((s) => [s.id, s.name])];
    box.innerHTML = `<h3>Messages</h3>
      <div class="msgs">${d.messages.length ? d.messages.map((m) => `<div class="msg ${m.from === 'buyer' ? 'me' : ''}"><b>${esc(m.from === 'buyer' ? 'You' : m.name)}</b>${m.from === 'buyer' && who.length > 1 ? ` <span class="muted">→ ${esc((who.find(([k]) => k === m.thread) || [, ''])[1])}</span>` : ''}<div dir="auto">${esc(m.text)}</div><span class="muted">${date(m.at)}</span></div>`).join('') : '<p class="muted small">Questions about this order? Write to Kinan support or the shop.</p>'}</div>
      <form class="stack" id="msgf">${who.length > 1 ? `<select name="thread">${who.map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('')}</select>` : ''}
        <div class="row" style="gap:6px;flex-wrap:nowrap"><textarea name="text" rows="2" maxlength="2000" placeholder="Write a message" style="flex:1" required></textarea><button class="btn">Send</button></div></form>`;
    $('#msgf').onsubmit = async (e) => { e.preventDefault(); const f = e.target; try { await api(`/api/buyer/orders/${o.id}/messages`, 'POST', { thread: f.thread ? f.thread.value : 'kinan', text: f.text.value }); paintMsgs(); } catch (err) { toast(err.message); } };
  };
  paintMsgs();
  const report = $('#deliveryreportform');
  if (report) {
    const status = $('#deliveryreportstatus');
    const submit = report.querySelector('button[type="submit"]');
    $$('[data-report-parcel]').forEach((button) => {
      button.onclick = () => {
        report.closest('details').open = true;
        report.elements.parcel.value = button.dataset.reportParcel;
        report.elements.reason.focus();
      };
    });
    report.onsubmit = async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      const details = report.elements.details.value.trim();
      if (!details) { report.elements.details.focus(); return; }
      const reason = report.elements.reason.value;
      const parcel = report.elements.parcel?.value;
      const text = [reason, parcel && `Tracking: ${parcel}`, details].filter(Boolean).join('\n');
      submit.disabled = true;
      status.hidden = true;
      try {
        await api(`/api/buyer/orders/${o.id}/messages`, 'POST', { thread: 'kinan', text });
        report.reset();
        status.textContent = KinanLang.t('Report sent. Replies appear in Messages.');
        if (report.isConnected) paintMsgs();
      } catch (err) {
        status.textContent = err.message;
      } finally {
        status.hidden = false;
        submit.disabled = false;
      }
    };
  }
  if ($('#revbox')) api('/api/buyer/reviews').then((mine) => {
    const lines = o.lines.filter((l, i, arr) => arr.findIndex((x) => x.listing_id === l.listing_id) === i);
    const done = mine.filter((r) => r.order_id === o.id);
    const todo = lines.filter((l) => !done.some((r) => r.listing_id === l.listing_id));
    const ST = { pending: ['warn', 'Awaiting approval'], published: ['ok', 'Published'], rejected: ['bad', 'Not approved'], hidden: ['', 'Hidden'] };
    const doneHtml = done.map((r) => { const l = lines.find((x) => x.listing_id === r.listing_id); const st = ST[r.status] || ST.published;
      return `<div class="row between small" style="gap:6px"><span dir="auto">${esc(l ? l.title : '')} · ${'★'.repeat(r.rating)}</span><span class="pill ${st[0]}">${esc(KinanLang.t(st[1]))}</span></div>${r.reason ? `<div class="muted small" dir="auto">${esc(r.reason)}</div>` : ''}`; }).join('');
    if (!todo.length) { $('#revbox').innerHTML = `<h3>Your reviews</h3>${doneHtml}`; return; }
    $('#revbox').innerHTML = `<h3>Rate your items</h3>${doneHtml}${todo.map((l) => `<form class="stack" data-rev="${esc(l.listing_id)}" style="padding-top:8px;border-top:1px solid var(--line)"><b class="small" dir="auto">${esc(l.title)}</b>
      <div class="rate">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-n="${n}" aria-label="${n} stars">${STAR}</button>`).join('')}</div>
      <textarea name="text" rows="2" maxlength="1500" placeholder="What did you think? (optional)"></textarea>
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <label class="btn sm" style="cursor:pointer"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg> Take a photo<input type="file" accept="image/*" capture="environment" data-cam hidden></label>
        <label class="btn sm quiet" style="cursor:pointer">From gallery<input type="file" accept="image/*" multiple data-gal hidden></label>
      </div>
      <div class="row revthumbs" data-pc style="gap:6px"></div>
      <p class="muted small">Up to 3 photos. Your review and photos appear after Kinan checks them.</p>
      <button class="btn sm" style="justify-self:start">Send review</button></form>`).join('')}`;
    $$('[data-rev]').forEach((f) => {
      let rating = 0; const photos = []; const camera = [];
      f.querySelectorAll('[data-n]').forEach((b) => b.onclick = () => { rating = Number(b.dataset.n); f.querySelectorAll('[data-n]').forEach((x) => x.classList.toggle('on', Number(x.dataset.n) <= rating)); });
      const thumbs = () => { const box = f.querySelector('[data-pc]'); box.innerHTML = photos.map((p, i) => `<span style="position:relative"><img src="${p}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:8px">${camera[i] ? '<span class="pill ok" style="position:absolute;bottom:2px;inset-inline-start:2px;font-size:10px;padding:0 4px">live</span>' : ''}<button type="button" data-rm="${i}" aria-label="Remove photo" style="position:absolute;top:-6px;inset-inline-end:-6px;border:0;border-radius:999px;width:22px;height:22px;background:var(--ink);color:var(--paper);cursor:pointer">×</button></span>`).join('');
        box.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { const i = Number(b.dataset.rm); photos.splice(i, 1); camera.splice(i, 1); thumbs(); }); };
      const add = (live) => async (e) => { for (const file of [...e.target.files].slice(0, 3 - photos.length)) { try { photos.push(await shrink(file)); camera.push(live); } catch {} } e.target.value = ''; thumbs(); if (photos.length >= 3) toast('Up to 3 photos'); };
      f.querySelector('[data-cam]').onchange = add(true);
      f.querySelector('[data-gal]').onchange = add(false);
      f.onsubmit = async (e) => { e.preventDefault(); if (!rating) { toast('Choose 1 to 5 stars'); return; }
        const btn = f.querySelector('button:not([type])'); if (btn) btn.disabled = true;
        try { const rv = await api(`/api/buyer/orders/${o.id}/reviews`, 'POST', { listing_id: f.dataset.rev, rating, text: f.text.value, photos, camera });
          toast(rv.points_on_approval ? `${KinanLang.t('Thanks! Your review will appear after Kinan checks it.')} +${rv.points_on_approval} ${KinanLang.t('Kinan points when approved')}` : KinanLang.t('Thanks! Your review will appear after Kinan checks it.')); orderDetail(o.id); }
        catch (err) { if (btn) btn.disabled = false; toast(err.message); } };
    });
  }).catch(() => {});
  const sn = $('#shipnow'); if (sn) sn.onclick = async () => { sn.disabled = true; try { const r = await api('/api/buyer/ship-stored', 'POST'); toast(`${r.released} order(s) will ship together`); orderDetail(o.id); } catch (e) { toast(e.message); sn.disabled = false; } };
  // Not yet asked for notifications: offer them right here, when the shopper wants to know about this parcel
  if (K.inApp && o.status === 'delivered' && !localStorage.getItem('review.' + o.id)) {
    localStorage.setItem('review.' + o.id, '1');
    window.KinanNative.call('orderDelivered').catch(() => {});
  }
  if (!ended && o.status !== 'pending_payment' && pushStore.get('sessionStorage', pushOrderKey) === o.id) {
    offerOrderNotifications(o.id).catch(() => {});
  }
  if (!ended && !['delivered'].includes(o.status) && o.status !== 'pending_payment') K.pushState().then((st) => {
    const box = $('#ordpush'); if (!box || st !== 'off') return;
    box.innerHTML = `<div class="panel row between"><span>🔔 ${KinanLang.t('Get a notification when your order ships and arrives')}</span><button class="btn sm" id="ordpushbtn" type="button">${KinanLang.t('Turn on')}</button></div>`;
    $('#ordpushbtn').onclick = async (e) => { e.target.disabled = true; try { await K.enablePush('shop'); toast(KinanLang.t('Notifications are on')); box.innerHTML = ''; } catch (err) { toast(err.message); e.target.disabled = false; } };
  }).catch(() => {});
  const qok = $('#qcok'); if (qok) qok.onclick = async () => { qok.disabled = true; try { await api(`/api/buyer/orders/${o.id}/qc`, 'POST', { ok: true, revision: o.qc.revision }); toast('Thank you — we’ll ship it soon'); orderDetail(o.id); } catch (e) { toast(e.message); qok.disabled = false; } };
  const qbad = $('#qcbad'); if (qbad) qbad.onclick = () => {
    $('#qcf').innerHTML = `<form class="stack" id="qcff"><label class="field">What is wrong?<textarea name="note" rows="3" maxlength="500" required></textarea></label><button class="btn">Send to Kinan support</button></form>`;
    $('#qcff').onsubmit = async (e) => { e.preventDefault(); try { await api(`/api/buyer/orders/${o.id}/qc`, 'POST', { ok: false, revision: o.qc.revision, note: e.target.note.value }); toast('Sent — we will contact you'); orderDetail(o.id); } catch (err) { toast(err.message); } };
  };
  const pd = $('#paydue'); if (pd) pd.onclick = async () => { pd.disabled = true; try { await api(`/api/buyer/orders/${o.id}/pay-shipping-due`, 'POST'); toast('Paid'); orderDetail(o.id); } catch (e) { toast(e.message); pd.disabled = false; } };
  const c = $('#cancel');
  if (c) c.onclick = async () => { if (!confirm('Cancel this order? If you already paid, you will be refunded.')) return; c.disabled = true; try { await api(`/api/buyer/orders/${id}/cancel`, 'POST'); toast('Order cancelled'); orderDetail(id); } catch (e) { $('#oe').textContent = e.message; c.disabled = false; } };
}

export { ordersList, orderDetail, trackPage };
