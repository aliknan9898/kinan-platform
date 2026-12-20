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

  @override
  String get tabOrders => 'Orders';

  @override
  String get tabInbox => 'Inbox';

  @override
  String get tabMore => 'More';

  @override
  String get filterAll => 'All';

  @override
  String get statusPaid => 'Paid';

  @override
  String get statusProcuring => 'Buying';

  @override
  String get statusAttention => 'Needs attention';

  @override
  String get statusShipped => 'Shipped';

  @override
  String get statusDelivered => 'Delivered';

  @override
  String get statusCancelled => 'Cancelled';

  @override
  String get noOrders => 'No orders here';

  @override
  String get noOrdersBody => 'Orders with this status will show here.';

  @override
  String itemsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count items', one: '1 item');
    return '$_temp0';
  }

  @override
  String get testPayment => 'Test payment';

  @override
  String get orderItems => 'Items';

  @override
  String get subtotal => 'Subtotal';

  @override
  String get shipping => 'Shipping';

  @override
  String get total => 'Total';

  @override
  String get deliverTo => 'Deliver to';

  @override
  String get subOrders => 'By shop';

  @override
  String get history => 'History';

  @override
  String get websiteOnlyNote =>
      'Cancelling, refunding, buying from suppliers and paying sellers stay on the website until the owner approves them in the app.';

  @override
  String get openOnWebsite => 'Open on the website';

  @override
  String get notificationsTitle => 'Notifications';

  @override
  String get exceptionsTitle => 'Exceptions';

  @override
  String get tasksTitle => 'Tasks';

  @override
  String unreadCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count unread', one: '1 unread', zero: 'All read');
    return '$_temp0';
  }

  @override
  String get markAllRead => 'Mark all read';

  @override
  String get noNotifications => 'No notifications';

  @override
  String get critical => 'Critical';

  @override
  String get warning => 'Warning';

  @override
  String get noExceptions => 'Nothing is stuck';

  @override
  String get noExceptionsBody => 'Failed purchases, stuck orders and warehouse problems show here.';

  @override
  String exceptionsSummary(int total, int urgent) {
    return '$total open · $urgent urgent';
  }

  @override
  String get urgent => 'Urgent';

  @override
  String assignedTo(String name) {
    return 'Assigned to $name';
  }

  @override
  String get taskPending => 'To do';

  @override
  String get taskInProgress => 'In progress';

  @override
  String get taskBlocked => 'Blocked';

  @override
  String get taskCompleted => 'Done';

  @override
  String get priorityHigh => 'High';

  @override
  String get priorityMedium => 'Medium';

  @override
  String get priorityLow => 'Low';

  @override
  String get overdue => 'Overdue';

  @override
  String get newTask => 'New task';

  @override
  String get taskTitle => 'What needs doing';

  @override
  String get create => 'Create';

  @override
  String get taskStart => 'Start';

  @override
  String get taskDone => 'Mark done';

  @override
  String get noTasks => 'No open tasks';

  @override
  String get noTasksBody => 'Tasks you add, and ones made from exceptions, show here.';

  @override
  String get approvalsTitle => 'Approvals';

  @override
  String waitingReview(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count products waiting for review',
      one: '1 product waiting for review',
    );
    return '$_temp0';
  }

  @override
  String get noApprovals => 'Nothing to approve';

  @override
  String get noApprovalsBody => 'Products sellers submit for review show here.';

  @override
  String variantsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(count, locale: localeName, other: '$count variants', one: '1 variant');
    return '$_temp0';
  }

  @override
  String marginPct(String pct) {
    return 'Lowest margin $pct';
  }

  @override
  String get approve => 'Approve';

  @override
  String get reject => 'Reject';

  @override
  String get approveTitle => 'Publish this product?';

  @override
  String approveBody(String title) {
    return '“$title” goes live in the shop for customers.';
  }

  @override
  String get approved => 'Approved and published';

  @override
  String get rejectTitle => 'Reject this product';

  @override
  String get rejectReason => 'Reason';

  @override
  String get rejectReasonHelp => 'The seller reads this to fix the product.';

  @override
  String get rejected => 'Rejected; the seller was told why';

  @override
  String get returnsTitle => 'Returns';

  @override
  String get noReturns => 'No returns';

  @override
  String get returnRequested => 'Waiting for a decision';

  @override
  String get returnApproved => 'Approved';

  @override
  String get returnRejected => 'Rejected';

  @override
  String get returnRefunding => 'Refunding';

  @override
  String get returnRefunded => 'Refunded';

  @override
  String get requestsTitle => 'Item requests';

  @override
  String get noRequests => 'No item requests';

  @override
  String get untitledRequest => 'Product request';

  @override
  String get requestNew => 'New';

  @override
  String get requestQuoted => 'Price sent';

  @override
  String get requestListed => 'In the shop';

  @override
  String get requestDeclined => 'Declined';

  @override
  String get requestAccepted => 'Accepted';

  @override
  String ourReply(String reply) {
    return 'Our reply: $reply';
  }

  @override
  String qtyCount(int count) {
    return 'Qty $count';
  }

  @override
  String get answer => 'Answer';

  @override
  String get replyToCustomer => 'Reply to the customer';

  @override
  String get replyHelp => 'Prices are quoted on the website.';

  @override
  String get declineRequest => 'Decline this request';

  @override
  String get send => 'Send';

  @override
  String get moneyTitle => 'Money';

  @override
  String get ledgerTitle => 'Ledger';

  @override
  String get ledgerBalanced => 'Balanced';

  @override
  String get ledgerUnbalanced => 'Not balanced';

  @override
  String get debits => 'Debits';

  @override
  String get credits => 'Credits';

  @override
  String get postings => 'Postings';

  @override
  String pendingPurchaseApprovals(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count supplier purchases wait for the owner',
      one: '1 supplier purchase waits for the owner',
    );
    return '$_temp0';
  }

  @override
  String get withdrawalsTitle => 'Seller withdrawals';

  @override
  String get noWithdrawalsWaiting => 'No withdrawals waiting';

  @override
  String withdrawalsWaiting(int count, String amount) {
    return '$count waiting · $amount';
  }

  @override
  String netAfterFee(String amount) {
    return 'Net $amount';
  }

  @override
  String get payoutRequested => 'Waiting';

  @override
  String get payoutPaid => 'Paid';

  @override
  String get payoutRejected => 'Refused';
}
