// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

/// Counts under the side icons: 999, 1.2K, 14.9K, 1.2M (Western digits), as on the website.
String countText(int n) {
  if (n < 1000) return '${n < 0 ? 0 : n}';
  final (unit, suffix) = n < 1000000 ? (1000, 'K') : (1000000, 'M');
  if (n >= unit * 100) return '${n ~/ unit}$suffix';
  final tenths = n * 10 ~/ unit;
  return tenths % 10 == 0 ? '${tenths ~/ 10}$suffix' : '${tenths ~/ 10}.${tenths % 10}$suffix';
}

/// `#Home_&_garden` under a reel's title.
String hashTag(String name) => '#${name.trim().replaceAll(RegExp(r'\s+'), '_')}';
