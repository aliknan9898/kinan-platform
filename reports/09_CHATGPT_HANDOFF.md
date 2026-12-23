# 09 — تسليم المشروع (KINAN Shop — تطبيق Flutter أصلي)

## 1. معلومات المشروع
- المستودع: `kinan-platform`. الفرع: `feat/mobile-native-pwa-parity` (مرفوع، **غير مدموج** في `main`، ولم يُنشر أي شيء).
- آخر Commit: `1117818`. التطبيق في `mobile/` (Flutter 3.50.3 / Dart 3.14، Riverpod، Dio واحد، Clean Architecture).
- مرجع التصميم والوظائف (Source of Truth): `public/shop.html`، وجدول المسارات في السطر 919. **لم يُعدَّل**.
- الخادم وقاعدة البيانات هما نفسهما للموقع والتطبيق. مسارات التطبيق الخاصة تحت `/api/v1` (`src/routes/mobileV1.js`).
- معرّف التطبيق: Android `shop.kinan.app`، iOS `shop.kinan.app`، ولم يتغيّرا.
- اقرأ قبل أي عمل: `CLAUDE.md` و`mobile/CLAUDE.md` (قواعد MUST)، ثم التقارير 01–08 في هذا المجلد.

## 2. أسماء متغيرات الإعداد (الأسماء فقط، بدون قيم)
في `mobile/config/<flavor>.json`:
- **معبّأة:** `FLAVOR`، `API_BASE_URL`، `API_PREFIX`، `ENABLE_HTTP_LOGS`.
- **فارغة حاليًا في prod:** `GOOGLE_SERVER_CLIENT_ID`، `GOOGLE_IOS_CLIENT_ID`، `FIREBASE_API_KEY`، `FIREBASE_PROJECT_ID`، `FIREBASE_MESSAGING_SENDER_ID`، `FIREBASE_ANDROID_APP_ID`، `FIREBASE_IOS_APP_ID`.

خارج المستودع (أسرار، لا توضع في التطبيق أبدًا):
- ملف `android/key.properties` ومخزن مفتاح الرفع.
- أسرار بيئة `release` في GitHub.
- `STRIPE_SECRET_KEY` و`STRIPE_WEBHOOK_SECRET` (للخادم فقط).

## 3. تعليمات لـ ChatGPT (أو أي وكيل برمجي)
1. اعمل على الفرع `feat/mobile-…` فقط. لا تدمج في `main`، فـ `render.yaml` ينشر `main` تلقائيًا.
2. قبل كل Commit: `flutter analyze` بدون مشاكل، و`flutter test` ناجح، و`dart format --line-length 140 lib test`، و`python3 tool/check_store_compliance.py`، و`python3 tool/check_native_config.py`.
3. لا تعدّل `public/shop.html` إلا بموافقة المالك. انسخ التصميم منه بدقة؛ لا تخترع تصميمًا.
4. الشاشات لا تستدعي Dio مباشرة. المسار: شاشة ← provider ← repository ← `KinanApiClient` + `KinanPaths`. والمال لا يكون `double`.
5. ممنوع في التطبيق: محفظة، نقاط، بطاقات هدايا، اشتراكات، رصيد متجر (App Store 3.1.3). الماسح يرفض هذه الكلمات حتى في التعليقات.
6. ممنوع إضافة صلاحية Android (موقع، صور، تخزين…) دون موافقة المالك وتحديث Data Safety.
7. النصوص في ملفات ARB فقط (`lib/l10n/app_en.arb` و`app_ar.arb`)، ثم `flutter gen-l10n`. استعمل `EdgeInsetsDirectional`.
8. الاختبارات تستعمل `test/support/fake_http.dart`، لا شبكة حقيقية.
9. أي بيانات جديدة تُخزَّن على الهاتف تحتاج دالة مسح في `lib/composition.dart` (`localDataErasersProvider`) مع اختبار.
10. لا تدّعِ بناء IPA أو APK دون بناء فعلي ناجح.

## 4. المهام غير المكتملة

