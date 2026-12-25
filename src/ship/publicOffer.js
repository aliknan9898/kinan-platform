// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** An offer's id, carrier and service as customers see them (the saved quote and booking keep the real ones for staff). */
const { carrierName, service, isInternal } = require('../services/carriers/publicNames');
const offer = (o) => ({ id: isInternal(o.carrier) ? `kinan:${String(o.id).split(':').slice(1).join(':')}` : o.id, carrier: carrierName(o.carrier), service: service(o.carrier, o.service) });
module.exports = { offer };
