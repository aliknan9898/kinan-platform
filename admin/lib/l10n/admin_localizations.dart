import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'admin_localizations_ar.dart';
import 'admin_localizations_de.dart';
import 'admin_localizations_en.dart';
import 'admin_localizations_es.dart';
import 'admin_localizations_fr.dart';
import 'admin_localizations_it.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AdminLocalizations
/// returned by `AdminLocalizations.of(context)`.
///
/// Applications need to include `AdminLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/admin_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AdminLocalizations.localizationsDelegates,
///   supportedLocales: AdminLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AdminLocalizations.supportedLocales
/// property.
abstract class AdminLocalizations {
  AdminLocalizations(String locale) : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AdminLocalizations of(BuildContext context) {
    return Localizations.of<AdminLocalizations>(context, AdminLocalizations)!;
  }

  static const LocalizationsDelegate<AdminLocalizations> delegate = _AdminLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegates.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates = <LocalizationsDelegate<dynamic>>[
    delegate,
    ...GlobalMaterialLocalizations.delegates,
  ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('de'),
    Locale('en'),
    Locale('es'),
    Locale('fr'),
    Locale('it'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'KINAN Admin'**
  String get appTitle;

  /// No description provided for @configError.
  ///
  /// In en, this message translates to:
  /// **'This build is misconfigured. Install the official KINAN Admin app.'**
  String get configError;

  /// No description provided for @staffSignIn.
  ///
  /// In en, this message translates to:
  /// **'Team sign in'**
  String get staffSignIn;

  /// No description provided for @staffOnly.
  ///
  /// In en, this message translates to:
  /// **'For the KINAN owner and team. The owner signs in with Google; employees with the email and password the owner gave them.'**
  String get staffOnly;

  /// No description provided for @continueWithGoogle.
  ///
  /// In en, this message translates to:
  /// **'Continue with Google'**
  String get continueWithGoogle;

  /// No description provided for @googleWaiting.
  ///
  /// In en, this message translates to:
  /// **'Finish signing in with Google in your browser, then come back here.'**
  String get googleWaiting;

  /// No description provided for @orEmail.
  ///
  /// In en, this message translates to:
  /// **'or with email'**
  String get orEmail;

  /// No description provided for @email.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get email;

  /// No description provided for @password.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get password;

  /// No description provided for @signIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signIn;

  /// No description provided for @notStaff.
  ///
  /// In en, this message translates to:
  /// **'This account has no access to KINAN Admin. Use the account the owner set up for you.'**
  String get notStaff;

  /// No description provided for @tabHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get tabHome;

  /// No description provided for @tabStaff.
  ///
  /// In en, this message translates to:
  /// **'Staff'**
  String get tabStaff;

  /// No description provided for @tabSettings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get tabSettings;

  /// No description provided for @roleOwner.
  ///
  /// In en, this message translates to:
  /// **'Owner'**
  String get roleOwner;

  /// No description provided for @roleLimited.
  ///
  /// In en, this message translates to:
  /// **'Limited access'**
  String get roleLimited;

  /// No description provided for @roleStaff.
  ///
  /// In en, this message translates to:
  /// **'Team'**
  String get roleStaff;

  /// No description provided for @revenue30d.
  ///
  /// In en, this message translates to:
  /// **'Revenue · last 30 days'**
  String get revenue30d;

  /// No description provided for @changeVsPrevious.
  ///
  /// In en, this message translates to:
  /// **'{change} vs the previous 30 days'**
  String changeVsPrevious(String change);

  /// No description provided for @activeOrders.
  ///
  /// In en, this message translates to:
  /// **'Active orders'**
  String get activeOrders;

  /// No description provided for @orders30d.
  ///
  /// In en, this message translates to:
  /// **'Orders · 30 days'**
  String get orders30d;

  /// No description provided for @pendingProducts.
  ///
  /// In en, this message translates to:
  /// **'Products to review'**
  String get pendingProducts;

  /// No description provided for @activeSellers.
  ///
  /// In en, this message translates to:
  /// **'Active sellers'**
  String get activeSellers;

  /// No description provided for @dailyRevenue.
  ///
  /// In en, this message translates to:
  /// **'Daily revenue · 14 days'**
  String get dailyRevenue;

  /// No description provided for @dailyRevenueSummary.
  ///
  /// In en, this message translates to:
  /// **'Daily revenue chart: {total} over {days} days'**
  String dailyRevenueSummary(String total, int days);

  /// No description provided for @needsAttention.
  ///
  /// In en, this message translates to:
  /// **'Needs attention'**
  String get needsAttention;

  /// No description provided for @nothingNeedsAttention.
  ///
  /// In en, this message translates to:
  /// **'Nothing needs attention right now.'**
  String get nothingNeedsAttention;

  /// No description provided for @limitedNote.
  ///
  /// In en, this message translates to:
  /// **'Only the sections you are allowed to use are shown.'**
  String get limitedNote;

  /// No description provided for @mySections.
  ///
  /// In en, this message translates to:
  /// **'My sections'**
  String get mySections;

  /// No description provided for @noSectionsYet.
  ///
  /// In en, this message translates to:
  /// **'No sections yet'**
  String get noSectionsYet;

  /// No description provided for @askOwner.
  ///
  /// In en, this message translates to:
  /// **'Ask the owner to give you access to the sections you need for your work.'**
  String get askOwner;

  /// No description provided for @money.
  ///
  /// In en, this message translates to:
  /// **'Money'**
  String get money;

  /// No description provided for @noAccess.
  ///
  /// In en, this message translates to:
  /// **'No access'**
  String get noAccess;

  /// No description provided for @view.
  ///
  /// In en, this message translates to:
  /// **'View'**
  String get view;

  /// No description provided for @manage.
  ///
  /// In en, this message translates to:
  /// **'Manage'**
  String get manage;

  /// No description provided for @searchStaff.
  ///
  /// In en, this message translates to:
  /// **'Search by name or email'**
  String get searchStaff;

  /// No description provided for @noEmployees.
  ///
  /// In en, this message translates to:
  /// **'No employees yet'**
  String get noEmployees;

  /// No description provided for @noEmployeesBody.
  ///
  /// In en, this message translates to:
  /// **'Add employees in Admin on the website (Staff & activity); they appear here.'**
  String get noEmployeesBody;

  /// No description provided for @online.
  ///
  /// In en, this message translates to:
  /// **'Online'**
  String get online;

  /// No description provided for @offline.
  ///
  /// In en, this message translates to:
  /// **'Offline'**
  String get offline;

  /// No description provided for @suspended.
  ///
  /// In en, this message translates to:
  /// **'Suspended'**
  String get suspended;

  /// No description provided for @moneyGrantTitle.
  ///
  /// In en, this message translates to:
  /// **'Give access to a Money section?'**
  String get moneyGrantTitle;

  /// No description provided for @moneyGrantBody.
  ///
  /// In en, this message translates to:
  /// **'“{section}” moves or reveals money. Give it only to someone you trust with it.'**
  String moneyGrantBody(String section);

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @grant.
  ///
  /// In en, this message translates to:
  /// **'Give access'**
  String get grant;

  /// No description provided for @saved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get saved;

  /// No description provided for @accountActive.
  ///
  /// In en, this message translates to:
  /// **'Account active'**
  String get accountActive;

  /// No description provided for @activeBody.
  ///
  /// In en, this message translates to:
  /// **'Can sign in and use the sections below.'**
  String get activeBody;

  /// No description provided for @suspendedBody.
  ///
  /// In en, this message translates to:
  /// **'Suspended: signed out everywhere and cannot sign in.'**
  String get suspendedBody;

  /// No description provided for @sectionAccess.
  ///
  /// In en, this message translates to:
  /// **'Section access'**
  String get sectionAccess;

  /// No description provided for @sectionAccessBody.
  ///
  /// In en, this message translates to:
  /// **'Nothing is given by default. View reads a section; Manage also acts in it.'**
  String get sectionAccessBody;

  /// No description provided for @fixedRoleBody.
  ///
  /// In en, this message translates to:
  /// **'This team member has a fixed role from before per-section access; change it on the website.'**
  String get fixedRoleBody;

  /// No description provided for @saveChanges.
  ///
  /// In en, this message translates to:
  /// **'Save changes'**
  String get saveChanges;

  /// No description provided for @activityLog.
  ///
  /// In en, this message translates to:
  /// **'Activity log'**
  String get activityLog;

  /// No description provided for @noActivity.
  ///
  /// In en, this message translates to:
  /// **'No activity yet.'**
  String get noActivity;

  /// No description provided for @preferences.
  ///
  /// In en, this message translates to:
  /// **'Preferences'**
  String get preferences;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get language;

  /// No description provided for @theme.
  ///
  /// In en, this message translates to:
  /// **'Appearance'**
  String get theme;

  /// No description provided for @light.
  ///
  /// In en, this message translates to:
  /// **'Light'**
  String get light;

  /// No description provided for @dark.
  ///
  /// In en, this message translates to:
  /// **'Dark'**
  String get dark;

  /// No description provided for @signedInAs.
  ///
  /// In en, this message translates to:
  /// **'Signed in as {email}'**
  String signedInAs(String email);

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @legal.
  ///
  /// In en, this message translates to:
  /// **'Legal'**
  String get legal;

  /// No description provided for @privacy.
  ///
  /// In en, this message translates to:
  /// **'Privacy'**
  String get privacy;

  /// No description provided for @secOverview.
  ///
  /// In en, this message translates to:
  /// **'Overview'**
  String get secOverview;

  /// No description provided for @secNotifications.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get secNotifications;

  /// No description provided for @secTasks.
  ///
  /// In en, this message translates to:
  /// **'Tasks'**
  String get secTasks;

  /// No description provided for @secExceptions.
  ///
  /// In en, this message translates to:
  /// **'Exceptions'**
  String get secExceptions;

  /// No description provided for @secOrders.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get secOrders;

  /// No description provided for @secProcurement.
  ///
  /// In en, this message translates to:
  /// **'Buying orders from suppliers'**
  String get secProcurement;

  /// No description provided for @secCancellations.
  ///
  /// In en, this message translates to:
  /// **'Cancel and refund orders'**
  String get secCancellations;

  /// No description provided for @secReturns.
  ///
  /// In en, this message translates to:
  /// **'Returns'**
  String get secReturns;

  /// No description provided for @secRequests.
  ///
  /// In en, this message translates to:
  /// **'Item requests'**
  String get secRequests;

  /// No description provided for @secReviews.
  ///
  /// In en, this message translates to:
  /// **'Reviews'**
  String get secReviews;

  /// No description provided for @secListings.
  ///
  /// In en, this message translates to:
  /// **'Product review'**
  String get secListings;

  /// No description provided for @secSellers.
  ///
  /// In en, this message translates to:
  /// **'Sellers and identity checks'**
  String get secSellers;

  /// No description provided for @secUsers.
  ///
  /// In en, this message translates to:
  /// **'Users list'**
  String get secUsers;

  /// No description provided for @secWallets.
  ///
  /// In en, this message translates to:
  /// **'Customer wallets'**
  String get secWallets;

  /// No description provided for @secPayouts.
  ///
  /// In en, this message translates to:
  /// **'Seller withdrawals'**
  String get secPayouts;

  /// No description provided for @secReports.
  ///
  /// In en, this message translates to:
  /// **'Reports and ledger'**
  String get secReports;

  /// No description provided for @secCoupons.
  ///
  /// In en, this message translates to:
  /// **'Discount codes'**
  String get secCoupons;

  /// No description provided for @secDeals.
  ///
  /// In en, this message translates to:
  /// **'Deals and campaigns'**
  String get secDeals;

  /// No description provided for @secDeliveryAudit.
  ///
  /// In en, this message translates to:
  /// **'Delivery audit'**
  String get secDeliveryAudit;

  /// No description provided for @secActivity.
  ///
  /// In en, this message translates to:
  /// **'Customer and seller activity log'**
  String get secActivity;

  /// No description provided for @tabOrders.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get tabOrders;

  /// No description provided for @tabInbox.
  ///
  /// In en, this message translates to:
  /// **'Inbox'**
  String get tabInbox;

  /// No description provided for @tabMore.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get tabMore;

  /// No description provided for @filterAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get filterAll;

  /// No description provided for @statusPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid'**
  String get statusPaid;

  /// No description provided for @statusProcuring.
  ///
  /// In en, this message translates to:
  /// **'Buying'**
  String get statusProcuring;

  /// No description provided for @statusAttention.
  ///
  /// In en, this message translates to:
  /// **'Needs attention'**
  String get statusAttention;

  /// No description provided for @statusShipped.
  ///
  /// In en, this message translates to:
  /// **'Shipped'**
  String get statusShipped;

  /// No description provided for @statusDelivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get statusDelivered;

  /// No description provided for @statusCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get statusCancelled;

  /// No description provided for @noOrders.
  ///
  /// In en, this message translates to:
  /// **'No orders here'**
  String get noOrders;

  /// No description provided for @noOrdersBody.
  ///
  /// In en, this message translates to:
  /// **'Orders with this status will show here.'**
  String get noOrdersBody;

  /// No description provided for @itemsCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 item} other{{count} items}}'**
  String itemsCount(int count);

  /// No description provided for @testPayment.
  ///
  /// In en, this message translates to:
  /// **'Test payment'**
  String get testPayment;

  /// No description provided for @orderItems.
  ///
  /// In en, this message translates to:
  /// **'Items'**
  String get orderItems;

  /// No description provided for @subtotal.
  ///
  /// In en, this message translates to:
  /// **'Subtotal'**
  String get subtotal;

  /// No description provided for @shipping.
  ///
  /// In en, this message translates to:
  /// **'Shipping'**
  String get shipping;

  /// No description provided for @total.
  ///
  /// In en, this message translates to:
  /// **'Total'**
  String get total;

  /// No description provided for @deliverTo.
  ///
  /// In en, this message translates to:
  /// **'Deliver to'**
  String get deliverTo;

  /// No description provided for @subOrders.
  ///
  /// In en, this message translates to:
  /// **'By shop'**
  String get subOrders;

  /// No description provided for @history.
  ///
  /// In en, this message translates to:
  /// **'History'**
  String get history;

  /// No description provided for @websiteOnlyNote.
  ///
  /// In en, this message translates to:
  /// **'Cancelling, refunding, buying from suppliers and paying sellers stay on the website until the owner approves them in the app.'**
  String get websiteOnlyNote;

  /// No description provided for @openOnWebsite.
  ///
  /// In en, this message translates to:
  /// **'Open on the website'**
  String get openOnWebsite;

  /// No description provided for @notificationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notificationsTitle;

  /// No description provided for @exceptionsTitle.
  ///
  /// In en, this message translates to:
  /// **'Exceptions'**
  String get exceptionsTitle;

  /// No description provided for @tasksTitle.
  ///
  /// In en, this message translates to:
  /// **'Tasks'**
  String get tasksTitle;

  /// No description provided for @unreadCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =0{All read} =1{1 unread} other{{count} unread}}'**
  String unreadCount(int count);

  /// No description provided for @markAllRead.
  ///
  /// In en, this message translates to:
  /// **'Mark all read'**
  String get markAllRead;

  /// No description provided for @noNotifications.
  ///
  /// In en, this message translates to:
  /// **'No notifications'**
  String get noNotifications;

  /// No description provided for @critical.
  ///
  /// In en, this message translates to:
  /// **'Critical'**
  String get critical;

  /// No description provided for @warning.
  ///
  /// In en, this message translates to:
  /// **'Warning'**
  String get warning;

  /// No description provided for @noExceptions.
  ///
  /// In en, this message translates to:
  /// **'Nothing is stuck'**
  String get noExceptions;

  /// No description provided for @noExceptionsBody.
  ///
  /// In en, this message translates to:
  /// **'Failed purchases, stuck orders and warehouse problems show here.'**
  String get noExceptionsBody;

  /// No description provided for @exceptionsSummary.
  ///
  /// In en, this message translates to:
  /// **'{total} open · {urgent} urgent'**
  String exceptionsSummary(int total, int urgent);

  /// No description provided for @urgent.
  ///
  /// In en, this message translates to:
  /// **'Urgent'**
  String get urgent;

  /// No description provided for @assignedTo.
  ///
  /// In en, this message translates to:
  /// **'Assigned to {name}'**
  String assignedTo(String name);

  /// No description provided for @taskPending.
  ///
  /// In en, this message translates to:
  /// **'To do'**
  String get taskPending;

  /// No description provided for @taskInProgress.
  ///
  /// In en, this message translates to:
  /// **'In progress'**
  String get taskInProgress;

  /// No description provided for @taskBlocked.
  ///
  /// In en, this message translates to:
  /// **'Blocked'**
  String get taskBlocked;

  /// No description provided for @taskCompleted.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get taskCompleted;

  /// No description provided for @priorityHigh.
  ///
  /// In en, this message translates to:
  /// **'High'**
  String get priorityHigh;

  /// No description provided for @priorityMedium.
  ///
  /// In en, this message translates to:
  /// **'Medium'**
  String get priorityMedium;

  /// No description provided for @priorityLow.
  ///
  /// In en, this message translates to:
  /// **'Low'**
  String get priorityLow;

  /// No description provided for @overdue.
  ///
  /// In en, this message translates to:
  /// **'Overdue'**
  String get overdue;

  /// No description provided for @newTask.
  ///
  /// In en, this message translates to:
  /// **'New task'**
  String get newTask;

  /// No description provided for @taskTitle.
  ///
  /// In en, this message translates to:
  /// **'What needs doing'**
  String get taskTitle;

  /// No description provided for @create.
  ///
  /// In en, this message translates to:
  /// **'Create'**
  String get create;

  /// No description provided for @taskStart.
  ///
  /// In en, this message translates to:
  /// **'Start'**
  String get taskStart;

  /// No description provided for @taskDone.
  ///
  /// In en, this message translates to:
  /// **'Mark done'**
  String get taskDone;

  /// No description provided for @noTasks.
  ///
  /// In en, this message translates to:
  /// **'No open tasks'**
  String get noTasks;

  /// No description provided for @noTasksBody.
  ///
  /// In en, this message translates to:
  /// **'Tasks you add, and ones made from exceptions, show here.'**
  String get noTasksBody;

  /// No description provided for @approvalsTitle.
  ///
  /// In en, this message translates to:
  /// **'Approvals'**
  String get approvalsTitle;

  /// No description provided for @waitingReview.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 product waiting for review} other{{count} products waiting for review}}'**
  String waitingReview(int count);

  /// No description provided for @noApprovals.
  ///
  /// In en, this message translates to:
  /// **'Nothing to approve'**
  String get noApprovals;

  /// No description provided for @noApprovalsBody.
  ///
  /// In en, this message translates to:
  /// **'Products sellers submit for review show here.'**
  String get noApprovalsBody;

  /// No description provided for @variantsCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 variant} other{{count} variants}}'**
  String variantsCount(int count);

  /// No description provided for @marginPct.
  ///
  /// In en, this message translates to:
  /// **'Lowest margin {pct}'**
  String marginPct(String pct);

  /// No description provided for @approve.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get approve;

  /// No description provided for @reject.
  ///
  /// In en, this message translates to:
  /// **'Reject'**
  String get reject;

  /// No description provided for @approveTitle.
  ///
  /// In en, this message translates to:
  /// **'Publish this product?'**
  String get approveTitle;

  /// No description provided for @approveBody.
  ///
  /// In en, this message translates to:
  /// **'“{title}” goes live in the shop for customers.'**
  String approveBody(String title);

  /// No description provided for @approved.
  ///
  /// In en, this message translates to:
  /// **'Approved and published'**
  String get approved;

  /// No description provided for @rejectTitle.
  ///
  /// In en, this message translates to:
  /// **'Reject this product'**
  String get rejectTitle;

  /// No description provided for @rejectReason.
  ///
  /// In en, this message translates to:
  /// **'Reason'**
  String get rejectReason;

  /// No description provided for @rejectReasonHelp.
  ///
  /// In en, this message translates to:
  /// **'The seller reads this to fix the product.'**
  String get rejectReasonHelp;

  /// No description provided for @rejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected; the seller was told why'**
  String get rejected;

  /// No description provided for @returnsTitle.
  ///
  /// In en, this message translates to:
  /// **'Returns'**
  String get returnsTitle;

  /// No description provided for @noReturns.
  ///
  /// In en, this message translates to:
  /// **'No returns'**
  String get noReturns;

  /// No description provided for @returnRequested.
  ///
  /// In en, this message translates to:
  /// **'Waiting for a decision'**
  String get returnRequested;

  /// No description provided for @returnApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get returnApproved;

  /// No description provided for @returnRejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get returnRejected;

  /// No description provided for @returnRefunding.
  ///
  /// In en, this message translates to:
  /// **'Refunding'**
  String get returnRefunding;

  /// No description provided for @returnRefunded.
  ///
  /// In en, this message translates to:
  /// **'Refunded'**
  String get returnRefunded;

  /// No description provided for @requestsTitle.
  ///
  /// In en, this message translates to:
  /// **'Item requests'**
  String get requestsTitle;

  /// No description provided for @noRequests.
  ///
  /// In en, this message translates to:
  /// **'No item requests'**
  String get noRequests;

  /// No description provided for @untitledRequest.
  ///
  /// In en, this message translates to:
  /// **'Product request'**
  String get untitledRequest;

  /// No description provided for @requestNew.
  ///
  /// In en, this message translates to:
  /// **'New'**
  String get requestNew;

  /// No description provided for @requestQuoted.
  ///
  /// In en, this message translates to:
  /// **'Price sent'**
  String get requestQuoted;

  /// No description provided for @requestListed.
  ///
  /// In en, this message translates to:
  /// **'In the shop'**
  String get requestListed;

  /// No description provided for @requestDeclined.
  ///
  /// In en, this message translates to:
  /// **'Declined'**
  String get requestDeclined;

  /// No description provided for @requestAccepted.
  ///
  /// In en, this message translates to:
  /// **'Accepted'**
  String get requestAccepted;

  /// No description provided for @ourReply.
  ///
  /// In en, this message translates to:
  /// **'Our reply: {reply}'**
  String ourReply(String reply);

  /// No description provided for @qtyCount.
  ///
  /// In en, this message translates to:
  /// **'Qty {count}'**
  String qtyCount(int count);

  /// No description provided for @answer.
  ///
  /// In en, this message translates to:
  /// **'Answer'**
  String get answer;

  /// No description provided for @replyToCustomer.
  ///
  /// In en, this message translates to:
  /// **'Reply to the customer'**
  String get replyToCustomer;

  /// No description provided for @replyHelp.
  ///
  /// In en, this message translates to:
  /// **'Prices are quoted on the website.'**
  String get replyHelp;

  /// No description provided for @declineRequest.
  ///
  /// In en, this message translates to:
  /// **'Decline this request'**
  String get declineRequest;

  /// No description provided for @send.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get send;

  /// No description provided for @moneyTitle.
  ///
  /// In en, this message translates to:
  /// **'Money'**
  String get moneyTitle;

  /// No description provided for @ledgerTitle.
  ///
  /// In en, this message translates to:
  /// **'Ledger'**
  String get ledgerTitle;

  /// No description provided for @ledgerBalanced.
  ///
  /// In en, this message translates to:
  /// **'Balanced'**
  String get ledgerBalanced;

  /// No description provided for @ledgerUnbalanced.
  ///
  /// In en, this message translates to:
  /// **'Not balanced'**
  String get ledgerUnbalanced;

  /// No description provided for @debits.
  ///
  /// In en, this message translates to:
  /// **'Debits'**
  String get debits;

  /// No description provided for @credits.
  ///
  /// In en, this message translates to:
  /// **'Credits'**
  String get credits;

  /// No description provided for @postings.
  ///
  /// In en, this message translates to:
  /// **'Postings'**
  String get postings;

  /// No description provided for @pendingPurchaseApprovals.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 supplier purchase waits for the owner} other{{count} supplier purchases wait for the owner}}'**
  String pendingPurchaseApprovals(int count);

  /// No description provided for @withdrawalsTitle.
  ///
  /// In en, this message translates to:
  /// **'Seller withdrawals'**
  String get withdrawalsTitle;

  /// No description provided for @noWithdrawalsWaiting.
  ///
  /// In en, this message translates to:
  /// **'No withdrawals waiting'**
  String get noWithdrawalsWaiting;

  /// No description provided for @withdrawalsWaiting.
  ///
  /// In en, this message translates to:
  /// **'{count} waiting · {amount}'**
  String withdrawalsWaiting(int count, String amount);

  /// No description provided for @netAfterFee.
  ///
  /// In en, this message translates to:
  /// **'Net {amount}'**
  String netAfterFee(String amount);

  /// No description provided for @payoutRequested.
  ///
  /// In en, this message translates to:
  /// **'Waiting'**
  String get payoutRequested;

  /// No description provided for @payoutPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid'**
  String get payoutPaid;

  /// No description provided for @payoutRejected.
  ///
  /// In en, this message translates to:
  /// **'Refused'**
  String get payoutRejected;
}

class _AdminLocalizationsDelegate extends LocalizationsDelegate<AdminLocalizations> {
  const _AdminLocalizationsDelegate();

  @override
  Future<AdminLocalizations> load(Locale locale) {
    return SynchronousFuture<AdminLocalizations>(lookupAdminLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>['ar', 'de', 'en', 'es', 'fr', 'it'].contains(locale.languageCode);

  @override
  bool shouldReload(_AdminLocalizationsDelegate old) => false;
}

AdminLocalizations lookupAdminLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AdminLocalizationsAr();
    case 'de':
      return AdminLocalizationsDe();
    case 'en':
      return AdminLocalizationsEn();
    case 'es':
      return AdminLocalizationsEs();
    case 'fr':
      return AdminLocalizationsFr();
    case 'it':
      return AdminLocalizationsIt();
  }

  throw FlutterError(
    'AdminLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
