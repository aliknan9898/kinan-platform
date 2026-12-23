// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:kinan_core/core/di/providers.dart';

/// The shop's own site (`https://kinan.shop/` in production), for pages the app shows in the browser on purpose:
/// legal pages, password reset, the Seller Center. Never used for shopping pages, which are native.
final siteOriginProvider = Provider<Uri>((ref) => ref.watch(appConfigProvider).apiBaseUri.resolve('/'));

/// Opens [path] of the shop's site in the browser (Safari / Chrome), outside the app.
final openSitePageProvider = Provider<Future<void> Function(String path)>((ref) {
  final origin = ref.watch(siteOriginProvider);
  return (path) => launchUrl(origin.resolve(path), mode: LaunchMode.externalApplication);
});
