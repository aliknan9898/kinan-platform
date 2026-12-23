// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/foundation.dart';
import 'package:image_picker/image_picker.dart';
import 'package:image_picker_android/image_picker_android.dart';
import 'package:image_picker_platform_interface/image_picker_platform_interface.dart';

import '../domain/rma_media.dart';

/// image_picker on Android uses the legacy file chooser unless told otherwise: switch on the system Photo Picker
/// (no READ_MEDIA_* / storage permission; Google Play photo & video permissions policy). Call once in main().
void enableAndroidPhotoPicker() {
  if (defaultTargetPlatform != TargetPlatform.android) return;
  final p = ImagePickerPlatform.instance;
  if (p is ImagePickerAndroid) p.useAndroidPhotoPicker = true;
}

class SystemRmaMediaPicker implements RmaMediaPicker {
  SystemRmaMediaPicker([ImagePicker? picker]) : _picker = picker ?? ImagePicker();
  final ImagePicker _picker;

  @override
  Future<List<RmaMedia>> pickFromLibrary({int limit = RmaMediaLimits.maxItems}) async {
    // requestFullMetadata: false → iOS needs no photo-library permission (PHPicker returns copies).
    final files = await _picker.pickMultipleMedia(
      limit: limit.clamp(2, RmaMediaLimits.maxItems),
      imageQuality: 85,
      maxWidth: 2560,
      requestFullMetadata: false,
    );
    final out = <RmaMedia>[];
    for (final f in files.take(limit)) {
      final m = await toRmaMedia(f);
      if (m != null) out.add(m);
    }
    return out;
  }

  @override
  Future<RmaMedia?> takePhoto() async {
    final f = await _picker.pickImage(source: ImageSource.camera, imageQuality: 85, maxWidth: 2560, requestFullMetadata: false);
    return f == null ? null : toRmaMedia(f);
  }

  @override
  Future<RmaMedia?> recordVideo() async {
    final f = await _picker.pickVideo(
      source: ImageSource.camera,
      maxDuration: const Duration(seconds: RmaMediaLimits.maxVideoSeconds),
    );
    return f == null ? null : toRmaMedia(f, video: true);
  }
}

/// Size / type check; null when the file is too large or not an image / video.
Future<RmaMedia?> toRmaMedia(XFile f, {bool? video}) async {
  final mime = f.mimeType ?? _mimeFromName(f.name);
  final isVideo = video ?? (mime?.startsWith('video/') ?? false);
  if (!isVideo && mime != null && !mime.startsWith('image/')) return null;
  final bytes = await f.length();
  if (bytes <= 0 || bytes > (isVideo ? RmaMediaLimits.maxVideoBytes : RmaMediaLimits.maxImageBytes)) return null;
  return RmaMedia(path: f.path, isVideo: isVideo, bytes: bytes, mimeType: mime);
}

String? _mimeFromName(String name) {
  final ext = name.split('.').last.toLowerCase();
  return switch (ext) {
    'jpg' || 'jpeg' => 'image/jpeg',
    'png' => 'image/png',
    'heic' || 'heif' => 'image/heic',
    'webp' => 'image/webp',
    'mp4' => 'video/mp4',
    'mov' => 'video/quicktime',
    _ => null,
  };
}
