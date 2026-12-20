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
  Future<dynamic> load(String section) async => {
    'items': [
      {'title': 'Inspect', 'status': 'pending'},
    ],
  };
}

void main() {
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