### TASK-001
- **CX-09** Shopping flow added under integration_test with a shared mock widget test. APK and AAB commands exited 1. No Android device or emulator detected.
- **العنوان:** بناء APK و AAB لنظام Android
- **الأولوية:** P0
- **المنصة:** Android
- **حالة المهمة:** ⛔ محجوبة في بيئة العمل
- **وصف المشكلة:** لم يُبنَ أي APK أو AAB.
- **سبب عدم اكتمالها:** Android SDK غير مثبّت، وتنزيله محجوب.
- **ما تم تنفيذه:** إعدادات Gradle (`targetSdk 36`، `minSdk 24`، R8) وفحص `check_native_config.py` ناجح.
- **ما تمت تجربته:** تنزيل `https://dl.google.com/android/repository/...`.
- **رسالة الخطأ الفعلية:** `curl: (56) CONNECT tunnel failed, response 403` (المضيف `dl.google.com` غير مسموح في الشبكة).
- **مسارات الملفات:** `mobile/android/app/build.gradle.kts`، `.github/workflows/mobile-ci.yml`
- **أرقام الأسطر:** build.gradle.kts 22–38؛ mobile-ci.yml 53–72 (job `android-bundle`)
- **الحل التقني المقترح:** البناء على جهاز فيه Android Studio، أو تشغيل `mobile-ci` يدويًا (workflow_dispatch)، أو فتح PR ليعمل job `android-bundle`.
- **التعديلات المطلوبة:** لا يوجد في الكود.
- **الأوامر المطلوبة:** `flutter build apk --release --flavor prod --dart-define-from-file=config/prod.json` ثم `flutter build appbundle --release --flavor prod --dart-define-from-file=config/prod.json`
- **الأدوات المطلوبة:** Android SDK 36 و JDK 21.
- **الصلاحيات المطلوبة:** موافقة المالك على تشغيل CI أو فتح PR.
- **الاعتماد على مهام أخرى:** TASK-003 للتوقيع.
- **طريقة الاختبار:** تثبيت الـ APK على جهاز حقيقي وتجربة التصفح والسلة والدفع التجريبي.
- **معايير القبول:** ملف `app-prod-release.aab` يُبنى بنجاح ويعمل على جهازين (Android 10 و Android 15 أو أحدث).

### TASK-002
- **العنوان:** بناء IPA والتحضير لـ TestFlight
- **الأولوية:** P0
- **المنصة:** iOS
- **حالة المهمة:** ⛔
- **وصف المشكلة:** لا يوجد IPA.
- **سبب عدم اكتمالها:** يلزم macOS و Xcode، والبيئة الحالية Linux.
- **ما تم تنفيذه:** ملف entitlements، وملف Privacy manifest، وتسجيل الدخول بـ Apple في الكود، وفحص الإعدادات ناجح.
- **ما تمت تجربته:** لا يمكن على Linux.
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `mobile/ios/Runner/Runner.entitlements`، `mobile/ios/Runner/PrivacyInfo.xcprivacy`، `.github/workflows/mobile-ci.yml`
- **أرقام الأسطر:** mobile-ci.yml 80–99 (job `ios-archive`)
- **الحل التقني المقترح:** البناء على Mac، أو تشغيل job `ios-archive` بعد موافقة المالك (دقائق macOS قد تكون مدفوعة).
- **التعديلات المطلوبة:** `aps-environment` قيمته الآن `development`، ويجب أن يكون `production` في نسخة التوزيع (أو تتولّاه إعدادات التصدير).
- **الأوامر المطلوبة:** `flutter build ipa --release --dart-define-from-file=config/prod.json`
- **الأدوات المطلوبة:** Xcode 16 أو أحدث.
- **الصلاحيات المطلوبة:** حساب Apple Developer، وشهادة توزيع، وProvisioning profile.
- **الاعتماد على مهام أخرى:** TASK-004.
- **طريقة الاختبار:** TestFlight داخلي على iPhone و iPad.
- **معايير القبول:** IPA موقّع يُرفع إلى App Store Connect بعد موافقة المالك.

### TASK-003
- **العنوان:** توقيع Android و Play App Signing
- **الأولوية:** P0
- **المنصة:** Android
- **حالة المهمة:** ⛔ تحتاج المالك
- **وصف المشكلة:** لا يوجد مفتاح رفع.
- **سبب عدم اكتمالها:** يُمنع إنشاء مفاتيح توقيع دون موافقة المالك.
- **ما تم تنفيذه:** Gradle يقرأ `key.properties` إن وُجد.
- **ما تمت تجربته:** —
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `mobile/android/app/build.gradle.kts`
- **أرقام الأسطر:** —
- **الحل التقني المقترح:** المالك ينشئ upload key ويسجّل في Play App Signing، ثم يضيف الأسرار إلى بيئة `release` في GitHub.
- **التعديلات المطلوبة:** لا شيء في الكود.
- **الأوامر المطلوبة:** `keytool -genkeypair` (يشغّله المالك).
- **الأدوات المطلوبة:** JDK.
- **الصلاحيات المطلوبة:** حساب Google Play Console.
- **الاعتماد على مهام أخرى:** —
- **طريقة الاختبار:** job `android-signed-bundle`.
- **معايير القبول:** AAB موقّع يقبله Play Console في المسار الداخلي.

