// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Motion and icons for the introduction pages. The pages are complete without this file.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // One icon per delivery stage: green = finished, amber = on its way.
  const PATHS = {
    card: 'M3 5h18v14H3zM3 10h18M7 15h4', cart: 'M3 4h3l2.5 11h10l2-8H7M9 20h.01M17 20h.01',
    home: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6', label: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
    hand: 'm12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', plane: 'M3 13l18-9-6 17-4-7z',
    van: 'M2 6h12l4.5 5 3.5 1.2V17H2zM14 6v5.5h4.8M9 6v11M6.5 19.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6M17.5 19.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6', check: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 12.3l2.7 2.7L16 9.5'
  };
  const ship = document.body.classList.contains('ship-theme');
  const order = ship ? ['card', 'hand', 'plane', 'check'] : ['card', 'home', 'van', 'check'];
  document.querySelectorAll('.stages li').forEach((li, i) => {
    if (!order[i]) return;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', `stage-ico ${i === 0 || i === order.length - 1 ? 'go' : 'wait'}`);
    const path = document.createElementNS(NS, 'path'); path.setAttribute('d', PATHS[order[i]]);
    svg.append(path); li.prepend(svg);
  });

  const header = document.querySelector('.header');
  const shade = () => header?.classList.toggle('scrolled', scrollY > 12);
  addEventListener('scroll', shade, { passive: true }); shade();

  if (calm) return;

  // Cards rise in as they are reached. Anything already on screen is never hidden.
  const targets = document.querySelectorAll('.section-head, .cards article, .feature-grid article, .suite-card, .steps li, .stages li, .closing');
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      seen.unobserve(e.target); e.target.classList.remove('rise');
    }), { rootMargin: '0px 0px -6% 0px' });
    targets.forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.style.setProperty('--i', [...el.parentElement.children].indexOf(el) % 4);
      el.classList.add('rise'); seen.observe(el);
    });
  }

  // 3D tilt that follows a mouse; touch screens keep the calm CSS float.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('[data-tilt]').forEach((el) => {
      const max = Number(el.dataset.tilt) || 5;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 2 * max}deg`);
        el.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - .5) * -2 * max}deg`);
      });
      el.addEventListener('pointerleave', () => { el.style.removeProperty('--ry'); el.style.removeProperty('--rx'); });
    });
  }
})();
