// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* KINAN Libya (kinan.shop/ly): products, cart, checkout and orders of the Libya market only. Uses /api/ly/* and the
   shared sign-in; it never reads the international shop's catalogue, cart or prices. */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const view = $('#view');
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => `${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 3 })}\u00a0د.ل`;
  const day = (t) => new Date(t).toLocaleDateString('ar-LY-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: lasts for this visit */ } };
  let info = null; let me; let cart = read('kinan_ly_cart', []); let cityId = read('kinan_ly_city', '');
  if (!Array.isArray(cart)) cart = [];
  cart = cart.filter((x) => x && x.offer_id && x.variant_id && x.qty >= 1);

  // ---------------- server ----------------
  const REASONS = {
    out_of_stock: 'الكمية المطلوبة غير متوفرة', not_available: 'لم يعد هذا المنتج متاحًا', invalid_quantity: 'الكمية غير صحيحة',
    cod_off: 'الدفع عند الاستلام متوقف حاليًا', cod_not_in_area: 'الدفع عند الاستلام غير متاح في منطقتك', cod_not_on_route: 'الدفع عند الاستلام غير متاح لهذا النوع من التوصيل',
    cod_not_for_imports: 'الدفع عند الاستلام غير متاح للمنتجات المشحونة من خارج ليبيا', cod_over_limit: 'المجموع أعلى من الحد المسموح للدفع عند الاستلام', cod_no_carrier: 'التوصيل إلى مدينتك غير جاهز بعد'
  };
  const CODES = {
    MARKET_CLOSED: 'المتجر مغلق حاليًا.', CITY_REQUIRED: 'اختر مدينتك.', AREA_REQUIRED: 'اختر منطقتك.', PIN_REQUIRED: 'حدّد موقعك على الخريطة، فهو مطلوب في هذه المدينة.',
    NOT_DELIVERABLE: 'بعض المنتجات لا يمكن توصيلها إلى هذا العنوان. راجع السلة.', OUT_OF_STOCK: 'نفدت الكمية قبل إتمام الطلب. راجع السلة.', TOTAL_CHANGED: 'تغيّر المجموع. راجعه ثم أكّد الطلب مرة أخرى.',
    COD_UNAVAILABLE: 'الدفع عند الاستلام غير متاح لهذا الطلب.', TOO_MANY_UNCONFIRMED: 'لديك طلبات تنتظر التأكيد. انتظر تأكيدها قبل إضافة طلب جديد.', ALREADY_CONFIRMED: 'تم تأكيد الطلب، فلا يمكن إلغاؤه من هنا.'
  };
  async function api(path, method = 'GET', body) {
    let r;
    try { r = await fetch(path, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Kinan-Lang': 'ar' }, body: body ? JSON.stringify(body) : undefined }); } catch { throw new Error('تعذّر الاتصال. تحقق من الإنترنت ثم حاول مرة أخرى.'); }
    const j = await r.json().catch(() => null);
    if (r.ok && j) return j;
    const text = CODES[j?.code] || (r.status === 429 ? 'محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.' : r.status === 401 ? 'سجّل الدخول للمتابعة.' : 'حدث خطأ. حاول مرة أخرى.');
    throw Object.assign(new Error(text), { status: r.status, code: j?.code, details: j?.details });
  }
  const whoami = async (again) => { if (me === undefined || again) me = await api('/api/me').catch((e) => { if (e.status === 401) return null; throw e; }); return me; };

  // ---------------- small parts ----------------
  let toastTimer;
  function toast(html) { const t = $('#toast'); t.innerHTML = html; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 5000); }
  const cityOf = (id = cityId) => info.cities.find((c) => c.id === id);
  const picture = (u, alt = '', lazy = true) => `<img class="pic" src="${esc(u)}" alt="${esc(alt)}" ${lazy ? 'loading="lazy"' : ''} referrerpolicy="no-referrer">`;
  const routeText = (p) => `<span class="route ${p.route === 'local' ? 'local' : ''}">${esc(p.route_label.ar)}</span>`;
  const dayCount = (n) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : `${n} ${n <= 10 ? 'أيام' : 'يومًا'}`);
  const days = (d) => (!d.max_days ? '' : d.min_days && d.min_days !== d.max_days ? `من ${d.min_days} إلى ${d.max_days === 2 ? 'يومين' : dayCount(d.max_days)}` : `خلال ${dayCount(d.max_days)}`);
  const ART = { cart: ['home3d-cart', 190, 209], parcel: ['obj-parcel', 288, 217], search: ['obj-search', 288, 287], store: ['obj-store', 288, 257], offline: ['obj-offline', 288, 205], security: ['obj-security', 241, 288] }; // shared 3D objects
  const art = (name) => { const a = ART[name]; return a ? `<img class="kn-art" src="/assets/${a[0]}.webp" width="${a[1]}" height="${a[2]}" alt="">` : ''; };
  const empty = (title, text, action = '', object = '') => `<div class="empty">${art(object)}<h1>${title}</h1>${text ? `<p>${text}</p>` : ''}${action}</div>`;
  function saveCart() { write('kinan_ly_cart', cart); header(); }
  function header() {
    const n = cart.reduce((a, x) => a + x.qty, 0); $('#count').textContent = n; $('#count').hidden = !n;
    const b = $('#city'); b.hidden = !info.cities.length; b.textContent = cityOf() ? `التوصيل إلى ${cityOf().name_ar}` : 'اختر مدينة التوصيل';
  }
  function chooseCity(done) {
    const d = $('#dlg');
    d.innerHTML = `<h2 id="dlgt">إلى أي مدينة نوصل؟</h2><ul class="cities">${info.cities.map((c) => `<li><button type="button" data-id="${esc(c.id)}" aria-pressed="${c.id === cityId}">${esc(c.name_ar)}</button></li>`).join('')}</ul><button type="button" class="btn line wide" data-close>إغلاق</button>`;
    d.setAttribute('aria-labelledby', 'dlgt');
    d.onclick = (e) => {
      const id = e.target.closest('[data-id]')?.dataset.id;
      if (id) { cityId = id; write('kinan_ly_city', id); header(); d.close(); (done || route)(); } else if (e.target === d || e.target.closest('[data-close]')) d.close();
    };
    d.showModal();
  }
  function stepper(qty, max) { return `<span class="qty"><button type="button" data-q="-1" aria-label="أنقص الكمية" ${qty <= 1 ? 'disabled' : ''}>−</button><output>${qty}</output><button type="button" data-q="1" aria-label="زد الكمية" ${qty >= max ? 'disabled' : ''}>+</button></span>`; }

  // ---------------- pages ----------------
  const filter = { q: '', category: '', sort: 'new' }; const PAGE = 24;
  async function home(alive) {
    view.innerHTML = `<h1 class="skip">منتجات KINAN ليبيا</h1>
      <form class="find" role="search"><input type="search" name="q" value="${esc(filter.q)}" placeholder="ابحث عن منتج" aria-label="ابحث عن منتج"><button class="btn">بحث</button></form>
      ${info.categories.length > 1 ? `<div class="cats" role="group" aria-label="الأقسام">${[{ id: '', name: 'الكل' }, ...info.categories].map((c) => `<button type="button" data-cat="${esc(c.id)}" aria-pressed="${c.id === filter.category}">${esc(c.name)}</button>`).join('')}</div>` : ''}
      <div class="bar"><p id="total" role="status"></p><select aria-label="الترتيب">${[['new', 'الأبرز'], ['price_asc', 'الأقل سعرًا'], ['price_desc', 'الأعلى سعرًا']].map(([v, t]) => `<option value="${v}" ${v === filter.sort ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <ul class="grid"></ul><div class="more"></div>`;
    const grid = $('.grid', view); let shown = 0;
    const load = async () => {
      const out = await api(`/api/ly/products?${new URLSearchParams({ ...filter, city: cityOf() ? cityId : '', limit: PAGE, offset: shown })}`);
      if (!alive()) return;
      grid.insertAdjacentHTML('beforeend', out.items.map((p) => `<li><a class="item" href="/ly#/p/${esc(p.id)}">${picture(p.images[0])}<div><span class="name">${esc(p.title_ar || p.title)}</span><span class="price">${money(p.min_price)}</span>${routeText(p)}</div></a></li>`).join(''));
      shown += out.items.length;
      $('#total').textContent = out.total ? `عدد المنتجات: ${out.total}` : '';
      const filtered = filter.q || filter.category;
      $('.more', view).innerHTML = shown < out.total && out.items.length ? '<button type="button" class="btn line wide">عرض المزيد</button>'
        : out.total ? '' : `<div class="empty">${art('search')}<h2>${filtered ? 'لا توجد منتجات مطابقة' : 'لا توجد منتجات متاحة الآن'}</h2><p>${filtered ? 'جرّب كلمة أخرى أو قسمًا آخر.' : cityOf() ? `لا توجد منتجات يمكن توصيلها إلى ${esc(cityOf().name_ar)} حاليًا. يمكنك اختيار مدينة أخرى.` : 'عد لاحقًا لرؤية المنتجات الجديدة.'}</p></div>`;
    };
    const reload = () => home(alive).catch(fail);
    $('.find', view).onsubmit = (e) => { e.preventDefault(); filter.q = e.target.q.value.trim(); reload(); };
    $('.bar select', view).onchange = (e) => { filter.sort = e.target.value; reload(); };
    view.querySelectorAll('[data-cat]').forEach((b) => { b.onclick = () => { filter.category = b.dataset.cat; reload(); }; });
    $('.more', view).onclick = (e) => { const b = e.target.closest('button'); if (b) { b.disabled = true; load().catch((x) => { b.disabled = false; toast(esc(x.message)); }); } };
    await load();
  }

  async function product(alive, id) {
    let p;
    try { p = await api(`/api/ly/products/${encodeURIComponent(id)}?city=${encodeURIComponent(cityOf() ? cityId : '')}`); } catch (e) {
      if (e.status !== 404) throw e;
      if (alive()) view.innerHTML = empty('هذا المنتج غير متاح', 'ربما نفد أو أُزيل من المتجر.', '<a class="btn" href="/ly#/">تصفّح المنتجات</a>', 'search'); return;
    }
    if (!alive()) return;
    const title = p.title_ar || p.title; document.title = `${title} | KINAN ليبيا`;
    let sku = p.skus.find((s) => s.in_stock); let qty = 1;
    const d = p.delivery;
    view.innerHTML = `<div class="product"><div class="shots">${p.images.length ? picture(p.images[0], title, false) : ''}${p.images.length > 1 ? `<div class="thumbs">${p.images.map((u, i) => `<button type="button" data-shot="${i}" aria-label="الصورة ${i + 1}" aria-pressed="${!i}"><img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join('')}</div>` : ''}</div>
      <div class="info"><h1>${esc(title)}</h1>${sku ? '<p class="price"></p>' : ''}
      ${p.skus.length > 1 ? `<fieldset><legend>اختر النوع</legend><div class="opts">${p.skus.map((s) => `<label><input type="radio" name="sku" value="${esc(s.mp_sku_id)}" ${s === sku ? 'checked' : ''} ${s.in_stock ? '' : 'disabled'}><span>${esc(s.props)}${s.in_stock ? '' : ' (نفد)'}</span></label>`).join('')}</div></fieldset>` : ''}
      <div class="ship"><p>${routeText(p)}</p>${!sku ? `<p>${cityOf() && p.availability.reason === 'not_delivered_to_city' ? `لا يتوفر توصيل هذا المنتج إلى ${esc(cityOf().name_ar)} حاليًا.` : 'هذا المنتج غير متوفر حاليًا.'}</p>` : d ? `<p>التوصيل إلى ${esc(cityOf().name_ar)} ${days(d)}. ${p.route === 'local' ? `رسوم التوصيل ${money(d.fee_lyd)}.` : 'تظهر رسوم الشحن والتوصيل كاملة في السلة قبل الطلب.'}</p>${d.due_on_delivery_lyd ? `<p>يُدفع أيضًا عند الاستلام ${money(d.due_on_delivery_lyd)}${d.due_on_delivery_note ? `: ${esc(d.due_on_delivery_note)}` : ''}</p>` : ''}` : '<p><button type="button" class="link" data-city>اختر مدينتك</button> لمعرفة رسوم التوصيل ومدته.</p>'}</div>
      ${sku ? '<div class="buy"></div>' : '<button type="button" class="btn line" data-city>اختر مدينة أخرى</button>'}
      ${p.description_ar ? `<section><h2>الوصف</h2><p class="text">${esc(p.description_ar)}</p></section>` : ''}
      <p><button type="button" class="link" data-share>مشاركة المنتج</button></p></div></div>`;
    const paint = () => { if (!sku) return; const max = Math.min(sku.stock, 50); qty = Math.min(qty, max); $('.info .price', view).textContent = money(sku.price); $('.buy', view).innerHTML = `${stepper(qty, max)}<button type="button" class="btn" data-add>أضف إلى السلة</button>`; };
    paint();
    view.querySelectorAll('[name=sku]').forEach((r) => { r.onchange = () => { sku = p.skus.find((s) => s.mp_sku_id === r.value); paint(); }; });
    $('.product', view).onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.q) { qty += Number(b.dataset.q); paint(); $(`[data-q="${b.dataset.q}"]`, view)?.focus(); } else if (b.dataset.shot) {
        $('.shots > .pic', view).src = p.images[b.dataset.shot]; view.querySelectorAll('[data-shot]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      } else if ('city' in b.dataset) chooseCity(); else if ('add' in b.dataset) {
        const line = cart.find((x) => x.offer_id === p.id && x.variant_id === sku.mp_sku_id); const max = Math.min(sku.stock, 50);
        if (line) line.qty = Math.min(line.qty + qty, max); else cart.push({ offer_id: p.id, variant_id: sku.mp_sku_id, qty: Math.min(qty, max), title, props: p.skus.length > 1 ? sku.props : '', image: p.images[0] || '' });
        saveCart(); toast('أُضيف المنتج إلى السلة. <a href="/ly#/cart">اذهب إلى السلة</a>');
      } else if ('share' in b.dataset) {
        const url = `${location.origin}/ly/p/${p.id}`;
        try { if (navigator.share) await navigator.share({ title, url }); else { await navigator.clipboard.writeText(url); toast('نُسخ رابط المنتج.'); } } catch { /* closed by the person */ }
      }
    };
  }

  // The form keeps what was typed while the cart is repainted
  const form = { name: '', phone: '', area_id: '', address: '', landmark: '', lat: null, lon: null }; let prefilled = false; let submitKey = '';
  const newKey = () => { const a = new Uint32Array(4); crypto.getRandomValues(a); return [...a].map((x) => x.toString(36)).join('-'); };
  async function checkout(alive, problem = '') {
    if (!cart.length) { view.innerHTML = empty('سلتك فارغة', 'أضف منتجًا لتبدأ طلبك.', '<a class="btn" href="/ly#/">تصفّح المنتجات</a>', 'cart'); return; }
    const user = await whoami();
    if (user?.role === 'buyer' && !prefilled) {
      prefilled = true;
      const last = (await api('/api/ly/orders').catch(() => []))[0]?.recipient;
      if (last && !form.address) { Object.assign(form, { name: last.name, phone: last.phone, address: last.address, landmark: last.landmark || '' }); if (last.city_id === cityId) form.area_id = last.area_id || ''; }
      form.name ||= user.name || '';
    }
    const city = cityOf(); let q = null; let quoteError = '';
    if (city && !city.areas.some((a) => a.id === form.area_id)) form.area_id = '';
    if (city && (form.area_id || !city.areas.length)) { try { q = await api('/api/ly/quote', 'POST', { items: cart, city_id: city.id, area_id: form.area_id || undefined }); } catch (e) { quoteError = e.message; } }
    if (!alive()) return;
    const value = (k) => esc(form[k]);
    const ready = q && q.ok && q.payment.cod;
    view.innerHTML = `<h1>السلة</h1><div class="two"><section class="stack" aria-label="المنتجات"><ul class="rows">${cart.map((x, i) => {
      const l = q?.lines[i];
      return `<li data-i="${i}"><img src="${esc(x.image)}" alt="" referrerpolicy="no-referrer"><div class="in2"><a href="/ly#/p/${esc(x.offer_id)}">${esc(x.title)}</a>${x.props ? `<span class="muted">${esc(x.props)}</span>` : ''}${l && !l.ok ? `<span class="err">${REASONS[l.reason] || 'لا يتوفر توصيل هذا المنتج إلى مدينتك'}${l.free > 0 ? `. المتوفر: ${l.free}` : ''}</span>` : ''}<div class="act">${stepper(x.qty, 50)}${l?.ok ? `<b>${money(l.line_total)}</b>` : ''}<button type="button" class="link bad" data-rm>حذف</button></div></div></li>`;
    }).join('')}</ul></section>
      <form class="panel form" novalidate><h2>عنوان التوصيل</h2>
      <label>المدينة<select name="city_id"><option value="">اختر المدينة</option>${info.cities.map((c) => `<option value="${esc(c.id)}" ${c.id === cityId ? 'selected' : ''}>${esc(c.name_ar)}</option>`).join('')}</select></label>
      ${city?.areas.length ? `<label>المنطقة<select name="area_id"><option value="">اختر المنطقة</option>${city.areas.map((a) => `<option value="${esc(a.id)}" ${a.id === form.area_id ? 'selected' : ''}>${esc(a.name_ar)}</option>`).join('')}</select></label>` : ''}
      <label>الاسم الكامل<input name="name" value="${value('name')}" autocomplete="name" maxlength="80"></label>
      <label>رقم الهاتف<input name="phone" value="${value('phone')}" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="091 234 5678"><small>نؤكد الطلب على هذا الرقم.</small></label>
      <label>العنوان<textarea name="address" autocomplete="street-address" maxlength="300">${value('address')}</textarea></label>
      <label>أقرب نقطة دالة <input name="landmark" value="${value('landmark')}" maxlength="200" placeholder="مثال: قرب المسجد (اختياري)"></label>
      ${city?.require_pin ? `<p><button type="button" class="btn line" data-pin>${form.lat ? 'تم تحديد الموقع. حدّده من جديد' : 'حدّد موقعي'}</button></p>` : ''}
      ${q ? `<h2>المجموع</h2><dl class="sum"><div><dt>المنتجات</dt><dd>${money(q.totals.items_lyd)}</dd></div>${q.deliveries.map((d) => `<div><dt>${d.route === 'local' ? 'التوصيل' : 'الشحن والتوصيل'}${days(d) ? ` <span class="muted">${days(d)}</span>` : ''}</dt><dd>${money(d.fee_lyd)}</dd></div>`).join('')}<div class="all"><dt>الإجمالي</dt><dd>${money(q.totals.total_lyd)}</dd></div>${q.totals.due_on_delivery_extra_lyd ? `<div><dt>رسوم إضافية عند الاستلام</dt><dd>${money(q.totals.due_on_delivery_extra_lyd)}</dd></div>` : ''}</dl><p>${q.payment.cod ? 'الدفع نقدًا عند الاستلام.' : `<span class="err">${REASONS[q.payment.cod_reason] || 'لا تتوفر طريقة دفع لهذا الطلب.'}</span>`}</p>` : `<p class="muted">${city ? 'اختر المنطقة لحساب التوصيل والمجموع.' : 'اختر المدينة لحساب التوصيل والمجموع.'}</p>`}
      <p class="err" id="problem" role="alert">${esc(problem || quoteError)}</p>
      ${info.preview ? '<button class="btn" disabled>الطلب متوقف في المعاينة</button>' : user?.role === 'buyer' ? `<button class="btn" id="send" ${ready ? '' : 'disabled'}>أكّد الطلب</button>` : '<a class="btn" href="/ly#/signin/cart">سجّل الدخول لإتمام الطلب</a>'}</form></div>`;
    const f = $('form', view); const again = (m) => checkout(alive, m).catch(fail);
    f.oninput = (e) => { if (e.target.name in form) { form[e.target.name] = e.target.value; e.target.removeAttribute('aria-invalid'); $('#problem').textContent = ''; } };
    f.onchange = (e) => { if (e.target.name === 'city_id') { cityId = e.target.value; write('kinan_ly_city', cityId); form.lat = form.lon = null; header(); again(); } else if (e.target.name === 'area_id') again(); };
    $('.rows', view).onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return; const i = Number(b.closest('[data-i]').dataset.i);
      if (b.dataset.q) cart[i].qty = Math.min(50, Math.max(1, cart[i].qty + Number(b.dataset.q))); else cart.splice(i, 1);
      submitKey = ''; saveCart(); again();
    };
    const pin = $('[data-pin]', view);
    if (pin) pin.onclick = () => { if (!navigator.geolocation) { $('#problem').textContent = 'جهازك لا يدعم تحديد الموقع.'; return; } pin.disabled = true; navigator.geolocation.getCurrentPosition((g) => { form.lat = g.coords.latitude; form.lon = g.coords.longitude; again(); }, () => { pin.disabled = false; $('#problem').textContent = 'تعذّر تحديد الموقع. اسمح للمتصفح باستخدامه ثم حاول مرة أخرى.'; }, { timeout: 15000 }); };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const send = $('#send'); if (!send || send.disabled) return;
      const bad = [!form.name.trim() && 'name', !/^(?:\+?218|00218|0)?9[1-5]\d{7}$/.test(form.phone.replace(/[\s()-]/g, '')) && 'phone', !form.address.trim() && 'address'].filter(Boolean);
      for (const k of ['name', 'phone', 'address']) f.elements[k].toggleAttribute('aria-invalid', false);
      if (bad.length) { for (const k of bad) f.elements[k].setAttribute('aria-invalid', 'true'); $('#problem').textContent = { name: 'اكتب الاسم الكامل.', phone: 'اكتب رقم هاتف ليبي صحيحًا، مثل 091 234 5678.', address: 'اكتب العنوان.' }[bad[0]]; f.elements[bad[0]].focus(); return; }
      send.disabled = true; send.textContent = 'جارٍ إرسال الطلب…'; submitKey ||= newKey();
      try {
        await api('/api/ly/checkout', 'POST', { key: submitKey, items: cart.map(({ offer_id, variant_id, qty }) => ({ offer_id, variant_id, qty })), expected_total_lyd: q.totals.total_lyd,
          recipient: { name: form.name, phone: form.phone, city_id: cityId, area_id: form.area_id || undefined, address: form.address, landmark: form.landmark, ...(form.lat ? { lat: form.lat, lon: form.lon } : {}) } });
        cart = []; submitKey = ''; saveCart(); location.hash = '#/orders/new';
      } catch (x) {
        if (x.status === 401) me = null;
        // the key stays, so a retry after a lost answer cannot create a second order
        again(x.code === 'COD_UNAVAILABLE' ? REASONS[x.details?.reason] || x.message : x.message);
      }
    };
  }

  function signin(alive, next, mode = 'in') {
    const isNew = mode === 'new'; const to = `#/${['cart', 'orders'].includes(next) ? next : ''}`;
    view.innerHTML = `<div class="panel stack narrow"><h1>${isNew ? 'حساب جديد' : 'تسجيل الدخول'}</h1>
      ${info.google ? `<a class="btn line" href="/auth/google?app=libya&lang=ar&next=${encodeURIComponent(to)}">المتابعة باستخدام Google</a><p class="or">أو بالبريد الإلكتروني</p>` : ''}
      <form class="form">${isNew ? '<label>الاسم<input name="name" autocomplete="name" required maxlength="80"></label>' : ''}<label>البريد الإلكتروني<input name="email" type="email" dir="ltr" autocomplete="email" required></label>
      <label>كلمة المرور<input name="password" type="password" dir="ltr" autocomplete="${isNew ? 'new-password' : 'current-password'}" required ${isNew ? 'minlength="8"' : ''}>${isNew ? '<small>8 أحرف على الأقل.</small>' : ''}</label>
      <p class="err" role="alert"></p><button class="btn">${isNew ? 'إنشاء الحساب' : 'دخول'}</button></form>
      <button type="button" class="link" data-mode>${isNew ? 'لديك حساب؟ سجّل الدخول' : 'ليس لديك حساب؟ أنشئ حسابًا'}</button>${isNew ? '' : '<button type="button" class="link" data-forgot>نسيت كلمة المرور؟</button>'}</div>`;
    const err = $('.err', view); const f = $('form', view);
    $('[data-mode]', view).onclick = () => signin(alive, next, isNew ? 'in' : 'new');
    if (!isNew) $('[data-forgot]', view).onclick = async () => { if (!f.email.value || !f.email.checkValidity()) { err.textContent = 'اكتب بريدك الإلكتروني أولًا.'; f.email.focus(); return; } try { await api('/api/auth/forgot', 'POST', { email: f.email.value, app: 'shop' }); toast('إن كان لديك حساب، فسيصلك رابط تعيين كلمة المرور بالبريد.'); } catch (e) { err.textContent = e.message; } };
    f.onsubmit = async (e) => {
      e.preventDefault(); err.textContent = ''; const b = $('button.btn', f); b.disabled = true;
      const d = Object.fromEntries(new FormData(f));
      try {
        if (isNew) await api('/api/auth/register', 'POST', { ...d, role: 'buyer', lang: 'ar', app: 'libya' });
        await api('/api/auth/login', 'POST', { email: d.email, password: d.password, app: 'shop' });
        await whoami(true); if (alive()) location.hash = to;
      } catch (x) { err.textContent = x.status === 401 ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' : x.status === 409 ? 'لهذا البريد حساب بالفعل. سجّل الدخول.' : x.status === 400 ? 'تحقق من البريد الإلكتروني وكلمة المرور.' : x.message; b.disabled = false; }
    };
  }

  const STATUS = { pending_confirmation: 'بانتظار التأكيد', confirmed: 'تم التأكيد', packed: 'جُهّز للتوصيل', dispatched: 'خرج للتوصيل', delivery_attempted: 'تعذّر التسليم', rescheduled: 'أُعيدت جدولة التوصيل', delivered: 'تم التسليم', refused: 'رُفض الاستلام', returned_to_sender: 'عاد إلى المستودع', returned: 'مُرتجع', cancelled: 'ملغى' };
  async function orders(alive, just) {
    const user = await whoami(); if (!alive()) return;
    if (!user) { location.replace('#/signin/orders'); return; }
    if (user.role !== 'buyer') { view.innerHTML = empty('هذا حساب موظف', 'سجّل الدخول بحساب عميل لرؤية طلباته هنا.', '<a class="btn" href="/ly#/account">الحساب</a>', 'security'); return; }
    const all = await api('/api/ly/orders'); if (!alive()) return;
    if (!all.length) { view.innerHTML = empty('لا توجد طلبات بعد', 'ستظهر طلباتك وحالة توصيلها هنا.', '<a class="btn" href="/ly#/">تصفّح المنتجات</a>', 'parcel'); return; }
    view.innerHTML = `<h1>طلباتي</h1>${just === 'new' ? `<p role="status">استلمنا طلبك. سنؤكده معك على الرقم <bdi dir="ltr">${esc(all[0].recipient.phone)}</bdi>.</p>` : ''}${all.map((o) => `<article class="panel order" data-id="${esc(o.id)}"><header><h2>طلب <bdi dir="ltr">${esc(o.id.slice(-8).toUpperCase())}</bdi></h2><span class="state ${['cancelled', 'refused', 'delivery_attempted'].includes(o.delivery_status) ? 'bad' : ''}">${STATUS[o.delivery_status] || ''}</span></header><p class="muted">${day(o.created_at)} · ${esc([o.recipient.city, o.recipient.area].filter(Boolean).join('، '))}</p>
      <ul class="plain">${o.lines.map((l) => `<li>${esc(l.title)}${l.props && l.props !== 'Standard' ? ` (${esc(l.props)})` : ''} × ${l.qty}</li>`).join('')}</ul><p>الإجمالي <b>${money(o.totals.total_lyd)}</b>${o.payment.method === 'cod' && !['delivered', 'cancelled', 'returned', 'refused', 'returned_to_sender'].includes(o.delivery_status) ? ' نقدًا عند الاستلام' : ''}</p>
      ${o.deliveries.filter((d) => d.tracking).map((d) => `<p>رقم التتبع: ${/^https:\/\//.test(d.tracking_url || '') ? `<a href="${esc(d.tracking_url)}" target="_blank" rel="noopener noreferrer"><bdi dir="ltr">${esc(d.tracking)}</bdi></a>` : `<bdi dir="ltr">${esc(d.tracking)}</bdi>`}</p>`).join('')}
      ${o.tracking_history.length ? `<ol class="steps">${o.tracking_history.map((t) => `<li>${esc(t.ar)} <span class="muted">${day(t.at)}</span></li>`).join('')}</ol>` : ''}${o.delivery_status === 'pending_confirmation' ? '<button type="button" class="link bad" data-cancel>إلغاء الطلب</button>' : ''}</article>`).join('')}`;
    view.querySelectorAll('[data-cancel]').forEach((b) => { b.onclick = async () => {
      if (!confirm('هل تريد إلغاء هذا الطلب؟')) return; b.disabled = true;
      try { await api(`/api/ly/orders/${b.closest('[data-id]').dataset.id}/cancel`, 'POST'); toast('أُلغي الطلب.'); } catch (e) { toast(esc(e.message)); }
      orders(alive).catch(fail);
    }; });
  }
  async function account(alive) {
    const user = await whoami(); if (!alive()) return;
    if (!user) { signin(alive, ''); return; }
    view.innerHTML = `<div class="panel stack narrow"><h1>الحساب</h1><p><b>${esc(user.name || '')}</b><br><bdi dir="ltr">${esc(user.email || user.phone || '')}</bdi></p><a class="btn line" href="/ly#/orders">طلباتي</a><button type="button" class="btn">تسجيل الخروج</button></div>`;
    $('button', view).onclick = async () => { try { await api('/api/auth/logout', 'POST'); me = null; prefilled = false; Object.assign(form, { name: '', phone: '', area_id: '', address: '', landmark: '', lat: null, lon: null }); location.hash = '#/'; } catch (e) { toast(esc(e.message)); } };
  }

  // ---------------- start ----------------
  let seq = 0;
  function fail(e) { view.innerHTML = empty('تعذّر فتح الصفحة', esc(e.message), '<button type="button" class="btn">حاول مرة أخرى</button>', 'offline'); $('button', view).onclick = () => (info ? route() : start()); }
  async function route() {
    const n = ++seq; const alive = () => n === seq;
    const shared = !location.hash && location.pathname.match(/^\/ly\/p\/([\w-]+)$/);
    const [page = '', arg = ''] = shared ? ['p', shared[1]] : location.hash.replace(/^#\/?/, '').split('/');
    document.title = 'KINAN ليبيا'; view.innerHTML = '<p class="wait" role="status">جارٍ التحميل…</p>'; scrollTo(0, 0);
    try {
      // Closed: people can still follow orders they already have
      if (!info.open && !info.preview && !['orders', 'signin', 'account'].includes(page)) view.innerHTML = empty('KINAN ليبيا يفتح قريبًا', 'نجهّز المنتجات والتوصيل داخل ليبيا. لا يمكن الطلب الآن.', '', 'store');
      else if (page === 'p') await product(alive, arg); else if (page === 'cart') await checkout(alive); else if (page === 'orders') await orders(alive, arg);
      else if (page === 'signin') signin(alive, arg); else if (page === 'account') await account(alive); else await home(alive);
    } catch (e) { if (alive()) fail(e); }
  }
  async function start() {
    try { info = await api('/api/ly/info'); } catch (e) { fail(e); return; }
    header();
    if (info.preview) { $('#notice').textContent = 'معاينة للموظفين: المتجر مغلق أمام العملاء، ولا يمكن إرسال طلب.'; $('#notice').hidden = false; }
    $('#city').onclick = () => chooseCity();
    const q = new URLSearchParams(location.search);
    if (q.has('login_error')) { history.replaceState(null, '', location.pathname + location.hash); toast('تعذّر تسجيل الدخول باستخدام Google. حاول مرة أخرى.'); }
    addEventListener('hashchange', () => { $('#toast').hidden = true; route(); }); addEventListener('storage', (e) => { if (e.key === 'kinan_ly_cart') { cart = read('kinan_ly_cart', []); header(); } });
    route();
  }
  start();
})();