### TASK-004
- **العنوان:** Firebase و FCM و APNs (الإشعارات)
- **الأولوية:** P1
- **المنصة:** Android و iOS
- **حالة المهمة:** 🟠 الكود جاهز والإعداد ناقص
- **وصف المشكلة:** قيم `FIREBASE_*` فارغة، فلن يُسجَّل رمز الإشعارات.
- **سبب عدم اكتمالها:** يلزم مشروع Firebase ومفتاح APNs، وهما عند المالك.
- **ما تم تنفيذه:**
  - تسجيل الرمز في `POST /api/push/devices` وإلغاؤه عند تسجيل الخروج (`lib/features/auth/presentation/auth_controller.dart:54`).
  - تمرير روابط الإشعارات عبر محلّل allowlist.
  - قناة افتراضية مسجّلة في الـ manifest.
- **ما تمت تجربته:** اختبارات `test/app/links_and_push_test.dart` (ناجحة، برسائل وهمية).
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `mobile/lib/core/push/`، `mobile/config/prod.json`
- **أرقام الأسطر:** —
- **الحل التقني المقترح:** إنشاء تطبيقَي Android و iOS في Firebase، وتعبئة القيم العامة في `config/prod.json`، ورفع مفتاح APNs (.p8) إلى Firebase.
- **التعديلات المطلوبة:** تعبئة القيم فقط.
- **الأوامر المطلوبة:** —
- **الأدوات المطلوبة:** Firebase Console.
- **الصلاحيات المطلوبة:** المالك.
- **الاعتماد على مهام أخرى:** TASK-001 و TASK-002 للتجربة على جهاز.
- **طريقة الاختبار:** إرسال إشعار طلب تجريبي (بيئة غير إنتاجية)، ثم الضغط عليه ليفتح صفحة الطلب.
- **معايير القبول:** الإشعار يصل على Android و iOS ويفتح الشاشة الصحيحة، ويُلغى تسجيل الرمز بعد تسجيل الخروج.
- **ملاحظات:**
  - عدّاد الإشعارات على أيقونة التطبيق (badge) غير منفّذ.
  - زر تفعيل الإشعارات وإيقافها غير موجود في التفضيلات.

### TASK-005
- **العنوان:** معرّفات Google Sign-In وخدمة Sign in with Apple
- **الأولوية:** P1
- **المنصة:** Android و iOS
- **حالة المهمة:** 🟠
- **وصف المشكلة:** `GOOGLE_SERVER_CLIENT_ID` و`GOOGLE_IOS_CLIENT_ID` فارغان.
- **سبب عدم اكتمالها:** تُنشأ في Google Cloud Console من حساب المالك.
- **ما تم تنفيذه:** الأزرار والتدفق في `mobile/lib/features/auth/presentation/sign_in_panel.dart`.
- **ما تمت تجربته:** اختبارات واجهة فقط.
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `mobile/config/prod.json`، `src/` (`/api/auth/google` و`/api/auth/apple`)
- **أرقام الأسطر:** —
- **الحل التقني المقترح:** إنشاء OAuth clients (Android مع SHA-1 لمفتاح Play، و iOS، و Web/server) وتفعيل Sign in with Apple للـ bundle.
- **التعديلات المطلوبة:** القيم فقط.
- **الأوامر المطلوبة:** —
- **الأدوات المطلوبة:** Google Cloud Console و Apple Developer.
- **الصلاحيات المطلوبة:** المالك.
- **الاعتماد على مهام أخرى:** TASK-003 (بصمة SHA-1).
- **طريقة الاختبار:** تسجيل دخول حقيقي على جهاز.
- **معايير القبول:** يعمل الدخول بـ Google على النظامين، وبـ Apple على iOS.

