// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'account_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AccountLocalizationsAr extends AccountLocalizations {
  AccountLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get title => 'حذف حسابك';

  @override
  String get intro =>
      'هذا حسابك في كل تطبيقات Kinan وعلى موقع kinan.shop. حذفه نهائي ولا يمكن التراجع عنه.';

  @override
  String get removedHeading => 'يُحذف فورًا';

  @override
  String get removedProfile =>
      'ملفك الشخصي: الاسم والبريد الإلكتروني ورقم الهاتف والعناوين المحفوظة';

  @override
  String get removedSignIn =>
      'تسجيل دخولك على كل الأجهزة، والربط مع Apple أو Google';

  @override
  String get removedCards => 'بطاقات الدفع المحفوظة';

  @override
  String get removedOther =>
      'السلة وقائمة الأمنيات والمتاجر التي تتابعها واهتماماتك وإعجاباتك، وما يحفظه هذا التطبيق على هذا الهاتف';

  @override
  String get removedReviews =>
      'تبقى التقييمات والأسئلة التي كتبتها على المنتجات بدون اسمك';

  @override
  String get keptHeading => 'يُحتفظ به لأن القانون يفرضه';

  @override
  String get keptBody =>
      'تُحفظ سجلات الطلبات والشحنات والمدفوعات، ومنها بيانات التوصيل، للمدة التي يفرضها قانون الضرائب والمحاسبة.';

  @override
  String get checkFailed =>
      'تعذّر التحقق من حسابك. تحقّق من الاتصال وحاول مجددًا.';

  @override
  String get retry => 'حاول مجددًا';

  @override
  String get blockedOrders =>
      'لديك طلب قيد التوصيل. يمكنك حذف الحساب بعد تسليمه أو إلغائه.';

  @override
  String get blockedReturns =>
      'لديك طلب إرجاع مفتوح. يمكنك حذف الحساب بعد انتهائه.';

  @override
  String refundBalance(String amount) {
    return 'لا يزال لديك رصيد مبالغ مستردة بقيمة $amount، وسيُفقد عند حذف الحساب.';
  }

  @override
  String get refundForfeit => 'أتنازل عن رصيد المبالغ المستردة';

  @override
  String get understand => 'أفهم أن حسابي سيُحذف نهائيًا';

  @override
  String get password => 'كلمة المرور';

  @override
  String get passwordHelp => 'أدخل كلمة المرور لتأكيد هويتك.';

  @override
  String get reauthHelp => 'لتأكيد هويتك، سجّل الدخول مجددًا إلى الحساب نفسه.';

  @override
  String get deleteWithPassword => 'احذف حسابي';

  @override
  String get deleteWithApple => 'التأكيد عبر Apple والحذف';

  @override
  String get deleteWithGoogle => 'التأكيد عبر Google والحذف';

  @override
  String get googleWaiting => 'أكمل في المتصفح. يُحذف الحساب عند عودتك.';

  @override
  String get done => 'تم حذف حسابك.';

  @override
  String get sessionEnded =>
      'تم تسجيل خروجك. إن كان حسابك لا يزال موجودًا، سجّل الدخول وحاول مجددًا.';

  @override
  String get wrongPassword => 'كلمة المرور غير صحيحة.';

  @override
  String get confirmAgain => 'يرجى تأكيد هويتك مجددًا ثم حذف الحساب.';

  @override
  String get otherAccount =>
      'تسجيل الدخول هذا لحساب آخر. استخدم الحساب المسجّل به حاليًا.';

  @override
  String get notAllowed =>
      'لا يمكن حذف هذا الحساب من التطبيق. يرجى التواصل مع الدعم.';

  @override
  String get failed =>
      'تعذّر الوصول إلى Kinan. ربما لم يُحذف حسابك. حاول مجددًا.';
}
