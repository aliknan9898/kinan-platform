// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Italian (`it`).
class AppLocalizationsIt extends AppLocalizations {
  AppLocalizationsIt([String locale = 'it']) : super(locale);

  @override
  String get errorNetwork =>
      'Nessuna connessione. Controlla Internet e riprova.';

  @override
  String get errorGeneric => 'Qualcosa è andato storto. Riprova.';

  @override
  String get retry => 'Riprova';

  @override
  String get ddpIncluded => 'Dazi e tasse inclusi';

  @override
  String get qtyLess => 'Meno';

  @override
  String get qtyMore => 'Di più';

  @override
  String get noAccessTitle => 'Non hai accesso a questa sezione';

  @override
  String get noAccessBody =>
      'Chiedi l’accesso al proprietario se ti serve per lavorare.';

  @override
  String get noAccessBack => 'Torna alle mie sezioni';

  @override
  String get launchGoodMorning => 'Buongiorno';

  @override
  String get launchGoodAfternoon => 'Buon pomeriggio';

  @override
  String get launchGoodEvening => 'Buonasera';

  @override
  String get launchWait => 'Un momento, ci stiamo preparando';

  @override
  String get showPassword => 'Mostra la password';

  @override
  String get hidePassword => 'Nascondi la password';
}
