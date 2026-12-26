// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'ship_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class ShipLocalizationsAr extends ShipLocalizations {
  ShipLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'Kinan Ship';

  @override
  String get brandShip => 'Ship';

  @override
  String get configError => 'نسخة Kinan Ship هذه مبنية لخادم آخر. ثبّت التطبيق الرسمي.';

  @override
  String get demoNotice => 'نسخة تجريبية: الشركات والأسعار أمثلة وليست عروضًا حقيقية.';

  @override
  String get sendParcel => 'أرسل طردًا';

  @override
  String get from => 'من';

  @override
  String get to => 'إلى';

  @override
  String get country => 'الدولة';

  @override
  String get city => 'المدينة';

  @override
  String get postcodeOptional => 'الرمز البريدي (اختياري)';

  @override
  String get swap => 'بدّل بين المكانين';

  @override
  String get addParcel => 'أضف طردًا آخر';

  @override
  String get removeParcel => 'احذف هذا الطرد';

  @override
  String parcelN(num n) {
    return 'الطرد $n';
  }

  @override
  String get weightKg => 'الوزن (كغ)';

  @override
  String get lengthCm => 'الطول (سم)';

  @override
  String get widthCm => 'العرض (سم)';

  @override
  String get heightCm => 'الارتفاع (سم)';

  @override
  String get whatInside => 'محتوى الشحنة';

  @override
  String get goodsDescription => 'وصف البضاعة';

  @override
  String get goodsValue => 'قيمة البضاعة (€)';

  @override
  String get goodsItems => 'عدد أنواع البضاعة';

  @override
  String get customsNote => 'مطلوبة للجمارك. KINAN تدفع الرسوم الجمركية والضرائب، فلا يدفع المستلم شيئًا عند الاستلام.';

  @override
  String get compare => 'قارن الأسعار';

  @override
  String get comparing => 'جارٍ مقارنة الأسعار…';

  @override
  String get offersTitle => 'عروض التوصيل';

  @override
  String get fillIn => 'أدخل بيانات الشحنة لترى الأسعار ومدة التوصيل.';

  @override
  String get noOffers => 'لا توجد شركة تقدم توصيلًا من الباب إلى الباب خالص الرسوم لهذه الشحنة. جرّب طرودًا أصغر أو أخف.';

  @override
  String offersCount(num count, String kg) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count عرضًا',
      few: '$count عروض',
      two: 'عرضان',
      one: 'عرض واحد',
    );
    return '$_temp0 · الوزن المحتسب $kg كغ';
  }

  @override
  String get lowestPrice => 'الأقل سعرًا';

  @override
  String get fastest => 'الأسرع توصيلًا';

  @override
  String get termsAll => 'لكل عرض شروط شحن خاصة به توضّح من يدفع الرسوم الجمركية والضريبة.';

  @override
  String get included => 'مشمول';

  @override
  String get notIncluded => 'غير مشمولة';

  @override
  String get notConfirmed => 'غير مؤكد';

  @override
  String get dropOff => 'تسلّم الطرد بنفسك في مكتب البريد';

  @override
  String get collectionNotConfirmed => 'الاستلام من المرسل غير مؤكد';

  @override
  String get cannotBookYet => 'لا يمكن حجزه بعد';

  @override
  String get bookOnWebsite => 'احجز هذا العرض من الموقع';

  @override
  String get bestValue => 'أفضل قيمة';

  @override
  String get acceptDuties => 'أفهم أن الرسوم الجمركية والضرائب غير مشمولة، وقد يدفعها المستلم مع رسوم تخليص عند الاستلام.';

  @override
  String get acceptExw => 'أفهم أن عليّ ترتيب الخدمات غير المشمولة ودفع تكلفتها.';

  @override
  String get dutiesEstimated => 'الرسوم والضرائب تقديرية للبضائع العادية، وKINAN تتحمل أي فرق.';

  @override
  String get shipping => 'الشحن';

  @override
  String get dutiesTaxes => 'الرسوم والضرائب';

  @override
  String get total => 'المجموع';

  @override
  String get doorToDoor => 'من الباب إلى الباب: الاستلام من المرسل والتسليم للمستلم';

  @override
  String workingDays(num min) {
    String _temp0 = intl.Intl.pluralLogic(
      min,
      locale: localeName,
      other: '$min يوم عمل',
      few: '$min أيام عمل',
      two: 'يوما عمل',
      one: 'يوم عمل واحد',
    );
    return '$_temp0';
  }

  @override
  String workingDaysRange(num min, num max) {
    return 'من $min إلى $max أيام عمل';
  }

  @override
  String get chooseOffer => 'اختر هذا العرض';

  @override
  String get chosen => 'تم الاختيار';

  @override
  String get bookTitle => 'احجز هذا العرض';

  @override
  String get sender => 'المرسل';

  @override
  String get receiver => 'المستلم';

  @override
  String get fullName => 'الاسم الكامل';

  @override
  String get phone => 'الهاتف مع رمز الدولة';

  @override
  String get email => 'البريد الإلكتروني';

  @override
  String get emailOptional => 'البريد الإلكتروني (اختياري)';

  @override
  String get street => 'الشارع ورقم المبنى';

  @override
  String get flat => 'الشقة أو الطابق (اختياري)';

  @override
  String get postcode => 'الرمز البريدي';

  @override
  String get noProhibited =>
      'لا يحتوي الطرد على بضائع ممنوعة أو خطرة (بطاريات منفصلة، سوائل قابلة للاشتعال، أسلحة، نقود، أدوية بدون وصفة).';

  @override
  String get acceptTerms => 'أوافق على الشروط وإشعار الخصوصية.';

  @override
  String get readTerms => 'الشروط';

  @override
  String get readPrivacy => 'إشعار الخصوصية';

  @override
  String get bookAndPay => 'احجز وادفع';

  @override
  String get yourBooking => 'حجزك';

  @override
  String get sendAnother => 'أرسل طردًا آخر';

  @override
  String get stepPayment => 'الدفع';

  @override
  String get stepPaid => 'تم الدفع';

  @override
  String get stepBooked => 'تم حجز شركة الشحن';

  @override
  String get stepDelivered => 'تم التسليم';

  @override
  String get reference => 'رقم الحجز';

  @override
  String get termsShort => 'قارن شركات الشحن والأسعار وشروط الشحن.';

  @override
  String get followParcel => 'تتبع الطرد';

  @override
  String get printLabel => 'اطبع البوليصة';

  @override
  String get labelHint => 'ألصق البوليصة على الطرد قبل وصول شركة الشحن.';

  @override
  String get collection => 'ستستلم شركة الشحن الطرد من عنوانك. رقم الاستلام:';

  @override
  String get invoice => 'حمّل الفاتورة (PDF)';

  @override
  String get bookingCarrier => 'نحجز الآن شركة الشحن. ستصلك البوليصة وموعد الاستلام بالبريد الإلكتروني.';

  @override
  String get payNow => 'ادفع الآن';

  @override
  String get payNowHint => 'يفتح الدفع صفحة Stripe الآمنة في المتصفح. ارجع إلى هنا وحدّث الصفحة بعد الدفع.';

  @override
  String get demoPay => 'ادفع (تجربة بدون مال)';

  @override
  String get demoPayHint => 'الدفع بالبطاقة غير مفعّل هنا، لذلك تُستخدم هذه الدفعة التجريبية.';

  @override
  String get refresh => 'تحديث';

  @override
  String get shipmentUpdates => 'تحديثات الشحنة';

  @override
  String get myBookings => 'حجوزاتي';

  @override
  String get noBookings => 'تظهر هنا الحجوزات التي تجريها في هذا التطبيق.';

  @override
  String get forgetBooking => 'احذف من هذا الهاتف';

  @override
  String get openingSoon => 'قريبًا';

  @override
  String get soonTitle => 'أرسل طردك مع الشركة التي تناسبك';

  @override
  String get soonBody => 'مع Kinan Ship تُدخل بيانات شحنتك مرة واحدة، ثم تقارن شركات الشحن حسب السعر ومدة التوصيل.';

  @override
  String get staffSignIn => 'دخول الموظفين';

  @override
  String get staffOnly => 'Kinan Ship متاح حاليًا لموظفي KINAN فقط.';

  @override
  String get notAllowed =>
      'لا يستطيع هذا الحساب فتح Kinan Ship بعد. يجب تفعيل المعاينة للموظفين، ولحساب إدارة أو مشتريات أو مالية أو دعم أو مستودع.';

  @override
  String get signIn => 'تسجيل الدخول';

  @override
  String get password => 'كلمة المرور';

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get account => 'حسابي';

  @override
  String get settings => 'الإعدادات';

  @override
  String get preferences => 'التفضيلات';

  @override
  String get language => 'اللغة';

  @override
  String get theme => 'المظهر';

  @override
  String get light => 'فاتح';

  @override
  String get dark => 'داكن';

  @override
  String get legal => 'إشعار قانوني';

  @override
  String get privacy => 'الخصوصية';

  @override
  String signedInAs(String email) {
    return 'مسجّل الدخول باسم $email';
  }

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. جميع الحقوق محفوظة. رقم الشركة 17613327.';

  @override
  String get noConnection => 'لا يوجد اتصال. تحقق من الإنترنت وحاول مرة أخرى.';

  @override
  String get somethingWrong => 'حدث خطأ. حاول مرة أخرى.';

  @override
  String get checkShipment => 'راجع بيانات الشحنة';

  @override
  String get checkBooking => 'راجع بيانات الحجز';

  @override
  String get fileNotPdf => 'تعذر فتح الملف.';

  @override
  String upTo(num n) {
    return 'الحد الأقصى $n طرود في الشحنة';
  }

  @override
  String get visitShop => 'زيارة المتجر';

  @override
  String get deleteAccount => 'حذف الحساب';

  @override
  String get deleteNote =>
      'لا تُلغى حجوزات Kinan Ship: تُسلَّم الطرود المحجوزة كالمعتاد. لكن هذا الهاتف ينساها، فاحتفظ برسائل الحجز البريدية أولًا.';

  @override
  String get continueWithApple => 'المتابعة باستخدام Apple';

  @override
  String get continueWithGoogle => 'المتابعة باستخدام Google';

  @override
  String get browserWaiting => 'أكمل الدخول في المتصفح ثم عُد إلى هنا.';

  @override
  String get orEmail => 'أو بالبريد الإلكتروني وكلمة المرور';
}
