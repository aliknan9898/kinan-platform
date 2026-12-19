// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../../core/session/auth_state.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/ui/kinan_ui.dart';
import '../../../../core/ui/shell_tab.dart';
import '../../../../l10n/app_localizations.dart';
import '../../../orders_tracking/domain/order_summary.dart';
import '../../../orders_tracking/orders_module.dart';
import '../saved_screen.dart';

/// Top of the signed-in Account page (redesign "Account Hub"): profile header with shortcuts, order status counts,
/// active shipments and KINAN services. One card of the redesign mock-up is left out on purpose: the app sells
/// physical goods only (App Store 3.1.3, `tool/check_store_compliance.py`).
class AccountHub extends ConsumerWidget {
  const AccountHub({super.key, required this.user});
  final SessionUser user;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final orders = ref.watch(ordersListProvider).value ?? const [];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        _ProfileHeader(user: user),
        _OrderStatusRow(orders: orders),
        _ActiveShipments(orders: orders),
        const _Services(),
      ],
    );
  }
}

/// Order stages a customer can tap through, with the backend statuses they count.
enum HubStage {
  toPay({'pending_payment'}),
  preparing({'paid', 'procuring', 'awaiting_parcels', 'ready_to_ship'}),
  onTheWay({'shipped'}),
  delivered({'delivered'});

  const HubStage(this.statuses);
  final Set<String> statuses;
}

@visibleForTesting
Map<HubStage, int> hubCounts(Iterable<String> statuses) => {for (final s in HubStage.values) s: statuses.where(s.statuses.contains).length};

class _ProfileHeader extends ConsumerWidget {
  const _ProfileHeader({required this.user});
  final SessionUser user;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final name = user.name.trim().isEmpty ? t.acKinanCustomer : user.name.trim();
    return KPanel(
      key: const Key('account.hub'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              ExcludeSemantics(
                child: CircleAvatar(
                  radius: 24,
                  backgroundColor: k.jadeSoft,
                  child: Text(name.characters.first.toUpperCase(), style: type.display(size: 20, color: k.jade)),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      key: const Key('account.name'),
                      style: type.body(size: 16, weight: FontWeight.w700, height: 1.35),
                    ),
                    Text(
                      user.email,
                      textDirection: TextDirection.ltr,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: type.body(size: 13, color: k.muted, height: 1.35),
                    ),
                  ],
                ),
              ),
            ],
          ),
          Divider(height: 24, color: k.line),
          Row(
            children: [
              _Shortcut(
                key: const Key('account.orders'),
                icon: Icons.receipt_long_outlined,
                label: t.acYourOrders,
                onTap: () => ref.read(shellTabProvider.notifier).show(ShellTab.orders),
              ),
              _Shortcut(icon: Icons.favorite_border, label: t.acSavedItems, onTap: () => Navigator.of(context).push(SavedScreen.route())),
              _Shortcut(
                icon: Icons.headset_mic_outlined,
                label: t.acHubSupport,
                onTap: () => launchUrl(Uri(scheme: 'mailto', path: 'support@kinan.shop')),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Shortcut extends StatelessWidget {
  const _Shortcut({super.key, required this.icon, required this.label, required this.onTap});
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final k = context.k;
    return Expanded(
      child: InkWell(
        borderRadius: AppRadius.md,
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: AppSpacing.tapTarget),
          child: Padding(
            padding: const EdgeInsetsDirectional.symmetric(vertical: 6, horizontal: 4),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: 22, color: k.jade),
                const SizedBox(height: 4),
                Text(
                  label,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: KinanType.of(context).body(size: 12, weight: FontWeight.w600, color: k.ink2, height: 1.3),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _OrderStatusRow extends ConsumerWidget {
  const _OrderStatusRow({required this.orders});
  final List<OrderSummary> orders;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final counts = hubCounts(orders.map((o) => o.status));
    (IconData, String) look(HubStage s) => switch (s) {
      HubStage.toPay => (Icons.credit_card_outlined, t.statusPendingPayment),
      HubStage.preparing => (Icons.inventory_2_outlined, t.statusProcessing),
      HubStage.onTheWay => (Icons.local_shipping_outlined, t.statusShipped),
      HubStage.delivered => (Icons.check_circle_outline, t.statusDelivered),
    };
    return KPanel(
      padding: const EdgeInsetsDirectional.fromSTEB(12, 14, 12, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 4, bottom: 8),
            child: Text(t.acHubOrders, style: type.h3),
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final s in HubStage.values)
                Builder(
                  builder: (context) {
                    final (icon, label) = look(s);
                    final n = counts[s] ?? 0;
                    return _Shortcut(
                      key: Key('account.stage.${s.name}'),
                      icon: icon,
                      label: n > 0 ? '$label ($n)' : label,
                      onTap: () => ref.read(shellTabProvider.notifier).show(ShellTab.orders),
                    );
                  },
                ),
            ],
          ),
          if (counts[HubStage.toPay]! > 0)
            Container(
              margin: const EdgeInsetsDirectional.only(top: 6),
              padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(color: k.marigold.withValues(alpha: .18), borderRadius: AppRadius.md),
              child: Text(
                t.acHubPayReminder,
                style: type.body(size: 12.5, weight: FontWeight.w600, color: k.ink, height: 1.35),
              ),
            ),
        ],
      ),
    );
  }
}

