// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/widgets.dart';
import '../../../l10n/app_localizations.dart';
import '../../auth/auth_module.dart';
import '../domain/return_case.dart';
import '../domain/rma_media.dart';
import '../rma_module.dart';

final returnsListProvider = FutureProvider.autoDispose<List<ReturnCase>>((ref) => ref.watch(rmaRepositoryProvider).list());

String returnStatusText(AppLocalizations t, ReturnStatus s) => switch (s) {
  ReturnStatus.underReview || ReturnStatus.unknown => t.returnStatusUnderReview,
  ReturnStatus.offered => t.returnStatusOffered,
  ReturnStatus.approved => t.returnStatusApproved,
  ReturnStatus.awaitingReturn => t.returnStatusAwaiting,
  ReturnStatus.refunded => t.returnStatusRefunded,
  ReturnStatus.resolved => t.returnStatusResolved,
  ReturnStatus.rejected => t.returnStatusRejected,
};

/// Open a return for an order: damaged / faulty (evidence required) or change of mind. Photos come from the system
/// picker (Android Photo Picker, iOS PHPicker): no media permission. Files go straight to private storage.
class ReturnRequestScreen extends StatelessWidget {
  const ReturnRequestScreen({super.key, required this.orderId});
  final String orderId;

  static Route<void> route(String orderId) => MaterialPageRoute<void>(
    settings: const RouteSettings(name: '/return'),
    builder: (_) => ReturnRequestScreen(orderId: orderId),
  );

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(AppLocalizations.of(context).orderReturn)),
    body: SignInGate(child: _ReturnForm(orderId: orderId)),
  );
}

class _ReturnForm extends ConsumerStatefulWidget {
  const _ReturnForm({required this.orderId});
  final String orderId;

  @override
  ConsumerState<_ReturnForm> createState() => _ReturnFormState();
}

class _ReturnFormState extends ConsumerState<_ReturnForm> {
  /// One submission (and one idempotency key) for this screen: a retry never opens a second return.
  late final ReturnSubmission _submission = ref.read(returnSubmissionFactoryProvider)();
  final _note = TextEditingController();
  ReturnType _type = ReturnType.damagedDefective;
  final List<RmaMedia> _media = [];
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _pick(Future<List<RmaMedia>> Function() pick) async {
    try {
      final picked = await pick();
      if (!mounted || picked.isEmpty) return;
      setState(() {
        _media.addAll(picked.take(RmaMediaLimits.maxItems - _media.length));
        _error = null;
      });
    } catch (_) {
      // The customer closed the picker or the system refused: nothing to show.
    }
  }

  String _failureText(AppLocalizations t, ReturnSubmissionFailure f) => switch (f) {
    ReturnSubmissionFailure.noEvidence => t.returnErrNoEvidence,
    ReturnSubmissionFailure.tooManyFiles => t.returnErrTooMany,
    ReturnSubmissionFailure.fileTooLarge => t.returnErrTooLarge,
    ReturnSubmissionFailure.unsupportedFile => t.returnErrUnsupported,
  };

