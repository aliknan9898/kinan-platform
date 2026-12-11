// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'كِنان';

  @override
  String get homeGuestGreeting => 'تصفّح بحرية — لا حاجة إلى حساب.';

  @override
  String homeSignedInGreeting(String name) {
    return 'مسجّل الدخول باسم $name';
  }

  @override
  String get homeExpired => 'انتهت جلستك. سجّل الدخول مجددًا عند الدفع — يمكنك متابعة التصفح.';

  @override
  String get accountTitle => 'الحساب';

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get deleteAccountEntry => 'حذف الحساب';

  @override
  String get deleteTitle => 'حذف حسابك';

  @override
  String get deleteIntro => 'حذف الحساب نهائي ولا يمكن التراجع عنه.';

  @override
  String get deleteRemovedHeading => 'يُحذف فورًا';

  @override
  String get deleteRemovedProfile => 'ملفك الشخصي: الاسم والبريد الإلكتروني ورقم الهاتف';

  @override
  String get deleteRemovedAddresses => 'عناوين التوصيل المحفوظة';

  @override
  String get deleteRemovedSignIn => 'جلسات تسجيل الدخول والربط مع Apple أو Google';

  @override
  String get deleteRemovedCards => 'بطاقات الدفع المحفوظة';

  @override
  String get deleteRemovedOther => 'قائمة الأمنيات والسلة وإعدادات الإشعارات، وكل ما يحفظه التطبيق على هذا الهاتف';

  @override
  String get deleteRemovedReviews => 'تبقى التقييمات التي كتبتها على المنتجات باسم «عميل كِنان»';

  @override
  String get deleteKeptHeading => 'يُحتفظ به لأن القانون البريطاني يفرضه';

  @override
  String get deleteKeptBody =>
      'تُحفظ سجلات الطلبات المكتملة والمدفوعات — ومنها بيانات التوصيل في تلك الطلبات — للمدة التي يفرضها قانون الضرائب والمحاسبة في المملكة المتحدة (عادةً 6 سنوات). لا تعود مرتبطة بحساب يمكنك الدخول إليه، وتُستخدم فقط للوفاء بالالتزامات القانونية مثل سجلات HMRC والمبالغ المستردة ومنع الاحتيال.';

  @override
  String get deleteChecking => 'جارٍ التحقق من حسابك…';

  @override
  String get deleteCheckFailed => 'تعذّر التحقق من حسابك. تحقّق من الاتصال وحاول مجددًا.';

  @override
  String get retry => 'حاول مجددًا';

  @override
  String deleteBlockedOrders(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'لديك $count طلبات قيد التوصيل.',
      one: 'لديك طلب واحد قيد التوصيل.',
    );
    return '$_temp0 يمكنك حذف الحساب بعد تسليمها أو إلغائها.';
  }

  @override
  String get deleteBlockedReturns => 'لديك طلب إرجاع مفتوح. يمكنك حذف الحساب بعد انتهائه.';

  @override
  String deleteRefundBalanceNotice(String amount) {
    return 'لا يزال لديك رصيد مبالغ مستردة بقيمة $amount، وسيُفقد عند حذف الحساب.';
  }

  @override
  String get deleteRefundBalanceForfeit => 'أتنازل عن رصيد المبالغ المستردة';

  @override
  String get deleteUnderstand => 'أفهم أن حسابي سيُحذف نهائيًا';

  @override
  String get deletePasswordLabel => 'كلمة المرور';

  @override
  String get deletePasswordHelp => 'أدخل كلمة المرور لتأكيد هويتك.';

  @override
  String get deleteReauthHelp => 'لتأكيد هويتك، سجّل الدخول مجددًا بالطريقة التي تستخدمها في كِنان.';

  @override
  String get deleteWithPassword => 'احذف حسابي';

  @override
  String get deleteWithApple => 'التأكيد عبر Apple والحذف';

  @override
  String get deleteWithGoogle => 'التأكيد عبر Google والحذف';

  @override
  String get deletePhoneLabel => 'رقم الهاتف';

  @override
  String get deleteSendCode => 'أرسل الرمز';

  @override
  String get deleteCodeLabel => 'الرمز المكوّن من 6 أرقام';

  @override
  String get deleteWithCode => 'التأكيد بالرمز والحذف';

  @override
  String get deleteInProgress => 'جارٍ حذف حسابك…';

  @override
  String get deleteDone => 'تم حذف حسابك.';

  @override
  String get deleteSessionEnded => 'تم تسجيل خروجك. إن كان حسابك لا يزال موجودًا، سجّل الدخول وحاول مجددًا.';

  @override
  String get deleteErrWrongPassword => 'كلمة المرور غير صحيحة.';

  @override
  String get deleteErrReauth => 'يرجى تأكيد هويتك مجددًا ثم حذف الحساب.';

  @override
  String get deleteErrMismatch => 'تسجيل الدخول هذا لحساب آخر. استخدم الحساب المسجّل به حاليًا.';

  @override
  String get deleteErrNotAllowed => 'لا يمكن حذف هذا الحساب من التطبيق. يرجى التواصل مع الدعم.';

  @override
  String get deleteErrNotSignedIn => 'سجّل الدخول لحذف حسابك.';

  @override
  String get deleteErrFailed => 'تعذّر الوصول إلى كِنان. ربما لم يُحذف حسابك — حاول مجددًا.';

  @override
  String get deleteWebLink => 'يمكنك أيضًا حذف حسابك من موقع kinan.shop (الحساب ← حذف الحساب).';

  @override
  String get linkSignInTitle => 'سجّل الدخول لعرض هذه الصفحة';

  @override
  String get linkSignInBody => 'هذه الصفحة خاصة بطلباتك. سجّل الدخول بالحساب الذي أجرى الطلب وستُفتح تلقائيًا.';

  @override
  String get linkProductTitle => 'المنتج';

  @override
  String get linkShopTitle => 'المتجر';

  @override
  String linkOrderTitle(String id) {
    return 'الطلب $id';
  }

  @override
  String linkGroupTitle(String code) {
    return 'مجموعة الشحن $code';
  }

  @override
  String get linkTrackingTitle => 'التتبع';

  @override
  String linkTrackingBody(String carrier, String number) {
    return '$carrier $number';
  }

  @override
  String linkReturnTitle(String code) {
    return 'الإرجاع $code';
  }

  @override
  String get linkComingSoon => 'تفاصيل هذه الصفحة ستتوفر في تحديث لاحق للتطبيق.';

  @override
  String get notificationView => 'عرض';
}
