# 11 — تطبيق البائع الأصلي (Kinan Seller) — Flutter Android + iOS

> تحديث لاحق — 57 اختبارًا و4 اختبارات لقطات. أضيفت اختصارات المظهر والحساب والإضافة. صور المقارنة الجديدة في [التقرير 13](13_SELLER_REVIEW.md).

> تحديث 2026-12-15 — [المراجعة الحالية](13_SELLER_REVIEW.md) تحل محل أرقام المرحلة الأولى وملاحظات اللقطات السابقة. نجح 55 اختبارًا مقابل 35 عند البداية. أضيف تحديد المنتجات والطلبات الملغاة، وتفاصيل سجل الأرباح والطرود، وتنبيهات المورد وeBay للقراءة فقط. لا توجد صلاحيات أو معاملات مالية جديدة.


> مصدر الحقيقة: `public/seller.html` (مركز البائع على الويب) و مسارات `/api/seller/*` في `src/server.js`.
> الفرع: `feat/mobile-native-pwa-parity`. لا دمج، لا نشر، لا بناء متجر، لا توقيع.

## 1. البنية
- مشروع Flutter مستقل في `seller/` (Android + iOS حقيقيان، ليس WebView ولا PWA).
- يعتمد على الحزمتين المحليتين `packages/kinan_core` و`packages/kinan_device` لمشاركة التصميم والشبكة وخدمات الجهاز.
- ألوان البائع من `:root` في seller.html وأيقونته (`#4B319B` فاتح / `#B3A1F5` داكن)، وباقي التصميم مطابق للمتجر.
- Clean Architecture: `domain` (كيانات + واجهات) ← `data` (مستودعات) ← `presentation` (شاشات)، وكل ميزة تُصل عبر `<feature>_module.dart`.
- يوجد 344 مفتاحًا نصيًا متطابقًا في ملفي ARB للعربية والإنجليزية.

## 2. مطابقة الشاشات مع الموقع

