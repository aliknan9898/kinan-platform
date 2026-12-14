// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/foundation.dart' show compute;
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

Future<void> pickSearchImage(BuildContext context) async {
  try {
    final file = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 1024, maxHeight: 1024, requestFullMetadata: false);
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
  } catch (e) {
    if (context.mounted) showKToast(context, AppLocalizations.of(context).errorGeneric);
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
