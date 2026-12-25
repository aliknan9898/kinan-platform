/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan Shop route module "shops" — loaded on demand by core.js (lazyRoute). Shared helpers and state live in core.js
   as global script bindings; this file holds the route pages and the helpers only they use. Moved verbatim from shop.html. */
async function shopsList() {
  const v = $('#view'); v.innerHTML = KinanUI.renderBand({ title: 'Shops', art: 'store' }) + '<div class="skeleton" style="height:160px"></div>';
  const shops = await api('/api/shops');
  v.innerHTML = `<a class="back" href="#/">${ICONS.back} All products</a>
    ${KinanUI.renderBand({ title: 'Shops', desc: 'Independent Kinan sellers. Mix products from any of them in one cart.', art: 'store' })}
    ${shops.length ? `<div class="shopgrid">${shops.map((sh) => `<a class="panel shopcard" href="#/s/${esc(sh.id)}">${shopLogo(sh, 'lg')}<div class="stack" style="gap:2px"><b>${esc(sh.name)}</b><span class="muted small">${sh.products} product${sh.products === 1 ? '' : 's'}</span>${sh.description ? `<span class="small" dir="auto" data-no-tr style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(sh.description)}</span>` : ''}</div></a>`).join('')}</div>`
      : KinanUI.renderEmpty({ title: 'No shops yet', desc: 'Sellers are setting up. Check back soon.' })}`;
}

function storefrontStars(rating, count) {
  const score = Math.max(0, Math.min(5, Number(rating) || 0));
  return `<span class="storefront-stars" title="${score} / 5"><span class="star-track" aria-hidden="true">★★★★★<span style="width:${score * 20}%">★★★★★</span></span><b>${score} / 5</b>${count === undefined ? '' : `<span class="muted">(${count})</span>`}</span>`;
}

