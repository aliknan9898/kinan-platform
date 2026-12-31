// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'Kinan Shop';

  @override
  String get homeGuestGreeting => 'تصفّح بحرية — لا حاجة إلى حساب.';

  @override
  String homeSignedInGreeting(String name) {
    return 'مسجّل الدخول باسم $name';
  }

  @override
  String get homeExpired =>
      'انتهت جلستك. سجّل الدخول مجددًا عند الدفع — يمكنك متابعة التصفح.';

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
  String get deleteRemovedProfile =>
      'ملفك الشخصي: الاسم والبريد الإلكتروني ورقم الهاتف';

  @override
  String get deleteRemovedAddresses => 'عناوين التوصيل المحفوظة';

  @override
  String get deleteRemovedSignIn =>
      'جلسات تسجيل الدخول والربط مع Apple أو Google';

  @override
  String get deleteRemovedCards => 'بطاقات الدفع المحفوظة';

  @override
  String get deleteRemovedOther =>
      'قائمة الأمنيات والسلة وإعدادات الإشعارات، وكل ما يحفظه التطبيق على هذا الهاتف';

  @override
  String get deleteRemovedReviews =>
      'تبقى التقييمات التي كتبتها على المنتجات باسم «عميل Kinan»';

  @override
  String get deleteKeptHeading => 'يُحتفظ به لأن القانون البريطاني يفرضه';

  @override
  String get deleteKeptBody =>
      'تُحفظ سجلات الطلبات المكتملة والمدفوعات — ومنها بيانات التوصيل في تلك الطلبات — للمدة التي يفرضها قانون الضرائب والمحاسبة في المملكة المتحدة (عادةً 6 سنوات). لا تعود مرتبطة بحساب يمكنك الدخول إليه، وتُستخدم فقط للوفاء بالالتزامات القانونية مثل سجلات HMRC والمبالغ المستردة ومنع الاحتيال.';

  @override
  String get deleteChecking => 'جارٍ التحقق من حسابك…';

  @override
  String get deleteCheckFailed =>
      'تعذّر التحقق من حسابك. تحقّق من الاتصال وحاول مجددًا.';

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
  String get deleteBlockedReturns =>
      'لديك طلب إرجاع مفتوح. يمكنك حذف الحساب بعد انتهائه.';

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
  String get deleteReauthHelp =>
      'لتأكيد هويتك، سجّل الدخول مجددًا بالطريقة التي تستخدمها في Kinan.';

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
  String get deleteSessionEnded =>
      'تم تسجيل خروجك. إن كان حسابك لا يزال موجودًا، سجّل الدخول وحاول مجددًا.';

  @override
  String get deleteErrWrongPassword => 'كلمة المرور غير صحيحة.';

  @override
  String get deleteErrReauth => 'يرجى تأكيد هويتك مجددًا ثم حذف الحساب.';

  @override
  String get deleteErrMismatch =>
      'تسجيل الدخول هذا لحساب آخر. استخدم الحساب المسجّل به حاليًا.';

  @override
  String get deleteErrNotAllowed =>
      'لا يمكن حذف هذا الحساب من التطبيق. يرجى التواصل مع الدعم.';

  @override
  String get deleteErrNotSignedIn => 'سجّل الدخول لحذف حسابك.';

  @override
  String get deleteErrFailed =>
      'تعذّر الوصول إلى Kinan. ربما لم يُحذف حسابك — حاول مجددًا.';

  @override
  String get deleteWebLink =>
      'يمكنك أيضًا حذف حسابك من موقع kinan.shop (الحساب ← حذف الحساب).';

  @override
  String get linkSignInTitle => 'سجّل الدخول لعرض هذه الصفحة';

  @override
  String get linkSignInBody =>
      'هذه الصفحة خاصة بطلباتك. سجّل الدخول بالحساب الذي أجرى الطلب وستُفتح تلقائيًا.';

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
  String get notificationView => 'عرض';

  @override
  String get errorNetwork => 'لا يوجد اتصال. تحقق من الإنترنت وحاول مجدداً.';

  @override
  String get errorGeneric => 'حدث خطأ ما. يرجى المحاولة مرة أخرى.';

  @override
  String get ddpIncluded => 'شامل الرسوم والضرائب';

  @override
  String get qtyLess => 'تقليل';

  @override
  String get qtyMore => 'زيادة';

  @override
  String get navHome => 'الرئيسية';

  @override
  String get navSearch => 'بحث';

  @override
  String get navCart => 'السلة';

  @override
  String get navCategories => 'الفئات';

  @override
  String get navAccount => 'حسابي';

  @override
  String get homeFeatured => 'الأكثر رواجاً';

  @override
  String get homeEmpty => 'منتجات جديدة في الطريق.';

  @override
  String get homeTrust =>
      'السعر الذي تراه هو ما تدفعه: الرسوم الجمركية وضريبة القيمة المضافة مشمولة، ولا شيء إضافي عند الاستلام.';

  @override
  String get searchHint => 'ابحث عن منتجات أو متاجر';

  @override
  String get searchStart => 'ابحث في كتالوج Kinan كاملاً.';

  @override
  String searchNoResults(String query) {
    return 'لا توجد نتائج لـ «$query»';
  }

  @override
  String get productNotAvailable => 'غير متاح للتوصيل إلى بلدك.';

  @override
  String get productOutOfStock => 'غير متوفر';

  @override
  String get productChooseOption => 'اختر خياراً';

  @override
  String get addToCart => 'أضف إلى السلة';

  @override
  String get addedToCart => 'أُضيف إلى سلتك';

  @override
  String get viewCart => 'عرض السلة';

  @override
  String get productDescription => 'الوصف';

  @override
  String productSoldBy(String shop) {
    return 'يبيعه $shop';
  }

  @override
  String deliveryBusinessDays(int min, int max) {
    return 'التوصيل خلال $min–$max يوم عمل';
  }

  @override
  String deliveryCalendarDays(int min, int max) {
    return 'التوصيل خلال $min–$max يوماً';
  }

  @override
  String get returns14 => 'إرجاع خلال 14 يوماً';

  @override
  String get securePayment => 'دفع آمن عبر Apple Pay أو Google Pay أو البطاقة';

  @override
  String get cartTitle => 'السلة';

  @override
  String get cartEmpty => 'سلتك فارغة.';

  @override
  String get cartStartShopping => 'ابدأ التسوق';

  @override
  String get cartRemove => 'إزالة';

  @override
  String get cartSubtotal => 'المجموع الفرعي';

  @override
  String get cartSubtotalNote => 'يُؤكَّد التوصيل والإجمالي النهائي عند الدفع.';

  @override
  String get cartCheckout => 'إتمام الشراء';

  @override
  String get cartSyncPending =>
      'محفوظة على هذا الهاتف، وستُزامَن مع حسابك عند عودة الاتصال.';

  @override
  String get checkoutTitle => 'إتمام الشراء';

  @override
  String get checkoutAddress => 'عنوان التوصيل';

  @override
  String get fieldName => 'الاسم الكامل';

  @override
  String get fieldPhone => 'الهاتف (لشركة التوصيل)';

  @override
  String get fieldCountry => 'الدولة';

  @override
  String get fieldCity => 'المدينة';

  @override
  String get fieldLine1 => 'العنوان - السطر 1';

  @override
  String get fieldLine2 => 'العنوان - السطر 2 (اختياري)';

  @override
  String get fieldPostcode => 'الرمز البريدي';

  @override
  String get fieldRequired => 'مطلوب';

  @override
  String get checkoutDelivery => 'التوصيل';

  @override
  String get checkoutDeliveryFree => 'مجاني';

  @override
  String get checkoutEstimating => 'جارٍ حساب التوصيل…';

  @override
  String get checkoutTotalNote =>
      'تُخصم من بطاقتك قيمة الطلب الظاهرة في نافذة الدفع.';

  @override
  String get checkoutPay => 'تأكيد الطلب والدفع';

  @override
  String get checkoutPaid => 'تم استلام الدفع. شكراً لك!';

  @override
  String get checkoutProcessing => 'يجري تأكيد الدفع، وسيتحدّث طلبك قريباً.';

  @override
  String get checkoutCancelled =>
      'أُلغي الدفع. طلبك محفوظ ويمكنك الدفع من صفحة طلباتك.';

  @override
  String get checkoutFailed => 'لم تتم عملية الدفع، ولم يُخصم أي مبلغ.';

  @override
  String get checkoutUnavailable =>
      'الدفع بالبطاقة غير متاح الآن. طلبك محفوظ ويمكنك الدفع من صفحة طلباتك.';

  @override
  String get signInTitle => 'سجّل الدخول للمتابعة';

  @override
  String get signInSubtitle => 'تتبّع طلباتك وأدر المرتجعات وأتمم الشراء.';

  @override
  String get signInApple => 'المتابعة باستخدام Apple';

  @override
  String get signInGoogle => 'المتابعة باستخدام Google';

  @override
  String get signInEmail => 'المتابعة بالبريد الإلكتروني';

  @override
  String get fieldEmail => 'البريد الإلكتروني';

  @override
  String get fieldPassword => 'كلمة المرور';

  @override
  String get signInSubmit => 'تسجيل الدخول';

  @override
  String get registerSubmit => 'إنشاء حساب';

  @override
  String get signInShowRegister => 'جديد في Kinan؟ أنشئ حساباً';

  @override
  String get signInShowLogin => 'لديك حساب؟ سجّل الدخول';

  @override
  String get signInFailed => 'فشل تسجيل الدخول. حاول مرة أخرى.';

  @override
  String get signInWrongPassword =>
      'البريد الإلكتروني أو كلمة المرور غير صحيحة.';

  @override
  String get signInPasswordRule => '8 أحرف على الأقل';

  @override
  String get ordersTitle => 'الطلبات';

  @override
  String get ordersEmpty => 'لا توجد طلبات بعد.';

  @override
  String orderItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count منتج',
      many: '$count منتجاً',
      few: '$count منتجات',
      two: 'منتجان',
      one: 'منتج واحد',
    );
    return '$_temp0';
  }

  @override
  String get statusPendingPayment => 'بانتظار الدفع';

  @override
  String get statusPaid => 'مدفوع';

  @override
  String get statusProcessing => 'قيد التجهيز';

  @override
  String get statusShipped => 'في الطريق';

  @override
  String get statusDelivered => 'تم التوصيل';

  @override
  String get statusCancelled => 'ملغى';

  @override
  String get statusRefunded => 'مسترد';

  @override
  String get statusAttention => 'يحتاج متابعة';

  @override
  String get orderPayNow => 'ادفع الآن';

  @override
  String get orderConsolidationTitle => 'تُجمع طرودك في شحنة واحدة';

  @override
  String orderParcelsArrived(int arrived, int expected) {
    return '$arrived من $expected طرود في مستودعنا';
  }

  @override
  String get consCollecting => 'نجمع طرودك';

  @override
  String get consWaiting => 'بانتظار الطرود';

  @override
  String get consReady => 'تُعبَّأ في طرد واحد';

  @override
  String get consDispatched => 'شُحنت إليك';

  @override
  String get consOnHold => 'معلّقة، يراجعها فريقنا';

  @override
  String get orderShipments => 'تتبّع الطرود';

  @override
  String get orderNoTrackingYet => 'يظهر التتبّع هنا فور شحن طردك.';

  @override
  String get orderOpenCarrier => 'فتح صفحة شركة الشحن';

  @override
  String get orderReturn => 'إرجاع أو الإبلاغ عن مشكلة';

  @override
  String get returnsTitle => 'المرتجعات';

  @override
  String get returnsEmpty => 'لا توجد مرتجعات.';

  @override
  String get returnTypeDamaged => 'تالف أو معيب';

  @override
  String get returnTypeChangeOfMind => 'غيّرت رأيي';

  @override
  String get returnEvidence => 'صور أو فيديو قصير';

  @override
  String get returnEvidenceHint =>
      'مطلوبة للمنتجات التالفة أو المعيبة. حتى 6 ملفات.';

  @override
  String get returnAddFromLibrary => 'اختر من المعرض';

  @override
  String get returnTakePhoto => 'التقط صورة';

  @override
  String get returnNote => 'أخبرنا بما حدث (اختياري)';

  @override
  String get returnSubmit => 'إرسال الطلب';

  @override
  String returnSubmitted(String code) {
    return 'تم إرسال الطلب $code. سنرد خلال يومي عمل.';
  }

  @override
  String get returnUploading => 'جارٍ الرفع…';

  @override
  String get returnErrNoEvidence => 'أضف صورة أو فيديو واحداً على الأقل للضرر.';

  @override
  String get returnErrTooMany => 'حتى 6 ملفات فقط.';

  @override
  String get returnErrTooLarge =>
      'أحد الملفات كبير جداً (الصور حتى 10 ميغابايت والفيديو حتى 50 ميغابايت).';

  @override
  String get returnErrUnsupported => 'نوع الملف غير مدعوم.';

  @override
  String get returnStatusUnderReview => 'قيد المراجعة';

  @override
  String get returnStatusOffered => 'العرض جاهز';

  @override
  String get returnStatusApproved => 'مقبول';

  @override
  String get returnStatusAwaiting => 'بانتظار المنتج';

  @override
  String get returnStatusRefunded => 'مسترد';

  @override
  String get returnStatusResolved => 'مُغلق';

  @override
  String get returnStatusRejected => 'غير مقبول';

  @override
  String get accountGuestBody => 'سجّل الدخول لعرض طلباتك ومرتجعاتك.';

  @override
  String get accountSignIn => 'تسجيل الدخول';

  @override
  String get accountOrders => 'الطلبات';

  @override
  String get accountReturns => 'المرتجعات';

  @override
  String get accountCurrency => 'العملة';

  @override
  String get accountCurrencyAuto => 'تلقائي';

  @override
  String get navShop => 'المتجر';

  @override
  String get navOrders => 'الطلبات';

  @override
  String get allProducts => 'كل المنتجات';

  @override
  String get apply => 'تطبيق';

  @override
  String get backToShop => 'العودة إلى المتجر';

  @override
  String campaignSoon(int pct) {
    return 'يبدأ قريبًا · خصومات حتى $pct٪';
  }

  @override
  String campaignUpTo(int pct) {
    return 'خصومات حتى $pct٪ · عروض جديدة كل يوم';
  }

  @override
  String get cardDays => 'أيام';

  @override
  String get cardDelivery => 'التوصيل';

  @override
  String get changeCountry => 'تغيير البلد';

  @override
  String get chipAll => 'الكل';

  @override
  String get clearSearch => 'مسح';

  @override
  String get collectionEnded => 'انتهت هذه المجموعة';

  @override
  String get collectionEndedBody => 'تصفّح باقي منتجات المتجر.';

  @override
  String countryChanged(String name) {
    return 'بلد التوصيل: $name';
  }

  @override
  String get countryConfirm => 'تأكيد بلد التوصيل';

  @override
  String get countryFoot => 'يمكنك تغيير البلد في أي وقت';

  @override
  String get countryNoMatch => 'لا يوجد بلد يطابق البحث';

  @override
  String get countrySearch => 'ابحث عن بلد';

  @override
  String get countrySub => 'نعرض المنتجات المتاحة للشحن إلى بلدك';

  @override
  String get countrySuggested => 'مقترح';

  @override
  String get countryTitle => 'أين تريد استلام طلبك؟';

  @override
  String get dealLabel => 'عرض';

  @override
  String get dealsDaily => 'عروض جديدة كل يوم عند منتصف الليل';

  @override
  String get dealsFailed => 'تعذّر تحميل عروض اليوم';

  @override
  String get deliverTo => 'التوصيل إلى';

  @override
  String get deliveryCountry => 'بلد التوصيل';

  @override
  String get departmentFast => 'توصيل سريع في أوروبا وبريطانيا';

  @override
  String get departmentLine =>
      'منتجات رائجة تُشحن بسرعة من مستودعات أوروبا وبريطانيا.';

  @override
  String get endsIn => 'ينتهي خلال';

  @override
  String get loadingMore => 'جارٍ تحميل منتجات أخرى…';

  @override
  String maxPrice(String symbol) {
    return 'أقصى $symbol';
  }

  @override
  String minPrice(String symbol) {
    return 'أدنى $symbol';
  }

  @override
  String get newProductsSoon => 'منتجات جديدة في الطريق';

  @override
  String get newProductsSoonBody =>
      'البائعون يضيفون منتجاتهم الأولى. عُد قريباً.';

  @override
  String get noDeals => 'لا توجد عروض حالياً';

  @override
  String get noProductsCountry =>
      'لا توجد منتجات متاحة للشحن إلى هذا البلد حاليًا';

  @override
  String get noProductsMatch => 'لا توجد منتجات مطابقة';

  @override
  String get noProductsMatchBody => 'جرّب كلمة أو نطاق سعر مختلفًا.';

  @override
  String get noShops => 'لا توجد متاجر بعد';

  @override
  String get noShopsBody => 'البائعون يجهّزون متاجرهم. عُد قريباً.';

  @override
  String get priceCalculatingShipping => 'جارٍ حساب الشحن…';

  @override
  String get priceInclShipping => 'شامل الشحن';

  @override
  String get pricePlusShipping => '+ الشحن';

  @override
  String get priceProductOnly => 'سعر المنتج دون الشحن';

  @override
  String productCount(int count) {
    return '$count منتج';
  }

  @override
  String get productsLoadFailed => 'تعذّر تحميل المنتجات';

  @override
  String get productsTitle => 'المنتجات';

  @override
  String get productsWord => 'منتج';

  @override
  String get regionAmericas => 'أمريكا الشمالية';

  @override
  String get regionEurope => 'أوروبا';

  @override
  String get regionOceania => 'أوقيانوسيا';

  @override
  String get regionOther => 'دول أخرى';

  @override
  String resultsFor(String query) {
    return 'نتائج البحث عن «$query»';
  }

  @override
  String get returnPolicy => 'سياسة الإرجاع';

  @override
  String get searchAction => 'بحث';

  @override
  String get seeAll => 'عرض الكل';

  @override
  String get sellerCenter => 'مركز البائعين';

  @override
  String get share => 'مشاركة';

  @override
  String get shipsFromEurope => 'يُشحن من أوروبا';

  @override
  String get shipsFromUk => 'يُشحن من بريطانيا';

  @override
  String get shopByDepartment => 'تسوّق حسب القسم';

  @override
  String get shopTheSale => 'تسوّق التخفيضات';

  @override
  String get shopsIntro =>
      'بائعون مستقلون على Kinan. اجمع منتجات من أيٍّ منهم في سلة واحدة.';

  @override
  String get shopsTitle => 'المتاجر';

  @override
  String get sortLabel => 'الترتيب';

  @override
  String get sortNewest => 'الأحدث';

  @override
  String get sortPriceAsc => 'السعر: من الأقل للأعلى';

  @override
  String get sortPriceDesc => 'السعر: من الأعلى للأقل';

  @override
  String get themeDark => 'الوضع الليلي';

  @override
  String get themeLight => 'الوضع النهاري';

  @override
  String get todaysDeals => 'عروض اليوم';

  @override
  String get savedAdded => 'تم الحفظ، وسنخبرك إذا انخفض السعر';

  @override
  String get savedRemoved => 'أُزيل من المحفوظات';

  @override
  String get priceIncludingShipping => 'شامل الشحن';

  @override
  String get priceShippingIncluded => 'الشحن مشمول';

  @override
  String pieces(int count) {
    return '$count قطع';
  }

  @override
  String onlyLeft(int count) {
    return 'بقي $count فقط';
  }

  @override
  String get inStock => 'متوفر';

  @override
  String photoN(int n) {
    return 'صورة $n';
  }

  @override
  String get soldBy => 'يبيعه';

  @override
  String get todaysDealEndsIn => 'عرض اليوم · ينتهي خلال';

  @override
  String get optionLabel => 'الخيار';

  @override
  String get buyNow => 'اشترِ الآن';

  @override
  String get saveLabel => 'حفظ';

  @override
  String get savedLabel => 'تم الحفظ';

  @override
  String get defaultReturnPolicy =>
      'يُقبل الإرجاع فقط للمنتجات التي تصل تالفة أو مختلفة عن الوصف. تواصل مع دعم Kinan خلال 7 أيام من التوصيل مع الصور.';

  @override
  String get aboutProduct => 'عن هذا المنتج';

  @override
  String get arrives => 'يصل';

  @override
  String get shippingLabel => 'الشحن:';

  @override
  String get shippingPriced => 'يُحسب حسب عنوانك · مع رقم تتبع';

  @override
  String get deliveryLabel => 'التوصيل';

  @override
  String daysRange(String range) {
    return '$range يوماً';
  }

  @override
  String get trackingLabel => 'التتبع';

  @override
  String get trackingIncluded => 'مشمول';

  @override
  String get preparingOrder => 'تجهيز طلبك';

  @override
  String get shippingDirectNote =>
      'يُرسل هذا المنتج في طرد مستقل، لذلك قد يصل منفصلاً عن باقي منتجاتك.';

  @override
  String get shippingHubNote =>
      'نفحص كل منتج قبل شحنه إليك، وتحصل على رقم تتبع فور خروج طردك.';

  @override
  String get reviewsTitle => 'التقييمات';

  @override
  String get verifiedPurchase => 'شراء موثّق';

  @override
  String get similarProducts => 'منتجات مشابهة';

  @override
  String landedItemShipping(String item, String fee) {
    return 'المنتج $item + الشحن $fee';
  }

  @override
  String get arrivesInAbout => 'يصل خلال حوالي';

  @override
  String get shippingIncludedTitle => 'الشحن مشمول';

  @override
  String get dutiesMayApply =>
      'قد تفرض جمارك بلدك رسوماً أو ضريبة عند الاستلام.';

  @override
  String get taxesIncludedNote =>
      'الجمارك والضرائب لبلدك مشمولة في هذا السعر، ولا شيء إضافي عند الاستلام.';

  @override
  String get priceIncludes => 'السعر يشمل';

  @override
  String get importDuty => 'الجمارك';

  @override
  String get customsHandlingFee => 'رسم المناولة الجمركية';

  @override
  String get vatTax => 'الضريبة';

  @override
  String get nothingMoreOnDelivery => 'ولا شيء إضافي عند الاستلام.';

  @override
  String get chargesIncludedNote =>
      'الشحن ورسوم الاستيراد المعتمدة مشمولة في هذا السعر.';

  @override
  String euImportDutyNote(String fee) {
    return 'يشمل التوصيل رسوم الاستيراد الأوروبية ($fee)، ولا شيء إضافي عند الاستلام.';
  }

  @override
  String get mayArriveAfterChristmas => 'قد يصل بعد الكريسمس';

  @override
  String get arrivesBeforeChristmas => 'يصل قبل الكريسمس';

  @override
  String get orderBy => 'اطلب قبل';

  @override
  String cartItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count منتج',
      few: '$count منتجات',
      two: 'منتجان',
      one: 'منتج واحد',
    );
    return '$_temp0';
  }

  @override
  String cartShippingTo(String country) {
    return 'الشحن إلى $country';
  }

  @override
  String get cartShippingLabel => 'الشحن';

  @override
  String get cartAtCheckout => 'عند الدفع';

  @override
  String get cartTotal => 'الإجمالي';

  @override
  String get cartPlusShipping => '+ الشحن';

  @override
  String get cartShippingIncluded => 'مشمول';

  @override
  String get cartDeliveryEstimates => 'مواعيد الوصول التقديرية';

  @override
  String get cartWarehouseDelivery => 'شحن المستودع';

  @override
  String get cartDirectDelivery => 'شحن مباشر';

  @override
  String get cartDeliveryUnknown => 'مدة التوصيل غير متاحة';

  @override
  String get cartKeepShopping => 'تابع التسوق';

  @override
  String get cartShipsSeparately => 'يُشحن منفصلاً';

  @override
  String get cartEmptyTitle => 'السلة فارغة';

  @override
  String get cartEmptyBody => 'تصفّح المنتجات الآن';

  @override
  String get cartBrowse => 'تصفّح المنتجات';

  @override
  String cartBlocked(String country) {
    return 'بعض المنتجات لا يمكن توصيلها إلى $country. احذفها أو غيّر البلد لإتمام الطلب.';
  }

  @override
  String get whyUnavailable => 'لا يمكن شحن هذا المنتج إلى هذا البلد.';

  @override
  String get whyOverLimit =>
      'التوصيل إلى هذا البلد يستغرق أطول من المدة التي نسمح بها.';

  @override
  String get whyPendingVerification =>
      'ما زلنا نتحقق من التوصيل إلى هذا البلد.';

  @override
  String get whyOutOfStock => 'هذا المنتج غير متوفر حاليًا.';

  @override
  String get whyMarketNotOpen => 'لا نبيع في هذا البلد بعد.';

  @override
  String get whyNotAvailable => 'هذا المنتج لم يعد متاحًا.';

  @override
  String get whyVariantNotFound => 'هذا الخيار لم يعد متاحًا.';

  @override
  String get signInToKinan => 'تسجيل الدخول إلى Kinan';

  @override
  String get createKinanAccount => 'أنشئ حسابك في Kinan';

  @override
  String get signInTab => 'تسجيل الدخول';

  @override
  String get createAccountTab => 'إنشاء حساب';

  @override
  String get forgotPassword => 'نسيت كلمة المرور؟';

  @override
  String get registerAgree => '8 أحرف على الأقل. بإنشاء الحساب فإنك توافق على';

  @override
  String get termsOfService => 'شروط الخدمة';

  @override
  String get andWord => 'و';

  @override
  String get privacyPolicy => 'سياسة الخصوصية';

  @override
  String get fieldNameShort => 'الاسم';

  @override
  String get signedInToast => 'تم تسجيل الدخول';

  @override
  String get welcomeToast => 'أهلاً بك في Kinan';

  @override
  String get orWithEmail => 'أو بالبريد الإلكتروني';

  @override
  String get acKinanCustomer => 'عميل Kinan';

  @override
  String get acKinanId => 'معرّف Kinan';

  @override
  String get acKinanIdCopied => 'تم نسخ معرّف Kinan';

  @override
  String get acYourOrders => 'طلباتك';

  @override
  String get acProfileSecurity => 'الملف الشخصي والأمان';

  @override
  String get acYourName => 'اسمك';

  @override
  String get acEmail => 'البريد الإلكتروني';

  @override
  String get acSaveName => 'حفظ الاسم';

  @override
  String get acChangePassword => 'تغيير كلمة المرور';

  @override
  String get acCurrentPassword => 'كلمة المرور الحالية';

  @override
  String get acNewPassword => 'كلمة المرور الجديدة';

  @override
  String get acPasswordHint =>
      '8 أحرف على الأقل. تبقى مسجلاً هنا، ويُسجَّل خروجك من الأجهزة الأخرى.';

  @override
  String get acPasswordChanged => 'تم تغيير كلمة المرور';

  @override
  String get acDeleteMyAccount => 'حذف حسابي';

  @override
  String get acDeliveryAddresses => 'عناوين التوصيل';

  @override
  String get acAddressesIntro =>
      'اختر إلى أين تُشحن طلباتك. الأسعار مع الشحن تتبع العنوان المختار.';

  @override
  String get acShippingHere => 'الشحن إلى هنا';

  @override
  String get acAddAddress => '+ أضف عنواناً';

  @override
  String get acNoAddress => 'لا يوجد عنوان بعد.';

  @override
  String get acRemoveAddress => 'حذف هذا العنوان؟';

  @override
  String get acShipsHereToast => 'ستُشحن الطلبات إلى هذا العنوان';

  @override
  String get acEditAddress => 'تعديل العنوان';

  @override
  String get acSaveAddress => 'حفظ العنوان';

  @override
  String get acAddressLabel => 'اسم لهذا العنوان (اختياري)';

  @override
  String get acAddressLabelHint => 'المنزل، العمل…';

  @override
  String get acEdit => 'تعديل';

  @override
  String get acLine1 => 'الشارع والرقم';

  @override
  String get acLine2 => 'الشقة أو المبنى (اختياري)';

  @override
  String get acState => 'المنطقة / المحافظة (اختياري)';

  @override
  String get acPostcode => 'الرمز البريدي';

  @override
  String get acSavedShops => 'المحفوظات والمتاجر';

  @override
  String get acShops => 'المتاجر';

  @override
  String get acAllShops => 'كل متاجر Kinan';

  @override
  String get acSavedItems => 'المحفوظات';

  @override
  String get acSavedItemsSub => 'نراسلك عند انخفاض السعر أو عودة المنتج';

  @override
  String get acPreferences => 'التفضيلات';

  @override
  String get acLanguage => 'اللغة';

  @override
  String get acLanguageSub => 'يستخدم التطبيق ورسائلنا الإلكترونية هذه اللغة.';

  @override
  String get acCurrency => 'العملة';

  @override
  String get acCurrencySub => 'تُعرض الأسعار ويتم الدفع بهذه العملة.';

  @override
  String get acAuto => 'تلقائي';

  @override
  String get acHelp => 'المساعدة والدعم';

  @override
  String get acTrackOrReturn => 'تتبع طلب أو اطلب إرجاعاً';

  @override
  String get acTrackOrReturnSub => 'افتح الطلب ثم اختر تتبع الطرد أو الإرجاع';

  @override
  String get acEmailSupport => 'راسل الدعم';

  @override
  String get acLegal => 'الشروط والخصوصية';

  @override
  String get acTermsSub => 'الطلبات والتوصيل والإرجاع والاسترداد';

  @override
  String get acPrivacySub => 'ما نحفظه عنك ولماذا';

  @override
  String get acLegalNotice => 'إشعار قانوني';

  @override
  String get acLegalNoticeSub => 'من يدير Kinan';

  @override
  String get acWantToSell => 'تريد البيع على Kinan؟';

  @override
  String get acOpenSellerCenter => 'افتح مركز البائعين';

  @override
  String get acSaved => 'تم الحفظ';

  @override
  String get acNothingSaved => 'لا توجد محفوظات بعد';

  @override
  String get acNothingSavedSub => 'اضغط حفظ على أي منتج ليظهر هنا.';

  @override
  String get acSavedIntro => 'نراسلك عندما ينخفض سعر أحدها أو يعود للتوفر.';

  @override
  String acPriceDropped(String price) {
    return 'انخفض السعر من $price';
  }

  @override
  String get acCancel => 'إلغاء';

  @override
  String get acBackToAccount => 'حسابي';

  @override
  String get ordYourOrders => 'طلباتك';

  @override
  String get ordEmptyTitle => 'لا توجد طلبات بعد';

  @override
  String get ordEmptyBody => 'عندما تطلب، يمكنك متابعة طلبك من هنا.';

  @override
  String get ordStartShopping => 'ابدأ التسوق';

  @override
  String get ordAwaitingPayment => 'هذا الطلب بانتظار الدفع.';

  @override
  String ordPlaced(String date) {
    return 'تاريخ الطلب $date';
  }

  @override
  String get ordDiscount => 'الخصم';

  @override
  String get ordDeliveryAddress => 'عنوان التوصيل';

  @override
  String get ordCancel => 'إلغاء الطلب';

  @override
  String get ordCancelConfirm =>
      'هل تريد إلغاء هذا الطلب؟ إذا كنت قد دفعت، فسيُعاد إليك المبلغ.';

  @override
  String get ordCancelled => 'تم إلغاء الطلب';

  @override
  String get ordKeep => 'الإبقاء على الطلب';

  @override
  String get journeyPaid => 'تم تأكيد الطلب';

  @override
  String get journeyPrep => 'جارٍ تجهيز طلبك';

  @override
  String get journeyCheck => 'فحص الجودة';

  @override
  String get journeyPacked => 'تم الفحص والتغليف';

  @override
  String get journeySent => 'تم الشحن — في الطريق إليك';

  @override
  String get journeyDirect => 'في الطريق إليك';

  @override
  String get parcelSeparate => 'طرد منفصل';

  @override
  String get parcelDelivery => 'التوصيل';

  @override
  String get parcelTrack => 'تتبع الطرد';

  @override
  String get orderHeld => 'مخزّن في مستودعنا';

  @override
  String get qcTitle => 'صور من مستودعنا';

  @override
  String get qcWait => 'تم طلب الفحص بالصور';

  @override
  String get qcAccept => 'كل شيء جيد — اشحنه';

  @override
  String get qcProblem => 'الإبلاغ عن مشكلة';

  @override
  String get deliveryIssue => 'الإبلاغ عن مشكلة في التوصيل';

  @override
  String get parcelLate => 'تأخر الطرد';

  @override
  String get parcelMissing => 'تم تسجيله كمُسلّم ولم أستلمه';

  @override
  String get parcelDamage => 'وصل الطرد تالفًا';

  @override
  String get parcelOther => 'مشكلة توصيل أخرى';

  @override
  String get parcelAll => 'الطلب بالكامل';

  @override
  String get orderChat => 'الرسائل';

  @override
  String get orderSupport => 'دعم Kinan';

  @override
  String get orderSend => 'إرسال';

  @override
  String get orderReview => 'اكتب تقييمًا';

  @override
  String get orderGallery => 'من المعرض';

  @override
  String get orderInvoice => 'الفاتورة (PDF)';

  @override
  String get orderSent => 'تم الإرسال';

  @override
  String get checkoutRegion => 'الولاية أو المحافظة (اختياري)';

  @override
  String get checkoutCoupon => 'رمز الخصم (اختياري)';

  @override
  String get ordersSelect => 'تحديد';

  @override
  String get ordersAll => 'تحديد الكل';

  @override
  String get ordersHide => 'حذف';

  @override
  String get ordersConfirm =>
      'حذف الطلبات المحددة من قائمتك؟ ستبقى إيصالاتك وسجلاتك محفوظة.';

  @override
  String get ordersHidden => 'تم الحذف من قائمتك';

  @override
  String get ordersStored => 'مخزّن';

  @override
  String get offlineBanner => 'أنت غير متصل بالإنترنت';

  @override
  String get guestTrack => 'تتبع الطلب';

  @override
  String get guestRef => 'مرجع الطلب';

  @override
  String get guestInvalid => 'أدخل مرجع الطلب وبريدك الإلكتروني.';

  @override
  String get guestNoParcel => 'لم يتم شحن أي طرد بعد.';

  @override
  String get guestHistory => 'سجل الطلب';

  @override
  String get photoSearch => 'البحث بالصورة';

  @override
  String get assistantTitle => 'مساعد التسوق';

  @override
  String get assistantIntro =>
      'مرحباً! أخبرني عمّا تبحث عنه، مثلاً «هدية لأمي بأقل من 30»، وسأجده لك في KINAN.';

  @override
  String get assistantHint => 'اكتب رسالة';

  @override
  String get assistantSend => 'إرسال';

  @override
  String get photoCamera => 'التقاط صورة';

  @override
  String get photoGallery => 'اختيار من المعرض';

  @override
  String get photoCameraUnavailable =>
      'الكاميرا غير متاحة على هذا الجهاز. اختر صورة من المعرض بدلاً من ذلك.';

  @override
  String get photoEmpty => 'لا توجد منتجات مطابقة';

  @override
  String get photoUnavailable => 'السعر غير متاح';

  @override
  String get photoDetails => 'عرض المنتج';

  @override
  String get reqTitle => 'طلب منتج';

  @override
  String get reqLink => 'رابط المنتج';

  @override
  String get reqName => 'اسم المنتج (اختياري)';

  @override
  String get reqPrice => 'السعر في الصفحة (¥)';

  @override
  String get reqQty => 'الكمية';

  @override
  String get reqVariant => 'المقاس أو اللون أو الخيار';

  @override
  String get reqNotes => 'ملاحظات لـ Kinan (اختياري)';

  @override
  String get reqList => 'طلباتك';

  @override
  String get reqEmpty => 'لا توجد طلبات بعد';

  @override
  String get reqWait => 'بانتظار سعر Kinan';

  @override
  String get reqReady => 'السعر جاهز';

  @override
  String get reqListed => 'متوفر الآن في المتجر';

  @override
  String get reqDeclined => 'غير متوفر';

  @override
  String get reqBuy => 'اشتر الآن';

  @override
  String get recentLabel => 'عمليات البحث الأخيرة';

  @override
  String get pairLabel => 'تُشترى معًا';

  @override
  String get footerCatalog => 'الكتالوج';

  @override
  String get footerAbout => 'عن Kinan';

  @override
  String get footerSeller => 'شروط البائع';

  @override
  String get pushChoice => 'الإشعارات';

  @override
  String get onboardingSkip => 'تخطٍّ';

  @override
  String get launchGoodMorning => 'صباح الخير';

  @override
  String get launchGoodAfternoon => 'مساء الخير';

  @override
  String get launchGoodEvening => 'مساء الخير';

  @override
  String get launchWait => 'لحظة، المتجر يجهز';

  @override
  String get onboardingNext => 'التالي';

  @override
  String get onboardingStart => 'ابدأ التسوق';

  @override
  String get onboardingDdpTitle => 'الرسوم مشمولة حيث يُشار إليها';

  @override
  String get onboardingDdpBody =>
      'المنتجات التي تحمل شارة DDP تعرض السعر الكامل عند الدفع — الضرائب والجمارك مشمولة، ولا رسوم عند التسليم.';

  @override
  String get onboardingCartTitle => 'سلة واحدة لعدة متاجر';

  @override
  String get onboardingCartBody =>
      'أضف منتجات من بائعين مختلفين وادفع مرة واحدة، ونحن نجمع شحنتك لك.';

  @override
  String get onboardingTrackTitle => 'تابع كل خطوة';

  @override
  String get onboardingTrackBody =>
      'تم الدفع، قيد التجهيز، تم الشحن، تم التسليم — تعرف دائمًا أين طلبك.';

  @override
  String onboardingProgress(int current, int total) {
    return 'الخطوة $current من $total';
  }

  @override
  String get signInGuestTrack => 'تتبّع طلبًا دون تسجيل الدخول';

  @override
  String get reportProduct => 'أبلغ عن هذا المنتج';

  @override
  String get aiConsentTitle => 'قبل استخدام الذكاء الاصطناعي';

  @override
  String get aiConsentBody =>
      'ليجد لك Kinan المنتجات، يرسل ما تكتبه هنا والصور التي تختارها إلى خدمات ذكاء اصطناعي: OpenAI أو Anthropic أو Google. لا تكتب بيانات شخصية. قد تخطئ إجابات الذكاء الاصطناعي.';

  @override
  String get aiConsentPrivacy => 'اقرأ سياسة الخصوصية';

  @override
  String get aiConsentAgree => 'أوافق وأتابع';

  @override
  String get aiNote =>
      'قد تخطئ إجابات الذكاء الاصطناعي. تُرسل الرسائل إلى OpenAI أو Anthropic أو Google.';

  @override
  String get weeklyOffers => 'العروض الأسبوعية في التطبيق';

  @override
  String get qaTitle => 'أسئلة وأجوبة';

  @override
  String get qaHint => 'اسأل عن المقاس أو الخامة أو التوصيل…';

  @override
  String get qaAsk => 'اسأل';

  @override
  String get qaNote =>
      'يجيب مساعد Kinan فوراً من تفاصيل المنتج، وإن لم يستطع تجيب Kinan قريباً.';

  @override
  String get qaByAssistant => 'أجاب مساعد Kinan';

  @override
  String get qaByKinan => 'أجابت Kinan';

  @override
  String get qaWaiting => 'بانتظار الإجابة';

  @override
  String get qaTooShort => 'اكتب سؤالك';

  @override
  String get emailCodeTitle => 'أكّد بريدك الإلكتروني';

  @override
  String get emailCodeSentTo => 'أرسلنا رمزاً إلى';

  @override
  String get emailCodeHint =>
      'الرمز صالح لمدة 10 دقائق. إذا لم تجد الرسالة، فابحث في البريد غير المرغوب فيه.';

  @override
  String get emailCodeAgain => 'إرسال رمز جديد';

  @override
  String get emailCodeNew => 'أرسلنا رمزاً جديداً';

  @override
  String get emailCodeOther => 'استخدام بريد آخر';

  @override
  String get storedNote =>
      'نحتفظ به ونشحنه في صندوق واحد مع طلباتك المخزّنة الأخرى.';

  @override
  String get storedShip => 'اشحن طلباتي المخزّنة الآن';

  @override
  String storedShipped(String count) {
    return 'طلبات مخزّنة ستُشحن معاً: $count';
  }

  @override
  String get homeHeroTitle => 'كل المتاجر في سلة واحدة';

  @override
  String get homeHeroBody =>
      'اطلب من بائعين مختلفين وادفع مرة واحدة. نجمع شحنتك وتتابع كل خطوة.';

  @override
  String get homeStart => 'ابدأ التسوق';

  @override
  String get homePriceTitle => 'اعرف تكلفة الشحن قبل الدفع';

  @override
  String get homePriceBody =>
      'المنتجات التي تحمل شارة DDP تشمل الضرائب والجمارك، ولا رسوم عند التسليم.';

  @override
  String get homeCartTitle => 'سلة واحدة لعدة متاجر';

  @override
  String get homeCartBody => 'ادفع مرة واحدة، ونحن نجمع شحنتك لك.';

  @override
  String get homeTrackTitle => 'تابع كل خطوة';

  @override
  String get homeTrackBody => 'من الدفع حتى باب منزلك.';

  @override
  String get savedUndo => 'تراجع';

  @override
  String get savedPriceDropped => 'انخفض سعرها';

  @override
  String savedCheaperBy(String amount) {
    return 'انخفض $amount منذ حفظته';
  }

  @override
  String get savedEmailWhenBack => 'نراسلك عند توفّره';

  @override
  String get savedRemoveLabel => 'إزالة من المحفوظات';
}
