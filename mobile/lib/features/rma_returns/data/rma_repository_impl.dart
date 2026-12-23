// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';
import '../../../core/network/kinan_api_client.dart';
import '../domain/return_case.dart';
import '../domain/rma_media.dart';

class RmaRepositoryImpl implements RmaRepository {
  RmaRepositoryImpl(this._api);
  final KinanApiClient _api;

  @override
  Future<List<EvidenceSlot>> requestUploads(String orderId, List<RmaMedia> media) => _api.postObject(
    KinanPaths.rmaUploads,
    {
      'order_id': orderId,
      'files': [
        for (final m in media) {'content_type': ReturnSubmission.contentTypeOf(m), 'size_bytes': m.bytes},
      ],
    },
    (r) => [
      for (final u in r.objects('uploads'))
        EvidenceSlot(
          uploadUrl: Uri.parse(u.str('upload_url')),
          headers: {
            for (final e in (u.objOrNull('headers')?.json ?? const <String, dynamic>{}).entries)
              if (e.value is String) e.key: e.value as String,
          },
          evidenceUrl: u.str('evidence_url'),
        ),
    ],
  );

  @override
  Future<ReturnCase> open({
    required String orderId,
    required ReturnType type,
    required List<String> evidenceUrls,
    required String idempotencyKey,
    List<String>? lines,
    String? note,
  }) => _api.postObject(
    KinanPaths.rma,
    {
      'order_id': orderId,
      'type': type.wire,
      'evidence_urls': evidenceUrls,
      'lines': ?lines,
      if ((note ?? '').trim().isNotEmpty) 'note': note!.trim(),
    },
    decode,
    idempotencyKey: idempotencyKey,
  );

  @override
  Future<List<ReturnCase>> list() => _api.getObject(KinanPaths.rma, (r) => r.objects('returns').map(decode).toList());

  static ReturnCase decode(JsonReader r) {
    final currency = r.strOrNull('currency');
    final refund = r.intOrNull('refund_minor');
    return ReturnCase(
      id: r.str('id'),
      rmaCode: r.str('rma_code'),
      orderId: r.str('order_id'),
      type: ReturnType.values.where((t) => t.wire == r.strOrNull('type')).firstOrNull,
      status: switch (r.strOrNull('status')) {
        'UNDER_REVIEW' => ReturnStatus.underReview,
        'OFFERED' => ReturnStatus.offered,
        'APPROVED' => ReturnStatus.approved,
        'AWAITING_RETURN' => ReturnStatus.awaitingReturn,
        'REFUNDED' => ReturnStatus.refunded,
        'RESOLVED' => ReturnStatus.resolved,
        'REJECTED' => ReturnStatus.rejected,
        _ => ReturnStatus.unknown,
      },
      // Only the resolutions the app offers; anything else is ignored rather than shown.
      offers: [
        for (final o in r.objects('offers'))
          if (ReturnOption.values.where((x) => x.wire == o.strOrNull('option')).firstOrNull case final option?)
            ReturnOffer(
              option: option,
              amount: o.money('amount_minor', o.strOrNull('currency') ?? currency ?? 'USD'),
              percent: o.intOrNull('percent'),
            ),
      ],
      refund: refund == null || currency == null ? null : Money(refund, currency.toUpperCase()),
      returnHub: r.strOrNull('return_hub'),
      returnLabelRef: r.strOrNull('return_label_ref'),
      createdAt: r.timeOrNull('created_at'),
    );
  }
}
