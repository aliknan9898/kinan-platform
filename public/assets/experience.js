// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/*
 * Shared by the six Kinan web apps (styles: experience.css):
 *   1. launch screen: the app's own logo in a 3D scene in the app's own colour, then the app opens;
 *   2. page changes: the new page slides in from the side it comes from (mirrored in Arabic);
 *   3. an icon on every action button, red / yellow / green by meaning;
 *   4. 3D tilt on cards for a mouse or trackpad.
 * The launch screen never blocks: it takes no taps, the app loads underneath, and it always ends by itself.
 * Usage: <script src="/assets/experience.js" data-app="shop"></script>
 */
(function () {
  'use strict';
  const root = document.documentElement;
  const APPS = {
    shop: ['Kinan', 'Shop'], seller: ['Kinan', 'Seller'], admin: ['Kinan', 'Admin'],
    warehouse: ['Kinan', 'Warehouse'], ship: ['Kinan', 'Ship'], reels: ['KINAN', 'Reels']
  };
  const app = document.currentScript?.dataset.app || 'shop';
  root.dataset.knApp = app;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const installed = navigator.standalone === true || Boolean(window.matchMedia?.('(display-mode: standalone)').matches);

  // ---------- 1. launch screen ----------
  function launch() {
    const [first, second] = APPS[app] || APPS.shop;
    const key = `kinan_launched_${app}`;
    let seen = false;
    try { seen = sessionStorage.getItem(key) === '1'; sessionStorage.setItem(key, '1'); } catch { /* private mode: shown on each open */ }
    // The native apps draw their own launch screen. A shared product or order link in a browser opens straight away.
    const deepLink = /^\/(p|s)\//.test(location.pathname) || /^#\/?.+/.test(location.hash);
    if (seen || window.KinanNative || (!installed && deepLink)) return;
    const el = document.createElement('div');
    el.className = 'kn-launch';
    el.dataset.app = app;
    el.setAttribute('aria-hidden', 'true');
    // One 3D scene per app (rendered by scripts/launch-scenes): the stage, the app's own objects on both sides, and the
    // original logo as a solid body (its thickness is a stack of layers) between two rings of light.
    const at = `/assets/launch-${app in APPS ? app : 'shop'}`;
    const depth = Array.from({ length: 10 }, (_, i) => `<i class="kn-slab" style="--z:${(i * .42 - 2.1).toFixed(2)}cqw"></i>`).join('');
    el.style.setProperty('--logo', `url("${at}-logo.webp?v=1")`);
    el.style.setProperty('--set', `url("${at}-set.webp?v=1")`);
    el.innerHTML = `<div class="kn-set"><img class="kn-stage" src="${at}-set.webp?v=1" alt=""><i class="kn-dark"></i>
      <img class="kn-side l" src="${at}-left.webp?v=1" alt=""><img class="kn-side r" src="${at}-right.webp?v=1" alt="">
      <div class="kn-launch-stage"><div class="kn-scene"><i class="kn-orbit a"><b></b></i><i class="kn-orbit b"><b></b></i>
        <div class="kn-launch-logo">${depth}<img class="kn-face" src="${at}-logo.webp?v=1" alt=""></div></div></div>
      <div class="kn-launch-name" dir="ltr"><b>${first}</b> <span>${second}</span></div></div>`;
    root.appendChild(el);
    let start = performance.now();
    const least = reduced ? 700 : 2400;
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 560); }, Math.max(0, least - (performance.now() - start)));
    };
    // The motion starts when the pictures are ready, or after 0.6 s without them (the app's colour is there at once).
    let playing = false;
    const play = () => {
      if (playing) return;
      playing = true;
      start = performance.now();
      el.classList.add('play');
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', end, { once: true }); else end();
      setTimeout(end, 2200); // a slow network never keeps the launch screen up
    };
    Promise.all([...el.querySelectorAll('img')].map((i) => i.decode())).then(play, play);
    setTimeout(play, 600);
  }
  launch();

  // ---------- 2. page changes ----------
  const trail = [location.hash];
  let navTimer;
  window.addEventListener('hashchange', () => {
    const back = trail.length > 1 && trail[trail.length - 2] === location.hash;
    if (back) trail.pop(); else if (trail[trail.length - 1] !== location.hash) trail.push(location.hash);
    if (trail.length > 50) trail.shift();
    enter(back ? 'back' : 'forward');
  });
  function enter(direction = 'forward') {
    if (reduced) return;
    root.dataset.nav = direction;
    clearTimeout(navTimer);
    navTimer = setTimeout(() => { delete root.dataset.nav; }, 420);
  }

  // ---------- 3. icons on action buttons ----------
  // [icon, tone, words]. The first match wins, so the more specific meaning comes first.
  const PATHS = {
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5', stop: 'M6 6l12 12M18 6 6 18', pause: 'M9 5v14M15 5v14', logout: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
    undo: 'M8 5 4 9l4 4M4 9h11a5 5 0 0 1 0 10h-4', check: 'M4 12.5 9.5 18 20 6.5', save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6', plus: 'M12 5v14M5 12h14',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', refresh: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6', download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4', upload: 'M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4',
    print: 'M7 8V3h10v5M5 8h14v9h-3M8 17H5V8M8 14h8v7H8z', search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13M20 20l-4.8-4.8', send: 'M4 12 20 4l-5 16-4-7z',
    copy: 'M9 9h11v11H9zM15 9V4H4v11h5', card: 'M3 6h18v12H3zM3 10h18', money: 'M4 6h15v13H4zM19 10.5h-5v4h5M4 6l11-3v3', tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01', bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
    cart: 'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01', truck: 'M3 6h11v10H3zM14 9h4l3 4v3h-7M7 19h.01M17 19h.01', eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
    key: 'M14 10a4 4 0 1 0-3.5 4L13 16.5h3V19h4v-3.5L14 10M8.5 9.5h.01', login: 'M14 4h5v16h-5M10 8l4 4-4 4M14 12H4', mail: 'M3 5h18v14H3zM3 7l9 7 9-7', gear: 'M4 7h9m5 0h2M4 17h2m5 0h9M15.5 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M8.5 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
    apps: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z', play: 'M8 5v14l11-7z', back: 'M19 12H5m6-6-6 6 6 6', next: 'M5 12h14m-6-6 6 6-6 6', shop: 'M4 9h16l-1 11H5zM8.5 9V7a3.5 3.5 0 0 1 7 0v2', link: 'M10 8l2-2a4 4 0 0 1 6 6l-2 2m-2 2-2 2a4 4 0 0 1-6-6l2-2m1 5 6-6', filter: 'M4 5h16l-6 8v6l-4-2v-4z', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 20.5c1-4 4.2-6 8-6s7 2 8 6'
  };
  const RULES = [
    ['trash', 'red', /^(delete|remove|erase|clear)\b|^(حذف|احذف|إزالة|أزل|مسح|امسح)/i],
    ['stop', 'red', /^(cancel|reject|decline|block|suspend|revoke|deny|disable|void|don.t)\b|^(إلغاء|ألغِ|رفض|ارفض|حظر|تعليق|إيقاف|تعطيل)/i],
    ['stop', '', /^(close|dismiss|not now)\b|^(إغلاق|أغلق|ليس الآن)/i],
    ['logout', 'red', /^(sign out|log ?out)\b|^تسجيل الخروج/i],
    ['undo', 'red', /^(refund|return)\b|^(استرداد|إرجاع|رد المبلغ)/i],
    ['pause', 'yellow', /^(pause|hold|snooze)\b|^(إيقاف مؤقت|تأجيل)/i],
    ['bell', 'yellow', /notification|reminder|إشعار|تنبيه/i],
    ['money', 'yellow', /^(withdraw|pay ?out|top up|earnings|wallet)|^(سحب|اسحب|شحن الرصيد|المحفظة|أرباح)/i],
    ['card', 'yellow', /^(pay|checkout|place order|continue to pay)\b|^(ادفع|الدفع|إتمام)/i],
    ['tag', 'yellow', /discount|coupon|price|deal|خصم|قسيمة|سعر|تسعير|عرض خاص/i],
    ['check', 'green', /^(approve|accept|confirm|mark|done|resolve|verify|publish|activate|enable|apply|received|yes)\b|^(موافقة|وافق|اقبل|قبول|تأكيد|أكد|تم|تحقق|نشر|انشر|تفعيل|فعّل|تطبيق|نعم)/i],
    ['save', 'green', /^save\b|^(حفظ|احفظ)/i],
    ['plus', 'green', /^(\+|add|create|new|open a shop|start selling|connect|sign up|register)|^(إضافة|أضف|إنشاء|أنشئ|جديد|ربط|اربط|افتح متجر|حساب جديد)/i],
    ['back', '', /^(back|previous)\b|^(رجوع|عودة|السابق|العودة)/i],
    ['refresh', 'green', /^(refresh|retry|try again|sync|reload|update|check again|re-?check|run)\b|^(تحديث|حدّث|إعادة المحاولة|أعد|مزامنة|تشغيل)/i],
    ['download', 'green', /download|export|backup|install|^import|تنزيل|تحميل|تصدير|تثبيت|استيراد|نسخة احتياطية/i],
    ['upload', 'green', /^upload|^رفع/i], ['print', '', /^print|label|^طباعة|^اطبع|ملصق/i],
    ['edit', 'yellow', /^(edit|change|rename|manage)\b|^(تعديل|عدّل|تغيير|غيّر|إدارة)/i],
    ['copy', '', /^copy|^نسخ|^انسخ/i], ['mail', 'yellow', /e-?mail|message|بريد|رسالة/i], ['send', 'green', /^(send|submit|share|reply|invite|request|ask)\b|^(إرسال|أرسل|مشاركة|شارك|رد|دعوة|اطلب|طلب)/i],
    ['truck', 'green', /track|ship|deliver|تتبع|تتبّع|شحن|توصيل/i], ['cart', 'green', /cart|basket|buy|السلة|اشترِ|شراء/i], ['shop', 'green', /shop|store|متجر|تسوّق|تسوق/i],
    ['login', '', /^(sign in|log ?in|continue)\b|^(تسجيل الدخول|دخول|متابعة)/i], ['key', 'yellow', /password|\bkey|كلمة المرور|كلمة السر|مفتاح/i], ['search', '', /^(search|find|look ?up|check)\b|^(بحث|ابحث|افحص|فحص)/i],
    ['filter', '', /^filter|تصفية/i], ['apps', 'yellow', /^(apps|sections|all sections)$|^(التطبيقات|الأقسام)$/i], ['gear', '', /^settings|^الإعدادات/i], ['eye', '', /^(view|show|preview|see|details|read)\b|^(عرض|معاينة|التفاصيل|اعرض)/i],
    ['play', 'green', /^(start|play|watch)\b|^(ابدأ|تشغيل|شاهد)/i], ['next', '', /^(open|next|go|more|load more|all)\b|^(فتح|افتح|التالي|المزيد|الذهاب|كل)/i]
  ];
  const BUTTONS = 'button.btn, a.btn, summary.btn, label.btn';
  const actionIcon = (text) => {
    const t = text.replace(/\s+/g, ' ').trim();
    if (t.length < 2 || t.length > 48) return null;
    return RULES.find(([, , words]) => words.test(t)) || null;
  };
  function decorate(scope) {
    const found = [];
    for (const b of scope.querySelectorAll(BUTTONS)) {
      if (b.querySelector('svg, img, .kn-ico') || b.closest('[data-plain-buttons]')) continue;
      const hit = actionIcon(b.textContent);
      if (hit) found.push([b, hit, /flex|grid/.test(getComputedStyle(b).display)]); // read every style first, then write
    }
    for (const [b, [icon, tone], flex] of found) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      for (const [k, v] of Object.entries({ class: `kn-ico${flex ? '' : ' flow'}`, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(k, v);
      if (icon === 'back' || icon === 'next' || icon === 'send' || icon === 'login' || icon === 'logout') svg.classList.add('dir');
      if (tone) svg.dataset.mean = tone;
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', PATHS[icon]);
      svg.appendChild(p);
      b.prepend(svg);
    }
  }
  function watch() {
    let queued = false;
    const run = () => { queued = false; decorate(document.body); };
    run();
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } }).observe(document.body, { childList: true, subtree: true });
  }

  // ---------- 4. 3D tilt ----------
  const TILT = 'a.card, .kpi, .tday, .admin-link, [data-tilt]';
  function tilt() {
    if (reduced || !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
    let current = null; let frame = 0;
    const reset = () => { if (current) { current.classList.remove('kn-tilt'); current.style.removeProperty('--rx'); current.style.removeProperty('--ry'); current = null; } };
    document.addEventListener('pointermove', (e) => {
      const card = e.target.closest?.(TILT);
      if (card !== current) { reset(); current = card || null; }
      if (!current || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!current) return;
        const r = current.getBoundingClientRect();
        current.classList.add('kn-tilt');
        current.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width) - .5) * 9}deg`);
        current.style.setProperty('--rx', `${(.5 - ((e.clientY - r.top) / r.height)) * 7}deg`);
      });
    }, { passive: true });
    document.addEventListener('pointerleave', reset);
  }

  const ready = () => { watch(); tilt(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true }); else ready();
  window.KinanMotion = { enter, actionIcon };
})();
