// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/money/money.dart';
import 'rma_media.dart';

enum ReturnType {
  damagedDefective('DAMAGED_DEFECTIVE'),
  changeOfMind('CHANGE_OF_MIND');

  const ReturnType(this.wire);
  final String wire;
}

enum ReturnStatus { underReview, offered, approved, awaitingReturn, refunded, resolved, rejected, unknown }

/// Resolutions the app offers. Both are refunds to the original card; the customer's statutory right to return the
/// item for a full refund always remains.
enum ReturnOption {
  partialRefundKeepItem('PARTIAL_REFUND_KEEP_ITEM'),
  returnForFullRefund('RETURN_FOR_FULL_REFUND');

  const ReturnOption(this.wire);
  final String wire;
}

class ReturnOffer {
  const ReturnOffer({required this.option, required this.amount, this.percent});
  final ReturnOption option;
  final Money amount;
  final int? percent;
}

class ReturnCase {
  const ReturnCase({
    required this.id,
    required this.rmaCode,
    required this.orderId,
    required this.status,
    required this.offers,
    this.type,
    this.refund,
    this.returnHub,
    this.returnLabelRef,
    this.createdAt,
  });

  final String id;

  /// `RMA-XXXXXXXX`, the reference shown to the customer and used by push notifications.
  final String rmaCode;
  final String orderId;
  final ReturnType? type;
  final ReturnStatus status;
  final List<ReturnOffer> offers;
  final Money? refund;
  final String? returnHub;
  final String? returnLabelRef;
  final DateTime? createdAt;
}

/// A one-off direct upload target for one evidence file (pre-signed, ~15 minutes).
class EvidenceSlot {
  const EvidenceSlot({required this.uploadUrl, required this.headers, required this.evidenceUrl});
  final Uri uploadUrl;
  final Map<String, String> headers;

  /// What the return request refers to once the upload finished.
  final String evidenceUrl;
}

abstract interface class RmaRepository {
  /// `POST v1/rma/uploads`: one slot per file, in the same order.
  Future<List<EvidenceSlot>> requestUploads(String orderId, List<RmaMedia> media);

  /// `POST v1/rma`.
  Future<ReturnCase> open({
    required String orderId,
    required ReturnType type,
    required List<String> evidenceUrls,
    required String idempotencyKey,
    List<String>? lines,
    String? note,
  });

  Future<List<ReturnCase>> list();
}

/// Sends one file to its slot. Progress is reported in bytes sent.
abstract interface class EvidenceUploader {
  Future<void> upload(EvidenceSlot slot, RmaMedia media, {void Function(int sent, int total)? onProgress});
}

class ReturnSubmissionException implements Exception {
  const ReturnSubmissionException(this.reason);
  final ReturnSubmissionFailure reason;
}

enum ReturnSubmissionFailure { noEvidence, tooManyFiles, fileTooLarge, unsupportedFile }

/// Opens a return with photo / video evidence:
///   1. checks the files against [RmaMediaLimits] (before anything is sent);
///   2. asks for pre-signed slots;
///   3. uploads each file straight to storage (large videos never pass through the KINAN server);
///   4. opens the return with the evidence links.
/// One [ReturnSubmission] = one customer attempt: tapping "Send" again after an error reuses the same idempotency key.
class ReturnSubmission {
  ReturnSubmission({required this._repo, required this._uploader, required this.idempotencyKey});

  final RmaRepository _repo;
  final EvidenceUploader _uploader;
  final String idempotencyKey;

  static String? contentTypeOf(RmaMedia m) {
    final ext = m.path.split('.').last.toLowerCase();
    final byExt = switch (ext) {
      'jpg' || 'jpeg' => 'image/jpeg',
      'png' => 'image/png',
      'webp' => 'image/webp',
      'heic' || 'heif' => 'image/heic',
      'mp4' => 'video/mp4',
      'mov' => 'video/quicktime',
      'webm' => 'video/webm',
      _ => null,
    };
    final mime = m.mimeType?.toLowerCase();
    return const {'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'video/mp4', 'video/quicktime', 'video/webm'}.contains(mime)
        ? mime
        : byExt;
  }

  static void validate(List<RmaMedia> media, {required bool evidenceRequired}) {
    if (evidenceRequired && media.isEmpty) throw const ReturnSubmissionException(ReturnSubmissionFailure.noEvidence);
    if (media.length > RmaMediaLimits.maxItems) throw const ReturnSubmissionException(ReturnSubmissionFailure.tooManyFiles);
    for (final m in media) {
      if (contentTypeOf(m) == null) throw const ReturnSubmissionException(ReturnSubmissionFailure.unsupportedFile);
      final max = m.isVideo ? RmaMediaLimits.maxVideoBytes : RmaMediaLimits.maxImageBytes;
      if (m.bytes <= 0 || m.bytes > max) throw const ReturnSubmissionException(ReturnSubmissionFailure.fileTooLarge);
    }
  }

  Future<ReturnCase> submit({
    required String orderId,
    required ReturnType type,
    required List<RmaMedia> media,
    List<String>? lines,
    String? note,
    void Function(int fileIndex, int sent, int total)? onProgress,
  }) async {
    validate(media, evidenceRequired: type == ReturnType.damagedDefective);
    final urls = <String>[];
    if (media.isNotEmpty) {
      final slots = await _repo.requestUploads(orderId, media);
      if (slots.length != media.length) throw StateError('upload slots do not match the files');
      for (var i = 0; i < media.length; i++) {
        await _uploader.upload(slots[i], media[i], onProgress: onProgress == null ? null : (s, t) => onProgress(i, s, t));
        urls.add(slots[i].evidenceUrl);
      }
    }
    return _repo.open(orderId: orderId, type: type, evidenceUrls: urls, idempotencyKey: idempotencyKey, lines: lines, note: note);
  }
}
