// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter/services.dart' show appFlavor;

/// The three build environments. Each has its own bundle / application id, so all three install side by side.
enum Flavor {
  dev('shop.kinan.app.dev'),
  staging('shop.kinan.app.staging'),
  prod('shop.kinan.app');

  const Flavor(this.applicationId);

  /// iOS bundle id and Android application id of this flavor.
  final String applicationId;

  static Flavor? tryParse(String value) {
    for (final f in Flavor.values) {
      if (f.name == value) return f;
    }
    return null;
  }
}

/// Thrown at start-up when the build was made with a missing or inconsistent environment.
class AppConfigException implements Exception {
  AppConfigException(this.message);
  final String message;
  @override
  String toString() => 'AppConfigException: $message';
}

/// Immutable runtime configuration, read once at start-up from `--dart-define-from-file=config/<flavor>.json`.
///
/// The app holds NO secrets: only public URLs and switches. Server keys (Stripe secret, SFC, WorldFirst, database)
/// never enter this file, the define files or the binary (see mobile/CLAUDE.md, "Security").
class AppConfig {
  AppConfig._({required this.flavor, required this.apiBaseUri, required this.enableHttpLogs});

  final Flavor flavor;

  /// Absolute API root, e.g. `https://kinan.shop/api`. Endpoint paths are relative to it (`auth/login`).
  final Uri apiBaseUri;

  /// Request / response logging (headers redacted). Always off in prod.
  final bool enableHttpLogs;

  bool get isProd => flavor == Flavor.prod;

  static const Duration connectTimeout = Duration(seconds: 10);
  static const Duration receiveTimeout = Duration(seconds: 25);
  static const Duration sendTimeout = Duration(seconds: 25);

  /// Reads the compile-time defines. [nativeFlavor] is the `--flavor` the native app was built with
  /// (Flutter's `appFlavor`); it must match FLAVOR so a prod binary can never talk to a test backend or vice versa.
  factory AppConfig.fromEnvironment({String? nativeFlavor = appFlavor}) => AppConfig.parse(
    flavor: const String.fromEnvironment('FLAVOR'),
    apiBaseUrl: const String.fromEnvironment('API_BASE_URL'),
    apiPrefix: const String.fromEnvironment('API_PREFIX', defaultValue: '/api'),
    enableHttpLogs: const bool.fromEnvironment('ENABLE_HTTP_LOGS'),
    nativeFlavor: nativeFlavor,
  );

  /// Validates raw values. Exposed for tests.
  factory AppConfig.parse({
    required String flavor,
    required String apiBaseUrl,
    String apiPrefix = '/api',
    bool enableHttpLogs = false,
    String? nativeFlavor,
  }) {
    final f = Flavor.tryParse(flavor);
    if (f == null) {
      throw AppConfigException(
        'FLAVOR must be dev, staging or prod (got "$flavor"). '
        'Build with --flavor <name> --dart-define-from-file=config/<name>.json',
      );
    }
    if (nativeFlavor != null && nativeFlavor.isNotEmpty && nativeFlavor != f.name) {
      throw AppConfigException('native flavor "$nativeFlavor" does not match FLAVOR "${f.name}"');
    }
    if (apiBaseUrl.trim().isEmpty) {
      throw AppConfigException('API_BASE_URL is empty for ${f.name} (config/${f.name}.json)');
    }
    final base = Uri.tryParse(apiBaseUrl.trim());
    if (base == null || !base.hasScheme || base.host.isEmpty || base.hasQuery || base.hasFragment || base.userInfo.isNotEmpty) {
      throw AppConfigException('API_BASE_URL must be an absolute URL without query, fragment or credentials');
    }
    const localHosts = {'localhost', '127.0.0.1', '10.0.2.2'};
    if (base.scheme != 'https') {
      if (!(f == Flavor.dev && base.scheme == 'http' && localHosts.contains(base.host))) {
        throw AppConfigException('${f.name} must use https (plain http is only allowed in dev, to this computer)');
      }
    }
    if (f != Flavor.dev && localHosts.contains(base.host)) {
      throw AppConfigException('${f.name} cannot point at a local backend');
    }
    if (f == Flavor.prod && base.host != 'kinan.shop') {
      throw AppConfigException('prod must use https://kinan.shop (got ${base.host})');
    }
    if (!RegExp(r'^/[A-Za-z0-9/_-]*$').hasMatch(apiPrefix)) {
      throw AppConfigException('API_PREFIX must start with "/" (e.g. /api)');
    }
    final prefix = apiPrefix.endsWith('/') ? apiPrefix : '$apiPrefix/';
    return AppConfig._(
      flavor: f,
      apiBaseUri: base.replace(path: '${base.path.replaceAll(RegExp(r'/+$'), '')}$prefix'),
      enableHttpLogs: enableHttpLogs && f != Flavor.prod,
    );
  }
}
