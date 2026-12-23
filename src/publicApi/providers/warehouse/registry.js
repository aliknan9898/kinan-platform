// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Warehouse adapters. A warehouse is a row in warehouse_locations; `provider` names the adapter that runs it, so an
 * address, or a move from one operator to another, is an admin-panel change.
 *
 * Adapter: { id, name, live, address(location, suiteCode), service?(parcel, request), consolidate?(parcels) }
 *   service / consolidate may return a result to finish the work at once; without them staff finish it in the admin panel. */
'use strict';
const { fail } = require('../../errors');
const adapters = Object.fromEntries([require('./manual'), require('./sandbox')].map((a) => [a.id, a]));
function get(id) { const a = Object.prototype.hasOwnProperty.call(adapters, id) ? adapters[id] : null; if (!a) throw fail(503, 'PROVIDER_UNAVAILABLE', 'Warehouse provider not available'); return a; }
module.exports = { get, list: () => Object.values(adapters).map(({ id, name, live }) => ({ id, name, live })) };
