// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../../core/warehouse_theme.dart';
import '../../../core/warehouse_ui.dart';
import '../../../l10n/warehouse_localizations.dart';

/// Opens the camera and answers the first barcode of 6 characters or more, or null when closed.
Future<String?> scanBarcode(BuildContext context) =>
    Navigator.of(context).push(MaterialPageRoute<String>(fullscreenDialog: true, builder: (_) => const ScannerScreen()));

/// The first usable code: carriers print short codes too (sorting, weight class), which are not tracking numbers.
String? usableCode(Iterable<String?> values) {
  for (final v in values) {
    final code = v?.trim() ?? '';
    if (code.length >= 6) return code;
  }
  return null;
}

class ScannerScreen extends StatefulWidget {
  const ScannerScreen({super.key});

  @override
  State<ScannerScreen> createState() => _ScannerScreenState();
}

class _ScannerScreenState extends State<ScannerScreen> {
  // The formats the website reads.
  final _camera = MobileScannerController(
    formats: const [
      BarcodeFormat.code128,
      BarcodeFormat.code39,
      BarcodeFormat.code93,
      BarcodeFormat.codabar,
      BarcodeFormat.ean13,
      BarcodeFormat.ean8,
      BarcodeFormat.itf14,
      BarcodeFormat.upcA,
      BarcodeFormat.upcE,
      BarcodeFormat.qrCode,
      BarcodeFormat.dataMatrix,
      BarcodeFormat.pdf417,
    ],
  );
  bool _done = false;

  @override
  void dispose() {
    _camera.dispose();
    super.dispose();
  }

  void _found(BarcodeCapture capture) {
    final code = usableCode(capture.barcodes.map((b) => b.rawValue));
    if (_done || code == null) return;
    _done = true;
    HapticFeedback.mediumImpact();
    Navigator.of(context).pop(code);
  }

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(
        title: Text(t.scanBarcode),
        actions: [
          IconButton(
            tooltip: t.torch,
            icon: const Icon(Icons.flashlight_on_outlined, color: Colors.white),
            onPressed: _camera.toggleTorch,
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  MobileScanner(
                    controller: _camera,
                    onDetect: _found,
                    errorBuilder: (_, error) => Center(
                      child: Padding(
                        padding: const EdgeInsetsDirectional.all(24),
                        child: KErrorText(
                          error.errorCode == MobileScannerErrorCode.permissionDenied ? t.cameraRefused : t.cameraError,
                          key: const Key('scanner.error'),
                        ),
                      ),
                    ),
                  ),
                  IgnorePointer(
                    child: Center(
                      child: FractionallySizedBox(
                        widthFactor: .76,
                        heightFactor: .3,
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            border: Border.all(color: WarehouseTheme.darkColors.jade, width: 3),
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsetsDirectional.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: 12,
                children: [
                  Text(t.pointCamera, textAlign: TextAlign.center, style: KinanType.of(context).body()),
                  WhButton(
                    key: const Key('scanner.cancel'),
                    label: t.cancel,
                    ghost: true,
                    block: true,
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// A tracking number field with the camera button (`.camin`). Bluetooth and USB scanners type into it.
class TrackingField extends StatelessWidget {
  const TrackingField({
    super.key,
    required this.controller,
    required this.onScan,
    this.focusNode,
    this.large = false,
    this.hint,
    this.onSubmitted,
  });
  final TextEditingController controller;
  final VoidCallback onScan;
  final FocusNode? focusNode;
  final bool large;
  final String? hint;
  final ValueChanged<String>? onSubmitted;

  @override
  Widget build(BuildContext context) => Row(
    spacing: 6,
    children: [
      Expanded(
        child: TextField(
          key: const Key('tracking.input'),
          controller: controller,
          focusNode: focusNode,
          textDirection: TextDirection.ltr,
          autocorrect: false,
          enableSuggestions: false,
          textCapitalization: TextCapitalization.characters,
          style: KinanType.of(context).body(size: large ? 22 : 17, weight: large ? FontWeight.w600 : FontWeight.w400, height: 1.3),
          decoration: InputDecoration(
            hintText: hint,
            hintStyle: KinanType.of(context).body(size: 16, color: Theme.of(context).hintColor),
          ),
          onSubmitted: onSubmitted,
        ),
      ),
      Semantics(
        button: true,
        label: WarehouseLocalizations.of(context).scanCamera,
        child: SizedBox.square(
          dimension: 56,
          child: OutlinedButton(
            key: const Key('tracking.scan'),
            style: OutlinedButton.styleFrom(
              padding: EdgeInsets.zero,
              side: BorderSide(color: Theme.of(context).colorScheme.outline, width: 2),
              shape: const RoundedRectangleBorder(borderRadius: AppRadius.sm),
            ),
            onPressed: onScan,
            child: const Icon(Icons.barcode_reader, size: 26),
          ),
        ),
      ),
    ],
  );
}
