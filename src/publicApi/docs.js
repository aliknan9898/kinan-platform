// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* /api/docs: Swagger UI from the server's own files (no CDN), the OpenAPI document and sample pictures for sandbox data. */
'use strict';
const fs = require('fs'); const path = require('path');
const PAGE = path.join(__dirname, '..', '..', 'public', 'api-docs.html');
const FILES = { 'swagger-ui.css': 'text/css; charset=utf-8', 'swagger-ui-bundle.js': 'text/javascript; charset=utf-8' };
const HEAD = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };
const COLOURS = ['#0b7a57', '#c98a1b', '#3f6fb5', '#a34d4d', '#6a5aa8'];
function end(res, status, type, body, extra = {}) { res.writeHead(status, { 'Content-Type': type, ...HEAD, ...extra }); res.end(body); return true; }
async function serve(req, res, p) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(res, 405, 'text/plain; charset=utf-8', 'Method not allowed');
  if (p === '/api/v1/openapi.json') return end(res, 200, 'application/json; charset=utf-8', JSON.stringify(require('./openapi').build()), { 'Cache-Control': 'public, max-age=300' });
  if (p === '/api/docs' || p === '/api/docs/') return end(res, 200, 'text/html; charset=utf-8', fs.readFileSync(PAGE), { 'Cache-Control': 'no-store', 'X-Frame-Options': 'SAMEORIGIN', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'" });
  const file = p.match(/^\/api\/docs\/ui\/([a-z-]+\.(?:css|js))$/)?.[1];
  if (file && FILES[file]) return end(res, 200, FILES[file], fs.readFileSync(path.join(path.dirname(require.resolve('swagger-ui-dist/package.json')), file)), { 'Cache-Control': 'public, max-age=86400' });
  const pic = p.match(/^\/api\/docs\/sample\/(qc-)?(\d)\.svg$/);
  if (pic) { const c = COLOURS[Number(pic[2]) % 5]; return end(res, 200, 'image/svg+xml', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><rect width="600" height="800" fill="#eef3ef"/><path d="M120 330 300 240l180 90v220L300 640 120 550z" fill="${c}"/><path d="M120 330 300 420l180-90M300 420v220" stroke="#fff" stroke-width="10" fill="none" opacity=".7"/><text x="300" y="720" text-anchor="middle" font-family="sans-serif" font-size="34" fill="#33443c">${pic[1] ? 'QC sample' : 'Sample product'} ${pic[2]}</text></svg>`, { 'Cache-Control': 'public, max-age=86400' }); }
  return end(res, 404, 'text/plain; charset=utf-8', 'Not found');
}
module.exports = { serve };
