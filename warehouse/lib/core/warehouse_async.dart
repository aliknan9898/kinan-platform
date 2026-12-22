// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

/// Every section screen's states in one place: loading, error (retry), and a server 403 as the neutral
/// "No access" view, never as an error or in green.
Widget whAsync<T>(AsyncValue<T> value, {required Widget Function(T data) data, required VoidCallback retry}) => switch (value) {
  AsyncData(:final value) => data(value),
  AsyncError(:final error) when isForbidden(error) => NoAccessView(onBack: retry),
  AsyncError(:final error) => ErrorView(error: error, onRetry: retry),
  _ => const LoadingView(),
};

/// Dates and times with Western digits in both languages, left to right.
String whTime(DateTime t) => '\u2066${DateFormat('yyyy-MM-dd HH:mm', 'en').format(t)}\u2069';

/// A screen pushed from a list: the app bar with a title and the body.
class WhSubPage extends StatelessWidget {
  const WhSubPage({super.key, required this.title, required this.child});
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(title)),
    body: SafeArea(top: false, child: child),
  );
}
