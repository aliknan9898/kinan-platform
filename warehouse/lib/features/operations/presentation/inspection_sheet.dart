// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:typed_data';

import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';
import 'package:kinan_core/core/theme/app_colors.dart';
import 'package:kinan_core/core/theme/app_theme.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/warehouse_errors.dart';
import '../../../core/warehouse_ui.dart';
import '../../../l10n/warehouse_localizations.dart';
import '../domain/photo_source.dart';
import '../domain/warehouse_models.dart';
import '../operations_module.dart';

Future<void> openInspection(BuildContext context, WarehouseOrder order) => _open(
  context,
  InspectionScreen(
    id: order.id,
    lines: [
      for (final i in order.inspectionItems) '${[i.title, i.props].where((s) => s.isNotEmpty).join(' ')} × ${i.qty}',
    ],
    maxPhotos: 8,
    send: (repo, images) => repo.sendPhotos(order.id, images),
  ),
);

/// The same for a paid "Photo inspection" of stored parcels: up to 6 photos.
Future<void> openServiceInspection(BuildContext context, ServiceJob job) => _open(
  context,
  InspectionScreen(
    id: job.id,
    lines: [for (final p in job.parcels) p.tracking],
    maxPhotos: 6,
    send: (repo, images) => repo.sendServicePhotos(job.id, images),
  ),
);

Future<void> _open(BuildContext context, InspectionScreen screen) =>
    Navigator.of(context).push(MaterialPageRoute<void>(fullscreenDialog: true, builder: (_) => screen));

/// Photos of the items the customer asked to see before they ship, from the camera or the gallery.
class InspectionScreen extends ConsumerStatefulWidget {
  const InspectionScreen({super.key, required this.id, required this.lines, required this.maxPhotos, required this.send});

  /// The order or service the photos belong to.
  final String id;
  final List<String> lines;
  final int maxPhotos;
  final Future<void> Function(WarehouseRepository repo, List<String> images) send;

  @override
  ConsumerState<InspectionScreen> createState() => _InspectionScreenState();
}

class _InspectionScreenState extends ConsumerState<InspectionScreen> {
  final _photos = <Uint8List>[];
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    // Android may have closed the app while its camera was open: the photo is handed over now.
    ref.read(photoSourceProvider).recover(widget.id).then(_add, onError: (Object _) {});
  }

  String _limit(WarehouseLocalizations t) => widget.maxPhotos == 8 ? t.maxPhotos : t.maxPhotosSix;

  void _add(List<List<int>> next) {
    if (!mounted || next.isEmpty) return;
    setState(() {
      if (_photos.length + next.length > widget.maxPhotos) {
        _error = _limit(WarehouseLocalizations.of(context));
        return;
      }
      _error = null;
      _photos.addAll(next.map(Uint8List.fromList));
    });
  }

  Future<void> _pick(Future<List<List<int>>> Function(PhotoSource s) pick) async {
    final t = WarehouseLocalizations.of(context);
    try {
      _add(await pick(ref.read(photoSourceProvider)));
    } on PlatformException catch (e) {
      if (mounted) setState(() => _error = e.code.contains('denied') ? t.cameraRefused : t.photoUnreadable);
    }
  }

  Future<void> _send() async {
    if (_busy || _photos.isEmpty) return;
    final t = WarehouseLocalizations.of(context);
    final shared = AppLocalizations.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final encode = ref.read(photoEncoderProvider);
      final images = [for (final p in _photos) await encode(p)];
      await widget.send(ref.read(warehouseRepositoryProvider), images);
      if (!mounted) return;
      showKToast(context, t.photosSent);
      ref.read(overviewProvider.notifier).load().ignore();
      Navigator.of(context).pop();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e is PhotoProblem
            ? (e.tooLarge ? t.photoTooLarge : t.photoUnreadable)
            : warehouseErrorText(shared, ref.read(appLanguageProvider), e);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = WarehouseLocalizations.of(context);
    final type = KinanType.of(context);
    final k = context.k;
    return PopScope(
      canPop: !_busy,
      child: Scaffold(
        appBar: AppBar(title: Text(t.inspectionPhotos)),
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 640),
              child: ListView(
                padding: const EdgeInsetsDirectional.all(AppSpacing.page),
                children: [
                  KPanel(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      spacing: 12,
                      children: [
                        for (final line in widget.lines) Text('• $line', style: type.body()),
                        WhButton(
                          key: const Key('inspection.camera'),
                          label: t.takePhoto,
                          icon: Icons.photo_camera_outlined,
                          block: true,
                          onPressed: _busy
                              ? null
                              : () => _pick((s) async {
                                  final p = await s.takePhoto(widget.id);
                                  return p == null ? const [] : [p];
                                }),
                        ),
                        WhButton(
                          key: const Key('inspection.gallery'),
                          label: t.choosePhotos,
                          icon: Icons.photo_library_outlined,
                          ghost: true,
                          block: true,
                          onPressed: _busy ? null : () => _pick((s) => s.choosePhotos()),
                        ),
                        Text('${_limit(t)} · ${_photos.length}/${widget.maxPhotos}', style: type.body(size: 13, color: k.muted)),
                        if (_photos.isNotEmpty)
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              for (var i = 0; i < _photos.length; i++)
                                Stack(
                                  key: ValueKey('inspection.photo.$i'),
                                  children: [
                                    ClipRRect(
                                      borderRadius: AppRadius.sm,
                                      child: Image.memory(
                                        _photos[i],
                                        width: 104,
                                        height: 104,
                                        cacheWidth: 312,
                                        fit: BoxFit.cover,
                                        errorBuilder: (_, _, _) => ColoredBox(
                                          color: k.chip,
                                          child: const SizedBox.square(dimension: 104, child: Icon(Icons.broken_image_outlined)),
                                        ),
                                      ),
                                    ),
                                    PositionedDirectional(
                                      top: 0,
                                      end: 0,
                                      child: IconButton.filled(
                                        tooltip: t.remove,
                                        icon: const Icon(Icons.close, size: 18),
                                        onPressed: _busy ? null : () => setState(() => _photos.removeAt(i)),
                                      ),
                                    ),
                                  ],
                                ),
                            ],
                          ),
                        if (_error != null) KErrorText(_error!, key: const Key('inspection.error')),
                        WhButton(
                          key: const Key('inspection.send'),
                          label: t.sendPhotos,
                          block: true,
                          busy: _busy,
                          onPressed: _photos.isEmpty ? null : _send,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