### TASK-006
- **CX-03** Added saved address selection, address sheet, coupon and shipping summary. Payment flow unchanged. Flutter tests passed: 150. Static analysis and both compliance checks passed.

> The following notes describe the original handoff before CX-03. See the update above for current progress.

- **العنوان:** صفحة الدفع (checkout) بتصميم الموقع
- **الأولوية:** P1
- **المنصة:** Android و iOS
- **حالة المهمة:** 🟡
- **وصف المشكلة:** الدفع يعمل، لكن بتصميم Material القديم.
- **سبب عدم اكتمالها:** الوقت.
- **ما تم تنفيذه:** العنوان، والشحن، و Stripe PaymentSheet، و idempotency.
- **ما تمت تجربته:** اختبارات واجهة موجودة سابقًا.
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `mobile/lib/features/cart_checkout/presentation/checkout_screen.dart`، و`public/shop.html` (`checkout()`)
- **أرقام الأسطر:** checkout_screen.dart 55 وما بعده؛ shop.html 1854–2010
- **الحل التقني المقترح:**
  - إعادة البناء بمكوّنات `kinan_ui.dart` (KPanel و KField و KButton).
  - دفتر العناوين (`addressBookProvider`) بدل الإدخال الحر.
  - ملخص بنفس ترتيب الموقع.
- **التعديلات المطلوبة:** ملف الشاشة و ARB.
- **الأوامر المطلوبة:** أوامر الفحص في القسم 3.
- **الأدوات المطلوبة:** Flutter.
- **الصلاحيات المطلوبة:** لا شيء.
- **الاعتماد على مهام أخرى:** —
- **طريقة الاختبار:** اختبارات واجهة، ثم مقارنة لقطة مع الموقع عبر `tool/qa/native_shots_test.dart`.
- **معايير القبول:** لقطة مطابقة، وتمر كل اختبارات الدفع الحالية.
- **قيد مهم:** لا تغيّر مفتاح idempotency، ولا تضف إعادة محاولة لطلب الدفع.

### TASK-007
- **CX-01** Added journey, direct parcels, storage, inspection, reports, threads, reviews and authenticated PDF sharing. Device checks pending. Flutter tests passed: 149. Static analysis and both compliance checks passed.

> The following notes describe the original handoff before CX-01. See the update above for current progress.

- **العنوان:** صفحة تفاصيل الطلب كاملة كما في الموقع
- **الأولوية:** P1
- **المنصة:** Android و iOS
- **حالة المهمة:** 🟡
- **وصف المشكلة:** تم ترتيب الرأس فقط.
- **سبب عدم اكتمالها:** الوقت.
- **ما تم تنفيذه:**
  - الرأس، والحالة، وزر الدفع، والتجميع (consolidation)، والشحنات، والإرجاع.
  - قائمة المنتجات، والملخص المالي مع الكوبون، وعنوان التوصيل، وإلغاء الطلب مع تأكيد (Commit يلي `3632651`).
- **ما تمت تجربته:** اختبارات الروابط والإشعارات.
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `mobile/lib/features/orders_tracking/presentation/orders_screens.dart`، و`public/shop.html` (`orderDetail` و`trackSteps` و`returnsBox`)
- **أرقام الأسطر:** orders_screens.dart 214–400؛ shop.html 2168–2360
- **الحل التقني المقترح:** إضافة ما ينقص من الموقع:
  - خطوات الرحلة (STEPS و DIRECT_STEPS)؛
  - لوحات الطرود المباشرة؛
  - الرسائل (`/api/buyer/orders/:id/messages`)؛
  - صور الفحص (QC) والموافقة عليها؛
  - الفاتورة PDF: تحتاج تنزيلها بجلسة التطبيق ثم مشاركتها، لأن فتح الرابط في المتصفح لا يحمل الجلسة؛
  - زر "Report a delivery problem"؛
  - كتابة تقييم المنتج من صفحة الطلب (`POST /api/buyer/orders/:id/reviews`).
- **التعديلات المطلوبة:**
  - في الطبقة domain: إضافة حقول `lines` و`shipping_address` و`timeline` و`direct`.
  - في طبقة data: قراءة هذه الحقول من الـ JSON.
  - في طبقة presentation: عرضها في الصفحة.
