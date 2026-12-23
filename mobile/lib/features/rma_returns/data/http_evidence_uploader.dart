// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:io';

import 'package:dio/dio.dart';

import '../../../core/error/api_exception.dart';
import '../domain/return_case.dart';
import '../domain/rma_media.dart';

/// PUTs a file to its pre-signed URL with the bare upload client (`createUploadDio`): no Authorization header and no
/// KINAN interceptors ever reach the storage host. The file is streamed from disk, not loaded into memory.
class HttpEvidenceUploader implements EvidenceUploader {
  HttpEvidenceUploader(this._dio, {Stream<List<int>> Function(String path)? read}) : _read = read ?? ((p) => File(p).openRead());
  final Dio _dio;
  final Stream<List<int>> Function(String path) _read;

  @override
  Future<void> upload(EvidenceSlot slot, RmaMedia media, {void Function(int sent, int total)? onProgress}) async {
    if (slot.uploadUrl.scheme != 'https') throw const ApiException(ApiErrorKind.unknown, code: 'BAD_UPLOAD_URL');
    // Signed headers: exactly the type and size the server accepted.
    final headers = <String, dynamic>{...slot.headers, Headers.contentLengthHeader: media.bytes};
    try {
      await _dio.putUri<Object?>(
        slot.uploadUrl,
        data: _read(media.path),
        options: Options(headers: headers),
        onSendProgress: onProgress,
      );
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }
}
