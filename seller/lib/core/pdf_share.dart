// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart' show Rect;
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:uuid/uuid.dart';

/// Thrown when the server answered with something that is not a PDF.
class NotAPdf implements FormatException {
  const NotAPdf();
  @override
  String get message => 'The file is not a PDF';
  @override
  int? get offset => null;
  @override
  Object? get source => null;
}

/// Hands PDF bytes to the system share sheet (save to Files, print, e-mail). The file lives in the app's temporary
/// folder only while the sheet is open and is deleted right after, so nothing stays on the phone (no eraser needed).
/// Same approach as the shop app's invoice.
final pdfSharerProvider = Provider<Future<void> Function(List<int> bytes, String fileName, Rect origin)>(
  (ref) => (bytes, fileName, origin) async {
    if (bytes.length < 5 || String.fromCharCodes(bytes.take(5)) != '%PDF-') throw const NotAPdf();
    await shareFile(bytes, fileName, 'application/pdf', origin);
  },
);

Future<void> shareFile(List<int> bytes, String fileName, String mimeType, Rect origin) async {
  final dir = Directory('${(await getTemporaryDirectory()).path}/${const Uuid().v4()}');
  final file = File('${(await dir.create()).path}/$fileName');
  try {
    await file.writeAsBytes(bytes);
    await SharePlus.instance.share(
      ShareParams(
        files: [XFile(file.path, mimeType: mimeType)],
        sharePositionOrigin: origin,
      ),
    );
  } finally {
    if (await dir.exists()) await dir.delete(recursive: true);
  }
}
