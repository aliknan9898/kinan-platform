// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/notifications/notifications_bell.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart' show showKToast;
import 'package:material_ui/material_ui.dart';

import '../../core/deep_link/deep_link_providers.dart';
import '../../core/di/providers.dart';
import '../../core/network/kinan_api_client.dart';
import '../../core/ui/shell_tab.dart';
import '../../core/ui/site_links.dart';
import '../../l10n/app_localizations.dart';

/// The bell in the shop's header, with the weekly offers switch under the list.
class ShopBell extends ConsumerWidget {
  const ShopBell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => KNotificationsBell(
    app: 'shop',
    size: 38,
    footer: const WeeklyOffersSwitch(),
    onOpen: (_, url) => ref.read(openShopAddressProvider)(url),
  );
}

/// Opens an address of the shop's site inside the app: `/#/orders`, `/#/p/<id>`, `/shop#/deals`… Pages the app does not
/// have (Kinan Ship, seasonal pages) open in the browser.
final openShopAddressProvider = Provider<void Function(String url)>(
  (ref) => (url) {
    final path = url.startsWith('/shop#/') ? url.substring('/shop'.length) : url;
    final tab = switch (path) {
      '/#/cart' => ShellTab.cart,
      '/#/orders' => ShellTab.orders,
      '/#/account' => ShellTab.account,
      '/' || '/#/' || '/shop' => ShellTab.shop,
      _ => null,
    };
    if (tab != null) return ref.read(shellTabProvider.notifier).show(tab);
    if (path == '/#/request') {
      ref.read(navigatorKeyProvider).currentState?.pushNamed('/request');
      return;
    }
    final uri = Uri.tryParse(path.startsWith('#') ? '/$path' : path);
    final route = uri == null ? null : ref.read(deepLinkParserProvider).parseUri(uri);
    if (route != null) {
      ref.read(deepLinkNavigatorProvider).open(route);
    } else {
      unawaited(ref.read(openSitePageProvider)(url));
    }
  },
);

/// Whether the weekly offers message comes to this account; null when the account has no such choice (sellers, staff).
final weeklyOffersProvider = AsyncNotifierProvider.autoDispose<WeeklyOffersController, bool>(
  WeeklyOffersController.new,
  retry: (_, _) => null,
);

class WeeklyOffersController extends AsyncNotifier<bool> {
  @override
  Future<bool> build() => ref.watch(kinanApiClientProvider).getObject(KinanPaths.weeklyOffers, (r) => r.flag('app'));

  Future<void> choose(bool on) async {
    state = AsyncData(await ref.read(kinanApiClientProvider).putObject(KinanPaths.weeklyOffers, {'app': on}, (r) => r.flag('app')));
  }
}

class WeeklyOffersSwitch extends ConsumerStatefulWidget {
  const WeeklyOffersSwitch({super.key});
  @override
  ConsumerState<WeeklyOffersSwitch> createState() => _WeeklyOffersSwitchState();
}

class _WeeklyOffersSwitchState extends ConsumerState<WeeklyOffersSwitch> {
  bool _saving = false;

  Future<void> _choose(bool on) async {
    setState(() => _saving = true);
    try {
      await ref.read(weeklyOffersProvider.notifier).choose(on);
    } catch (e) {
      if (mounted) showKToast(context, notificationsError(e, ref.read(appLanguageProvider)));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final on = ref.watch(weeklyOffersProvider).value;
    if (on == null) return const SizedBox.shrink();
    return SwitchListTile(
      key: const Key('notifications.weeklyOffers'),
      contentPadding: EdgeInsetsDirectional.zero,
      title: Text(AppLocalizations.of(context).weeklyOffers),
      value: on,
      onChanged: _saving ? null : _choose,
    );
  }
}