async function shopPage(sellerId) {
  const view = $('#view');
  // .storefront hides the phone header (shop.css), so the cover starts at the top of the screen from the first paint
  view.innerHTML = `<div class="storefront stack-lg"><div class="storefront-hero"><div class="storefront-cover"></div></div>${skeletonGrid()}</div>`;
  const hash = location.hash;
  const shopUrl = '/api/shops/' + encodeURIComponent(sellerId);
  const reviewUrl = '/api/buyer/shops/' + encodeURIComponent(sellerId) + '/review';
  const reviewSummary = api(shopUrl + '/reviews').catch(() => null);
  const sh = await api(shopUrl);
  if (location.hash !== hash || !view.isConnected) return;
  const kinanCover = sh.cover === '/assets/kinan-store-cover.jpg';
  const arabic = KinanLang.lang === 'ar';
  const sold = Number(sh.sold) || 0;
  view.innerHTML = `<div class="storefront stack-lg">
      <header class="panel storefront-hero">
        <div class="storefront-cover">${sh.cover ? `<img${kinanCover && !arabic ? ' class="from-left"' : ''} src="${esc(kinanCover && arabic ? '/assets/kinan-store-cover-ar.jpg' : sh.cover)}" alt="" fetchpriority="high">` : ''}
          <div class="storefront-actions"><a href="#/shops" aria-label="${esc(KinanLang.t('Shops'))}">${ICONS.back}</a><button type="button" id="sshare" aria-label="${esc(KinanLang.t('Share'))}">${ICONS.share}</button></div>
        </div>
        <div class="storefront-identity">
          ${shopLogo(sh, 'lg')}
          <div class="stack" style="gap:4px;min-width:0"><h1 dir="auto">${esc(sh.name)}</h1>${sh.official ? '<span class="pill ok official-pill">Official Kinan store</span>' : ''}
            <div class="storefront-stats"><button type="button" class="storefront-rating-link" id="shop-rating">No reviews yet</button>${sold ? `<span aria-hidden="true">·</span><span data-no-tr>${arabic ? `المبيعات: <b>${K.num(sold)}</b>` : `<b>${K.num(sold)}</b> sold`}</span>` : ''}</div></div>
        </div>
        ${sh.description ? `<button type="button" class="storefront-description" id="shop-description" aria-expanded="false" dir="auto" data-no-tr>${esc(sh.description)}</button>` : ''}
        ${sh.operator ? `<p class="small muted" style="padding:0 16px 12px;margin:0">${esc(KinanLang.t('Operated by KINAN COMMERCE LTD'))}</p>` : ''}
      </header>
      <section class="stack" aria-label="${esc(KinanLang.t('Products'))}">
        <div id="results">${skeletonGrid()}</div>
        <button type="button" class="btn ghost" id="shop-more-products" hidden>Show more products</button>
      </section>
      <section class="panel stack" aria-labelledby="shop-reviews-title">
        <h2 id="shop-reviews-title" tabindex="-1">Shop reviews</h2>
        <div class="stack" id="shop-review-list"></div>
        <button type="button" class="btn sm ghost" id="shop-more-reviews" hidden>More reviews</button>
        <div id="shop-review-action"></div>
      </section>
      <details class="panel flat small"><summary><b>Return policy</b></summary><p class="desc" style="margin-top:8px">${esc(sh.return_policy)}</p></details>
    </div>`;
  const layout = view.querySelector('.storefront');
  const results = layout.querySelector('#results');
  const more = layout.querySelector('#shop-more-products');
  let offset = 0;
  let requestVersion = 0;
  const load = async (append = false) => {
    const version = ++requestVersion;
    if (!append) { offset = 0; results.innerHTML = skeletonGrid(); more.hidden = true; }
    more.disabled = true;
    const sq = new URLSearchParams({ seller_id: sellerId, view: 'card', limit: catalogPageSize, offset }).toString();
    try {
      const d = await api('/api/catalog?' + sq);
      if (version !== requestVersion || !layout.isConnected) return;
      followPrices(sq, d.items);
      const cards = d.items.map(productCard).join('');
      if (append) results.querySelector('.grid').insertAdjacentHTML('beforeend', cards);
      else results.innerHTML = cards ? `<div class="grid">${cards}</div>` : KinanUI.renderEmpty({ art: 'waiting', title: 'New products are on the way' });
      offset += d.items.length;
      more.hidden = offset >= d.total || !d.items.length;
    } catch (error) {
      if (version !== requestVersion || !layout.isConnected) return;
      if (append) toast(error.message);
      else results.innerHTML = `<p class="err">${esc(error.message)}</p>`;
    } finally { if (version === requestVersion) more.disabled = false; }
  };
  more.onclick = () => load(true);
  layout.querySelector('#sshare').onclick = () => shareLink(location.origin + '/s/' + sh.id, sh.name);
  // The description is one line; a tap shows all of it
  const description = layout.querySelector('#shop-description');
  if (description) description.onclick = () => description.setAttribute('aria-expanded', String(description.getAttribute('aria-expanded') !== 'true'));
  layout.querySelector('#shop-rating').onclick = () => {
    const heading = layout.querySelector('#shop-reviews-title');
    heading.scrollIntoView({ block: 'start' });
    heading.focus({ preventScroll: true });
  };
  void load();

  function renderReviews(data, loadNext, append = false) {
    if (!layout?.isConnected || hash !== location.hash) return;
    const summary = layout.querySelector('#shop-rating');
    if (data.count) summary.innerHTML = storefrontStars(data.average, data.count);
    const list = layout.querySelector('#shop-review-list');
    const cards = data.reviews.map((r) => `<article class="storefront-review" data-shop-review><div class="row between"><b dir="auto" data-no-tr>${esc(r.name)}</b>${storefrontStars(r.rating)}</div><div class="row between"><span class="muted small">Verified purchase</span>${r.id ? flagButton(`data-revreport="${esc(r.id)}"`) : ''}</div>${r.text ? `<p dir="auto" data-no-tr>${esc(r.text)}</p>` : ''}</article>`).join('');
    if (append) list.insertAdjacentHTML('beforeend', cards);
    else list.innerHTML = cards || '<p class="muted">No reviews yet</p>';
    for (const f of list.querySelectorAll('[data-revreport]')) f.onclick = () => report('review', { id: f.dataset.revreport });
    const next = list.querySelectorAll('[data-shop-review]').length;
    const button = layout.querySelector('#shop-more-reviews');
    button.hidden = next >= data.count;
    button.onclick = () => loadNext(next, button);
  }

  async function retryReviews(start = 0, button) {
    if (button) button.disabled = true;
    try { renderReviews(await api(shopUrl + '/reviews?offset=' + start), retryReviews, start > 0); }
    catch (error) { if (layout.isConnected) toast(error.message); }
    finally { if (button) button.disabled = false; }
  }

  async function reviewAction() {
    if (sessionReady) await sessionReady;
    if (!layout.isConnected || hash !== location.hash) return;
    const box = layout.querySelector('#shop-review-action');
    if (!me || me.role !== 'buyer') {
      box.innerHTML = `<a class="btn sm ghost" href="#/signin/${encodeURIComponent('/s/' + sh.id)}">Sign in to review this shop</a>`;
      return;
    }
    const access = await api(reviewUrl).catch(() => null);
    if (!box.isConnected || !access) return;
    if (!access.can_review) {
      box.innerHTML = access.reviewed ? '<p class="muted small">You have already reviewed this shop (reviews appear after Kinan checks them)</p>' : '<p class="muted small">You can review a shop after receiving an order from it</p>';
      return;
    }
    box.innerHTML = `<form class="stack storefront-review"><h3>Review this shop</h3>
      <label class="field">Rating<select name="rating" required><option value="">Choose 1 to 5 stars</option>${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} / 5</option>`).join('')}</select></label>
      <label class="field">Comment<textarea name="text" rows="3" maxlength="1500" placeholder="What did you think? (optional)"></textarea></label>
      <div class="row"><button class="btn sm">Post review</button></div><p class="err" role="status"></p></form>`;
    const form = box.querySelector('form');
    form.onsubmit = async (event) => {
      event.preventDefault();
      const fields = new FormData(form);
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        await api(reviewUrl, 'POST', { rating: Number(fields.get('rating')), text: fields.get('text') });
        if (box.isConnected) {
          box.innerHTML = `<p class="muted small">${esc(KinanLang.t('Thanks! Your review will appear after Kinan checks it.'))}</p>`;
          void retryReviews();
        }
      } catch (error) { form.querySelector('[role=status]').textContent = error.message; }
      finally { button.disabled = false; }
    };
  }
  const reviews = await reviewSummary;
  if (reviews) renderReviews(reviews, retryReviews);
  else if (layout.isConnected) layout.querySelector('#shop-review-list').textContent = KinanLang.t('Could not load shop reviews');
  void reviewAction();
}

export { shopPage, shopsList };
