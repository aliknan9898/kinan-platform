// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/session/auth_state.dart';
import '../../../core/session/session_controller.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../catalog_module.dart';
import 'product_tile.dart';

/// Guest-first home: the DDP promise and the catalogue, no sign-in needed (App Store Guideline 5.1.1).
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key, this.accountRoute = '/account'});

  /// Route of the account screen for the signed-in shortcut; null hides it (the tab bar already offers Account).
  final String? accountRoute;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final session = ref.watch(sessionProvider);
    final page = ref.watch(catalogPageProvider(''));
    final account = accountRoute;
    return Scaffold(
      appBar: AppBar(
        title: Text(t.appTitle),
        actions: [
          if (session.isSignedIn && account != null)
            IconButton(
              key: const Key('home.account'),
              tooltip: t.accountTitle,
              icon: const Icon(Icons.person_outline),
              onPressed: () => Navigator.of(context).pushNamed(account),
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(catalogPageProvider('').future),
        child: CustomScrollView(
          slivers: [
            const SliverToBoxAdapter(child: _TrustCard()),
            SliverPadding(
              padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.lg, AppSpacing.md, AppSpacing.lg, 0),
              sliver: SliverToBoxAdapter(
                child: Text(
                  switch (session) {
                    AuthenticatedState(:final user) => t.homeSignedInGreeting(user.name.isEmpty ? user.email : user.name),
                    ExpiredState() => t.homeExpired,
                    GuestState() => t.homeGuestGreeting,
                  },
                  key: const Key('home.status'),
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
              ),
            ),
            ...page.when<List<Widget>>(
              loading: () => [const SliverFillRemaining(hasScrollBody: false, child: LoadingView())],
              error: (e, _) => [
                SliverFillRemaining(
                  hasScrollBody: false,
                  child: ErrorView(error: e, onRetry: () => ref.invalidate(catalogPageProvider(''))),
                ),
              ],
              data: (p) => p.items.isEmpty
                  ? [
                      SliverFillRemaining(
                        hasScrollBody: false,
                        child: MessageView(key: const Key('home.empty'), icon: Icons.inventory_2_outlined, message: t.homeEmpty),
                      ),
                    ]
                  : [
                      SliverPadding(
                        padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.lg, AppSpacing.lg, AppSpacing.lg, 0),
                        sliver: SliverToBoxAdapter(child: Text(t.homeFeatured, style: Theme.of(context).textTheme.titleLarge)),
                      ),
                      ProductGrid(products: p.items),
                    ],
            ),
          ],
        ),
      ),
    );
  }
}

class _TrustCard extends StatelessWidget {
  const _TrustCard();

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return Padding(
      padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.lg, AppSpacing.lg, AppSpacing.lg, 0),
      child: Card(
        child: Padding(
          padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const DdpBadge(),
              const SizedBox(height: AppSpacing.sm),
              Text(t.homeTrust, style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: AppColors.textSecondary)),
            ],
          ),
        ),
      ),
    );
  }
}
