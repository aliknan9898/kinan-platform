// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:app_links/app_links.dart';

/// Opened Universal Links / App Links. The stream also delivers the link that started the app.
abstract interface class AppLinkSource {
  Stream<Uri> get links;
}

class PluginAppLinkSource implements AppLinkSource {
  PluginAppLinkSource([AppLinks? links]) : _links = links ?? AppLinks();
  final AppLinks _links;
  @override
  Stream<Uri> get links => _links.uriLinkStream;
}
