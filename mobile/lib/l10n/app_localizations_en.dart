// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'KINAN';

  @override
  String get homeGuestGreeting => 'Browse freely — no account needed.';

  @override
  String homeSignedInGreeting(String name) {
    return 'Signed in as $name';
  }

  @override
  String get homeExpired => 'Your session ended. Sign in again at checkout — you can keep browsing.';

  @override
  String get accountTitle => 'Account';

  @override
  String get signOut => 'Sign out';

  @override
  String get deleteAccountEntry => 'Delete account';

  @override
  String get deleteTitle => 'Delete your account';

  @override
  String get deleteIntro => 'Deleting your account is permanent. It cannot be undone.';

  @override
  String get deleteRemovedHeading => 'Deleted straight away';

  @override
  String get deleteRemovedProfile => 'Your profile: name, email address and phone number';

  @override
  String get deleteRemovedAddresses => 'Your saved delivery addresses';

  @override
  String get deleteRemovedSignIn => 'Your sign-in sessions and the link to Sign in with Apple or Google';

  @override
  String get deleteRemovedCards => 'Saved payment cards';

  @override
  String get deleteRemovedOther => 'Your wishlist, cart and notification settings, and everything stored in this app on this phone';

  @override
  String get deleteRemovedReviews => 'Reviews you wrote stay on the products, shown as “Kinan customer”';

  @override
  String get deleteKeptHeading => 'Kept because UK law requires it';

  @override
  String get deleteKeptBody =>
      'Records of completed orders and payments — including the delivery details on those orders — are kept for as long as UK tax and accounting law requires (normally 6 years). They are no longer linked to an account you can sign in to, and are used only to meet legal obligations, such as HMRC records, refunds and fraud prevention.';

  @override
  String get deleteChecking => 'Checking your account…';

  @override
  String get deleteCheckFailed => 'We couldn\'t check your account. Check your connection and try again.';

  @override
  String get retry => 'Try again';

  @override
  String deleteBlockedOrders(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'You have $count orders on their way.',
      one: 'You have 1 order on its way.',
    );
    return '$_temp0 You can delete the account once they are delivered or cancelled.';
  }

  @override
  String get deleteBlockedReturns => 'You have an open return. You can delete the account once it is finished.';

  @override
  String deleteRefundBalanceNotice(String amount) {
    return 'You still have a refund balance of $amount. It will be lost when the account is deleted.';
  }

  @override
  String get deleteRefundBalanceForfeit => 'I give up my refund balance';

  @override
  String get deleteUnderstand => 'I understand that my account will be deleted permanently';

  @override
  String get deletePasswordLabel => 'Password';

  @override
  String get deletePasswordHelp => 'Enter your password to confirm it\'s you.';

  @override
  String get deleteReauthHelp => 'To confirm it\'s you, sign in again with the method you use for KINAN.';

  @override
  String get deleteWithPassword => 'Delete my account';

  @override
  String get deleteWithApple => 'Confirm with Apple and delete';

  @override
  String get deleteWithGoogle => 'Confirm with Google and delete';

  @override
  String get deletePhoneLabel => 'Phone number';

  @override
  String get deleteSendCode => 'Send code';

  @override
  String get deleteCodeLabel => '6-digit code';

  @override
  String get deleteWithCode => 'Confirm with code and delete';

  @override
  String get deleteInProgress => 'Deleting your account…';

  @override
  String get deleteDone => 'Your account has been deleted.';

  @override
  String get deleteSessionEnded => 'You\'ve been signed out. If your account still exists, sign in and try again.';

  @override
  String get deleteErrWrongPassword => 'That password isn\'t correct.';

  @override
  String get deleteErrReauth => 'Please confirm it\'s you again, then delete the account.';

  @override
  String get deleteErrMismatch => 'That sign-in belongs to a different account. Use the account you are signed in with.';

  @override
  String get deleteErrNotAllowed => 'This account can\'t be deleted from the app. Please contact support.';

  @override
  String get deleteErrNotSignedIn => 'Sign in to delete your account.';

  @override
  String get deleteErrFailed => 'We couldn\'t reach KINAN. Your account may not have been deleted — try again.';

  @override
  String get deleteWebLink => 'You can also delete your account on kinan.shop (Account → Delete account).';

  @override
  String get linkSignInTitle => 'Sign in to view this';

  @override
  String get linkSignInBody =>
      'This page belongs to your orders. Sign in with the account that placed the order and it opens automatically.';

  @override
  String get linkProductTitle => 'Product';

  @override
  String get linkShopTitle => 'Shop';

  @override
  String linkOrderTitle(String id) {
    return 'Order $id';
  }

  @override
  String linkGroupTitle(String code) {
    return 'Shipment group $code';
  }

  @override
  String get linkTrackingTitle => 'Tracking';

  @override
  String linkTrackingBody(String carrier, String number) {
    return '$carrier $number';
  }

  @override
  String linkReturnTitle(String code) {
    return 'Return $code';
  }

  @override
  String get linkComingSoon => 'Details for this page arrive in a later update of the app.';

  @override
  String get notificationView => 'View';
}