  Future<void> _submit() async {
    final t = AppLocalizations.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final navigator = Navigator.of(context);
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      final note = _note.text.trim();
      final rma = await _submission.submit(orderId: widget.orderId, type: _type, media: _media, note: note.isEmpty ? null : note);
      ref.invalidate(returnsListProvider);
      messenger.showSnackBar(SnackBar(content: Text(t.returnSubmitted(rma.rmaCode))));
      navigator.pop();
    } on ReturnSubmissionException catch (e) {
      if (mounted) setState(() => _error = _failureText(t, e.reason));
    } catch (e) {
      if (mounted) setState(() => _error = errorText(t, e));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final picker = ref.read(rmaMediaPickerProvider);
    final room = RmaMediaLimits.maxItems - _media.length;
    return ListView(
      padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
      children: [
        RadioGroup<ReturnType>(
          groupValue: _type,
          onChanged: (v) => setState(() => _type = v ?? _type),
          child: Column(
            children: [
              RadioListTile<ReturnType>(value: ReturnType.damagedDefective, title: Text(t.returnTypeDamaged)),
              RadioListTile<ReturnType>(value: ReturnType.changeOfMind, title: Text(t.returnTypeChangeOfMind)),
            ],
          ),
        ),
        const SizedBox(height: AppSpacing.md),
        Text(t.returnEvidence, style: theme.textTheme.titleMedium),
        Text(t.returnEvidenceHint, style: theme.textTheme.bodySmall),
        const SizedBox(height: AppSpacing.sm),
        for (var i = 0; i < _media.length; i++)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(_media[i].isVideo ? Icons.videocam_outlined : Icons.photo_outlined),
            title: Text(_media[i].path.split('/').last, maxLines: 1, overflow: TextOverflow.ellipsis),
            trailing: IconButton(
              tooltip: t.cartRemove,
              icon: const Icon(Icons.close),
              onPressed: _sending ? null : () => setState(() => _media.removeAt(i)),
            ),
          ),
        if (room > 0)
          Wrap(
            spacing: AppSpacing.sm,
            runSpacing: AppSpacing.sm,
            children: [
              OutlinedButton.icon(
                key: const Key('return.library'),
                style: OutlinedButton.styleFrom(minimumSize: const Size(0, AppSpacing.tapTarget)),
                icon: const Icon(Icons.photo_library_outlined),
                label: Text(t.returnAddFromLibrary),
                onPressed: _sending ? null : () => _pick(() => picker.pickFromLibrary(limit: room)),
              ),
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(minimumSize: const Size(0, AppSpacing.tapTarget)),
                icon: const Icon(Icons.photo_camera_outlined),
                label: Text(t.returnTakePhoto),
                onPressed: _sending
                    ? null
                    : () => _pick(() async {
                        final m = await picker.takePhoto();
                        return m == null ? const <RmaMedia>[] : [m];
                      }),
              ),
            ],
          ),
        const SizedBox(height: AppSpacing.lg),
        TextField(
          controller: _note,
          minLines: 3,
          maxLines: 6,
          maxLength: 1000,
          decoration: InputDecoration(labelText: t.returnNote, alignLabelWithHint: true),
        ),
        if (_error != null) ...[
          const SizedBox(height: AppSpacing.sm),
          Text(
            _error!,
            key: const Key('return.error'),
            style: theme.textTheme.bodyMedium?.copyWith(color: AppColors.error),
          ),
        ],
        const SizedBox(height: AppSpacing.lg),
        FilledButton(
          key: const Key('return.submit'),
          onPressed: _sending ? null : _submit,
          child: KActionLabel(_sending ? t.returnUploading : t.returnSubmit, filled: true),
        ),
      ],
    );
  }
}

/// The customer's returns; [highlight] (an `RMA-…` code from a link or notification) is marked.
class ReturnsScreen extends StatelessWidget {
  const ReturnsScreen({super.key, this.highlight});
  final String? highlight;

  static Route<void> route({String? highlight}) => MaterialPageRoute<void>(
    settings: const RouteSettings(name: '/return'),
    builder: (_) => ReturnsScreen(highlight: highlight),
  );

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final code = highlight;
    return Scaffold(
      appBar: AppBar(title: Text(code == null ? t.returnsTitle : t.linkReturnTitle(code))),
      body: SignInGate(child: _ReturnsList(highlight: code)),
    );
  }
}

class _ReturnsList extends ConsumerWidget {
  const _ReturnsList({this.highlight});
  final String? highlight;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    return ref
        .watch(returnsListProvider)
        .when(
          loading: () => const LoadingView(),
          error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(returnsListProvider)),
          data: (list) => list.isEmpty
              ? MessageView(art: KArt.parcel, message: t.returnsEmpty)
              : ListView(
                  padding: const EdgeInsetsDirectional.all(AppSpacing.lg),
                  children: [
                    for (final r in list)
                      Card(
                        shape: r.rmaCode == highlight
                            ? const RoundedRectangleBorder(
                                borderRadius: AppRadius.card,
                                side: BorderSide(color: AppColors.emerald, width: 2),
                              )
                            : null,
                        child: ListTile(
                          title: Text(r.rmaCode, textDirection: TextDirection.ltr),
                          subtitle: Text(returnStatusText(t, r.status)),
                          trailing: r.refund == null ? null : PriceText(r.refund!),
                        ),
                      ),
                  ],
                ),
        );
  }
}
