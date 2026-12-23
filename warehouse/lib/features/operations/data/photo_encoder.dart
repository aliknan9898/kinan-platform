// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:image/image.dart' as img;

import '../domain/photo_source.dart';

const maxDataUrlLength = 500 * 1024;
const _maxSide = 1280;

/// `shrink()` on the website: JPEG up to 1280 px at quality 72, smaller again (×0.7, up to 4 tries) until the data URL
/// fits the server's 500 KB. Runs off the UI thread.
Future<String> encodePhoto(List<int> bytes) => compute(encodePhotoSync, Uint8List.fromList(bytes));

@visibleForTesting
String encodePhotoSync(Uint8List bytes) {
  img.Image? photo;
  try {
    photo = img.decodeImage(bytes);
  } catch (_) {
    photo = null;
  }
  if (photo == null) throw const PhotoProblem(tooLarge: false);
  photo = img.bakeOrientation(photo);
  var scale = min(1.0, _maxSide / max(photo.width, photo.height));
  for (var attempt = 0; attempt < 4; attempt++, scale *= .7) {
    final sized = scale == 1
        ? photo
        : img.copyResize(
            photo,
            width: max(1, (photo.width * scale).round()),
            height: max(1, (photo.height * scale).round()),
            interpolation: img.Interpolation.average,
          );
    // A new image without EXIF: the place the photo was taken never leaves the phone.
    final clean = img.Image.from(sized)..exif = img.ExifData();
    final url = 'data:image/jpeg;base64,${base64Encode(img.encodeJpg(clean, quality: 72))}';
    if (url.length <= maxDataUrlLength) return url;
  }
  throw const PhotoProblem(tooLarge: true);
}
