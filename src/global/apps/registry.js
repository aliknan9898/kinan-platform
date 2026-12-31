// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * The KINAN apps built on the global core. `status` says what exists in this repository, not what is planned:
 *   building: code is here, closed until its flag and provider are switched on. planned: nothing is built yet.
 * An app goes from "building" to "live" only after the owner has approved its launch.
 */
const APPS = [
  { id: 'esim', name: 'KINAN eSIM', phase: 1, status: 'building', path: '/esim', product_types: ['esim_data'], providers: ['roamify'] },
  { id: 'deals', name: 'KINAN Deals', phase: 1, status: 'planned' },
  { id: 'topup', name: 'KINAN Top-up', phase: 1, status: 'planned' },
  { id: 'gifts', name: 'KINAN Gifts', phase: 1, status: 'planned' },
  { id: 'travel', name: 'KINAN Travel', phase: 2, status: 'planned' },
  { id: 'experiences', name: 'KINAN Experiences', phase: 2, status: 'planned' },
  { id: 'services', name: 'KINAN Services', phase: 2, status: 'planned' },
  { id: 'fly', name: 'KINAN Fly', phase: 2, status: 'planned' },
  { id: 'ride', name: 'KINAN Ride', phase: 3, status: 'planned' },
  { id: 'drive', name: 'KINAN Drive', phase: 3, status: 'planned' },
  { id: 'protect', name: 'KINAN Protect', phase: 3, status: 'planned' },
  { id: 'park', name: 'KINAN Park', phase: 3, status: 'planned' }
].map((a) => Object.freeze({ path: null, product_types: [], providers: [], ...a }));

const get = (id) => APPS.find((a) => a.id === id) || null;
module.exports = { APPS, get };
