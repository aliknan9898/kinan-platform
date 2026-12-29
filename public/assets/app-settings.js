// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* The language rule for every Kinan page, and the Settings window of the pages that have no settings screen.
   The language follows the phone; a choice made in Settings wins and is shared by every Kinan page on the device
   (localStorage "kinan_lang", the key i18n.js reads). No page shows a language switch in its header or menu.
   Works with or without i18n.js; the shop and the Seller Center keep their own settings screens. */
'use strict';
(function () {
  const KEY = 'kinan_lang';
  const NAMES = { ar: 'العربية', en: 'English', fr: 'Français', de: 'Deutsch', it: 'Italiano', es: 'Español' };
  // The words of this window in the other languages, in the order fr, de, it, es (this window is never translated by i18n.js)
  const WORDS = {
    'Settings': ['Réglages', 'Einstellungen', 'Impostazioni', 'Ajustes'],
    'Language': ['Langue', 'Sprache', 'Lingua', 'Idioma'],
    'Phone language': ['Langue du téléphone', 'Telefonsprache', 'Lingua del telefono', 'Idioma del teléfono'],
    'Automatic': ['Automatique', 'Automatisch', 'Automatico', 'Automático'],
    'Appearance': ['Apparence', 'Darstellung', 'Aspetto', 'Apariencia'],
    'Light': ['Clair', 'Hell', 'Chiaro', 'Claro'],
    'Dark': ['Sombre', 'Dunkel', 'Scuro', 'Oscuro'],
    'Close': ['Fermer', 'Schließen', 'Chiudi', 'Cerrar']
  };
  function saved() { try { const v = localStorage.getItem(KEY); return NAMES[v] ? v : null; } catch { return null; } }
  /** First language of the phone's list that Kinan has; otherwise English. */
  function phone() {
    const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (const item of list) { const code = String(item || '').slice(0, 2).toLowerCase(); if (NAMES[code]) return code; }
    return 'en';
  }
  /** The reader's language: one of NAMES. */
  const ui = () => saved() || phone();
  /** The language a page written in English and Arabic draws itself in; page-lang.js or i18n.js translates the English one. */
  const language = () => (ui() === 'ar' ? 'ar' : 'en');
  const L = (en, ar) => (ui() === 'ar' ? ar : WORDS[en]?.[['fr', 'de', 'it', 'es'].indexOf(ui())] || en);
  function choose(value) {
    if (value !== 'auto' && !NAMES[value]) return;
    try { if (value === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, value); } catch { /* private mode */ }
    location.reload();
  }
  function picker() {
    const now = saved() || 'auto';
    const option = (value, title, sub) => `<button type="button" data-app-lang="${value}" aria-pressed="${now === value}"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
    return `<div class="applang" data-no-tr role="group" aria-label="${L('Language', 'اللغة')}">${option('auto', L('Phone language', 'لغة الهاتف'), `${L('Automatic', 'تلقائي')} · ${NAMES[phone()]}`)}${Object.keys(NAMES).map((code) => option(code, NAMES[code])).join('')}</div>`;
  }
  function button(cls) {
    const label = L('Settings', 'الإعدادات');
    return `<button type="button" class="${cls || ''}" data-app-settings data-no-tr aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.9l.1-.1A1.7 1.7 0 0 0 3.1 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1A2 2 0 1 1 7 4.2l.1.1A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.9 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.6 1z"/></svg></button>`;
  }
  // Light or dark, only where the page loads theme.js. Light is the default; the choice is the person's.
  function appearance() {
    if (!window.KinanTheme) return '';
    const dark = window.KinanTheme.isDark();
    const option = (value, title) => `<button type="button" data-app-theme="${value}" aria-pressed="${dark === (value === 'dark')}"><b>${title}</b></button>`;
    return `<h3>${L('Appearance', 'المظهر')}</h3><div class="applang apptheme" role="group" aria-label="${L('Appearance', 'المظهر')}">${option('light', L('Light', 'فاتح'))}${option('dark', L('Dark', 'داكن'))}</div>`;
  }
  function open() {
    let d = document.getElementById('appsettings');
    if (!d) {
      d = document.createElement('dialog');
      d.id = 'appsettings'; d.className = 'appsettings'; d.setAttribute('data-no-tr', ''); d.setAttribute('aria-labelledby', 'appsettings-title');
      d.innerHTML = `<h2 id="appsettings-title">${L('Settings', 'الإعدادات')}</h2><h3>${L('Language', 'اللغة')}</h3>${picker()}${appearance()}<form method="dialog"><button class="appclose">${L('Close', 'إغلاق')}</button></form>`;
      document.body.append(d);
    }
    d.showModal();
  }
  document.addEventListener('click', (e) => {
    const target = e.target.closest && e.target.closest('[data-app-lang], [data-app-theme], [data-app-settings]');
    if (!target) return;
    if (target.hasAttribute('data-app-settings')) { open(); return; }
    if (target.dataset.appTheme) {
      window.KinanTheme?.set(target.dataset.appTheme);
      for (const b of document.querySelectorAll('[data-app-theme]')) b.setAttribute('aria-pressed', String(b.dataset.appTheme === target.dataset.appTheme));
      return;
    }
    if (target.dataset.appLang !== (saved() || 'auto')) choose(target.dataset.appLang);
  });
  window.KinanSettings = { language, ui, picker, button, open };
})();
