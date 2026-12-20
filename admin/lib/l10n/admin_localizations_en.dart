// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'admin_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AdminLocalizationsEn extends AdminLocalizations {
  AdminLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'KINAN Admin';

  @override
  String get configError => 'This build is misconfigured. Install the official KINAN Admin app.';

  @override
  String get staffSignIn => 'Team sign in';

  @override
  String get staffOnly =>
      'For the KINAN owner and team. The owner signs in with Google; employees with the email and password the owner gave them.';

  @override
  String get continueWithGoogle => 'Continue with Google';

  @override
  String get googleWaiting => 'Finish signing in with Google in your browser, then come back here.';

  @override
  String get orEmail => 'or with email';

  @override
  String get email => 'Email';

  @override
  String get password => 'Password';

  @override
  String get signIn => 'Sign in';

  @override
  String get notStaff => 'This account has no access to KINAN Admin. Use the account the owner set up for you.';

  @override
  String get tabHome => 'Home';

  @override
  String get tabStaff => 'Staff';

  @override
  String get tabSettings => 'Settings';

  @override
  String get roleOwner => 'Owner';

  @override
  String get roleLimited => 'Limited access';

  @override
  String get roleStaff => 'Team';

  @override
  String get revenue30d => 'Revenue · last 30 days';

  @override
  String changeVsPrevious(String change) {
    return '$change vs the previous 30 days';
  }

  @override
  String get activeOrders => 'Active orders';

  @override
  String get orders30d => 'Orders · 30 days';

  @override
  String get pendingProducts => 'Products to review';

  @override
  String get activeSellers => 'Active sellers';

  @override
  String get dailyRevenue => 'Daily revenue · 14 days';

  @override
  String dailyRevenueSummary(String total, int days) {
    return 'Daily revenue chart: $total over $days days';
  }

  @override
  String get needsAttention => 'Needs attention';

  @override
  String get nothingNeedsAttention => 'Nothing needs attention right now.';

  @override
  String get limitedNote => 'Only the sections you are allowed to use are shown.';

  @override
  String get mySections => 'My sections';

  @override
  String get noSectionsYet => 'No sections yet';

  @override
  String get askOwner => 'Ask the owner to give you access to the sections you need for your work.';

  @override
  String get money => 'Money';

  @override
  String get noAccess => 'No access';

  @override
  String get view => 'View';

  @override
  String get manage => 'Manage';

  @override
  String get searchStaff => 'Search by name or email';

  @override
  String get noEmployees => 'No employees yet';

  @override
  String get noEmployeesBody => 'Add employees in Admin on the website (Staff & activity); they appear here.';

  @override
  String get online => 'Online';

  @override
  String get offline => 'Offline';

  @override
  String get suspended => 'Suspended';

  @override
  String get moneyGrantTitle => 'Give access to a Money section?';

  @override
  String moneyGrantBody(String section) {
    return '“$section” moves or reveals money. Give it only to someone you trust with it.';
  }

  @override
  String get cancel => 'Cancel';

  @override
  String get grant => 'Give access';

  @override
  String get saved => 'Saved';

  @override
  String get accountActive => 'Account active';

  @override
  String get activeBody => 'Can sign in and use the sections below.';

  @override
  String get suspendedBody => 'Suspended: signed out everywhere and cannot sign in.';

  @override
  String get sectionAccess => 'Section access';

  @override
  String get sectionAccessBody => 'Nothing is given by default. View reads a section; Manage also acts in it.';

  @override
  String get fixedRoleBody => 'This team member has a fixed role from before per-section access; change it on the website.';

  @override
  String get saveChanges => 'Save changes';

  @override
  String get activityLog => 'Activity log';

  @override
  String get noActivity => 'No activity yet.';

  @override
  String get preferences => 'Preferences';

  @override
  String get language => 'Language';

  @override
  String get theme => 'Appearance';

  @override
  String get light => 'Light';

  @override
  String get dark => 'Dark';

  @override
  String signedInAs(String email) {
    return 'Signed in as $email';
  }

  @override
  String get signOut => 'Sign out';

  @override
  String get legal => 'Legal';

  @override
  String get privacy => 'Privacy';

  @override
  String get secOverview => 'Overview';

  @override
  String get secNotifications => 'Notifications';

  @override
  String get secTasks => 'Tasks';

  @override
  String get secExceptions => 'Exceptions';

  @override
  String get secOrders => 'Orders';

  @override
  String get secProcurement => 'Buying orders from suppliers';

  @override
  String get secCancellations => 'Cancel and refund orders';

  @override
  String get secReturns => 'Returns';

  @override
  String get secRequests => 'Item requests';

  @override
  String get secReviews => 'Reviews';

  @override
  String get secListings => 'Product review';

  @override
  String get secSellers => 'Sellers and identity checks';

  @override
  String get secUsers => 'Users list';

  @override
  String get secWallets => 'Customer wallets';

  @override
  String get secPayouts => 'Seller withdrawals';

  @override
  String get secReports => 'Reports and ledger';

  @override
  String get secCoupons => 'Discount codes';

  @override
  String get secDeals => 'Deals and campaigns';

  @override
  String get secDeliveryAudit => 'Delivery audit';

  @override
  String get secActivity => 'Customer and seller activity log';
}
