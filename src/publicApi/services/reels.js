// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Reels. The feed shows KINAN's public reels or the partner's own. A generated reel is a scene list that the hosted
   player animates in the browser from the product's photos: nothing is rendered to a video file. */
'use strict';
const pg = require('../pg');
const kc = require('../crypto');
const { config } = require('../../config');
const page = require('./page');
const { fail, notFound } = require('../errors');

const TEMPLATES = { showcase: ['zoom-in', 'pan-left', 'zoom-out'], slideshow: ['fade', 'fade', 'fade'], dynamic: ['pan-right', 'zoom-in', 'pan-left'] };
const urls = (id) => ({ player_url: `${config.publicBaseUrl}/api/v1/player/${id}`, embed_html: `<iframe src="${config.publicBaseUrl}/api/v1/player/${id}" width="360" height="640" style="border:0" allow="autoplay" loading="lazy" title="Product reel"></iframe>` });
const view = (r) => ({ reel_id: r.id, source: 'mine', product_id: r.product_id, title: r.title, template: r.template, locale: r.locale, scenes: r.scenes, duration_ms: r.scenes.reduce((a, s) => a + s.duration_ms, 0), ...urls(r.id), created_at: new Date(r.created_at).toISOString() });
async function list(ctx, { source = 'mine', limit = 20, cursor }) {
  if (source === 'mine') { const r = await page(ctx, 'api_reels', { type: 'reels', limit, cursor }); return { data: r.rows.map(view), next_cursor: r.next_cursor }; }
  const all = require('../../services/storefront/reels').reelable().sort((a, b) => (a.id < b.id ? 1 : -1)); const from = cursor ? all.findIndex((l) => l.id < cursor) : 0; const rows = from < 0 ? [] : all.slice(from, from + limit);
  return {
    data: rows.map((l) => ({ reel_id: l.id, source: 'kinan', product_id: l.id, title: l.title, template: null, locale: 'en', scenes: [...(l.own_images || []), ...(l.images || [])].slice(0, 6).map((image) => ({ image, text: '', motion: 'zoom-in', duration_ms: 2500 })), duration_ms: Math.min(6, (l.own_images || []).length + (l.images || []).length) * 2500, player_url: `${config.publicBaseUrl}/p/${l.id}`, embed_html: null, created_at: l.created_at ? new Date(l.created_at).toISOString() : null })),
    next_cursor: rows.length && from + limit < all.length ? rows[rows.length - 1].id : null
  };
}
async function generate(ctx, { product_id: id, template = 'showcase', locale = 'en', captions }) {
  const p = await require('./products').get(ctx, id); if (!p.images.length) throw fail(422, 'NO_IMAGES', 'The product has no photos');
  const title = p.translations?.[locale]?.title || p.title; const text = captions || [title, ...String(p.translations?.[locale]?.description || p.description).split(/[\n.]+/).map((s) => s.trim()).filter((s) => s.length > 3 && s.length < 90)];
  const n = Math.min(6, Math.max(3, p.images.length)); const motions = TEMPLATES[template];
  const scenes = Array.from({ length: n }, (_, i) => ({ image: p.images[i % p.images.length], text: (text[i] || '').slice(0, 90), motion: motions[i % motions.length], duration_ms: 2600 }));
  return view(await pg.one('INSERT INTO api_reels (id, partner_id, env, product_id, title, template, locale, scenes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *', [kc.id('rel'), ctx.partner.id, ctx.env, p.product_id, title.slice(0, 200), template, locale, JSON.stringify(scenes)]));
}
/** Public page for sharing and embedding: only the reel's own photos and captions, no account data. */
async function player(id) {
  const r = await pg.one(`SELECT r.* FROM api_reels r JOIN api_partners p ON p.id = r.partner_id WHERE r.id = $1 AND p.status = 'active'`, [id]); if (!r) throw notFound('Reel');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`); const nonce = kc.random(22);
  const move = { 'zoom-in': 'scale(1.15)', 'zoom-out': 'scale(1)', 'pan-left': 'scale(1.12) translateX(-4%)', 'pan-right': 'scale(1.12) translateX(4%)', fade: 'none' };
  const html = `<!DOCTYPE html><html lang="${esc(r.locale)}" dir="${r.locale === 'ar' ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(r.title)}</title>
<style nonce="${nonce}">html,body{margin:0;height:100%;background:#0d1512;overflow:hidden;font:600 20px/1.4 system-ui,sans-serif}figure{position:absolute;inset:0;margin:0;opacity:0;transition:opacity .5s}figure.on{opacity:1}img{width:100%;height:100%;object-fit:cover;transition:transform 3.2s ease-out}${Object.entries(move).map(([k, v]) => `.on .${k}{transform:${v}}`).join('')}.zoom-out{transform:scale(1.15)}figcaption{position:absolute;inset-inline:0;bottom:0;padding:64px 20px 32px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.72));text-align:center}@media(prefers-reduced-motion:reduce){img{transition:none}}</style>
${r.scenes.map((s, i) => `<figure${i ? '' : ' class="on"'}><img class="${esc(s.motion)}" src="${esc(s.image)}" alt="${esc(s.text || r.title)}">${s.text ? `<figcaption>${esc(s.text)}</figcaption>` : ''}</figure>`).join('')}
<script nonce="${nonce}">const f=[...document.querySelectorAll('figure')];let i=0;setInterval(()=>{f[i].className='';i=(i+1)%f.length;f[i].className='on'},2600)</script></html>`;
  return { html, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': `default-src 'none'; img-src 'self' https: http://localhost:* http://127.0.0.1:*; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; frame-ancestors *; base-uri 'none'` } };
}
module.exports = { list, generate, player, TEMPLATES };
