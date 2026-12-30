/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan Shop route module "orders" — loaded on demand by core.js (lazyRoute). Shared helpers and state live in core.js
   as global script bindings; this file holds the route pages and the helpers only they use. Moved verbatim from shop.html. */
// ---------- router ----------
// ---------- public order tracking (reference + email, no sign-in) ----------
async function trackPage(refArg) {
  const v = $('#view');
  const ref0 = refArg ? decodeURIComponent(refArg) : '';
  const mine = me && me.role === 'buyer';
  v.innerHTML = `<div class="acct-page">${KinanUI.renderBand({ title: 'Track your order', desc: 'Enter the order reference from your confirmation email and the email you used to order.', art: 'van' })}
    <form class="panel stack track-form" id="tf" novalidate>
      <label class="field"><span>Order reference</span><input id="tref" name="ref" autocomplete="off" autocapitalize="characters" spellcheck="false" dir="ltr" placeholder="e.g. 1A2B3C4D" value="${esc(ref0)}" required aria-describedby="tref-h"><small class="muted" id="tref-h">The 8 characters after “Order” in your email.</small></label>
      <label class="field"><span>Email</span><input id="tmail" name="email" type="email" autocomplete="email" dir="ltr" required value="${mine ? esc(me.email || '') : ''}"></label>
      <p class="error" id="terr" role="alert" hidden></p>
      <div class="row"><button class="btn" id="tgo">Track order</button>${mine ? '<a class="btn ghost" href="#/orders">My orders</a>' : '<a class="btn ghost" href="#/signin/orders">Sign in to see all orders</a>'}</div>
    </form>
    <div id="tres" aria-live="polite"></div></div>`;
  const form = $('#tf'); const err = $('#terr'); const res = $('#tres'); const go = $('#tgo');
  form.onsubmit = async (ev) => {
    ev.preventDefault(); err.hidden = true;
    const ref = $('#tref').value.trim(); const email = $('#tmail').value.trim();
    if (!ref || !email || !/@/.test(email)) { err.textContent = KinanLang.t('Enter both the order reference and your email.'); err.hidden = false; (ref ? $('#tmail') : $('#tref')).focus(); return; }
    go.disabled = true; go.textContent = KinanLang.t('Checking…'); res.innerHTML = '';
    try {
      const t = await api('/api/track', 'POST', { ref, email });
      res.innerHTML = trackResult(t);
      history.replaceState(null, '', `#/track/${encodeURIComponent(t.ref)}`);
      res.querySelector('h2')?.focus();
    } catch (e) { err.textContent = e.message; err.hidden = false; }
    finally { go.disabled = false; go.textContent = KinanLang.t('Track order'); }
  };
}

function trackResult(t) {
  const cls = ['delivered'].includes(t.status) ? 'ok' : ['attention', 'cancelled', 'refunded'].includes(t.status) ? 'bad' : 'warn';
  const parcel = (p) => `<div class="panel stack" style="gap:6px"><div class="row between"><b>${esc(KinanLang.t(p.label))}</b><span class="muted small">${p.items} ${esc(KinanLang.t(p.items === 1 ? 'item' : 'items'))}</span></div>
    ${parcelCard({ carrier: p.carrier, number: p.number, url: p.url, track: p.track, shipped_at: p.shipped_at, days: p.days, from: p.kind === 'consolidated' ? KinanLang.t('Our warehouse') : '' })}</div>`;
  return `<section class="stack" style="max-width:720px;margin-top:16px">
    <div class="panel stack" style="gap:8px"><div class="row between"><h2 tabindex="-1">${esc(KinanLang.t('Order'))} <bdi dir="ltr">${esc(t.ref)}</bdi></h2>${pill(t.status_label, cls)}</div>
      <p class="muted small">${esc(KinanLang.t('Placed'))} ${date(t.placed_at)} · ${t.items} ${esc(KinanLang.t(t.items === 1 ? 'item' : 'items'))}</p>
      <div class="nextstep"><div><b>${esc(KinanLang.t('What happens next'))}</b><div class="small">${esc(KinanLang.t(t.next))}</div></div></div>
      ${K.stages(t.status, t.timeline, KinanUI.renderArt)}
      <ul class="small" style="margin:0;padding:0;list-style:none">${t.lines.map((l) => `<li><bdi>${esc(l.title)}</bdi> × ${l.qty}</li>`).join('')}</ul></div>
    ${t.parcels.map(parcel).join('') || `<p class="muted small">${esc(KinanLang.t('No parcel has left yet.'))}</p>`}
    ${t.timeline.length ? `<details class="panel"><summary><b>${esc(KinanLang.t('Order history'))}</b></summary><ul class="jrny-ev">${t.timeline.slice().reverse().map((x) => `<li><b>${esc(KinanLang.t(x.event))}</b><small>${date(x.at)}</small></li>`).join('')}</ul></details>` : ''}
  </section>`;
}

