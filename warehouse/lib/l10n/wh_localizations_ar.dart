// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'wh_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class WhLocalizationsAr extends WhLocalizations {
  WhLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'KINAN Warehouse';

  @override
  String get configError => 'هذه النسخة بلا عنوان خادم. أعد تثبيت التطبيق.';

  @override
  String get staffSignIn => 'دخول المستودع';

  @override
  String get staffOnly => 'لفريق مستودع Kinan. استخدم البريد وكلمة المرور من مديرك.';

  @override
  String get email => 'البريد الإلكتروني';

  @override
  String get password => 'كلمة المرور';

  @override
  String get signIn => 'تسجيل الدخول';

  @override
  String get notStaff => 'هذا الحساب ليس حساب مستودع.';

  @override
  String get tabDashboard => 'الرئيسية';

  @override
  String get tabReceive => 'الاستلام';

  @override
  String get tabScan => 'المسح';

  @override
  String get tabInventory => 'المخزون';

  @override
  String get tabDispatch => 'الإرسال';

  @override
  String get tabSettings => 'الإعدادات';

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
  String signedInAs(String email) {
    return 'مسجّل الدخول باسم $email';
  }

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get legal => 'الشروط';

  @override
  String get privacy => 'الخصوصية';

  @override
  String get roleOwner => 'المالك';

  @override
  String get roleAdmin => 'مدير';

  @override
  String get roleWarehouse => 'موظف مستودع';

  @override
  String get countExpected => 'طرود في الطريق';

  @override
  String get countInStock => 'على الرفوف';

  @override
  String get countReady => 'طلبات جاهزة للشحن';

  @override
  String get countUnmatched => 'طرود بلا طلب';

  @override
  String get countQcFailed => 'لم تجتز الفحص';

  @override
  String get recentShipments => 'آخر الشحنات';

  @override
  String get noShipments => 'لا شحنات بعد';

  @override
  String get delivered => 'تم التسليم';

  @override
  String get shipped => 'شُحن';

  @override
  String get trackingNumber => 'رقم التتبع';

  @override
  String get scanOrType => 'امسح أو اكتب';

  @override
  String get scanWithCamera => 'المسح بالكاميرا';

  @override
  String get cameraDenied => 'الوصول إلى الكاميرا متوقف. اسمح به من إعدادات الهاتف، أو اكتب الرمز أو استخدم ماسحًا.';

  @override
  String get cameraUnavailable => 'الكاميرا غير متاحة. اكتب الرمز أو استخدم ماسحًا.';

  @override
  String get alreadyReceived => 'مستلم مسبقًا';

  @override
  String get receivedMatched => 'تم الاستلام';

  @override
  String get receivedUnmatched => 'لا يوجد طلب';

  @override
  String get receivedQcFailed => 'استُلم، لم يجتز الفحص';

  @override
  String get updateRecord => 'حدّث هذا السجل';

  @override
  String get nextStoreMore => 'خزّنه: طرود أخرى لهذا الطلب في الطريق';

  @override
  String get nextUnmatched => 'ضعه على رف غير المطابق واربطه بطلب';

  @override
  String get nextQcFailed => 'اعزله: لم يجتز فحص الجودة';

  @override
  String get nextWaitBuyer => 'انتظر موافقة المشتري على صور الفحص';

  @override
  String get nextTakePhotos => 'التقط صور الفحص للمنتجات المطلوبة';

  @override
  String get nextShip => 'كل الطرود هنا: غلّف الطلب واشحنه';

  @override
  String get scanTitle => 'استلام سريع';

  @override
  String get scanHelp => 'كل مسح يستلم الطرد على أنه اجتاز الفحص. استخدم «الاستلام» لتحديد الرف أو الوزن أو لطرد تالف.';

  @override
  String get receiveParcel => 'استلام الطرد';

  @override
  String scannedThisSession(int count) {
    return '$count طرد مستلم في هذه الجلسة';
  }

  @override
  String get receiveTitle => 'استلام طرد';

  @override
  String get shelf => 'الرف';

  @override
  String get weightGrams => 'الوزن';

  @override
  String get qualityCheck => 'فحص الجودة';

  @override
  String get qcPass => 'اجتاز';

  @override
  String get qcFail => 'لم يجتز';

  @override
  String get noteOptional => 'ملاحظة (اختياري)';

  @override
  String get damageNote => 'ما المشكلة؟';

  @override
  String get enterTracking => 'أدخل رقم التتبع أو امسحه';

  @override
  String get weightRange => 'الوزن بين 1 و70000 غ';

  @override
  String get describeProblem => 'صف المشكلة قبل استلام طرد لم يجتز الفحص';

  @override
  String get expectedParcels => 'طرود في الطريق';

  @override
  String get noExpected => 'لا طرود متوقعة';

  @override
  String get searchInventory => 'رقم التتبع أو المنتج أو الرف أو الطلب';

  @override
  String get all => 'الكل';

  @override
  String get needsAttention => 'يحتاج متابعة';

  @override
  String get shelvesEmpty => 'الرفوف فارغة';

  @override
  String get noMatches => 'لا نتائج';

  @override
  String get unmatched => 'بلا طلب';

  @override
  String get onShelf => 'على الرف';

  @override
  String get linkToOrder => 'اربط بطلب';

  @override
  String get noOpenOrders => 'لا طلبات مفتوحة';

  @override
  String get linked => 'رُبط الطرد بالطلب';

  @override
  String parcelsOf(int received, int total) {
    return '$received من $total طرود';
  }

  @override
  String get readyToShip => 'جاهزة للشحن';

  @override
  String get nothingReady => 'لا طلب جاهز بعد';

  @override
  String get collecting => 'بانتظار الطرود';

  @override
  String get nothingCollecting => 'لا طلبات بالانتظار';

  @override
  String get onTheWay => 'شُحنت ولم تُسلَّم بعد';

  @override
  String get markDelivered => 'تم التسليم';

  @override
  String get markDeliveredTitle => 'هل تسجّل هذه الشحنة كمسلّمة؟';

  @override
  String get markDeliveredBody => 'افعل ذلك فقط عندما تؤكد شركة الشحن التسليم. يُبلَّغ المشتري، وتصبح أرباح البائع منه مستحقة.';

  @override
  String get deliveredDone => 'سُجّلت كمسلّمة';

  @override
  String get photosRequested => 'طلب المشتري صور الفحص';

  @override
  String photosSent(int count) {
    return 'أُرسلت $count صور فحص';
  }

  @override
  String get takePhotos => 'التقط الصور';

  @override
  String get shipOrder => 'اشحن الطلب';

  @override
  String get carrier => 'شركة الشحن';

  @override
  String get sameBox => 'في الصندوق نفسه مع';

  @override
  String get confirmShipped => 'سجّل الشحنة';

  @override
  String get carrierAndTracking => 'أدخل شركة الشحن ورقم التتبع';

  @override
  String get shippedDone => 'سُجّلت الشحنة. يستطيع المشتري تتبعها الآن.';
}
