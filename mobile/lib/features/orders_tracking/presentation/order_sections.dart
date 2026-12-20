// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/theme/app_colors.dart';

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:uuid/uuid.dart';

import '../../../core/ui/kinan_ui.dart';
import '../../../core/ui/widgets.dart';
import '../../../core/theme/app_theme.dart';
import '../../../l10n/app_localizations.dart';
import '../domain/order_summary.dart';
import '../orders_module.dart';

class OrderSections extends ConsumerWidget {
  const OrderSections({super.key, required this.order, this.afterLines = false});
  final OrderDetail order;
  final bool afterLines;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final o = order;
    final ended = ['cancelled', 'refunded'].contains(o.status);
    final active = !ended && o.status != 'pending_payment';
    final dates = MaterialLocalizations.of(context);
    final numbers = {
      if (o.number != null) o.number!,
      for (final d in o.direct)
        for (final p in d.tracking)
          if (p.number.isNotEmpty) p.number,
    };
    final qc = o.inspection;
    final chat = afterLines ? ref.watch(conversationProvider(o.id)) : null;
    final reviews = afterLines && o.status == 'delivered' ? ref.watch(reviewedProvider(o.id)) : null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: AppSpacing.md,
      children: afterLines
          ? [
              if (o.status != 'pending_payment') _Invoice(id: o.id),
              if (active) _Compose(id: o.id, title: t.deliveryIssue, parcels: numbers),
              if (chat != null)
                chat.when(
                  loading: () => const LinearProgressIndicator(),
                  error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(conversationProvider(o.id))),
                  data: (c) => _Compose(id: o.id, title: t.orderChat, chat: c),
                ),
              if (reviews != null)
                reviews.when(
                  loading: () => const LinearProgressIndicator(),
                  error: (e, _) => ErrorView(error: e, onRetry: () => ref.invalidate(reviewedProvider(o.id))),
                  data: (done) => Column(
                    children: [
                      for (final line in {
                        for (final l in o.lines)
                          if (l.listingId != null) l.listingId!: l.title,
                      }.entries)
                        if (!done.contains(line.key))
                          _Compose(key: ValueKey(line.key), id: o.id, title: '${t.orderReview} · ${line.value}', listing: line.key),
                    ],
                  ),
                ),
            ]
          : [
              if (active) MarketplaceProgress(o.status, timeline: o.timeline, direct: o.allDirect),
              for (final d in o.direct)
                KPanel(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(o.allDirect ? t.parcelDelivery : t.parcelSeparate, style: KinanType.of(context).h3),
                      Text(d.label),
                      Text(d.items.join(' · ')),
                      for (final p in d.tracking) ...[
                        Text('${p.carrier} · ${p.number}'),
                        if (Uri.tryParse(p.url)?.scheme == 'https')
                          KButton(
                            label: t.parcelTrack,
                            onPressed: () async {
                              if (!await launchUrl(Uri.parse(p.url)) && context.mounted) showKToast(context, t.errorGeneric);
                            },
                          ),
                      ],
                    ],
                  ),
                ),
              if (o.hold && !ended)
                KPanel(child: Text([t.orderHeld, if (o.until != null) dates.formatShortDate(o.until!.toLocal())].join(' · '))),
              if (qc != null && qc.photos > 0)
                KPanel(
                  child: Column(
                    children: [
                      Text(t.qcTitle),
                      for (int i = 0; i < qc.photos; i++)
                        ref
                            .watch(inspectionProvider((o.id, i, qc.revision)))
                            .when(
                              loading: () => const LinearProgressIndicator(),
                              error: (e, _) =>
                                  ErrorView(error: e, onRetry: () => ref.invalidate(inspectionProvider((o.id, i, qc.revision)))),
                              data: (b) => Image.memory(Uint8List.fromList(b), errorBuilder: (_, _, _) => Text(t.errorGeneric)),
                            ),
                      Text(qc.note),
                      if (qc.review == 'pending' && o.status == 'ready_to_ship')
                        _Compose(key: ValueKey(qc.revision), id: o.id, title: t.qcProblem, qc: qc),
                    ],
                  ),
                )
              else if (qc != null && qc.requested && !ended)
                Text(t.qcWait),
            ],
    );
  }
}

