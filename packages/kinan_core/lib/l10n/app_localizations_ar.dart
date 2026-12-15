// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get errorNetwork => 'لا يوجد اتصال. تحقق من الإنترنت وحاول مجدداً.';

  @override
  String get errorGeneric => 'حدث خطأ ما. يرجى المحاولة مرة أخرى.';

  @override
  String get retry => 'حاول مجددًا';

  @override
  String get ddpIncluded => 'شامل الرسوم والضرائب';

  @override
  String get qtyLess => 'تقليل';

  @override
  String get qtyMore => 'زيادة';
}
