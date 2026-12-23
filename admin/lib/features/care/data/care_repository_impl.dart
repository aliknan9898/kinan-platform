// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/network/api_client.dart';

import '../../../core/admin_paths.dart';
import '../../../core/json_read.dart';
import '../domain/care.dart';

class CareRepositoryImpl implements CareRepository {
  CareRepositoryImpl(this.api);
  final ApiClient api;

  static ItemRequest request(Map<String, dynamic> j) => ItemRequest(
    id: J.s(j['id']),
    title: J.s(j['title']),
    link: J.s(j['link']),
    note: J.s(j['note']),
    qty: J.i(j['qty']) < 1 ? 1 : J.i(j['qty']),
    status: J.s(j['status']),
    reply: J.s(j['reply']),
    buyer: J.s(j['buyer']) == '—' ? '' : J.s(j['buyer']),
    platform: J.s(j['platform_name']),
    createdAt: J.time(j['created_at']),
  );

  @override
  Future<List<ReturnCase>> returns() async {
    final r = await api.get<List<dynamic>>(AdminPaths.returns);
    return [
      for (final j in r)
        if (j is Map<String, dynamic>)
          ReturnCase(
            id: J.s(j['id']),
            status: J.s(j['status']),
            reason: J.s(j['reason_label']).isNotEmpty ? J.s(j['reason_label']) : J.s(j['reason']),
            note: J.s(j['note']),
            buyer: J.s(j['buyer']),
            currency: J.currency(j['currency']),
            valueMinor: J.minor(j['value']),
            items: [for (final i in J.list(j['items'])) (title: J.s(i['title']), qty: J.i(i['qty']), shop: J.s(i['shop']))],
            createdAt: J.time(j['created_at']),
          ),
    ];
  }

  @override
  Future<List<ItemRequest>> requests() async {
    final r = await api.get<List<dynamic>>(AdminPaths.requests);
    return [
      for (final j in r)
        if (j is Map<String, dynamic>) request(j),
    ];
  }

  @override
  Future<ItemRequest> answer(String id, {required String reply, bool decline = false}) async =>
      request(await api.patch<Map<String, dynamic>>(AdminPaths.request(id), data: {'reply': reply, if (decline) 'status': 'declined'}));
}
