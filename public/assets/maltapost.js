// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* MaltaPost: postage prices and work orders for a parcel sent from Malta. One card for Admin → MaltaPost and /warehouse. */
'use strict';
window.KinanMaltaPost = (() => {
/** @param prefill values for the form (an order's recipient), by field name */
function render(el, { api, esc, base, prefill }) {
  el.classList.add('card');
  const head = '<h2>📮 <span>MaltaPost</span></h2>';
  return api(base).then((d) => {
    const f = (name, label, more = '') => `<label class="small" style="display:grid;gap:2px;align-content:start"><span>${label}</span><input name="${name}" ${more}></label>`;
    el.innerHTML = `${head}<p class="muted small">Send a parcel from Malta: compare postage, then create the work order. You pay and print the label on the MaltaPost eSellers website.</p>
      ${d.connected ? '' : '<p class="warn small">Not connected yet. Add MALTAPOST_API_KEY in Render (eSellers website → API Integration).</p>'}
      <form id="mpf"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px 12px">
        ${f('country', 'Country (2 letters)', 'maxlength="2" required value="GB" dir="ltr"')}${f('postcode', 'Postcode', 'maxlength="17" required dir="ltr"')}${f('weight_g', 'Parcel weight (g)', 'type="number" min="1" required value="500"')}
        <label class="small" style="display:grid;gap:2px;align-content:start"><span>Postage service</span><select name="service" required><option value="">Get prices first</option></select></label>
        ${f('first_name', 'First name', 'maxlength="14" required')}${f('last_name', 'Last name', 'maxlength="20" required')}${f('company', 'Company (optional)', 'maxlength="100"')}
        ${f('phone', 'Phone', 'maxlength="15" dir="ltr"')}${f('email', 'Email', 'type="email" maxlength="50" dir="ltr"')}
        ${f('address1', 'Address line 1', 'maxlength="50" required')}${f('address2', 'Address line 2', 'maxlength="50"')}${f('address3', 'Address line 3', 'maxlength="50"')}${f('town', 'Town / city', 'maxlength="35" required')}</div>
        <details style="margin-top:8px" open><summary class="small">Customs (needed outside the EU)</summary><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px 12px">
          ${f('description', 'What is inside', 'maxlength="250"')}${f('qty', 'Quantity', 'type="number" min="1" value="1"')}${f('value_eur', 'Total value €', 'type="number" min="0.01" step="0.01"')}${f('net_weight_g', 'Net weight (g)', 'type="number" min="1"')}
          ${f('hs_code', 'HS code (6, 8 or 10 digits)', 'inputmode="numeric" dir="ltr"')}${f('origin', 'Made in (2 letters)', 'maxlength="2" value="CN" dir="ltr"')}
          <label class="small" style="display:grid;gap:2px;align-content:start"><span>Type</span><select name="content_type">${d.content_types.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}</select></label></div></details>
        <details style="margin-top:8px" id="mplock"><summary class="small">Deliver to an Easipik locker (Malta only)</summary><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px 12px">
          <label class="small" style="display:grid;gap:2px;align-content:start"><span>Locker</span><select name="locker"><option value="">No locker</option></select></label>
          ${f('length_cm', 'Length (cm)', 'type="number" min="1"')}${f('width_cm', 'Width (cm)', 'type="number" min="1"')}${f('height_cm', 'Height (cm)', 'type="number" min="1"')}</div></details>
        <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button type="button" class="btn ghost" id="mprates" ${d.connected ? '' : 'disabled'}>Get prices</button><button class="btn" ${d.connected ? '' : 'disabled'}>Create work order</button><span class="small" role="status" id="mpm"></span></div></form>
      ${d.work_orders.length ? `<div style="overflow-x:auto;margin-top:10px"><table><thead><tr><th>Work order</th><th>Country</th><th>Weight</th><th>Service</th><th>Date</th></tr></thead><tbody>${d.work_orders.map((w) => `<tr><td>${w.number ? `<b dir="ltr">${esc(w.number)}</b>` : '<span class="pill warn">No answer: check the website</span>'}</td><td>${esc(w.country)}</td><td>${esc(w.weight_g)} g</td><td>${esc(w.service)}</td><td>${esc(new Date(w.at).toLocaleString())}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
    const form = el.querySelector('#mpf'); const F = form.elements;
    for (const [k, v] of Object.entries(prefill || {})) if (F[k] && v !== '') F[k].value = v;
    const say = (t, bad) => { const s = el.querySelector('#mpm'); s.textContent = t; s.className = `small ${bad ? 'err' : 'muted'}`; };
    const noPrices = () => { F.service.innerHTML = '<option value="">Get prices first</option>'; };
    F.country.oninput = noPrices; F.weight_g.oninput = noPrices; F.postcode.oninput = noPrices;
    el.querySelector('#mprates').onclick = async (ev) => {
      const b = ev.target; b.disabled = true; say('Loading…');
      try {
        const r = await api(`${base}/rates`, 'POST', { country: F.country.value, postcode: F.postcode.value, weight_g: Number(F.weight_g.value) });
        F.service.innerHTML = r.services.length ? r.services.map((x) => `<option value="${esc(x.code)}">${esc(x.name)}${x.price === null ? '' : ` · €${x.price.toFixed(2)}`}</option>`).join('') : '<option value="">No service</option>';
        say(r.services.length ? '' : 'MaltaPost has no service for this weight and country', !r.services.length);
      } catch (err) { say(err.message, true); } finally { b.disabled = false; }
    };
    el.querySelector('#mplock').ontoggle = async (ev) => {
      if (!ev.target.open || !d.connected || F.locker.options.length > 1) return;
      try { const r = await api(`${base}/lockers`); F.locker.insertAdjacentHTML('beforeend', r.lockers.map((x) => `<option value="${esc(x.code)}">${esc(x.name)} (${esc(x.max.join('×'))} cm)</option>`).join('')); } catch (err) { say(err.message, true); }
    };
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const body = Object.fromEntries(new FormData(form)); const b = form.querySelector('button.btn:not(.ghost)');
      for (const k of ['weight_g', 'net_weight_g', 'qty', 'value_eur', 'length_cm', 'width_cm', 'height_cm']) if (body[k]) body[k] = Number(body[k]);
      if (!confirm(`${KinanLang.t('Create this work order at MaltaPost?')}\n\n${body.first_name} ${body.last_name}, ${body.town}, ${body.country}\n${F.service.selectedOptions[0].textContent}`)) return;
      b.disabled = true; say('Loading…');
      const send = (again) => api(`${base}/work-orders`, 'POST', again ? { ...body, again: true } : body);
      try {
        const r = await send(false).catch((err) => { if (err.status === 409 && confirm(`${err.message}\n\n${KinanLang.t('Create another one?')}`)) return send(true); throw err; });
        await render(el, { api, esc, base });
        const s = el.querySelector('#mpm'); if (s) { s.textContent = `${KinanLang.t('Work order created')}: ${r.number}`; s.className = 'small ok'; }
      } catch (err) { b.disabled = false; say(err.message, true); }
    };
  }).catch((err) => { el.innerHTML = `${head}<p class="err">${esc(err.message)}</p>`; });
}
return { render };
})();
