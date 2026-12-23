// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// The routes Reels calls (relative to API_PREFIX), from `src/server.js`.
abstract final class ReelsPaths {
  static const login = 'auth/login';
  static const googleHandoff = 'auth/google/handoff';
  static const apple = 'auth/apple';
  static const logout = 'auth/logout';
  static const me = 'me';
  static const shopConfig = 'config/public';
  static const config = 'reels/config';
  static const feed = 'reels/feed';
  static const events = 'reels/events';
  static const prefs = 'reels/prefs';
  static const resetPrefs = 'reels/prefs/reset';
  static const sync = 'reels/sync';
  static const follows = 'buyer/follows';
  static String follow(String shopId) => '$follows/${Uri.encodeComponent(shopId)}';
  static const wishlist = 'buyer/wishlist';
  static String saved(String productId) => '$wishlist/${Uri.encodeComponent(productId)}';
  static const cart = 'buyer/cart';
}

/// Pages of kinan.shop that Reels opens in the browser, like the web page does.
abstract final class SitePages {
  static const shop = '/shop';
  static const cart = '/shop#/cart';
  static const signUp = '/shop#/signup';
  static const reset = '/reset';
  static const deleteAccount = '/delete-account';
  static String shopPage(String shopId) => '/shop#/s/${Uri.encodeComponent(shopId)}';
}
