// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/admin_async.dart';
import '../../../core/admin_errors.dart';
import '../../../core/admin_ui.dart';
import '../../../l10n/admin_localizations.dart';
import '../../access/access_module.dart';
import '../approvals_module.dart';

/// D4 Approvals: sellers' products waiting for review. Approving publishes the product in the shop, so it asks
/// first; rejecting needs a reason the seller will read.
class ApprovalsScreen extends ConsumerWidget {
  const ApprovalsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final canManage = ref.watch(adminAccountProvider).value?.levelFor('listings') == AccessLevel.manage;

    Future<void> act(Future<void> Function() call, String done) async {
      try {
        await call();
        if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(done)));
      } catch (e) {
        if (context.mounted) {
          final message = adminErrorText(AppLocalizations.of(context), t, ref.read(appLanguageProvider), e);
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
        }
      }
      ref.invalidate(pendingListingsProvider);
    }

    return AdminSubPage(
      title: t.approvalsTitle,
      child: adminAsync(
        ref.watch(pendingListingsProvider),
        retry: () => ref.invalidate(pendingListingsProvider),
        data: (page) => KPage(
          key: const Key('approvals.list'),
          onRefresh: () => ref.refresh(pendingListingsProvider.future),
          children: [
            const SizedBox(height: AppSpacing.md),
            if (page.items.isEmpty)
              KEmptyState(key: const Key('approvals.empty'), art: KArt.store, title: t.noApprovals, message: t.noApprovalsBody)
            else ...[
              Text(t.waitingReview(page.total), style: type.body(color: k.muted)),
              const SizedBox(height: AppSpacing.sm),
              for (final l in page.items)
                Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                  child: KPanel(
                    key: Key('listing.${l.id}'),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if (l.image != null) ...[
                              ClipRRect(
                                borderRadius: AppRadius.md,
                                child: Image.network(
                                  l.image.toString(),
                                  width: 64,
                                  height: 64,
                                  fit: BoxFit.cover,
                                  errorBuilder: (_, _, _) => const SizedBox(width: 64, height: 64),
                                ),
                              ),
                              const SizedBox(width: AppSpacing.sm),
                            ],
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(l.title, style: type.body(weight: FontWeight.w700)),
                                  Text(
                                    [if (l.shop.isNotEmpty) l.shop, if (l.category.isNotEmpty) l.category].join(' · '),
                                    style: type.body(size: 13, color: k.muted),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Wrap(
                          spacing: 6,
                          runSpacing: 4,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Text(
                              l.minPriceMinor == l.maxPriceMinor
                                  ? adminMoney(l.minPriceMinor / 100, l.currency)
                                  : '${adminMoney(l.minPriceMinor / 100, l.currency)} – ${adminMoney(l.maxPriceMinor / 100, l.currency)}',
                              style: type.body(weight: FontWeight.w600),
                            ),
                            KPill(t.variantsCount(l.variants)),
                            if (l.lowestMarginPct != null)
                              KPill(
                                t.marginPct('\u2066${l.lowestMarginPct}%\u2069'),
                                key: Key('listing.${l.id}.margin'),
                                tone: l.lowestMarginPct! < 10 ? PillTone.bad : (l.lowestMarginPct! < 20 ? PillTone.warn : PillTone.ok),
                              ),
                            if (l.submittedAt != null) Text(adminTime(l.submittedAt!), style: type.body(size: 12, color: k.muted)),
                          ],
                        ),
                        if (canManage) ...[
                          const SizedBox(height: AppSpacing.sm),
                          Row(
                            children: [
                              Expanded(
                                child: KButton(
                                  key: Key('listing.${l.id}.reject'),
                                  label: t.reject,
                                  variant: KButtonVariant.ghost,
                                  block: true,
                                  onPressed: () async {
                                    final reason = await showDialog<String>(context: context, builder: (_) => const _RejectReason());
                                    if (reason != null) {
                                      await act(() => ref.read(approvalsRepositoryProvider).reject(l.id, reason), t.rejected);
                                    }
                                  },
                                ),
                              ),
                              const SizedBox(width: AppSpacing.sm),
                              Expanded(
                                child: KButton(
                                  key: Key('listing.${l.id}.approve'),
                                  label: t.approve,
                                  block: true,
                                  onPressed: () async {
                                    final ok = await showDialog<bool>(
                                      context: context,
                                      builder: (c) => AlertDialog(
                                        title: Text(t.approveTitle),
                                        content: Text(t.approveBody(l.title)),
                                        actions: [
                                          TextButton(
                                            key: const Key('approve.cancel'),
                                            onPressed: () => Navigator.pop(c, false),
                                            child: KActionLabel(t.cancel),
                                          ),
                                          FilledButton(
                                            key: const Key('approve.confirm'),
                                            onPressed: () => Navigator.pop(c, true),
                                            child: KActionLabel(t.approve, filled: true),
                                          ),
                                        ],
                                      ),
                                    );
                                    if (ok == true) await act(() => ref.read(approvalsRepositoryProvider).approve(l.id), t.approved);
                                  },
                                ),
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }
}

class _RejectReason extends StatefulWidget {
  const _RejectReason();
  @override
  State<_RejectReason> createState() => _RejectReasonState();
}

class _RejectReasonState extends State<_RejectReason> {
  final _reason = TextEditingController();

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = AdminLocalizations.of(context);
    return AlertDialog(
      title: Text(t.rejectTitle),
      content: TextField(
        key: const Key('reject.reason'),
        controller: _reason,
        maxLength: 300,
        maxLines: 3,
        decoration: InputDecoration(labelText: t.rejectReason, helperText: t.rejectReasonHelp),
        onChanged: (_) => setState(() {}),
      ),
      actions: [
        TextButton(key: const Key('reject.cancel'), onPressed: () => Navigator.pop(context), child: KActionLabel(t.cancel)),
        FilledButton(
          key: const Key('reject.confirm'),
          onPressed: _reason.text.trim().isEmpty ? null : () => Navigator.pop(context, _reason.text.trim()),
          child: KActionLabel(t.reject, filled: true),
        ),
      ],
    );
  }
}
