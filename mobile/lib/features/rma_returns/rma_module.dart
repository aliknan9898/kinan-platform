// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../core/di/providers.dart';
import 'data/http_evidence_uploader.dart';
import 'data/rma_media_picker.dart';
import 'data/rma_repository_impl.dart';
import 'domain/return_case.dart';
import 'domain/rma_media.dart';


export 'presentation/return_screens.dart' show ReturnRequestScreen, ReturnsScreen;
final rmaMediaPickerProvider = Provider<RmaMediaPicker>((ref) => SystemRmaMediaPicker());
final rmaRepositoryProvider = Provider<RmaRepository>((ref) => RmaRepositoryImpl(ref.watch(kinanApiClientProvider)));
final evidenceUploaderProvider = Provider<EvidenceUploader>((ref) => HttpEvidenceUploader(ref.watch(uploadDioProvider)));

/// A fresh submission (new idempotency key) per return form; keep it for the form's lifetime so a retry reuses it.
final returnSubmissionFactoryProvider = Provider<ReturnSubmission Function()>(
  (ref) =>
      () => ReturnSubmission(
        repo: ref.read(rmaRepositoryProvider),
        uploader: ref.read(evidenceUploaderProvider),
        idempotencyKey: const Uuid().v4(),
      ),
);