/// Up to two orders on their way (being prepared or shipped), each with its progress and a link to its tracking.
class _ActiveShipments extends StatelessWidget {
  const _ActiveShipments({required this.orders});
  final List<OrderSummary> orders;

  @override
  Widget build(BuildContext context) {
    final active = orders
        .where((o) => HubStage.preparing.statuses.contains(o.status) || HubStage.onTheWay.statuses.contains(o.status))
        .take(2)
        .toList();
    if (active.isEmpty) return const SizedBox.shrink();
    final t = AppLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    return KPanel(
      key: const Key('account.active'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 14,
        children: [
          Text(t.acHubActive, style: type.h3),
          for (final o in active)
            InkWell(
              key: Key('account.active.${o.id}'),
              borderRadius: AppRadius.md,
              onTap: () => Navigator.of(context).push(OrderDetailScreen.route(o.id)),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Icon(Icons.inventory_2_outlined, size: 20, color: k.jade),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          [orderStatusText(t, o.status), if ((o.firstTitle ?? '').isNotEmpty) o.firstTitle!].join(' — '),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: type.body(size: 13.5, weight: FontWeight.w600, height: 1.35),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  ClipRRect(
                    borderRadius: AppRadius.pill,
                    child: LinearProgressIndicator(
                      value: routeProgress(o.status) ?? 0,
                      minHeight: 6,
                      color: k.jade,
                      backgroundColor: k.line,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      Text(
                        '#${orderRef(o.id)}',
                        textDirection: TextDirection.ltr,
                        style: type.body(size: 12, color: k.muted, height: 1.3),
                      ),
                      const Spacer(),
                      Text(
                        t.acHubTrack,
                        style: type.body(size: 12.5, weight: FontWeight.w700, color: k.jade, height: 1.3),
                      ),
                      Icon(Icons.chevron_right, size: 18, color: k.jade, textDirection: Directionality.of(context)),
                    ],
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _Services extends ConsumerWidget {
  const _Services();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final type = KinanType.of(context);
    Widget tile(Key key, IconData icon, String label, VoidCallback onTap) => Expanded(
      child: KPanel(
        key: key,
        padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 12),
        onTap: onTap,
        child: Row(
          children: [
            Icon(icon, size: 20, color: context.k.jade),
            const SizedBox(width: 8),
            Expanded(
              child: Text(label, style: type.body(size: 13, weight: FontWeight.w600, height: 1.3)),
            ),
          ],
        ),
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsetsDirectional.only(start: 4, bottom: 8),
          child: Text(t.acHubServices, style: type.h3),
        ),
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 10,
            children: [
              tile(const Key('account.request'), Icons.shopping_bag_outlined, t.reqTitle, () => Navigator.pushNamed(context, '/request')),
              tile(
                const Key('account.returns'),
                Icons.assignment_return_outlined,
                t.acTrackOrReturn,
                () => ref.read(shellTabProvider.notifier).show(ShellTab.orders),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
