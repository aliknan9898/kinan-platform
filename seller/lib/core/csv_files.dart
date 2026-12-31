// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';

import 'package:file_selector/file_selector.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart' show Rect;

import 'pdf_share.dart';

/// A CSV file of 200 rows is far smaller; anything bigger is not a product list.
const maxCsvBytes = 2 * 1024 * 1024;

/// The phone's own file picker: it needs no storage permission, and the app sees only the file that was chosen.
/// Null when closed without a choice. Phones label CSV files in several ways, so plain text is offered too.
final csvPickerProvider = Provider<Future<({String name, List<int> bytes})?> Function()>(
  (ref) => () async {
    final file = await openFile(
      acceptedTypeGroups: const [
        XTypeGroup(
          label: 'CSV',
          extensions: ['csv'],
          mimeTypes: ['text/csv', 'text/comma-separated-values', 'application/csv', 'application/vnd.ms-excel', 'text/plain'],
          uniformTypeIdentifiers: ['public.comma-separated-values-text', 'public.plain-text'],
        ),
      ],
    );
    if (file == null) return null;
    if (await file.length() > maxCsvBytes) throw const FormatException('The file is too large');
    return (name: file.name, bytes: await file.readAsBytes());
  },
);

/// Hands the template to the share sheet (save to Files, open in Sheets or Excel); nothing stays on the phone.
final csvSharerProvider = Provider<Future<void> Function(String text, String fileName, Rect origin)>(
  (ref) =>
      (text, fileName, origin) => shareFile(utf8.encode(text), fileName, 'text/csv', origin),
);
