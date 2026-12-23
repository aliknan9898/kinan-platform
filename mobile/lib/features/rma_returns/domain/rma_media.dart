// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// A photo or video the customer attaches to a return (damaged / wrong item).
class RmaMedia {
  const RmaMedia({required this.path, required this.isVideo, required this.bytes, this.mimeType});
  final String path;
  final bool isVideo;
  final int bytes;
  final String? mimeType;
}

/// Limits for one return request (kept in line with the backend's RMA evidence upload).
abstract final class RmaMediaLimits {
  static const maxItems = 6;
  static const maxImageBytes = 10 * 1024 * 1024;
  static const maxVideoBytes = 50 * 1024 * 1024;
  static const maxVideoSeconds = 60;
}

/// Picks return evidence WITHOUT any storage / photo-library permission:
/// Android 13+ system Photo Picker (older Android: the Play-services backport), iOS PHPicker; camera through the
/// system camera app. Oversized files are dropped, not uploaded.
abstract interface class RmaMediaPicker {
  /// Photos and videos from the library; at most [RmaMediaLimits.maxItems].
  Future<List<RmaMedia>> pickFromLibrary({int limit = RmaMediaLimits.maxItems});

  /// One photo from the camera (`NSCameraUsageDescription` on iOS; no CAMERA permission on Android).
  Future<RmaMedia?> takePhoto();

  /// One video from the camera (also needs the microphone on iOS).
  Future<RmaMedia?> recordVideo();
}
