// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/widgets.dart';
import '../../../core/theme/app_theme.dart';
import '../../../l10n/app_localizations.dart';
import 'order_sections.dart' show MarketplaceProgress;
import '../../catalog/catalog_module.dart' show StorePage;
import '../domain/order_tracking.dart';
import '../orders_module.dart';
import 'orders_screens.dart' show OrderStatusChip;

class GuestTrackingScreen extends ConsumerStatefulWidget {
  const GuestTrackingScreen({super.key});
  @override
  ConsumerState<GuestTrackingScreen> createState() => _GuestTrackingState();
}

class _GuestTrackingState extends ConsumerState<GuestTrackingScreen> {
  final reference = TextEditingController(), email = TextEditingController();
  Future<PublicJourney>? result;
  bool invalid = false;
  @override
  void dispose() {
    reference.dispose();
    email.dispose();
    super.dispose();
  }

  void lookup() {
    final id = reference.text.trim(), mail = email.text.trim();
    setState(() {
      invalid = id.isEmpty || !RegExp(r'^[^@\s]+@[^@\s]+$').hasMatch(mail);
      result = invalid ? null : ref.read(guestTrackingProvider).lookup(id, mail);
      // The response can arrive before FutureBuilder subscribes on the next frame.
      result?.ignore();
    });
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    String date(DateTime? at) => at == null ? '' : MaterialLocalizations.of(context).formatShortDate(at.toLocal());
    return StorePage(
      child: FutureBuilder<PublicJourney>(
        future: result,
        builder: (context, s) {
          final busy = s.connectionState == ConnectionState.waiting;
          final j = s.connectionState == ConnectionState.done ? s.data : null;
          return ListView(
            padding: const EdgeInsetsDirectional.all(AppSpacing.page),
            children: [
              KBackLink(label: t.ordersTitle, onTap: () => Navigator.maybePop(context)),
              Text(t.guestTrack, style: KinanType.of(context).h1),
              KPanel(
                child: Column(
                  spacing: AppSpacing.md,
                  children: [
                    TextField(
                      key: const Key('track.ref'),
                      controller: reference,
                      decoration: InputDecoration(labelText: t.guestRef),
                    ),
                    TextField(
                      key: const Key('track.email'),
                      controller: email,
                      keyboardType: TextInputType.emailAddress,
                      decoration: InputDecoration(labelText: t.fieldEmail),
                    ),
                    if (invalid) Text(t.guestInvalid),
                    if (!busy && s.hasError && result != null) Text(errorText(t, s.error)),
                    KButton(key: const Key('track.submit'), label: t.guestTrack, busy: busy, onPressed: busy ? null : lookup),
                  ],
                ),
              ),
              if (j != null) ...[
                KPanel(
                  child: Column(
                    children: [
                      Text(j.reference),
                      OrderStatusChip(status: j.status),
                      Text(j.next),
                      for (final line in j.lines) Text(line),
                    ],
                  ),
                ),
                if (j.parcels.isEmpty) Text(t.guestNoParcel),
                for (final p in j.parcels)
                  KPanel(
                    child: Column(
                      children: [
                        Text(p.label),
                        Text('${p.carrier} ${p.number}'),
                        for (final e in p.events) Text([e.text, e.place, date(e.at)].where((s) => s.isNotEmpty).join(' · ')),
                      ],
                    ),
                  ),
                MarketplaceProgress(j.status),
                if (j.history.isNotEmpty)
                  KDisclosure(title: t.guestHistory, children: [for (final h in j.history) Text('${h.text} ${date(h.at)}')]),
              ],
            ],
          );
        },
      ),
    );
  }
}
