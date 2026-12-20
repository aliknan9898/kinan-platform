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
  String get staffOnly => 'لمالك كنان وفريقه. يدخل المالك عبر Google، والموظفون بالبريد وكلمة المرور التي أعطاهم إياها المالك.';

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
}
