// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/ship_format.dart';
import '../../../l10n/server_text.dart';
import '../../../l10n/ship_localizations.dart';
import '../domain/storage.dart';
import '../storage_module.dart';

/// Runs one action of the storage page and reads the page again; true when the server took it.
typedef StorageAct = Future<bool> Function(Future<PayPage> Function(StorageRepository repo) action);

/// Asks before something is given up. True only for a clear yes.
Future<bool> confirmStorage(BuildContext context, {required String question, required String yes}) async =>
    await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        content: Text(question),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(ShipLocalizations.of(context).stKeep)),
          TextButton(key: const Key('storage.confirm'), onPressed: () => Navigator.pop(c, true), child: Text(yes)),
        ],
      ),
    ) ??
    false;

/// One service: its state, the inspection photos and the answer to them, payment and cancelling.
class CareJobCard extends ConsumerStatefulWidget {
  const CareJobCard({super.key, required this.job, required this.busy, required this.act});
  final CareJob job;
  final bool busy;
  final StorageAct act;

  @override
  ConsumerState<CareJobCard> createState() => _CareJobCardState();
}

class _CareJobCardState extends ConsumerState<CareJobCard> {
  final _why = TextEditingController();
  bool _wrong = false;

  @override
  void dispose() {
    _why.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function(StorageRepository r) action) => widget.act((r) async {
    await action(r);
    return null;
  });

  Widget _photo(int n) {
    final t = ShipLocalizations.of(context);
    final j = widget.job;
    final bytes = ref.watch(inspectionPhotoProvider((j.id, n, j.revision)));
    final label = '${t.stPhoto} ${n + 1}';
    return Semantics(
      label: label,
      image: true,
      button: true,
      child: InkWell(
        key: Key('storage.photo.${j.id}.$n'),
        onTap: bytes.value == null
            ? null
            : () => showDialog<void>(
                context: context,
                builder: (_) => Dialog(
                  child: InteractiveViewer(
                    child: Image.memory(bytes.value!, semanticLabel: label, errorBuilder: (_, _, _) => _broken()),
                  ),
                ),
              ),
        child: SizedBox.square(
          dimension: 96,
          child: ClipRRect(
            borderRadius: AppRadius.md,
            child: switch (bytes) {
              AsyncData(:final value) => Image.memory(value, fit: BoxFit.cover, cacheWidth: 288, errorBuilder: (_, _, _) => _broken()),
              AsyncError() => _broken(),
              _ => ColoredBox(color: context.k.line),
            },
          ),
        ),
      ),
    );
  }

  Widget _broken() => ColoredBox(
    color: context.k.line,
    child: Icon(Icons.broken_image_outlined, color: context.k.muted),
  );

  @override
  Widget build(BuildContext context) {
    final t = ShipLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    final language = ref.watch(appLanguageProvider);
    final j = widget.job;
    final free = !widget.busy;
    return Container(
      padding: const EdgeInsetsDirectional.all(AppSpacing.md),
      decoration: BoxDecoration(
        borderRadius: AppRadius.md,
        border: Border.all(color: k.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: AppSpacing.sm,
        children: [
          Text('${serverText(j.serviceLabel, language)} \u2066${j.ref}\u2069', style: type.body(weight: FontWeight.w700)),
          Text('\u2066${j.parcels.join(', ')}\u2069', style: type.body(size: 13, color: k.muted)),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: KPill(
              serverText(j.statusLabel, language),
              tone: j.status == 'done' || j.status == 'refunded' ? PillTone.ok : PillTone.neutral,
            ),
          ),
          if (j.photos > 0)
            Wrap(spacing: AppSpacing.sm, runSpacing: AppSpacing.sm, children: [for (var n = 0; n < j.photos; n++) _photo(n)]),
          if (j.status == 'review') ...[
            KButton(
              key: Key('storage.ok.${j.id}'),
              label: t.stLooksRight,
              block: true,
              onPressed: free ? () => _run((r) => r.decide(j.id, ok: true, revision: j.revision)) : null,
            ),
            if (!_wrong)
              KButton(
                key: Key('storage.wrong.${j.id}'),
                label: t.stWrong,
                variant: KButtonVariant.ghost,
                block: true,
                onPressed: () => setState(() => _wrong = true),
              )
            else ...[
              KField(
                label: t.stWhatWrong,
                child: TextField(
                  key: Key('storage.why.${j.id}'),
                  controller: _why,
                  maxLength: 500,
                  minLines: 2,
                  maxLines: 5,
                  onChanged: (_) => setState(() {}),
                ),
              ),
              KButton(
                key: Key('storage.problem.${j.id}'),
                label: t.stSendTeam,
                block: true,
                onPressed: free && _why.text.trim().isNotEmpty
                    ? () => _run((r) => r.decide(j.id, ok: false, revision: j.revision, note: _why.text.trim()))
                    : null,
              ),
            ],
          ],
          if (j.problem != null) Text(j.problem!, style: type.body(size: 13)),
          if (j.cancelRequested) KNextStep(child: Text(t.stCancelAsked, style: type.body(size: 13))),
          if (j.payUrl != null)
            KButton(
              key: Key('storage.pay.${j.id}'),
              label: '${t.payNow} · \u2066${shipMoney(j.priceMinor, 'EUR')}\u2069',
              block: true,
              onPressed: free ? () => widget.act((_) async => j.payUrl) : null,
            ),
          if (j.demoPayment)
            KButton(
              key: Key('storage.demoPay.${j.id}'),
              label: t.demoPay,
              block: true,
              onPressed: free ? () => _run((r) => r.demoPay(j.id)) : null,
            ),
          if (j.canCancel)
            KButton(
              key: Key('storage.cancel.${j.id}'),
              label: t.stCancelService,
              variant: KButtonVariant.ghost,
              small: true,
              onPressed: free
                  ? () async {
                      if (await confirmStorage(context, question: t.stCancelServiceAsk, yes: t.stCancelService)) {
                        await _run((r) => r.cancel(j.id));
                      }
                    }
                  : null,
            ),
        ],
      ),
    );
  }
}
