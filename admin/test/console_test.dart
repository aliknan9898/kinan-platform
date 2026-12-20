import 'package:flutter_test/flutter_test.dart';
import 'package:kinan_admin/main.dart';
import 'package:kinan_admin/google_sign_in_links.dart';

void main() {
  test('Only records from a supported collection are displayed', () {
    expect(
      records({
        'items': [
          {'id': 'one'},
          null,
          2,
        ],
      }).single['id'],
      'one',
    );
    expect(records({'secret': 'redacted'}), isEmpty);
  });
  test('RFC 7636 challenge vector', () {
    expect(PkceStore.challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });
}
