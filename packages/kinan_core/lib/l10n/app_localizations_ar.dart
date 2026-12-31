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

  @override
  String get noAccessTitle => 'لا يوجد لديك وصول لهذا القسم';

  @override
  String get noAccessBody =>
      'اطلب من المالك منحك الصلاحية إذا كنت تحتاجها لعملك.';

  @override
  String get noAccessBack => 'العودة إلى أقسامي';

  @override
  String get launchGoodMorning => 'صباح الخير';

  @override
  String get launchGoodAfternoon => 'مساء الخير';

  @override
  String get launchGoodEvening => 'مساء الخير';

  @override
  String get launchWait => 'لحظة، نجهّز كل شيء';

  @override
  String get showPassword => 'إظهار كلمة المرور';

  @override
  String get hidePassword => 'إخفاء كلمة المرور';
}
