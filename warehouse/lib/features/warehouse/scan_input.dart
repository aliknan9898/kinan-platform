// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../core/warehouse_errors.dart';
import '../../l10n/wh_localizations.dart';

/// Sound and vibration after a scan: a click and a light tap when it worked, the alert sound and a heavy tap when not.
/// Fire and forget: the next scan never waits for the phone's sound or vibration.
void scanFeedback({required bool ok}) {
  void quiet(Future<void> f) => unawaited(f.catchError((Object _) {}));
  quiet(SystemSound.play(ok ? SystemSoundType.click : SystemSoundType.alert));
  quiet(ok ? HapticFeedback.lightImpact() : HapticFeedback.heavyImpact());
}

/// Shows a server or network error in the app's language.
void showWhError(BuildContext context, WidgetRef ref, Object error) {
  final text = whErrorText(AppLocalizations.of(context), WhLocalizations.of(context), ref.read(appLanguageProvider), error);
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));
}

void showWhNote(BuildContext context, String text) => ScaffoldMessenger.of(context)
  ..hideCurrentSnackBar()
  ..showSnackBar(SnackBar(content: Text(text)));

/// A tracking or order code field. Bluetooth and USB scanners type the code and press Enter, so a scan arrives through
/// [onSubmitted] like a typed code; the camera button opens [CameraScanPage].
class ScanField extends StatelessWidget {
  const ScanField({super.key, required this.controller, required this.onSubmitted, this.focusNode, this.autofocus = false, this.label});

  final TextEditingController controller;
  final ValueChanged<String> onSubmitted;
  final FocusNode? focusNode;
  final bool autofocus;
  final String? label;

  @override
  Widget build(BuildContext context) {
    final t = WhLocalizations.of(context);
    return TextField(
      key: const Key('scan.field'),
      controller: controller,
      focusNode: focusNode,
      autofocus: autofocus,
      autocorrect: false,
      enableSuggestions: false,
      textCapitalization: TextCapitalization.characters,
      textInputAction: TextInputAction.done,
      onSubmitted: onSubmitted,
      style: const TextStyle(fontSize: 18, fontFeatures: [FontFeature.tabularFigures()]),
      decoration: InputDecoration(
        labelText: label ?? t.trackingNumber,
        hintText: t.scanOrType,
        suffixIcon: IconButton(
          key: const Key('scan.camera'),
          tooltip: t.scanWithCamera,
          icon: const Icon(Icons.qr_code_scanner),
          iconSize: 28,
          constraints: const BoxConstraints(minWidth: AppSpacing.tapTarget, minHeight: AppSpacing.tapTarget),
          onPressed: () async {
            final code = await Navigator.of(context).push<String>(MaterialPageRoute(builder: (_) => const CameraScanPage()));
            if (code == null || code.isEmpty) return;
            controller.text = code;
            onSubmitted(code);
          },
        ),
      ),
    );
  }
}

/// Full-screen camera scanner for barcodes and QR codes. Returns the first code read; a denied camera shows how to
/// allow it and leaves typing or a hardware scanner available.
class CameraScanPage extends StatefulWidget {
  const CameraScanPage({super.key});

  @override
  State<CameraScanPage> createState() => _CameraScanPageState();
}

class _CameraScanPageState extends State<CameraScanPage> {
  final _controller = MobileScannerController(detectionSpeed: DetectionSpeed.noDuplicates);
  bool _done = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = WhLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(t.scanWithCamera)),
      body: MobileScanner(
        controller: _controller,
        onDetect: (capture) {
          if (_done) return;
          final code = capture.barcodes.map((b) => b.rawValue ?? '').firstWhere((v) => v.trim().isNotEmpty, orElse: () => '');
          if (code.isEmpty) return;
          _done = true;
          scanFeedback(ok: true);
          Navigator.of(context).pop(code.trim());
        },
        errorBuilder: (context, error) => Center(
          child: Padding(
            padding: const EdgeInsetsDirectional.all(AppSpacing.xl),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.no_photography_outlined, size: 48),
                const SizedBox(height: AppSpacing.md),
                Text(
                  error.errorCode == MobileScannerErrorCode.permissionDenied ? t.cameraDenied : t.cameraUnavailable,
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