- **الأوامر المطلوبة:** أوامر الفحص في القسم 3.
- **الأدوات المطلوبة:** Flutter.
- **الصلاحيات المطلوبة:** لا شيء.
- **الاعتماد على مهام أخرى:** —
- **طريقة الاختبار:** fixture من الخادم المحلي، ثم اختبار واجهة، ثم لقطة.
- **معايير القبول:** كل قسم في صفحة الموقع له مقابل في التطبيق.

### TASK-008
- **CX-02** Select and confirm hiding finished orders, then refresh. Stored orders show a warning badge. Flutter tests passed: 151. Static analysis and both compliance checks passed.

> The following notes describe the original handoff before CX-02. See the update above for current progress.

- **العنوان:** تحديد الطلبات المنتهية وحذفها من القائمة
- **الأولوية:** P2
- **المنصة:** Android و iOS
- **حالة المهمة:** ❌
- **وصف المشكلة:** زر "Select" وحذف الطلبات المسلّمة أو الملغاة من القائمة غير موجود.
- **سبب عدم اكتمالها:** الوقت.
- **ما تم تنفيذه:** القائمة بتصميم الموقع.
- **ما تمت تجربته:** —
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `orders_screens.dart` (`_OrdersList`، السطر 69)، `domain/order_summary.dart`، و`public/shop.html` (`wireOrderSelect`، السطر 2152)
- **أرقام الأسطر:** انظر المسارات.
- **الحل التقني المقترح:** إضافة دالة `hide(ids)` في المستودع (`POST /api/buyer/orders/hide`)، ووضع تحديد، ونافذة تأكيد، وشارة "Stored" عند `hold`.
- **التعديلات المطلوبة:** في domain و data و presentation، إضافة إلى ARB.
- **الأوامر المطلوبة:** أوامر الفحص في القسم 3.
- **الأدوات المطلوبة:** Flutter.
- **الصلاحيات المطلوبة:** لا شيء.
- **الاعتماد على مهام أخرى:** —
- **طريقة الاختبار:** اختبار واجهة مع fake HTTP يتحقق من جسم الطلب.
- **معايير القبول:** لا يمكن تحديد إلا الطلبات المنتهية، وبعد الحذف تُحدَّث القائمة.

### TASK-009
- **CX-04** Lookup by order reference and email from guest Orders or Help. Flutter tests passed: 153. Static analysis and both compliance checks passed.

> The following notes describe the original handoff before CX-04. See the update above for current progress.

- **العنوان:** تتبّع الطلب للزائر (`#/track`)
- **الأولوية:** P2
- **المنصة:** Android و iOS
- **حالة المهمة:** ❌
- **وصف المشكلة:** لا توجد صفحة تتبّع برقم الطلب والبريد للزائر.
- **سبب عدم اكتمالها:** الوقت.
- **ما تم تنفيذه:** —
- **ما تمت تجربته:** —
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `public/shop.html` (`trackPage`، السطر 878)
- **أرقام الأسطر:** 878
- **الحل التقني المقترح:** شاشة نموذج ← `POST /api/track {ref, email}` ← عرض الرحلة.
- **التعديلات المطلوبة:**
  - إضافة مسار في `KinanPaths`.
  - إنشاء repository وشاشة.
  - ربط زر "Track order" من صفحة الحساب.
- **الأوامر المطلوبة:** أوامر الفحص في القسم 3.
- **الأدوات المطلوبة:** Flutter.
- **الصلاحيات المطلوبة:** لا شيء.
- **الاعتماد على مهام أخرى:** —
- **طريقة الاختبار:** اختبار واجهة.
- **معايير القبول:** الزائر يرى حالة طلبه بإدخال الرقم والبريد.

### TASK-010
- **CX-05** Gallery search, ranked results, quotes and preview. No camera access. Flutter tests passed: 154. Static analysis and both compliance checks passed.

> The following notes describe the original handoff before CX-05. See the update above for current progress.

