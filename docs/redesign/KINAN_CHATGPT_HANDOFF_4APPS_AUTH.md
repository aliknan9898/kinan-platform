# KINAN — ChatGPT Handoff, Project Integration & 4-App Unified Auth Package

> **الغرض من هذا الملف:** إرساله إلى **ChatGPT** مع ملفات التصميم المعتمدة والشعارات الأربعة لربط إعادة التصميم بمستودع المشروع (`aliknan9898/kinan-platform`)، وبناء/تنظيم **تطبيقات KINAN الأربعة** (بـ Flutter لـ Android/iOS) والويب، مع تفعيل تسجيل الدخول الموحّد للمالك عبر **`OWNER_EMAIL`** على التطبيقات الأربعة وفق صلاحيات كل تطبيق وقواعد الأمان.

---

## 1. الملفات التي يجب إرفاقها في ChatGPT (وما يجب استبعاده)

### أرفِق هذه الملفات:
1. `KINAN_FULL_REDESIGN_BRIEF_FOR_GEMINI.md` — **المصدر الأساسي للحقيقة** لكل المتطلبات، القيود، والأقسام الـ 20.
2. `KINAN_DESIGN_TOKENS.json` (الإصدار `2.0.0-final`) — الرموز الآلية الجاهزة للوضعين الفاتح والداكن وألوان التطبيقات الأربعة، مع 31 زوج تباين `WCAG 2.2 AA` ناجحة برمجياً.
3. الشعارات الأربعة الأصلية غير المعدّلة (SHA-256 موثّقة):
   - `logo-main.png` (`9762.png`) — Shop والموقع العام (`#016744` خلفية الحقيبة / `#036747` واجهة UI).
   - `logo-seller.png` (`9763.png`) — Seller / Seller Center (`#48278C`).
   - `logo-ship.png` (`9764.png`) — KINAN Ship (`#10264D`).
   - `logo-admin.png` (`9765.png`) — Admin والمستودعات (`#172923`).
4. ملف المواصفات النهائي `kinan_full_redesign_spec_final.pdf` (و `KINAN_ALL_UPDATES_UNIFIED.md` إن كان محفوظاً لديك).
5. **لوحات التصميم النهائية v2.0 (10 لوحات مرجعية):**
   - `9ec072ad.jpeg` — `DS01 & DS02` (الأساسيات والعناصر الأساسية، Light/Dark)
   - `d402399d.jpeg` — `DS03, DS04 & DS05` (مكونات التجارة، الحالات، والتنقل)
   - `a13c39a6.jpeg` — الدفعة 2: تطبيق المتجر `A1–A10`
   - `af5de7e6.jpeg` — الدفعة 3: تطبيق المتجر `A11–A20`
   - `ba470235.jpeg` — الدفعة 4: تطبيق البائع `B1–B8`
   - `97ea1b34.jpeg` — الدفعة 5: تطبيق الشحن `C1–C7`
   - لوحة الدفعة 6: تطبيق الإدارة `D1–D10` (`Batch 6 — KINAN Admin App`)
   - `60e822ec.jpeg` — الدفعتان 7 و 8: متجر الويب `E1` والصفحات العامة والقانونية `E2`
   - `41b732f4.jpeg` — الدفعات 9 و 10 و 11a: لوحة الإدارة ويب `E3` و `eBay` و `ERP`
   - `d59256b8.jpeg` — الدفعتان 11b و 12: الصلاحيات الـ 20 الدقيقة `E3` + مركز البائعين `E4` + المستودعات `E5`

### لا تُرفق هذه المسودات القديمة/المعيبة:
- `a101aedb.jpeg` (زر `No access` ظهر باللون الأخضر).
- `8d3d541d.jpeg` (اسم خاطئ `KART`).
- `696a7f0e.jpeg` (أخطاء نصية عربية ورقم `+966`).
- مسودات `DS01`–`DS06` الأولية المصدّرة بـ WeasyPrint داخل `kinan_package/00_design_system/` (تداخل CSS وأحجام شعارات خاطئة).
- أي لوحات v1 قديمة تحتوي على USD `$` أو عنوان الرياض أو أرقام شرقية أو `K-Admin`.

