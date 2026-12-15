import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:kinan_shop/core/config/app_config.dart';
import 'package:kinan_shop/core/network/api_client.dart';
import 'package:kinan_shop/core/network/kinan_api_client.dart';
import 'package:kinan_shop/core/storage/token_store.dart';

import '../test/support/shopping_flow.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('dev emulator reaches the isolated catalogue', (tester) async {
    final config = AppConfig.fromEnvironment();
    expect(config.flavor, Flavor.dev);
    expect(config.apiBaseUri, Uri.parse('http://10.0.2.2:3000/api/'));
    final dio = createDio(config: config, tokens: InMemoryTokenStore());
    addTearDown(dio.close);
    final client = KinanApiClient(ApiClient(dio));
    final total = await tester.runAsync(() => client.getObject(KinanPaths.catalog, (r) => r.intOrNull('total')));
    expect(total, isNotNull);
  });

  // Exercise the UI with repeatable fixtures. Never submit the order.
  shoppingFlow();
}
