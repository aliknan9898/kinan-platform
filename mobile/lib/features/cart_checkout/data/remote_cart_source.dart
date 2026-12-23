// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import '../../../core/network/api_client.dart';
import '../domain/cart_line.dart';
import '../domain/cart_repository.dart';
import 'cart_json.dart';

/// `GET / PUT buyer/cart` (signed-in customers only).
class ApiRemoteCartSource implements RemoteCartSource {
  ApiRemoteCartSource(this._api);
  final ApiClient _api;

  @override
  Future<List<CartLine>> fetch() async => cartLinesFromJson((await _api.get<Map<String, dynamic>>('buyer/cart'))['items']);

  @override
  Future<void> replace(List<CartLine> lines) =>
      _api.put<dynamic>('buyer/cart', data: {'items': lines.take(CartLine.maxLines).map(cartLineToJson).toList()});
}
