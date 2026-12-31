// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for German (`de`).
class AppLocalizationsDe extends AppLocalizations {
  AppLocalizationsDe([String locale = 'de']) : super(locale);

  @override
  String get errorNetwork =>
      'Keine Verbindung. Prüfen Sie Ihr Internet und versuchen Sie es erneut.';

  @override
  String get errorGeneric =>
      'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.';

  @override
  String get retry => 'Erneut versuchen';

  @override
  String get ddpIncluded => 'Zoll und Steuern inklusive';

  @override
  String get qtyLess => 'Weniger';

  @override
  String get qtyMore => 'Mehr';

  @override
  String get noAccessTitle => 'Sie haben keinen Zugriff auf diesen Bereich';

  @override
  String get noAccessBody =>
      'Bitten Sie den Inhaber um Zugriff, wenn Sie ihn für Ihre Arbeit brauchen.';

  @override
  String get noAccessBack => 'Zurück zu meinen Bereichen';

  @override
  String get launchGoodMorning => 'Guten Morgen';

  @override
  String get launchGoodAfternoon => 'Guten Tag';

  @override
  String get launchGoodEvening => 'Guten Abend';

  @override
  String get launchWait => 'Einen Moment, wird vorbereitet';

  @override
  String get showPassword => 'Passwort anzeigen';

  @override
  String get hidePassword => 'Passwort verbergen';
}