- **العنوان:** البحث بالصورة (`#/photo` و`#/photo/item`)
- **الأولوية:** P2
- **المنصة:** Android و iOS
- **حالة المهمة:** ❌
- **وصف المشكلة:** أيقونة الكاميرا في البحث وصفحتا البحث بالصورة غير موجودة.
- **سبب عدم اكتمالها:** تحتاج منتقي صور أو كاميرا. منتقي الصور مسموح بلا صلاحية، أما الكاميرا المباشرة فتحتاج موافقة المالك على صلاحية CAMERA.
- **ما تم تنفيذه:** —
- **ما تمت تجربته:** —
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `public/shop.html` (`photoSource` في السطر 2832 و`photoPrices` في السطر 2913)، و`mobile/lib/features/catalog/presentation/store_top_bar.dart`
- **أرقام الأسطر:** انظر المسارات.
- **الحل التقني المقترح:** استخدام `image_picker` (Photo Picker أو PHPicker) ثم رفع الصورة إلى نفس endpoint الموقع.
- **التعديلات المطلوبة:** مسار في `KinanPaths`، و repository، وشاشتان، وأيقونة في شريط البحث.
- **الأوامر المطلوبة:** أوامر الفحص في القسم 3.
- **الأدوات المطلوبة:** Flutter.
- **الصلاحيات المطلوبة:** موافقة المالك إن احتجنا الكاميرا.
- **الاعتماد على مهام أخرى:** —
- **طريقة الاختبار:** اختبار واجهة، ثم جهاز حقيقي.
- **معايير القبول:** يظهر للمستخدم منتجات مشابهة لصورة يختارها.

### TASK-011
- **CX-06** Signed-in requests and quote acceptance into cart. Flutter tests passed: 155. Static analysis and both compliance checks passed.

> The following notes describe the original handoff before CX-06. See the update above for current progress.

- **العنوان:** طلب منتج غير موجود (`#/request`)
- **الأولوية:** P3
- **المنصة:** Android و iOS
- **حالة المهمة:** ❌
- **وصف المشكلة:** الصفحة غير موجودة في التطبيق.
- **سبب عدم اكتمالها:** الوقت.
- **ما تم تنفيذه:** —
- **ما تمت تجربته:** —
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `public/shop.html` (`requestPage`، السطر 3110)
- **أرقام الأسطر:** 3110
- **الحل التقني المقترح:** `GET/POST /api/buyer/requests` مع شاشة قائمة ونموذج.
- **التعديلات المطلوبة:** في domain و data و presentation، إضافة إلى ARB.
- **الأوامر المطلوبة:** أوامر الفحص في القسم 3.
- **الأدوات المطلوبة:** Flutter.
- **الصلاحيات المطلوبة:** لا شيء.
- **الاعتماد على مهام أخرى:** —
- **طريقة الاختبار:** اختبار واجهة.
- **معايير القبول:** إرسال طلب وظهوره في القائمة.

### TASK-012
- **العنوان:** رابط مشاركة السلة (`#/add/:spec`)
- **الأولوية:** P3
- **المنصة:** Android و iOS
- **حالة المهمة:** ❌
- **وصف المشكلة:** فتح رابط سلة مشتركة لا يضيف المنتجات.
- **سبب عدم اكتمالها:** يحتاج إضافة مسار إلى الـ allowlist، والقاعدة تفرض تغيير 4 أماكن معًا.
- **ما تم تنفيذه:** —
- **ما تمت تجربته:** —
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:**
  - `public/shop.html` (`addLink`، السطر 1769)
  - `mobile/lib/core/deep_link/deep_link_parser.dart`
  - `src/services/appLinks.js`
  - `mobile/deploy/well-known/`
  - `AndroidManifest.xml`
- **أرقام الأسطر:** —
- **الحل التقني المقترح:** `GET /api/catalog/lines?items=` ثم الإضافة إلى السلة.
- **التعديلات المطلوبة:** في الأماكن الأربعة معًا.
- **الأوامر المطلوبة:** `node --test test/native-push-links.test.js` إضافة إلى أوامر الفحص في القسم 3.
- **الأدوات المطلوبة:** Flutter و Node.
- **الصلاحيات المطلوبة:** موافقة المالك، لأنه تغيير في الخادم.
- **الاعتماد على مهام أخرى:** —
- **طريقة الاختبار:** اختبار المحلّل واختبار الخادم.
- **معايير القبول:** الرابط يفتح السلة مع المنتجات.

### TASK-013
- **CX-07** Recent searches and erasure, shop suggestions, product pairs, currency persistence, landed chip, footer and notification preference. Flutter tests passed: 158. Static analysis and both compliance checks passed.

> The following notes describe the original handoff before CX-07. See the update above for current progress.

