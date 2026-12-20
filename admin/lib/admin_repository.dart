import 'package:kinan_core/core/config/app_config.dart';
import 'package:kinan_core/core/network/api_client.dart';
import 'package:kinan_core/core/storage/token_store.dart';
import 'package:kinan_device/token_store.dart';

typedef RecordData = Map<String, dynamic>;

class AdminRepository {
  AdminRepository(this.api, this.tokens, this.origin);
  factory AdminRepository.live(AppConfig config) {
    final store = SecureTokenStore();
    return AdminRepository(ApiClient(createDio(config: config, tokens: store)), store, config.apiBaseUri);
  }
  final ApiClient api;
  final TokenStore tokens;
  final Uri origin;
  Uri authorize(String challenge) => origin.resolve('/auth/google').replace(queryParameters: {'app': 'admin_app', 'challenge': challenge});
  Future<void> login(String path, RecordData credentials) async {
    final response = await api.post<RecordData>(path, data: credentials);
    final token = response['token'];
    if (token is! String || token.isEmpty) throw const FormatException();
    await tokens.write(AuthTokens(accessToken: token));
  }

  Future<void> logout() async {
    try {
      await api.post<dynamic>('auth/logout');
    } finally {
      await tokens.clear();
    }
  }

  Future<RecordData?> restore() async {
    if (await tokens.read() == null) return null;
    final user = await api.get<RecordData>('me');
    if (user['owner'] != true && !['operator', 'admin', 'support', 'finance', 'procurement'].contains(user['role'])) {
      await logout();
      throw const FormatException('Access denied');
    }
    final sections = await api.get<List<dynamic>>('admin/access');
    return {...user, 'sections': sections.cast<RecordData>()};
  }

  Future<dynamic> load(String section) async {
    final response = await api.get<dynamic>('admin/$section');
    if (response is! RecordData || !['overview', 'reports'].contains(section)) return response;
    final code = response['currency'].toString().toUpperCase();
    if (['GBP', 'EUR', 'LYD'].contains(code)) return {...response, 'displayCode': code, 'rate': 1};
    // Keep source ledger amounts intact. Suppress values when no conversion is available.
    final config = await api.get<RecordData>('config/public');
    final fx = config['fx'];
    if (fx is RecordData && fx['base'] == code && fx['rates'] is RecordData) {
      final rate = (fx['rates'] as RecordData)['GBP'];
      if (rate is num && rate > 0) return {...response, 'displayCode': 'GBP', 'rate': rate};
    }
    return response;
  }

  Future<void> decide(String section, String id, String action, String text) async {
    final path = 'admin/$section/${Uri.encodeComponent(id)}';
    switch (section) {
      case 'orders':
        await api.post<dynamic>('$path/$action', data: action == 'messages' ? {'text': text} : <String, dynamic>{});
      case 'requests':
        await api.patch<dynamic>(path, data: {'reply': text});
      case 'returns':
        await api.post<dynamic>(path, data: {'action': action, 'note': text});
      case 'listings':
        await api.post<dynamic>('$path/$action', data: {'reason': text});
      default:
        throw ArgumentError.value(section);
    }
  }

  Future<void> advance(RecordData item) async {
    await api.patch<dynamic>(
      'admin/tasks/${Uri.encodeComponent(item['id'] as String)}',
      data: {'status': item['status'] == 'in_progress' ? 'completed' : 'in_progress'},
    );
  }

  Future<void> readAlert(String id) async {
    await api.post<dynamic>('admin/notifications/${Uri.encodeComponent(id)}/read');
  }

  Future<void> save(RecordData employee, RecordData levels) async {
    await api.patch<dynamic>(
      'admin/team/${Uri.encodeComponent(employee['id'] as String)}',
      data: {'status': employee['status'], 'access': levels},
    );
  }
}
