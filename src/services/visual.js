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

// Titles for a motor vehicle part that are really for a bicycle, or only a cover / protector for the part.
const NOT_MOTOR = ['bicycle', 'mtb', 'mountain bike', 'road bike', 'bmx', 'cycling', 'fixie'];
const MOTOR = /\b(motorcycle|motorbike|motor bike|moto|dirt bike|pit bike|atv|quad|scooter)\b/i;
const ACCESSORY_ONLY = ['lever cover', 'lever covers', 'grip cover', 'grip covers', 'lever protector', 'lever guard sticker', 'sticker', 'decal'];

/**
 * The photographed product's rules, cleaned. `kind` is "kit" (several parts sold together) or "single";
 * `primary` is the part every similar result must still be (the brake lever of a lever + grip kit).
 */
function constraints(data) {
  const required = (Array.isArray(data?.required) ? data.required.slice(0, 5) : []).map((group) => phrases(group, 5)).filter((group) => group.length);
  const excluded = phrases(data?.excluded, 12);
  const kind = data?.kind === 'kit' ? 'kit' : data?.kind === 'single' ? 'single' : (required.length >= 3 ? 'kit' : 'single');
  let primary = phrases(data?.primary, 5);
  // A motorised-vehicle part: bicycle parts and lone covers are never a match
  const motor = required.some((group) => group.some((x) => MOTOR.test(x))) || MOTOR.test(String(data?.query || ''));
  if (motor) for (const word of [...NOT_MOTOR, ...ACCESSORY_ONLY]) if (!excluded.includes(word) && excluded.length < 20) excluded.push(word);
  // the primary part must be one of the required groups (the first component after the vehicle when not given)
  if (!primary.length || !required.some((group) => primary.some((x) => group.includes(x)))) {
    primary = (required.find((group) => !group.some((x) => MOTOR.test(x))) || required[0] || []).slice();
  }
  return { required, excluded, kind, primary };
}

const singular = (word) => word.length > 4 && word.endsWith('ies') ? word.slice(0, -3) + 'y'
  : word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;

/**
 * How well a supplier title fits the photo: 'exact' (every required group, nothing excluded), 'similar' (the same kind
 * of product: the vehicle and the primary part, and for a kit at least two of its parts) or null.
 */
function relevance(data) {
  const shape = data && data.kind && data.primary ? data : constraints(data);
  const prep = (phrase) => words(phrase).map(singular);
  const required = shape.required.map((group) => group.map(prep));
  const excluded = shape.excluded.map(prep);
  const primary = (shape.primary || []).map(prep);
  const vehicle = shape.required.findIndex((group) => group.some((x) => MOTOR.test(x)));
  return (title) => {
    const tokens = words(title).map(singular);
    if (!tokens.length) return null;
    const contains = (part) => part.length && tokens.some((_, i) => part.every((word, j) => tokens[i + j] === word));
    if (excluded.some(contains)) return null;
    const hits = required.map((group) => group.some(contains));
    if (hits.every(Boolean)) return { tier: 'exact', score: 100 + hits.length };
    // similar products may word a part differently ("brake clutch levers"): every word of the phrase, in any order
    const loose = (part) => part.length && part.every((word) => tokens.includes(word));
    const near = required.map((group) => group.some(loose));
    if (near.every(Boolean)) return { tier: 'similar', score: 60 + near.length };
    if (primary.length && !primary.some(loose)) return null;
    if (vehicle >= 0 && !near[vehicle]) return null;
    const parts = near.filter((hit, i) => hit && i !== vehicle).length;
    if (shape.kind === 'kit' && parts < Math.min(2, required.length - (vehicle >= 0 ? 1 : 0))) {
      // a set of the primary part (pair of levers, "lever set") is still similar to a kit; a lone extra part is not
      if (!/\b(set|kit|pair|combo|pcs|piece)\b/i.test(title)) return null;
    }
    return { tier: 'similar', score: 10 + parts * 5 + near.filter(Boolean).length };
  };
}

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
    kind: { type: 'string', enum: ['kit', 'single'], description: '"kit" when the photo shows several different parts sold together (e.g. brake levers with handlebar grips); "single" for one item (or a pair of the same item).' },
    components: { type: 'array', items: { type: 'string' }, description: 'The visible parts in English (e.g. ["brake lever", "clutch lever", "handlebar grips"]); one entry for a single item.' },
    primary: { type: 'array', items: { type: 'string' }, description: 'Interchangeable English title phrases for the main part — the one a similar product must still be (e.g. ["brake lever", "brake levers", "clutch lever"]).' },
    required: { type: 'array', items: { type: 'array', items: { type: 'string' } }, description: 'One group per essential product feature. Each group contains interchangeable English title phrases. A product title must match at least one phrase in each group. Include the intended device or vehicle when essential, and every major component when the photo shows a complete kit.' },
    excluded: { type: 'array', items: { type: 'string' }, description: 'Specific English title phrases for common false matches, such as a cover for the item or the wrong vehicle. Do not exclude a word that would often appear in a correct product title.' },
    colour: { type: 'string', description: 'Main colour in English, or empty.' },
    category: { type: 'string', description: 'Best Kinan category id from the list, or empty.' }
  },
  required: ['found', 'query', 'alternatives', 'colour', 'category', 'kind', 'components', 'primary', 'required', 'excluded']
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
      system: 'You help shoppers find products from a photo. Identify the main product in the picture and give the words a shopper would search with. Ignore people, backgrounds and brand names. Look at the shape, material and every visible part, and say whether it is a complete kit or one part. Preserve what is being sold, whether it is one part or a kit. For motorcycle brake levers shown with handlebar grips, require motorcycle (or motorbike), a brake lever phrase, and a grip phrase. Exclude bicycle and brake lever covers; the primary part is the brake lever. Alternatives must still describe the complete photographed product, never an isolated component.',
      name: 'photo_search', schema: SCHEMA, images: [img], maxTokens: 600, timeoutMs: 30000, kind: 'image_search',
      text: `Kinan categories: ${cats}. What product is in this photo?`
    });
  } catch (e) { throw httpError(503, 'Search by photo is busy — try again in a moment'); }
  if (!d.found || !String(d.query || '').trim()) return { query: '', alternatives: [], items: [], message: 'No product found in this photo' };
  const items = market?.recognitionOnly ? [] : match(d, 40, market);
  return { query: String(d.query).trim().slice(0, 80), alternatives: (d.alternatives || []).map((x) => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 6), category: d.category || '',
    components: phrases(d.components, 8), criteria: constraints(d), items };
}

module.exports = { search, match, words, titleMatcher, relevance, constraints };
