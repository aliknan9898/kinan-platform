// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Three-way merge of one document that two processes changed at the same time (an overlapping deploy).
 *   base   = the document both started from
 *   mine   = this process's version, not saved yet
 *   theirs = what the other process saved in the meantime
 * A field only one side changed keeps that side's value. When both changed the same field, `mine` (the later write)
 * wins and its path is reported in `conflicts` (paths only, never values: they can hold personal data).
 */
const { isDeepStrictEqual: same } = require('util');

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const plain = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
/** The entries of `list` that are not in `known` (equal entries are counted); `complete`: all of `known` is in it. */
function additions(list, known) {
  const left = [...known]; const added = [];
  for (const x of list) { const i = left.findIndex((y) => same(x, y)); if (i >= 0) left.splice(i, 1); else added.push(x); }
  return { added, complete: left.length === 0 };
}

function mergeLists(base, mine, theirs, path, conflicts) {
  // Both only added entries (timelines, notes): keep all additions, each once. An addition can be anywhere in the list,
  // because an earlier merge puts the other process's entries before the ones added here.
  const here = additions(mine, base);
  if (here.complete && additions(theirs, base).complete) return [...theirs, ...additions(here.added, additions(theirs, base).added).added];
  // Same entries, changed in place (the sub-orders of an order)
  if (base.length === mine.length && base.length === theirs.length && [...base, ...mine, ...theirs].every(isObject)
    && base.every((x, i) => x.id === mine[i].id && x.id === theirs[i].id)) {
    return base.map((x, i) => mergeValue(x, mine[i], theirs[i], `${path}[${i}]`, conflicts));
  }
  conflicts.push(path);
  return mine;
}

function mergeValue(base, mine, theirs, path, conflicts) {
  if (same(mine, theirs) || same(theirs, base)) return mine;
  if (same(mine, base)) return theirs;
  if (isObject(mine) && isObject(theirs)) {
    const from = isObject(base) ? base : {};
    const out = {};
    for (const key of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const value = mergeValue(from[key], mine[key], theirs[key], path ? `${path}.${key}` : key, conflicts);
      if (value !== undefined) out[key] = value;
    }
    return out;
  }
  if (Array.isArray(mine) && Array.isArray(theirs)) return mergeLists(Array.isArray(base) ? base : [], mine, theirs, path, conflicts);
  if (path === 'updated_at') return Math.max(mine || 0, theirs || 0);
  conflicts.push(path);
  return mine;
}

function mergeDocs(base, mine, theirs) {
  const conflicts = [];
  const doc = mergeValue(plain(base), plain(mine), plain(theirs), '', conflicts);
  return { doc, conflicts };
}

module.exports = { mergeDocs };
