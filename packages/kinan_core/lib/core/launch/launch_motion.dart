// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../preferences/app_preferences.dart';

/// The opening animation of one cold start.
enum LaunchMotion {
  /// No animation (tests, a build that does not ask for it).
  none,

  /// Every later start of the same day: the logo grows into the shop at once.
  brief,

  /// The first start of the day: the camera travels through the app's world, then the app opens.
  full;

  /// Day of the last full animation (`2026-12-24`, the phone's own date). Not personal data. It is deliberately not one
  /// of [SavedPreferences.keys]: those decide whether the customer still needs the onboarding.
  static const dayKey = 'kinan_launch_day';

  static String day(DateTime now) => '${now.year}-${'${now.month}'.padLeft(2, '0')}-${'${now.day}'.padLeft(2, '0')}';

  /// Picks the animation for this start and remembers the day. A store that fails gives the brief one.
  static Future<LaunchMotion> next(PreferencesStore store, DateTime now) async {
    try {
      final today = day(now);
      if ((await store.readAll({dayKey}))[dayKey] == today) return brief;
      await store.write(dayKey, today);
      return full;
    } catch (_) {
      return brief;
    }
  }
}

/// Set once in main(); [LaunchMotion.none] everywhere else.
final launchMotionProvider = Provider<LaunchMotion>((ref) => LaunchMotion.none);

/// Completes when the first page has what it needs. The animation waits for it only briefly (see [LaunchTimes.maxHold]).
final launchReadyProvider = Provider<Future<void>>((ref) => Future<void>.value());

/// Moments of the animation, in seconds.
abstract final class LaunchTimes {
  /// The app's world starts to open around the logo.
  static double open(LaunchMotion m) => m == LaunchMotion.full ? .12 : .05;

  /// The logo, name and greeting are complete; the shop may open.
  static double complete(LaunchMotion m) => m == LaunchMotion.full ? 2.15 : .85;

  /// Longest extra wait for slow data: the shop opens anyway, with its own loading state.
  static const maxHold = 2.5;

  /// The logo flies to the top bar.
  static const land = .6;

  /// Skipped, or nothing to land on: the animation fades out.
  static const fade = .22;
}
