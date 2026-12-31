// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'account_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AccountLocalizationsEn extends AccountLocalizations {
  AccountLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get title => 'Delete your account';

  @override
  String get intro =>
      'This is your account in every Kinan app and on kinan.shop. Deleting it is permanent and cannot be undone.';

  @override
  String get removedHeading => 'Deleted straight away';

  @override
  String get removedProfile =>
      'Your profile: name, email address, phone number and saved addresses';

  @override
  String get removedSignIn =>
      'Your sign-in on every device, and the link to Apple, Google or Facebook';

  @override
  String get removedCards => 'Saved payment cards';

  @override
  String get removedOther =>
      'Your cart, wishlist, followed shops, interests and likes, and what this app keeps on this phone';

  @override
  String get removedReviews =>
      'Reviews and questions you wrote stay on the products without your name';

  @override
  String get keptHeading => 'Kept because the law requires it';

  @override
  String get keptBody =>
      'Records of orders, shipments and payments, including their delivery details, are kept for as long as tax and accounting law requires.';

  @override
  String get checkFailed =>
      'We couldn\'t check your account. Check your connection and try again.';

  @override
  String get retry => 'Try again';

  @override
  String get blockedOrders =>
      'You have an order on its way. You can delete the account once it is delivered or cancelled.';

  @override
  String get blockedReturns =>
      'You have an open return. You can delete the account once it is finished.';

  @override
  String refundBalance(String amount) {
    return 'You still have a refund balance of $amount. It is lost when the account is deleted.';
  }

  @override
  String get refundForfeit => 'I give up my refund balance';

  @override
  String get understand =>
      'I understand that my account will be deleted permanently';

  @override
  String get password => 'Password';

  @override
  String get passwordHelp => 'Enter your password to confirm it\'s you.';

  @override
  String get reauthHelp =>
      'To confirm it\'s you, sign in again to the same account.';

  @override
  String get deleteWithPassword => 'Delete my account';

  @override
  String get deleteWithApple => 'Confirm with Apple and delete';

  @override
  String get deleteWithGoogle => 'Confirm with Google and delete';

  @override
  String get googleWaiting =>
      'Finish in the browser. The account is deleted when you come back.';

  @override
  String get done => 'Your account has been deleted.';

  @override
  String get sessionEnded =>
      'You\'ve been signed out. If your account still exists, sign in and try again.';

  @override
  String get wrongPassword => 'That password isn\'t correct.';

  @override
  String get confirmAgain =>
      'Please confirm it\'s you again, then delete the account.';

  @override
  String get otherAccount =>
      'That sign-in belongs to a different account. Use the account you are signed in with.';

  @override
  String get notAllowed =>
      'This account can\'t be deleted from the app. Please contact support.';

  @override
  String get failed =>
      'We couldn\'t reach Kinan. Your account may not have been deleted. Try again.';

  @override
  String get continueWithFacebook => 'Continue with Facebook';

  @override
  String get continueWithWhatsApp => 'Continue with WhatsApp';

  @override
  String get whatsAppTitle => 'Sign in with WhatsApp';

  @override
  String get mobileNumber => 'Mobile number';

  @override
  String get whatsAppHelp =>
      'With the country code. We send you a 6-digit code on WhatsApp.';

  @override
  String get sendCode => 'Send code';

  @override
  String codeSentTo(String phone) {
    return 'We sent a code to $phone';
  }

  @override
  String get sixDigitCode => '6-digit code';

  @override
  String get nameForNew => 'Your name (new customers)';

  @override
  String get signInWithCode => 'Sign in';

  @override
  String get confirmCode => 'Confirm';

  @override
  String get newCode => 'Send a new code';

  @override
  String get browserWaiting =>
      'Finish signing in in the browser, then come back here.';

  @override
  String get report => 'Report';

  @override
  String get reportTitle => 'Report this';

  @override
  String get reportHint =>
      'Tell us what is wrong. Our team checks every report. Your name is not shown to anyone.';

  @override
  String get reportOffensive => 'Offensive or hateful';

  @override
  String get reportSexual => 'Sexual content';

  @override
  String get reportIllegal => 'Illegal or dangerous';

  @override
  String get reportMisleading => 'False or misleading';

  @override
  String get reportSpam => 'Spam';

  @override
  String get reportOther => 'Something else';

  @override
  String get reportNote => 'Add details (optional)';

  @override
  String get reportSend => 'Send report';

  @override
  String get reportSent => 'Thank you. Our team will check it.';

  @override
  String get reportFailed =>
      'The report could not be sent. Try again, or write to us from kinan.shop/contact.';
}