| مسار الموقع | الشاشة في التطبيق | الحالة |
|---|---|---|
| `authScreen()` تسجيل الدخول | `SignInScreen` — بريد/كلمة مرور، `app: 'seller'`، رفض حساب المتسوّق مع إنهاء جلسته فورًا، "نسيت كلمة المرور" و"افتح متجرًا" روابط للموقع | ✅ |
| `newPasswordScreen()` كلمة مرور مؤقتة | `NewPasswordScreen` — 10 أحرف على الأقل + تطابق | ✅ |
| `termsScreen()` شروط البائع | `TermsScreen` — قراءة الشروط/الخصوصية + موافقة | ✅ |
| `verifyScreen()` التحقق من الهوية | `VerificationScreen` — "قيد المراجعة" / مرفوض مع السبب / رابط لإكمال التحقق على الموقع | 🟡 (التصوير والمستندات على الموقع) |
| `#/` لوحة التحكم | `DashboardScreen` — ترحيب، تنبيه متجر موقوف/معلّق، 6 مؤشرات، "يحتاج انتباهك"، آخر 30 يومًا (المشاهدات والطلبات والإيراد، عمود لكل يوم، أكثر 10 منتجات مشاهدة مع التحويل — S-02)، أحدث الطلبات | ✅ |
| `#/products` المنتجات | `ProductsScreen` — تحديد متعدد وإزالة بعد التأكيد — فلاتر بالأعداد، الحالة، نطاق السعر، عدد الخيارات، ملاحظة Kinan، خطأ المزامنة، كتالوج Kinan، إيقاف/تفعيل/حذف بتأكيد، صفحات؛ "تعديل الأسعار" / "تغيير السعر" (S-03): سعر لكل خيار مع تكلفة المورد بالين وما يقابلها والهامش بنفس `marginPct()` وألوان `marginCls()`، "تطبيق على الكل" بنسبة الربح الافتراضية، شرط تجاوز سعر Kinan لمنتجات الكتالوج، "تحديث التكلفة والمخزون" لـ CJ وAliExpress، والحفظ `PATCH {prices}` فقط | ✅ |
| `#/orders` الطلبات | `SellerOrdersScreen` — تتبع الطرود وإخفاء مجموعة من الطلبات الملغاة — بطاقة قابلة للتوسيع، الإيراد، حالة الطلب وحالة المورّد، الملغاة مطوية (تشمل الطلب الذي أُلغيت كل مشترياته من المورّد)، "إزالة من قائمتي" لكل طلب ملغى و"إزالة كل الملغاة" بتأكيد (S-06)، زر "الرسائل" لكل طلب يعرض محادثة المتجر مع العميل ويرسل الرد عبر `/api/seller/orders/:id/messages` (S-05)، صفحات | ✅ |
| `#/earnings` الأرباح | `EarningsScreen` — سجل المبيعات والعمولة والتكلفة والصافي والاستردادات — الأرصدة الأربعة، مسار المال، آخر القيود، الدفعات، كشف الحساب PDF بفترات الموقع الأربع أو تاريخين ثم مشاركته (S-07)، رابط إدارة الدفعات على الموقع | 🟡 (السحب وحسابات الدفع على الموقع) |
| `#/settings` الإعدادات | `AccountScreen` — إعدادات المتجر (الاسم، الوصف، سياسة الإرجاع، نسبة الربح الافتراضية، سطر العمولة والحالة، "عرض المتجر") عبر `PATCH /api/seller/me`، تفضيلات العرض، الروابط، تسجيل الخروج (S-01) | 🟡 (الشعار والغلاف والأقسام على الموقع لأنها تحتاج رفع صور) |
| `#/edit/:id` (العنوان والوصف والصور والكلمات) | رابط "تعديل العنوان والوصف والصور على الموقع" — هذه التغييرات تعيد المنتج للمراجعة وتعيد استيراده (`POST /api/seller/products`) = نشر منتج، يحتاج موافقتك | 🟡 |
| `#/catalog` كتالوج Kinan | `KinanCatalogScreen` + `CatalogAddScreen` (S-04، بموافقتك): بحث وقسم وصفحات، سعر Kinan و"يبدأ من" ومدة التوصيل، "في متجرك"، ثم الإضافة: الصور، المتاجر الأخرى التي تعرضه، سعر لكل خيار يبدأ بسعر Kinan المقترح مع ربحك قبل العمولة، رفض أي سعر لا يتجاوز سعر Kinan، ثم `POST /api/seller/kinan-catalog/:id {prices}` — المنتج يُعرض فورًا | ✅ |
| `#/manual` منتج يدوي | `ManualProductScreen` (S-08، بموافقتك): المصدر تاوباو/علي إكسبرس، رابط المورد، العنوان، الصور (روابط https، وتُحفظ صور المنتج الموجودة كما هي بما فيها المرفوعة من الموقع)، الخيارات (اسم/سعر/مخزون/تكلفة اختيارية، حتى 30)، الفئة، الوزن، الوصف، الكلمات، العنوان والوصف بالعربية؛ نفس فحوص الموقع قبل الإرسال؛ `POST /api/seller/products/manual` أو `PUT …/:id/manual` → يذهب لمراجعة Kinan. يُفتح أيضًا من "تعديل الأسعار" لمنتجات يدوية/علي إكسبرس | 🟡 (رفع الصور من الهاتف ينتظر S-12) |
| `#/add` (استيراد برابط تاوباو/CJ/علي إكسبرس)، `#/review` | رابط "أضف منتجًا على الموقع" | 🟠 المرحلة 2 |
| `#/ebay` | إشعار للقراءة فقط | ⛔ S-14 |

العدد التاريخي للمرحلة الأولى: 9 شاشات أصلية؛ ✅ 6 كاملة، 🟡 3 جزئية بروابط حقيقية للموقع، 🟠 6 مسارات للمرحلة 2، ❌ 0، ⛔ 0.

## 3. ما بقي على الموقع ولماذا (المرحلة 1)
- **فتح متجر جديد والتحقق من الهوية:** يحتاج كاميرا (صورة مستند + سيلفي حي) → إذن CAMERA جديد يتطلب موافقتك وتحديث Data Safety وملف الخصوصية. كذلك عدم إنشاء الحساب داخل التطبيق يعني أن شرط Apple لحذف الحساب داخل التطبيق لا ينطبق الآن (5.1.1(v))؛ عند نقل التسجيل للتطبيق يجب إضافة حذف الحساب.
- **إضافة/تعديل المنتجات والاستيراد وeBay وحسابات الدفع والسحب:** نماذج كبيرة ومال؛ تبقى على الموقع حتى تُنقل بمهام منفصلة مع اختبارات.
- الروابط تفتح الموقع في المتصفح؛ قد يطلب الموقع تسجيل الدخول مرة أخرى (الجلسة في التطبيق لا تُنقل للمتصفح عمدًا).

