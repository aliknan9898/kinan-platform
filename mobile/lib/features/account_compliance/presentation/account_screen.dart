// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/money/money.dart';
import '../../../core/session/auth_state.dart';
import '../../../core/session/session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/auth_module.dart';
import '../../catalog/catalog_module.dart';
import '../../orders_tracking/orders_module.dart';
import '../../rma_returns/rma_module.dart';
import 'delete_account_screen.dart';

/// Account: sign-in for guests; orders, returns, currency, sign-out and in-app account deletion
/// (Guideline 5.1.1(v)) for customers.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  static const routeName = '/account';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final session = ref.watch(sessionProvider);
    final user = session.user;
    return Scaffold(
      appBar: AppBar(title: Text(t.accountTitle)),
      body: ListView(
        children: [
          if (user == null) const SignInPanel() else _Header(user: user),
          if (user != null) ...[
            ListTile(
              key: const Key('account.orders'),
              leading: const Icon(Icons.receipt_long_outlined),
              title: Text(t.accountOrders),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.of(context).push(OrdersScreen.route()),
            ),
            ListTile(
              leading: const Icon(Icons.assignment_return_outlined),
              title: Text(t.accountReturns),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.of(context).push(ReturnsScreen.route()),
            ),
          ],
          const Divider(),
          const _CurrencyTile(),
          if (user != null) ...[
            const Divider(),
            ListTile(
              key: const Key('account.signout'),
              leading: const Icon(Icons.logout),
              title: Text(t.signOut),
              onTap: () async {
                await ref.read(authControllerProvider).signOut();
                if (context.mounted) Navigator.of(context).popUntil((r) => r.isFirst);
              },
            ),
            ListTile(
              key: const Key('account.delete'),
              leading: const Icon(Icons.delete_forever, color: AppColors.error),
              title: Text(t.deleteAccountEntry, style: const TextStyle(color: AppColors.error)),
              onTap: () => Navigator.of(context).pushNamed(DeleteAccountScreen.routeName),
            ),
          ],
        ],
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.user});
  final SessionUser user;

  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: const EdgeInsetsDirectional.all(AppSpacing.lg),
    leading: const CircleAvatar(
      backgroundColor: AppColors.emerald50,
      child: Icon(Icons.person, color: AppColors.emerald800),
    ),
    title: Text(user.name.isEmpty ? user.email : user.name, style: Theme.of(context).textTheme.titleMedium),
    subtitle: user.name.isEmpty ? null : Text(user.email, textDirection: TextDirection.ltr),
  );
}

/// Display currency: automatic (delivery country) or EUR / GBP / USD. Only the display changes: the card is
/// charged the backend's order total.
class _CurrencyTile extends ConsumerWidget {
  const _CurrencyTile();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final chosen = ref.watch(chosenCurrencyProvider);
    return Padding(
      padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(t.accountCurrency, style: Theme.of(context).textTheme.titleSmall),
          const SizedBox(height: AppSpacing.sm),
          Wrap(
            spacing: AppSpacing.sm,
            children: [
              ChoiceChip(
                label: Text(t.accountCurrencyAuto),
                selected: chosen == null,
                onSelected: (_) => ref.read(chosenCurrencyProvider.notifier).choose(null),
              ),
              for (final c in const ['EUR', 'GBP', 'USD'])
                if (Money.supported.contains(c))
                  ChoiceChip(
                    label: Text(c, textDirection: TextDirection.ltr),
                    selected: chosen == c,
                    onSelected: (_) => ref.read(chosenCurrencyProvider.notifier).choose(c),
                  ),
            ],
          ),
        ],
      ),
    );
  }
}
