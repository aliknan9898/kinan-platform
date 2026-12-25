// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/di/providers.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

import 'l10n/account_localizations.dart';

/// What can be reported (`KINDS` in src/services/admin/contentReports.js).
enum ReportKind { review, product, reel, assistant }

/// Why (`REASONS` in src/services/admin/contentReports.js).
enum ReportReason { offensive, sexual, illegal, misleading, spam, other }

typedef SendReport = Future<void> Function({
  required ReportKind kind,
  required ReportReason reason,
  String? id,
  String? text,
  String? note,
});

/// `POST /api/reports`; guests too.
final sendReportProvider = Provider<SendReport>((ref) {
  final api = ref.watch(apiClientProvider);
  return ({required kind, required reason, id, text, note}) => api.post<dynamic>(
    'reports',
    data: {'kind': kind.name, 'id': ?id, 'reason': reason.name, 'note': ?note, 'text': ?text?.characters.take(600).toString()},
  );
});

/// "Report" (App Store 1.2, Google Play user-generated and AI-generated content): choose a reason, add details if
/// wanted, send. Works without an account. [text] is the assistant's answer, which has no [id]. True once it was sent.
Future<bool> showReportSheet(BuildContext context, {required ReportKind kind, String? id, String? text}) async =>
    await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (c) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(c).bottom),
        child: _ReportForm(kind: kind, id: id, text: text),
      ),
    ) ??
    false;

class _ReportForm extends ConsumerStatefulWidget {
  const _ReportForm({required this.kind, this.id, this.text});
  final ReportKind kind;
  final String? id, text;

  @override
  ConsumerState<_ReportForm> createState() => _ReportFormState();
}

class _ReportFormState extends ConsumerState<_ReportForm> {
  final _note = TextEditingController();
  ReportReason? _reason;
  bool _busy = false, _failed = false;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final reason = _reason;
    if (reason == null || _busy) return;
    setState(() {
      _busy = true;
      _failed = false;
    });
    final note = _note.text.trim();
    try {
      await ref.read(sendReportProvider)(
        kind: widget.kind,
        reason: reason,
        id: widget.id,
        text: widget.text,
        note: note.isEmpty ? null : note,
      );
      if (mounted) Navigator.of(context).pop(true);
    } catch (_) {
      if (mounted) {
        setState(() {
          _busy = false;
          _failed = true;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AccountLocalizations.of(context);
    final type = KinanType.of(context);
    return SingleChildScrollView(
      padding: const EdgeInsetsDirectional.fromSTEB(AppSpacing.page, 0, AppSpacing.page, AppSpacing.page),
      child: SafeArea(
        top: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(t.reportTitle, key: const Key('report.title'), style: type.h2),
            const SizedBox(height: AppSpacing.sm),
            Text(t.reportHint, style: type.body(size: 14, color: context.k.muted)),
            const SizedBox(height: AppSpacing.sm),
            RadioGroup<ReportReason>(
              groupValue: _reason,
              onChanged: (v) => setState(() => _reason = v),
              child: Column(
                children: [
                  for (final r in ReportReason.values)
                    RadioListTile<ReportReason>(
                      key: Key('report.${r.name}'),
                      value: r,
                      enabled: !_busy,
                      contentPadding: EdgeInsetsDirectional.zero,
                      title: Text(switch (r) {
                        ReportReason.offensive => t.reportOffensive,
                        ReportReason.sexual => t.reportSexual,
                        ReportReason.illegal => t.reportIllegal,
                        ReportReason.misleading => t.reportMisleading,
                        ReportReason.spam => t.reportSpam,
                        ReportReason.other => t.reportOther,
                      }, style: type.body()),
                    ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
            TextField(
              key: const Key('report.note'),
              controller: _note,
              enabled: !_busy,
              minLines: 1,
              maxLines: 3,
              maxLength: 300,
              decoration: InputDecoration(hintText: t.reportNote, counterText: ''),
            ),
            const SizedBox(height: AppSpacing.md),
            if (_failed) ...[KErrorText(t.reportFailed, key: const Key('report.error')), const SizedBox(height: AppSpacing.md)],
            KButton(
              key: const Key('report.send'),
              label: t.reportSend,
              block: true,
              busy: _busy,
              onPressed: _reason == null ? null : _send,
            ),
          ],
        ),
      ),
    );
  }
}