class _Invoice extends ConsumerStatefulWidget {
  const _Invoice({required this.id});
  final String id;
  @override
  ConsumerState<_Invoice> createState() => _InvoiceState();
}

class _InvoiceState extends ConsumerState<_Invoice> {
  bool busy = false;
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return KButton(
      label: t.orderInvoice,
      busy: busy,
      onPressed: () async {
        if (busy) return;
        setState(() => busy = true);
        File? file;
        try {
          final box = context.findRenderObject()! as RenderBox;
          final rect = box.localToGlobal(Offset.zero) & box.size;
          final bytes = await ref.read(orderActionsProvider).invoice(widget.id);
          if (!mounted) return;
          if (String.fromCharCodes(bytes.take(5)) != '%PDF-') throw const FormatException();
          file = File('${(await getTemporaryDirectory()).path}/${const Uuid().v4()}.pdf');
          await file.writeAsBytes(bytes);
          if (mounted) {
            await SharePlus.instance.share(
              ShareParams(
                files: [XFile(file.path, mimeType: 'application/pdf')],
                sharePositionOrigin: rect,
              ),
            );
          }
        } catch (e) {
          if (context.mounted) showKToast(context, errorText(t, e));
        } finally {
          if (mounted) setState(() => busy = false);
          if (file != null && await file.exists()) await file.delete();
        }
      },
    );
  }
}

class _Compose extends ConsumerStatefulWidget {
  const _Compose({super.key, required this.id, required this.title, this.chat, this.parcels, this.qc, this.listing});
  final String id, title;
  final Conversation? chat;
  final Set<String>? parcels;
  final Inspection? qc;
  final String? listing;
  @override
  ConsumerState<_Compose> createState() => _ComposeState();
}

class _ComposeState extends ConsumerState<_Compose> {
  final field = TextEditingController();
  final photos = <String>[];
  String thread = 'kinan', parcel = '';
  int reason = 0, rating = 0;
  bool busy = false;
  final keys = <Object, String>{};
  @override
  void dispose() {
    field.dispose();
    super.dispose();
  }

