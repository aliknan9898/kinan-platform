// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_shop/core/config/app_config.dart';
import 'package:kinan_shop/core/network/api_client.dart';
import 'package:kinan_shop/core/network/kinan_api_client.dart';
import 'package:kinan_shop/core/storage/token_store.dart';

import 'fake_http.dart';

/// The real Dio stack (interceptors included) over a [FakeAdapter]; optionally signed in with [token].
KinanApiClient kinanClient(FakeAdapter adapter, {String? token}) => KinanApiClient(
  ApiClient(
    createDio(
      config: AppConfig.parse(flavor: 'prod', apiBaseUrl: 'https://kinan.shop'),
      tokens: InMemoryTokenStore(token == null ? null : AuthTokens(accessToken: token)),
      adapter: adapter,
      sleep: (_) async {},
    ),
  ),
);