---

## 2. ملاحظات دقيقة لتجنّب نسخ أخطاء بسيطة من لوحات v2.0

عند العمل على الكود، التزم بالملف الأصلي و `KINAN_DESIGN_TOKENS.json` كمرجع أول، وتجنّب هذه التفاصيل البسيطة التي ظهرت في الصور المولّدة:
- **`DS01 & DS02`:** لا تعرض عبارة `"Western digits only, no +966"` داخل حقول الإدخال في الإنتاج؛ ولاحظ أن حدود عناصر التحكم تتطلب تباين `3:1` بينما النصوص العادية تتطلب `4.5:1`.
- **`DS03/DS04/DS05`:** استبدل النص العربي المشوّه في بطاقة السلة الفارغة بعبارة نظيفة (`"السلة فارغة — تصفّح المنتجات الآن"`).
- **`A1` (`Batch 2`):** الحد الأقصى للشرائح الترحيبية **3 شرائح** (وليس 4 نقاط).
- **`A11/A12/A14` (`Batch 3`):** استخدم **Stripe PaymentSheet** الرسمي (لا تدخل بيانات البطاقة في نموذج مملوك لـ KINAN)، واستخدم طلب `#KN-4082` الحقيقي المكوّن من منتجين (`£49.00 + £62.00 = £111.00`) بدلاً من معطف واحد.
- **`B5/B6/B7` (`Batch 4`):** افصل `B6` (الطلبات) عن `B7` (الأرباح والسحب) في شاشتين مستقلتين، وأزل القوس المزدوج في `"عمولة كينان (10%): £4.90"`.
- **`C1–C5` (`Batch 5`):** اجعل عناوين المستودع والرموز الجمركية ديناميكية من الخادم/الإعدادات، وأبقِ دورة تتبع **KINAN Ship** منفصلة عن مراحل الطلب الـ 6 في المتجر.
- **`Batch 6` (`Admin App`):** أصلح العبارة المكررة `"هذا الشهر هذا +12.4%"` إلى `"+12.4% هذا الشهر"`.
- **`E1/E2` (`Batches 7 & 8`):** لا تكرر رصيد المحفظة والنقاط في كلٍّ من الهيدر والشريط تحته؛ واستخدم placeholder إنجليزياً في الوضع `EN LTR`؛ وأزل المثال الرقمي `£24.50` من نص سياسة الاسترداد القانونية؛ وحدّث شعارات الدفع في التذييل لتطابق Stripe / Apple Pay / Google Pay.
- **`E3` (`Batches 9–11a`):** لا تطبع النصوص الإرشادية مثل `"STRICTLY GBP £, ZERO USD $!"` في الواجهة الفعلية، وابنِ كافة الأقسام الـ 41 المحددة في §5-E3.
- **`E3 / E4 / E5` (`Batches 11b & 12`):**
  - في محرر الصلاحيات الـ 20، اعرض شارة الماريغولد `Money` فقط (دون النص الحرفي `[Money]` داخل اسم القسم).
  - اجعل خيار `No access` النشط بلون رمادي محايد (`#e4e9e6` فاتح / `#2a3833` داكن) وليس أخضر.
  - لا تطبع `"— ZERO USD $!"` في وصف طرق السحب، وابنِ `E4` و `E5-China` و `E5-Libya` كصفحات مستقلة كاملة.

---

## 3. معمارية تسجيل الدخول الموحّد عبر `OWNER_EMAIL` للتطبيقات الأربعة

الهدف: تمكين المالك من تسجيل الدخول إلى **جميع تطبيقات KINAN الأربعة** (وواجهات الويب المقابلة) باستخدام **`OWNER_EMAIL`** دون كسر قيود الأمان أو صلاحيات المستخدمين العاديين.

