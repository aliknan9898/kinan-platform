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
import '../../../l10n/admin_localizations.dart';
import '../../access/access_module.dart';
import '../care_module.dart';

String requestStatusLabel(AdminLocalizations t, String s) => switch (s) {
  'new' => t.requestNew,
  'quoted' => t.requestQuoted,
  'listed' => t.requestListed,
  'declined' => t.requestDeclined,
  'accepted' => t.requestAccepted,
  _ => s,
};

/// D7 Item requests: customers asking Kinan to find a product. The app answers in words or declines; a price quote
/// sets what the customer pays and stays on the website. The customer's link is shown as text, never opened.
class RequestsScreen extends ConsumerWidget {
  const RequestsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AdminLocalizations.of(context);
    final k = context.k;
    final type = KinanType.of(context);
    final canManage = ref.watch(adminAccountProvider).value?.levelFor('requests') == AccessLevel.manage;
    return AdminSubPage(
      title: t.requestsTitle,
      child: adminAsync(
        ref.watch(requestsProvider),
        retry: () => ref.invalidate(requestsProvider),
        data: (items) => KPage(
          key: const Key('requests.list'),
          onRefresh: () => ref.refresh(requestsProvider.future),
          children: [
            const SizedBox(height: AppSpacing.md),
            if (items.isEmpty)
              KEmptyState(key: const Key('requests.empty'), art: KArt.search, title: t.noRequests)
            else
              for (final r in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                  child: KPanel(
                    key: Key('request.${r.id}'),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Text(r.title.isEmpty ? t.untitledRequest : r.title, style: type.body(weight: FontWeight.w700)),
                            ),
                            KPill(
                              requestStatusLabel(t, r.status),
                              key: Key('request.${r.id}.status'),
                              tone: r.status == 'new' ? PillTone.warn : PillTone.neutral,
                            ),
                          ],
                        ),
                        if (r.link.isNotEmpty)
                          SelectableText(
                            r.link,
                            style: type.body(size: 12, color: k.muted),
                            textDirection: TextDirection.ltr,
                            maxLines: 2,
                          ),
                        if (r.note.isNotEmpty) ...[const SizedBox(height: 4), Text(r.note, style: type.body(size: 13))],
                        if (r.reply.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(
                            t.ourReply(r.reply),
                            key: Key('request.${r.id}.reply'),
                            style: type.body(size: 13, color: k.muted),
                          ),
                        ],
                        const SizedBox(height: 4),
                        Text(
                          [
                            t.qtyCount(r.qty),
                            if (r.platform.isNotEmpty) r.platform,
                            if (r.buyer.isNotEmpty) r.buyer,
                            if (r.createdAt != null) adminTime(r.createdAt!),
                          ].join(' · '),
                          style: type.body(size: 12, color: k.muted),
                        ),
                        if (canManage && !r.closed) ...[
                          const SizedBox(height: AppSpacing.sm),
                          Align(
                            alignment: AlignmentDirectional.centerEnd,
                            child: KButton(
                              key: Key('request.${r.id}.answer'),
                              label: t.answer,
                              variant: KButtonVariant.ghost,
                              small: true,
                              onPressed: () async {
                                final a = await showDialog<({String reply, bool decline})>(
                                  context: context,
                                  builder: (_) => _Answer(initial: r.reply),
                                );
                                if (a == null) return;
                                try {
                                  await ref.read(careRepositoryProvider).answer(r.id, reply: a.reply, decline: a.decline);
                                  if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t.saved)));
                                } catch (e) {
                                  if (context.mounted) {
                                    final message = adminErrorText(AppLocalizations.of(context), t, ref.read(appLanguageProvider), e);
                                    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
                                  }
                                }
                                ref.invalidate(requestsProvider);
                              },
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
          ],
        ),
      ),
    );
  }
}

class _Answer extends StatefulWidget {
  const _Answer({required this.initial});
  final String initial;
  @override
  State<_Answer> createState() => _AnswerState();
}

class _AnswerState extends State<_Answer> {
  late final _reply = TextEditingController(text: widget.initial);
  bool _decline = false;

  @override
  void dispose() {
    _reply.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = AdminLocalizations.of(context);
    return AlertDialog(
      title: Text(t.answer),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            key: const Key('answer.reply'),
            controller: _reply,
            maxLength: 1000,
            maxLines: 4,
            decoration: InputDecoration(labelText: t.replyToCustomer, helperText: t.replyHelp),
            onChanged: (_) => setState(() {}),
          ),
          CheckboxListTile(
            key: const Key('answer.decline'),
            contentPadding: EdgeInsets.zero,
            value: _decline,
            title: Text(t.declineRequest),
            onChanged: (v) => setState(() => _decline = v ?? false),
          ),
        ],
      ),
      actions: [
        TextButton(key: const Key('answer.cancel'), onPressed: () => Navigator.pop(context), child: KActionLabel(t.cancel)),
        FilledButton(
          key: const Key('answer.send'),
          onPressed: _reply.text.trim().isEmpty ? null : () => Navigator.pop(context, (reply: _reply.text.trim(), decline: _decline)),
          child: KActionLabel(t.send, filled: true),
        ),
      ],
    );
  }
}
