// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get errorNetwork =>
      'No connection. Check your internet and try again.';

  @override
  String get errorGeneric => 'Something went wrong. Please try again.';

  @override
  String get retry => 'Try again';

  @override
  String get ddpIncluded => 'Duties & taxes included';

  @override
  String get qtyLess => 'Fewer';

  @override
  String get qtyMore => 'More';

  @override
  String get noAccessTitle => 'You don’t have access to this section';

  @override
  String get noAccessBody =>
      'Ask the owner to grant you access if you need it for your work.';

  @override
  String get noAccessBack => 'Back to my sections';

  @override
  String get launchGoodMorning => 'Good morning';

  @override
  String get launchGoodAfternoon => 'Good afternoon';

  @override
  String get launchGoodEvening => 'Good evening';

  @override
  String get launchWait => 'One moment, getting ready';

  @override
  String get showPassword => 'Show password';

  @override
  String get hidePassword => 'Hide password';
}