### أ. توصيف كل تطبيق (Application Flavors / Targets — Flutter)

| التطبيق | Package / Bundle مقترح (تحقّق من الموجود في المستودع) | الشعار واللون | طرق تسجيل الدخول | دور `OWNER_EMAIL` |
|---|---|---|---|---|
| **KINAN Shop** | `shop.kinan.app` | `logo-main.png` · `#036747` | Email+Password, Google, **Sign in with Apple (iOS، نفس بروز Google)** | حساب عميل/مالك للتجربة والشراء (مع بقاء التصفح كضيف مفعّلاً) |
| **KINAN Seller** | `shop.kinan.seller` | `logo-seller.png` · `#48278C` | Email+Password, Google | حساب بائع معتمد مسبقاً للمالك أو تخطٍّ آمن للبوابات لحساب المالك فقط (وفق سياسة الخادم) |
| **KINAN Ship** | `shop.kinan.ship` | `logo-ship.png` · `#10264D` | Staff Preview Sign-in (Email+Password أو Google للمالك)؛ الجمهور يرى `Opening soon` | وصول `Staff Preview / Owner` كامل للمقارنة والحجز والتتبع |
| **KINAN Admin** | `shop.kinan.admin` (أو المعرّف الفعلي في المستودع) | `logo-admin.png` · `#172923` | Email+Password للموظفين؛ **Google مسموح للمالك** | **`OWNER` (كامل الصلاحيات: `Manage` على الأقسام الـ 20 جميعاً بما فيها الأقسام المالية الـ 7 + إدارة الموظفين)** |

### ب. قواعد التنفيذ الأمني الموصى بها (Server-Side)
1. **ضبط المالك عبر متغيرات البيئة (Environment Variables) وليس بداخل كود العميل:**
   - مثال مقترح: `OWNER_EMAIL=<owner Gmail address>` (يُطابق بعد التحقق من `token.email_verified === true` وبعد تطبيع الأحرف الصغيرة).
   - **لا تُضمّن أي كلمة مرور أو مفاتيح سرية داخل التطبيق أو GitHub أو ملفات التصميم.**
2. **مزوّد الهوية (Firebase Auth / OAuth / Backend JWT):**
   - تحقّق أولاً مما هو مستخدم فعلياً في `aliknan9898/kinan-platform`.
   - فعّل **Google Sign-In** في إعدادات Firebase / Google Cloud لكل من التطبيقات الأربعة بإضافة **SHA-1 / SHA-256** (لأندرويد، لكل flavor / applicationId) و **URL Schemes / Bundle IDs** (لـ iOS) و **Authorized Domains** (للويب: `kinan.shop` والنطاقات الفرعية).
   - فعّل ربط الحساب (`account linking`) إذا سجّل المالك دخوله تارةً بـ Google وتارةً بـ Email+Password بنفس البريد `OWNER_EMAIL`، بحيث لا ينشئ حسابَين منفصلَين ولا يُسمح بتصعيد الصلاحيات عبر بريد غير موثَّق (`email_verified` إلزامي).
3. **الفصل بين المصادقة (Authentication) والتفويض (Authorization / RBAC):**
   - هوية واحدة (`OWNER_EMAIL`) عبر نفس نظام المستخدمين، مع **سجلات أدوار/صلاحيات مستقلة في الخادم**:
     - `roles`: تشمل `owner`، `customer`، `seller`، `ship_staff`.
     - `admin_permissions`: خريطة من الـ **20 قسماً** بمستويات `no_access | view | manage`. لحساب المالك (`owner`) تُمنح `manage` تلقائياً ولا يمكن تعليقه أو حذفه من لوحة الموظفين.
   - في تطبيق **Shop (الموبايل)**، تظل قواعد متاجر التطبيقات مطبّقة حتى عند تسجيل دخول المالك: **لا محفظة، لا نقاط، لا رصيد متجر، لا بطاقات هدايا، لا اشتراكات** (تبقى في الويب `shop.html` فقط).
   - في تطبيق **Seller**، يرى البائعون العاديون عنوان المستودع فقط دون عنوان المشتري؛ وإدارة عناوين المشترين تتم حصراً داخل **Admin / Warehouse** وفق الصلاحيات.
