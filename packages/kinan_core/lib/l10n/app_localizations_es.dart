// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class AppLocalizationsEs extends AppLocalizations {
  AppLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get errorNetwork =>
      'Sin conexión. Revisa tu internet e inténtalo de nuevo.';

  @override
  String get errorGeneric => 'Algo ha salido mal. Inténtalo de nuevo.';

  @override
  String get retry => 'Reintentar';

  @override
  String get ddpIncluded => 'Aranceles e impuestos incluidos';

  @override
  String get qtyLess => 'Menos';

  @override
  String get qtyMore => 'Más';

  @override
  String get noAccessTitle => 'No tienes acceso a esta sección';

  @override
  String get noAccessBody =>
      'Pide acceso al propietario si lo necesitas para tu trabajo.';

  @override
  String get noAccessBack => 'Volver a mis secciones';

  @override
  String get launchGoodMorning => 'Buenos días';

  @override
  String get launchGoodAfternoon => 'Buenas tardes';

  @override
  String get launchGoodEvening => 'Buenas noches';

  @override
  String get launchWait => 'Un momento, preparándolo todo';

  @override
  String get showPassword => 'Mostrar la contraseña';

  @override
  String get hidePassword => 'Ocultar la contraseña';
}
