// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_account/delete_account_screen.dart';
import 'package:kinan_core/core/notifications/notifications_bell.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../core/ship_errors.dart';
import '../core/ship_ui.dart';
import '../features/access/access_module.dart';
import '../features/access/presentation/account_button.dart';
import '../features/access/presentation/opening_soon_screen.dart';
import '../features/access/presentation/sign_in_screen.dart';
import '../features/bookings/bookings_module.dart';
import '../features/quotes/domain/shipment.dart';
import '../features/quotes/presentation/ship_screen.dart';
import '../features/quotes/quotes_module.dart';
import '../features/settings/presentation/account_screen.dart';
import '../features/storage/domain/storage.dart';
import '../features/storage/presentation/storage_screen.dart' show storedKg;
import '../features/storage/storage_module.dart';
import '../l10n/ship_localizations.dart';

void _openAccount(BuildContext context) => Navigator.of(context).push(
  MaterialPageRoute<void>(
    builder: (context) => AccountScreen(
      onSignIn: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const SignInScreen())),
      onDelete: () => _openDeleteAccount(context),
    ),
  ),
);

void _openDeleteAccount(BuildContext context) {
  final container = ProviderScope.containerOf(context, listen: false);
  final account = container.read(staffAccountProvider.notifier);
  Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (context) => DeleteAccountScreen(
        signInWithApple: account.signInWithApple,
        signInWithPhoneCode: account.signInWithPhoneCode,
        startBrowser: container.read(browserSignInProvider.notifier).start,
        browserError: browserSignInProvider.select((s) => s is BrowserFailed ? s.error : null),
        errorText: (context, e) => signInErrorText(AppLocalizations.of(context), container.read(appLanguageProvider), e),
        wipe: account.signOut,
        note: ShipLocalizations.of(context).deleteNote,
      ),
    ),
  );
}

/// The server decides who may use Kinan Ship (`/api/ship/config` answers 404 otherwise), like `/ship` redirecting to
/// `/ship-soon` on the website. Open → the shipment form; closed → the opening-soon page with staff sign-in.
class ShipRoot extends ConsumerWidget {
  const ShipRoot({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(browserSignInProvider); // listens for the link back from Google from the first frame
    if (ref.watch(staffAccountProvider).isLoading) return const Scaffold(body: LoadingView());
    final access = ref.watch(shipAccessProvider);
    return switch (access) {
      AsyncData(value: ShipOpen(:final config)) => ShipHome(key: const Key('ship.home'), config: config),
      AsyncData(value: ShipClosed()) => OpeningSoonScreen(onAccount: () => _openAccount(context)),
      AsyncError(:final error) when !access.isLoading => Scaffold(
        appBar: AppBar(title: const ShipBrand()),
        body: ErrorView(error: error, onRetry: () => ref.invalidate(shipAccessProvider)),
      ),
      _ => const Scaffold(body: LoadingView()),
    };
  }
}

/// Every notification of Kinan Ship is about a parcel or a booking (`/ship#mine`, `/ship#storage`).
class ShipHome extends ConsumerStatefulWidget {
  const ShipHome({super.key, required this.config});
  final ShipConfig config;

  @override
  ConsumerState<ShipHome> createState() => _ShipHomeState();
}

class _ShipHomeState extends ConsumerState<ShipHome> {
  /// The parcel from our storage being sent, and the account it belongs to.
  StoredParcel? _stored;

  Future<void> _openStorage() async {
    final parcel = await openStorage(context, countries: widget.config.countries);
    if (parcel != null && mounted) setState(() => _stored = parcel);
  }

  void _openNotification(BuildContext context, String url) {
    if (url.startsWith('/ship#storage') || url.startsWith('/ship#collect')) {
      unawaited(_openStorage());
    } else if (url.startsWith('/ship#')) {
      unawaited(openMyBookings(context));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ShipLocalizations.of(context);
    final user = ref.watch(staffAccountProvider.select((a) => a.value?.user.id));
    // Another account must never send the last one's parcel.
    ref.listen(staffAccountProvider.select((a) => a.value?.user.id), (_, _) => setState(() => _stored = null));
    final stored = _stored;
    return Scaffold(
      appBar: AppBar(
        title: const ShipBrand(),
        actions: [
          KNotificationsBell(app: 'ship', onOpen: _openNotification),
          IconButton(
            key: const Key('home.bookings'),
            tooltip: t.myBookings,
            icon: const Icon(Icons.inventory_2_outlined),
            onPressed: () => openMyBookings(context),
          ),
          AccountButton(key: const Key('home.account'), onPressed: () => _openAccount(context)),
        ],
      ),
      body: SafeArea(
        child: ShipScreen(
          config: widget.config,
          stored: stored == null
              ? null
              : (
                  id: stored.id,
                  label: [
                    '\u2066${stored.tracking}\u2069',
                    ?stored.warehouse,
                    if (stored.weightG != null) '\u2066${storedKg(stored.weightG!)}\u2069',
                  ].join(' · '),
                ),
          onClearStored: () => setState(() => _stored = null),
          top: user == null
              ? null
              : KButton(
                  key: const Key('home.storage'),
                  label: t.stTitle,
                  variant: KButtonVariant.ghost,
                  block: true,
                  onPressed: _openStorage,
                ),
          onBook: (context, result, offer, from, to) => openBookingForm(context, result: result, offer: offer, from: from, to: to),
        ),
      ),
    );
  }
}