async function ordersList() {
  if (!requireBuyer('/orders')) return;
  const v = $('#view'); v.innerHTML = KinanUI.renderPageHead({ title: 'Your orders' }) + '<div class="skeleton" style="height:160px"></div>';
  const list = await api('/api/buyer/orders');
  const HIDEABLE = ['delivered', 'cancelled', 'refunded'];
  const canHide = list.some((o) => HIDEABLE.includes(o.status));
  v.innerHTML = `${KinanUI.renderPageHead({ title: 'Your orders', actionsHtml: canHide ? '<button class="btn ghost sm" id="osel" type="button">Select</button>' : '' })}${list.length ? `<div class="panel" id="olist">${list.map((o) => {
    const [label, cls] = ORDER_STATUS[o.status] || [o.status_label, ''];
    const first = o.lines[0] || {}; const more = o.lines.length - 1;
    const pic = o.lines.map((l) => l.image).find(Boolean);
    return `<a class="orderrow olist" href="#/orders/${esc(o.id)}" data-oid="${esc(o.id)}" data-hide="${HIDEABLE.includes(o.status) ? 1 : 0}">
      <span class="ocheck"><input type="checkbox" tabindex="-1" aria-label="Select order" ${HIDEABLE.includes(o.status) ? '' : 'disabled'}></span>
      <span class="othumb">${pic ? K.img(pic, 120, 'alt="" loading="lazy"') : ''}</span>
      <div style="min-width:0"><div class="otitle" data-no-tr>${esc(first.title || '')}${more > 0 ? ` <span class="muted small">+${more}</span>` : ''}</div><div class="muted oref"><span data-no-tr>#${esc(o.id.slice(-8).toUpperCase())}</span> · ${date(o.created_at, false)} · ${o.lines.reduce((a, l) => a + l.qty, 0)} item(s)</div><div class="ostate">${pill(label, cls)}${o.hold ? pill('Stored', 'warn') : ''}</div></div>
      <b class="num">${money(o.total, o.currency)}</b></a>`; }).join('')}</div>
    <div class="oselbar" id="oselbar" hidden><label class="row" style="gap:8px;align-items:center"><input type="checkbox" id="oall" style="width:20px;height:20px;accent-color:var(--jade)"><span>Select all</span></label><span class="muted small" id="ocount" data-no-tr></span><span class="row" style="gap:8px"><button class="btn ghost sm" id="ocancel" type="button">Cancel</button><button class="btn sm" id="odel" type="button" disabled>Delete</button></span></div>`
    : KinanUI.renderEmpty({ art: 'parcel', title: 'No orders yet', desc: 'When you place an order, you can follow it here.', actionsHtml: '<a class="btn" href="#/">Start shopping</a>' })}`;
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

// ---------- parcel card: route panel, progress strip, carrier row, latest update, history, address ----------
// Schematic only: KINAN has no coordinates for carrier scans, so the panel draws the route, not a real map, and
// loads nothing from a map host (no visitor IP leaves the site). Progress comes from the carrier stage.
const PC_STATE = {
  0: ['Preparing to ship', 6, 'wait'], 1: ['Preparing to ship', 6, 'wait'], 2: ['Preparing to ship', 6, 'wait'], 3: ['Preparing to ship', 8, 'wait'],
  4: ['Collected by carrier', 18, 'go'], 5: ['In transit', 45, 'go'], 6: ['Arrived in your country', 66, 'go'], 7: ['At customs', 72, 'go'],
  8: ['Cleared customs', 78, 'go'], 9: ['With your local post', 84, 'go'], 10: ['Out for delivery today', 93, 'go'], 11: ['Ready to pick up', 96, 'go'],
  12: ['Delivered', 100, 'done'], 13: ['Delivery attempt failed', 93, 'bad'], 14: ['Returning to sender', 50, 'bad'], 90: ['Waiting for the local carrier', 70, 'go']
};
// The next milestone the customer is waiting for, by stage
const pcNext = (s) => s < 5 ? 'Leaves the origin country' : s < 6 ? 'Arrives in your country' : s < 10 || s === 90 ? 'Out for delivery' : s < 12 ? 'Delivered' : '';
const PC_O = [64, 114]; const PC_C = [180, 22]; const PC_D = [296, 62]; // route curve in the 360×160 panel
function pcPoint(frac) {
  // walk the quadratic curve by length so the vehicle sits where the coloured line ends
  const at = (t) => [0, 1].map((k) => (1 - t) ** 2 * PC_O[k] + 2 * (1 - t) * t * PC_C[k] + t * t * PC_D[k]);
  const pts = Array.from({ length: 41 }, (_, i) => at(i / 40)); const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const want = len[40] * Math.min(1, Math.max(0, frac)); let i = 1; while (i < 40 && len[i] < want) i++;
  const f = (want - len[i - 1]) / ((len[i] - len[i - 1]) || 1);
  return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
}
const pcShortDate = (d) => new Date(d).toLocaleDateString(KinanLang.lang === 'en' ? undefined : KinanLang.locale, { day: 'numeric', month: 'short' });
/** p: { carrier, number, url, track: { stage, events }, shipped_at?, days? ('7–12'), from?, to?, address?, extra? (html), key } */
function parcelCard(p) {
  const t = (x) => esc(KinanLang.t(x));
  const tr = p.track || null; const ev = (tr && tr.events) || [];
  const stage = tr ? Number(tr.stage) || 0 : 0;
  const [head, pct, mood] = tr ? (PC_STATE[stage] || PC_STATE[0]) : ['Waiting for the first carrier scan', 4, 'wait'];
  const latest = ev[0] || null; const placed = ev.find((e) => e.place);
  const first = [...ev].reverse().find((e) => e.place);
  // Expected delivery: shipping date + the quoted transit days, only while the parcel is still travelling
  let eta = '';
  const days = String(p.days || '').match(/(\d+)\D+(\d+)|^(\d+)$/);
  if (mood === 'done') eta = `${KinanLang.t('Delivered')} ${latest && latest.at ? pcShortDate(String(latest.at).replace(' ', 'T')) : ''}`.trim();
  else if (stage === 10) eta = KinanLang.t('Arriving today');
  else if (mood !== 'bad' && p.shipped_at && days) {
    const lo = Number(days[1] || days[3]); const hi = Number(days[2] || days[3]); const day = 86400e3; const s = Number(new Date(p.shipped_at));
    if (s + hi * day > Date.now()) eta = `${KinanLang.t('Expected')} ${pcShortDate(Math.max(s + lo * day, Date.now()))}${hi > lo ? ' – ' + pcShortDate(s + hi * day) : ''}`;
  }
  const [mx, my] = pcPoint(pct / 100);
  const air = stage < 6 || stage === 14;
  const icon = air
    ? '<path d="M21 10.5h-5l-5-7H8.5l3 7H6l-2-2H2l1.5 3.5L2 15.5h2l2-2h5.5l-3 7H11l5-7h5a1.5 1.5 0 0 0 0-3Z" fill="currentColor"/>'
    : '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 16V7a2 2 0 0 1 2-2h9v12H8m5-9h4l5 5v4h-3m-4 0h-2"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></g>';
  const curve = `M${PC_O} Q${PC_C} ${PC_D}`;
  const pos = (x, y, lo = 0, hi = 100) => `inset-inline-start:${Math.min(hi, Math.max(lo, x / 360 * 100)).toFixed(1)}%;top:${(y / 160 * 100).toFixed(1)}%`;
  // the bubble sits under the vehicle near the top of the curve and stays inside the panel near its edges
  const below = my < 92; const bx = Math.min(74, Math.max(26, mx / 360 * 100)); const free = Math.abs(bx - mx / 360 * 100) > 0.5;
  const fromLabel = p.from || (first && first.place) || KinanLang.t('Sender');
  const toLabel = p.to || KinanLang.t('You');
  const map = `<div class="pc-map" role="img" aria-label="${t(head)}${eta ? ' · ' + esc(eta) : ''}">
      <svg viewBox="0 0 360 160" preserveAspectRatio="none" aria-hidden="true">
        <defs><pattern id="pcdots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1"/></pattern></defs>
        <rect class="pc-grid" width="360" height="160" fill="url(#pcdots)"/>
        <path class="pc-land" d="M-10 96c40-30 92-34 120-12s70 24 96 2 58-60 98-46 56 8 70-6v140H-10Z"/>
        <path class="pc-land b" d="M150 18c22-12 54-10 70 4s-8 30-34 30-52-22-36-34Z"/>
        <path class="pc-route" d="${curve}"/>
        <path class="pc-done" d="${curve}" pathLength="100" stroke-dasharray="${pct} 100"/>
        <circle class="pc-pin" cx="${PC_O[0]}" cy="${PC_O[1]}" r="6"/><circle class="pc-pin end" cx="${PC_D[0]}" cy="${PC_D[1]}" r="7"/>
      </svg>
      <span class="pc-tag from" style="${pos(PC_O[0], PC_O[1] + 22, 16, 84)}"><bdi>${esc(fromLabel)}</bdi></span>
      <span class="pc-tag to" style="${pos(PC_D[0], PC_D[1] + 24, 16, 84)}"><bdi>${esc(toLabel)}</bdi></span>
      <span class="pc-veh" style="${pos(mx, my)}" aria-hidden="true"><svg viewBox="0 0 24 24">${icon}</svg></span>
      <span class="pc-bubble${below ? ' below' : ''}${free ? ' free' : ''}" style="${pos(bx * 3.6, my)}">${t(head)}${eta ? `<small>${esc(eta)}</small>` : ''}</span>
    </div>`;
  const next = pcNext(stage);
  const strip = tr && mood !== 'done' ? `<div class="pc-strip">
      <div class="pc-stop"><small>${t('Last stop')}</small><b dir="auto">${esc((placed && placed.place) || (latest && latest.text) || KinanLang.t(head))}</b></div>
      <div class="pc-bar" style="--p:${pct}%" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${t('Parcel progress')}"><i></i><span class="pc-van"><svg viewBox="0 0 24 24">${icon}</svg></span></div>
      <div class="pc-stop end"><small>${t('Next')}</small><b>${next ? t(next) : '—'}</b></div>
      <p class="pc-pct">${t('About')} <b>${pct}%</b> ${t('of the way')}${eta && mood === 'go' ? ` · <b>${esc(eta)}</b>` : ''}</p>
    </div>` : '';
  const initials = String(p.carrier || 'KN').replace(/[^A-Za-z0-9\u0600-\u06FF ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'KN';
  const carrier = p.number ? `<div class="pc-carrier"><span class="pc-logo" aria-hidden="true">${esc(initials)}</span>
      <div class="pc-cnum"><span>${esc(p.carrier || KinanLang.t('Carrier'))}</span><bdi dir="ltr">${esc(p.number)}</bdi></div>
      <button type="button" class="btn sm ghost" data-copy="${esc(p.number)}">${t('Copy')}</button>${p.url ? `<a class="btn sm ghost" href="${esc(p.url)}" target="_blank" rel="noopener">${t('Carrier site')}</a>` : ''}${p.extra || ''}</div>`
    : `<div class="pc-carrier muted small">${t('You’ll get a tracking number as soon as it ships.')}</div>`;
  const row = (e) => `<li><b dir="auto">${esc(KinanLang.t(e.text || ''))}</b>${e.place ? `<span dir="auto"> · ${esc(e.place)}</span>` : ''}<small dir="ltr">${esc(e.at || '')}</small></li>`;
  const now = latest ? `<div class="pc-now ${mood}"><div class="pc-nowhead"><b>${t(head)}</b><time dir="ltr">${esc(latest.at || '')}</time></div>
      <p dir="auto">${esc(KinanLang.t(latest.text || ''))}${latest.place ? ` · <span>${esc(latest.place)}</span>` : ''}</p>
      ${ev.length > 1 ? `<details class="pc-more"><summary>${t('See all updates')} (${ev.length})</summary><ol class="pc-tl">${ev.map(row).join('')}</ol></details>` : ''}</div>` : '';
  const a = p.address;
  const addr = a && !a.redacted ? `<div class="pc-addr"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/></svg>
      <div><b>${t('Deliver to')}</b> <span dir="auto">${esc([a.line1, a.city, a.country].filter(Boolean).join(', '))}</span>
      <small dir="auto">${esc(a.name || '')}${a.phone ? ` · <bdi dir="ltr">${esc(String(a.phone).replace(/\d(?=(?:\D*\d){4})/g, '•'))}</bdi>` : ''}</small></div></div>` : '';
  return `<section class="pcard ${mood}" data-stage="${stage}">${map}${strip}${carrier}${now}${addr}</section>`;
}
// one listener for every Copy button the cards render
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('.pcard [data-copy]'); if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); toast(KinanLang.t('Tracking number copied')); } catch { prompt(KinanLang.t('Copy'), b.dataset.copy); }
});


