// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_account/l10n/sign_in_server_text.dart';

/// The server writes Kinan Ship messages and labels in English; the website shows them in Arabic through
/// `public/assets/i18n-ship.js`. Same Arabic here, so both read the same. Unknown text is shown as the server sent it.
const _ar = <String, String>{
  "Choose a country from the list": "اختر دولة من القائمة",
  "Enter the town or city": "أدخل اسم المدينة",
  "We cannot ship to or from this place": "لا يمكننا الشحن من هذا المكان أو إليه",
  "Add at least one parcel": "أضف طردًا واحدًا على الأقل",
  "Weight must be above 0 and up to 70 kg": "يجب أن يكون الوزن أكبر من 0 وحتى 70 كغ",
  "Each side must be above 0 and up to 270 cm": "يجب أن يكون كل بُعد أكبر من 0 وحتى 270 سم",
  "This parcel is too large for parcel delivery": "هذا الطرد أكبر من الحد المسموح لشحن الطرود",
  "Describe the goods, for example: cotton T-shirts": "صف البضاعة، مثلًا: قمصان قطنية",
  "Enter the value of the goods in euros, up to €10,000": "أدخل قيمة البضاعة باليورو، حتى 10,000 €",
  "Different kinds of goods: from 1 to 50": "أنواع البضاعة: من 1 إلى 50",
  "Prices are not available right now. Try again in a few minutes.": "الأسعار غير متاحة الآن. حاول بعد بضع دقائق.",
  "Too many requests, try again in a few minutes": "طلبات كثيرة. حاول بعد بضع دقائق.",
  "Enter the full name": "أدخل الاسم الكامل",
  "Enter a phone number with the country code": "أدخل رقم هاتف مع رمز الدولة",
  "Enter a valid email address": "أدخل بريدًا إلكترونيًا صحيحًا",
  "Enter the street and house number": "أدخل الشارع ورقم المبنى",
  "The postcode must be the one used for the prices": "يجب أن يكون الرمز البريدي هو نفسه المستخدم في الأسعار",
  "Accept the terms to book": "وافق على الشروط لإتمام الحجز",
  "Confirm the parcel has no prohibited or dangerous goods": "أكّد أن الطرد لا يحتوي على بضائع ممنوعة أو خطرة",
  "These prices have expired. Compare prices again.": "انتهت صلاحية هذه الأسعار. قارن الأسعار مرة أخرى.",
  "Choose one of the offers": "اختر أحد العروض",
  "Booking not found": "الحجز غير موجود",
  "Example prices cannot be booked": "لا يمكن حجز الأسعار التجريبية",
  "The payment page could not be opened. Nothing was charged. Try again.": "تعذر فتح صفحة الدفع. لم يُخصم أي مبلغ. حاول مرة أخرى.",
  "Booking and payment are not open yet. Nothing has been ordered.": "الحجز والدفع غير متاحين بعد. لم يُطلب أي شيء.",
  "No carrier takes this shipment. Try smaller or lighter parcels.": "لا توجد شركة تقبل هذه الشحنة. جرّب طرودًا أصغر أو أخف.",
  "Waiting for payment": "بانتظار الدفع",
  "Paid — booking the carrier": "تم الدفع — جارٍ حجز شركة الشحن",
  "Booked — the carrier will collect the parcel": "تم الحجز — ستستلم شركة الشحن الطرد",
  "Delivered": "تم التسليم",
  "Cancelled": "ملغى",
  "Refund in progress": "جارٍ استرداد المبلغ",
  "Refunded": "تم استرداد المبلغ",
  "Our team is checking this booking": "فريقنا يراجع هذا الحجز",
  "Demo carrier A": "شركة تجريبية أ",
  "Demo carrier B": "شركة تجريبية ب",
  "Demo carrier C": "شركة تجريبية ج",
  "Demo carrier D": "شركة تجريبية د",
  "Express air": "جوي سريع",
  "Economy air": "جوي اقتصادي",
  "Road and sea": "بري وبحري",
  "Tracked post": "بريد مع تتبع",
  "Domestic delivery": "توصيل داخلي",
  "Incorrect email or password": "البريد الإلكتروني أو كلمة المرور غير صحيحة",
  "Account is suspended": "الحساب موقوف",
  "This account uses Google sign-in — tap “Continue with Google”": "هذا الحساب يدخل عبر Google — اضغط «المتابعة باستخدام Google»",
  "This email signs in with Google — tap “Continue with Google”": "هذا البريد يدخل عبر Google — اضغط «المتابعة باستخدام Google»",
  "Sign-in link expired. Please try again.": "انتهت صلاحية رابط الدخول. حاول مرة أخرى.",
  "This account uses Sign in with Apple — tap “Continue with Apple”":
      "هذا الحساب يدخل عبر Apple — اضغط «المتابعة باستخدام Apple» على iPhone، أو اضبط كلمة مرور من متجر Kinan.",
  "Sign in with Apple is not set up yet": "الدخول عبر Apple غير مُعدّ بعد",
  "Sign in with Apple could not be verified": "تعذر التحقق من الدخول عبر Apple. حاول مرة أخرى.",
  "This Apple ID is linked to a staff account": "حساب Apple هذا مرتبط بحساب موظف",
  "Google sign-in is not set up yet": "الدخول عبر Google غير مُعدّ بعد",
  "Update the app and try again": "حدّث التطبيق ثم حاول مرة أخرى",
  "This account cannot sign in": "لا يمكن لهذا الحساب تسجيل الدخول",
  "Your Google email address is not verified": "بريدك في Google غير مُوثّق",
  "Google account mismatch": "حساب Google لا يطابق هذا الحساب",
  "Staff accounts must sign in with email and password": "حسابات الموظفين تدخل بالبريد الإلكتروني وكلمة المرور",
};

/// [text] from the server in the app's language ([language] is `en` or `ar`).
String serverText(String text, String language) =>
    language == 'ar' ? (_ar[text.trim()] ?? signInServerText(text, language)) : signInServerText(text, language);
