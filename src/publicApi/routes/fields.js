// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Field definitions used by several routes. They check input and appear in the OpenAPI document. */
'use strict';
const str = (max, extra = {}) => ({ type: 'string', minLength: 1, maxLength: max, ...extra });
const int = (minimum, maximum, extra = {}) => ({ type: 'integer', minimum, maximum, ...extra });
const list = (items, minItems, maxItems, extra = {}) => ({ type: 'array', items, minItems, maxItems, ...extra });
const obj = (properties, required = [], extra = {}) => ({ type: 'object', properties, ...(required.length ? { required } : {}), ...extra });
const id = (prefix, example) => ({ type: 'string', pattern: `^${prefix}_[A-Za-z0-9_]{1,80}$`, example: `${prefix}_${example || 'example0000000001'}` });
const country = { type: 'string', pattern: '^[A-Z]{2}$', description: 'ISO 3166-1 alpha-2 country code in capitals', example: 'DE' };
const variant = { type: 'string', pattern: '^(pv|kv)_[A-Za-z0-9_]{1,80}$', description: 'Variant of an imported product (pv_…) or of the KINAN catalogue (kv_…)', example: 'pv_3f9a1c0b7d2e4f6a8b9c' };
const quantity = int(1, 999, { example: 1 });
const items = list(obj({ variant_id: variant, quantity }, ['variant_id', 'quantity']), 1, 50);
const parcelIds = (min = 1) => list(id('whp'), min, 50);
const size = { weight_grams: int(1, 2000000, { example: 850 }), length_mm: int(1, 10000, { example: 300 }), width_mm: int(1, 10000, { example: 220 }), height_mm: int(1, 10000, { example: 120 }) };
const q = (name, schema, description) => ({ name, schema, description });
const limit = q('limit', int(1, 100), 'Rows per page (default 50)');
const cursor = q('cursor', str(500), 'next_cursor of the previous page');
module.exports = { str, int, list, obj, id, country, variant, quantity, items, parcelIds, size, q, limit, cursor };
