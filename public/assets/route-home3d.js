/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan Shop route module "home3d" — the 3D home page, loaded on demand by core.js
   (lazyRoute). With /shop?home=plain nothing here is downloaded and the home page opens on the products alone.
   Shared helpers and state live in core.js as global script bindings. */

// Departments that have a 3D picture; the others stay reachable from the chips row under the hero.
const DEPT_ART = { 'home-decor': 'home', electronics: 'tech', beauty: 'beauty', 'baby-kids': 'kids', toys: 'kids', fashion: 'fashion', pets: 'pets' };
const art = (name, width, height, lazy = true) => `<img src="/assets/home3d-${name}.webp?v=3" alt="" width="${width}" height="${height}" decoding="async"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'}>`;

let styles;
function loadStyles() {
  styles ||= new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = '/assets/home3d.css';
    link.onload = link.onerror = () => resolve();
    document.head.append(link);
  });
  return styles;
}

function pickDepartments() {
  const used = new Set();
  return depts().filter((d) => {
    const a = DEPT_ART[d.id];
    if (!a || used.has(a)) return false;
    used.add(a); return true;
  });
}
const TILES = 8;
/** Tiles on the home page: the departments with a studio picture first, then the others with their 3D object, eight at most. */
function homeTiles() {
  const first = pickDepartments().slice(0, TILES).map((d) => [d, art(DEPT_ART[d.id], 200, 200)]);
  const shown = new Set(first.map(([d]) => d.id));
  const more = depts().filter((d) => !shown.has(d.id) && !DEPT_ART[d.id] && Object.hasOwn(DEPT_OBJECT, d.id)).slice(0, TILES - first.length)
    .map((d) => [d, KinanUI.renderArt(DEPT_OBJECT[d.id]).replace('<img ', '<img loading="lazy" ')]);
  return [...first, ...more];
}

/** Hero and department tiles, above the page that home() already painted. */
async function homePreview(view) {
  await loadStyles();
  if (!view.isConnected || view.querySelector('.h3')) return;
  const t = (s) => esc(KinanLang.t(s));
  const tiles = homeTiles();
  view.insertAdjacentHTML('afterbegin', `<div class="h3">
    <section class="h3-hero">
      <div class="h3-copy">
        <h2>${t('All the shops in one cart')}</h2>
        <p>${t('Order from different sellers and pay once. We bring your order together and you follow every step.')}</p>
        <div class="h3-actions"><button type="button" class="h3-key" data-h3-products>${t('Start shopping')}</button>${cfg.deals ? `<a class="h3-line" href="#/deals">${t('Today’s deals')}</a>` : ''}</div>
      </div>
      ${art('hero', 899, 684, false)}
    </section>
    ${tiles.length > 1 ? `<section><h2 class="h3-title">${t('Shop by department')}</h2><div class="h3-depts">${tiles.map(([d, picture]) => `<a href="#/x/${esc(d.id)}">${picture}<b>${esc(KinanLang.lang === 'ar' && d.name_ar ? d.name_ar : d.name)}</b></a>`).join('')}</div></section>` : ''}
  </div>`);
  view.querySelector('[data-h3-products]').onclick = () => view.querySelector('#results')?.scrollIntoView({ block: 'start' });
}

/** Promise, app and seller bands. They sit inside the product grid, so endless scrolling cannot push them out of reach. */
async function homePreviewBands(view) {
  await loadStyles();
  const grid = view.querySelector('#results .grid');
  if (!view.isConnected || !grid || grid.querySelector('.h3-bands')) return;
  const t = (s) => esc(KinanLang.t(s));
  const cards = grid.querySelectorAll(':scope > .card');
  const promise = `<div class="h3-bands h3-why">
    <section class="h3-price"><div><h2>${t('See the shipping cost before you pay')}</h2><p>${t('Products marked DDP include duties and taxes, with nothing to pay on delivery.')}</p></div>${art('price', 320, 217)}</section>
    <section><div><h3>${t('One cart for many shops')}</h3><p>${t('Pay once, and we bring your parcels together.')}</p></div>${art('cart', 190, 209)}</section>
    <section><div><h3>${t('Follow every step')}</h3><p>${t('From payment to your door, in four clear stages.')}</p></div>${art('track', 197, 202)}</section>
  </div>`;
  const more = `<div class="h3-bands h3-more">
    <section class="h3-app"><div><h2>${t('Get the Kinan Shop app')}</h2><p>${t('Shop and follow your orders from your phone.')}</p><a class="h3-key" href="/download">${t('Download the app')}</a></div>${art('app', 235, 448)}</section>
    <section class="h3-sell"><div><h3>${t('Sell on Kinan')}</h3><a class="h3-key" href="/seller">${t('Seller Center')}</a></div>${art('sell', 212, 172)}</section>
    <section class="h3-ship"><div><h3>${t('Send a parcel with Kinan Ship')}</h3><a class="h3-key" href="/ship">Kinan Ship</a></div>${art('ship', 157, 178)}</section>
  </div>`;
  const after = cards[Math.min(cards.length, 10) - 1];
  if (after) after.insertAdjacentHTML('afterend', promise);
  grid.insertAdjacentHTML('beforeend', more);
}

export { homePreview, homePreviewBands };
