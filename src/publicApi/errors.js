// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Errors of the public API: RFC 9457 problem+json, same class as the partner engine so both layers format alike. */
'use strict';
const { PartnerError } = require('../partner/catalog');

const DOCS = '/api/docs#errors';
const fail = (status, code, title, detail, extra) => new PartnerError(status, code, title, detail, extra);
const invalid = (field, detail, code = 'invalid') => fail(400, 'INVALID_INPUT', 'Invalid request', undefined, { errors: [{ field, code, detail }] });
const notFound = (what) => fail(404, 'RESOURCE_NOT_FOUND', `${what} not found`);
const conflict = (code, title, detail) => fail(409, code, title, detail);

function problemBody(e, requestId) {
  const known = e instanceof PartnerError;
  const status = known ? e.status : 500;
  const code = known ? e.code : 'INTERNAL';
  return {
    type: `${DOCS}-${code.toLowerCase()}`, title: known ? e.title : 'Internal error', status, code, request_id: requestId,
    ...(known && e.detail ? { detail: e.detail } : {}), ...(known && e.extra?.errors ? { errors: e.extra.errors } : {})
  };
}
module.exports = { ApiError: PartnerError, fail, invalid, notFound, conflict, problemBody };
