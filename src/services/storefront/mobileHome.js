// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const db = require('../../db');
const { httpError } = require('../../auth');
const id = 'mobile_home';
const defaults = { en: '', ar: '', color: 'green', sort: 'new', campaign: true, deals: true, departments: true, categories: true };

function get() {
  const row = db.settings.get(id) || {};
  return Object.fromEntries(Object.entries(defaults).map(([k, v]) => [k, row[k] ?? v]));
}

async function save(input) {
  if (!input || Object.keys(defaults).some(k => typeof input[k] !== typeof defaults[k]) ||
      !['green', 'blue', 'plum'].includes(input.color) || !['new', 'price_asc', 'price_desc'].includes(input.sort) ||
      input.en.length > 160 || input.ar.length > 160) throw httpError(400, 'Invalid mobile home settings');
  const data = Object.fromEntries(Object.keys(defaults).map(k => [k, typeof input[k] === 'string' ? input[k].trim() : input[k]]));
  if (db.settings.get(id)) db.settings.update(id, data);
  else db.settings.insert({ id, ...data });
  await db.flush?.();
  return get();
}
module.exports = { get, save };
