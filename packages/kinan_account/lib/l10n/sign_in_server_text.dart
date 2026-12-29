// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/l10n/european_text.dart';

/// Arabic for the server's sign-in messages, the same as on the website.
const _ar = <String, String>{
  'Enter your number with the country code, e.g. +356 7912 3456': 'اكتب رقمك مع رمز الدولة، مثال: ‎+356 7912 3456',
  'Sign-in by phone is not available for this country yet — use email or Google':
      'الدخول برقم الهاتف غير متاح لهذه الدولة بعد. استخدم البريد الإلكتروني أو Google',
  'Please wait a minute before asking for a new code': 'انتظر دقيقة قبل طلب رمز جديد',
  'Too many codes for this number — try again in an hour': 'طلبت رموزًا كثيرة لهذا الرقم، حاول بعد ساعة',
  'Enter the 6-digit code': 'اكتب الرمز المكوّن من 6 أرقام',
  'This code has expired — ask for a new one': 'انتهت صلاحية الرمز، اطلب رمزًا جديدًا',
  'Too many wrong codes — ask for a new one': 'محاولات خاطئة كثيرة، اطلب رمزًا جديدًا',
  'That code is not right': 'الرمز غير صحيح',
  'This number signs in with Google or a password': 'هذا الرقم يدخل عبر Google أو بكلمة مرور',
  'This account signs in with Google or a password': 'هذا الحساب يدخل عبر Google أو بكلمة مرور',
  'This account is not active': 'هذا الحساب غير نشط',
  'Account is suspended': 'الحساب موقوف',
  'Sign-in with WhatsApp is not set up yet': 'الدخول عبر واتساب غير مُعدّ بعد',
  'Sign-in by phone is not set up yet': 'الدخول برقم الهاتف غير مُعدّ بعد',
  'Facebook sign-in is not set up yet': 'الدخول عبر فيسبوك غير مُعدّ بعد',
  'Your Facebook account does not share an email address. Sign in with your phone number or email instead.':
      'حسابك في فيسبوك لا يشارك بريدًا إلكترونيًا. ادخل برقم هاتفك أو ببريدك بدلًا من ذلك.',
  'This Kinan account is linked to another Facebook account': 'حساب Kinan هذا مرتبط بحساب فيسبوك آخر',
  'Google sign-in is not set up yet': 'الدخول عبر Google غير مُعدّ بعد',
  'Your Google email address is not verified': 'بريدك في Google غير مُوثّق',
  'Google account mismatch': 'حساب Google لا يطابق هذا الحساب',
  'This email signs in with Google — tap “Continue with Google”': 'هذا البريد يدخل عبر Google — اضغط «المتابعة باستخدام Google»',
  'Sign in with Apple is not set up yet': 'الدخول عبر Apple غير مُعدّ بعد',
  'Sign in with Apple could not be verified': 'تعذر التحقق من الدخول عبر Apple. حاول مرة أخرى.',
  'This Apple ID is linked to a staff account': 'حساب Apple هذا مرتبط بحساب موظف',
  'Staff accounts must sign in with email and password': 'حسابات الموظفين تدخل بالبريد وكلمة المرور',
  'Sign-in link expired. Please try again.': 'انتهت صلاحية رابط الدخول. حاول مرة أخرى.',
  'Update the app and try again': 'حدّث التطبيق ثم حاول مرة أخرى',
  'This account cannot sign in': 'لا يمكن لهذا الحساب تسجيل الدخول',
};

/// Messages that go on with the provider's own words, which are for the log, not for the customer.
const _start = <String, (String, String)>{
  'The code could not be sent': ('The code could not be sent. Try again later.', 'تعذّر إرسال الرمز. حاول لاحقًا.'),
  'Facebook sign-in failed': ('Facebook sign-in failed. Try again.', 'تعذّر الدخول عبر فيسبوك. حاول مرة أخرى.'),
  'Google sign-in failed': ('Google sign-in failed. Try again.', 'تعذّر الدخول عبر Google. حاول مرة أخرى.'),
  'Sign in with Apple failed': ('Sign in with Apple failed. Try again.', 'تعذّر الدخول عبر Apple. حاول مرة أخرى.'),
};

/// [text] from the server in the app's language ([language]: a key of `appLanguages`); text that is not about
/// signing in is returned as it came.
String signInServerText(String text, String language) {
  final arabic = language == 'ar';
  final european = europeanText(text, language);
  if (european != null) return european;
  for (final MapEntry(key: start, value: (en, ar)) in _start.entries) {
    if (text.startsWith(start)) return arabic ? ar : en;
  }
  return arabic ? _ar[text.trim()] ?? text : text;
}
