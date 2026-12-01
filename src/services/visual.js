// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Search by photo: the shopper takes or picks a picture, the AI says what the product is
 * (the words a shopper would type, plus a few alternatives), and Kinan finds the closest products.
 * The photo is used for this one question only and is not kept.
 */
const { httpError } = require('../auth');

const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'for', 'with', 'of', 'in', 'to', 'set', 'pcs', 'new', 'women', 'men']);
const words = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));

const phrases = (values, max) => Array.isArray(values)
  ? values.filter((x) => typeof x === 'string').slice(0, max).map((x) => x.trim().slice(0, 60)).filter((x) => words(x).length)
  : [];

function constraints(data) {
  return {
    required: (Array.isArray(data?.required) ? data.required.slice(0, 5) : []).map((group) => phrases(group, 5)).filter((group) => group.length),
    excluded: phrases(data?.excluded, 12)
  };
}

const singular = (word) => word.length > 4 && word.endsWith('ies') ? word.slice(0, -3) + 'y'
  : word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;

function titleMatcher(data) {
  const shape = constraints(data);
  const required = shape.required.map((group) => group.map((phrase) => words(phrase).map(singular)));
  const excluded = shape.excluded.map((phrase) => words(phrase).map(singular));
  return (title) => {
    const tokens = words(title).map(singular);
    const contains = (part) => tokens.some((_, i) => part.every((word, j) => tokens[i + j] === word));
    return required.every((group) => group.some(contains)) && !excluded.some(contains);
  };
}

const SCHEMA = {
  type: 'object',
  properties: {
    found: { type: 'boolean', description: 'false if the photo shows no product that could be bought (a person, a landscape, a blank image…).' },
    query: { type: 'string', description: 'What the product is, as 2–5 English words a shopper would type (e.g. "led strip lights", "dog harness").' },
    alternatives: { type: 'array', items: { type: 'string' }, description: '3–6 other short English searches for the same or very similar products (synonyms, the general type).' },
    required: { type: 'array', items: { type: 'array', items: { type: 'string' } }, description: 'One group per essential product feature. Each group contains interchangeable English title phrases. A product title must match at least one phrase in each group. Include the intended device or vehicle when essential, and every major component when the photo shows a complete kit.' },
    excluded: { type: 'array', items: { type: 'string' }, description: 'Specific English title phrases for common false matches, such as a cover for the item or the wrong vehicle. Do not exclude a word that would often appear in a correct product title.' },
    colour: { type: 'string', description: 'Main colour in English, or empty.' },
    category: { type: 'string', description: 'Best Kinan category id from the list, or empty.' }
  },
  required: ['found', 'query', 'alternatives', 'colour', 'category', 'required', 'excluded']
};

/** Score live products against the AI's words: title words count most, keywords and category help. */
function match(d, limit = 40, { country, city } = {}) {
  const matchesTitle = titleMatcher(d);
  const libya = require('./libya');
  if (country === 'LY' && libya.open()) {
    const queries = [d.query, ...(d.alternatives || [])].slice(0, 4);
    const offers = queries.flatMap((q) => libya.browse({ q, city, limit }).items);
    return [...new Map(offers.map((offer) => [offer.id, offer])).values()].filter((offer) => matchesTitle(offer.title)).slice(0, limit);
  }
  const main = words(d.query);
  const alt = [...new Set((d.alternatives || []).flatMap(words))].filter((w) => !main.includes(w));
  const colour = words(d.colour)[0];
  return require('./catalog').rankedProducts(country, (listing) => {
    if (!matchesTitle(listing.title)) return 0;
    const tokens = words(listing.title + ' ' + (listing.keywords || []).join(' '));
    const exact = new Set(tokens);
    let score = 0;
    for (const word of main) if (exact.has(word) || tokens.some((x) => x.length > 3 && (x.startsWith(word) || word.startsWith(x)))) score += 3;
    for (const word of alt) if (exact.has(word)) score += 1;
    if (!score) return 0;
    if (main.length && main.every((word) => exact.has(word))) score += 4;
    if (d.category && (listing.category || 'other') === d.category) score += 1;
    if (colour && exact.has(colour)) score += 1;
    return score;
  }, limit);
}

async function search(image, market) {
  const img = String(image || '');
  if (!IMG.test(img)) throw httpError(400, 'Choose a photo (JPEG, PNG or WebP)');
  if (img.length > 3.5 * 1024 * 1024) throw httpError(413, 'The photo is too large');
  const ai = require('./ai');
  if (!ai.enabled()) throw httpError(503, 'Search by photo is not available right now');
  const cats = require('./shipping').CATEGORIES.map(([id, en]) => `${id} (${en})`).join(', ');
  let d;
  try {
    d = await ai.structured({
      system: 'You help shoppers find products from a photo. Identify the main product in the picture and give the words a shopper would search with. Ignore people, backgrounds and brand names. Preserve what is being sold, whether it is one part or a kit. For motorcycle brake levers shown with handlebar grips, require motorcycle (or motorbike), a brake lever phrase, and a grip phrase. Exclude bicycle and brake lever covers. Alternatives must still describe the complete photographed product, never an isolated component.',
      name: 'photo_search', schema: SCHEMA, images: [img], maxTokens: 400, timeoutMs: 30000, kind: 'image_search',
      text: `Kinan categories: ${cats}. What product is in this photo?`
    });
  } catch (e) { throw httpError(503, 'Search by photo is busy — try again in a moment'); }
  if (!d.found || !String(d.query || '').trim()) return { query: '', alternatives: [], items: [], message: 'No product found in this photo' };
  const items = market?.recognitionOnly ? [] : match(d, 40, market);
  return { query: String(d.query).trim().slice(0, 80), alternatives: (d.alternatives || []).map((x) => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 6), category: d.category || '', criteria: constraints(d), items };
}

module.exports = { search, match, words, titleMatcher };
