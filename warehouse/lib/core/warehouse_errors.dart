// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';

import '../features/access/domain/warehouse_account.dart';
import '../l10n/wh_localizations.dart';

/// The server's warehouse messages are English (the website translates them in public/assets/i18n.js); the ones a team
/// member meets in this app are translated here. Unknown text is shown as the server sent it.
const _ar = <String, String>{
  'Incorrect email or password': 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
  'Account is suspended': 'الحساب موقوف',
  'This account uses Google sign-in — tap “Continue with Google”': 'هذا الحساب يستخدم الدخول عبر Google — اضغط «المتابعة باستخدام Google»',
  'This app is for Kinan staff — this email has no staff account': 'هذا التطبيق لفريق Kinan فقط — لا يوجد حساب موظف بهذا البريد',
  'Tracking number is required': 'رقم التتبع مطلوب',
  'Weight must be in grams, between 1 and 70000 g': 'الوزن بالغرام، بين 1 و70000 غ',
  'Carrier and tracking number are required': 'شركة الشحن ورقم التتبع مطلوبان',
  'Order has not been shipped yet': 'لم يُشحن الطلب بعد',
  'The buyer did not request photo inspection': 'لم يطلب المشتري صور الفحص',
  'Receive all parcels before submitting inspection photos': 'استلم كل الطرود قبل إرسال صور الفحص',
  'A photo is too large': 'الصورة كبيرة جدًا',
  'Not allowed for this account': 'غير مسموح لهذا الحساب',
  'Too many attempts, try again later': 'محاولات كثيرة، حاول لاحقًا',
};

String serverText(String text, String language) => language == 'ar' ? (_ar[text] ?? text) : text;

/// Text for an error, in the app's language.
String whErrorText(AppLocalizations shared, WhLocalizations t, String language, Object? error) =>
    error is NotStaffAccount ? t.notStaff : serverText(errorText(shared, error), language);
