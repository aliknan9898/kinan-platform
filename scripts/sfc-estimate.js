'use strict';
// node scripts/sfc-estimate.js /private/card.json < /private/request.json
const fs = require('node:fs');
const { estimate } = require('../src/services/shipping/carriers/sfcEstimate');
const card = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const request = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(JSON.stringify(estimate(card, request), null, 2));