4. **اختبار قبول تسجيل الدخول للتطبيقات الأربعة:**
   - التحقق من أن `OWNER_EMAIL` يسجّل الدخول عبر Google (و/أو Email+Password) في التطبيقات الأربعة بنجاح، وأن الجلسة لا تسقط خطأً بسبب فحص الدور أو إعادة التوجيه.
   - التحقق من أن **موظفاً عادياً** لا يرى سوى الأقسام الممنوحة له، وأن **رابطاً مباشراً لقسم غير ممنوح** يرجع `403` من الخادم ويعرض شاشة `No access` في الواجهة.
   - التحقق من أن مستخدم **Shop** عادي لا يرى تكلفة المورد أو معرّفات Taobao/1688/AliExpress.

---

## 4. توجيه جاهز للنسخ واللصق في ChatGPT

```text
You are a Senior Full-Stack Architect, Flutter Multi-App Engineer, and Product Engineering Lead.
I am handing you the finalized redesign package for KINAN (https://kinan.shop — KINAN COMMERCE LTD, England & Wales, Company No. 17613327) targeting repository `aliknan9898/kinan-platform`.

## Attached Source-of-Truth Files
1. `KINAN_FULL_REDESIGN_BRIEF_FOR_GEMINI.md` (Primary source of truth — all business rules, hard constraints, §5 inventory, exact 20 permissions)
2. `KINAN_DESIGN_TOKENS.json` (v2.0.0-final — Light/Dark tokens, 4 app accents, 31/31 passing WCAG 2.2 AA contrast pairs, exact 20 permissions, DDP copy, tracking stages)
3. The 4 exact unmodified logos: `logo-main.png`, `logo-seller.png`, `logo-ship.png`, `logo-admin.png`
4. The final v2.0 visual boards + `KINAN_CHATGPT_HANDOFF_4APPS_AUTH.md` (includes minor image-artifact warnings — DO NOT copy bracketed `[Money]`, meta labels like `ZERO USD $!`, old typo strings, or 4 onboarding dots from mockups).

## Goals
1. Connect this redesign cleanly to the existing live codebase in `aliknan9898/kinan-platform` (preserve all live features, backend APIs, routes, and integrations — inspect the repository first before changing code).
2. Plan and implement the 4 native apps (targeting Flutter for Android first, then iOS, reusing shared packages for tokens/models/networking/i18n/auth) PLUS the corresponding web pages:
   - App 1: **KINAN Shop** (`shop.kinan.app`, `logo-main.png`, `#036747` UI / `#016744` logo bag)
   - App 2: **KINAN Seller** (`shop.kinan.seller`, `logo-seller.png`, `#48278C`)
   - App 3: **KINAN Ship** (`shop.kinan.ship`, `logo-ship.png`, `#10264D` — public sees "Opening soon"; staff preview behind auth)
   - App 4: **KINAN Admin** (new mobile app, `logo-admin.png`, `#172923` — owner + staff with granular section-by-section access)
   - Web: `shop.html`, public & legal (`about*.html`, `partners.html`, `carriers.html`, `catalogue.html`, `download.html`, `reset.html`, `delete-account.html`, `ship*.html`, `legal/*.html`), `admin.html` (all 6 sidebar groups + `admin-ebay.html` + `admin/erp-dashboard.html`), `seller.html`, `warehouse.html` (China), `warehouse-libya.html` (Libya).
3. Configure **unified owner sign-in** across ALL 4 apps (and web portals) for **`OWNER_EMAIL`**:
   - Server-side `OWNER_EMAIL` env configuration (never hardcoded passwords or client-side bypasses).
   - Require `email_verified === true` for Google Sign-In / OAuth and safe account linking.
   - Assign `owner` privileges: Shop customer access, Seller access, Ship staff preview access, and Admin full `Manage` access on all 20 §5-E3 sections (including all 7 Money sections).
   - Keep standard RBAC isolation strictly enforced for everyone else, and keep native Shop Store-Compliance rules active even when the owner signs into Shop.

