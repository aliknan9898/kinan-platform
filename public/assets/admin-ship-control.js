// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Admin → Kinan Ship → control centre: every provider with its real status and abilities, alerts, route priorities and
   reports (GET /api/admin/ship/control). Fixed English sentences, translated by i18n-staff.js. */
'use strict';
window.KinanShipControl = (() => {
  const STATUS = { operational: ['Connected and operational', 'ok'], limited: ['Connected but limited', 'warn'], credentials_required: ['Credentials required', ''], contract_pending: ['Application or contract pending', 'warn'], not_integrated: ['Not yet integrated', ''], unavailable: ['Temporarily unavailable', 'bad'] };
  const GROUP = { express: 'Express carriers', china: 'China and e-commerce logistics', aggregator: 'Shipping platforms', postal: 'Postal services', fulfilment: 'Fulfilment partners', tracking: 'Tracking' };
  const CAP = { quote: 'Prices', validate: 'Address and size checks', book: 'Booking', cancel: 'Cancellation', label: 'Labels', documents: 'Customs documents', pickup: 'Collection', track: 'Tracking', webhook: 'Automatic updates' };
  const HOW = { auto: ['Automatic', 'ok'], off: ['Built, not switched on', ''], manual: ['By hand', 'warn'], elsewhere: ['In another Kinan section', ''], none: ['Not available', ''] };
  const STAGE = { label_created: 'Label created', collected: 'Collected by the carrier', in_transit: 'On the way', customs_clearance: 'In customs', ready_for_pickup: 'Ready for pickup', out_for_delivery: 'Out for delivery', delivered: 'Delivered', exception: 'Delivery problem', return_in_transit: 'Returning to the sender', returned: 'Returned to the sender' };
  const DOCS = { public: 'Public', account: 'After an account is opened' };
  const euro = (m) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' }).format(m / 100);
  const when = (t) => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const stage = (s) => STAGE[s] || '';

  async function render(el, api, esc, settings) {
    let c; try { c = await api('/api/admin/ship/control'); } catch (e) { el.innerHTML = `<section class="card"><p class="err" role="alert">${esc(e.message)}</p></section>`; return; }
    const pill = ([text, tone]) => `<span class="pill${tone ? ` ${tone}` : ''}">${text}</span>`;
    const provider = (p) => `<details class="kc-provider" data-provider="${esc(p.id)}"><summary><b data-no-tr>${esc(p.name)}</b> ${pill(STATUS[p.status])}${p.can_switch && !p.active ? ' <span class="pill bad">Switched off</span>' : ''}</summary>
      <dl class="kv">${c.capabilities.filter((k) => p.capabilities[k] !== 'none').map((k) => `<dt>${CAP[k]}</dt><dd>${pill(HOW[p.capabilities[k]])}</dd>`).join('')}
        ${p.missing.length ? `<dt>Missing settings</dt><dd dir="ltr" data-no-tr>${p.missing.map(esc).join(', ')}</dd>` : ''}
        ${p.contract ? `<dt>Needed first</dt><dd data-no-tr>${esc(p.contract)}</dd>` : ''}
        ${p.ddp ? `<dt>DDP proof</dt><dd data-no-tr>${esc(p.ddp)}</dd>` : ''}
        ${p.countries ? `<dt>Countries</dt><dd data-no-tr>${esc(p.countries)}</dd>` : ''}
        ${p.gaps.length ? `<dt>Not built or not proven</dt><dd data-no-tr>${p.gaps.map(esc).join(' · ')}</dd>` : ''}
        <dt>API documentation</dt><dd>${DOCS[p.docs]}</dd>
        <dt>Last success</dt><dd>${p.last_ok ? `<span data-no-tr>${esc(when(p.last_ok))}</span>` : 'Never'}</dd>
        ${p.last_error ? `<dt>Last error</dt><dd data-no-tr>${esc(when(p.last_error))}${p.error ? ` — ${esc(p.error)}` : ''}</dd>` : ''}</dl>
      <p class="row">${p.can_test ? '<button type="button" class="btn ghost sm" data-kc="test">Test connection</button>' : ''}
        ${p.can_switch ? `<button type="button" class="btn ghost sm" data-kc="switch">${p.active ? 'Switch off for new prices' : 'Switch on'}</button>` : ''}
        ${['credentials_required', 'not_integrated', 'contract_pending'].includes(p.status) ? `<button type="button" class="btn ghost sm" data-kc="applied">${p.applied ? 'No application under way' : 'Application sent'}</button>` : ''}</p><p class="small" data-msg role="status"></p></details>`;
    const rows = (list, text) => (list.length ? `<h3 class="od-h">${text} <span class="pill bad" data-no-tr>${list.length}</span></h3><ul class="small">${list.slice(0, 20).map((b) => `<li><b dir="ltr" data-no-tr>${esc(b.ref)}</b> <span data-no-tr>${esc(b.carrier)} → ${esc(b.to)}</span>${b.track ? ` · <span>${stage(b.track)}</span>` : ''}</li>`).join('')}</ul>` : '');
    const a = c.alerts; const quiet = !Object.values(a).some((x) => x.length);
    const pct = (x) => (x === null ? '<span class="muted">Not enough deliveries yet</span>' : `<span data-no-tr>${Math.round(x * 100)}%</span>`);
    const quoting = c.providers.filter((p) => p.can_switch && p.id !== 'nss');
    el.innerHTML = `<section class="card"><div class="od-head"><h2 style="margin:0">Shipping providers</h2></div>
        <p class="muted small">A provider is shown as operational only after its prices and a booking worked. Open one to see what it can do and what is missing.</p>
        ${Object.keys(GROUP).map((g) => `<h3 class="od-h">${GROUP[g]}</h3>${c.providers.filter((p) => p.group === g).map(provider).join('')}`).join('')}</section>
      <section class="card"><h2>Needs attention</h2>${quiet ? '<p class="muted">Nothing needs attention.</p>' : ''}
        ${rows(a.failed_bookings, 'Bookings that failed')}${rows(a.cancel_requests, 'Customers who asked to cancel')}${rows(a.delayed, 'Late parcels')}${rows(a.problems, 'Delivery problems')}
        ${c.errors.length ? `<details><summary>Provider errors</summary><div class="scroll"><table><thead><tr><th>Time</th><th>Provider</th><th>Error</th></tr></thead><tbody>${c.errors.map((e) => `<tr data-no-tr><td>${esc(when(e.at))}</td><td>${esc(e.provider)} · ${esc(e.op)}</td><td>${esc(e.message)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}</section>
      <form class="card" id="kcprio"><h2>Route priorities</h2><p class="muted small">Which provider staff recommendations prefer on a route. Customers' "Best value" never uses this.</p>
        <ul class="small" id="kclist">${c.priorities.map((r, i) => `<li>${[r.from, r.to].map((x) => (x === '*' ? '<span>Any country</span>' : `<span data-no-tr>${esc(x)}</span>`)).join(' → ')}: <span data-no-tr>${r.providers.map((x) => esc(c.providers.find((p) => p.id === x)?.name || x)).join(' › ')}</span> <button type="button" class="btn ghost sm" data-del="${i}">Remove</button></li>`).join('') || '<li class="muted">No priorities.</li>'}</ul>
        <div class="ks-grid">${['from', 'to'].map((k) => `<label class="small">${k === 'from' ? 'From' : 'To'}<select name="${k}"><option value="*">Any country</option>${settings[k === 'from' ? 'countries' : 'destinations'].map(([code, en, ar]) => `<option value="${esc(code)}" data-no-tr>${esc(window.KinanLang?.lang === 'ar' ? ar : en)}</option>`).join('')}</select></label>`).join('')}
          ${['First choice', 'Second choice'].map((t, i) => `<label class="small">${t}<select name="p${i}"><option value="">None</option>${quoting.map((p) => `<option value="${esc(p.id)}" data-no-tr>${esc(p.name)}</option>`).join('')}</select></label>`).join('')}</div>
        <p class="row"><button class="btn">Save priority</button><span class="small" data-msg role="status"></span></p></form>
      <section class="card"><h2>Carrier reports</h2>${c.reports.length ? `<div class="scroll"><table><thead><tr><th>Carrier</th><th>Paid bookings</th><th>Delivered</th><th>On time</th><th>Refunded</th><th>Customers paid</th><th>Carrier cost</th></tr></thead><tbody>${c.reports.map((r) => `<tr><td data-no-tr>${esc(r.carrier)}</td><td data-no-tr>${r.paid}</td><td data-no-tr>${r.delivered}</td><td>${pct(r.on_time)}</td><td data-no-tr>${r.refunded}</td><td dir="ltr" data-no-tr>${euro(r.revenue_minor)}</td><td dir="ltr" data-no-tr>${euro(r.carrier_cost_minor)}</td></tr>`).join('')}</tbody></table></div><p class="muted small">Amounts cover shipments booked with the carrier. "Customers paid" includes duties and taxes.</p>` : '<p class="muted">No paid bookings yet. Example bookings are not counted.</p>'}</section>`;

    const again = () => render(el, api, esc, settings);
    el.onclick = async (e) => {
      const del = e.target.closest('[data-del]'); const btn = e.target.closest('[data-kc]'); if (!del && !btn) return;
      const box = btn && btn.closest('[data-provider]'); const msg = (box || el.querySelector('#kcprio')).querySelector('[data-msg]'); (del || btn).disabled = true;
      try {
        if (del) { await api('/api/admin/ship', 'POST', { priorities: c.priorities.filter((_, i) => i !== Number(del.dataset.del)) }); return again(); }
        const id = box.dataset.provider; const toggle = (key) => { const on = c.providers.filter((p) => (key === 'applications' ? p.applied : p.can_switch && !p.active)).map((p) => p.id); return api('/api/admin/ship', 'POST', { [key]: on.includes(id) ? on.filter((x) => x !== id) : [...on, id] }); };
        if (btn.dataset.kc === 'test') {
          msg.textContent = 'Checking…'; const r = await api(`/api/admin/ship/providers/${id}/test`, 'POST', {});
          await again(); const fresh = el.querySelector(`[data-provider="${id}"]`); fresh.open = true;
          fresh.querySelector('[data-msg]').innerHTML = r.ok ? '<span class="ok">It answered.</span>' : r.error ? `<span class="err">It did not work.</span> <span data-no-tr>${esc(r.error)}</span>` : 'It answered, but with no price for the sample route.';
          return;
        }
        if (btn.dataset.kc === 'switch' && c.providers.find((p) => p.id === id).active && !confirm(window.KinanLang ? KinanLang.t('Switch this provider off? Customers get no new prices from it; bookings already made stay.') : 'Switch off?')) { btn.disabled = false; return; }
        await toggle(btn.dataset.kc === 'switch' ? 'providers_off' : 'applications'); await again(); el.querySelector(`[data-provider="${id}"]`).open = true;
      } catch (err) { (del || btn).disabled = false; msg.textContent = err.message; }
    };
    el.querySelector('#kcprio').onsubmit = async (e) => {
      e.preventDefault(); const f = e.target.elements; const msg = e.target.querySelector('[data-msg]'); const providers = [f.p0.value, f.p1.value].filter((x, i, l) => x && l.indexOf(x) === i);
      if (!providers.length) { msg.textContent = 'Choose at least one provider'; return; }
      try { await api('/api/admin/ship', 'POST', { priorities: [...c.priorities.filter((r) => r.from !== f.from.value || r.to !== f.to.value), { from: f.from.value, to: f.to.value, providers }] }); await again(); }
      catch (err) { msg.textContent = err.message; }
    };
  }
  return { render, stage };
})();
