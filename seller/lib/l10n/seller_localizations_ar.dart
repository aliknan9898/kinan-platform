// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'seller_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class SellerLocalizationsAr extends SellerLocalizations {
  SellerLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get configError => 'إعدادات هذا الإصدار غير صالحة. تواصل مع الدعم.';

  @override
  String get parcelTitle => 'الطرد';

  @override
  String get deadlineTitle => 'موعد الدفع النهائي';

  @override
  String get trackingCollectedByCarrier => 'استلمت شركة الشحن الطرد';

  @override
  String get trackingDepartedFromOrigin => 'غادر بلد المنشأ';

  @override
  String get trackingArrivedAtDestination => 'وصل إلى الوجهة';

  @override
  String get trackingOutForDelivery => 'خرج للتسليم';

  @override
  String get trackingReadyForPickup => 'جاهز للاستلام';

  @override
  String get trackingDeliveryAttemptUnsuccessful => 'تعذر التسليم';

  @override
  String get trackingReturningToSender => 'قيد الإرجاع إلى المرسل';

  @override
  String get trackingShipmentUpdate => 'تحديث الشحنة';

  @override
  String get shopActive => 'نشط';

  @override
  String get shopPaused => 'متوقف مؤقتًا';

  @override
  String get shopPending => 'قيد المراجعة';

  @override
  String get shopSuspended => 'موقوف';

  @override
  String get supplierIssue => 'تعمل Kinan على حل مشكلة مع المورّد في هذا الطلب، ولا يلزمك اتخاذ أي إجراء.';

  @override
  String get hideSelected => 'إزالة الطلبات المحددة من قائمتك؟ تحتفظ Kinan بالسجلات.';

  @override
  String get pickPage => 'تحديد الصفحة';

  @override
  String get bulkWarning => 'إزالة المنتجات المحددة؟ لن تظهر للمشترين ولن تتأثر الطلبات السابقة. قد تنتهي إعلانات eBay المرتبطة أيضًا.';

  @override
  String get supplierNotice => 'اربط حساب المورّد';

  @override
  String get supplierRenew => 'جدّد ربط حساب المورّد';

  @override
  String get ebayNotice => 'البيع على eBay';

  @override
  String get websiteOnlyNotice => 'تتم الإدارة من موقع مركز البائع.';

  @override
  String get historySales => 'المبيعات';

  @override
  String get historyFee => 'عمولة Kinan';

  @override
  String get historyRefund => 'استرداد';

  @override
  String get historyNet => 'صافي أرباحك';

  @override
  String get historyEmpty => 'لا توجد أرباح بعد.';

  @override
  String get appTitle => 'Kinan للبائعين';

  @override
  String get brandSeller => 'البائع';

  @override
  String get navDashboard => 'الرئيسية';

  @override
  String get navHome => 'الرئيسية';

  @override
  String get navProducts => 'المنتجات';

  @override
  String get navAdd => 'إضافة';

  @override
  String get navOrders => 'الطلبات';

  @override
  String get navEarnings => 'الأرباح';

  @override
  String get navAccount => 'حسابي';

  @override
  String get signInTitle => 'سجّل الدخول للبيع على Kinan';

  @override
  String get signInHint => 'تتسوق في Kinan؟ يمكنك استخدام نفس البريد أو حساب Gmail، ومتجرك يكون حساباً منفصلاً.';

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
  String get openShopHint => 'تُفتح المتاجر الجديدة من الموقع: تراجع Kinan كل بائع جديد قبل أن يتمكن من النشر.';

  @override
  String get notSeller => 'هذا ليس حساب بائع. يتسوّق العملاء من متجر Kinan.';

  @override
  String get goToStore => 'اذهب إلى متجر Kinan';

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
    return 'لمواصلة البيع على Kinan، اقرأ شروط البائعين الحالية (الإصدار $version) واقبلها. توضّح ما يمكنك بيعه، وكيف تعمل الطلبات والعمولة والدفعات، وحقوقك.';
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
      'تراجع Kinan بياناتك ومستنداتك، عادةً خلال يوم إلى يومي عمل. سنراسلك بالبريد ويمكنك البدء بإضافة المنتجات فور اعتماد متجرك.';

  @override
  String get verifyTitle => 'أكّد هويتك';

  @override
  String get verifyBody => 'للحفاظ على أمان Kinan للعملاء، يؤكد كل بائع هويته قبل فتح متجره. يستغرق ذلك نحو 3 دقائق.';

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
      'أوقفت Kinan متجرك مؤقتاً: منتجاتك مخفية عن المشترين. طلباتك وأرباحك محفوظة. تواصل مع دعم Kinan لإعادة تشغيله.';

  @override
  String get bannerSuspended => 'متجرك موقوف';

  @override
  String get bannerSuspendedBody => 'منتجاتك مخفية عن المشترين. تواصل مع دعم Kinan للتفاصيل.';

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
    return 'ملاحظة Kinan: $note';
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
  String get kinanCatalogue => 'كتالوج Kinan · Kinan تشحنه';

  @override
  String get productsEmpty => 'لا توجد منتجات بعد';

  @override
  String get productsEmptyFiltered => 'لا شيء في هذه القائمة';

  @override
  String get productsReviewNote =>
      'تراجع Kinan المنتجات الجديدة وأي تغيير في العناوين أو الأوصاف أو الصور قبل أن يراها المشترون. تغييرات الأسعار تظهر فوراً.';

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
  String get ordersPrivacy => 'أسماء المشترين وعناوينهم تبقى خاصة. Kinan يتولى التوصيل إلى المشتري.';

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
  String get flowInProgressBody => 'طلبت سحباً و Kinan يرسله';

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
  String get yourShopInKinan => 'متجرك في متجر Kinan';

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
  String get removeAllCancelledConfirm => 'إزالة كل الطلبات الملغاة من قائمتك؟ يحتفظ Kinan بسجلاتها، لكنها لن تظهر هنا.';

  @override
  String removedCount(int count) {
    return 'أُزيلت $count من قائمتك';
  }

  @override
  String get statementTitle => 'كشف الحساب';

  @override
  String get statementBody => 'ملف PDF بمبيعاتك وعمولة Kinan والمبالغ المستردة والسحوبات خلال فترة، مع رصيدك.';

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
  String get kinanPrice => 'سعر Kinan';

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
    return 'الهامش قبل عمولة Kinan ($pct٪ من الربح). التكلفة محسوبة على ¥$rate = 1 $currency.';
  }

  @override
  String get everyOptionNeedsPrice => 'كل خيار يحتاج سعراً.';

  @override
  String priceAboveKinan(String price) {
    return 'يجب أن يكون السعر أعلى من سعر Kinan ($price)';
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
  String get kinanCatalogTitle => 'كتالوج Kinan';

  @override
  String catalogIntro(int count) {
    return '$count منتجًا جاهزًا للبيع. تدفع سعر Kinan فقط عندما يشتري العميل؛ ربحك هو سعرك − سعر Kinan − عمولة Kinan. يُضاف التوصيل عند الدفع.';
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
    return '*قبل عمولة Kinan: $pct٪ من هذا الربح.';
  }

  @override
  String deliveryToCustomer(int days) {
    return 'التوصيل إلى العميل: حوالي $days يومًا.';
  }

  @override
  String get addManually => 'إضافة منتج يدوياً';

  @override
  String get editProduct => 'تعديل المنتج';

  @override
  String get shopNotActiveForProducts => 'يجب اعتماد متجرك قبل إضافة المنتجات.';

  @override
  String get photoLinkHttps => 'يجب أن تبدأ روابط الصور بـ https://';

  @override
  String get upToSixPhotos => 'حتى 6 صور';

  @override
  String get enterTitle => 'أدخل عنوان المنتج';

  @override
  String get addOnePhoto => 'أضف صورة واحدة على الأقل';

  @override
  String get chooseCategory => 'اختر الفئة';

  @override
  String get invalidWeight => 'وزن غير صالح';

  @override
  String enterPriceFor(String name) {
    return 'أدخل سعرًا لـ $name';
  }

  @override
  String optionNumber(int n) {
    return 'الخيار $n';
  }

  @override
  String get nameEveryOption => 'أعطِ كل خيار اسمًا (مثل المقاس أو اللون)';

  @override
  String get invalidStock => 'مخزون غير صالح';

  @override
  String get invalidCost => 'تكلفة غير صالحة';

  @override
  String get sentForReview => 'أُرسل إلى Kinan للمراجعة';

  @override
  String get saved => 'تم الحفظ';

  @override
  String aliexpressShipsDirect(String days, String currency) {
    return 'يُشحن مباشرة من علي إكسبرس إلى العميل (حوالي $days يومًا). التكلفة بعملة $currency.';
  }

  @override
  String get taobaoShipsWarehouse => 'يُشحن إلى مستودع Kinan في الصين، ويُفحص، ثم يُرسل إلى العميل مع باقي منتجاته. التكلفة باليوان (¥).';

  @override
  String get whereFrom => 'من أين يأتي المنتج؟';

  @override
  String get taobao => 'تاوباو';

  @override
  String get supplierPlatform => 'منصة المورد';

  @override
  String get aliexpress => 'علي إكسبرس';

  @override
  String get aliexpressLink => 'رابط علي إكسبرس';

  @override
  String get taobaoLink => 'رابط تاوباو / تيمول';

  @override
  String get supplierLink => 'رابط المورد';

  @override
  String get pasteProductLink => 'الصق رابط المنتج أو نص المشاركة';

  @override
  String get onlyKinanSeesLink => 'لا يرى هذا إلا Kinan — نستخدمه لشراء المنتج عند بيعه.';

  @override
  String get titleForCustomers => 'العنوان (يظهر للعملاء)';

  @override
  String get photos => 'الصور';

  @override
  String get photosHint => 'حتى 6 صور. استخدم صورك أو صوراً يحق لك استخدامها.';

  @override
  String get noPhotosYet => 'لا توجد صور بعد';

  @override
  String get removePhoto => 'إزالة الصورة';

  @override
  String get photoLinkHint => 'رابط صورة https://…';

  @override
  String get addPhotoLink => 'أضف الصورة';

  @override
  String get photoRights => 'أضف رابط صورة (https). إضافة الصور من الهاتف متاحة على الموقع حاليًا.';

  @override
  String get optionsAndPrices => 'الخيارات والأسعار';

  @override
  String get optionsHint => 'سطر لكل مقاس أو لون. التكلفة اختيارية وخاصة — تساعد Kinan على مراجعة هامش ربحك.';

  @override
  String get addOption => '+ إضافة خيار';

  @override
  String get category => 'الفئة';

  @override
  String get choose => 'اختر…';

  @override
  String get weightPerItem => 'وزن القطعة (كغ)';

  @override
  String get weightHint => 'يُستخدم لحساب الشحن. اتركه فارغاً ليُحسب 0.5 كغ.';

  @override
  String get description => 'الوصف';

  @override
  String get searchKeywords => 'كلمات البحث';

  @override
  String get keywordsHint => 'افصل بينها بفواصل. العملاء الذين يبحثون بهذه الكلمات يجدون منتجك.';

  @override
  String get arabicTitleDescription => 'العنوان والوصف بالعربية (اختياري)';

  @override
  String get arabicHint => 'اتركه فارغاً وتترجم Kinan منتجك إلى العربية تلقائياً، أو اكتبه بنفسك لأفضل نتيجة.';

  @override
  String get arabicTitle => 'العنوان بالعربية';

  @override
  String get arabicDescription => 'الوصف بالعربية';

  @override
  String get submitForReview => 'إرسال للمراجعة';

  @override
  String get kinanReviewsNew => 'تراجع Kinan المنتجات الجديدة قبل أن يراها العملاء.';

  @override
  String get cost => 'التكلفة';

  @override
  String get option => 'الخيار';

  @override
  String get optional => '(اختياري)';

  @override
  String get optionHint => 'مثل أسود / XL';

  @override
  String get removeOption => 'حذف الخيار';

  @override
  String get price => 'السعر';

  @override
  String get optShort => 'اختياري';

  @override
  String get editDetails => 'تعديل العنوان والوصف والصور';

  @override
  String get slAwaitingPayment => 'بانتظار الدفع';

  @override
  String get slPaid => 'مدفوع';

  @override
  String get slPreparingYourOrder => 'تجهيز طلبك';

  @override
  String get slQualityCheck => 'فحص الجودة';

  @override
  String get slReadyToShip => 'جاهز للشحن';

  @override
  String get slShipped => 'تم الشحن';

  @override
  String get slDelivered => 'تم التوصيل';

  @override
  String get slCancelled => 'ملغى';

  @override
  String get slRefunded => 'تم الاسترداد';

  @override
  String get slNeedsAttention => 'يحتاج متابعة';

  @override
  String get slKinanIsOrderingIt => 'Kinan تطلبه الآن';

  @override
  String get slOrderedByKinan => 'طلبته Kinan';

  @override
  String get slBeingPrepared => 'قيد التجهيز';

  @override
  String get slShippedToTheCustomer => 'شُحن إلى الزبون';

  @override
  String get slKinanIsReplacingTheSupplierOrder => 'Kinan تستبدل طلب المورد';

  @override
  String get slToBuyManuallyFromTheSupplier => 'ستشتريه Kinan من المورد';

  @override
  String get slBoughtWaitingForSupplierShipment => 'تم الشراء — بانتظار شحن المورد';

  @override
  String get slSubmitting => 'قيد الإرسال';

  @override
  String get slBeingCreated => 'قيد الإنشاء';

  @override
  String get slAwaitingSellerPayment => 'بانتظار دفع البائع';

  @override
  String get slPaidAwaitingSupplierShipment => 'مدفوع، بانتظار شحن المورد';

  @override
  String get slShippedToWarehouse => 'شُحن إلى المستودع';

  @override
  String get slClosed => 'مغلق';

  @override
  String get slCreationFailed => 'تعذّر الإنشاء';

  @override
  String get slToOrderOnAliexpress => 'للطلب من علي إكسبرس';

  @override
  String get slOrderedPayItOnAliexpress => 'طُلب — ادفعه على علي إكسبرس';

  @override
  String get slPaidAliexpressPreparing => 'مدفوع — علي إكسبرس يجهّزه';

  @override
  String get slCancelledOnAliexpress => 'أُلغي على علي إكسبرس';

  @override
  String get slToOrderOnCj => 'للطلب من CJ';

  @override
  String get slCreatedOnCjWaitingForPayment => 'أُنشئ على CJ — بانتظار الدفع';

  @override
  String get slPaidCjIsPreparingIt => 'مدفوع — CJ تجهّزه';

  @override
  String get slCancelledOnCj => 'أُلغي على CJ';

  @override
  String get slToOrderOnBanggood => 'للطلب من Banggood';

  @override
  String get slCreatedOnBanggoodPayItOnBanggoodComApiorderlist => 'أُنشئ على Banggood — ادفعه على banggood.com ← ApiOrderList';

  @override
  String get slPaidBanggoodIsPreparingIt => 'مدفوع — Banggood تجهّزه';

  @override
  String get slCancelledOnBanggood => 'أُلغي على Banggood';

  @override
  String get slKinanIsHandlingIt => 'Kinan تتابعه';

  @override
  String get addProduct => 'إضافة منتج';

  @override
  String orderCost(String cost) {
    return 'التكلفة ¥$cost';
  }

  @override
  String get openKinanShop => 'متجر Kinan';

  @override
  String get continueWithGoogle => 'المتابعة باستخدام Google';

  @override
  String get googleWaiting => 'أكمل الدخول عبر Google في المتصفح، وستعود إلى هنا تلقائيًا.';

  @override
  String get orEmail => 'أو بالبريد الإلكتروني وكلمة المرور';

  @override
  String get googleExpired => 'انتهت صلاحية رابط الدخول. حاول مرة أخرى.';

  @override
  String get googleNoSeller => 'لا يوجد حساب بائع لحساب Google هذا بعد. افتح متجرًا من الموقع أولًا.';

  @override
  String kinanCommissionLine(String pct, String amount) {
    return 'عمولة Kinan ($pct%): $amount';
  }

  @override
  String get netProfitLabel => 'صافي ربحك لكل قطعة (تقدير)';

  @override
  String get navMore => 'المزيد';

  @override
  String get orderPrivacyNote => 'عنوان المستودع فقط — لا نشارك معك اسم المشتري ولا عنوانه. طرود المورّد تُرسل إلى مستودع Kinan.';

  @override
  String get addFromLink => 'الإضافة من رابط منتج';

  @override
  String get productLink => 'رابط المنتج';

  @override
  String get linkSuppliers => 'Kinan أو Taobao أو Tmall أو AliExpress أو CJdropshipping أو Banggood أو صفحة متجر آخر.';

  @override
  String get getProductDetails => 'جلب بيانات المنتج';

  @override
  String get pasteValidLink => 'الصق رابط منتج صالحًا.';

  @override
  String get pasteKinanProductPage => 'الصق رابط صفحة منتج من kinan.shop.';

  @override
  String get kinanNotForResale => 'هذا المنتج من Kinan غير متاح لإعادة البيع.';

  @override
  String get supplierImportOff => 'الاستيراد من الموردين غير مفعّل لهذا الحساب.';

  @override
  String get supplierUnavailable => 'اتصال المورد غير متاح.';

  @override
  String get alreadyHaveProduct => 'لديك هذا المنتج مسبقاً — جارٍ فتحه';

  @override
  String get sourcePrice => 'السعر في الموقع الأصلي';

  @override
  String get continueManually => 'متابعة المراجعة اليدوية';

  @override
  String get searchToAdd => 'أو ابحث عن منتجات لإضافتها';

  @override
  String get searchToAddHint => 'كلمات البحث، مثال: مصباح مكتب';

  @override
  String get editBeforePublishing => 'عدّل قبل النشر';

  @override
  String shipsFromWarehouse(String name) {
    return 'يُشحن من مستودع $name';
  }

  @override
  String get clearTitleHint => 'اكتب عنواناً واضحاً. عناوين المورد غالباً بالصينية ومليئة بالكلمات المفتاحية.';

  @override
  String get noSupplierPhotos => 'هذا المنتج من كتالوج المورد العام، فلا يمكن استخدام صوره. أضف صورك — لن يرى المشترون المنتج بدونها.';

  @override
  String get ownPhotoLinks => 'صورك الخاصة (رابط https في كل سطر، تظهر أولاً)';

  @override
  String get ownPhotosConfirm => 'أملك هذه الصور أو لديّ إذن باستخدامها.';

  @override
  String get confirmPhotoRights => 'أكّد أنك تملك الصور، أو احذفها.';

  @override
  String get addOwnPhoto => 'أضف صورة واحدة على الأقل من صورك لهذا المنتج.';

  @override
  String get marginLabel => 'الهامش';

  @override
  String get uploadSpreadsheet => 'رفع ملف جدول';

  @override
  String get csvIntro => 'منتجات كثيرة دفعة واحدة من Excel أو Google Sheets (بصيغة CSV).';

  @override
  String get csvColumns =>
      'الأعمدة: title وprice وstock وoption وcost_cny وcategory وweight_kg وsource_link وimage_urls وdescription. الصفوف ذات العنوان نفسه تصبح منتجاً واحداً بخيارات. اترك السعر فارغاً لتطبيق هامشك على cost_cny.';

  @override
  String get csvTemplate => 'تحميل النموذج';

  @override
  String get csvChoose => 'اختر ملف CSV';

  @override
  String get csvNoRows => 'لم نجد أي صفوف. تأكد من أن السطر الأول يحتوي على أسماء الأعمدة.';

  @override
  String csvTooMany(String max) {
    return 'حتى $max صف في المرة الواحدة. قسّم الملف وارفع أجزاءه واحداً تلو الآخر.';
  }

  @override
  String get csvNotText => 'تعذّرت قراءة هذا الملف. احفظ الجدول بصيغة CSV (UTF-8) وبحجم لا يتجاوز 2 ميغابايت ثم اختره من جديد.';

  @override
  String csvFound(String name, String rows, String products) {
    return '$name: الصفوف: $rows، المنتجات: $products';
  }

  @override
  String get csvUnsure => 'لم يصل رد، وقد تكون بعض المنتجات أُضيفت. راجع منتجاتك قبل رفع الملف مرة أخرى.';

  @override
  String csvCreated(String count) {
    return 'منتجات أُرسلت للمراجعة: $count';
  }

  @override
  String csvFailed(String count) {
    return 'منتجات بها مشاكل: $count';
  }

  @override
  String csvRow(String row, String title, String error) {
    return 'الصف $row، $title: $error';
  }

  @override
  String get linkBandTitle => 'إضافة منتج';

  @override
  String get linkBandBody => 'الصق رابطاً لتعبّئ Kinan الصور والتفاصيل نيابةً عنك.';
}
