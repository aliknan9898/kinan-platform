// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Loads every route file. The first route that matches a request answers it, so the order below matters where patterns overlap. */
const { httpError } = require('../auth');
const { send, readJson } = require('../http/respond');
const { r, ADMIN, BUYER, WH, STAFF } = require('../http/router');
const { throttleLight } = require('../http/request');
const { shippingQuote } = require('../services/shippingQuote');

require('./account');
require('./catalog');
require('./reels');
require('./buyer');
require('./seller');
require('./adminOrders');
require('./adminPeople');
require('./adminCatalog');
require('./maltapost');
require('./adminMarketing');
require('./adminMoney');
require('./adminSystem');
require('./libya');
require('./partners');
require('./ship');
require('./warehouse');
require('./logistics');
require('./global'); // worldwide services: 404 until KINAN_GLOBAL_ENABLED=1
require('./ebayAdmin').register(r, ADMIN, { readJson, send });
require('./apiCenterAdmin')(r, { readJson, ADMIN });
// The app's versioned API (/api/v1): estimate, tracking, returns with direct evidence uploads
require('./mobileV1').register(r, { BUYER, STAFF, WH }, { readJson, httpError, throttleLight, shippingQuote });
