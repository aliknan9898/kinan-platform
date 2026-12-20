// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'admin_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AdminLocalizationsAr extends AdminLocalizations {
  AdminLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'KINAN Admin';

  @override
  String get configError => 'إعداد هذا الإصدار غير صحيح. ثبّت تطبيق KINAN Admin الرسمي.';

  @override
  String get staffSignIn => 'دخول الفريق';

  @override
  String get staffOnly => 'لمالك Kinan وفريقه. يدخل المالك عبر Google، والموظفون بالبريد وكلمة المرور التي أعطاهم إياها المالك.';

  @override
  String get continueWithGoogle => 'المتابعة باستخدام Google';

  @override
  String get googleWaiting => 'أكمل الدخول عبر Google في المتصفح، ثم عد إلى هنا.';

  @override
  String get orEmail => 'أو بالبريد الإلكتروني';

  @override
  String get email => 'البريد الإلكتروني';

  @override
  String get password => 'كلمة المرور';

  @override
  String get signIn => 'تسجيل الدخول';

  @override
  String get notStaff => 'هذا الحساب لا يملك وصولًا إلى KINAN Admin. استخدم الحساب الذي أنشأه لك المالك.';

  @override
  String get tabHome => 'الرئيسية';

  @override
  String get tabStaff => 'الموظفون';

  @override
  String get tabSettings => 'الإعدادات';

  @override
  String get roleOwner => 'المالك';

  @override
  String get roleLimited => 'صلاحيات محدودة';

  @override
  String get roleStaff => 'الفريق';

  @override
  String get revenue30d => 'الإيرادات · آخر 30 يومًا';

  @override
  String changeVsPrevious(String change) {
    return '$change مقارنة بالـ30 يومًا السابقة';
  }

  @override
  String get activeOrders => 'الطلبات النشطة';

  @override
  String get orders30d => 'الطلبات · 30 يومًا';

  @override
  String get pendingProducts => 'منتجات للمراجعة';

  @override
  String get activeSellers => 'البائعون النشطون';

  @override
  String get dailyRevenue => 'الإيرادات اليومية · 14 يومًا';

  @override
  String dailyRevenueSummary(String total, int days) {
    return 'مخطط الإيرادات اليومية: $total خلال $days يومًا';
  }

  @override
  String get needsAttention => 'يحتاج انتباهك';

  @override
  String get nothingNeedsAttention => 'لا شيء يحتاج انتباهك الآن.';

  @override
  String get limitedNote => 'تظهر الأقسام المصرّح لك بها فقط.';

  @override
  String get mySections => 'أقسامي';

  @override
  String get noSectionsYet => 'لا توجد أقسام بعد';

  @override
  String get askOwner => 'اطلب من المالك منحك الصلاحية للأقسام التي تحتاجها لعملك.';

  @override
  String get money => 'مالي';

  @override
  String get noAccess => 'لا وصول';

  @override
  String get view => 'عرض';

  @override
  String get manage => 'إدارة';

  @override
  String get searchStaff => 'ابحث بالاسم أو البريد';

  @override
  String get noEmployees => 'لا يوجد موظفون بعد';

  @override
  String get noEmployeesBody => 'أضف الموظفين من لوحة الإدارة في الموقع (الموظفون والنشاط) وسيظهرون هنا.';

  @override
  String get online => 'متصل';

  @override
  String get offline => 'غير متصل';

  @override
  String get suspended => 'موقوف';

  @override
  String get moneyGrantTitle => 'منح الوصول إلى قسم مالي؟';

  @override
  String moneyGrantBody(String section) {
    return '«$section» يحرّك الأموال أو يكشفها. امنحه فقط لمن تثق به في ذلك.';
  }

  @override
  String get cancel => 'إلغاء';

  @override
  String get grant => 'منح الوصول';

  @override
  String get saved => 'تم الحفظ';

  @override
  String get accountActive => 'الحساب نشط';

  @override
  String get activeBody => 'يستطيع الدخول واستخدام الأقسام أدناه.';

  @override
  String get suspendedBody => 'موقوف: خرج من كل الأجهزة ولا يستطيع الدخول.';

  @override
  String get sectionAccess => 'الوصول إلى الأقسام';

  @override
  String get sectionAccessBody => 'لا شيء يُمنح افتراضيًا. «عرض» لقراءة القسم، و«إدارة» للعمل فيه أيضًا.';

  @override
  String get fixedRoleBody => 'لهذا العضو دور ثابت من قبل نظام الصلاحيات حسب القسم؛ غيّره من الموقع.';

  @override
  String get saveChanges => 'حفظ التغييرات';

  @override
  String get activityLog => 'سجل النشاط';

  @override
  String get noActivity => 'لا يوجد نشاط بعد.';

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
    return 'تم الدخول باسم $email';
  }

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get legal => 'الشروط القانونية';

  @override
  String get privacy => 'الخصوصية';

  @override
  String get secOverview => 'نظرة عامة';

  @override
  String get secNotifications => 'الإشعارات';

  @override
  String get secTasks => 'المهام';

  @override
  String get secExceptions => 'الاستثناءات';

  @override
  String get secOrders => 'الطلبات';

  @override
  String get secProcurement => 'شراء الطلبات من الموردين';

  @override
  String get secCancellations => 'إلغاء واسترداد الطلبات';

  @override
  String get secReturns => 'المرتجعات';

  @override
  String get secRequests => 'طلبات توفير المنتجات';

  @override
  String get secReviews => 'التقييمات';

  @override
  String get secListings => 'مراجعة المنتجات';

  @override
  String get secSellers => 'البائعون والتحقق من الهوية';

  @override
  String get secUsers => 'قائمة المستخدمين';

  @override
  String get secWallets => 'محافظ العملاء';

  @override
  String get secPayouts => 'سحوبات البائعين';

  @override
  String get secReports => 'التقارير والسجل المالي';

  @override
  String get secCoupons => 'أكواد الخصم';

  @override
  String get secDeals => 'العروض والحملات';

  @override
  String get secDeliveryAudit => 'تدقيق التوصيل';

  @override
  String get secActivity => 'سجل نشاط العملاء والبائعين';

  @override
  String get tabOrders => 'الطلبات';

  @override
  String get tabInbox => 'الوارد';

  @override
  String get tabMore => 'المزيد';

  @override
  String get filterAll => 'الكل';

  @override
  String get statusPaid => 'مدفوع';

  @override
  String get statusProcuring => 'قيد الشراء';

  @override
  String get statusAttention => 'يحتاج انتباهًا';

  @override
  String get statusShipped => 'تم الشحن';

  @override
  String get statusDelivered => 'تم التسليم';

  @override
  String get statusCancelled => 'ملغى';

  @override
  String get noOrders => 'لا توجد طلبات هنا';

  @override
  String get noOrdersBody => 'ستظهر هنا الطلبات بهذه الحالة.';

  @override
  String itemsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count قطعة',
      few: '$count قطع',
      two: 'قطعتان',
      one: 'قطعة واحدة',
      zero: 'لا قطع',
    );
    return '$_temp0';
  }

  @override
  String get testPayment => 'دفعة تجريبية';

  @override
  String get orderItems => 'المنتجات';

  @override
  String get subtotal => 'المجموع الفرعي';

  @override
  String get shipping => 'الشحن';

  @override
  String get total => 'الإجمالي';

  @override
  String get deliverTo => 'التوصيل إلى';

  @override
  String get subOrders => 'حسب المتجر';

  @override
  String get history => 'السجل';

  @override
  String get websiteOnlyNote =>
      'الإلغاء والاسترداد والشراء من الموردين والدفع للبائعين تبقى في الموقع حتى يوافق المالك على إتاحتها في التطبيق.';

  @override
  String get openOnWebsite => 'افتح في الموقع';

  @override
  String get notificationsTitle => 'الإشعارات';

  @override
  String get exceptionsTitle => 'الاستثناءات';

  @override
  String get tasksTitle => 'المهام';

  @override
  String unreadCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count إشعارًا غير مقروء',
      few: '$count إشعارات غير مقروءة',
      two: 'إشعاران غير مقروءين',
      one: 'إشعار غير مقروء',
      zero: 'كلها مقروءة',
    );
    return '$_temp0';
  }

  @override
  String get markAllRead => 'تعليم الكل كمقروء';

  @override
  String get noNotifications => 'لا توجد إشعارات';

  @override
  String get critical => 'حرج';

  @override
  String get warning => 'تحذير';

  @override
  String get noExceptions => 'لا شيء متوقف';

  @override
  String get noExceptionsBody => 'تظهر هنا المشتريات الفاشلة والطلبات المتوقفة ومشكلات المستودع.';

  @override
  String exceptionsSummary(int total, int urgent) {
    return '$total مفتوحة · $urgent عاجلة';
  }

  @override
  String get urgent => 'عاجل';

  @override
  String assignedTo(String name) {
    return 'مسندة إلى $name';
  }

  @override
  String get taskPending => 'للتنفيذ';

  @override
  String get taskInProgress => 'قيد التنفيذ';

  @override
  String get taskBlocked => 'متوقفة';

  @override
  String get taskCompleted => 'منجزة';

  @override
  String get priorityHigh => 'عالية';

  @override
  String get priorityMedium => 'متوسطة';

  @override
  String get priorityLow => 'منخفضة';

  @override
  String get overdue => 'متأخرة';

  @override
  String get newTask => 'مهمة جديدة';

  @override
  String get taskTitle => 'المطلوب';

  @override
  String get create => 'إنشاء';

  @override
  String get taskStart => 'ابدأ';

  @override
  String get taskDone => 'تم الإنجاز';

  @override
  String get noTasks => 'لا توجد مهام مفتوحة';

  @override
  String get noTasksBody => 'تظهر هنا المهام التي تضيفها والمهام الناتجة عن الاستثناءات.';

  @override
  String get approvalsTitle => 'الموافقات';

  @override
  String waitingReview(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count منتجًا بانتظار المراجعة',
      few: '$count منتجات بانتظار المراجعة',
      two: 'منتجان بانتظار المراجعة',
      one: 'منتج واحد بانتظار المراجعة',
      zero: 'لا منتجات بانتظار المراجعة',
    );
    return '$_temp0';
  }

  @override
  String get noApprovals => 'لا شيء بانتظار الموافقة';

  @override
  String get noApprovalsBody => 'تظهر هنا المنتجات التي يرسلها البائعون للمراجعة.';

  @override
  String variantsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count خيارًا',
      few: '$count خيارات',
      two: 'خياران',
      one: 'خيار واحد',
      zero: 'بلا خيارات',
    );
    return '$_temp0';
  }

  @override
  String marginPct(String pct) {
    return 'أقل هامش $pct';
  }

  @override
  String get approve => 'موافقة';

  @override
  String get reject => 'رفض';

  @override
  String get approveTitle => 'نشر هذا المنتج؟';

  @override
  String approveBody(String title) {
    return 'سيظهر «$title» في المتجر للعملاء.';
  }

  @override
  String get approved => 'تمت الموافقة والنشر';

  @override
  String get rejectTitle => 'رفض هذا المنتج';

  @override
  String get rejectReason => 'السبب';

  @override
  String get rejectReasonHelp => 'يقرؤه البائع ليصلح المنتج.';

  @override
  String get rejected => 'تم الرفض وأُبلغ البائع بالسبب';

  @override
  String get returnsTitle => 'المرتجعات';

  @override
  String get noReturns => 'لا توجد مرتجعات';

  @override
  String get returnRequested => 'بانتظار القرار';

  @override
  String get returnApproved => 'مقبول';

  @override
  String get returnRejected => 'مرفوض';

  @override
  String get returnRefunding => 'قيد الاسترداد';

  @override
  String get returnRefunded => 'تم الاسترداد';

  @override
  String get requestsTitle => 'طلبات توفير المنتجات';

  @override
  String get noRequests => 'لا توجد طلبات توفير منتجات';

  @override
  String get untitledRequest => 'طلب منتج';

  @override
  String get requestNew => 'جديد';

  @override
  String get requestQuoted => 'أُرسل السعر';

  @override
  String get requestListed => 'في المتجر';

  @override
  String get requestDeclined => 'مرفوض';

  @override
  String get requestAccepted => 'مقبول';

  @override
  String ourReply(String reply) {
    return 'ردّنا: $reply';
  }

  @override
  String qtyCount(int count) {
    return 'الكمية $count';
  }

  @override
  String get answer => 'الرد';

  @override
  String get replyToCustomer => 'الرد على العميل';

  @override
  String get replyHelp => 'تُرسل الأسعار من الموقع.';

  @override
  String get declineRequest => 'رفض هذا الطلب';

  @override
  String get send => 'إرسال';

  @override
  String get moneyTitle => 'المال';

  @override
  String get ledgerTitle => 'السجل المالي';

  @override
  String get ledgerBalanced => 'متوازن';

  @override
  String get ledgerUnbalanced => 'غير متوازن';

  @override
  String get debits => 'المدين';

  @override
  String get credits => 'الدائن';

  @override
  String get postings => 'القيود';

  @override
  String pendingPurchaseApprovals(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count شراءً من موردين بانتظار المالك',
      few: '$count مشتريات من موردين بانتظار المالك',
      two: 'شراءان من موردين بانتظار المالك',
      one: 'شراء واحد من مورد بانتظار المالك',
      zero: 'لا مشتريات بانتظار المالك',
    );
    return '$_temp0';
  }

  @override
  String get withdrawalsTitle => 'سحوبات البائعين';

  @override
  String get noWithdrawalsWaiting => 'لا توجد سحوبات بانتظار الدفع';

  @override
  String withdrawalsWaiting(int count, String amount) {
    return '$count بانتظار الدفع · $amount';
  }

  @override
  String netAfterFee(String amount) {
    return 'الصافي $amount';
  }

  @override
  String get payoutRequested => 'بانتظار الدفع';

  @override
  String get payoutPaid => 'مدفوع';

  @override
  String get payoutRejected => 'مرفوض';
}
