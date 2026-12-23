// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/foundation.dart' show TargetPlatform, defaultTargetPlatform;
import 'package:image_picker/image_picker.dart';
import 'package:kinan_core/core/preferences/app_preferences.dart';

import '../domain/photo_source.dart';

class DevicePhotoSource implements PhotoSource {
  DevicePhotoSource(this._prefs, [ImagePicker? picker]) : _picker = picker ?? ImagePicker();
  final PreferencesStore _prefs;
  final ImagePicker _picker;

  static const orderKey = 'kinan_wh_photo_order';

  // Asking for a size also makes iOS hand over a JPEG instead of HEIC.
  static const _side = 1280.0;

  @override
  Future<List<int>?> takePhoto(String orderId) async {
    await _prefs.write(orderKey, orderId);
    final f = await _picker.pickImage(
      source: ImageSource.camera,
      maxWidth: _side,
      maxHeight: _side,
      imageQuality: 85,
      requestFullMetadata: false,
    );
    await forget();
    return f?.readAsBytes();
  }

  @override
  Future<List<List<int>>> choosePhotos() async {
    final files = await _picker.pickMultiImage(maxWidth: _side, maxHeight: _side, imageQuality: 85, requestFullMetadata: false);
    return [for (final f in files) await f.readAsBytes()];
  }

  @override
  Future<List<List<int>>> recover(String orderId) async {
    if (defaultTargetPlatform != TargetPlatform.android) return const [];
    final waiting = (await _prefs.readAll({orderKey}))[orderKey];
    if (waiting != orderId) return const [];
    await forget();
    final lost = await _picker.retrieveLostData();
    return [for (final f in lost.files ?? const <XFile>[]) await f.readAsBytes()];
  }

  @override
  Future<void> forget() => _prefs.write(orderKey, null);
}
