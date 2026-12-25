// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/theme/kinan_tokens.g.dart';
import 'package:material_ui/material_ui.dart';

import '../features/access/domain/admin_account.dart';
import '../l10n/admin_localizations.dart';

/// The 20 Admin sections an employee can be granted, in the order of src/services/accounts/staffAccess.js (the source of truth;
/// test/admin-app-sections.test.js keeps this list and the labels in step with it). Money sections carry the marigold
/// badge (design tokens: #6, 7, 8, 14, 15, 16, 17).
const adminSections = <({String id, bool money})>[
  (id: 'overview', money: false),
  (id: 'notifications', money: false),
  (id: 'tasks', money: false),
  (id: 'exceptions', money: false),
  (id: 'orders', money: false),
  (id: 'procurement', money: true),
  (id: 'cancellations', money: true),
  (id: 'returns', money: true),
  (id: 'requests', money: false),
  (id: 'reviews', money: false),
  (id: 'listings', money: false),
  (id: 'sellers', money: false),
  (id: 'users', money: false),
  (id: 'wallets', money: true),
  (id: 'payouts', money: true),
  (id: 'reports', money: true),
  (id: 'coupons', money: true),
  (id: 'deals', money: false),
  (id: 'delivery-audit', money: false),
  (id: 'activity', money: false),
];

String sectionLabel(AdminLocalizations t, String id) => switch (id) {
  'overview' => t.secOverview,
  'notifications' => t.secNotifications,
  'tasks' => t.secTasks,
  'exceptions' => t.secExceptions,
  'orders' => t.secOrders,
  'procurement' => t.secProcurement,
  'cancellations' => t.secCancellations,
  'returns' => t.secReturns,
  'requests' => t.secRequests,
  'reviews' => t.secReviews,
  'listings' => t.secListings,
  'sellers' => t.secSellers,
  'users' => t.secUsers,
  'wallets' => t.secWallets,
  'payouts' => t.secPayouts,
  'reports' => t.secReports,
  'coupons' => t.secCoupons,
  'deals' => t.secDeals,
  'delivery-audit' => t.secDeliveryAudit,
  'activity' => t.secActivity,
  _ => id,
};

/// "Money" (marigold): this section moves or reveals money.
class MoneyBadge extends StatelessWidget {
  const MoneyBadge({super.key});

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsetsDirectional.symmetric(horizontal: 8, vertical: 2),
    decoration: BoxDecoration(color: KinanDdp.badgeBg, borderRadius: AppRadius.pill),
    child: Text(
      AdminLocalizations.of(context).money,
      style: KinanType.of(context).body(size: 12, weight: FontWeight.w700, color: KinanDdp.badgeInk),
    ),
  );
}

/// No access (neutral gray, never green) / View / Manage — the design tokens' permission colours.
({Color bg, Color border, Color ink}) levelColors(BuildContext context, AccessLevel level) {
  final dark = context.k.dark;
  return switch (level) {
    AccessLevel.none =>
      dark
          ? (
              bg: KinanDarkTokens.permissionNoAccess,
              border: KinanDarkTokens.permissionNoAccessBorder,
              ink: KinanDarkTokens.permissionNoAccessInk,
            )
          : (
              bg: KinanLightTokens.permissionNoAccess,
              border: KinanLightTokens.permissionNoAccessBorder,
              ink: KinanLightTokens.permissionNoAccessInk,
            ),
    AccessLevel.view =>
      dark
          ? (bg: KinanDarkTokens.permissionView, border: KinanDarkTokens.permissionViewBorder, ink: KinanDarkTokens.permissionViewInk)
          : (bg: KinanLightTokens.permissionView, border: KinanLightTokens.permissionViewBorder, ink: KinanLightTokens.permissionViewInk),
    AccessLevel.manage =>
      dark
          ? (bg: KinanDarkTokens.permissionManage, border: KinanDarkTokens.permissionManageBorder, ink: KinanDarkTokens.permissionManageInk)
          : (
              bg: KinanLightTokens.permissionManage,
              border: KinanLightTokens.permissionManageBorder,
              ink: KinanLightTokens.permissionManageInk,
            ),
  };
}

String levelLabel(AdminLocalizations t, AccessLevel level) => switch (level) {
  AccessLevel.none => t.noAccess,
  AccessLevel.view => t.view,
  AccessLevel.manage => t.manage,
};

class LevelPill extends StatelessWidget {
  const LevelPill(this.level, {super.key});
  final AccessLevel level;

  @override
  Widget build(BuildContext context) {
    final c = levelColors(context, level);
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(
        color: c.bg,
        border: Border.all(color: c.border),
        borderRadius: AppRadius.pill,
      ),
      child: Text(
        levelLabel(AdminLocalizations.of(context), level),
        style: KinanType.of(context).body(size: 12, weight: FontWeight.w600, color: c.ink),
      ),
    );
  }
}
