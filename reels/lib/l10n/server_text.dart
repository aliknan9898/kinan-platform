// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_account/l10n/sign_in_server_text.dart';
import 'package:kinan_core/l10n/european_text.dart';

/// The server writes its messages in English; same Arabic as the website for the ones Reels can show.
const _ar = <String, String>{
  'Incorrect email or password': 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
  'Account is suspended': 'الحساب موقوف',
  'This account uses Google sign-in — tap “Continue with Google”': 'هذا الحساب يدخل عبر Google — اضغط «المتابعة باستخدام Google»',
  'This account uses Facebook sign-in — tap “Continue with Facebook”':
      'هذا الحساب يدخل عبر Facebook. ادخل من المتجر، أو اضبط كلمة مرور من «نسيت كلمة المرور؟».',
  'This account uses Sign in with Apple — tap “Continue with Apple”':
      'هذا الحساب يدخل عبر Apple — اضغط «المتابعة باستخدام Apple» على iPhone، أو اضبط كلمة مرور من «نسيت كلمة المرور؟».',
  'This email has no Kinan Shop account yet — tap “Create account”': 'لا يوجد حساب في متجر Kinan بهذا البريد — اضغط «إنشاء حساب»',
  'Sign-in link expired. Please try again.': 'انتهت صلاحية رابط الدخول. حاول مرة أخرى.',
  'Google sign-in is not set up yet': 'الدخول عبر Google غير مُعدّ بعد',
  'This email signs in with Google — tap “Continue with Google”': 'هذا البريد يدخل عبر Google — اضغط «المتابعة باستخدام Google»',
  'Sign in with Apple is not set up yet': 'الدخول عبر Apple غير مُعدّ بعد',
  'Sign in with Apple could not be verified': 'تعذر التحقق من الدخول عبر Apple. حاول مرة أخرى.',
  'This Apple ID is linked to a staff account': 'حساب Apple هذا مرتبط بحساب موظف',
  'Update the app and try again': 'حدّث التطبيق ثم حاول مرة أخرى',
  'This account cannot sign in': 'لا يمكن لهذا الحساب تسجيل الدخول',
  'Staff accounts must sign in with email and password': 'حسابات الموظفين تدخل بالبريد وكلمة المرور',
  'Your Google email address is not verified': 'بريدك في Google غير مُوثّق',
  'Google account mismatch': 'حساب Google لا يطابق هذا الحساب',
  'Product not available': 'المنتج غير متاح',
  'Please sign in first': 'سجّل الدخول أولاً',
};

/// [text] from the server in the app's language ([language]: a key of `appLanguages`).
String serverText(String text, String language) =>
    (language == 'ar' ? _ar[text.trim()] : europeanText(text, language)) ?? signInServerText(text, language);
