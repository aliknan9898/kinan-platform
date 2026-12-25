// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/core/ui/widgets.dart';
import 'package:material_ui/material_ui.dart';

import '../../../l10n/ship_localizations.dart';
import '../bookings_module.dart';
import 'booking_status_screen.dart';

/// The bookings made on this phone (the website keeps the same list in the browser). Each opens its status.
class MyBookingsScreen extends ConsumerWidget {
  const MyBookingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ShipLocalizations.of(context);
    final list = ref.watch(savedBookingsProvider);
    return Scaffold(
      appBar: AppBar(title: Text(t.myBookings)),
      body: SafeArea(
        child: list.when(
          loading: () => const LoadingView(),
          error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(savedBookingsProvider)),
          data: (items) => items.isEmpty
              ? KEmptyState(key: const Key('bookings.empty'), art: KArt.booked, title: t.myBookings, message: t.noBookings)
              : ListView.separated(
                  padding: const EdgeInsetsDirectional.all(AppSpacing.page),
                  itemCount: items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
                  itemBuilder: (context, i) {
                    final s = items[i];
                    return KPanel(
                      key: Key('bookings.${s.ref}'),
                      child: Row(
                        children: [
                          Expanded(
                            child: InkWell(
                              onTap: () async {
                                await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => BookingStatusScreen(saved: s)));
                              },
                              child: Padding(
                                padding: const EdgeInsetsDirectional.symmetric(vertical: AppSpacing.sm),
                                child: Text.rich(
                                  TextSpan(
                                    children: [
                                      TextSpan(text: '${t.reference} '),
                                      TextSpan(
                                        text: '\u2066${s.ref}\u2069',
                                        style: const TextStyle(fontWeight: FontWeight.w700),
                                      ),
                                    ],
                                  ),
                                  style: KinanType.of(context).body(),
                                ),
                              ),
                            ),
                          ),
                          IconButton(
                            key: Key('bookings.${s.ref}.forget'),
                            tooltip: t.forgetBooking,
                            icon: const Icon(Icons.delete_outline),
                            onPressed: () async {
                              await ref.read(savedBookingsStoreProvider).forget(s.ref);
                              ref.invalidate(savedBookingsProvider);
                            },
                          ),
                        ],
                      ),
                    );
                  },
                ),
        ),
      ),
    );
  }
}
