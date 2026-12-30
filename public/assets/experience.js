// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/*
 * Shared by the six Kinan web apps (styles: experience.css):
 *   1. launch screen: the app's own logo in a 3D scene in the app's own colour, then the app opens;
 *   2. page changes: the new page slides in from the side it comes from (mirrored in Arabic);
 *   3. an icon on every button, coloured by meaning: green go, yellow money or attention, blue look, red stop or remove;
 *   4. 3D tilt on cards for a mouse or trackpad.
 * The launch screen never blocks: it takes no taps, the app loads underneath, and it always ends by itself.
 * The public pages (partners, download, carriers…) load it with data-app="site": button icons and motion, no launch screen.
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
    if (!(app in APPS)) return;
    const [first, second] = APPS[app];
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
    // Every app opens on its own world (design/scenes, prepared by scripts/launch-scenes/art.py). The camera follows the
    // golden road through it and pulls back, while the original logo lands as a solid body (a stack of layers).
    const at = `/assets/launch-${app}`;
    const depth = Array.from({ length: 10 }, (_, i) => `<i class="kn-slab" style="--z:${(i * .42 - 2.1).toFixed(2)}cqw"></i>`).join('');
    el.style.setProperty('--logo', `url("${at}-logo.webp?v=3")`);
    el.style.setProperty('--set', `url("${at}-set.webp?v=3")`);
    el.innerHTML = `<picture><source media="(min-aspect-ratio: 6/5)" srcset="${at}-signin.webp?v=3"><img class="kn-stage" src="${at}-set.webp?v=3" alt=""></picture><div class="kn-set"><i class="kn-light"></i><i class="kn-dark"></i><i class="kn-glow"></i>
      <div class="kn-launch-stage"><div class="kn-scene"><div class="kn-launch-logo">${depth}<img class="kn-face" src="${at}-logo.webp?v=3" alt=""></div></div></div>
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
    flag: 'M5 21V4M5 4.5h12.5l-2.5 4 2.5 4H5',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5', stop: 'M6 6l12 12M18 6 6 18', pause: 'M9 5v14M15 5v14', logout: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
    undo: 'M8 5 4 9l4 4M4 9h11a5 5 0 0 1 0 10h-4', check: 'M4 12.5 9.5 18 20 6.5', save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6', plus: 'M12 5v14M5 12h14',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', refresh: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6', download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4', upload: 'M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4',
    print: 'M7 8V3h10v5M5 8h14v9h-3M8 17H5V8M8 14h8v7H8z', search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13M20 20l-4.8-4.8', send: 'M4 12 20 4l-5 16-4-7z',
    copy: 'M9 9h11v11H9zM15 9V4H4v11h5', card: 'M3 6h18v12H3zM3 10h18', money: 'M4 6h15v13H4zM19 10.5h-5v4h5M4 6l11-3v3', tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01', bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
    cart: 'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01', van: 'M2 6h12l4.5 5 3.5 1.2V17H2zM14 6v5.5h4.8M9 6v11M6.5 19.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6M17.5 19.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6', eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
    key: 'M14 10a4 4 0 1 0-3.5 4L13 16.5h3V19h4v-3.5L14 10M8.5 9.5h.01', login: 'M14 4h5v16h-5M10 8l4 4-4 4M14 12H4', mail: 'M3 5h18v14H3zM3 7l9 7 9-7', gear: 'M4 7h9m5 0h2M4 17h2m5 0h9M15.5 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M8.5 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
    apps: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z', play: 'M8 5v14l11-7z', back: 'M19 12H5m6-6-6 6 6 6', next: 'M5 12h14m-6-6 6 6-6 6', shop: 'M4 9h16l-1 11H5zM8.5 9V7a3.5 3.5 0 0 1 7 0v2', link: 'M10 8l2-2a4 4 0 0 1 6 6l-2 2m-2 2-2 2a4 4 0 0 1-6-6l2-2m1 5 6-6', filter: 'M4 5h16l-6 8v6l-4-2v-4z', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 20.5c1-4 4.2-6 8-6s7 2 8 6',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3.5 2', box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', camera: 'M3 8h4l2-3h6l2 3h4v11H3zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7', chat: 'M4 5h16v11H10l-5 4v-4H4z',
    pin: 'M12 21c5-6 7-8.5 7-11.5a7 7 0 1 0-14 0C5 12.5 7 15 12 21M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5', globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M3 12h18M12 3c3 3 3.5 6 3.5 9s-.5 6-3.5 9c-3-3-3.5-6-3.5-9s.5-6 3.5-9', chart: 'M4 20h16M7 17v-5M12 17V6M17 17v-8',
    shield: 'M12 3l8 3v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5', heart: 'M12 20C5 15 3 12 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 12 19 15 12 20', star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9-4.3-4.1 5.9-.8z', doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
    calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', phone: 'M7 3h10v18H7zM11 18h2', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5', moon: 'M20 14A8.5 8.5 0 0 1 10 4a8.5 8.5 0 1 0 10 10', swap: 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7', up: 'M12 19V5m-6 6 6-6 6 6', down: 'M12 5v14m-6-6 6 6 6-6',
    help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.8h.01', gift: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9C9 9 7 7.5 8 5.5S12 6 12 9c0-3 3-5.5 4-3.5S15 9 12 9', bank: 'M3 9l9-5 9 5zM5 9v8M10 9v8M14 9v8M19 9v8M3 20h18', select: 'M4 4h16v16H4zM8 12.5l3 3 5-6.5'
  };
  const RULES = [
    // French, German, Italian and Spanish
    ['flag', 'red', /^(signaler|melden$|problem melden|dies(es)? .*melden|segnala|denunciar|informar de un problema)/i],
    ['trash', 'red', /^(supprimer|effacer|retirer (c|l|d|t|m|la )|löschen|entfernen|elimina|rimuovi|cancella( |$)|eliminar|quitar|borrar)|(löschen|entfernen)$/i],
    ['stop', 'red', /^(annuler|refuser|bloquer|abbrechen|ablehnen|stornieren|sperren|annulla|rifiuta|blocca$|cancelar|rechazar|bloquear)|(ablehnen|stornieren)$/i],
    ['stop', '', /^(fermer|schließen|chiudi|cerrar$|pas maintenant|nicht jetzt|non ora|ahora no)/i],
    ['logout', 'red', /^(se déconnecter|déconnexion|abmelden|esci$|cerrar sesión)/i],
    ['undo', 'red', /^(retourner|rembourser|zurückgeben|erstatten|restituisci|rimborsa|devolver|reembolsar)/i],
    ['money', 'yellow', /^(retirer$|auszahl|preleva|retirar|revenus|einnahmen|guadagni|ganancias)/i],
    ['card', 'yellow', /^(cart[ae] |payer|passer commande|commander et payer|bezahlen|jetzt bezahlen|zur kasse|zahlungspflichtig|paga( |$)|vai al pagamento|ordina e paga|pagar|tramitar pedido|hacer el pedido)|et payer$|e paga$|y pagar$/i],
    ['edit', 'yellow', /^(modifier|changer|gérer|bearbeiten|ändern|verwalten|modifica|cambia|gestisci|editar|cambiar|gestionar)|(bearbeiten|ändern)$/i],
    ['refresh', 'green', /^(réessayer|actualiser|réinitialiser|vérifier à nouveau|erneut|aktualisieren|riprova|aggiorna|azzera|controlla di nuovo|reintentar|actualizar|restablecer|comprobar de nuevo)|zurücksetzen$/i],
    ['check', 'green', /^(approuver|accepter|confirmer|appliquer|activer|freigeben|akzeptieren|zustimmen|bestätigen|anwenden|approva( |$)|accetta|conferma|applica|aprobar|aceptar|confirmar|aplicar)|(freigeben|bestätigen)$/i],
    ['save', 'green', /^(enregistrer|speichern|salva|guardar)|speichern$/i],
    ['plus', 'green', /^(\+|ajouter|créer|ouvrir une boutique|hinzufügen|erstellen|shop eröffnen|aggiungi|crea |apri un negozio|añadir|crear|abrir una tienda)|(hinzufügen|erstellen)$/i],
    ['back', '', /^(retour (à|au)|précédent|zurück|torna|precedente|volver|anterior$)/i],
    ['download', 'green', /télécharger|herunterladen|scarica|descargar/i],
    ['print', 'blue', /^(imprimer|stampa|imprimir)|drucken$/i],
    ['copy', 'blue', /^(copier|kopieren|copia$|copiar)/i],
    ['send', 'green', /^(envoyer|partager|répondre|senden|teilen|antworten|invia|condividi|rispondi|enviar|compartir|responder)|senden$/i],
    ['van', 'green', /^(suivre le|suivre la|expédier|comparer|paket verfolgen|bestellung verfolgen|versenden|segui (il|l)|spedisci|seguir (el )?(pedido|paquete))/i],
    ['cart', 'green', /^(acheter|commencer mes achats|continuer mes achats|panier|kaufen|jetzt kaufen|in den warenkorb|warenkorb|acquista|carrello|comprar|carrito|seguir comprando)|panier|warenkorb|carrello|carrito/i],
    ['login', 'blue', /^(se connecter|continuer|anmelden|weiter|accedi|continua|iniciar sesión|inicia sesión|continuar)/i],
    ['search', 'blue', /^(rechercher|chercher|suchen|cerca( |$)|buscar)|suchen$/i],
    ['filter', 'blue', /^(filtrer|filtre|filtern|filtra|filtrar)/i],
    ['gear', 'blue', /^(réglages|einstellungen|impostazioni|ajustes)/i],
    ['camera', 'blue', /^(prendre une photo|foto aufnehmen|scatta|hacer una foto|depuis la galerie|aus der galerie|dalla galleria|de la galería)/i],
    ['eye', 'blue', /^(voir|ansehen|vedi|visualizza|ver( |$))|ansehen$/i],
    ['phone', 'blue', /^(langue du téléphone|telefonsprache|lingua del telefono|idioma del teléfono)/i],
    ['globe', 'blue', /^(français|deutsch|italiano|español)$/i],
    // English and Arabic
    ['flag', 'red', /^report( (a|this|the)\b|$)|^(أبلغ|إبلاغ)/i],
    ['pause', 'yellow', /^(pause|hold|snooze)\b|^(إيقاف مؤقت|إيقاف$|تأجيل)/i],
    ['trash', 'red', /^(delete|remove|erase|clear)\b|^(حذف|احذف|إزالة|أزل|مسح|امسح)/i],
    ['stop', 'red', /^(cancel|reject|decline|block|suspend|revoke|deny|disable|void|don.t)\b|^(إلغاء|ألغِ|رفض|ارفض|حظر|تعليق|إيقاف|تعطيل)/i],
    ['stop', '', /^(close|dismiss|not now)\b|^(إغلاق|أغلق|ليس الآن)/i],
    ['logout', 'red', /^(sign out|log ?out)\b|^تسجيل الخروج/i],
    ['undo', 'red', /^(refund|return)\b|^(استرداد|إرجاع|رد المبلغ)/i],
    ['doc', 'blue', /legal|privacy|\bterms\b|قانوني|الخصوصية|الشروط|شروط/i], ['heart', 'red', /^saved$|^تم الحفظ$/i],
    ['refresh', 'green', /^(check again|reset\b)|^(حاول|تحقق مرة أخرى|إعادة ضبط)/i], ['camera', 'blue', /gallery|من المعرض/i],
    ['bell', 'yellow', /notification|reminder|إشعار|تنبيه/i],
    ['money', 'yellow', /^(withdraw|pay ?out|top up|earnings|wallet)|^(سحب|اسحب|شحن الرصيد|المحفظة|أرباح)/i],
    ['card', 'yellow', /^(pay|check ?out|place order|continue to pay)\b|and pay|^(ادفع|الدفع|إتمام)|والدفع|وادفع/i],
    ['edit', 'yellow', /^(edit|change|rename|manage)\b|^(تعديل|عدّل|تغيير|غيّر|إدارة)/i],
    ['tag', 'yellow', /discount|coupon|price|deal|خصم|قسيمة|سعر|أسعار|تسعير|عرض خاص/i],
    ['check', 'green', /^(approve|accept|confirm|mark|done|resolve|verify|publish|activate|enable|apply|received?|go live|yes)\b|^(الموافقة|موافقة|وافق|اقبل|قبول|تأكيد|أكد|تم|تحقق|نشر|انشر|تفعيل|فعّل|تطبيق|اعرضه|نعم)/i],
    ['save', 'green', /^save\b|^(حفظ|احفظ)/i],
    ['plus', 'green', /^(\+|add|create|new|link$|open a shop|start selling|connect|sign up|register)|^(إضافة|أضف|إنشاء|أنشئ|جديد|ربط|اربط|افتح متجر|حساب جديد)/i],
    ['back', '', /^(back|previous)\b|^(رجوع|عودة|السابق|العودة)/i],
    ['refresh', 'green', /^(refresh|retry|try again|sync|reload|update|check again|re-?check|run)\b|^(تحديث|حدّث|إعادة المحاولة|أعد|مزامنة|تشغيل)/i],
    ['download', 'green', /download|export|backup|install|^import|تنزيل|تحميل|حمّل|تصدير|تثبيت|استيراد|نسخة احتياطية/i],
    ['upload', 'green', /^upload|^رفع|^جارٍ الرفع/i], ['print', 'blue', /^print|label|^طباعة|^اطبع|ملصق|بوليصة/i],
    ['copy', 'blue', /^copy|^نسخ|^انسخ/i], ['mail', 'blue', /e-?mail|message|بريد|رسالة|رسائل/i], ['send', 'green', /^(send|submit|share|reply|invite|request|ask|answer)\b|^(إرسال|أرسل|مشاركة|شارك|رد|الرد|دعوة|اطلب|طلب(?!ات))/i],
    ['van', 'green', /track|follow the parcel|courier|ship|deliver|تتبع|تتبّع|شحن|توصيل/i], ['cart', 'green', /cart|basket|buy|السلة|اشترِ|اشتر |شراء/i], ['shop', 'green', /shop|store|متجر|تسوّق|تسوق/i],
    ['login', 'blue', /^(sign in|log ?in|continue)\b|sign[- ]in$|^(تسجيل الدخول|دخول|متابعة|المتابعة)/i], ['key', 'yellow', /password|\bkey|كلمة المرور|كلمة السر|مفتاح|give access|منح الوصول/i], ['search', 'blue', /^(search|find|look ?up|check)\b|^(بحث|ابحث|افحص|فحص)/i],
    ['filter', 'blue', /^filter|تصفية/i], ['apps', 'yellow', /^(apps|sections|all sections)$|^(التطبيقات|الأقسام)$/i], ['gear', 'blue', /^settings|^الإعدادات/i], ['eye', 'blue', /^(view|show|preview|see|details|read)\b|^(عرض|معاينة|التفاصيل|اعرض|اقرأ)/i],
    ['play', 'green', /^(start|play|watch)\b|^(ابدأ|تشغيل|شاهد)/i], ['next', 'blue', /^(open|next|go|more|load more)\b|^(فتح|افتح|التالي|المزيد|الذهاب)/i],
    // places, states and choices
    ['logout', 'red', /^خروج/i], ['trash', 'red', /^(empty|تفريغ)/i], ['stop', 'red', /^(rejected|suspended|failed|qc fail|fail\b)|^(مرفوض|موقوف|فشل)/i], ['pause', 'yellow', /^(paused|stopped|on hold)|^(متوقف|معلّق|معلق)/i],
    ['help', 'yellow', /^unmatched|^غير مطابق/i], ['clock', 'yellow', /pending|waiting|review|expected|history|month|year|day|today|scheduled|^booking…|جارٍ الحجز|بانتظار|قيد|المراجعة|مراجعة|متوقع|السجل|شهر|أشهر|سنة|يوم|أسبوع|مجدول/i],
    ['edit', 'yellow', /needs? changes|تعديلات/i], ['check', 'green', /^(live|active|approved|paid|completed|pass|qc pass|use|choose|chosen|keep|finish|agree)\b|^(معروض|نشط|مدفوع|مقبول|مكتمل|نجح|استخدم|اختر|احتفظ|الإبقاء|أنهِ|تعليم|استلام|أكمل|أوافق)/i],
    ['select', 'blue', /^(select|tick)|^تحديد/i], ['money', 'yellow', /earning|payout|balance|refund|wallet|أرباح|سحب|رصيد|المحفظة|مالية/i], ['bank', 'yellow', /iban|bank|paypal|payoneer|wise|stripe|بنك|بنكي/i],
    ['chat', 'blue', /chat|support|whatsapp|contact|الرسائل|رسائل|الدعم|تواصل|واتساب|محادثة/i], ['box', 'yellow', /product|parcel|order|stock|storage|package|items?\b|المنتجات|منتجات|منتج|الطلبات|طلبات|طلب|طرد|طرود|متوفر|تخزين|مخزون/i],
    ['chart', 'blue', /report|analytic|statistic|تقرير|تقارير|تحليل|إحصاء/i], ['doc', 'blue', /pdf|invoice|guide|document|terms|file|csv|sheet|فاتورة|دليل|مستند|الشروط|ملف|جدول/i],
    ['camera', 'blue', /photo|picture|image|scan|camera|صورة|صور|امسح|مسح|الكاميرا/i], ['pin', 'red', /address|location|country|map|عنوان|العنوان|موقع|بلد|البلد|دولة/i],
    ['phone', 'blue', /^(phone language|لغة الهاتف)/i],
    ['globe', 'blue', /language|english|العربية|لغة|world|global|website|europe|asia|africa|america|oceania|middle east|عالمية|أوروبا|آسيا|أفريقيا|الأمريكتان|أوقيانوسيا|الشرق الأوسط|الموقع/i],
    ['sun', 'yellow', /^(light|automatic)|^(فاتح|تلقائي)|النهاري/i], ['moon', 'blue', /^dark|^داكن|الليلي/i], ['swap', 'blue', /swap|switch|convert|بدّل|تبديل|حوّل/i], ['up', 'blue', /\bup$|لأعلى/i], ['down', 'blue', /\bdown$|لأسفل/i],
    ['phone', 'blue', /android|iphone|phone|\bapp\b|أندرويد|آيفون|هاتف|تطبيق/i], ['shield', 'green', /security|identity|protect|permission|الأمان|هوية|صلاحي/i], ['heart', 'red', /wish|saved|favou?rite|المحفوظات|المفضلة/i],
    ['star', 'yellow', /rating|points|تقييم|نقاط/i], ['gift', 'yellow', /gift|هدية|هدايا/i], ['help', 'blue', /help|\?$|why|how|مساعدة|كيف|لماذا|؟$/i], ['user', 'blue', /account|profile|customer|user|staff|team|حساب|الملف الشخصي|العملاء|المستخدمين|الفريق|موظف/i],
    ['tag', 'yellow', /offer|عرض|عروض/i], ['spark', 'yellow', /\bai\b|generate|improve|suggest|translate|ذكاء|توليد|تحسين|اقتراح|ترجم/i], ['calendar', 'blue', /date|تاريخ/i], ['plus', 'green', /\badd\b|\bnew\b|إضافة|أضف|جديد/i], ['eye', 'blue', /عرض|\bview\b/i],
    ['check', 'green', /^(ok|set|allow|assign|test|calculate|get|fetch|load)\b|^(حسنًا|موافق|سماح|ضبط|احسب|جلب|اجلب)/i], ['apps', 'yellow', /^all\b|^الكل|department|categor|قسم|أقسام|فئة/i]
  ];
  const BUTTONS = 'button, a.btn, summary.btn, label.btn, a.kn-btn, a.button, a.h3-key, a.h3-line';
  // Buttons that are a picture, a value or a whole card already: a colour or size, a quantity step, a counter, a rating.
  // A language is its own name: the same globe on every choice says nothing and covered the first letters on phones.
  const PLAIN = '.langpick, .applang:not(.apptheme), [data-plain-buttons], [data-no-icon], .kn-link, .swatches, .kn-swatches, [role="option"], .kn-card__wish, .tabbar';
  const LETTERS = /\p{L}{2}/u;
  const actionIcon = (text) => {
    const t = text.replace(/\s+/g, ' ').trim();
    if (t.length < 2 || t.length > 48) return null;
    return RULES.find(([, , words]) => words.test(t)) || null;
  };
  /** What a button gets when its words say nothing: a submit confirms, a link goes on, a choice in a group stays as it is. */
  function plainIcon(b) {
    if (b.matches('[aria-pressed], [aria-checked], [aria-selected], [role="tab"], .on, .na') || b.parentElement?.querySelector(':scope > .on, :scope > [aria-pressed]')) return null;
    if (b.tagName === 'BUTTON' && b.type === 'submit' && b.form) return ['check', 'green'];
    return ['next', 'blue'];
  }
  function decorate(scope) {
    const found = [];
    for (const b of scope.querySelectorAll(BUTTONS)) {
      if (b.querySelector('svg, img, .kn-ico') || b.closest(PLAIN)) continue;
      const text = b.textContent;
      if (!LETTERS.test(text) || (b.childElementCount > 1 && !b.matches('.count, .applang button')) || b.querySelector('div, p, b + *')) continue;
      const hit = actionIcon(text) || plainIcon(b);
      if (hit) found.push([b, hit, /flex|grid/.test(getComputedStyle(b).display)]); // read every style first, then write
    }
    for (const [b, [icon, tone], flex] of found) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      for (const [k, v] of Object.entries({ class: `kn-ico${flex ? '' : ' flow'}`, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(k, v);
      if (icon === 'back' || icon === 'next' || icon === 'send' || icon === 'login' || icon === 'logout') svg.classList.add('dir');
      svg.dataset.mean = tone || 'plain';
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', PATHS[icon]);
      svg.appendChild(p);
      b.prepend(svg);
    }
  }
  // ---------- 3b. Show the password ----------
  const say = (text) => (window.KinanLang?.t ? window.KinanLang.t(text) : text);
  const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 12s3.300-6 9-6 9 6 9 6-3.300 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.600"/><path class="slash" d="M4.500 4.500l15 15"/></svg>';
  /** Gives each password field of a Kinan app an eye button. The value never leaves the field, and it is hidden again on submit. */
  function revealPasswords(scope) {
    if (!document.body.classList.contains('k3')) return;
    for (const input of scope.querySelectorAll('label > input[type="password"]:not([data-reveal]), form > input[type="password"][autocomplete="current-password"]:not([data-reveal])')) {
      const holder = input.parentElement;
      const name = [...holder.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean).join(' ') || input.placeholder;
      input.dataset.reveal = '';
      if (name && !input.hasAttribute('aria-label')) input.setAttribute('aria-label', name); // the eye must not become part of the field's name
      const box = document.createElement('span'); box.className = 'kn-reveal';
      const eye = document.createElement('button'); eye.type = 'button'; eye.innerHTML = EYE;
      const set = (shown) => {
        input.type = shown ? 'text' : 'password';
        eye.setAttribute('aria-pressed', String(shown));
        eye.setAttribute('aria-label', say(shown ? 'Hide password' : 'Show password'));
      };
      const focused = document.activeElement === input;
      input.before(box); box.append(input, eye); set(false);
      if (focused) input.focus();
      eye.addEventListener('click', (e) => { e.preventDefault(); set(input.type === 'password'); input.focus(); });
      input.form?.addEventListener('submit', () => set(false), true);
    }
  }
  function watch() {
    let queued = false;
    const run = () => { queued = false; decorate(document.body); revealPasswords(document.body); };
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
