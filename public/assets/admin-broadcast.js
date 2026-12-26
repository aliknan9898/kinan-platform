// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Admin → Send notification: write a message for one Kinan app or several, now or at a chosen time, and see what was sent. */
'use strict';
window.KinanBroadcast = (() => {
  const STATUS = { scheduled: ['Scheduled', 'warn'], sending: ['Sending', 'warn'], sent: ['Sent', 'ok'], cancelled: ['Cancelled', ''], withdrawn: ['Removed from the apps', ''], interrupted: ['Interrupted by a restart', 'bad'] };
  const CSS = `.bc-form{display:grid;gap:14px;max-width:760px}.bc-form fieldset{margin:0;padding:0;border:0;min-width:0}.bc-form legend,.bc-form label.bc-f{font-weight:600}
    .bc-form label.bc-f{display:grid;gap:4px}.bc-form label.bc-f[hidden]{display:none!important}.bc-form :is(input:not([type=checkbox]),textarea,select){width:100%}.bc-two{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))}
    .bc-apps{display:grid;gap:8px;margin-top:6px;grid-template-columns:repeat(auto-fill,minmax(min(210px,100%),1fr))}.bc-app{display:flex;gap:10px;align-items:center;min-height:56px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;cursor:pointer}
    .bc-app:has(:checked){border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}.bc-app input{width:20px;height:20px;flex:none}.bc-app b,.bc-app small{display:block}
    .bc-list{list-style:none;margin:0;padding:0}.bc-list li{display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:space-between;align-items:start;padding:12px 0;border-top:1px solid var(--line)}.bc-list li>div{flex:1 1 260px;min-width:0;overflow-wrap:anywhere}.bc-list p{margin:2px 0}`;

  async function render(view, api, esc) {
    const t = (s) => KinanLang.t(s); const ar = KinanLang.lang === 'ar';
    const time = (x) => new Date(x).toLocaleString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { timeZone: 'Europe/Malta', dateStyle: 'medium', timeStyle: 'short' });
    const newId = () => `bc-${crypto.getRandomValues(new Uint32Array(3)).join('-')}`;
    let d = await api('/api/admin/broadcasts'); let requestId = newId();
    const nameOf = (id) => d.apps.find((a) => a.id === id)?.name || id;

    view.innerHTML = `<style>${CSS}</style>
      <section class="card" id="bc-device" hidden></section>
      <section class="card"><h2>${t('Write a notification')}</h2>
        <form class="bc-form" id="bc-form">
          <fieldset><legend>${t('Apps')}</legend><div class="bc-apps">${d.apps.map((a) => `<label class="bc-app"><input type="checkbox" name="apps" value="${esc(a.id)}"><span><b data-no-tr>${esc(ar ? t(a.name) : a.name)}</b><small class="muted">${t('Accounts')}: ${a.accounts} · ${t('Phones with notifications on')}: ${a.phones}</small></span></label>`).join('')}</div>
            <button type="button" class="btn ghost sm" id="bc-all" style="margin-top:8px">${t('Choose all apps')}</button></fieldset>
          <div class="bc-two">
            <label class="bc-f">${t('Title in Arabic')}<input name="title_ar" maxlength="80" dir="rtl"></label>
            <label class="bc-f">${t('Title in English')}<input name="title" maxlength="80" dir="ltr"></label>
            <label class="bc-f">${t('Message in Arabic')}<textarea name="body_ar" rows="3" maxlength="200" dir="rtl"></textarea></label>
            <label class="bc-f">${t('Message in English')}<textarea name="body" rows="3" maxlength="200" dir="ltr"></textarea></label>
          </div>
          <p class="muted small" style="margin:0">${t('One language is enough. Each person sees the text in the language of their app, or the only one you wrote.')}</p>
          <div class="bc-two">
            <label class="bc-f">${t('Who gets it')}<select name="who"><option value="">${t('Everyone in these apps')}</option><option value="ar">${t('People who use Arabic')}</option><option value="en">${t('People who use English')}</option><option value="email">${t('One person')}</option></select></label>
            <label class="bc-f" id="bc-email" hidden>${t('Account email')}<input name="email" type="email" dir="ltr" maxlength="200" autocomplete="off"></label>
            <label class="bc-f">${t('Page it opens (optional)')}<input name="url" dir="ltr" maxlength="300" placeholder="/shop#/deals" autocomplete="off"></label>
            <label class="bc-f">${t('When')}<select name="when"><option value="now">${t('Now')}</option><option value="later">${t('At a chosen time')}</option></select></label>
            <label class="bc-f" id="bc-at" hidden>${t('Date and time (Malta time)')}<input name="send_at" type="datetime-local"></label>
          </div>
          <div class="row"><button class="btn" id="bc-send">${t('Send now')}</button><span class="small" id="bc-msg" role="status"></span></div>
        </form></section>
      <section class="card"><h2>${t('Sent and scheduled')}</h2><div id="bc-history"></div></section>`;
    const $ = (s) => view.querySelector(s); const f = $('#bc-form');
    const say = (text, bad) => { const m = $('#bc-msg'); m.textContent = text; m.className = `small ${bad ? 'err' : 'muted'}`; };

    function history() {
      $('#bc-history').innerHTML = d.items.length ? `<ul class="bc-list">${d.items.map((b) => { const [label, tone] = STATUS[b.status] || [b.status, ''];
        const who = b.email ? esc(b.email) : b.lang ? t(b.lang === 'ar' ? 'People who use Arabic' : 'People who use English') : t('Everyone in these apps');
        const done = ['sent', 'interrupted'].includes(b.status);
        return `<li><div data-no-tr><b dir="auto">${esc(ar ? b.title_ar : b.title)}</b><p dir="auto">${esc(ar ? b.body_ar : b.body)}</p>
          <small class="muted">${b.apps.map((a) => esc(ar ? t(nameOf(a)) : nameOf(a))).join('، ').replaceAll('، ', ar ? '، ' : ', ')} · ${who} · ${esc(time(b.sent_at || b.send_at || b.created_at))}${done ? ` · ${t('Phones reached')}: ${b.pushed} / ${b.push_targets}` : ''}</small></div>
          <span class="row"><span class="pill ${tone}">${t(label)}</span>${b.status === 'scheduled' || done ? `<button type="button" class="btn ghost sm" data-bc-del="${esc(b.id)}" data-state="${esc(b.status)}">${t(b.status === 'scheduled' ? 'Cancel sending' : 'Remove from the apps')}</button>` : ''}</span></li>`; }).join('')}</ul>`
        : `<p class="muted">${t('You have not sent any notification yet.')}</p>`;
    }
    const reload = async () => { d = await api('/api/admin/broadcasts'); if (view.contains(f)) history(); };
    history();

    // This browser can receive Admin's own alerts as well
    async function device() {
      const el = $('#bc-device'); const s = await window.KinanNotify?.state().catch(() => null);
      if (!el || !['off', 'install'].includes(s)) { if (el) el.hidden = true; return; }
      el.hidden = false;
      el.innerHTML = `<h2>${t('Admin alerts on this device')}</h2><p class="muted">${t(s === 'install' ? 'On iPhone, add Admin to your home screen first, then open it from there.' : 'Get new orders, returns and problems on this device even when Admin is closed.')}</p>${s === 'off' ? `<button type="button" class="btn sm" id="bc-enable">${t('Turn on notifications')}</button>` : ''}`;
      const b = $('#bc-enable'); if (b) b.onclick = async () => { b.disabled = true; try { await window.KinanNotify.enable(); await device(); } catch (e) { b.disabled = false; say(e.message, true); } };
    }
    device();

    $('#bc-all').onclick = () => { const all = [...f.querySelectorAll('[name=apps]')]; const on = !all.every((x) => x.checked); all.forEach((x) => { x.checked = on; }); };
    f.onchange = () => { $('#bc-email').hidden = f.who.value !== 'email'; $('#bc-at').hidden = f.when.value !== 'later'; $('#bc-send').textContent = t(f.when.value === 'later' ? 'Schedule' : 'Send now'); };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const apps = [...f.querySelectorAll('[name=apps]:checked')].map((x) => x.value); const later = f.when.value === 'later'; const one = f.who.value === 'email';
      if (!apps.length) return say(t('Choose at least one app'), true);
      if (one && !f.email.value.trim()) return say(t('Write the account email'), true);
      if (later && !f.send_at.value) return say(t('Choose a date and time'), true);
      const shown = (f.title_ar.value || f.title.value).trim();
      if (!confirm(`${t(later ? 'Schedule this notification?' : 'Send this notification now?')}\n\n${shown}\n${apps.map((a) => (ar ? t(nameOf(a)) : nameOf(a))).join(ar ? '، ' : ', ')}`)) return;
      $('#bc-send').disabled = true;
      try {
        await api('/api/admin/broadcasts', 'POST', { request_id: requestId, apps, title: f.title.value, title_ar: f.title_ar.value, body: f.body.value, body_ar: f.body_ar.value, url: f.url.value.trim(), lang: ['ar', 'en'].includes(f.who.value) ? f.who.value : null, email: one ? f.email.value.trim() : null, send_at: later ? f.send_at.value : null });
        requestId = newId(); f.reset(); f.onchange(); say(t(later ? 'Scheduled' : 'Sent')); await reload();
        if (!later) setTimeout(() => reload().catch(() => {}), 4000);
      } catch (err) { say(t(err.message), true); } finally { $('#bc-send').disabled = false; }
    };
    $('#bc-history').onclick = async (e) => {
      const b = e.target.closest('[data-bc-del]'); if (!b) return;
      if (!confirm(t(b.dataset.state === 'scheduled' ? 'Cancel this scheduled notification?' : 'Remove it from the apps? Phones that already showed it keep it.'))) return;
      b.disabled = true;
      try { await api(`/api/admin/broadcasts/${encodeURIComponent(b.dataset.bcDel)}`, 'DELETE'); await reload(); } catch (err) { b.disabled = false; alert(t(err.message)); }
    };
  }
  return { render };
})();