// ---------- order status card: what is happening now, what comes next, when it should arrive ----------
const HERO = {
  pending_payment: ['Waiting for your payment', 'Pay to confirm this order. Nothing is bought until the payment goes through.', 'warn'],
  paid: ['We’re buying your items', 'Kinan is ordering your items from the shop. Next, they travel to our warehouse.', 'go'],
  procuring: ['We’re buying your items', 'Kinan is ordering your items from the shop. Next, they travel to our warehouse.', 'go'],
  awaiting_parcels: ['On the way to our warehouse', 'Your items are travelling to our warehouse, where we check and pack them for you.', 'go'],
  ready_to_ship: ['Packed and ready to ship', 'Your order is packed. It leaves our warehouse soon and you’ll get a tracking number.', 'go'],
  shipped: ['On its way to you', 'Your parcel has left our warehouse. Follow it below.', 'go'],
  delivered: ['Delivered', 'Enjoy your order. You can rate your items below.', 'done'],
  cancelled: ['Order cancelled', 'If you paid, the money goes back to your payment method.', 'bad'],
  refunded: ['Refunded', 'Your money went back to your payment method.', 'bad'],
  attention: ['We’re checking your order', 'Kinan support is looking into it and will message you here.', 'warn']
};
const heroDay = (ms) => new Date(ms).toLocaleDateString(KinanLang.locale || 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
/** Delivery estimate: from the shipping date once shipped, otherwise the quoted transit time. */
function heroEta(o) {
  const m = String(o.shipping_days || '').match(/(\d+)\D+(\d+)|^(\d+)$/);
  if (!m || ['delivered', 'cancelled', 'refunded', 'pending_payment'].includes(o.status)) return '';
  const lo = Number(m[1] || m[3]); const hi = Number(m[2] || m[3]); const day = 86400e3;
  const shipped = o.tracking && Number(new Date(o.tracking.shipped_at));
  if (shipped) {
    if (shipped + hi * day < Date.now()) return '';
    return `${KinanLang.t('Expected delivery')}: <b>${esc(heroDay(Math.max(shipped + lo * day, Date.now())))}${hi > lo ? ` – ${esc(heroDay(shipped + hi * day))}` : ''}</b>`;
  }
  return `${KinanLang.t('Delivery time after shipping')}: <b><bdi dir="ltr">${lo}${hi > lo ? `–${hi}` : ''}</bdi> ${esc(KinanLang.t('days'))}</b>`;
}
const HERO_ICON = {
  go: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  done: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>',
  warn: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
  bad: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>'
};
// The object of the status card; problems and endings without one keep their drawn icon.
const HERO_ART = { pending_payment: 'pay', paid: 'cart', procuring: 'cart', awaiting_parcels: 'pack', ready_to_ship: 'parcel', shipped: 'van', delivered: 'door', refunded: 'wallet', attention: 'support' };
function orderHero(o) {
  const t = (x) => esc(KinanLang.t(x));
  const [title, text, mood] = HERO[o.status] || [o.status_label || 'Order', '', 'go'];
  // Phones show no stages, so a finished order tells its delivery date here
  const arrived = o.status === 'delivered' ? K.stageStates(o.status, o.timeline).pop()?.at : null;
  const eta = arrived ? `${t('Delivered')}: <b>${esc(heroDay(arrived))}</b>` : heroEta(o);
  const stages = K.stages(o.status, o.timeline, KinanUI.renderArt);
  const picture = KinanUI.renderArt(HERO_ART[o.status]);
  return `<section class="ordhero ${mood}" aria-labelledby="ordherot">
    <div class="ordhero-top">${picture || `<span class="ordhero-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${HERO_ICON[mood]}</svg></span>`}
      <div class="ordhero-txt"><h2 id="ordherot">${t(title)}</h2>${text ? `<p>${t(text)}</p>` : ''}${eta ? `<p class="ordhero-eta">${eta}</p>` : ''}</div>
      ${o.status === 'pending_payment' ? `<a class="btn" href="#/pay/${esc(o.id)}">${t('Pay now')}</a>` : ''}</div>
    ${stages ? `<div class="ordhero-stg">${stages}</div>` : ''}
  </section>`;
}

// ---------- shipment and customs: what the total covers, and what customs may still ask for ----------
// The figures come from the order as checkout stored them (services/importSummary.js); nothing is calculated here.
const COVER = {
  all: ['Nothing to pay on delivery', 'Import duty and taxes are in your total.', 'ok'],
  part: ['Import charges are covered for some items', 'Customs may ask you to pay for the items marked below.', 'warn'],
  none: ['Import charges are not included', 'Customs in your country may ask you to pay duty or tax on delivery.', 'warn'],
  unknown: ['We can’t confirm the import charges', 'This order has no full record of them. Ask us if customs contacts you.', 'warn'],
  kinan: ['Nothing to pay on delivery', 'Kinan covers the import duty and taxes on this order.', 'ok'],
  due: ['Customs will ask you to pay on delivery', 'Import duty and tax for the items marked below are paid by you.', 'warn']
};
/** What the courier's terms say (set by the warehouse when the box leaves) comes before what checkout knew. */
const coverText = (c) => COVER[c.payer === 'customer' ? 'due' : c.payer === 'kinan' && c.cover === 'all' ? 'kinan' : c.cover];
let askSupport = ''; // the order whose message box opens next
const customsLink = (o) => (o.customs ? `<a class="cu-link ${coverText(o.customs)[2]}" href="#/orders/${esc(o.id)}/customs"><span><b>${esc(KinanLang.t('Shipment and customs'))}</b><small>${esc(KinanLang.t(coverText(o.customs)[0]))}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a>` : '');

async function customsPage(id) {
  if (!requireBuyer(`/orders/${id}/customs`)) return;
  const o = await api(`/api/buyer/orders/${id}`);
  if (!o.customs) { location.replace(`#/orders/${encodeURIComponent(o.id)}`); return; } // cancelled or refunded: nothing to show
  const t = (x) => esc(KinanLang.t(x)); const c = o.customs; const paid = c.paid; const unpaid = o.status === 'pending_payment';
  const [title, text, mood] = coverText(c);
  const row = (label, amount) => (amount > 0 ? `<div><span>${t(label)}</span><span class="num">${money(amount, o.currency)}</span></div>` : '');
  const covered = new Map(c.lines.map((l) => [l.line_no, l.payer || l.covered]));
  const mark = (l) => { const v = covered.get(l.line_no); return v === 'kinan' ? pill('Kinan pays', 'ok') : v === 'customer' ? pill('You pay', 'warn') : v === true ? pill('Included', 'ok') : v === false ? pill('May be charged', 'warn') : pill('Not recorded', ''); };
  const a = o.shipping_address; const kg = Number(o.shipping_settled?.actual_weight_kg) || 0;
  const parcels = [o.tracking, ...(o.direct || []).flatMap((d) => d.tracking)].filter((x) => x && x.number);
  const place = a && !a.redacted ? [a.city, a.country].filter(Boolean).join(', ') : '';
  const facts = `${place ? `<div><dt>${t('Deliver to')}</dt><dd dir="auto">${esc(place)}</dd></div>` : ''}${kg ? `<div><dt>${t('Weight')}</dt><dd><bdi dir="ltr">${kg} kg</bdi></dd></div>` : ''}
    ${parcels.map((x) => `<div><dt>${t('Tracking number')}</dt><dd><bdi dir="ltr">${esc(x.number)}</bdi></dd></div>`).join('')}`;
  $('#view').innerHTML = `<div class="cu-page"><div class="pagehead ordhead"><div><a class="back" href="#/orders/${esc(o.id)}">${ICONS.back} ${t('Order')} <bdi dir="ltr">${esc(o.id.slice(-8).toUpperCase())}</bdi></a><h1>${t('Shipment and customs')}</h1></div></div>
    <section class="panel cu-hero ${mood}">${KinanUI.renderArt('parcel') || ''}<div><h2>${t(title)}</h2><p>${t(text)}</p></div></section>
    <section class="panel stack" aria-labelledby="cu-paid"><h2 id="cu-paid">${t(unpaid ? 'What you pay' : 'What you paid')}</h2>
      <div class="sum">${paid ? row('Products and delivery', paid.goods) + row('Import duty', paid.duty) + row('Customs handling fee', paid.handling) + row('VAT / tax', paid.tax) + row('Import duty & handling', paid.import_fee) : ''}
        <div class="total"><span>${t('Total')}</span><span class="num">${money(o.total, o.currency)}</span></div></div>
      ${paid ? `<p class="muted small">${t(c.estimated ? 'Estimated for your country when you ordered. This is not a VAT invoice.' : 'Worked out when you ordered. This is not a VAT invoice.')}</p>` : ''}</section>
    <section class="panel stack" aria-labelledby="cu-items"><h2 id="cu-items">${t('Import charges by item')}</h2>
      <ul class="cu-items">${o.lines.map((l) => `<li>${l.image ? K.img(l.image, 120, 'alt=""') : '<span class="thumb"></span>'}<span class="cu-t"><b dir="auto">${esc(l.title)}</b><small>${t('Qty')} ${l.qty}</small></span>${mark(l)}</li>`).join('')}</ul></section>
    ${facts.trim() ? `<section class="panel stack" aria-labelledby="cu-facts"><h2 id="cu-facts">${t('Shipment details')}</h2><dl class="cu-facts">${facts}</dl></section>` : ''}
    ${unpaid ? '' : `<section class="panel stack"><h2>${t('Did someone ask you to pay?')}</h2><p>${c.payer === 'customer' ? t('Check that the tracking number is yours. If you are not sure, write to us before you pay.') : t('Don’t pay yet. Write to us and we’ll check it for you.')}</p><a class="btn" id="cu-ask" href="#/orders/${esc(o.id)}">${t('Write to Kinan support')}</a></section>`}</div>`;
  const ask = $('#cu-ask'); if (ask) ask.onclick = () => { askSupport = o.id; };
}

async function orderDetail(id) {
  if (!requireBuyer(`/orders/${id}`)) return;
  const o = await api(`/api/buyer/orders/${id}`);
  // paid by a redirect (bank app, 3-D Secure) lands here: report the purchase once (K.track ignores repeats)
  if (!['pending_payment', 'cancelled'].includes(o.status) && Date.now() - (o.created_at || 0) < 2 * 86400e3) K.track('purchase', { id: o.id, currency: String(o.currency || '').toUpperCase(), value: o.total });
  const ended = ['cancelled', 'refunded'].includes(o.status);
  const a = o.shipping_address;
  const t = (label) => esc(KinanLang.t(label));
  const parcels = [...new Set([o.tracking?.number, ...(o.direct || []).flatMap((delivery) => delivery.tracking.map((tracking) => tracking.number))].filter(Boolean))];
  const canReport = !ended && o.status !== 'pending_payment';
  const reportButton = (number) => canReport && number && parcels.length > 1 // one parcel: the button under “Need help?” is enough
    ? `<button type="button" class="btn sm ghost" data-report-parcel="${esc(number)}">${t('Report a delivery problem')}</button>`
    : '';
  const count = o.lines.reduce((n, l) => n + (Number(l.qty) || 0), 0);
  const ref = o.id.slice(-8).toUpperCase();
  // Reading order: status, anything that needs the customer, then the parcel or the items (whichever matters now), then the rest
  const single = o.all_direct && (o.direct || []).length === 1;
  const parcelHtml = `${(o.direct || []).map((d) => `<div class="panel stack"><div class="row between"><h3>${o.all_direct ? 'Delivery' : 'Separate parcel'}</h3>${single ? '' : pill(d.label, ['AE_SHIPPED', 'AE_DELIVERED'].includes(d.status) ? 'ok' : 'warn')}</div>
        ${single ? '' : `<div class="muted small">${d.items.map(esc).join(' · ')}</div>`}
        ${(d.tracking.length ? d.tracking : [{}]).map((x, i) => parcelCard({ ...x, track: i === 0 ? d.track : null, to: a?.city, extra: reportButton(x.number) })).join('')}</div>`).join('')}
      ${o.tracking ? `<div class="panel stack"><div class="row between"><h3>Tracking</h3><span class="muted small">Shipped ${date(o.tracking.shipped_at)}</span></div>${parcelCard({ ...o.tracking, days: o.shipping_days, from: KinanLang.t('Our warehouse'), to: a?.city, extra: reportButton(o.tracking.number) })}</div>` : ''}`;
  const itemsHtml = `<section class="panel ordbox ordcol-items" aria-labelledby="orditems"><h3 id="orditems">${t('Items')} <span class="muted">(${count})</span></h3>
        <div class="orditems">${o.lines.map((l) => { const v = variantLabel(l.props, ''); return `<div class="line">${l.image ? `${K.img(l.image, 120, 'alt=""')}` : '<div class="thumb"></div>'}<div><a href="#/p/${esc(l.listing_id)}" class="ordtitle" dir="auto">${esc(l.title)}</a><div class="muted small">${v ? `<span dir="auto">${esc(v)}</span> · ` : ''}${t('Qty')} <span class="num">${l.qty}</span>${l.qty > 1 ? ` × <span class="num">${money(l.price, o.currency)}</span>` : ''}</div></div><b class="num">${money(l.price * l.qty, o.currency)}</b></div>`; }).join('')}</div>
      <div class="sum ordsum"><div><span>Subtotal</span><span>${money(o.subtotal, o.currency)}</span></div><div><span>Shipping</span><span>${money(o.shipping_fee, o.currency)}</span></div>${o.discount ? `<div><span>Discount${o.coupon_code ? ` <code>${esc(o.coupon_code)}</code>` : ''}</span><span class="amt pos">−${money(o.discount, o.currency)}</span></div>` : ''}${o.packaging_fee ? `<div><span>Extra protection</span><span>${money(o.packaging_fee, o.currency)}</span></div>` : ''}${o.packaging === 'no_boxes' ? '<div class="muted small">Product boxes removed to save weight</div>' : ''}<div class="total"><span>Total</span><span>${money(o.total, o.currency)}</span></div>${o.payment?.provider === 'wallet' ? '<div class="muted small">Paid from your Kinan wallet</div>' : ''}</div>
      ${customsLink(o)}
      </section>`;
  const reviewHtml = o.status === 'delivered' ? '<div class="panel stack" id="revbox"></div>' : '';
  $('#view').innerHTML = `<div class="pagehead ordhead"><div><a class="back" href="#/orders">${ICONS.back} ${t('Orders')}</a><h1>${t('Order')} <bdi dir="ltr">${esc(ref)}</bdi></h1>
      <p class="muted">${t('Placed')} ${date(o.created_at)} · ${count} ${t(count === 1 ? 'item' : 'items')} · <b class="num">${money(o.total, o.currency)}</b></p></div></div>
    ${orderHero(o)}
    <div class="ordcols">
      <div class="ordcol ordcol-main">
      ${o.hold && !ended ? `<div class="panel stack"><div class="row between"><h3>Stored in our warehouse</h3>${pill('Stored', 'warn')}</div><p class="muted small">We keep it${o.hold_until ? ` free until ${date(o.hold_until, false)}` : ''} and ship it in one box with your other stored orders.</p><button class="btn" id="shipnow">Ship my stored orders now</button></div>` : ''}
      ${o.qc.requested && !o.qc.photos && !['cancelled', 'refunded'].includes(o.status) ? '<p class="panel muted">Photo inspection requested. We’ll notify you when the photos are ready.</p>' : ''}
      ${o.qc.photos ? `<div class="panel stack"><div class="row between"><h3>Photos from our warehouse</h3>${o.qc.review === 'approved' ? pill('You approved', 'ok') : o.qc.review === 'problem' ? pill('Problem reported', 'bad') : o.qc.review === 'resolved' ? pill('Resolved', 'ok') : pill('Please check', 'warn')}</div>
        <div class="qcg">${Array.from({ length: o.qc.photos }, (_, i) => `<a href="/api/buyer/orders/${esc(o.id)}/qc/${i}?v=${esc(o.qc.revision || '')}" target="_blank"><img src="/api/buyer/orders/${esc(o.id)}/qc/${i}?v=${esc(o.qc.revision || '')}" alt="Photo ${i + 1}" loading="lazy"></a>`).join('')}</div>
        ${o.qc.review === 'pending' && !['shipped', 'delivered'].includes(o.status) ? `<p class="muted small">Your items arrived and we checked them. Is everything right?</p><div class="row"><button class="btn" id="qcok">Looks good — ship it</button><button class="btn ghost" id="qcbad">Something is wrong</button></div><div id="qcf"></div>` : ''}
        ${o.qc.review === 'problem' ? `<p class="small">Thanks — Kinan support will contact you before we ship.${o.qc.note ? ` <span class="muted">“${esc(o.qc.note)}”</span>` : ''}</p>` : ''}</div>` : ''}
      ${o.shipping_due ? `<div class="panel row between warn"><span>Your parcel weighed more than estimated. Extra shipping: <b>${money(o.shipping_due, o.currency)}</b></span><button class="btn sm" id="paydue">Pay from wallet</button></div>` : ''}
      ${o.shipping_settled?.result === 'credited' ? `<div class="panel flat small">Your parcel weighed ${o.shipping_settled.actual_weight_kg} kg, less than estimated — we added ${money(-o.shipping_settled.diff, o.currency)} to your <a href="#/wallet">wallet</a>.</div>` : ''}
      ${o.status === 'shipped' ? parcelHtml + itemsHtml : itemsHtml + reviewHtml + parcelHtml}
      </div>
      <div class="ordcol ordcol-side">
      <section class="panel stack small ordaddr"><h3 class="ordh"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 10.5 12 4l8.5 6.5V20h-17z"/><path d="M9.5 20v-5h5v5"/></svg>${t('Delivery address')}</h3><address dir="auto">${esc(a.name)}<br>${esc(a.line1)}${a.line2 ? `, ${esc(a.line2)}` : ''}<br>${esc(a.city)} ${esc(a.postal_code)}<br>${esc(a.country)}<br><bdi dir="ltr">${esc(a.phone)}</bdi></address></section>
      <section class="panel stack ordhelp"><h3>${t('Need help?')}</h3>
      ${o.status !== 'pending_payment' ? `<a class="btn ghost block ordbtn-ok" href="/invoice/${esc(o.id)}.pdf" target="_blank" rel="noopener">${t('Invoice (PDF)')}</a>` : ''}
      ${cfg.whatsapp ? `<a class="btn ghost block" href="https://wa.me/${esc(cfg.whatsapp)}?text=${encodeURIComponent(`Hello Kinan, about my order ${o.id.slice(-8).toUpperCase()}: `)}" target="_blank" rel="noopener">${WA} Help on WhatsApp</a>` : ''}
      ${canReport ? `<details class="ordreport" id="deliveryreport" data-no-tr><summary>${t('Report a delivery problem')}</summary>
        <form class="stack" id="deliveryreportform">
          ${parcels.length ? `<label class="field">${t('Parcel')}<select name="parcel"><option value="">${t('Entire order')}</option>${parcels.map((number) => `<option value="${esc(number)}">${esc(number)}</option>`).join('')}</select></label>` : ''}
          <label class="field">${t('Reason')}<select name="reason" required><option value="">${t('Choose…')}</option>
            ${['Parcel is late', 'Marked delivered but not received', 'Parcel arrived damaged', 'Other delivery problem'].map((reason) => `<option value="${esc(reason)}">${t(reason)}</option>`).join('')}
          </select></label>
          <label class="field">${t('Tell us what happened')}<textarea name="details" maxlength="1500" rows="3" required></textarea></label>
          <p role="status" id="deliveryreportstatus" hidden></p>
          <button type="submit" class="btn">${t('Send to Kinan support')}</button>
        </form></details>` : ''}
      </section>
      ${o.status !== 'pending_payment' ? '<div class="panel stack" id="msgbox"></div>' : ''}
      ${returnsBox(o)}
      ${(() => { const per = cfg?.points?.per_unit || 0; const pts = Math.floor(Math.max(0, (o.subtotal || 0) - (o.discount || 0)) * per); if (!per || !pts || ['pending_payment', 'cancelled', 'refunded'].includes(o.status)) return ''; return o.status === 'delivered' ? `<div class="ordpts" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7"/></svg><span>${KinanLang.t('This order earned you')} <b>${pts.toLocaleString()}</b> ${KinanLang.t('Kinan points')}</span><a class="btn sm ghost" href="#/points">${KinanLang.t('Your points')}</a></div>` : `<div class="ordpts" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7"/></svg><span>${KinanLang.t('You will earn')} <b>${pts.toLocaleString()}</b> ${KinanLang.t('Kinan points when this order is delivered')}</span></div>`; })()}
      <div id="ordpush"></div>
      ${['pending_payment', 'paid'].includes(o.status) ? `<button class="btn danger ghost block" id="cancel">${t('Cancel order')}</button>` : ''}
      <div class="error" id="oe"></div>
      </div>
    </div>`;
  wireReturn(o);
  const paintMsgs = async () => {
    const box = $('#msgbox'); if (!box) return;
    const d = await api(`/api/buyer/orders/${o.id}/messages`).catch(() => null); if (!d || !box.isConnected) return; // another page was opened meanwhile
    const who = [['kinan', 'Kinan support'], ...d.shops.map((s) => [s.id, s.name])];
    box.innerHTML = `<h3>Messages</h3>
      <div class="msgs">${d.messages.length ? d.messages.map((m) => `<div class="msg ${m.from === 'buyer' ? 'me' : ''}"><b>${esc(m.from === 'buyer' ? 'You' : m.name)}</b>${m.from === 'buyer' && who.length > 1 ? ` <span class="muted">→ ${esc((who.find(([k]) => k === m.thread) || [, ''])[1])}</span>` : ''}<div dir="auto">${esc(m.text)}</div><span class="muted">${date(m.at)}</span></div>`).join('') : '<p class="muted small">Questions about this order? Write to Kinan support or the shop.</p>'}</div>
      <form class="stack" id="msgf">${who.length > 1 ? `<select name="thread">${who.map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('')}</select>` : ''}
        <div class="row" style="gap:6px;flex-wrap:nowrap"><textarea name="text" rows="2" maxlength="2000" placeholder="Write a message" style="flex:1" required></textarea><button class="btn">Send</button></div></form>`;
    box.querySelector('#msgf').onsubmit = async (e) => { e.preventDefault(); const f = e.target; try { await api(`/api/buyer/orders/${o.id}/messages`, 'POST', { thread: f.thread ? f.thread.value : 'kinan', text: f.text.value }); paintMsgs(); } catch (err) { toast(err.message); } };
  };
  paintMsgs().then(() => {
    if (askSupport !== o.id) return;
    askSupport = ''; const box = $('#msgf textarea'); if (box) { box.scrollIntoView({ block: 'center' }); box.focus(); }
  });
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

export { ordersList, orderDetail, customsPage, trackPage };
