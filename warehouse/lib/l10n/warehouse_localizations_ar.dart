// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'warehouse_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class WarehouseLocalizationsAr extends WarehouseLocalizations {
  WarehouseLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'Kinan Warehouse';

  @override
  String get brandName => 'المستودع · الصين';

  @override
  String get configError => 'نسخة Kinan Warehouse هذه مبنية لخادم آخر. ثبّت التطبيق الرسمي.';

  @override
  String get footer => '© 2026 KINAN COMMERCE LTD. جميع الحقوق محفوظة. رقم الشركة 17613327.';

  @override
  String get signInTitle => 'تسجيل الدخول إلى المستودع';

  @override
  String get signInHint => 'لموظفي المستودع وإدارة Kinan.';

  @override
  String get continueWithGoogle => 'المتابعة باستخدام Google';

  @override
  String get googleOwner => 'الدخول عبر Google لمالك المنصة. الموظفون يستخدمون البريد وكلمة المرور.';

  @override
  String get googleWaiting => 'أكمل الدخول عبر Google في المتصفح ثم عُد إلى هنا.';

  @override
  String get orEmail => 'أو بالبريد الإلكتروني';

  @override
  String get email => 'البريد الإلكتروني';

  @override
  String get password => 'كلمة المرور';

  @override
  String get signIn => 'تسجيل الدخول';

  @override
  String get forgotPassword => 'نسيت كلمة المرور؟';

  @override
  String get noWarehouseAccess => 'هذا الحساب لا يملك صلاحية المستودع';

  @override
  String get account => 'الحساب';

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get settings => 'الإعدادات';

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
  String get operations => 'عمليات المستودع';

  @override
  String get refresh => 'تحديث بيانات المستودع';

  @override
  String get loadingData => 'جارٍ تحميل بيانات المستودع…';

  @override
  String lastUpdated(String time) {
    return 'آخر تحديث · $time';
  }

  @override
  String get refreshFailed => 'تعذّر تحديث بيانات المستودع. حاول مرة أخرى.';

  @override
  String get expectedParcels => 'الطرود المتوقعة';

  @override
  String get inStock => 'في المخزون';

  @override
  String get readyOrders => 'طلبات جاهزة للشحن';

  @override
  String get qcFailed => 'فشل الفحص';

  @override
  String get unmatched => 'غير مطابق';

  @override
  String get inTransitShipments => 'شحنات في الطريق';

  @override
  String get receiveParcel => 'استلام طرد';

  @override
  String get trackingNumber => 'رقم التتبع';

  @override
  String get trackingHint => 'امسح رقم التتبع أو اكتبه';

  @override
  String get scanCamera => 'المسح بالكاميرا';

  @override
  String get kinanId => 'معرّف Kinan (طرد عميل)';

  @override
  String get location => 'الموقع';

  @override
  String get weightG => 'الوزن (غ)';

  @override
  String get qualityCheck => 'فحص الجودة';

  @override
  String get qcPassed => 'نجح الفحص';

  @override
  String get receive => 'استلام';

  @override
  String get receiveNote =>
      'تُعتبر البضاعة مُسلّمة قانونياً بمجرد التوقيع على استلامها هنا. بعد خروجها من المستودع لا يمكن إرجاعها لبائع المورد، فافحصها قبل التغليف.';

  @override
  String get trackingRequired => 'أدخل رقم التتبع أو امسحه';

  @override
  String get weightInvalid => 'يجب أن يكون الوزن بالغرام، بين 1 و70000 غ';

  @override
  String weightSmall(String grams) {
    return '$grams غ — هل هذا صحيح؟ الأوزان بالغرام.';
  }

  @override
  String get yes => 'نعم';

  @override
  String get cancel => 'إلغاء';

  @override
  String get close => 'إغلاق';

  @override
  String get ok => 'حسناً';

  @override
  String get alreadyReceived => 'تم استلامه مسبقاً';

  @override
  String get updateParcel => 'تحديث الموقع / الوزن / الفحص';

  @override
  String get keepFirst => 'الإبقاء على المسح الأول';

  @override
  String get customerParcel => 'استُلم طرد العميل';

  @override
  String get unknownParcel => 'طرد غير معروف — سُجّل للمطابقة اليدوية';

  @override
  String get recordedQcFail => 'سُجّل مع فشل الفحص';

  @override
  String get updated => 'تم التحديث';

  @override
  String get received => 'تم الاستلام';

  @override
  String get customer => 'العميل';

  @override
  String orderParcels(String ref, num n, num m) {
    return 'الطلب $ref · $n/$m طرود هنا';
  }

  @override
  String get noOrderLinked => 'غير مرتبط بطلب';

  @override
  String locationIs(String place) {
    return 'الموقع $place';
  }

  @override
  String get next => 'التالي';

  @override
  String nextStoreMore(String count) {
    return 'خزّنه: بقي $count طرد لهذا الطلب';
  }

  @override
  String get queues => 'قوائم العمل';

  @override
  String get expected => 'متوقع';

  @override
  String get orders => 'الطلبات';

  @override
  String get shipments => 'الشحنات';

  @override
  String get searchQueue => 'البحث في هذه القائمة';

  @override
  String get status => 'الحالة';

  @override
  String get allStatuses => 'جميع الحالات';

  @override
  String get clearFilters => 'مسح الفلاتر';

  @override
  String get noMatches => 'لا توجد نتائج تطابق هذه الفلاتر';

  @override
  String get noExpected => 'لا توجد طرود متوقعة';

  @override
  String get emptyWarehouse => 'المستودع فارغ';

  @override
  String get noOrders => 'لا توجد طلبات';

  @override
  String get noShipments => 'لا توجد شحنات';

  @override
  String get readyToShip => 'جاهز للشحن';

  @override
  String get awaitingParcels => 'بانتظار الطرود';

  @override
  String get needsAttention => 'يحتاج مراجعة';

  @override
  String get storedWait => 'مخزّن — بانتظار الزبون';

  @override
  String get inTransit => 'في الطريق';

  @override
  String get delivered => 'تم التوصيل';

  @override
  String get carrier => 'شركة الشحن';

  @override
  String get shop => 'المتجر';

  @override
  String get order => 'الطلب';

  @override
  String get product => 'المنتج';

  @override
  String get receivedAt => 'وقت الاستلام';

  @override
  String get recipient => 'المستلم';

  @override
  String get destination => 'الوجهة';

  @override
  String get items => 'القطع';

  @override
  String get parcels => 'الطرود';

  @override
  String get shippedAt => 'وقت الشحن';

  @override
  String get orderId => 'رقم الطلب';

  @override
  String get link => 'ربط';

  @override
  String stepIn(num n, num m) {
    return 'وصل $n/$m';
  }

  @override
  String get stepPhotos => 'الصور';

  @override
  String get stepChecked => 'تم التحقق';

  @override
  String get stepPack => 'تغليف وشحن';

  @override
  String get extraProtection => 'حماية إضافية';

  @override
  String get removeBoxes => 'إزالة العلب';

  @override
  String get photoRequested => 'طُلب فحص بالصور';

  @override
  String get awaitingApproval => 'بانتظار موافقة المشتري';

  @override
  String get buyerApproved => 'وافق المشتري على الصور';

  @override
  String get buyerProblem => 'أبلغ المشتري عن مشكلة';

  @override
  String get resolved => 'تم الحل';

  @override
  String moreReady(String count) {
    return '+$count جاهزة أيضاً لهذا الزبون';
  }

  @override
  String get ship => 'شحن…';

  @override
  String get addPhotos => 'إضافة صور الفحص';

  @override
  String get replacePhotos => 'استبدال صور الفحص';

  @override
  String get inspectionPhotos => 'صور الفحص';

  @override
  String get takePhoto => 'التقط صورة';

  @override
  String get choosePhotos => 'اختر الصور';

  @override
  String get sendPhotos => 'إرسال الصور للمشتري';

  @override
  String get remove => 'إزالة';

  @override
  String get maxPhotos => 'حتى 8 صور لكل طلب';

  @override
  String get photoTooLarge => 'حجم إحدى الصور كبير جداً';

  @override
  String get photoUnreadable => 'تعذّر قراءة الصورة';

  @override
  String get photosSent => 'أُرسلت الصور إلى المشتري';

  @override
  String shipOrder(String ref) {
    return 'شحن الطلب $ref';
  }

  @override
  String itemsCount(String count) {
    return '$count قطعة';
  }

  @override
  String get sameBox => 'نفس الزبون والعنوان — وضعها في الصندوق نفسه؟';

  @override
  String get oneBox => 'الصندوق الواحد أرخص: يسترد الزبون فرق الشحن تلقائياً.';

  @override
  String get boxCm => 'الصندوق ط×ع×ار (سم)';

  @override
  String get length => 'الطول';

  @override
  String get width => 'العرض';

  @override
  String get height => 'الارتفاع';

  @override
  String get getPrices => 'عرض أسعار شركات الشحن';

  @override
  String get askingCouriers => 'جارٍ سؤال شركات الشحن…';

  @override
  String get orByHand => 'أو شحن يدوي';

  @override
  String get courierDetails => 'بيانات شركة الشحن';

  @override
  String get courier => 'شركة الشحن';

  @override
  String get courierCost => 'تكلفة الشحن (ما دفعته)';

  @override
  String get costHint => 'لتقارير الأرباح';

  @override
  String get shipByHand => 'شحن يدوي';

  @override
  String get weightFirst => 'أدخل الوزن أولاً';

  @override
  String get noPrices => 'لم تُرجَع أسعار.';

  @override
  String arrives(String date) {
    return 'يصل $date';
  }

  @override
  String via(String name) {
    return 'عبر $name';
  }

  @override
  String get priceOnly => 'السعر فقط';

  @override
  String get buyLabel => 'شراء بوليصة';

  @override
  String get booking => 'جارٍ الحجز…';

  @override
  String confirmLabel(String service, String price) {
    return 'حجز $service مقابل $price؟ ستخصم شركة الشحن المبلغ من حسابك.';
  }

  @override
  String get labelUnsure => 'لم تُجب شركة الشحن في الوقت المناسب. قد تكون البوليصة حُجزت بالفعل: راجع قائمة الشحنات قبل إعادة المحاولة.';

  @override
  String get shippedDone => 'تم الشحن ✓';

  @override
  String get printLabel => 'طباعة البوليصة';

  @override
  String get noLabel => 'لم تُرسل شركة الشحن البوليصة — اطبعها من موقعها.';

  @override
  String get label => 'البوليصة';

  @override
  String cost(String amount) {
    return 'التكلفة $amount';
  }

  @override
  String get other => 'أخرى';

  @override
  String get confirmDelivery => 'تأكيد التسليم';

  @override
  String get confirmDeliveryAsk => 'تأكيد أن هذا الطلب سُلّم إلى المشتري؟';

  @override
  String get scanBarcode => 'مسح الباركود';

  @override
  String get pointCamera => 'وجّه الكاميرا إلى باركود الطرد.';

  @override
  String get cameraRefused => 'رُفض إذن الكاميرا. اسمح بالكاميرا لتطبيق Kinan Warehouse من إعدادات الهاتف، أو اكتب الرقم.';

  @override
  String get cameraError => 'تعذّر تشغيل الكاميرا. اكتب الرقم أو استخدم قارئ باركود بلوتوث.';

  @override
  String get torch => 'الإضاءة';
}
