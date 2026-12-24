// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// Photos from the camera or the gallery, as JPEG bytes.
abstract interface class PhotoSource {
  /// Null when the person closed the camera. [orderId] is remembered while the camera is open: Android may close the
  /// app meanwhile, and the photo must only come back to the same order.
  Future<List<int>?> takePhoto(String orderId);
  Future<List<List<int>>> choosePhotos();

  /// A photo taken for [orderId] just before Android closed the app, if there is one.
  Future<List<List<int>>> recover(String orderId);
  Future<void> forget();
}

/// A photo cannot be sent: too large after shrinking, or not an image.
class PhotoProblem implements Exception {
  const PhotoProblem({required this.tooLarge});
  final bool tooLarge;
}