## 4. الأمان
- لا مفاتيح خادم في التطبيق؛ `config/*.json` فيها FLAVOR وعنوان الـ API فقط. فحص الأسرار في `tool/check_seller_compliance.py` وفي CI.
- الجلسة في `SecureTokenStore` فقط؛ تسجيل الخروج يستدعي `/api/auth/logout` ثم يمسح كل البيانات المحلية (الرمز، ملف التعريف، تسجيل الإشعارات).
- حساب ليس بائعًا: تُنهى جلسته على الخادم ولا تُحفظ على الهاتف (اختبار).
- Android: `INTERNET` فقط، مع حذف صريح لـ CAMERA / الوسائط / الإشعارات / AD_ID التي تجلبها إضافات الحزمة المشتركة؛ `allowBackup=false`.
- لا كلمات محفظة/نقاط/اشتراكات/بطاقات هدايا (App Store 3.1.3) — يفحصها `check_seller_compliance.py`.

## 5. الإعدادات الأصلية
- المعرّف المقترح: `shop.kinan.seller` (Android وiOS)، مع `.dev` / `.staging` للنكهات. **مقترح فقط — لم يُسجَّل في أي متجر.**
- النكهات dev / staging / prod مثل تطبيق المتسوّق، و`AppConfig` يرفض بناء prod يشير لغير `https://kinan.shop`.
- يستخدم MainActivity فئة FlutterActivity. الحزمتان المشتركتان مستقلتان عن تطبيق المشتري.
- targetSdk 36، minSdk 24، R8، توقيع الإصدار من `key.properties` (غير موجود، لا يُرفع).
- الأيقونات من `public/assets/icon-seller-512.png` (أيقونة iOS 1024 مكبّرة من 512 — يُفضّل ملف مصدر 1024 أصلي).

## 6. الاختبارات (نتائج فعلية)
- `seller/`: `flutter analyze` → No issues · `flutter test` → **35 ناجحة** (22 اختبار واجهة كامل عبر محوّل HTTP وهمي + 13 اختبار فكّ JSON والفترات وتحويل الأسعار وترجمة حالات الخادم) — آخر تحديث بعد S-10 · `check_seller_compliance.py` → ناجح.
- `mobile/` بعد تعديل `app_colors.dart` (إضافة `jadeInk`/`jadeSoft` إلى `copyWith`): `flutter analyze` → No issues · `flutter test` → **159 ناجحة** (بعد دمج أعمال Codex الأخيرة على الفرع).
- **APK للتجربة (2026-12-15، بطلبك):** بُني في CI — `seller-ci` التشغيل 49435108059 على `abe88c8`: `app-prod-release.apk` بحجم 59.5MB، sha256 `b9bed4fa47d0a538a1c412200eed30c95bd62bc3fbe4a302be1ead8638552fe2`، وفحص الأذونات ناجح. محفوظ كملف خاص `kinan-seller-test-apk` حتى 2026-12-22. موقّع بمفتاح التطوير: للتثبيت اليدوي فقط، ولا يقبله Google Play. لم أجربه على هاتف.
- AAB وأرشيف iOS للبائع: المحاولة الأولى (التشغيل 49431803537) فشلت في AAB بسبب رفض مؤقت من Maven Central (429 Too Many Requests)، وأُلغي أرشيف iOS قبل أن يبدأ. إعادة التشغيل (49436993027 على `abe88c8`) ✅ نجحت: AAB للإنتاج (موقّع بمفتاح التطوير، للتحقق فقط) + أرشيف iOS بلا توقيع (xcarchive). لم يُحفظ أيٌّ منهما، ولا يوجد IPA موقّع.
- أُضيف `.github/workflows/seller-ci.yml` (تحليل + اختبارات + فحص الامتثال عند كل push لفرع غير main؛ لا يبني ولا يوقّع).

## 7. مخاطر معروفة
1. أُنجز فصل الحزم المشتركة. لا يشير قفل التبعيات إلى إضافات المشتري المحظورة في فحص البائع.
2. أُضيف PrivacyInfo.xcprivacy إلى موارد Runner في 9c1e7b9. يلزم فحص الأرشيف على Mac.
3. لم يُختبر على جهاز أو محاكي حقيقي. لقطات المقارنة البصرية التُقطت (القسم 9) لكن في بيئة اختبار Flutter وليس على هاتف.
4. تأثير الإنتاج: **لا يوجد**. لم يُغيَّر الخادم ولا قاعدة البيانات في هذه المهمة.

