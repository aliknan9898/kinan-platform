// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.

import 'package:kinan_core/l10n/european_text.dart';

/// The server writes warehouse messages in English; the website shows them in Arabic through `public/assets/i18n.js`
/// and `i18n-staff.js`. Same Arabic here, so both read the same. Unknown text is shown as the server sent it.
const _ar = <String, String>{
  'Tracking number is required': 'رقم التتبع مطلوب',
  'Weight must be in grams, between 1 and 70000 g': 'يجب أن يكون الوزن بالغرام، بين 1 و70000 غ',
  'This parcel belongs to another customer’s order — check the Kinan ID': 'هذا الطرد يخص طلب عميل آخر. تحقق من معرّف Kinan',
  'Parcel is already packed in a shipment': 'الطرد مغلّف بالفعل في شحنة',
  'Store it under this customer’s Kinan ID': 'خزّنه تحت معرّف هذا العميل',
  'Put it on the unmatched shelf and link it to an order': 'ضعه على رف غير المطابق واربطه بطلب',
  'Keep it apart: quality check failed': 'اعزله: فشل فحص الجودة',
  'Wait for the buyer to approve inspection photos': 'انتظر موافقة المشتري على صور الفحص',
  'Take inspection photos for the requested items': 'التقط صور الفحص للمنتجات المطلوبة',
  'All parcels are here: pack and ship the order': 'وصلت جميع الطرود. غلّف الطلب واشحنه.',
  'Keep it apart: this order was cancelled or refunded. Do not ship it': 'اعزله: هذا الطلب ملغى أو مُسترد. لا تشحنه',
  'All parcels are here: store it until the customer asks to ship': 'وصلت جميع الطرود: خزّنه حتى يطلب العميل الشحن',
  'This parcel has already left or was packed in a box': 'هذا الطرد غادر المستودع أو وُضع داخل صندوق',
  'This order is closed, already shipped or not paid yet': 'هذا الطلب مغلق أو شُحن بالفعل أو لم يُدفع بعد',
  'This parcel belongs to another customer — check the Kinan ID': 'هذا الطرد يخص عميلاً آخر. تحقق من معرّف Kinan',
  'Invalid shipping cost': 'تكلفة الشحن غير صالحة',
  'A label for this order is already being made. Wait a moment and refresh.':
      'يجري الآن إصدار بوليصة لهذا الطلب. انتظر قليلاً ثم حدّث الصفحة.',
  'Receive all parcels before submitting inspection photos': 'استلم جميع الطرود قبل إرسال صور الفحص',
  'The buyer did not request photo inspection': 'لم يطلب المشتري الفحص بالصور',
  'The buyer has already approved the photos': 'وافق المشتري على الصور بالفعل',
  'Add at least one photo': 'أضف صورة واحدة على الأقل',
  'Up to 8 photos per order': 'حتى 8 صور لكل طلب',
  'A photo is too large': 'حجم إحدى الصور كبير جداً',
  'Not found': 'غير موجود',
  'Order not found': 'الطلب غير موجود',
  'Order has not been shipped yet': 'لم يُشحن الطلب بعد',
  'Carrier and tracking number are required': 'شركة الشحن ورقم التتبع مطلوبان',
  'No label for this shipment': 'لا توجد بوليصة لهذه الشحنة',
  'Expected': 'متوقع',
  'Received': 'تم الاستلام',
  'QC failed': 'فشل الفحص',
  'Packed': 'تم التغليف',
  'Ready to ship': 'جاهز للشحن',
  'Awaiting parcels': 'بانتظار الطرود',
  'Needs attention': 'يحتاج مراجعة',
  'Other': 'أخرى',
  'Incorrect email or password': 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
  'Account is suspended': 'الحساب موقوف',
  'This account uses Google sign-in — tap “Continue with Google”': 'هذا الحساب يدخل عبر Google — اضغط «المتابعة باستخدام Google»',
  'Sign-in link expired. Please try again.': 'انتهت صلاحية رابط الدخول. حاول مرة أخرى.',
  'Google sign-in is not set up yet': 'الدخول عبر Google غير مُعدّ بعد',
  'Update the app and try again': 'حدّث التطبيق ثم حاول مرة أخرى',
  'This account cannot sign in': 'لا يمكن لهذا الحساب تسجيل الدخول',
  'This Google account is not allowed to open the admin dashboard':
      'حساب Google هذا غير مسموح له. موظفو المستودع يدخلون بالبريد وكلمة المرور.',
  'Your Google email address is not verified': 'بريدك في Google غير مُوثّق',
  'Google account mismatch': 'حساب Google لا يطابق هذا الحساب',
};

final _more = RegExp(r'^Store it: (\d+) more parcel\(s\) for this order to come$');

/// [text] from the server in the app's language ([language]: a key of `appLanguages`).
String serverText(String text, String language) {
  if (_more.firstMatch(text.trim()) case final m?) {
    return switch (language) {
      'ar' => 'خزّنه: بقي ${m[1]} طرد لهذا الطلب',
      'fr' => 'À stocker : encore ${m[1]} colis attendus pour cette commande',
      'de' => 'Einlagern: noch ${m[1]} Paket(e) für diese Bestellung erwartet',
      'it' => 'Da conservare: mancano ancora ${m[1]} pacchi per questo ordine',
      'es' => 'Guárdalo: faltan ${m[1]} paquete(s) de este pedido',
      _ => text,
    };
  }
  return (language == 'ar' ? _ar[text.trim()] : europeanText(text, language)) ?? text;
}
