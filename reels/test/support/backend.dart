// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:dio/dio.dart';

import 'fake_http.dart';

const customer = {'id': 'usr_1', 'name': 'Lina Buyer', 'email': 'lina@example.test', 'role': 'buyer'};

Map<String, Object?> sku(String id, num price, {List<String>? pick, bool inStock = true, int stock = 5}) => {
  'mp_sku_id': id,
  'price': price,
  'in_stock': inStock,
  'stock': stock,
  'pick': pick,
  'image': null,
};

Map<String, Object?> reel(
  String id, {
  String template = 'showcase',
  List<Map<String, Object?>>? skus,
  Object? options,
  Map<String, Object?> product = const {},
}) => {
  'id': 'r_$id',
  'template': template,
  'counts': {'likes': 14900, 'saves': 7, 'shares': 2},
  'product': {
    'id': id,
    'title': 'Product $id',
    'title_ar': 'منتج $id',
    'images': ['https://img.example.test/$id-1.jpg', '/uploads/$id-2.jpg'],
    'category': 'home',
    'currency': 'USD',
    'min_price': 12.5,
    'was_min_price': 20,
    'deal': {'pct': 38},
    'taxes_included': true,
    'shop': {'id': 'shop_1', 'name': 'Test Shop', 'logo': null},
    'option_groups': options,
    'skus': skus ?? [sku('sku_$id', 12.5)],
    ...product,
  },
};

/// Two sizes, one of them sold out in red.
Map<String, Object?> reelWithOptions(String id) => reel(
  id,
  options: [
    {
      'name': 'Colour',
      'values': ['Red', 'Blue'],
    },
    {
      'name': 'Size',
      'values': ['S', 'M'],
    },
  ],
  skus: [
    sku('red_s', 10, pick: ['Red', 'S'], inStock: false, stock: 0),
    sku('red_m', 11, pick: ['Red', 'M'], stock: 2),
    sku('blue_s', 12, pick: ['Blue', 'S']),
  ],
);

/// A small Reels server behind the fake adapter. Change the fields to change what it answers.
class ReelsServer {
  /// The apps whose Apple sign-in the server accepts, and its answer to one (null: signed in).
  List<String> appleApps = ['shop.kinan.app', 'shop.kinan.reels'];
  ResponseBody? appleAnswer;

  /// The providers the server offers this app in the browser, and codes on WhatsApp.
  List<String> browserSignIns = [];
  bool whatsApp = false;

  /// What `GET buyer/account/delete` says, and the answer to the deletion (null: deleted).
  Map<String, Object?> deletion = {
    'open_orders': <String>[],
    'open_returns': 0,
    'wallet_balance': 0,
    'currency': 'USD',
    'needs_password': true,
    'can_delete': true,
  };
  ResponseBody? deleteAnswer;
  bool deleted = false;

  Map<String, Object?> user = customer;
  bool down = false, enabled = true, failWrites = false;
  List<Map<String, Object?>> reels = [reel('p1'), reel('p2'), reel('p3')];

  /// Answers one feed request; null: the reels not in `seen`.
  Map<String, Object?> Function(Map<String, String> query)? feed;
  List<Object?> cart = [];
  Map<String, Object?> prefs = {'personalized': true, 'interests': <String>[], 'liked': <String>[]};

  ResponseBody call(RequestOptions o, int _) {
    if (down) offline(o);
    final path = o.uri.path.replaceFirst('/api/', '');
    final write = o.method != 'GET';
    if (failWrites && write) return json(400, {'error': 'Product not available'});
    if (deleted && o.headers.containsKey('Authorization')) return json(401, {'error': 'Please sign in first'});
    switch (path) {
      case 'buyer/account/delete':
        if (!write) return json(200, deletion);
        if (deleteAnswer != null) return deleteAnswer!;
        deleted = true;
        return json(200, {'deleted': true});
      case 'reports':
        return json(200, {'ok': true});
      case 'auth/login':
        return (o.data as Map)['password'] == 'right'
            ? json(200, {'token': 'tok', 'user': user})
            : json(401, {'error': 'Incorrect email or password'});
      case 'auth/apple':
        return appleAnswer ?? json(200, {'token': 'tok', 'user': user});
      case 'auth/phone/start':
        return json(200, {'sent': true, 'phone': '+356 •••• 56'});
      case 'auth/phone/verify':
      case 'auth/google/handoff':
        return json(200, {'token': 'tok', 'user': user});
      case 'me':
        return json(200, user);
      case 'config/public':
        return json(200, {
          'currency': 'USD',
          'apple_apps': appleApps,
          'app_signin': {
            for (final p in browserSignIns) p: ['reels_app'],
          },
          'whatsapp_signin': whatsApp,
          'fx': {
            'base': 'USD',
            'rates': {'EUR': 0.5},
          },
          'currency_by_country': {'MT': 'EUR'},
          'countries': [
            ['MT', 'Malta', 'مالطا'],
            ['GB', 'United Kingdom', 'المملكة المتحدة'],
          ],
        });
      case 'reels/config':
        return json(200, {
          'enabled': enabled,
          'categories': [
            {'id': 'home', 'en': 'Home & garden', 'ar': 'المنزل والحديقة', 'count': 3},
            {'id': 'toys', 'en': 'Toys', 'ar': 'ألعاب', 'count': 2},
            {'id': 'empty', 'en': 'Nothing here', 'ar': 'فارغ', 'count': 0},
          ],
        });
      case 'reels/feed':
        final q = o.uri.queryParameters;
        if (feed != null) return json(200, feed!(q));
        final seen = (q['seen'] ?? '').split(',').toSet();
        final left = reels.where((r) => !seen.contains((r['product']! as Map)['id'])).toList();
        return json(200, {'enabled': enabled, 'items': enabled ? left : <Object>[], 'more': left.isNotEmpty, 'cycled': false});
      case 'reels/prefs':
        if (write) prefs = {...prefs, ...o.data as Map<String, dynamic>};
        return json(200, prefs);
      case 'reels/prefs/reset':
        return json(200, prefs = {'personalized': true, 'interests': <String>[], 'liked': <String>[]});
      case 'reels/sync':
        return json(200, prefs);
      case 'buyer/follows':
        return json(200, {'shops': <String>[]});
      case 'buyer/wishlist':
        return json(200, <Object>[]);
      case 'buyer/cart':
        if (write) cart = (o.data as Map)['items'] as List<Object?>;
        return json(200, {'items': cart});
      default:
        return json(200, {'ok': true});
    }
  }
}