- **العنوان:** نواقص صغيرة في صفحة الحساب والمنتج والسلة
- **الأولوية:** P3
- **المنصة:** Android و iOS
- **حالة المهمة:** ❌
- **وصف المشكلة:**
  - العملة المختارة لا تُحفظ بعد إعادة تشغيل التطبيق.
  - البطاقات المحفوظة غير معروضة.
  - "Use my location" غير موجود، ويحتاج موافقة المالك على صلاحية الموقع.
  - اقتراحات البحث غير موجودة.
  - "شوهد مؤخرًا" غير موجود.
  - "يُشترى معًا" غير موجود.
  - سطور التوفير في السلة غير موجودة، لأن endpoint `/api/v1/checkout/estimate-shipping` لا يُرجع `consolidation_saving`.
  - تذييل الموقع (روابط التواصل) غير موجود.
  - شارة العملة "· £ GBP" غير موجودة.
- **سبب عدم اكتمالها:** الوقت، وصلاحيات تحتاج موافقة.
- **ما تم تنفيذه:** —
- **ما تمت تجربته:** —
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `account_screen.dart` (`_Preferences`، السطر 503)، `product_screen.dart`، `cart_screen.dart`
- **أرقام الأسطر:** انظر المسارات.
- **الحل التقني المقترح:**
  - كل بند منفصل بـ Commit صغير.
  - حفظ العملة عبر `app_preferences.dart` مع دالة مسح واختبار.
- **التعديلات المطلوبة:** حسب البند.
- **الأوامر المطلوبة:** أوامر الفحص في القسم 3.
- **الأدوات المطلوبة:** Flutter.
- **الصلاحيات المطلوبة:** الموقع يحتاج موافقة المالك.
- **الاعتماد على مهام أخرى:** —
- **طريقة الاختبار:** اختبارات واجهة.
- **معايير القبول:** كل بند مطابق للموقع.

### TASK-014
- **CX-09** Device execution pending. The mock journey stops at checkout and never submits an order.
- **CX-08** Shell shows offline connectivity and restores the active tab. No offline writes. Flutter tests passed: 152. Static analysis and both compliance checks passed.

> The following notes describe the original handoff before CX-08. See the update above for current progress.

- **العنوان:** اختبار على أجهزة حقيقية، وأداء، وعمل دون اتصال، واستعادة الحالة
- **الأولوية:** P1
- **المنصة:** Android و iOS
- **حالة المهمة:** ❌
- **وصف المشكلة:**
  - لم يُشغَّل التطبيق على جهاز.
  - لا يوجد قياس أداء.
  - لا توجد شاشة أو شريط لحالة عدم الاتصال: `connectivity_plus` موجود في `pubspec` لكنه غير مستعمل.
  - لا توجد استعادة حالة (`restorationScopeId`).
- **سبب عدم اكتمالها:** لا SDK ولا أجهزة في البيئة.
- **ما تم تنفيذه:** 146 اختبار واجهة ووحدة ناجحة.
- **ما تمت تجربته:** —
- **رسالة الخطأ الفعلية:** —
- **مسارات الملفات:** `mobile/lib/app.dart`، `mobile/lib/routing/`
- **أرقام الأسطر:** —
- **الحل التقني المقترح:**
  - تشغيل `flutter run --profile` وقياس الإطارات بـ DevTools.
  - إضافة `integration_test` لتدفق: تصفح ← سلة ← دفع تجريبي (Stripe test mode فقط).
  - إضافة شريط "غير متصل".
- **التعديلات المطلوبة:** حسب النتائج.
- **الأوامر المطلوبة:** `flutter test integration_test`
- **الأدوات المطلوبة:** أجهزة Android و iPhone و iPad.
- **الصلاحيات المطلوبة:** المالك (الأجهزة).
- **الاعتماد على مهام أخرى:** TASK-001 و TASK-002.
- **طريقة الاختبار:** على الأجهزة.
- **معايير القبول:**
  - لا تقطّع ظاهر (jank) في الصفحة الرئيسية وصفحة المنتج.
  - التطبيق لا يتعطّل دون اتصال.
  - العربية (RTL) سليمة على الأجهزة.

