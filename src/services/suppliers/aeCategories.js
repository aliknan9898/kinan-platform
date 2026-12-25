// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * AliExpress's own category tree, matched to Kinan's departments, so the best sellers can be read category by category
 * (every department and its shop is filled, not only the ones the general feeds happen to contain).
 * VERIFY: aliexpress.ds.category.get and the feed's category_id come from the public documentation; if AliExpress
 * refuses them the import carries on with the feeds and the keywords.
 */
const db = require('../../db');
const ID = 'ae_categories';
const DAY = 86400e3;

// Never imported, whatever their parent is
const EXCLUDED = /\b(adult|sexy|erotic|lingerie|underwear|intimates|food|alcohol|tobacco|cigar|vape|weapon|hunting|knives|knife|swords?|special use|virtual|gift cards?|medicine|contact lens(es)?|live animals?|second-?hand)\b/i;
// First match wins: the specific ones first ("Motorcycle Lights" is motorcycle, not lighting)
const RULES = [
  [/motorcycle|motorbike|\batv\b|scooter parts|moto\b/i, 'motorcycle', 'parts'],
  [/bicycle|cycling|e-?bike|\bbike/i, 'bikes', 'parts'],
  [/fishing/i, 'fishing', 'tackle'],
  [/musical|instrument.*(guitar|piano|music)|guitar|piano|violin|drum/i, 'music', 'accessories'],
  [/car (electronics|washing|wash|care|clean|interior)|interior accessor/i, 'car', 'interior'],
  [/auto(mobile)?s?\b.*(part|replacement|repair)|car (repair|parts?|lights?)|replacement parts|exterior accessor|engines? &|brake|auto parts/i, 'auto-parts', 'replacement'],
  [/automobile|\bcar\b|vehicle/i, 'car', 'interior'],
  [/surveillance|security|alarm|access control|intercom|door lock|smart lock/i, 'home-security', 'cameras'],
  [/video games?|gaming|gamepad/i, 'gaming', 'console'],
  [/pet (products|supplies)|\bpets?\b|\bdogs?\b|\bcats?\b|aquarium/i, 'pets', 'care'],
  [/baby|mother|matern|infant|kids|children/i, 'baby-kids', 'baby'],
  [/toys?|hobbies|puzzles?|dolls?|remote control/i, 'toys', 'play'],
  [/phones?|telecommunication|mobile/i, 'phone', 'protection'],
  [/kitchen appliance|household appliance|home appliance|large appliance|personal care appliance/i, 'appliances', 'kitchen'],
  [/electrical|switch(es)?|sockets?|plumbing|bathroom fixture|faucets?|hardware/i, 'hardware', 'electrical'],
  [/lights?\b|lighting|lamps?|bulbs?/i, 'home-decor', 'lighting'],
  [/tools?\b|measurement|welding|woodworking/i, 'tools-diy', 'hand'],
  [/garden|outdoor furniture|bbq|camping|hiking/i, 'garden-outdoor', 'gardening'],
  [/kitchen|dining|bar\b|household clean|storage|organi[sz]/i, 'home-kitchen', 'gadgets'],
  [/party|festive|wedding|craft|sewing/i, 'party-crafts', 'party'],
  [/office|school|stationery/i, 'office', 'stationery'],
  [/luggage|travel/i, 'travel', 'organise'],
  [/health|massage|wellness/i, 'health-wellness', 'relax'],
  [/beauty|makeup|hair|nail|skin/i, 'beauty', 'skin'],
  [/sports?|fitness|yoga|swimming|running|entertainment/i, 'sports', 'fitness'],
  [/jewel|watch(es)?\b/i, 'fashion', 'jewelry'],
  [/\bbags?\b|wallets?|backpacks?/i, 'fashion', 'bags'],
  [/\bmen/i, 'fashion', 'men'],
  [/women|apparel|clothing|dress|shoes/i, 'fashion', 'women'],
  [/furniture|home decor|textile|home (&|and) garden|home improvement/i, 'home-decor', 'decor'],
  [/computer|laptop|tablet/i, 'electronics', 'computer'],
  [/audio|headphone|speaker|earphone/i, 'electronics', 'audio'],
  [/electronic/i, 'electronics', 'gadgets']
];

/** Kinan's department and section for an AliExpress category (its own name first, then its parent's), or null. */
function place(name, parent = '') {
  if (EXCLUDED.test(name) || EXCLUDED.test(parent)) return null;
  for (const text of [name, parent]) {
    const rule = text && RULES.find(([re]) => re.test(text));
    if (rule) return { dept: rule[1], group: rule[2] };
  }
  return null;
}

/** Categories that match a department: [{ id, name, dept, group }]. Read once a week, kept in settings. */
async function tree() {
  const saved = db.settings.get(ID);
  if (saved && Date.now() - saved.at < (saved.list.length ? 7 * DAY : 6 * 3600e3)) return saved.list;
  let list = saved?.list || [];
  try {
    const answer = await require('../../aliexpress/client').call('aliexpress.ds.category.get', { language: 'en' }, await require('./aliexpress').token());
    const rows = require('./aeSourcing').findAll(answer, ['category_id', 'categoryId'])
      .map((c) => ({ id: String(c.category_id ?? c.categoryId), name: String(c.category_name ?? c.categoryName ?? ''), parent: String(c.parent_category_id ?? c.parentCategoryId ?? '') }))
      .filter((c) => /^\d{1,20}$/.test(c.id) && c.name);
    const byId = new Map(rows.map((c) => [c.id, c]));
    const parents = new Set(rows.map((c) => c.parent));
    list = rows
      // a parent whose children are in the list would return the same products again
      .filter((c) => !parents.has(c.id))
      .map((c) => ({ c, at: place(c.name, byId.get(c.parent)?.name) })).filter((x) => x.at)
      .map(({ c, at }) => ({ id: c.id, name: c.name.slice(0, 60), ...at }));
    console.log(`[ae-categories] ${rows.length} AliExpress categories, ${list.length} matched to departments`);
  } catch (e) { console.warn('[ae-categories]', e.message); }
  const doc = { at: Date.now(), list };
  if (saved) db.settings.update(ID, doc); else db.settings.insert({ id: ID, ...doc });
  return list;
}

/** The categories of the departments that have the fewest products first, one category of each department in turn. */
function order(list, counts) {
  const by = new Map();
  for (const c of list) { if (!by.has(c.dept)) by.set(c.dept, []); by.get(c.dept).push(c); }
  const rows = [...by.entries()].sort((a, b) => (counts[a[0]] || 0) - (counts[b[0]] || 0)).map(([, cats]) => cats);
  const out = [];
  for (let i = 0; rows.some((r) => i < r.length); i++) for (const r of rows) if (r[i]) out.push(r[i]);
  return out;
}

module.exports = { place, tree, order };
