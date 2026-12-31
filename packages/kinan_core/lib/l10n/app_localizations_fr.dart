// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class AppLocalizationsFr extends AppLocalizations {
  AppLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get errorNetwork =>
      'Pas de connexion. Vérifiez votre accès Internet et réessayez.';

  @override
  String get errorGeneric => 'Une erreur s’est produite. Veuillez réessayer.';

  @override
  String get retry => 'Réessayer';

  @override
  String get ddpIncluded => 'Droits et taxes inclus';

  @override
  String get qtyLess => 'Moins';

  @override
  String get qtyMore => 'Plus';

  @override
  String get noAccessTitle => 'Vous n’avez pas accès à cette section';

  @override
  String get noAccessBody =>
      'Demandez l’accès au propriétaire si vous en avez besoin pour votre travail.';

  @override
  String get noAccessBack => 'Retour à mes sections';

  @override
  String get launchGoodMorning => 'Bonjour';

  @override
  String get launchGoodAfternoon => 'Bon après-midi';

  @override
  String get launchGoodEvening => 'Bonsoir';

  @override
  String get launchWait => 'Un instant, préparation en cours';

  @override
  String get showPassword => 'Afficher le mot de passe';

  @override
  String get hidePassword => 'Masquer le mot de passe';
}
