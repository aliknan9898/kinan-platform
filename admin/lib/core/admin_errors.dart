// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/core/ui/widgets.dart';
import 'package:kinan_core/l10n/app_localizations.dart';
import 'package:kinan_core/l10n/european_text.dart';

import '../features/access/domain/admin_account.dart';
import '../l10n/admin_localizations.dart';

/// The server's Admin messages are English (the website translates them in public/assets/i18n.js); the ones a team
/// member meets in this app are translated here. Unknown text is shown as the server sent it.
const _ar = <String, String>{
  'Incorrect email or password': 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
  'Account is suspended': 'الحساب موقوف',
  'This account uses Google sign-in — tap “Continue with Google”': 'هذا الحساب يستخدم الدخول عبر Google — اضغط «المتابعة باستخدام Google»',
  'This Google account is not allowed to open the admin dashboard': 'حساب Google هذا غير مسموح له بفتح لوحة الإدارة',
  'Google account mismatch': 'حساب Google لا يطابق هذا الحساب',
  'Sign-in link expired. Please try again.': 'انتهت صلاحية رابط الدخول. حاول مرة أخرى.',
  'Too many attempts, try again later': 'محاولات كثيرة، حاول لاحقًا',
};

String serverText(String text, String language) => (language == 'ar' ? _ar[text] : europeanText(text, language)) ?? text;

/// Text for an error, in the app's language.
String adminErrorText(AppLocalizations shared, AdminLocalizations t, String language, Object? error) =>
    error is NotStaffAccount ? t.notStaff : serverText(errorText(shared, error), language);
