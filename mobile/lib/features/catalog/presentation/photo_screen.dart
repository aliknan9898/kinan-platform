// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/foundation.dart' show compute;
import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:image/image.dart' as img;
import 'package:image_picker/image_picker.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/ui/widgets.dart';
import '../../../core/ui/kinan_ui.dart';
import '../../../l10n/app_localizations.dart';
import '../catalog_module.dart';
import '../domain/photo_search.dart';
import 'ai_consent.dart';

(String, String?) _encode(Uint8List bytes) {
  final image = img.decodeImage(bytes);
  if (image == null) throw const FormatException();
  String jpeg(List<int> b) => 'data:image/jpeg;base64,${base64Encode(b)}';
  final original = jpeg(img.encodeJpg(image, quality: 78));
  for (final (size, quality) in [(640, 80), (520, 72), (420, 66), (340, 60)]) {
    final scaled = img.copyResize(
      image,
      width: image.width >= image.height ? size : null,
      height: image.height > image.width ? size : null,
    );
    final data = img.encodeJpg(scaled, quality: quality);
    if (data.length <= 95 * 1024) return (original, jpeg(data));
  }
  return (original, null);
}

/// Search by photo: asks whether to take a new photo or choose one from the gallery, then runs the KINAN camera
/// search (`POST /api/search/image` → AliExpress / CJ / KINAN catalogue matches, see `src/services/catalog/visualCatalog.js`).
Future<void> pickSearchImage(BuildContext context, WidgetRef ref) async {
  if (!await ensureAiConsent(context, ref) || !context.mounted) return;
  final t = AppLocalizations.of(context);
  final source = await showModalBottomSheet<ImageSource>(
    context: context,
    showDragHandle: true,
    builder: (sheet) => SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ListTile(
            key: const Key('photo.camera'),
            leading: const Icon(Icons.photo_camera_outlined),
            title: Text(t.photoCamera),
            onTap: () => Navigator.pop(sheet, ImageSource.camera),
          ),
          ListTile(
            key: const Key('photo.gallery'),
            leading: const Icon(Icons.photo_library_outlined),
            title: Text(t.photoGallery),
            onTap: () => Navigator.pop(sheet, ImageSource.gallery),
          ),
        ],
      ),
    ),
  );
  if (source == null || !context.mounted) return;
  await searchByPhoto(context, source);
}

/// Takes (system camera app: no CAMERA permission on Android, `NSCameraUsageDescription` on iOS) or picks one photo
/// and opens the results. Cancelling does nothing; a device without a usable camera gets a short message.
Future<void> searchByPhoto(BuildContext context, ImageSource source) async {
  final t = AppLocalizations.of(context);
  try {
    final file = await ImagePicker().pickImage(
      source: source,
      preferredCameraDevice: CameraDevice.rear,
      maxWidth: 1024,
      maxHeight: 1024,
      requestFullMetadata: false,
    );
    if (file == null) return;
    final pair = await compute(_encode, await file.readAsBytes());
    if (context.mounted) {
      await Navigator.push<void>(
        context,
        MaterialPageRoute(
          settings: const RouteSettings(name: '/photo'),
          builder: (_) => PhotoScreen(image: pair.$1, small: pair.$2),
        ),
      );
    }
  } on PlatformException catch (e) {
    if (context.mounted) showKToast(context, e.code.contains('camera') ? t.photoCameraUnavailable : t.errorGeneric);
  } catch (_) {
    if (context.mounted) showKToast(context, t.errorGeneric);
  }
}

class PhotoScreen extends ConsumerStatefulWidget {
  const PhotoScreen({super.key, required this.image, this.small, this.reference});
  final String image;
  final String? small, reference;
  @override
  ConsumerState<PhotoScreen> createState() => _PhotoState();
}

class _PhotoState extends ConsumerState<PhotoScreen> {
  late Future<List<PhotoResult>> results = load();
  Future<List<PhotoResult>> load() async {
    final repo = ref.read(photoSearchProvider);
    if (widget.reference != null) return [await repo.preview(widget.reference!)];
    return repo.search(widget.image, widget.small);
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return StorePage(
      child: FutureBuilder<List<PhotoResult>>(
        future: results,
        builder: (context, s) {
          if (s.hasError) return ErrorView(error: s.error!, onRetry: () => setState(() => results = load()));
          if (!s.hasData) return const LoadingView();
          return ListView(
            padding: const EdgeInsetsDirectional.all(AppSpacing.page),
            children: [
              Text(t.photoSearch, style: KinanType.of(context).h1),
              if (s.data!.isEmpty) Text(t.photoEmpty),
              for (final item in s.data!)
                KPanel(
                  child: Column(
                    children: [
                      if (item.image != null)
                        SizedBox(height: 180, child: NetImage(ref.read(catalogOriginProvider).resolve(item.image!).toString())),
                      Text(item.title),
                      if (item.description != null) Text(item.description!),
                      if (item.price != null) PriceText(item.price!) else Text(t.photoUnavailable),
                      if (item.id != null || widget.reference == null && item.ref != null)
                        KButton(
                          label: t.photoDetails,
                          onPressed: () => Navigator.push(
                            context,
                            item.id != null
                                ? CatalogRoutes.product(item.id!)
                                : MaterialPageRoute<void>(
                                    settings: const RouteSettings(name: '/photo/item'),
                                    builder: (_) => PhotoScreen(image: '', reference: item.ref),
                                  ),
                          ),
                        ),
                    ],
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}
