// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const fs = require('fs');
const path = require('path');

/** The server's own source as one text: entry point, HTTP helpers, scheduled jobs and every route file. */
const SRC = path.join(__dirname, '../../src');
const folder = (name) => fs.readdirSync(path.join(SRC, name)).filter((f) => f.endsWith('.js')).sort().map((f) => `${name}/${f}`);
const FILES = ['server.js', 'jobs.js', 'services/shipping/shippingQuote.js', ...folder('http'), ...folder('routes')];

module.exports = { serverSource: () => FILES.map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n') };
