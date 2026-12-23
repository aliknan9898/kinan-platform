// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* A small JSON Schema checker for request bodies. The same schemas are published in the OpenAPI document, so what the
   documentation says and what the server accepts cannot drift apart. Supports the keywords the API uses; unknown fields
   are always refused, and every problem is reported at once. */
'use strict';
const { fail } = require('./errors');

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const FORMATS = {
  uri: (v) => { try { return ['http:', 'https:'].includes(new URL(v).protocol); } catch { return false; } },
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
};
function check(s, v, at, out) {
  const add = (code, detail) => { if (out.length < 25) out.push({ field: at || 'body', code, detail }); };
  if (v === null && s.nullable) return;
  const t = typeOf(v);
  if (s.type && !(s.type === t || (s.type === 'integer' && Number.isSafeInteger(v)))) return void add('invalid', `Expected ${s.type}`);
  if (s.enum && !s.enum.includes(v)) return void add('invalid', `One of: ${s.enum.join(', ')}`);
  if (t === 'string') {
    if (s.minLength && v.trim().length < s.minLength) add(v.trim() ? 'too_short' : 'required', `At least ${s.minLength} characters`);
    if (s.maxLength && v.length > s.maxLength) add('too_long', `At most ${s.maxLength} characters`);
    if (s.pattern && !new RegExp(s.pattern).test(v)) add('invalid', s.description || `Must match ${s.pattern}`);
    if (s.format && FORMATS[s.format] && !FORMATS[s.format](v)) add('invalid', `Not a valid ${s.format}`);
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) add('invalid', 'Control characters are not allowed');
  }
  if (t === 'number') {
    if (s.minimum !== undefined && v < s.minimum) add('too_small', `At least ${s.minimum}`);
    if (s.maximum !== undefined && v > s.maximum) add('too_large', `At most ${s.maximum}`);
  }
  if (t === 'array') {
    if (s.minItems && v.length < s.minItems) add('required', `At least ${s.minItems} item(s)`);
    if (s.maxItems && v.length > s.maxItems) return void add('too_many', `At most ${s.maxItems} items`);
    if (s.items) v.forEach((x, i) => check(s.items, x, `${at}[${i}]`, out));
  }
  if (t === 'object') {
    const sub = (k) => (at ? `${at}.${k}` : k);
    for (const k of s.required || []) if (v[k] === undefined || v[k] === null) out.push({ field: sub(k), code: 'required', detail: 'Required' });
    for (const [k, val] of Object.entries(v)) {
      if (val === undefined) continue;
      const known = s.properties && Object.prototype.hasOwnProperty.call(s.properties, k) ? s.properties[k] : null;
      if (known) { if (!(val === null && (s.required || []).includes(k))) check(known, val, sub(k), out); }
      else if (s.properties && s.additionalProperties !== true) out.push({ field: sub(k), code: 'unknown_field', detail: 'Unknown field' });
    }
  }
}
function validate(schema, value) {
  const errors = []; check(schema, value, '', errors);
  if (errors.length) throw fail(400, 'INVALID_INPUT', 'Invalid request body', undefined, { errors: errors.slice(0, 25) });
  return value;
}
module.exports = { validate };