### TASK-015
- **العنوان:** دمج تعديل `LINK_PATHS` في الخادم
- **الأولوية:** P2
- **المنصة:** الخادم
- **حالة المهمة:** 🟠 بانتظار موافقة المالك
- **وصف المشكلة:** أُزيل `/giftcards` من الروابط التي يطالب بها التطبيق، لأن التطبيق لا يبيع بطاقات هدايا (App Store 3.1.3).
- **سبب عدم اكتمالها:** التعديل لا يُنشر إلا بعد الدمج في `main`، والدمج يحتاج موافقة المالك.
- **ما تم تنفيذه:** Commit `1117818`.
- **ما تمت تجربته:** `node --test test/native-push-links.test.js`: 5 من 5 ناجحة.
- **رسالة الخطأ الفعلية قبل الإصلاح:** `the committed templates (mobile/deploy/well-known) match what the server serves` — `Expected values to be strictly deep-equal`.
- **مسارات الملفات:** `src/services/appLinks.js`
- **أرقام الأسطر:** 21–22
- **الحل التقني المقترح:** المالك يراجع ويدمج عبر PR.
- **التعديلات المطلوبة:** —
- **الأوامر المطلوبة:** —
- **الأدوات المطلوبة:** —
- **الصلاحيات المطلوبة:** المالك.
- **الاعتماد على مهام أخرى:** —
- **طريقة الاختبار:** بعد النشر، فتح `https://kinan.shop/.well-known/apple-app-site-association` والتأكد من خلوّه من `/giftcards`.
- **معايير القبول:** روابط `/giftcards` تفتح في المتصفح لا في التطبيق.

## 5. ترتيب الأولويات
- **P0:** TASK-001، TASK-002، TASK-003
- **P1:** TASK-004، TASK-005، TASK-006، TASK-007، TASK-014
- **P2:** TASK-008، TASK-009، TASK-010، TASK-015
- **P3:** TASK-011، TASK-012، TASK-013
- **P4:** لا يوجد حاليًا.

## 6. مهام المالك (لا يمكن للوكيل تنفيذها)
1. حساب Apple Developer وسجل التطبيق في App Store Connect:
   - شهادة توزيع و Provisioning profile؛
   - مفتاح APNs (.p8)؛
   - Merchant ID لـ Apple Pay في Stripe؛
   - تفعيل Sign in with Apple.
2. حساب Google Play Console: مفتاح الرفع، و Play App Signing، ونموذج Data Safety، والتصنيف العمري، وصفحة المتجر.
3. مشروع Firebase (Android و iOS) وتعبئة القيم العامة في `config/prod.json`.
4. معرّفات OAuth من Google Cloud.
5. النصوص القانونية: الخصوصية والشروط، ورابط حذف الحساب على الويب.
6. اختبار على أجهزة حقيقية.
7. الموافقة على: فتح PR، وتشغيل CI لبناء AAB و IPA، والدمج، والنشر، والرفع إلى المتاجر.

## CX-09 verification environment

Flutter 3.50.3 on Linux, JDK 21. Android command-line tools downloaded. The SDK installer reported:

```
The following packages can not be installed since their licenses or those of the packages they depend on were not accepted:
  build-tools;36.0.0
  platforms;android-36
  platform-tools
```

Both release commands with the prod flavor and config/prod.json stopped before compilation:

```
[!] No Android SDK found. Try setting the ANDROID_HOME environment variable.
```

Only Linux desktop appeared in `flutter devices`. Android device execution, APK, AAB, and iOS archive remain unverified. No paid runner, upload, production request or deployment.

Local verification: Flutter analysis clean, 159 widget/unit tests passed including the shared shopping flow, 17 screenshot tests passed, store compliance and native configuration checks passed. Backend tests: 582 passed, 13 skipped, 0 failed. Node syntax checks passed for server, db and auth. See report 02 for 390 px comparisons. The device entry point has not been run on Android or iOS.

- **N-01** — Pre-extraction unsigned prod APK and AAB verified for both apps. Manifest guards passed. Seller dependencies resolved against cached versions. See report 06 for output.

- **N-02** — Plugin-free kinan_core plus device adapters. Both packages analyzed cleanly and both app suites passed (159 + 16). Gradle found nine redundant removals. After removal the merged seller manifest contains INTERNET and the app-scoped receiver guard only. No post-extraction APK claimed.

- **N-03** — Local host lacks KVM and an Android device. Branch-only API 34 CI runs a dev-server catalogue check then the fixture checkout journey stopping before submission. Device result: first run (5f345f1) failed — the cart quantity stepper overflowed by 31 px on the emulator; fixed in 8889c08; re-run 49391455534 on the API 34 emulator: **2/2 passed** (catalogue from the isolated local server; home → checkout, stopping before the order).
