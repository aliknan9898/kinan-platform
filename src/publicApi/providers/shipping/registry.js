// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Shipping adapters. The admin panel decides which providers are on, their order, markup and countries (table
 * shipping_providers); `adapter` names the code that talks to the carrier. A carrier with an API of its own needs a new
 * adapter here; everything else is configuration.
 *
 * Adapter: { id, name, live, ready(), quote(shipment, { signal }) → [{ code, carrier, service, cost_minor (EUR), days_min, days_max, ddp }],
 *            createShipment?({ reference, option }) → { tracking_number, tracking_url } }
 * No live adapter has createShipment: buying real labels is locked until the owner approves it. */
'use strict';
const adapters = Object.fromEntries([require('./sandbox'), ...require('./shipAdapter')].map((a) => [a.id, a]));
const get = (id) => (Object.prototype.hasOwnProperty.call(adapters, id) ? adapters[id] : null);
module.exports = { get, list: () => Object.values(adapters).map((a) => ({ id: a.id, name: a.name, live: a.live, ready: a.ready(), labels: !!a.createShipment })) };