  Future<void> run(Future<void> Function() action) async {
    if (busy) return;
    setState(() => busy = true);
    try {
      await action();
    } catch (e) {
      if (mounted) showKToast(context, errorText(AppLocalizations.of(context), e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final reasons = {
      'Parcel is late': t.parcelLate,
      'Marked delivered but not received': t.parcelMissing,
      'Parcel arrived damaged': t.parcelDamage,
      'Other delivery problem': t.parcelOther,
    };
    final id = widget.id;
    final listing = widget.listing;
    final qc = widget.qc;
    final chat = widget.chat;
    final parcels = widget.parcels;
    Future<void> submit({bool ok = false}) => run(() async {
      final api = ref.read(orderActionsProvider);
      final text = field.text.trim();
      final key = keys.putIfAbsent((ok, text, thread, parcel, reason, rating, photos.length), () => const Uuid().v4());
      if (qc != null) {
        await api.decide(id, qc.revision, ok, text, key);
        if (mounted) ref.invalidate(orderDetailProvider(id));
      } else if (listing != null) {
        await api.review(id, listing, rating, text, photos, key);
        if (mounted) ref.invalidate(reviewedProvider(id));
      } else {
        await api.send(
          id,
          thread,
          parcels == null ? text : [reasons.keys.elementAt(reason), if (parcel.isNotEmpty) 'Tracking: $parcel', text].join('\n'),
          key,
        );
        if (mounted) ref.invalidate(conversationProvider(id));
      }
      if (context.mounted) {
        field.clear();
        keys.clear();
        showKToast(context, t.orderSent);
      }
    });
    Widget select(Map<String, String> values, String current, ValueChanged<String> change) => DropdownButton<String>(
      isExpanded: true,
      value: values.containsKey(current) ? current : values.keys.first,
      items: [for (final e in values.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
      onChanged: busy ? null : (v) => setState(() => change(v!)),
    );
    final form = KDisclosure(
      title: widget.title,
      children: [
        if (chat != null) ...[
          for (final m in chat.messages) Text('${m.name} · ${m.text}'),
          select({'kinan': t.orderSupport, ...chat.shops}, thread, (v) => thread = v),
        ],
        if (parcels != null) ...[
          select({'': t.parcelAll, for (final p in parcels) p: p}, parcel, (v) => parcel = v),
          select(reasons, reasons.keys.elementAt(reason), (v) => reason = reasons.keys.toList().indexOf(v)),
        ],
        if (listing != null) ...[
          Wrap(
            children: [
              for (int n = 1; n <= 5; n++)
                IconButton(
                  tooltip: '$n',
                  onPressed: busy ? null : () => setState(() => rating = n),
                  icon: Icon(n <= rating ? Icons.star : Icons.star_border),
                ),
            ],
          ),
          if (photos.length < 3)
            KButton(
              label: '${t.orderGallery} (${photos.length}/3)',
              onPressed: () => run(() async {
                final f = await ImagePicker().pickImage(
                  source: ImageSource.gallery,
                  maxWidth: 900,
                  maxHeight: 900,
                  imageQuality: 75,
                  requestFullMetadata: false,
                );
                if (f != null) {
                  final bytes = await f.readAsBytes();
                  if (bytes.length < 3 || bytes[0] != 255 || bytes[1] != 216) throw const FormatException();
                  photos.add('data:image/jpeg;base64,${base64Encode(bytes)}');
                }
              }),
            ),
        ],
        TextField(controller: field, maxLength: 1500, enabled: !busy, onChanged: (_) => setState(() {})),
        KButton(
          label: t.orderSend,
          busy: busy,
          onPressed: (listing != null ? rating > 0 : field.text.trim().isNotEmpty) ? () => submit() : null,
        ),
      ],
    );
    return qc == null
        ? form
        : Column(
            children: [
              KButton(label: t.qcAccept, busy: busy, onPressed: () => submit(ok: true)),
              form,
            ],
          );
  }
}

class MarketplaceProgress extends StatelessWidget {
  const MarketplaceProgress(this.status, {super.key, this.timeline = const {}, this.direct = false});
  final String status;
  final Map<String, DateTime?> timeline;
  final bool direct;
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    if (['pending_payment', 'cancelled', 'refunded'].contains(status)) return const SizedBox.shrink();
    final labels = [t.marketStage0, t.marketStage1, t.marketStage2, t.marketStage3, t.marketStage4, t.marketStage5];
    const keys = ['paid', 'purchasing', 'at_warehouse', 'shipped', 'out_for_delivery', 'delivered'];
    const aliases = {'procuring': 'purchasing', 'awaiting_parcels': 'purchasing', 'ready_to_ship': 'at_warehouse'};
    final at = keys.indexOf(aliases[status] ?? status);
    return KPanel(
      child: Column(
        children: [
          for (final (i, key) in keys.indexed)
            Builder(
              builder: (context) {
                final date =
                    timeline[key] ??
                    timeline['status:$key'] ??
                    (i == 1
                        ? timeline['procure_started']
                        : i == 2
                        ? timeline['status:ready_to_ship']
                        : null);
                final skipped = direct && i == 2;
                final complete = !skipped && (date != null || i <= at);
                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Semantics(
                    selected: i == at,
                    child: Row(
                      children: [
                        Icon(
                          skipped
                              ? Icons.remove
                              : complete
                              ? Icons.check_circle
                              : Icons.circle_outlined,
                          color: context.k.ink,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(labels[i], style: TextStyle(fontWeight: i == at ? FontWeight.bold : FontWeight.normal)),
                        ),
                        if (date != null && !skipped) Text(MaterialLocalizations.of(context).formatShortDate(date.toLocal())),
                      ],
                    ),
                  ),
                );
              },
            ),
        ],
      ),
    );
  }
}