## Non-Negotiable Constraints
- Fonts ONLY: `IBM Plex Sans Arabic`, `Bricolage Grotesque`, `Instrument Sans`.
- Numerals: Western digits `0-9` (`tabular-nums`) everywhere including Arabic RTL; wrap currencies in `<bdi dir="ltr">` (`£49.00`, `€54.90`, `125.00 LYD` / `125.00 ل.د`). Keep delivery countries dynamically configurable from Admin (`Delivery countries`).
- WCAG 2.2 AA: danger/error text `#c0261d` (not `#e0352b` on white text), essential control border `#7a8982` light / `#6b8279` dark, min 48dp touch targets (64-72dp in warehouses), dynamic type up to 200%, icon+text for every status.
- NO language switchers in any header — Settings only.
- Native Shop mobile app: STRICTLY NO wallet, store credit, points, top-ups, gift cards, or subscriptions (web shop `shop.html` only). Pay via Stripe PaymentSheet (cards, Apple Pay, Google Pay). Guest browsing/tracking enabled. Equal prominence for Sign in with Apple and Google on iOS. 3-step account deletion (`explain -> confirm -> done`).
- Security: never expose supplier cost or supplier/Taobao IDs to customers; never expose buyer addresses to sellers (warehouse address only); render all untrusted text as plain text (never embedded HTML).
- Tracking: exact 6 marketplace stages (`paid`, `purchasing`, `at_warehouse`, `shipped`, `out_for_delivery`, `delivered`); keep Ship parcel lifecycle separate.
- Permissions: exact 20 §5-E3 sections and 7 Money badges (`#6, #7, #8, #14, #15, #16, #17`); `[No access | View | Manage]` where `No access` is neutral gray (`#e4e9e6` / `#2a3833`), NEVER green. Enforce in nav, API payloads, action buttons, and direct URLs (`403` + polite `No access` screen).
- States on every data screen: `loading` (skeleton), `empty`, `error` (+ retry), `offline`, `guest` vs `signed-in`, and `no access` (staff).

## Step-by-Step Execution Workflow (Start at Step 1 and Pause for Approval)
1. **Repository Audit:** Inspect `aliknan9898/kinan-platform` (and report how Flutter apps, backend, auth, Render deploy, Firebase, and web HTML files are currently structured — list any missing files or conflicts with the brief).
2. **Unified Auth & 4-App Architecture Plan:** Propose the exact monorepo/flavor structure for the 4 Flutter apps (package IDs, shared `kinan_core` / `kinan_ui` package, CI workflows for Android APK/AAB + iOS later) and exact server/Firebase changes to let `OWNER_EMAIL` sign in cleanly across all 4 apps + web without hardcoding secrets.
3. **Design Tokens & Shared UI Kit:** Generate theme code (CSS variables + Flutter `ThemeData` / `ColorScheme` / RTL helpers / `<bdi>` money formatter) from `KINAN_DESIGN_TOKENS.json`.
4. **Incremental Implementation:** Implement and verify one batch at a time (`Shop` -> `Seller` -> `Ship` -> `Admin App` -> `Web Shop & Public/Legal` -> `Admin Web + eBay + ERP` -> `Seller Web` -> `China & Libya Warehouses`).
5. **Verification & Claude Code Handoff:** Produce concise PR-ready implementation specs / diffs / exact build & test commands (including RBAC 403 checks, auth checks for `OWNER_EMAIL` on all 4 apps, store-compliance check, RTL/dark contrast check).

Start now by asking for repo access/files if not connected, OR performing Step 1 (Repository Audit) immediately if connected. Do not skip ahead or overwrite live production config without confirmation. Respond in Arabic for owner explanations and English for code/specs.
```
