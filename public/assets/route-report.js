/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan module "report" — loaded on demand by core.js (lazyRoute) and reels.js. The same as in the apps: report a review,
   product, reel or assistant answer (POST /api/reports, no account needed), and the consent asked before anything a
   shopper types or photographs goes to an outside AI service. It uses nothing global: `t` translates, `api` calls. */
const REASONS = [['offensive', 'Offensive or hateful'], ['sexual', 'Sexual content'], ['illegal', 'Illegal or dangerous'], ['misleading', 'False or misleading'], ['spam', 'Spam or fake'], ['other', 'Something else']];
const STYLE = `dialog.kn-ask { box-sizing: border-box; width: min(440px, calc(100vw - 24px)); max-height: 88dvh; overflow: auto; padding: 20px; border: 1px solid var(--hair, var(--line)); border-radius: 18px; background: var(--surface); color: var(--ink); font: inherit; }
dialog.kn-ask::backdrop { background: rgba(5, 10, 8, .55); }
.kn-ask form { display: grid; gap: 12px; margin: 0; }
.kn-ask h2 { margin: 0; font-size: 21px; }
.kn-ask p { margin: 0; line-height: 1.55; }
.kn-ask .note { color: var(--muted); font-size: 14.5px; }
.kn-ask fieldset { display: grid; margin: 0; padding: 0; border: 0; }
.kn-ask label.pick { display: flex; align-items: center; gap: 12px; min-height: 46px; cursor: pointer; }
.kn-ask input[type="radio"] { flex: none; width: 20px; height: 20px; margin: 0; accent-color: var(--brand, var(--primary)); }
.kn-ask textarea { box-sizing: border-box; width: 100%; min-height: 64px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 12px; background: transparent; color: inherit; font: inherit; font-size: 16px; resize: vertical; }
.kn-ask .btn { width: 100%; justify-content: center; }
.kn-ask a { display: inline-flex; align-items: center; min-height: 44px; color: inherit; font-weight: 600; text-decoration: underline; }
.kn-ask [role="alert"] { color: var(--danger, var(--bad, #b3261e)); }
.kn-ask [role="alert"]:empty { display: none; }`;

/** A modal with one form. `wire(form, done)` ends it with done(true); closing it in any other way is `false`. */
function ask(html, label, wire) {
  if (!document.getElementById('kn-ask-style')) {
    const s = document.createElement('style'); s.id = 'kn-ask-style'; s.textContent = STYLE; document.head.append(s);
  }
  return new Promise((resolve) => {
    const d = document.createElement('dialog'); let result = false;
    d.className = 'kn-ask'; d.dir = document.documentElement.dir || 'ltr'; d.setAttribute('aria-labelledby', label);
    d.innerHTML = html;
    d.addEventListener('close', () => { d.remove(); resolve(result); }, { once: true });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    d.querySelector('[data-close]').onclick = () => d.close();
    wire(d.querySelector('form'), (v) => { result = v; d.close(); });
    document.body.append(d); d.showModal();
  });
}

/** Ask why and send. Resolves true once the report was sent. */
function openReport({ kind, id, text, t, api }) {
  return ask(`<form><h2 id="kn-report-title">${t('Report this')}</h2>
      <p class="note">${t('Tell us what is wrong. Our team checks every report. Your name is not shown to anyone.')}</p>
      <fieldset aria-labelledby="kn-report-title">${REASONS.map(([v, label]) => `<label class="pick"><input type="radio" name="reason" value="${v}" required><span>${t(label)}</span></label>`).join('')}</fieldset>
      <textarea name="note" maxlength="300" rows="2" placeholder="${t('Add details (optional)')}" aria-label="${t('Add details (optional)')}"></textarea>
      <p role="alert"></p>
      <button class="btn primary">${t('Send report')}</button>
      <button type="button" class="btn quiet" data-close>${t('Cancel')}</button></form>`, 'kn-report-title', (f, done) => {
    f.onsubmit = async (e) => {
      e.preventDefault();
      const b = f.querySelector('.btn.primary'); const err = f.querySelector('[role="alert"]');
      if (b.disabled) return;
      b.disabled = true; err.textContent = '';
      const note = f.note.value.trim();
      try {
        await api('/api/reports', 'POST', { kind, reason: f.reason.value, ...(id ? { id } : {}), ...(text ? { text: String(text).slice(0, 600) } : {}), ...(note ? { note } : {}) });
        done(true);
      } catch { err.textContent = t('The report could not be sent. Please try again.'); b.disabled = false; }
    };
  });
}

/** Names the AI companies and asks once per browser. Resolves false when the shopper did not agree: send nothing then. */
function askAiConsent({ t }) {
  return ask(`<form><h2 id="kn-ai-title">${t('Before you use AI')}</h2>
      <p>${t('To answer you and find products, Kinan sends what you write and the photos you choose to AI services: OpenAI, Anthropic or Google. Do not include personal details. AI answers can be wrong.')}</p>
      <a href="/privacy" target="_blank" rel="noopener">${t('Read the privacy policy')}</a>
      <button class="btn primary">${t('Agree and continue')}</button>
      <button type="button" class="btn quiet" data-close>${t('Cancel')}</button></form>`, 'kn-ai-title', (f, done) => {
    f.onsubmit = (e) => { e.preventDefault(); done(true); };
  });
}

export { openReport, askAiConsent };
