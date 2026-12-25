// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Universal Links (iOS) and App Links (Android) verification files for the KINAN Shop app.
 *
 *   GET /.well-known/apple-app-site-association   (application/json, no redirect, no extension)
 *   GET /.well-known/assetlinks.json
 *
 * Both are built from PUBLIC identifiers set on the server — never secrets:
 *   APPLE_TEAM_ID            10-character Apple Developer Team ID
 *   IOS_APP_BUNDLE_IDS       comma list, default "shop.kinan.app"
 *   ANDROID_APP_PACKAGE      default "shop.kinan.app"
 *   ANDROID_CERT_SHA256      comma list of signing-certificate SHA-256 fingerprints (Play App Signing key, and the
 *                            upload key for internal testing), "AA:BB:…" form
 * A file whose identifiers are not set answers 404, so the platforms never cache a half-filled file.
 *
 * Only paths the website itself serves are claimed, so a link opens the same thing with or without the app:
 * product /p/<id>, shop /s/<id>, order /orders/<id> (the site redirects it to /#/orders/<id>), and /shop.
 */
// /giftcards is not claimed: the native app sells no gift cards (App Store guideline 3.1.3), so that page stays on the website.
const LINK_PATHS = ['/p/*', '/s/*', '/orders/*', '/x/*', '/deals', '/shop'];

const TEAM_ID = /^[A-Z0-9]{10}$/;
const BUNDLE_ID = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
const SHA256 = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);

function appleAppSiteAssociation(env = process.env) {
  const team = String(env.APPLE_TEAM_ID || '').trim();
  if (!TEAM_ID.test(team)) return null;
  const bundles = list(env.IOS_APP_BUNDLE_IDS || 'shop.kinan.app').filter((b) => BUNDLE_ID.test(b));
  if (!bundles.length) return null;
  return {
    applinks: {
      details: [{
        appIDs: bundles.map((b) => `${team}.${b}`),
        components: LINK_PATHS.map((path) => ({ '/': path, comment: `KINAN Shop ${path}` }))
      }]
    }
  };
}

function assetLinks(env = process.env) {
  const pkg = String(env.ANDROID_APP_PACKAGE || 'shop.kinan.app').trim();
  const certs = list(env.ANDROID_CERT_SHA256).map((c) => c.toUpperCase()).filter((c) => SHA256.test(c));
  if (!BUNDLE_ID.test(pkg) || !certs.length) return null;
  return [{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: certs }
  }];
}

/** The file for a request path, or undefined when the path is not one of them (null: known file, not configured). */
function wellKnown(path, env = process.env) {
  if (path === '/.well-known/apple-app-site-association' || path === '/apple-app-site-association') return appleAppSiteAssociation(env);
  if (path === '/.well-known/assetlinks.json') return assetLinks(env);
  return undefined;
}

module.exports = { LINK_PATHS, appleAppSiteAssociation, assetLinks, wellKnown };