## 8. قرارات تحتاج موافقتك
- اعتماد المعرّف `shop.kinan.seller` واسم المتجر "Kinan Seller" قبل أي تسجيل في Google Play / App Store.
- مفاتيح التوقيع وحساب المطوّر (لا تُنشأ دون موافقتك).
- إذن الكاميرا إذا أردت نقل التحقق من الهوية وإضافة صور المنتجات إلى التطبيق.
- تشغيل بناء CI يدوي (AAB/IPA غير موقّعين) — ✅ وافقت وشُغّل في 2026-12-15.

## Owner decisions — design only, no integration

| Task | Approval and plan after approval |
|---|---|
| S-11 | Agree who can pay suppliers and sync orders. Show amount, currency and recipient before explicit confirmation. Require server deduplication and reconcile uncertain responses before retrying. Test with supplier mocks. |
| S-12 | Approve image data use, retention and deletion first. Use the system picker, validate uploads and update privacy disclosures. Treat identity capture as a separate permission decision. |
| S-13 | Approve payout scope and country rules. Use hosted onboarding and verify return state. Require reauthentication, limits and duplicate prevention for withdrawals. Test in sandbox. |
| S-14 | Approve providers and test accounts. Keep credentials server-side. Preview imports, validate ownership, costs and duplicates before a separate publish confirmation. |
| S-15 | Confirm seller app ID and Firebase project. Design opt-in, account-scoped routing, logout token removal and disclosure before requesting any permission. |
| B-01 | Agree on server ownership, expiry and limits for shared carts. Validate the link and resolve current prices and stock. Show a preview before adding lines, with tests for expired links and repeated taps. |

## N-01 • Android verification before core extraction

Flutter 3.50.3, JDK 21, Linux. Last lines verbatim below. Local Gradle init script disables release signing for verification only. No signing material, upload, distribution or device launch. SDK tool refresh reported a repository warning. The packages were already installed (platform-tools 37.0.3, platforms;android-36 rev 2, build-tools;36.0.0). Earlier attempts hit disk limits. The buyer APK retry followed a missing baseline profile directory. The seller builds were retried after freeing disk. See report 11 for deferred work.

```text
$ yes | sdkmanager --licenses
All SDK package licenses accepted.
$ sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"
Warning: Failed to find package 'platform-tools'
```

### mobile

```text
$ KINAN_VERIFY_BUILD=1 flutter build appbundle --release --flavor prod --dart-define-from-file=config/prod.json
Running Gradle task 'bundleProdRelease'...                        558.8s
✓ Built build/app/outputs/bundle/prodRelease/app-prod-release.aab (79.6MB)
$ python3 -I tool/check_merged_manifest.py
build/app/intermediates/merged_manifest/prodRelease/enableHcppInManifestProdRelease/AndroidManifest.xml:
   android.permission.ACCESS_NETWORK_STATE
   android.permission.INTERNET
   android.permission.NFC
   android.permission.POST_NOTIFICATIONS
   android.permission.USE_BIOMETRIC
   android.permission.USE_FINGERPRINT
   android.permission.VIBRATE
   android.permission.WAKE_LOCK
   com.google.android.c2dm.permission.RECEIVE
   shop.kinan.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION
Merged manifest permissions OK.
$ KINAN_VERIFY_BUILD=1 flutter build apk --release --flavor prod --dart-define-from-file=config/prod.json
Running Gradle task 'assembleProdRelease'...                       47.5s
✓ Built build/app/outputs/flutter-apk/app-prod-release.apk (77.4MB)
```

### seller

```text
$ KINAN_VERIFY_BUILD=1 flutter build appbundle --release --flavor prod --dart-define-from-file=config/prod.json
Running Gradle task 'bundleProdRelease'...                         39.8s
✓ Built build/app/outputs/bundle/prodRelease/app-prod-release.aab (72.1MB)
$ python3 -I tool/check_merged_manifest.py
build/app/intermediates/merged_manifests/prodRelease/processProdReleaseManifest/AndroidManifest.xml
android.permission.ACCESS_NETWORK_STATE
android.permission.INTERNET
android.permission.NFC
android.permission.USE_BIOMETRIC
android.permission.USE_FINGERPRINT
android.permission.VIBRATE
android.permission.WAKE_LOCK
com.google.android.c2dm.permission.RECEIVE
shop.kinan.seller.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION
Seller merged manifest permissions OK.
$ KINAN_VERIFY_BUILD=1 flutter build apk --release --flavor prod --dart-define-from-file=config/prod.json
Running Gradle task 'assembleProdRelease'...                       42.8s
✓ Built build/app/outputs/flutter-apk/app-prod-release.apk (68.7MB)
```

