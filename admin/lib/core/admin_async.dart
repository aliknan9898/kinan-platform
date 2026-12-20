// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_device/site_links.dart';
import 'package:material_ui/material_ui.dart';

import '../l10n/admin_localizations.dart';

/// Every section screen's states in one place: loading, error (retry), and a server 403 as the neutral
/// "No access" view, never as an error or in green.
Widget adminAsync<T>(AsyncValue<T> value, {required Widget Function(T data) data, required VoidCallback retry}) => switch (value) {
  AsyncData(:final value) => data(value),
  AsyncError(:final error) when isForbidden(error) => NoAccessView(onBack: retry),
  AsyncError(:final error) => ErrorView(error: error, onRetry: retry),
  _ => const LoadingView(),
};

/// Dates and times with Western digits in both languages, left to right.
String adminTime(DateTime t) => '\u2066${DateFormat('yyyy-MM-dd HH:mm', 'en').format(t)}\u2069';

/// A screen pushed from a list: the app bar with a title and the body.
class AdminSubPage extends StatelessWidget {
  const AdminSubPage({super.key, required this.title, required this.child});
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(title)),
    body: SafeArea(top: false, child: child),
  );
}

/// "This step stays on the website": actions that move money (refunds, supplier payment, withdrawals) are not wired
/// in the app until the owner approves each of them; this opens the same place in Admin on the website.
class WebsiteActionNote extends ConsumerWidget {
  const WebsiteActionNote({super.key, required this.adminTab});

  /// The website Admin tab (`/admin#<tab>`).
  final String adminTab;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    return KPanel(
      key: Key('website.$adminTab'),
      color: k.chip,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(t.websiteOnlyNote, style: KinanType.of(context).body(size: 13, color: k.muted)),
          const SizedBox(height: AppSpacing.sm),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: KButton(
              key: const Key('website.open'),
              label: t.openOnWebsite,
              variant: KButtonVariant.ghost,
              small: true,
              onPressed: () => ref.read(openSitePageProvider)('/admin#$adminTab'),
            ),
          ),
        ],
      ),
    );
  }
}
