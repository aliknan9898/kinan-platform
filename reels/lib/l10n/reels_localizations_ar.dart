// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'reels_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class ReelsLocalizationsAr extends ReelsLocalizations {
  ReelsLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'KINAN Reels';

  @override
  String get configError => 'نسخة KINAN Reels هذه مبنية لخادم آخر. ثبّت التطبيق الرسمي.';

  @override
  String get loading => 'جارٍ تحميل المقاطع…';

  @override
  String follow(String shop) {
    return 'تابِع $shop';
  }

  @override
  String followingShop(String shop) {
    return 'تتابع $shop';
  }

  @override
  String openShopNamed(String shop) {
    return 'افتح $shop';
  }

  @override
  String get signInToFollow => 'سجّل الدخول لمتابعة المتاجر';

  @override
  String get following => 'تتابعه';

  @override
  String get unfollowed => 'ألغيت المتابعة';

  @override
  String get searchReels => 'ابحث في Reels';

  @override
  String get searchHint => 'ابحث عن منتج أو قسم أو متجر';

  @override
  String get search => 'بحث';

  @override
  String get categories => 'الأقسام';

  @override
  String noMatch(String query) {
    return 'لا توجد مقاطع لـ «$query»';
  }

  @override
  String get tryOtherWords => 'جرّب كلمات أخرى، أو امسح البحث.';

  @override
  String get clearSearch => 'مسح البحث';

  @override
  String get settings => 'إعدادات Reels';

  @override
  String get signIn => 'تسجيل الدخول';

  @override
  String get createAccount => 'إنشاء حساب';

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get buy => 'اشترِ';

  @override
  String get like => 'إعجاب';

  @override
  String get save => 'حفظ';

  @override
  String get share => 'مشاركة';

  @override
  String get notInterested => 'غير مهتم';

  @override
  String get ddp => 'السعر شامل الرسوم والجمارك (DDP): الضرائب والجمارك مشمولة بالكامل — لا رسوم عند التسليم.';

  @override
  String get addToCart => 'أضف إلى السلة';

  @override
  String get buyNow => 'اشترِ الآن';

  @override
  String get quantity => 'الكمية';

  @override
  String get less => 'أقل';

  @override
  String get moreQty => 'أكثر';

  @override
  String get soldOut => 'نفدت الكمية';

  @override
  String choose(String option) {
    return 'اختر $option';
  }

  @override
  String get chooseOption => 'اختر خياراً';

  @override
  String get addedToCart => 'أُضيف إلى سلتك';

  @override
  String get viewCart => 'عرض السلة';

  @override
  String get close => 'إغلاق';

  @override
  String get saved => 'تم الحفظ';

  @override
  String get unsaved => 'أُزيل من المحفوظات';

  @override
  String get signInToSave => 'سجّل الدخول لحفظ المنتجات';

  @override
  String get fewer => 'سنعرض لك مقاطع أقل من هذا النوع';

  @override
  String get undo => 'تراجع';

  @override
  String get whatLike => 'ماذا تحب؟';

  @override
  String get pickThree => 'اختر 3 على الأقل لتناسبك المقاطع الأولى. يمكنك تغيير ذلك في أي وقت من إعدادات Reels.';

  @override
  String get choicesOnDevice => 'تبقى اختياراتك على هذا الجهاز حتى تسجّل الدخول، ثم تُحفظ مع حسابك على Kinan.';

  @override
  String get choicesOnAccount => 'تُحفظ اختياراتك مع حسابك على Kinan. يمكنك إيقاف التخصيص أو إعادة ضبطه من إعدادات Reels.';

  @override
  String get continueLabel => 'متابعة';

  @override
  String get skip => 'تخطَّ';

  @override
  String selected(String count) {
    return 'تم اختيار $count';
  }

  @override
  String reelsCount(String count) {
    return '$count مقطع';
  }

  @override
  String get personalFeed => 'خلاصة مخصّصة';

  @override
  String get personalHint => 'تتبع المقاطع ما تشاهده وتعجب به وتشتريه. عند الإيقاف: الأحدث والعروض أولاً.';

  @override
  String get interests => 'اهتماماتك';

  @override
  String get editInterests => 'تعديل الاهتمامات';

  @override
  String get resetFeed => 'إعادة ضبط الخلاصة';

  @override
  String get resetHint => 'سيحذف هذا ما تعلّمته Reels عنك واهتماماتك.';

  @override
  String get feedReset => 'تمت إعادة ضبط الخلاصة';

  @override
  String signedInAs(String name) {
    return 'مسجّل الدخول باسم $name';
  }

  @override
  String get guest => 'زائر: تبقى اختياراتك على هذا الجهاز.';

  @override
  String get oneAccount => 'حساب Kinan واحد يفتح متجر Kinan وReels وباقي تطبيقات Kinan.';

  @override
  String get openShop => 'افتح المتجر';

  @override
  String get account => 'حسابي';

  @override
  String get cart => 'السلة';

  @override
  String cartCount(String count) {
    return 'السلة ($count)';
  }

  @override
  String get noReels => 'لا توجد مقاطع الآن';

  @override
  String get newProducts => 'تظهر المنتجات الجديدة هنا فور نشرها في المتجر.';

  @override
  String get loadFailed => 'تعذّر تحميل المقاطع. تحقّق من الاتصال.';

  @override
  String get tryAgain => 'حاول مجدداً';

  @override
  String get paused => 'المقاطع متوقفة مؤقتاً';

  @override
  String get cycled => 'شاهدت كل شيء، وهذه المقاطع من جديد.';

  @override
  String get pausedNow => 'متوقف';

  @override
  String get cancel => 'إلغاء';

  @override
  String get language => 'اللغة';

  @override
  String get theme => 'المظهر';

  @override
  String get light => 'فاتح';

  @override
  String get dark => 'داكن';

  @override
  String get deliverTo => 'التوصيل إلى';

  @override
  String get notChosen => 'غير محدد';

  @override
  String get legal => 'إشعار قانوني';

  @override
  String get privacy => 'الخصوصية';

  @override
  String get terms => 'الشروط';

  @override
  String get deleteAccount => 'حذف الحساب';

  @override
  String get signInTitle => 'تسجيل الدخول إلى Kinan';

  @override
  String get signInHint => 'حساب متجر Kinan نفسه. يمكنك مشاهدة المقاطع بدونه.';

  @override
  String get email => 'البريد الإلكتروني';

  @override
  String get password => 'كلمة المرور';

  @override
  String get forgotPassword => 'نسيت كلمة المرور؟';

  @override
  String get continueWithApple => 'المتابعة باستخدام Apple';

  @override
  String get continueWithGoogle => 'المتابعة باستخدام Google';

  @override
  String get googleWaiting => 'أكمل الدخول عبر Google في المتصفح ثم عُد إلى هنا.';

  @override
  String get acceptTerms => 'بتسجيل الدخول فإنك توافق على شروط Kinan وسياسة الخصوصية.';

  @override
  String get customerOnly => 'هذا حساب بائع أو موظف. سجّل الدخول بحساب العميل.';

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. جميع الحقوق محفوظة. رقم الشركة 17613327.';
}
