// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

/// Opens an https page outside the app: Stripe's payment page, the carrier's tracking or label page.
/// Overridden in tests. Answers false when no browser took the link.
final openExternalProvider = Provider<Future<bool> Function(Uri url)>(
  (ref) =>
      (url) async => url.scheme == 'https' && await launchUrl(url, mode: LaunchMode.externalApplication),
);
