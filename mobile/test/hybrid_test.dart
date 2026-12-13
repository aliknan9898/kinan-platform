import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_shop/shell/policy.dart';
import 'package:kinan_shop/shell/shop.dart';

void main() {
  final base = Uri.parse('https://kinan.shop');
  test('store origin and external navigation', () {
    expect(trusted(base.resolve('/shop'), base), isTrue);
    for (final raw in ['https://kinan.shop.attacker.test', 'https://kinan.shop:123', 'http://kinan.shop', 'https://buyer@kinan.shop']) {
      expect(trusted(Uri.parse(raw), base), isFalse);
    }
    for (final scheme in ['mailto', 'sms', 'tel', 'whatsapp']) {
      expect(external(Uri.parse('$scheme:123')), isTrue);
    }
    expect(external(Uri.parse('javascript:alert(1)')), isFalse);
    expect(stripeFrame(Uri.parse('https://hooks.stripe.com')), isTrue);
    expect(stripeFrame(Uri.parse('https://fakestripe.com')), isFalse);
  });
  test('links use the store and validate the path', () {
    expect(destination(Uri.parse('/orders/abc'), base).toString(), 'https://kinan.shop/shop#/orders/abc');
    expect(destination(Uri.parse('//evil.test/orders/abc'), base), isNull);
    expect(destination(Uri.parse('/admin'), base), isNull);
    expect(destination(Uri.parse('/p/abc'), base), base.resolve('/p/abc'));
  });
  test('bridge rejects unsupported or malformed arguments', () {
    expect(validCall('eval', {}), isFalse);
    expect(validCall('modal', {'open': 'yes'}), isFalse);
    expect(validCall('modal', {'open': true}), isTrue);
    expect(validCall('pay', {'client_secret': 42}), isFalse);
    expect(validCall('openExternal', {'url': 'file:///abc'}), isFalse);
  });
  test('contrast and review limits', () {
    expect(bars(true).statusBarIconBrightness, Brightness.light);
    expect(bars(false).systemNavigationBarIconBrightness, Brightness.dark);
    final now = DateTime.utc(2026, 12, 1);
    expect(shouldReview(1, now, null), isFalse);
    expect(shouldReview(2, now, null), isTrue);
    expect(shouldReview(3, now, now.subtract(const Duration(days: 89))), isFalse);
    expect(shouldReview(4, now, now.subtract(const Duration(days: 90))), isTrue);
  });
  testWidgets('splash timeout is six seconds', (tester) async {
    var done = false;
    splashTimeout(() => done = true);
    await tester.pump(const Duration(seconds: 5));
    expect(done, isFalse);
    await tester.pump(const Duration(seconds: 1));
    expect(done, isTrue);
  });
  for (final ar in [false, true]) {
    testWidgets('offline retry arabic=$ar', (tester) async {
      var retried = false;
      await tester.pumpWidget(
        MaterialApp(
          home: OfflineScreen(arabic: ar, retry: () => retried = true),
        ),
      );
      expect(find.text(ar ? 'أنت غير متصل بالإنترنت' : "You're offline"), findsOneWidget);
      await tester.tap(find.text(ar ? 'إعادة المحاولة' : 'Retry'));
      expect(retried, isTrue);
    });
  }
}
