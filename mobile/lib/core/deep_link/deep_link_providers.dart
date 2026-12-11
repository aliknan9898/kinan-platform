// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../session/session_controller.dart';
import 'app_link_source.dart';
import 'deep_link_navigator.dart';
import 'deep_link_parser.dart';

final navigatorKeyProvider = Provider<GlobalKey<NavigatorState>>((ref) => GlobalKey<NavigatorState>(debugLabel: 'root'));

final deepLinkParserProvider = Provider<DeepLinkParser>((ref) => const DeepLinkParser());

final deepLinkNavigatorProvider = Provider<DeepLinkNavigator>(
  (ref) => DeepLinkNavigator(navigatorKey: ref.watch(navigatorKeyProvider), isSignedIn: () => ref.read(sessionProvider).isSignedIn),
);

final appLinkSourceProvider = Provider<AppLinkSource>((ref) => PluginAppLinkSource());
