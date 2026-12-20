import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_admin/admin_repository.dart';
import 'package:kinan_admin/main.dart';
import 'package:material_ui/material_ui.dart';

class FakeRepository extends Fake implements AdminRepository {
  FakeRepository(this.owner);
  final bool owner;
  @override
  Future<RecordData> restore() async => {
    'owner': owner,
    'name': 'Test',
    'sections': <RecordData>[
      {'index': 3, 'level': 'view', 'en': 'Tasks', 'ar': 'المهام'},
      {'index': 5, 'level': 'none', 'en': 'Orders', 'ar': 'الطلبات'},
    ],
  };
  @override
  Future<dynamic> load(String section, {int offset = 0}) async => {
    'items': [
      {'title': 'Inspect', 'status': 'pending'},
    ],
  };
}

class ReviewRepository extends FakeRepository {
  ReviewRepository() : super(false);
  @override
  Future<dynamic> load(String section, {int offset = 0}) async => <String, dynamic>{
    'shop_name': 'Store',
    'state': 'submitted',
    'submitted_at': 123,
    'details': <String, dynamic>{'full_name': 'Name Example'},
  };
}

void main() {
  test('Amount validation rejects overdrafts, precision loss and zero', () {
    for (final value in ['-11', '0.001', '0', 'NaN', '1e3', '1,00', 'Infinity', '100001']) {
      expect(validAdjustment(value, 10), isNull);
    }
    expect(validAdjustment('-10', 10), -10);
    expect(validAdjustment('+0.25', 10), 0.25);
  });
  test('Status and text filters work together in both languages', () {
    final rows = <RecordData>[
      {'shop_name': 'متجر', 'status': 'active'},
      {'shop_name': 'Shop', 'status': 'pending'},
    ];
    expect(filterRows(rows, 'متجر', 'active'), hasLength(1));
    expect(filterRows(rows, 'SHOP', 'active'), isEmpty);
    expect(filterRows(rows, 'shop', 'pending'), hasLength(1));
  });
  for (final manage in [true, false]) {
    testWidgets('Identity decision controls require manage = $manage', (tester) async {
      await tester.pumpWidget(MaterialApp(home: Workspace(ReviewRepository(), 'sellers/one/verification', 'Review', manage, const [])));
      await tester.pumpAndSettle();
      expect(find.text('Name Example'), findsOneWidget);
      expect(find.text('Approve seller'), manage ? findsOneWidget : findsNothing);
      expect(find.text('Request corrections'), manage ? findsOneWidget : findsNothing);
    });
  }
  for (final owner in [true, false]) {
    testWidgets('Only owner can open staff editor — $owner', (tester) async {
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(const MethodChannel("shop.kinan.admin/signin"), (call) async => null);
      await tester.pumpWidget(Console(FakeRepository(owner)));
      await tester.pumpAndSettle();
      expect(find.text('Staff & access'), owner ? findsOneWidget : findsNothing);
      expect(find.text('Orders'), findsNothing);
      await tester.tap(find.text('Tasks'));
      await tester.pumpAndSettle();
      expect(find.text('Inspect'), findsOneWidget);
      expect(find.text('Start'), findsNothing);
      await tester.pumpWidget(const SizedBox());
    });
  }
}
