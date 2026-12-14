// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'seller_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class SellerLocalizationsAr extends SellerLocalizations {
  SellerLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'كنان للبائعين';

  @override
  String get brandSeller => 'البائع';

  @override
  String get navDashboard => 'الرئيسية';

  @override
  String get navProducts => 'المنتجات';

  @override
  String get navOrders => 'الطلبات';

  @override
  String get navEarnings => 'الأرباح';

  @override
  String get navAccount => 'حسابي';

  @override
  String get signInTitle => 'سجّل الدخول للبيع على كنان';

  @override
  String get signInHint => 'تتسوق في كنان؟ يمكنك استخدام نفس البريد أو حساب Gmail، ومتجرك يكون حساباً منفصلاً.';

  @override
  String get email => 'البريد الإلكتروني';

  @override
  String get password => 'كلمة المرور';

  @override
  String get signIn => 'تسجيل الدخول';

  @override
  String get forgotPassword => 'نسيت كلمة المرور؟';

  @override
  String get openShop => 'افتح متجراً';

  @override
  String get openShopHint => 'تُفتح المتاجر الجديدة من الموقع: تراجع كنان كل بائع جديد قبل أن يتمكن من النشر.';

  @override
  String get notSeller => 'هذا ليس حساب بائع. يتسوّق العملاء من متجر كنان.';

  @override
  String get goToStore => 'اذهب إلى متجر كنان';

  @override
  String get npTitle => 'اختر كلمة مرور خاصة بك';

  @override
  String get npBody => 'دخلت بكلمة مرور مؤقتة. اختر كلمة مرور جديدة (10 أحرف على الأقل) لفتح متجرك.';

  @override
  String get npCurrent => 'كلمة المرور المؤقتة';

  @override
  String get npNew => 'كلمة المرور الجديدة';

  @override
  String get npAgain => 'أعد كتابة كلمة المرور الجديدة';

  @override
  String get npMismatch => 'كلمتا المرور الجديدتان غير متطابقتين';

  @override
  String get npShort => '10 أحرف على الأقل';

  @override
  String get npSave => 'حفظ ومتابعة';

  @override
  String get npSaved => 'تم حفظ كلمة المرور';

  @override
  String get termsTitle => 'يرجى قبول شروط البائعين';

  @override
  String termsBody(String version) {
    return 'لمواصلة البيع على كنان، اقرأ شروط البائعين الحالية (الإصدار $version) واقبلها. توضّح ما يمكنك بيعه، وكيف تعمل الطلبات والعمولة والدفعات، وحقوقك.';
  }

  @override
  String get termsCheck => 'قرأت شروط البائعين وسياسة الخصوصية وأقبلها، وأؤكد أنني سأبيع فقط منتجات قانونية وآمنة وأصلية.';

  @override
  String get termsRead => 'اقرأ شروط البائعين';

  @override
  String get privacyRead => 'اقرأ سياسة الخصوصية';

  @override
  String get termsAccept => 'اقبل وتابع';

  @override
  String get termsTick => 'يرجى تحديد المربع لقبول شروط البائعين';

  @override
  String get verifyReviewTitle => 'طلبك قيد المراجعة';

  @override
  String get verifyReviewBody =>
      'تراجع كنان بياناتك ومستنداتك، عادةً خلال يوم إلى يومي عمل. سنراسلك بالبريد ويمكنك البدء بإضافة المنتجات فور اعتماد متجرك.';

  @override
  String get verifyTitle => 'أكّد هويتك';

  @override
  String get verifyBody => 'للحفاظ على أمان كنان للعملاء، يؤكد كل بائع هويته قبل فتح متجره. يستغرق ذلك نحو 3 دقائق.';

  @override
  String get verifyRejected => 'يرجى تصحيح طلبك';

  @override
  String get verifyOnWeb => 'أكمل التحقق على الموقع';

  @override
  String get checkAgain => 'تحقق مرة أخرى';

  @override
  String get bannerPaused => 'متجرك متوقف مؤقتاً';

  @override
  String get bannerPausedBody =>
      'أوقفت كنان متجرك مؤقتاً: منتجاتك مخفية عن المشترين. طلباتك وأرباحك محفوظة. تواصل مع دعم كنان لإعادة تشغيله.';

  @override
  String get bannerSuspended => 'متجرك موقوف';

  @override
  String get bannerSuspendedBody => 'منتجاتك مخفية عن المشترين. تواصل مع دعم كنان للتفاصيل.';

  @override
  String hello(String name) {
    return 'مرحبًا، $name';
  }

  @override
  String get helloSub => 'إليك ما يحتاج انتباهك اليوم.';

  @override
  String get kpiLive => 'المنتجات المعروضة';

  @override
  String get kpiReview => 'قيد المراجعة';

  @override
  String get kpiChanges => 'يحتاج تعديلات';

  @override
  String get kpiOrders => 'الطلبات';

  @override
  String get kpiAvailable => 'متاح للصرف';

  @override
  String get kpiOnTheWay => 'في الطريق';

  @override
  String get attention => 'يحتاج متابعة';

  @override
  String attnOpen(int count) {
    return '$count مفتوحة';
  }

  @override
  String get attnNone => 'لا شيء يحتاجك الآن.';

  @override
  String get attnPay => 'طلبات بانتظار دفعك لدى المورد';

  @override
  String get attnProblems => 'طلبات فيها مشكلة شراء';

  @override
  String get attnRejected => 'منتجات تحتاج تعديلات';

  @override
  String get attnUnavailable => 'منتجات غير متوفرة لدى المورد';

  @override
  String get attnSync => 'منتجات فشل آخر تحديث لسعرها أو مخزونها';

  @override
  String get attnPreparing => 'طلبات قيد التجهيز';

  @override
  String get attnReview => 'منتجات قيد المراجعة';

  @override
  String attnMoney(String amount) {
    return 'مال جاهز للسحب: $amount';
  }

  @override
  String get withdraw => 'سحب الأرباح';

  @override
  String get recentOrders => 'أحدث الطلبات';

  @override
  String get seeAll => 'عرض الكل';

  @override
  String get noOrdersYet => 'لا توجد طلبات بعد. ستظهر هنا عندما يطلب المشترون منتجاتك.';

  @override
  String get productsTitle => 'المنتجات';

  @override
  String get fAll => 'الكل';

  @override
  String get fLive => 'معروض';

  @override
  String get fReview => 'قيد المراجعة';

  @override
  String get fChanges => 'يحتاج تعديلات';

  @override
  String get fPaused => 'متوقف';

  @override
  String get stUnavailable => 'غير متوفر لدى المورد';

  @override
  String options(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count خيارات', one: 'خيار واحد');
    return '$_temp0';
  }

  @override
  String kinanNote(String note) {
    return 'ملاحظة كنان: $note';
  }

  @override
  String get pause => 'إيقاف';

  @override
  String get goLive => 'اعرضه الآن';

  @override
  String get removeProduct => 'إزالة من المتجر';

  @override
  String get productLive => 'المنتج معروض الآن';

  @override
  String get productPaused => 'تم إيقاف المنتج';

  @override
  String get removeConfirm => 'إزالة هذا المنتج من متجرك؟ لن يراه المشترون بعد الآن، ولا تتأثر الطلبات السابقة.';

  @override
  String get removed => 'تمت إزالة المنتج';

  @override
  String get cancel => 'إلغاء';

  @override
  String get kinanCatalogue => 'كتالوج كنان · كنان تشحنه';

  @override
  String get productsEmpty => 'لا توجد منتجات بعد';

  @override
  String get productsEmptyFiltered => 'لا شيء في هذه القائمة';

  @override
  String get addOnWeb => 'أضف منتجًا من الموقع';

  @override
  String get productsReviewNote =>
      'تراجع كنان المنتجات الجديدة وأي تغيير في العناوين أو الأوصاف أو الصور قبل أن يراها المشترون. تغييرات الأسعار تظهر فوراً.';

  @override
  String get previous => 'السابق';

  @override
  String get next => 'التالي';

  @override
  String pageOf(int page, int pages) {
    return 'الصفحة $page / $pages';
  }

  @override
  String get ordersTitle => 'الطلبات';

  @override
  String get ordersPrivacy => 'أسماء المشترين وعناوينهم تبقى خاصة. كنان يتولى التوصيل إلى المشتري.';

  @override
  String get ordersEmpty => 'لا توجد طلبات بعد';

  @override
  String get ordersEmptyBody => 'تظهر هنا الطلبات المدفوعة لمنتجاتك.';

  @override
  String get noOpenOrders => 'لا توجد طلبات مفتوحة';

  @override
  String get cancelledOrders => 'الطلبات الملغاة';

  @override
  String supplierStatus(String status) {
    return 'المورّد: $status';
  }

  @override
  String items(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count قطع', one: 'قطعة واحدة');
    return '$_temp0';
  }

  @override
  String get earningsTitle => 'الأرباح';

  @override
  String get eOnTheWay => 'في الطريق (الطلب لم يُسلَّم بعد)';

  @override
  String get eAvailable => 'متاح للسحب';

  @override
  String get eInProgress => 'سحب قيد التنفيذ';

  @override
  String get eWithdrawn => 'تم سحبه';

  @override
  String get flowOnTheWay => 'في الطريق';

  @override
  String get flowOnTheWayBody => 'الطلب مدفوع ولم يُسلَّم بعد';

  @override
  String get flowAvailable => 'متاح';

  @override
  String get flowAvailableBody => 'تم التسليم وانتهت مهلة الإرجاع';

  @override
  String get flowInProgress => 'سحب قيد التنفيذ';

  @override
  String get flowInProgressBody => 'طلبت سحباً وكنان يرسله';

  @override
  String get flowWithdrawn => 'تم سحبه';

  @override
  String get flowWithdrawnBody => 'أُرسل إلى حساب الدفع الخاص بك';

  @override
  String get payoutsTitle => 'الدفعات';

  @override
  String get psRequested => 'مطلوب';

  @override
  String get psProcessing => 'قيد الإرسال';

  @override
  String get psPaid => 'مُرسلة';

  @override
  String get psDeclined => 'مرفوض';

  @override
  String get entriesTitle => 'أحدث الأرباح';

  @override
  String get esPending => 'في الطريق';

  @override
  String get esPayable => 'متاح';

  @override
  String get esPaid => 'تم الدفع';

  @override
  String get payoutsOnWeb => 'تُدار حسابات الدفع وطلبات السحب في مركز البائعين على الموقع.';

  @override
  String get openPayouts => 'افتح الدفعات على الموقع';

  @override
  String get accountTitle => 'حسابي';

  @override
  String get language => 'اللغة';

  @override
  String get theme => 'المظهر';

  @override
  String get themeSystem => 'النظام';

  @override
  String get themeLight => 'فاتح';

  @override
  String get themeDark => 'داكن';

  @override
  String get openSellerCenter => 'افتح مركز البائعين على الموقع';

  @override
  String get sellerTerms => 'شروط البائعين';

  @override
  String get privacy => 'سياسة الخصوصية';

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get retry => 'حاول مرة أخرى';

  @override
  String get shopSettings => 'إعدادات المتجر';

  @override
  String get shopName => 'اسم المتجر';

  @override
  String get shopNameRequired => 'أدخل اسم متجرك';

  @override
  String get shopDescription => 'وصف المتجر';

  @override
  String get shopDescriptionHint => 'ماذا تبيع ولماذا سيحبه العملاء';

  @override
  String get returnPolicy => 'سياسة الإرجاع';

  @override
  String get returnPolicyNote => 'تظهر في صفحة متجرك وفي كل منتج. اجعلها واضحة — الإرجاع الدولي مكلف.';

  @override
  String get defaultMarkup => 'نسبة الربح الافتراضية على تكلفة المورد (%)';

  @override
  String get markupInvalid => 'أدخل نسبة من 0 إلى 500';

  @override
  String get save => 'حفظ';

  @override
  String get settingsSaved => 'تم حفظ الإعدادات';

  @override
  String commissionLine(String profit, String price, String status) {
    return 'العمولة: $profit٪ من الربح ($price٪ من السعر على المنتجات التي تشحنها بنفسك) · الحالة: $status';
  }

  @override
  String get shopMediaOnWeb => 'يُعدَّل الشعار والغلاف وأقسام المتجر من مركز البائع على الموقع.';

  @override
  String get yourShopInKinan => 'متجرك في متجر كنان';

  @override
  String get yourShopInKinanBody => 'شاهد متجرك كما يراه العملاء.';

  @override
  String get viewShop => 'عرض المتجر';

  @override
  String get displayPrefs => 'تفضيلات العرض';

  @override
  String get statsTitle => 'آخر 30 يوماً';

  @override
  String statsLine(int views, int orders, String revenue) {
    return '$views مشاهدة · $orders طلب · $revenue';
  }

  @override
  String get statProduct => 'المنتج';

  @override
  String get statViews => 'المشاهدات';

  @override
  String get statOrders => 'الطلبات';

  @override
  String get statConversion => 'التحويل';

  @override
  String get statsEmpty => 'ستظهر هنا مشاهدات منتجاتك.';

  @override
  String get statsChartLabel => 'المشاهدات في اليوم';

  @override
  String get removeFromList => 'إزالة من قائمتي';

  @override
  String get removedFromList => 'أُزيل من قائمتك';

  @override
  String get removeAllCancelled => 'إزالة كل الملغاة من قائمتي';

  @override
  String get removeAllCancelledConfirm => 'إزالة كل الطلبات الملغاة من قائمتك؟ يحتفظ كنان بسجلاتها، لكنها لن تظهر هنا.';

  @override
  String removedCount(int count) {
    return 'أُزيلت $count من قائمتك';
  }

  @override
  String get statementTitle => 'كشف الحساب';

  @override
  String get statementBody => 'ملف PDF بمبيعاتك وعمولة كنان والمبالغ المستردة والسحوبات خلال فترة، مع رصيدك.';

  @override
  String get periodThisMonth => 'هذا الشهر';

  @override
  String get periodLastMonth => 'الشهر الماضي';

  @override
  String get periodLast3Months => 'آخر 3 أشهر';

  @override
  String get periodThisYear => 'هذه السنة';

  @override
  String get dateFrom => 'من';

  @override
  String get dateTo => 'إلى';

  @override
  String get downloadPdf => 'تحميل PDF';

  @override
  String get statementFailed => 'تعذّر إنشاء الكشف';

  @override
  String get statementDates => 'تاريخ البداية بعد تاريخ النهاية';

  @override
  String get messages => 'الرسائل';

  @override
  String get send => 'إرسال';

  @override
  String get you => 'أنت';

  @override
  String get writeToCustomer => 'اكتب للعميل';

  @override
  String get noOrderMessages => 'لا توجد رسائل بعد. يمكن للعملاء مراسلتك بخصوص هذا الطلب.';

  @override
  String get editPrices => 'تعديل الأسعار';

  @override
  String get changePrice => 'تغيير السعر';

  @override
  String get prices => 'الأسعار';

  @override
  String get markup => 'نسبة الربح';

  @override
  String get applyToAll => 'تطبيق على الكل';

  @override
  String get supplierCost => 'تكلفة المورد';

  @override
  String get kinanPrice => 'سعر كنان';

  @override
  String get stock => 'المخزون';

  @override
  String get standardOption => 'عادي';

  @override
  String yourPrice(String currency) {
    return 'سعرك ($currency)';
  }

  @override
  String marginNote(String pct, String rate, String currency) {
    return 'الهامش قبل عمولة كنان ($pct٪ من الربح). التكلفة محسوبة على ¥$rate = 1 $currency.';
  }

  @override
  String get everyOptionNeedsPrice => 'كل خيار يحتاج سعراً.';

  @override
  String priceAboveKinan(String price) {
    return 'يجب أن يكون السعر أعلى من سعر كنان ($price)';
  }

  @override
  String get saveChanges => 'حفظ التغييرات';

  @override
  String get pricesUpdated => 'تم تحديث الأسعار';

  @override
  String get pricesGoLive => 'تغييرات الأسعار تظهر فورًا. تغيير العنوان أو الوصف أو الصور يعيد المنتج للمراجعة.';

  @override
  String get refreshCostStock => 'تحديث التكلفة والمخزون';

  @override
  String get costStockUpdated => 'تم تحديث التكلفة والمخزون';

  @override
  String get editDetailsOnWeb => 'تعديل العنوان والوصف والصور على الموقع';

  @override
  String get kinanCatalogTitle => 'كتالوج كنان';

  @override
  String catalogIntro(int count) {
    return '$count منتجًا جاهزًا للبيع. تدفع سعر كنان فقط عندما يشتري العميل؛ ربحك هو سعرك − سعر كنان − عمولة كنان. يُضاف التوصيل عند الدفع.';
  }

  @override
  String get searchProducts => 'ابحث عن منتجات';

  @override
  String get search => 'بحث';

  @override
  String get allDepartments => 'كل الأقسام';

  @override
  String get nothingFound => 'لا توجد نتائج';

  @override
  String get catalogEmptyHint => 'جرّب كلمة أو قسمًا آخر.';

  @override
  String get priceFrom => '(يبدأ من)';

  @override
  String deliveryDays(int days) {
    return 'التوصيل $days يومًا';
  }

  @override
  String get inYourShop => 'في متجرك';

  @override
  String get addToMyShop => 'أضف إلى متجري';

  @override
  String get addedToShop => 'أُضيف إلى متجرك — وهو معروض الآن';

  @override
  String get otherStoresSelling => 'متاجر أخرى تعرض هذا المنتج';

  @override
  String get youCanStillAdd => 'يمكنك إضافة المنتج وتحديد سعر البيع الخاص بك.';

  @override
  String get yourProfit => 'ربحك*';

  @override
  String profitNote(String pct) {
    return '*قبل عمولة كنان: $pct٪ من هذا الربح.';
  }

  @override
  String deliveryToCustomer(int days) {
    return 'التوصيل إلى العميل: حوالي $days يومًا.';
  }
}
