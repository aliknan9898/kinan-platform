import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'admin_localizations_ar.dart';
import 'admin_localizations_en.dart';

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
  static const List<Locale> supportedLocales = <Locale>[Locale('ar'), Locale('en')];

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
}

class _AdminLocalizationsDelegate extends LocalizationsDelegate<AdminLocalizations> {
  const _AdminLocalizationsDelegate();

  @override
  Future<AdminLocalizations> load(Locale locale) {
    return SynchronousFuture<AdminLocalizations>(lookupAdminLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>['ar', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_AdminLocalizationsDelegate old) => false;
}

AdminLocalizations lookupAdminLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AdminLocalizationsAr();
    case 'en':
      return AdminLocalizationsEn();
  }

  throw FlutterError(
    'AdminLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
