import 'package:flutter/services.dart';

import '../core/deep_link/deep_link_parser.dart';

bool trusted(Uri u, Uri base) =>
    u.hasAuthority && u.userInfo.isEmpty && (u.scheme == 'https' || u.scheme == 'http') && u.origin == base.origin;
bool external(Uri u) =>
    u.userInfo.isEmpty &&
    (const {'mailto', 'tel', 'sms', 'whatsapp'}.contains(u.scheme) || (['http', 'https'].contains(u.scheme) && u.host.isNotEmpty));
bool stripeFrame(Uri u) => u.scheme == 'https' && u.port == 443 && (u.host.endsWith('.stripe.com') || u.host.endsWith('.stripecdn.com'));

Uri? destination(Uri u, Uri base) {
  if (u.hasScheme && !trusted(u, base) && !trusted(u, Uri.https('kinan.shop'))) return null;
  if (!u.hasScheme && u.hasAuthority) return null;
  final path = u.path;
  if (const DeepLinkParser().parseUri(Uri(path: path)) == null && !RegExp(r'^/(deals|giftcards|x/[a-zA-Z0-9_-]+)$').hasMatch(path)) {
    return null;
  }
  if (path.startsWith('/orders/') || path == '/deals' || path == '/giftcards' || path.startsWith('/x/')) {
    return base.replace(path: '/shop', fragment: path);
  }
  return base.replace(
    path: path == '/' || path.isEmpty ? '/shop' : path,
    query: u.hasQuery ? u.query : null,
    fragment: u.hasFragment ? u.fragment : null,
  );
}

bool validCall(String name, Map<String, dynamic> a) {
  bool field(String key, String pattern) => a[key] is String && RegExp(pattern).hasMatch(a[key] as String);
  bool url() => field('url', r'^.{1,4096}$') && external(Uri.tryParse(a['url'] as String) ?? Uri());
  return switch (name) {
    'ready' || 'pushRegister' || 'appInfo' || 'orderDelivered' => a.isEmpty,
    'modal' => a['open'] is bool,
    'themeChanged' => field('mode', r'^(light|dark)$') && field('color', r'^#[\da-fA-F]{6}$'),
    'share' => url() && [a['title'], a['text']].every((v) => v == null || v is String),
    'openExternal' => url(),
    'haptic' => field('kind', r'^(light|success|error)$'),
    'pay' =>
      field('client_secret', r'^pi_\w+_secret_\w+$') &&
          field('currency', r'^[A-Z]{3}$') &&
          a['country'] == 'GB' &&
          a['label'] == 'KINAN' &&
          a['amount_minor'] is int &&
          (a['amount_minor'] as int) > 0,
    _ => false,
  };
}

SystemUiOverlayStyle bars(bool dark) {
  final color = Color(dark ? 0xff0f1428 : 0xffffffff);
  final icons = dark ? Brightness.light : Brightness.dark;
  return SystemUiOverlayStyle(
    statusBarColor: color,
    statusBarIconBrightness: icons,
    statusBarBrightness: dark ? Brightness.dark : Brightness.light,
    systemNavigationBarColor: color,
    systemNavigationBarIconBrightness: icons,
  );
}

bool shouldReview(int count, DateTime now, DateTime? last) => count >= 2 && (last == null || now.difference(last).inDays >= 90);