- **N-01** — Pre-extraction unsigned prod APK and AAB verified for both apps. Manifest guards passed. Seller dependencies resolved against cached versions. See report 06 for output.

- **N-02** — Plugin-free kinan_core plus device adapters. Both packages analyzed cleanly and both app suites passed (159 + 16). Gradle found nine redundant removals. After removal the merged seller manifest contains INTERNET and the app-scoped receiver guard only. No post-extraction APK claimed.

- **N-03** — Local host lacks KVM and an Android device. Branch-only API 34 CI runs a dev-server catalogue check then the fixture checkout journey stopping before submission. Device result: first run (5f345f1) failed — the cart quantity stepper overflowed by 31 px on the emulator; fixed in 8889c08; re-run 49391455534 on the API 34 emulator: **2/2 passed** (catalogue from the isolated local server; home → checkout, stopping before the order).

## 9. المقارنة البصرية مع seller.html (S-10)
طريقة فعلية قابلة للتكرار، على خادم محلي فقط (بلا قاعدة إنتاج):
- `seller/tool/qa/seed_seller_backend.js` يملأ مجلد بيانات JSON مؤقتًا بمتجر تجريبي "Casanova Home" (5 منتجات بحالات مختلفة، 4 منتجات كتالوج Kinan، 3 طلبات، رسالتان، رصيد). يرفض العمل إذا كان `DATABASE_URL` مضبوطًا أو المجلد غير فارغ.
- `seller/tool/qa/web_shots.js` يلتقط الموقع بـ Playwright بعرض 390 px؛ `seller/tool/qa/native_shots_test.dart` يلتقط التطبيق عبر HTTP حقيقي إلى الخادم المحلي نفسه (لا يعمل إلا مع `KINAN_QA_BACKEND` محلي)؛ `pair_shots.py` يضعهما جنبًا إلى جنب.
- النتائج في `reports/screenshots/cmp_seller_*.jpg` (يسار الموقع، يمين التطبيق): dashboard، dashboard_ar، dashboard_dark، products، products_ar، orders، earnings، catalog، settings، edit.

**فروقات وُجدت وأُصلحت في هذه المهمة:**
- "البائع" في الشعار كان يظهر مربعات بالعربية ← خط احتياطي عربي.
- حالات الطلب والمورّد كانت بالإنجليزية في الواجهة العربية ← 37 نصًّا من الخادم تُترجم (`lib/l10n/server_labels.dart`، العربية من `public/assets/i18n.js` حيث وُجدت).
- التواريخ العربية بأرقام هندية والموقع بأرقام لاتينية ← أرقام لاتينية.
- أرقام المؤشرات والعناوين أصغر وأنحف من الموقع ← نفس الحجم والوزن.
- "متاح للسحب" بلون بنفسجي ← أخضر مثل الموقع.
- زر "إضافة منتج" في اللوحة غير موجود ← أضيف (كتالوج Kinan / منتج يدوي / استيراد على الموقع).
- سطر "التكلفة ¥" في بطاقة الطلب غير موجود ← أضيف؛ عناوين الطلبات صارت سطرين.
- بطاقات الأرصدة كانت بارتفاع ثابت وتفيض بالخط الكبير ← ارتفاع حسب المحتوى.

**فروقات اللقطات التاريخية قبل مراجعة 13، وليست الحالة الحالية:**
- بانر "اربط حساب المورد" وبطاقة "البيع على eBay" غير موجودين في التطبيق ← S-11 / S-14 تحتاج موافقتك.
- مسار المال قائمة في التطبيق وبطاقات في الموقع؛ حسابات الدفع والسحب وجدول السجل على الموقع (S-13).
- المنتجات: "إزالة من المتجر" لكل منتج بدل التحديد الجماعي في الموقع.
- شريط "DEV" المائل يظهر في نسخ التطوير فقط، لا في prod.
- لقطات الموقع كاملة الطول تُظهر شريط التنقل الثابت في وسط الصفحة (أثر طريقة الالتقاط).

