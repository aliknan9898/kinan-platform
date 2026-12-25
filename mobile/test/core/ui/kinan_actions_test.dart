// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_core/core/ui/kinan_actions.dart';
import 'package:kinan_core/core/ui/kinan_ui.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  test('an action has the same icon and colour in English and Arabic; unknown words still get one', () {
    for (final (en, ar, look) in const [
      ('Delete', 'حذف', KActionLook('trash', KActionTone.red)),
      ('Save', 'حفظ', KActionLook('save', KActionTone.green)),
      ('Edit', 'تعديل', KActionLook('edit', KActionTone.yellow)),
      ('Search', 'بحث', KActionLook('search', KActionTone.blue)),
    ]) {
      expect(KActionLook.of(en), look);
      expect(KActionLook.of(ar), look);
    }
    expect(KActionLook.of('Zzz'), KActionLook.open);
  });

  testWidgets('every kind of button shows one icon that screen readers skip', (tester) async {
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Column(
            children: [
              for (final v in KButtonVariant.values)
                if (v != KButtonVariant.google) KButton(label: 'Save ${v.name}', variant: v, onPressed: () {}),
              TextButton(onPressed: () {}, child: const KActionLabel('Cancel')),
              FilledButton(onPressed: () {}, child: const KActionLabel('Send', filled: true)),
            ],
          ),
        ),
      ),
    );
    expect(find.byType(KActionIcon), findsNWidgets(KButtonVariant.values.length + 1));
    expect(tester.getSemantics(find.widgetWithText(TextButton, 'Cancel')), isSemantics(label: 'Cancel', isButton: true));
    expect(tester.takeException(), isNull);
    semantics.dispose();
  });
}
