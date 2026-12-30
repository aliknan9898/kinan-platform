// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* The languages of Kinan Shop, Kinan Seller and the public pages.
   Loaded in <head>: sets lang/dir before the first paint. The apps keep writing English;
   in Arabic mode every UI text node and placeholder is swapped for its Arabic version as it
   appears (exact phrases + a few patterns for text with numbers). Product titles and other
   user content are left as written. */
'use strict';
(function () {
  var KEY = 'kinan_lang';
  var root = document.documentElement;
  // English is the source; Arabic is written by hand below; French, German, Italian and Spanish come from the server
  // (/i18n/<lang>.json, src/services/uilang.js) and are kept in this browser.
  var LANGS = ['en', 'ar', 'fr', 'de', 'it', 'es'];
  var NAMES = { en: 'English', ar: 'العربية', fr: 'Français', de: 'Deutsch', it: 'Italiano', es: 'Español' };
  var only = ((root.getAttribute && root.getAttribute('data-langs')) || '').split(/\s+/).filter(Boolean);
  var supported = only.length ? LANGS.filter(function (l) { return only.indexOf(l) >= 0; }) : LANGS;
  function phoneLang() {
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    for (var i = 0; i < list.length; i++) {
      var candidate = String(list[i] || '').slice(0, 2).toLowerCase();
      if (supported.indexOf(candidate) >= 0) return candidate;
    }
    return supported.indexOf('en') >= 0 ? 'en' : supported[0];
  }
  function mode() {
    try { var saved = localStorage.getItem(KEY); if (supported.indexOf(saved) >= 0) return saved; } catch (e) { /* private mode */ }
    return 'auto';
  }
  var savedMode = mode();
  var lang = savedMode === 'auto' ? phoneLang() : savedMode;
  root.setAttribute('lang', lang);
  root.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');

  var AR = {
    'Weekly catalogue': 'الكتالوج الأسبوعي',
    'Shop the world, delivered to your door': 'تسوّق من العالم، ويصلك حتى بابك',
    'Tracked delivery to Europe and the UK. You see the full total, delivery included, before you pay.': 'توصيل متتبَّع إلى أوروبا والمملكة المتحدة. ترى الإجمالي الكامل شاملًا التوصيل قبل أن تدفع.',
    'Shop today’s deals': 'تسوّق عروض اليوم', 'Browse shops': 'تصفّح المتاجر', 'Request any product by link': 'اطلب أي منتج برابط',
    'Why shop with Kinan': 'لماذا تتسوّق من Kinan', 'Tracked delivery': 'توصيل متتبَّع', 'Full total before you pay': 'الإجمالي كاملًا قبل الدفع', 'Clear returns': 'إرجاع واضح',
    'Parcel progress': 'مراحل الشحنة', 'How Buy for me works': 'كيف تعمل خدمة اشترِ لي', 'From a supported marketplace or the Share text.': 'من متجر مدعوم أو نص المشاركة.', 'Get a price first': 'احصل على السعر أولاً', 'We confirm the final price, usually within a day.': 'نؤكد السعر النهائي، غالباً خلال يوم.', 'We buy, check and ship': 'نشتري ونفحص ونشحن', 'Pay only if you accept. Tracking is included.': 'لا تدفع إلا إذا وافقت، مع رقم تتبع.', 'Checkout steps': 'خطوات إتمام الطلب', 'Done': 'تم', 'How Kinan works': 'كيف تعمل Kinan', 'We check': 'نفحص', 'At your door': 'حتى بابك',
    'Order from any shop on Kinan, in your currency.': 'اطلب من أي متجر على Kinan وبعملتك.',
    'Your items are checked and packed together where possible.': 'نفحص منتجاتك ونجمعها في طرد واحد متى أمكن.',
    'Delivered to your door, with tracking at every step.': 'تصلك حتى بابك مع تتبّع في كل خطوة.',
    'Can’t find it? We buy it for you': 'لم تجده؟ نشتريه لك',
    'Paste a product link from another site and get a price before you pay.': 'الصق رابط منتج من موقع آخر واحصل على السعر قبل أن تدفع.',
    'Paste a link': 'الصق رابطًا', 'Featured shops': 'متاجر مميّزة', 'product': 'منتج',
    'Shipping and delivery': 'الشحن والتوصيل', 'Contact us': 'تواصل معنا', 'Returns and refunds': 'الإرجاع والاسترداد',
    'Product safety and manufacturer': 'سلامة المنتج والجهة المصنّعة',
    'Manufacturer and EU responsible person details for this product are available on request.': 'بيانات الجهة المصنّعة والشخص المسؤول في الاتحاد الأوروبي لهذا المنتج متاحة عند الطلب.',
    'Your right to cancel (EU/UK)': 'حقك في الإلغاء (الاتحاد الأوروبي/المملكة المتحدة)',
    'Your statutory rights apply. Cancellation deadlines, return costs and exceptions are in sections 7–9 of our Terms.': 'تسري حقوقك القانونية. مواعيد الإلغاء وتكاليف الإرجاع والاستثناءات مذكورة في الأقسام 7–9 من الشروط.',
    'Delivery in about': 'التوصيل خلال', 'tracking included': 'مع التتبّع',
    'Choose your delivery country to see the delivery time and full price.': 'اختر بلد التوصيل لترى مدة التوصيل والسعر الكامل.', 'Choose country': 'اختر البلد',
    'Returns: see the policy below and your rights to cancel.': 'الإرجاع: راجع السياسة أدناه وحقك في الإلغاء.',
    'Delivery and taxes are in your total before you pay — no hidden fees.': 'التوصيل والضرائب ضمن إجماليك قبل الدفع — دون رسوم مخفية.',
    'Secure card payment with Stripe.': 'دفع آمن بالبطاقة عبر Stripe.', 'Delivery and buying with confidence': 'التوصيل والشراء بثقة',
    'Filter': 'تصفية', 'Clear all': 'مسح الكل', 'Min': 'الأدنى', 'Max': 'الأعلى',
    'Shopping cart': 'حقيبة التسوّق', 'Save for later': 'احفظ لوقت لاحق', 'Continue to checkout': 'المتابعة إلى الدفع',
    'Removed from your cart': 'أُزيل من حقيبتك', 'Moved to saved items': 'نُقل إلى المحفوظات',
    'Delivery, import charges or taxes and the delivery date are shown in full before you pay.': 'تُعرض رسوم التوصيل والجمارك أو الضرائب وموعد التوصيل كاملةً قبل الدفع.',
    'Skip to main content': 'انتقل إلى المحتوى الرئيسي', 'You are offline — showing what was already loaded': 'أنت غير متصل — نعرض ما تم تحميله مسبقًا',
    'Contact': 'تواصل معنا', 'Cookie settings': 'إعدادات ملفات تعريف الارتباط',
    'Latest arrivals and the most ordered products.': 'أحدث المنتجات والأكثر طلبًا.',
    'Latest arrivals': 'وصل حديثًا',
    'Most ordered': 'الأكثر طلبًا',
    'Excludes shipping': 'دون الشحن',
    'Week of': 'أسبوع',
    'Get weekly offers by email': 'احصل على العروض الأسبوعية بالبريد', 'Stop weekly offers emails': 'إيقاف رسائل العروض الأسبوعية', 'Get the weekly catalogue by email': 'استلم الكتالوج الأسبوعي بالبريد',
    'Stop weekly catalogue emails': 'إيقاف رسائل الكتالوج الأسبوعي',
    'Sign in for weekly emails': 'سجّل الدخول لاستلام الكتالوج أسبوعيًا',

    'Request warehouse photo inspection': 'طلب فحص بالصور في المستودع',
    'Applies to eligible items only. We’ll hold the warehouse shipment until you approve the photos.': 'ينطبق على المنتجات المؤهلة فقط. ستبقى شحنة المستودع بانتظار موافقتك على الصور.',
    'Photo inspection requested. We’ll notify you when the photos are ready.': 'تم طلب الفحص بالصور. سنخطرك عندما تصبح الصور جاهزة.',
    'Photo inspection is unavailable for these products': 'الفحص بالصور غير متاح لهذه المنتجات',
    'Inspection photos changed. Refresh the order before reviewing.': 'تغيّرت صور الفحص. حدّث صفحة الطلب قبل مراجعتها.',

    'Open gallery': 'افتح الاستوديو',
    'Looking for more matches…': 'جارٍ البحث عن المزيد من المنتجات المطابقة…',
    'More matches from your photo': 'خيارات أخرى مطابقة لصورتك',
    'This product needs Kinan verification before ordering': 'يتحقق KINAN من هذا المنتج قبل إتاحته للطلب',

    'Available for pickup': 'الطرد جاهز للاستلام من المكتب',
    'Collect the parcel from the office shown in the carrier notice before its deadline. Uncollected parcels may be returned to the sender.': 'استلم طردك من المكتب المحدد في إشعار الناقل قبل انتهاء المهلة. قد يُعاد الطرد إلى المرسل إذا لم تستلمه.',
    'Check the carrier notice for redelivery or pickup. If pickup is confirmed, collect your parcel before the stated deadline to avoid return.': 'راجع إشعار الناقل لمعرفة خيارات إعادة التوصيل أو الاستلام. إذا أكد الناقل الاستلام من المكتب، استلم الطرد قبل المهلة لتجنب إرجاعه.',
    'Local carrier handoff delayed': 'تأخر انتقال الطرد إلى الناقل المحلي',
    'Your parcel is awaiting handoff to the local carrier. Follow tracking for the next update.': 'طردك بانتظار التسليم إلى الناقل المحلي. تابع التتبع لمعرفة التحديث التالي.',
    'Confirm your email': 'أكّد بريدك الإلكتروني', 'Use another email': 'استخدام بريد آخر', 'We sent a new code': 'أرسلنا رمزاً جديداً',
    'The code works for 10 minutes. If you do not see the email, look in your spam folder.': 'الرمز صالح لمدة 10 دقائق. إذا لم تجد الرسالة، فابحث في البريد غير المرغوب فيه.',
    'Confirm your email with the code we send you. Refresh the page and try again.': 'أكّد بريدك بالرمز الذي نرسله لك. حدّث الصفحة وحاول مرة أخرى.',
    'Enter the 6-digit code': 'أدخل الرمز المكوّن من 6 أرقام', 'This code has expired — ask for a new one': 'انتهت صلاحية الرمز، اطلب رمزاً جديداً', 'Enter your number with the country code, e.g. +356 7912 3456': 'اكتب رقمك مع رمز الدولة، مثال: ‎+356 7912 3456', 'Sign-in by phone is not available for this country yet — use email or Google': 'الدخول برقم الهاتف غير متاح لهذه الدولة بعد. استخدم البريد الإلكتروني أو Google', 'Too many codes for this number — try again in an hour': 'طلبت رموزًا كثيرة لهذا الرقم، حاول بعد ساعة', 'This number signs in with Google or a password': 'هذا الرقم يدخل عبر Google أو بكلمة مرور', 'This account signs in with Google or a password': 'هذا الحساب يدخل عبر Google أو بكلمة مرور', 'This account is not active': 'هذا الحساب غير نشط', 'Account is suspended': 'الحساب موقوف', 'Sign-in by phone is not set up yet': 'الدخول برقم الهاتف غير مُعدّ بعد', 'Facebook sign-in is not set up yet': 'الدخول عبر فيسبوك غير مُعدّ بعد', 'Your Facebook account does not share an email address. Sign in with your phone number or email instead.': 'حسابك في فيسبوك لا يشارك بريدًا إلكترونيًا. ادخل برقم هاتفك أو ببريدك بدلًا من ذلك.', 'This Kinan account is linked to another Facebook account': 'حساب Kinan هذا مرتبط بحساب فيسبوك آخر', 'Google sign-in is not set up yet': 'الدخول عبر Google غير مُعدّ بعد', 'Your Google email address is not verified': 'بريدك في Google غير مُوثّق', 'Google account mismatch': 'حساب Google لا يطابق هذا الحساب', 'This email signs in with Google — tap “Continue with Google”': 'هذا البريد يدخل عبر Google — اضغط «المتابعة باستخدام Google»', 'This Apple ID is linked to a staff account': 'حساب Apple هذا مرتبط بحساب موظف', 'Staff accounts must sign in with email and password': 'حسابات الموظفين تدخل بالبريد وكلمة المرور', 'Sign-in link expired. Please try again.': 'انتهت صلاحية رابط الدخول. حاول مرة أخرى.', 'Update the app and try again': 'حدّث التطبيق ثم حاول مرة أخرى', 'This account cannot sign in': 'لا يمكن لهذا الحساب تسجيل الدخول', 'That code is not right': 'الرمز غير صحيح',
    'Too many wrong codes — ask for a new one': 'محاولات خاطئة كثيرة، اطلب رمزاً جديداً', 'Please wait a minute before asking for a new code': 'انتظر دقيقة قبل طلب رمز جديد',
    'Too many codes for this email — try again in an hour': 'طلبت رموزاً كثيرة لهذا البريد، حاول بعد ساعة', 'Too many codes from this network — try again in an hour': 'طُلبت رموز كثيرة من هذه الشبكة، حاول بعد ساعة',
    'The code could not be sent. Please try again, or continue with Google.': 'تعذّر إرسال الرمز. حاول مرة أخرى أو تابع بحساب Google.',
    // report and AI consent (route-report.js)
    'Report': 'إبلاغ',
    'Report this': 'الإبلاغ عن هذا المحتوى',
    'Report this product': 'أبلغ عن هذا المنتج',
    'Tell us what is wrong. Our team checks every report. Your name is not shown to anyone.': 'أخبرنا بالمشكلة. يراجع فريقنا كل بلاغ، ولا يظهر اسمك لأحد.',
    'Offensive or hateful': 'مسيء أو يحض على الكراهية',
    'Sexual content': 'محتوى جنسي',
    'Illegal or dangerous': 'غير قانوني أو خطير',
    'False or misleading': 'كاذب أو مضلل',
    'Spam or fake': 'محتوى مزعج أو مزيف',
    'Something else': 'سبب آخر',
    'Add details (optional)': 'أضف تفاصيل (اختياري)',
    'Send report': 'إرسال البلاغ',
    'Thank you. Our team will check it.': 'شكرًا لك. سيراجعه فريقنا.',
    'The report could not be sent. Please try again.': 'تعذّر إرسال البلاغ. حاول مرة أخرى.',
    'Could not connect. Try again.': 'تعذّر الاتصال. حاول مرة أخرى.',
    'Before you use AI': 'قبل استخدام الذكاء الاصطناعي',
    'To answer you and find products, Kinan sends what you write and the photos you choose to AI services: OpenAI, Anthropic or Google. Do not include personal details. AI answers can be wrong.': 'ليجيبك Kinan ويجد لك المنتجات، يرسل ما تكتبه والصور التي تختارها إلى خدمات ذكاء اصطناعي: OpenAI أو Anthropic أو Google. لا تكتب بيانات شخصية. قد تخطئ إجابات الذكاء الاصطناعي.',
    'Read the privacy policy': 'اقرأ سياسة الخصوصية',
    'Agree and continue': 'أوافق وأتابع',
    'AI answers can be wrong. Messages go to OpenAI, Anthropic or Google.': 'قد تخطئ إجابات الذكاء الاصطناعي. تُرسل الرسائل إلى OpenAI أو Anthropic أو Google.',
    'The discount is smaller on some items: they are already at their lowest price.': 'الخصم أقل على بعض المنتجات لأنها معروضة أصلاً بأقل سعر ممكن.', 'This code cannot be used on these items: they are already at their lowest price': 'لا يمكن استخدام هذا الكود على هذه المنتجات لأنها معروضة أصلاً بأقل سعر ممكن',
    'Christmas Shop': 'متجر الكريسمس', 'The Christmas Shop': 'متجر الكريسمس', 'Decorations, lights & gifts': 'زينة وإضاءة وهدايا', 'Ships from Europe · arrives before Christmas': 'يُشحن من أوروبا · يصل قبل الكريسمس', 'Shop now': 'تسوّق الآن', 'Kinan · Christmas 2026': 'Kinan · كريسمس 2026', 'Decorations, twinkling lights, cosy jumpers and gifts — packed in European warehouses so they reach you before Christmas.': 'زينة وأضواء متلألئة وكنزات دافئة وهدايا، تُجهَّز في مستودعات أوروبية لتصلك قبل الكريسمس.', 'days to Christmas': 'يوماً على الكريسمس', 'Order by 15 December': 'اطلب قبل 15 ديسمبر', 'XMAS10 · 10% off': 'XMAS10 · خصم 10%', 'All Christmas products': 'كل منتجات الكريسمس', 'Decorations': 'زينة', 'Lights': 'إضاءة', 'Clothing': 'ملابس', 'Gifts': 'هدايا', 'Kitchen': 'المطبخ', 'Ships from Europe': 'يُشحن من أوروبا', 'Ships from the UK': 'يُشحن من بريطانيا', 'Code XMAS10 copied — use it at checkout': 'تم نسخ الكود XMAS10، استخدمه عند الدفع', 'This collection has ended': 'انتهت هذه المجموعة', 'Browse everything else in the shop.': 'تصفّح باقي منتجات المتجر.', 'Try a different price range.': 'جرّب نطاق سعر آخر.', 'Questions & answers': 'أسئلة وأجوبة', 'Ask about size, material, delivery…': 'اسأل عن المقاس أو الخامة أو التوصيل…', 'Ask': 'اسأل', 'Kinan’s assistant answers right away from the product details; if it cannot, Kinan answers soon.': 'يجيب مساعد Kinan فوراً من تفاصيل المنتج، وإن لم يستطع تجيب Kinan قريباً.', 'Answered by Kinan’s assistant': 'أجاب مساعد Kinan', 'Answered by Kinan': 'أجابت Kinan', 'Waiting for an answer': 'بانتظار الإجابة', 'Shopping assistant': 'مساعد التسوق', 'e.g. a gift for my mum under €30': 'مثال: هدية لأمي بأقل من 30 يورو', 'Hi! Tell me what you are looking for — a gift, a budget, a room to decorate — and I will find it on Kinan.': 'أهلاً! أخبرني عمّا تبحث عنه، هدية أو ميزانية أو غرفة تريد تزيينها، وسأجده لك في Kinan.', 'Please ask about the product or its delivery': 'يرجى السؤال عن المنتج أو توصيله', 'Write your question': 'اكتب سؤالك', 'Customer photos': 'صور العملاء', 'Up to': 'حتى', 'off': 'خصم', 'new deals every day': 'عروض جديدة كل يوم', 'Ends in': 'ينتهي خلال', 'Starts in': 'يبدأ خلال', 'Shop the sale': 'تسوّق التخفيضات', 'turn on notifications to hear first': 'فعّل الإشعارات لتعرف أولاً', 'Notify me': 'نبّهني', 'Now': 'الآن', 'All updates': 'كل التحديثات', 'Left the country it ships from': 'غادر بلد الشحن', 'Arrived in the customer’s country': 'وصل إلى بلد الزبون', 'Not delivered': 'لم يتم التسليم', 'Not delivered — going back': 'لم يتم التسليم، في طريق العودة', 'Refresh tracking': 'تحديث التتبع', 'Left the warehouse': 'غادر المستودع', 'With the shipping partner': 'لدى شركة الشحن', 'Being returned to the warehouse': 'يُعاد إلى المستودع', 'Left with the shipping partner': 'غادر مع شركة الشحن', 'On the way to your country': 'في الطريق إلى بلدك', 'Arrived in your country': 'وصل إلى بلدك', 'At customs': 'في الجمارك', 'Cleared customs': 'اجتاز الجمارك', 'With your local post': 'لدى البريد المحلي', 'Out for delivery': 'خارج للتوصيل', 'Ready to pick up': 'جاهز للاستلام', 'Delivery problem': 'مشكلة في التوصيل', 'Being returned': 'في طريق العودة', 'Get a notification when your order ships and arrives': 'احصل على إشعار عند شحن طلبك ووصوله', 'Turn on': 'تفعيل', 'Currency': 'العملة', 'Prices are shown and charged in this currency.': 'تُعرض الأسعار ويتم الدفع بهذه العملة.', 'Auto': 'تلقائي', 'Continue with phone number': 'المتابعة برقم الهاتف', 'Continue with Facebook': 'المتابعة بحساب فيسبوك', 'Sign in with your phone': 'تسجيل الدخول برقم هاتفك', 'Mobile number': 'رقم الجوال', 'With the country code. We send you a 6-digit code by SMS.': 'مع رمز الدولة. سنرسل لك رمزاً من 6 أرقام برسالة SMS.', 'We sent a code to': 'أرسلنا رمزاً إلى', '6-digit code': 'الرمز من 6 أرقام', 'Your name (new customers)': 'اسمك (للعملاء الجدد)', 'Send a new code': 'إرسال رمز جديد', 'Send code': 'إرسال الرمز', 'Use email instead': 'استخدم البريد الإلكتروني بدلاً من ذلك', 'points on the way': 'نقطة في الطريق', 'Added to your balance when your order is delivered.': 'تُضاف إلى رصيدك عند توصيل طلبك.', 'This order earned you': 'ربحت من هذا الطلب', 'You will earn': 'ستربح', 'Kinan points when this order is delivered': 'نقطة Kinan عند توصيل هذا الطلب', 'We will let you know when the sale starts': 'سنخبرك عند بدء التخفيضات', 'New deals every day at midnight': 'عروض جديدة كل يوم عند منتصف الليل', 'No deals right now': 'لا توجد عروض حالياً', 'Product safety': 'سلامة المنتج', 'EU responsible person': 'الشخص المسؤول في الاتحاد الأوروبي', 'Manufacturer': 'الشركة المصنّعة', 'Does not deliver to': 'لا يتوفر التوصيل إلى', 'Frequently bought together': 'يُشترى عادةً معاً', 'This item': 'هذا المنتج', 'when bought together': 'عند الشراء معاً', 'Add selected to cart': 'أضف المحدد إلى السلة', 'Bought together': 'شراء معاً', 'Arrives': 'يصل', 'Arrives before Christmas': 'يصل قبل الكريسمس', 'order by': 'اطلب قبل', 'May arrive after Christmas': 'قد يصل بعد الكريسمس', 'Customers say': 'يقول العملاء', 'AI summary of': 'ملخص بالذكاء الاصطناعي لـ', 'reviews': 'تقييمات', 'Kinan gift cards': 'بطاقات هدايا Kinan', 'Sent by email in minutes. Spend it on anything at Kinan — it never expires.': 'تُرسل بالبريد خلال دقائق. تُستخدم لأي منتج في Kinan ولا تنتهي صلاحيتها.', 'Other amount': 'مبلغ آخر', 'Their email': 'بريده الإلكتروني', 'Their name': 'اسمه', 'Message (optional)': 'رسالة (اختياري)', 'Happy Christmas!': 'كريسمس سعيد!', 'Gift card': 'بطاقة هدية', 'Have a gift card?': 'لديك بطاقة هدية؟', 'Add to my wallet': 'أضفها إلى محفظتي', 'This code is not valid': 'هذا الكود غير صحيح', 'You already used this code': 'سبق أن استخدمت هذا الكود', 'This code has been fully used': 'انتهت مرات استخدام هذا الكود', 'This code is for your first order': 'هذا الكود لطلبك الأول فقط', 'This code has expired': 'انتهت صلاحية هذا الكود', 'This code is already on an order waiting for payment. Pay for that order, or cancel it to use the code here': 'هذا الكود مستخدم في طلب ينتظر الدفع. ادفع ذلك الطلب، أو ألغِه لتستخدم الكود هنا', 'Paste your code here. It is applied by itself at checkout.': 'الصق الكود هنا، ويُطبّق تلقائياً عند الدفع.', 'It is applied by itself at checkout.': 'يُطبّق تلقائياً عند الدفع.', 'On an order waiting for payment': 'مستخدم في طلب ينتظر الدفع', 'Code added to your account': 'أُضيف الكود إلى حسابك', 'Your discount code': 'كود الخصم الخاص بك', 'Copy the code': 'نسخ الكود', 'Or add it to your account with one tap. It is applied by itself at checkout.': 'أو أضفه إلى حسابك بضغطة واحدة، ويُطبّق تلقائياً عند الدفع.', 'For the account that received the email': 'للحساب الذي استلم الرسالة فقط', 'This code is not valid or was already used': 'الكود غير صحيح أو استُخدم من قبل', 'Checking the code…': 'نتحقق من الكود…', 'Touch anywhere to copy the code': 'المس أي مكان لنسخ الكود', 'The code is copied. You can paste it now.': 'نُسخ الكود. يمكنك لصقه الآن.', 'Add it to my account': 'أضفه إلى حسابي', 'Press and hold the code, then choose Copy': 'اضغط مطوّلاً على الكود ثم اختر نسخ', 'Open my account': 'افتح حسابي', 'Added to your wallet': 'أُضيفت إلى محفظتك', 'Gift cards you sent': 'بطاقات أرسلتها', 'Used': 'مستخدمة', 'Pay': 'ادفع', 'Gift card sent': 'تم إرسال بطاقة الهدية', 'We emailed it to': 'أرسلناها بالبريد إلى', 'Send one, or add a code to your wallet': 'أرسل بطاقة أو أضف كوداً إلى محفظتك', 'the easy present, sent by email in minutes': 'الهدية الأسهل، تصل بالبريد خلال دقائق', 'From your wallet': 'من محفظتك', 'rest by card': 'والباقي بالبطاقة', 'Undo': 'تراجع', 'Use it, pay the rest by card': 'استخدمه وادفع الباقي بالبطاقة', 'Today’s deals': 'عروض اليوم', 'Today’s deal · ends in': 'عرض اليوم · ينتهي خلال', 'Deal': 'عرض', 'Recently viewed': 'شوهد مؤخراً', 'Free delivery on items from European warehouses': 'توصيل مجاني للمنتجات من مستودعات أوروبا', 'more for free delivery on items from European warehouses': 'للحصول على توصيل مجاني للمنتجات من مستودعات أوروبا', 'Free delivery from European warehouses over': 'توصيل مجاني من مستودعات أوروبا للطلبات فوق', 'Looking at your photo…': 'جارٍ فحص صورتك…', 'Looks like': 'يبدو أنه', 'Another photo': 'صورة أخرى', 'Similar products': 'منتجات مشابهة', 'No similar products yet': 'لا توجد منتجات مشابهة بعد', 'Try another photo, or search with words.': 'جرّب صورة أخرى أو ابحث بالكلمات.', 'No product found in this photo': 'لم نجد منتجاً في هذه الصورة', 'Choose a photo (JPEG, PNG or WebP)': 'اختر صورة (JPEG أو PNG أو WebP)', 'Search by photo is busy — try again in a moment': 'البحث بالصورة مشغول، حاول بعد لحظات', 'Search by photo is not available right now': 'البحث بالصورة غير متاح حالياً', 'This photo could not be opened': 'تعذّر فتح هذه الصورة', 'Kinan points': 'نقاط Kinan', 'Earn points on every order, turn them into discounts': 'اجمع نقاطاً مع كل طلب واستبدلها بخصومات', 'Your points': 'نقاطك', 'Worth': 'قيمتها', 'Points to use': 'النقاط المستخدمة', 'Get discount code': 'احصل على كود خصم', 'Your discount codes': 'أكواد الخصم الخاصة بك', 'Your points appear here when your first order is delivered.': 'تظهر نقاطك هنا عند توصيل أول طلب لك.', 'Code copied — use it at checkout': 'تم نسخ الكود، استخدمه عند الدفع', 'Use at checkout': 'استخدمه عند الدفع', 'You do not have that many points': 'ليس لديك هذا العدد من النقاط', 'That is too few points for a discount': 'عدد النقاط قليل جداً للخصم', 'Shop by department': 'تسوّق حسب القسم', 'Popular products shipped fast from European and UK warehouses.': 'منتجات رائجة تُشحن بسرعة من مستودعات أوروبا وبريطانيا.', 'Fast delivery in Europe & UK': 'توصيل سريع في أوروبا وبريطانيا', 'products': 'منتج',
    // ---- shell / common ----
    'If your parcel weighs less, we refund the difference to your wallet.': 'إذا كان الوزن الفعلي للطرد أقل، نعيد الفرق إلى محفظتك.',
    'Report a delivery problem': 'الإبلاغ عن مشكلة في التوصيل', 'Parcel': 'الطرد', 'Entire order': 'الطلب بالكامل',
    'Parcel is late': 'الطرد متأخر', 'Marked delivered but not received': 'الطرد مسجّل كمُسلَّم ولم أستلمه',
    'Parcel arrived damaged': 'وصل الطرد تالفًا', 'Other delivery problem': 'مشكلة توصيل أخرى',
    'Report sent. Replies appear in Messages.': 'تم إرسال البلاغ. ستظهر الردود في الرسائل.',
    'Delivery estimates': 'مواعيد الوصول التقديرية', 'Warehouse delivery': 'شحن المستودع', 'Direct delivery': 'شحن مباشر', 'Delivery time unavailable': 'مدة التوصيل غير متاحة',
    'Combined shipping saving': 'توفير تجميع الشحنات', 'Thanks! Your review will appear after Kinan checks it.': 'شكراً! سيظهر تقييمك بعد مراجعة Kinan له.', 'Kinan points when approved': 'نقطة Kinan عند الموافقة',
    'Awaiting approval': 'بانتظار الموافقة', 'Published': 'منشور', 'Not approved': 'لم تتم الموافقة', 'Hidden': 'مخفي', 'Your reviews': 'تقييماتك', 'Take a photo': 'التقط صورة', 'From gallery': 'من المعرض',
    'Up to 3 photos. Your review and photos appear after Kinan checks them.': 'حتى 3 صور. يظهر تقييمك وصورك بعد مراجعة Kinan لها.', 'Send review': 'أرسل التقييم', 'Up to 3 photos': 'حتى 3 صور',
    'You have already reviewed this shop (reviews appear after Kinan checks them)': 'قيّمت هذا المتجر من قبل (التقييمات تظهر بعد مراجعة Kinan)', 'Buy 2 or more': 'اشترِ قطعتين أو أكثر', 'each': 'للقطعة', 'Choose 2': 'اختر 2', 'You save': 'توفّر', 'on import charges by buying more than one': 'من رسوم الاستيراد بشراء أكثر من قطعة',
    'Price includes': 'السعر يشمل', 'import duty': 'الجمارك', 'customs handling fee': 'رسم المناولة الجمركية', 'VAT / tax': 'الضريبة', 'nothing more to pay on delivery.': 'ولا شيء إضافي عند الاستلام.', 'Import duty and taxes are included in the prices above — nothing more to pay on delivery.': 'الجمارك والضرائب مشمولة في الأسعار أعلاه، ولا شيء إضافي عند الاستلام.',
    'Import duty and taxes for your country are included in this price — nothing more to pay on delivery.': 'الجمارك والضرائب لبلدك مشمولة في هذا السعر، ولا شيء إضافي عند الاستلام.',
    '+ EU import duty at checkout': '+ رسوم الاستيراد الأوروبية عند الدفع', 'Searching Kinan for this product…': 'جارٍ البحث في Kinan عن هذا المنتج…', 'Matching products': 'منتجات مطابقة', 'Exact match': 'مطابق',
    'Similar': 'مشابه', 'Calculating price…': 'جارٍ حساب السعر…', 'Price unavailable': 'السعر غير متاح', 'See price': 'اعرض السعر',
    'We could not find a product close to your photo': 'لم نجد منتجًا قريبًا من صورتك', 'Price for delivery to': 'السعر مع التوصيل إلى',
    'Checking stock, shipping and price…': 'جارٍ التحقق من المخزون والشحن والسعر…',
    'This product is being checked by Kinan': 'Kinan تراجع هذا المنتج الآن', 'Kinan cannot sell this product': 'لا تستطيع Kinan بيع هذا المنتج',
    'Not enough stock to sell yet': 'المخزون غير كافٍ للبيع بعد', 'Outside Kinan’s price range': 'خارج نطاق أسعار Kinan',
    'Not enough product photos': 'صور المنتج غير كافية', 'Not yet verified for sale on Kinan': 'لم يتم التحقق منه للبيع في Kinan بعد',
    'Cannot be delivered to your country': 'لا يمكن توصيله إلى بلدك', 'Delivery to your country takes too long': 'التوصيل إلى بلدك يستغرق وقتًا طويلًا',
    'Price unavailable — not for sale until Kinan verifies it': 'السعر غير متاح، ولا يمكن شراؤه حتى تتحقق منه Kinan',
    'Price unavailable right now — try again later': 'السعر غير متاح حاليًا، حاول لاحقًا', 'Not available for delivery to your country': 'غير متاح للتوصيل إلى بلدك',
    'Sign in to add this product to your cart': 'سجّل الدخول لإضافة هذا المنتج إلى سلتك', 'Invalid product reference': 'مرجع المنتج غير صالح',
    'This search has expired — search with the photo again': 'انتهت صلاحية هذا البحث، ابحث بالصورة مرة أخرى',
    'This option cannot be bought right now — choose another': 'لا يمكن شراء هذا الخيار الآن، اختر خيارًا آخر',
    'Too many new products at once — try again later': 'منتجات جديدة كثيرة في وقت واحد، حاول لاحقًا',
    'Kinan is checking another product — try again in a moment': 'Kinan تتحقق من منتج آخر، حاول بعد لحظات', 'Stock or price changed — try again': 'تغيّر المخزون أو السعر، حاول مرة أخرى',
    'This product cannot be added right now — try again later': 'لا يمكن إضافة هذا المنتج الآن، حاول لاحقًا', 'Ask for 1 to 3 prices at a time': 'اطلب من سعر واحد إلى 3 أسعار في كل مرة',
    'Invalid product search': 'عبارة البحث عن المنتج غير صالحة', 'Choose a delivery country': 'اختر بلد التوصيل',
    'Deals could not load': 'تعذّر تحميل عروض اليوم',
    'Storefront cover': 'غلاف المتجر', 'Use a wide PNG, JPEG or WebP image.': 'استخدم صورة أفقية عريضة بصيغة PNG أو JPEG أو WebP.',
    'Upload cover': 'رفع الغلاف', 'No cover image': 'لا توجد صورة غلاف', 'Cover image is too large': 'حجم صورة الغلاف كبير جداً',
    'Cover must be a PNG, JPEG or WebP image': 'يجب أن يكون الغلاف بصيغة PNG أو JPEG أو WebP',
    'Shop sections': 'أقسام المتجر', 'Choose product categories, name their sections and set the order customers see.': 'اختر فئات المنتجات وحدد أسماء الأقسام ورتّب ظهورها للمشترين.',
    'Product category': 'فئة المنتج', 'Add section': 'إضافة قسم', 'Custom section name (optional)': 'اسم مخصص للقسم (اختياري)',
    'Move up': 'تحريك لأعلى', 'Move down': 'تحريك لأسفل', 'Invalid shop sections': 'أقسام المتجر غير صالحة',
    'Shop reviews': 'تقييمات المتجر', 'More reviews': 'المزيد من التقييمات', 'No reviews yet': 'لا توجد تقييمات بعد',
    'Could not load shop reviews': 'تعذّر تحميل تقييمات المتجر', 'Sign in to review this shop': 'سجّل الدخول لتقييم المتجر',
    'You have already reviewed this shop': 'لقد قيّمت هذا المتجر سابقاً', 'You can review a shop after receiving an order from it': 'يمكنك تقييم المتجر بعد استلام طلب منه',
    'Review this shop': 'قيّم هذا المتجر', 'Rating': 'التقييم', 'Comment': 'التعليق',
    'Shop settings': 'إعدادات المتجر', 'Display preferences': 'تفضيلات العرض', 'Supplier account': 'حساب المورد',
    'Supplier': 'المورد', 'Supplier platform': 'منصة المورد', 'Supplier link': 'رابط المورد', 'Supplier photos': 'صور المورد', 'Open supplier link': 'فتح رابط المورد',
    'Paste a product link from a supported marketplace': 'الصق رابط منتج من منصة مدعومة',
    'Notifications unavailable': 'الإشعارات غير متاحة', 'Payment pending': 'الدفع قيد المعالجة', 'Payment failed': 'فشل الدفع',
    'Cart': 'السلة', 'Orders': 'الطلبات', 'Account': 'حسابي', 'Search products': 'ابحث عن منتجات', 'Deliver to': 'التوصيل إلى', 'Show prices in': 'اعرض الأسعار بـ', 'Shipping included': 'الشحن مشمول', 'Import duties or VAT may be charged by your country’s customs on delivery.': 'قد تفرض جمارك بلدك رسوماً أو ضريبة عند الاستلام.', 'Exchange rate': 'سعر الصرف', 'Update now': 'تحديث الآن', 'Buy for me': 'اشترِ لي', 'Buy from any the supplier link': 'اشترِ من أي رابط المورد', 'Paste any the supplier, Tmall, 1688 or AliExpress link — we buy it, check it and ship it to you.': 'الصق أي رابط من المورد أو تيمول أو 1688 أو علي إكسبرس، ونشتريه ونفحصه ونشحنه إليك.', 'Paste any the supplier, 1688 or AliExpress link — we buy it for you': 'الصق أي رابط من المورد أو 1688 أو علي إكسبرس ونشتريه لك', 'Paste a product link from a supported marketplace. We buy it, check it at our China warehouse and ship it to you.': 'الصق رابط أي منتج من المورد أو تيمول أو 1688 أو علي إكسبرس أو JD. نشتريه ونفحصه في مستودعنا في الصين ونشحنه إليك.', 'Product link': 'رابط المنتج', 'Paste the link or the text copied when you tap Share': 'الصق الرابط، أو النص كاملاً الذي ينسخه تطبيق المورد عند الضغط على مشاركة', 'Product name': 'اسم المنتج', '(optional)': '(اختياري)', 'Price on the page (¥)': 'السعر في الصفحة (¥)', 'Size, colour or option': 'المقاس أو اللون أو الخيار', 'e.g. Black, XL': 'مثال: أسود، XL', 'Notes for Kinan': 'ملاحظات لـ Kinan', 'Send to Kinan': 'أرسل إلى Kinan', 'Kinan checks the item and confirms the final price, usually within a day. You pay only after you accept it.': 'تتحقق Kinan من المنتج وتؤكد السعر النهائي، غالباً خلال يوم. لا تدفع إلا بعد موافقتك.', 'Waiting for Kinan’s price': 'بانتظار سعر Kinan', 'Price ready': 'السعر جاهز', 'Added to your cart': 'أُضيف إلى سلتك', 'Delivery to our China warehouse': 'التوصيل إلى مستودعنا في الصين', 'International shipping (estimate)': 'الشحن الدولي (تقديري)', 'Estimated total': 'الإجمالي التقديري', 'per item · shipping added at checkout': 'للقطعة · يُضاف الشحن عند الدفع', 'Sent — Kinan will confirm the price soon': 'تم الإرسال، وستؤكد Kinan السعر قريباً', 'Arabic title and description': 'العنوان والوصف بالعربية', 'Leave empty and Kinan translates your product into Arabic automatically. Write it yourself for the best result.': 'اتركه فارغاً وتترجم Kinan منتجك إلى العربية تلقائياً، أو اكتبه بنفسك لأفضل نتيجة.', 'Arabic title': 'العنوان بالعربية', 'Arabic description': 'الوصف بالعربية', 'Automatic translation now:': 'الترجمة التلقائية الحالية:', 'Packing': 'التغليف', 'We pack your items safely.': 'نغلّف منتجاتك بأمان.', 'Free': 'مجاني', 'Remove product boxes': 'إزالة علب المنتجات', 'Lighter parcel — cheaper shipping, often refunded to your wallet.': 'طرد أخف وشحن أرخص، والفرق غالباً يعود إلى محفظتك.', 'Extra protection': 'حماية إضافية', 'Bubble wrap and a stronger box for fragile items.': 'تغليف فقاعي وصندوق أقوى للمنتجات القابلة للكسر.', 'Store in the warehouse': 'التخزين في المستودع', 'Stored in our warehouse': 'مخزّن في مستودعنا', 'Ship my stored orders now': 'اشحن طلباتي المخزّنة الآن', 'Stored': 'مخزّن', 'Photos from our warehouse': 'صور من مستودعنا', 'You approved': 'وافقت', 'Problem reported': 'تم الإبلاغ عن مشكلة', 'Resolved': 'تم الحل', 'Please check': 'يرجى المراجعة', 'Your items arrived and we checked them. Is everything right?': 'وصلت منتجاتك وفحصناها. هل كل شيء صحيح؟', 'Looks good — ship it': 'ممتاز، اشحنه', 'Something is wrong': 'هناك مشكلة', 'What is wrong?': 'ما المشكلة؟', 'Send to Kinan support': 'أرسل إلى دعم Kinan', 'Thanks — Kinan support will contact you before we ship.': 'شكراً، سيتواصل معك دعم Kinan قبل الشحن.', 'Thank you — we’ll ship it soon': 'شكراً، سنشحنه قريباً', 'Sent — we will contact you': 'تم الإرسال، وسنتواصل معك', 'Product boxes removed to save weight': 'أزيلت علب المنتجات لتخفيف الوزن', 'Saved items': 'المحفوظات', 'We email you when a price drops or an item is back': 'نراسلك عند انخفاض السعر أو عودة المنتج', 'Reviews': 'التقييمات', 'Discount': 'الخصم', 'Discount code': 'كود الخصم', 'Verified purchase': 'شراء مؤكد', 'Rate your items': 'قيّم منتجاتك', 'What did you think? (optional)': 'ما رأيك؟ (اختياري)', 'Post review': 'انشر التقييم', 'Thanks for your reviews!': 'شكراً على تقييماتك!', 'Thanks for your review!': 'شكراً على تقييمك!', 'Choose 1 to 5 stars': 'اختر من 1 إلى 5 نجوم', 'Nothing saved yet': 'لا توجد محفوظات بعد', 'Tap Save on any product to keep it here.': 'اضغط حفظ على أي منتج ليظهر هنا.', 'We email you when one of these gets cheaper or comes back in stock.': 'نراسلك عندما ينخفض سعر أحدها أو يعود للتوفر.', 'Removed from saved items': 'أُزيل من المحفوظات', 'Saved — we’ll tell you if the price drops': 'تم الحفظ، وسنخبرك إذا انخفض السعر', 'Notifications': 'الإشعارات', 'Turn on notifications': 'فعّل الإشعارات', 'Turn off': 'أوقف', 'On — you’ll get order updates and messages on this phone.': 'مفعّلة: ستصلك تحديثات الطلبات والرسائل على هذا الهاتف.', 'Get order updates and messages on this phone.': 'استقبل تحديثات الطلبات والرسائل على هذا الهاتف.', 'Blocked in your browser settings. Allow notifications for kinan.shop to turn them on.': 'محظورة في إعدادات المتصفح. اسمح بإشعارات kinan.shop لتفعيلها.', 'On iPhone, add Kinan to your home screen first, then turn notifications on from the app.': 'في آيفون أضف Kinan إلى الشاشة الرئيسية أولاً، ثم فعّل الإشعارات من التطبيق.', 'This browser cannot show notifications.': 'هذا المتصفح لا يدعم الإشعارات.', 'How to add to home screen': 'كيف تضيفه إلى الشاشة الرئيسية', 'Notifications are on': 'تم تفعيل الإشعارات', 'Notifications are off': 'تم إيقاف الإشعارات', 'Messages': 'الرسائل', 'Kinan support': 'دعم Kinan', 'You': 'أنت', 'Write a message': 'اكتب رسالة', 'Send': 'إرسال', 'Questions about this order? Write to Kinan support or the shop.': 'لديك سؤال عن هذا الطلب؟ اكتب لدعم Kinan أو للمتجر.', 'Help on WhatsApp': 'المساعدة عبر واتساب', 'No messages yet. Customers can write to you about this order.': 'لا توجد رسائل بعد. يمكن للعملاء مراسلتك بخصوص هذا الطلب.', 'Write to the customer': 'اكتب للعميل', 'Invoice': 'الفاتورة', 'Upload a spreadsheet': 'رفع ملف جدول', 'Many products at once from Excel or Google Sheets (saved as CSV).': 'منتجات كثيرة دفعة واحدة من Excel أو Google Sheets (بصيغة CSV).', 'Download template': 'تحميل النموذج', 'Choose CSV file': 'اختر ملف CSV', 'Last 30 days': 'آخر 30 يوماً', 'Views': 'المشاهدات', 'Conversion': 'التحويل', 'Views of your products will appear here.': 'ستظهر هنا مشاهدات منتجاتك.', 'Product': 'المنتج', 'We use cookies to understand how Kinan is used and to improve it.': 'نستخدم ملفات تعريف الارتباط لفهم استخدام Kinan وتحسينه.', 'Accept': 'موافق', 'Only necessary': 'الضرورية فقط', 'Download for': 'حمّل لـ', 'Open Kinan Shop in the browser': 'افتح Kinan Shop في المتصفح', 'Open Kinan Seller in the browser': 'افتح Kinan للبائعين في المتصفح', 'No download needed: open it in your browser and start. If you like, install it free on Android or iPhone — it updates itself.': 'لا يلزم التنزيل: افتحه في المتصفح وابدأ مباشرة. وإن أردت، ثبّته مجانًا على Android أو iPhone، ويتحدّث تلقائيًا.', 'Or install it on your phone (optional)': 'أو ثبّته على جوالك (اختياري)', 'Waiting for your phone to allow one-tap install…': 'بانتظار هاتفك للسماح بالتثبيت بضغطة واحدة…', 'On iPhone, apps are added from <b>Safari</b>. Copy the link and open it in Safari.': 'في آيفون تُضاف التطبيقات من Safari. انسخ الرابط وافتحه في Safari.', 'Link copied — paste it in Safari': 'تم نسخ الرابط، الصقه في Safari', 'kinan.shop · Free': 'kinan.shop · مجاني', 'Search products or shops': 'ابحث عن منتجات أو متاجر', 'Search': 'بحث', 'Recent searches': 'عمليات البحث الأخيرة', 'Clear': 'مسح', 'Your Taobao (TaoWorld) distributor account has not finished onboarding yet. Complete the registration at distributor.taobao.global, then try again.': 'حسابك في Taobao (TaoWorld) لم يُكمل التسجيل كموزّع بعد. أكمل التسجيل في distributor.taobao.global ثم حاول مرة أخرى.', 'All Kinan shops': 'كل متاجر Kinan', "Separate parcel": "طرد منفصل", "Your address is only used to deliver your order.": "نستخدم عنوانك فقط لتوصيل طلبك.", "Items marked “Ships separately” arrive in their own parcel. Everything else is packed together.": "المنتجات المعلّمة «يُشحن منفصلاً» تصل في طرد مستقل، وباقي المنتجات تُغلّف معاً.", "Ships separately": "يُشحن منفصلاً", "Shipping is checked by the real weight — if it weighs less, we refund the difference to your wallet.": "يُراجَع الشحن حسب الوزن الفعلي، وإذا كان أخف نعيد الفرق إلى محفظتك.", "Every item is checked before it ships to you. You get a tracking number as soon as your parcel leaves.": "نفحص كل منتج قبل شحنه إليك، وتحصل على رقم تتبع فور خروج طردك.", "This item is sent in its own parcel, so it may arrive separately from your other items.": "يُرسل هذا المنتج في طرد مستقل، لذلك قد يصل منفصلاً عن باقي منتجاتك.", "Checked and packed": "تم الفحص والتغليف", "priced for your address · tracking included": "يُحسب حسب عنوانك · مع رقم تتبع", "Delivery addresses": "عناوين التوصيل", "AI assistant": "المساعد الذكي", "Rewrites your title, description and keywords, translates to Arabic and checks your photos. You choose what to use.": "يعيد صياغة العنوان والوصف والكلمات المفتاحية، ويترجمها للعربية، ويفحص صورك. وأنت تختار ما تستخدمه.", "Improve with AI": "حسّن بالذكاء الاصطناعي", "Improve again": "حسّن مرة أخرى", "Thinking…": "جارٍ التفكير…", "This takes about 10–20 seconds.": "يستغرق ذلك نحو 10–20 ثانية.", "Suggestions": "الاقتراحات", "Use all": "استخدم الكل", "Use": "استخدم", "Used ✓": "تم ✓", "Search keywords": "كلمات البحث", "Photo check": "فحص الصور", "Photo": "صورة", "Good": "جيدة", "Improve": "تحتاج تحسين", "Tips": "نصائح", "Check the text before saving — you are responsible for what your listing says.": "راجع النص قبل الحفظ، فأنت المسؤول عمّا يقوله إعلانك.", "AI uses left today:": "المحاولات المتبقية اليوم:", "Write a title or add a photo first.": "اكتب عنواناً أو أضف صورة أولاً.", "Suggestions added — check them, then save": "أُضيفت الاقتراحات، راجعها ثم احفظ", "Separate with commas. Customers who search these words find your product.": "افصل بينها بفواصل. العملاء الذين يبحثون بهذه الكلمات يجدون منتجك.", "e.g. winter jacket, waterproof, hiking": "مثال: جاكيت شتوي، مقاوم للماء، تخييم", "Account statement": "كشف الحساب", "A PDF of your sales, Kinan commission, refunds and withdrawals for a period, with your balance.": "ملف PDF بمبيعاتك وعمولة Kinan والمبالغ المستردة والسحوبات خلال فترة، مع رصيدك.", "This month": "هذا الشهر", "Last month": "الشهر الماضي", "Last 3 months": "آخر 3 أشهر", "This year": "هذه السنة", "From": "من", "Preparing…": "جارٍ التجهيز…", "Could not make the statement": "تعذّر إنشاء الكشف", "Install it in two taps:": "ثبّته بضغطتين:", "No “Install app” in the menu? The app may already be installed — look on your home screen. In Samsung Internet, tap the install icon in the address bar.": "لا يوجد «تثبيت التطبيق» في القائمة؟ قد يكون التطبيق مثبتاً مسبقاً، فابحث عنه في الشاشة الرئيسية. في متصفح سامسونج اضغط أيقونة التثبيت في شريط العنوان.", "is already on your phone.": "مثبّت على هاتفك مسبقاً.", "Open it from your home screen or app list.": "افتحه من الشاشة الرئيسية أو قائمة التطبيقات.", "Already shopping on Kinan? You can use the same email or Gmail — your shop is a separate account.": "تتسوق في Kinan؟ يمكنك استخدام نفس البريد أو حساب Gmail، ومتجرك يكون حساباً منفصلاً.", "This email already has a seller account — sign in instead": "لهذا البريد حساب بائع بالفعل، سجّل الدخول بدلاً من ذلك", "This email already has a Kinan Shop account — sign in instead": "لهذا البريد حساب في متجر Kinan بالفعل، سجّل الدخول بدلاً من ذلك", "This email has no seller account yet — tap “Open a shop”": "لا يوجد حساب بائع لهذا البريد بعد، اضغط «افتح متجراً»", "This email has no Kinan Shop account yet — tap “Create account”": "لا يوجد حساب في متجر Kinan لهذا البريد بعد، اضغط «إنشاء حساب»", "Import by the supplier link will be available soon. Meanwhile,": "الاستيراد برابط المورد سيتوفر قريباً. حتى ذلك الحين،", "add the product manually": "أضف المنتج يدوياً", "Kinan buys and pays for every order from the supplier, AliExpress, CJ and manually added products — nothing to do on your side.": "Kinan تشتري وتدفع ثمن كل طلب من المورد وعلي إكسبرس وCJ والمنتجات المضافة يدوياً، ولا تحتاج لفعل شيء.", "From Banggood": "من Banggood", "Ships from Banggood straight to the customer — from its UK warehouse when it has the item. Kinan orders it for you; shipping is added at checkout.": "يُشحن من Banggood مباشرة إلى العميل، ومن مخزنه في بريطانيا إن توفر المنتج. Kinan تطلبه عنك، ويُضاف الشحن عند الدفع.", "Banggood link or product ID": "رابط منتج Banggood أو رقمه", "Import from Banggood": "استيراد من Banggood", "Loading from Banggood…": "جارٍ التحميل من Banggood…", "Banggood cost": "تكلفة Banggood", "Or browse Banggood by category": "أو تصفّح Banggood حسب القسم", "Payment cards": "بطاقات الدفع", "Save a Visa or other card to pay faster. Your card is kept safely by Stripe — Kinan never sees the full number.": "احفظ بطاقة فيزا أو غيرها لتدفع أسرع. تُحفظ بطاقتك بأمان لدى Stripe، ولا ترى Kinan رقمها الكامل أبداً.", "No card saved yet.": "لا توجد بطاقة محفوظة بعد.", "+ Add a card": "+ أضف بطاقة", "Add a card": "إضافة بطاقة", "Visa, Mastercard and other cards. Your bank may ask you to confirm. The card details go straight to Stripe, our payment partner.": "فيزا وماستركارد وغيرها. قد يطلب منك البنك التأكيد. بيانات البطاقة تذهب مباشرة إلى Stripe، شريكنا في الدفع.", "Save card": "حفظ البطاقة", "Card saved": "تم حفظ البطاقة", "Card removed": "تم حذف البطاقة", "Remove this card?": "حذف هذه البطاقة؟", "Expires": "تنتهي", "Pay with": "ادفع بـ", "A new card or another way to pay": "بطاقة جديدة أو طريقة دفع أخرى", "Card payments are not switched on yet.": "الدفع بالبطاقة غير مفعّل بعد.", "Card": "بطاقة", "Phone language": "لغة الهاتف", "Choose where your orders go. Prices with shipping follow the chosen address.": "اختر إلى أين تُشحن طلباتك. الأسعار مع الشحن تتبع العنوان المختار.", "Shipping here": "الشحن إلى هنا", "+ Add an address": "+ أضف عنواناً", "No address yet.": "لا يوجد عنوان بعد.", "Remove this address?": "حذف هذا العنوان؟", "Orders will ship to this address": "ستُشحن الطلبات إلى هذا العنوان", "Edit address": "تعديل العنوان", "Save address": "حفظ العنوان", "Name for this address (optional)": "اسم لهذا العنوان (اختياري)", "Home, Work…": "المنزل، العمل…", "Saved addresses": "العناوين المحفوظة", "+ New address": "+ عنوان جديد", 'Calculating shipping…': 'جارٍ حساب الشحن…', 'Incl. shipping': 'شامل الشحن', "+ shipping": "+ الشحن", "including shipping": "شامل الشحن", "shipping included": "الشحن مشمول", "Add your address to see the price with shipping": "أضف عنوانك لترى السعر مع الشحن", "Add your full address to see the exact price with shipping, in your currency. We keep it for checkout.": "أضف عنوانك كاملاً لترى السعر الدقيق مع الشحن بعملتك. نحفظه لك لإتمام الطلب.", "Show price with shipping": "اعرض السعر مع الشحن", "Later": "لاحقاً", "Check the phone number": "تحقق من رقم الهاتف", "Shipping is checked by the real weight at our warehouse — if it weighs less, we refund the difference to your wallet.": "يُراجَع الشحن حسب الوزن الفعلي في مستودعنا، وإذا كان أخف نعيد الفرق إلى محفظتك.", "The price shown includes shipping to your address. Product only:": "السعر المعروض يشمل الشحن إلى عنوانك. سعر المنتج وحده:", "Where should we deliver?": "إلى أين نوصل طلبك؟", "Choose your country to see the full price with shipping, in your currency.": "اختر بلدك لترى السعر الكامل مع الشحن بعملتك.", "Language": "اللغة", "The app and our emails use this language.": "يستخدم التطبيق ورسائلنا الإلكترونية هذه اللغة.", "The Seller Center and Kinan’s emails to you use this language.": "يستخدم مركز البائعين ورسائل Kinan إليك هذه اللغة.", "Verify your identity": "وثّق هويتك", "To keep Kinan safe for customers, every seller confirms who they are before opening a shop. It takes about 3 minutes.": "للحفاظ على أمان Kinan للعملاء، يؤكد كل بائع هويته قبل فتح متجره. يستغرق ذلك نحو 3 دقائق.", "1 · Your details": "1 · بياناتك", "2 · Your shop": "2 · متجرك", "3 · ID document": "3 · وثيقة الهوية", "4 · Live selfie": "4 · سيلفي مباشر", "Your details": "بياناتك", "Your shop": "متجرك", "Identity document": "وثيقة الهوية", "Live selfie": "سيلفي مباشر", "Full name (as on your document)": "الاسم الكامل (كما في الوثيقة)", "Date of birth": "تاريخ الميلاد", "Nationality": "الجنسية", "Phone number (with country code)": "رقم الهاتف (مع رمز الدولة)", "Country you live in": "بلد الإقامة", "Individual": "فرد", "Company": "شركة", "Company name": "اسم الشركة", "Registration number": "رقم السجل التجاري", "What will you sell?": "ماذا ستبيع؟", "Document type": "نوع الوثيقة", "Document number": "رقم الوثيقة", "Expiry date": "تاريخ الانتهاء", "Passport": "جواز سفر", "National ID card": "بطاقة هوية وطنية", "Residence permit": "إقامة", "Driving licence": "رخصة قيادة", "Take clear photos of the whole document: all 4 corners visible, no glare, text readable.": "التقط صوراً واضحة للوثيقة كاملة: الزوايا الأربع ظاهرة، بلا انعكاس، والنص مقروء.", "Photo page / front": "صفحة الصورة / الوجه الأمامي", "Photo page": "صفحة الصورة", "Front side": "الوجه الأمامي", "Back side": "الوجه الخلفي", "Take or choose photo": "التقط أو اختر صورة", "Take a selfie now with your camera so we can match your face to your document. Face the camera in good light, without glasses or a hat.": "التقط صورة سيلفي الآن بكاميرتك لنطابق وجهك مع الوثيقة. انظر إلى الكاميرا في إضاءة جيدة، بلا نظارة أو قبعة.", "Open camera": "افتح الكاميرا", "Take selfie": "التقط السيلفي", "Retake": "أعد الالتقاط", "Use phone camera": "استخدم كاميرا الهاتف", "Send for approval": "أرسل للموافقة", "Sending…": "جارٍ الإرسال…", "Sent to Kinan for approval": "أُرسل إلى Kinan للموافقة", "Your application is being reviewed": "طلبك قيد المراجعة", "Check again": "تحقق مرة أخرى", "Please correct your application": "يرجى تصحيح طلبك", "Add a photo of your document.": "أضف صورة لوثيقتك.", "Add a photo of the back of your document.": "أضف صورة للوجه الخلفي من وثيقتك.", "Take your live selfie.": "التقط السيلفي المباشر.", "Please confirm that the information is true.": "يرجى تأكيد صحة المعلومات.", "Tap “Use phone camera” to take your selfie.": "اضغط «استخدم كاميرا الهاتف» لالتقاط السيلفي.", "Calculated for your country at checkout · ships directly with tracking": "يُحسب لبلدك عند الدفع · يُشحن مباشرة مع رقم تتبع", "From CJdropshipping": "من CJdropshipping", "Ships from CJ straight to the customer. Kinan orders and pays CJ for you; shipping is added at checkout.": "يُشحن من CJ مباشرة إلى العميل. Kinan تطلب وتدفع لـ CJ عنك، ويُضاف الشحن عند الدفع.", "Search CJ, or paste a CJ link / SKU": "ابحث في CJ، أو الصق رابط منتج CJ أو رمزه", "Search CJ": "ابحث في CJ", "Searching CJ…": "جارٍ البحث في CJ…", "Loading from CJ…": "جارٍ التحميل من CJ…", "CJ cost": "تكلفة CJ", "Choose": "اختر", "Nothing found.": "لا توجد نتائج.",
    'Dark mode': 'الوضع الليلي', 'Light mode': 'الوضع النهاري', 'Switch to dark mode': 'التبديل إلى الوضع الليلي', 'Switch to light mode': 'التبديل إلى الوضع النهاري',
    'Terms': 'الشروط', 'Seller Terms': 'شروط البائعين', 'Choose your own password': 'اختر كلمة مرور خاصة بك',
    'You signed in with a temporary password. Choose a new one (at least 10 characters) to open your shop.': 'دخلت بكلمة مرور مؤقتة. اختر كلمة مرور جديدة (10 أحرف على الأقل) لفتح متجرك.',
    'Temporary password': 'كلمة المرور المؤقتة', 'New password again': 'أعد كتابة كلمة المرور الجديدة', 'Save and continue': 'حفظ ومتابعة',
    'The two new passwords are not the same': 'كلمتا المرور الجديدتان غير متطابقتين', 'Please choose a new password first': 'اختر كلمة مرور جديدة أولاً',
    'The new password must be at least 10 characters': 'كلمة المرور الجديدة يجب أن تكون 10 أحرف على الأقل', 'Choose a password different from the temporary one': 'اختر كلمة مرور مختلفة عن المؤقتة',
    'Operated by KINAN COMMERCE LTD': 'يديره KINAN COMMERCE LTD', 'Official Kinan store': 'متجر Kinan الرسمي',
    "Kinan's official store. Thousands of products for your home, fashion, beauty, tech, kids and gifts — chosen and checked by our team, with tracked delivery across the UK and Europe, secure card payment and help from real people.": 'متجر Kinan الرسمي. آلاف المنتجات لمنزلك وأزيائك وجمالك وأجهزتك وأطفالك وهداياك — يختارها فريقنا ويراجعها، مع توصيل متتبَّع إلى المملكة المتحدة وأوروبا، ودفع آمن بالبطاقة، ومساعدة من أشخاص حقيقيين.',
    'Your shop is paused': 'متجرك متوقف مؤقتاً',
    'Kinan has switched your shop off for now: your products are hidden from buyers. Your orders and earnings are safe. Contact Kinan support to switch it back on.': 'أوقفت Kinan متجرك مؤقتاً: منتجاتك مخفية عن المشترين. طلباتك وأرباحك محفوظة. تواصل مع دعم Kinan لإعادة تشغيله.', 'Fill in the form from your ID': 'عبّئ النموذج من بطاقة هويتك',
    'Passport, national ID card, residence permit or driving licence — printed in Arabic or English. Handwritten documents are not accepted. Take a clear photo of the page with your photo (for an ID card, scan the back too). We fill in your name, date of birth, nationality and document details — check them before sending.': 'جواز سفر أو بطاقة هوية وطنية أو إقامة أو رخصة قيادة — مطبوعة بالعربية أو الإنجليزية. الوثائق المكتوبة بخط اليد غير مقبولة. صوّر بوضوح الصفحة التي فيها صورتك (وللبطاقة صوّر الخلف أيضاً). نعبّئ لك الاسم وتاريخ الميلاد والجنسية وبيانات الوثيقة — راجعها قبل الإرسال.',
    '📷 Scan my ID': '📷 امسح هويتي', 'Reading your document…': 'جارٍ قراءة الوثيقة…',
    'Details filled in from your document. Check them, then add your phone, address and shop.': 'تمت تعبئة بياناتك من الوثيقة. راجعها، ثم أضف هاتفك وعنوانك ومتجرك.',
    'Now scan the back of your card too (or add its photo below).': 'امسح الآن الوجه الخلفي للبطاقة أيضاً (أو أضف صورته بالأسفل).',
    'Document reading is not available right now — please fill in the form by hand': 'قراءة الوثائق غير متاحة الآن — عبّئ النموذج يدوياً من فضلك',
    'This does not look like an identity document — take a clear photo of your passport or ID card': 'لا تبدو هذه وثيقة هوية — صوّر جواز سفرك أو بطاقة هويتك بوضوح',
    'Handwritten documents are not accepted — use a printed passport or ID card': 'الوثائق المكتوبة بخط اليد غير مقبولة — استخدم جوازاً أو بطاقة هوية مطبوعة',
    'Use a document printed in Arabic or English': 'استخدم وثيقة مطبوعة بالعربية أو الإنجليزية',
    'We could not read this document — take a sharper photo without glare, or fill in the form by hand': 'لم نتمكن من قراءة الوثيقة — التقط صورة أوضح بدون لمعان، أو عبّئ النموذج يدوياً',
    'Add a photo of your identity document (JPG or PNG)': 'أضف صورة وثيقة هويتك (JPG أو PNG)',
    'Have a passport? Fill in the form from a photo': 'عندك جواز سفر؟ عبّئ النموذج من صورته',
    'Take a clear photo of the page with your photo, the two lines of letters at the bottom included. We fill in your name, date of birth, nationality and passport details — check them before sending.': 'صوّر صفحة الجواز التي فيها صورتك بوضوح، مع السطرين الحرفيين في أسفلها. نعبّئ لك الاسم وتاريخ الميلاد والجنسية وبيانات الجواز — راجعها قبل الإرسال.',
    '📷 Scan my passport': '📷 امسح جواز سفري', 'Reading your passport…': 'جارٍ قراءة الجواز…',
    'Details filled in from your passport. Check them, then add your phone, address and shop.': 'تمت تعبئة بياناتك من الجواز. راجعها، ثم أضف هاتفك وعنوانك ومتجرك.',
    'We filled in what we could read. Check every field carefully — some may be wrong or missing.': 'عبّأنا ما استطعنا قراءته. راجع كل حقل بدقة — قد يكون بعضها خاطئاً أو ناقصاً.',
    'Passport reading is not available right now — please fill in the form by hand': 'قراءة الجواز غير متاحة الآن — عبّئ النموذج يدوياً من فضلك',
    'We could not read the photo — please fill in the form by hand': 'لم نتمكن من قراءة الصورة — عبّئ النموذج يدوياً من فضلك',
    'This does not look like a passport photo page — take a clear photo of the page with your photo': 'لا تبدو هذه صفحة جواز السفر — صوّر بوضوح الصفحة التي فيها صورتك',
    'We could not read this passport — take a sharper photo without glare, or fill in the form by hand': 'لم نتمكن من قراءة الجواز — التقط صورة أوضح بدون لمعان، أو عبّئ النموذج يدوياً',
    'Too many tries today — please fill in the form by hand': 'محاولات كثيرة اليوم — عبّئ النموذج يدوياً من فضلك',
    'Add a photo of your passport (JPG or PNG)': 'أضف صورة جواز سفرك (JPG أو PNG)', 'Only the owner can do this for the Kinan store': 'هذا الإجراء لمالك متجر Kinan فقط', 'Privacy': 'الخصوصية', 'Legal': 'قانوني',
    'Something went wrong': 'حدث خطأ ما', 'Back to shop': 'العودة إلى المتجر', 'Back': 'رجوع', 'Try again': 'حاول مرة أخرى', 'Loading more products…': 'جارٍ تحميل منتجات أخرى…', 'Show more products': 'عرض منتجات أخرى', 'Couldn’t load this page': 'تعذّر تحميل هذه الصفحة',
    'Save': 'حفظ', 'Edit': 'تعديل', 'Remove': 'إزالة', 'Select all': 'تحديد الكل', 'Checkout is paused for a short while': 'الدفع متوقف مؤقتاً لفترة قصيرة', 'Your cart is saved. Please come back soon to complete your order.': 'سلتك محفوظة. عُد قريباً لإكمال طلبك.', 'Select': 'تحديد', 'product selected': 'منتج محدد', 'products selected': 'منتجات محددة', 'Cancel': 'إلغاء', 'Continue': 'متابعة', 'Open': 'فتح', 'Apply': 'تطبيق', 'Upload': 'رفع', 'Copy link': 'نسخ الرابط', 'Link copied': 'تم نسخ الرابط',
    'Status': 'الحالة', 'Date': 'التاريخ', 'Amount': 'المبلغ', 'Price': 'السعر', 'Prices': 'الأسعار', 'Stock': 'المخزون', 'Total': 'الإجمالي', 'Subtotal': 'المجموع الفرعي', 'Shipping': 'الشحن', 'Shipping:': 'الشحن:',
    'Name': 'الاسم', 'Email': 'البريد الإلكتروني', 'Password': 'كلمة المرور', 'Phone': 'الهاتف', 'Address': 'العنوان', 'City': 'المدينة', 'Country': 'الدولة', 'Postal code': 'الرمز البريدي',
    'Choose…': 'اختر…', 'Other': 'أخرى', 'All': 'الكل', 'Included': 'مشمول', 'Details': 'التفاصيل', 'Description': 'الوصف', 'Title': 'العنوان', 'Photos': 'الصور', 'Reason': 'السبب', 'Link': 'الرابط',
    'Sign in': 'تسجيل الدخول', 'Sign out': 'تسجيل الخروج', 'Signed out': 'تم تسجيل الخروج', 'Signed in': 'تم تسجيل الدخول', 'Create account': 'إنشاء حساب', 'Continue with Google': 'المتابعة باستخدام Google', 'Continue with Apple': 'المتابعة باستخدام Apple', 'Continue with WhatsApp': 'المتابعة باستخدام واتساب', 'Sign in with WhatsApp': 'الدخول عبر واتساب', 'With the country code. We send you a 6-digit code on WhatsApp.': 'مع رمز الدولة. نرسل لك رمزًا من 6 أرقام على واتساب.', 'Sign-in with WhatsApp is not set up yet': 'الدخول عبر واتساب غير مُعدّ بعد', 'Sign in with Apple is not set up yet': 'الدخول عبر Apple غير مُعدّ بعد', 'Sign in with Apple could not be verified': 'تعذر التحقق من الدخول عبر Apple. حاول مرة أخرى.', 'or with email': 'أو بالبريد الإلكتروني',
    'Shipment and customs': 'الشحنة والجمارك', 'Nothing to pay on delivery': 'لن تدفع شيئًا عند الاستلام', 'Import duty and taxes are in your total.': 'الجمارك والضريبة مشمولة في إجمالي طلبك.',
    'Import charges are covered for some items': 'رسوم الاستيراد مشمولة لبعض المنتجات', 'Customs may ask you to pay for the items marked below.': 'قد تطلب الجمارك منك الدفع عن المنتجات المعلّمة أدناه.', 'Import charges are not included': 'رسوم الاستيراد غير مشمولة',
    'Customs in your country may ask you to pay duty or tax on delivery.': 'قد تطلب الجمارك في بلدك رسومًا أو ضريبة عند الاستلام.', 'We can’t confirm the import charges': 'لا يمكننا تأكيد رسوم الاستيراد', 'This order has no full record of them. Ask us if customs contacts you.': 'لا يوجد سجل كامل لها في هذا الطلب. اسألنا إن تواصلت معك الجمارك.',
    'What you pay': 'ما ستدفعه', 'What you paid': 'ما دفعته', 'Products and delivery': 'المنتجات والتوصيل',
    'Import duty': 'الرسوم الجمركية', 'Customs handling fee': 'رسوم التخليص الجمركي', 'Worked out when you ordered. This is not a VAT invoice.': 'حُسبت عند إتمام الطلب. هذه ليست فاتورة ضريبية.',
    'Estimated for your country when you ordered. This is not a VAT invoice.': 'قيمة تقديرية لبلدك وقت الطلب. هذه ليست فاتورة ضريبية.', 'Import charges by item': 'رسوم الاستيراد لكل منتج', 'May be charged': 'قد تُطلب منك',
    'Not recorded': 'غير مسجّلة', 'Shipment details': 'بيانات الشحنة', 'Weight': 'الوزن',
    'Tracking number': 'رقم التتبع', 'Did someone ask you to pay?': 'طلب منك أحد رسومًا؟', 'Don’t pay yet. Write to us and we’ll check it for you.': 'لا تدفع الآن. راسلنا وسنتحقق لك.',
    'Write to Kinan support': 'راسل دعم Kinan',
    'Import charges are included for some items only.': 'رسوم الاستيراد مشمولة لبعض المنتجات فقط.', 'Customs may ask you to pay on delivery for:': 'قد تطلب الجمارك منك الدفع عند الاستلام عن:',
    'Kinan covers the import duty and taxes on this order.': 'تتحمل Kinan الجمارك والضريبة على هذا الطلب.',
    'Customs will ask you to pay on delivery': 'ستطلب الجمارك منك الدفع عند الاستلام',
    'Import duty and tax for the items marked below are paid by you.': 'الجمارك والضريبة على المنتجات المعلّمة أدناه تدفعها أنت.',
    'Kinan pays': 'Kinan تدفع',
    'You pay': 'تدفعها أنت',
    'Check that the tracking number is yours. If you are not sure, write to us before you pay.': 'تأكد أن رقم التتبع يخص طلبك. وإن لم تكن متأكدًا، فراسلنا قبل أن تدفع.',
    'Cheaper by': 'انخفض', 'since you saved it': 'منذ حفظته', 'Price dropped': 'انخفض سعرها', 'We email you when it is back': 'نراسلك عند توفّره', 'Remove from saved items': 'إزالة من المحفوظات',
    'Show password': 'إظهار كلمة المرور', 'Hide password': 'إخفاء كلمة المرور', 'Forgot your password?': 'نسيت كلمة المرور؟', 'Sign in to Kinan': 'تسجيل الدخول إلى Kinan', 'Create your Kinan account': 'أنشئ حسابك في Kinan', 'Welcome to Kinan': 'أهلاً بك في Kinan',
    "Continue with your Kinan account": "تابع بحسابك في Kinan", "Password of this account (asked once)": "كلمة مرور هذا الحساب (تُطلب مرة واحدة)", "By continuing you agree to the": "بالمتابعة فإنك توافق على", "Please read and accept the Seller Terms to open your shop": "اقرأ شروط البائعين ووافق عليها لفتح متجرك", "Enter the password of this account once to connect it": "أدخل كلمة مرور هذا الحساب مرة واحدة لربطه", "Sign in to this account with Google, Facebook or Apple": "سجّل الدخول إلى هذا الحساب عبر Google أو Facebook أو Apple", "Kinan ID and warehouses": "معرّف Kinan والمستودعات", "Kinan ID": "معرّف Kinan", "Your Kinan ID": "معرّفك في Kinan", "One ID for every Kinan app. Give it to support, and write it on your parcels.": "معرّف واحد لكل تطبيقات Kinan. أعطه للدعم، واكتبه على طرودك.", "Your welcome letter": "رسالة الترحيب", "Stamped PDF": "ملف PDF مختوم", "Your warehouse addresses": "عناوينك في المستودعات", "Write to support before you send your first parcel, so we can confirm the service and the fees.": "راسل الدعم قبل إرسال أول طرد لنؤكد لك الخدمة والرسوم.", "No warehouse is open for customer parcels yet. We will email you the addresses.": "لا يوجد مستودع مفتوح لطرود العملاء بعد. سنرسل لك العناوين بالبريد.", "Copy address": "انسخ العنوان", "Could not copy": "تعذّر النسخ", "Open shop": "افتح المتجر", "Copied": "تم النسخ", "Already shopping on Kinan? Use the same email or Gmail: one Kinan ID for both.": "تتسوّق على Kinan؟ استخدم البريد أو حساب Gmail نفسه: معرّف واحد للاثنين.",
    'I have read and accept the': 'قرأت ووافقت على', 'and the': 'و', ', and I confirm that I will only sell legal, safe and genuine products.': '، وأؤكد أنني لن أبيع إلا منتجات قانونية وآمنة وأصلية.',
    'At least 8 characters. By creating an account you agree to the': '8 أحرف على الأقل. بإنشاء الحساب فإنك توافق على', 'and': 'و',
    'Download Kinan Admin': 'تنزيل تطبيق إدارة Kinan', 'App installed': 'تم تثبيت التطبيق', 'Download Kinan Warehouse': 'تنزيل تطبيق مستودع Kinan', 'Open Kinan Warehouse': 'فتح تطبيق مستودع Kinan',
    'Install': 'تثبيت', 'Install app': 'تثبيت التطبيق', 'Add to Home Screen': 'إضافة إلى الشاشة الرئيسية', 'Add to Home screen': 'إضافة إلى الشاشة الرئيسية',
    // ---- shop: home & browse ----
    'Products from China’s biggest marketplace, shipped to your door.': 'منتجات من أكبر سوق في الصين، تصلك حتى باب بيتك.',
    'Shop many Kinan sellers in one cart. We buy every item from the supplier, check it at our warehouse in China, pack your order into one parcel and ship it with tracking.': 'تسوّق من عدة بائعين في Kinan بسلة واحدة. نشتري كل منتج من المورد، ونفحصه في مستودعنا في الصين، ونجمع طلبك في طرد واحد ونشحنه مع رقم تتبع.',
    'You order': 'أنت تطلب', 'We buy from the supplier': 'نشتري من المورد', 'Checked in our China warehouse': 'نفحصه في مستودعنا في الصين', 'Delivered to you': 'يصلك إلى بابك',
    // 3D home page preview (route-home3d.js)
    'All the shops in one cart': 'كل المتاجر في سلة واحدة', 'Order from different sellers and pay once. We bring your order together and you follow every step.': 'اطلب من بائعين مختلفين وادفع مرة واحدة. نجمع شحنتك وتتابع كل خطوة.', 'See the shipping cost before you pay': 'اعرف تكلفة الشحن قبل الدفع', 'Products marked DDP include duties and taxes, with nothing to pay on delivery.': 'المنتجات التي تحمل شارة DDP تشمل الضرائب والجمارك، ولا رسوم عند التسليم.', 'One cart for many shops': 'سلة واحدة لعدة متاجر', 'Pay once, and we bring your parcels together.': 'ادفع مرة واحدة، ونحن نجمع شحنتك لك.', 'Follow every step': 'تابع كل خطوة', 'From payment to your door, in four clear stages.': 'من الدفع حتى باب منزلك، في أربع مراحل واضحة.', 'Shop and follow your orders from your phone.': 'تسوّق وتابع طلباتك من هاتفك.', 'Send a parcel with Kinan Ship': 'أرسل طردًا مع Kinan Ship', 'Sell on Kinan': 'بِع على Kinan', 'Download the app': 'تنزيل التطبيق',
    'Shops': 'المتاجر', 'See all': 'عرض الكل', 'All products': 'كل المنتجات', 'Products': 'المنتجات', 'Can’t find it? Request an item': 'لم تجد ما تريد؟ اطلب منتجاً',
    'Newest': 'الأحدث', 'Price: low to high': 'السعر: من الأقل للأعلى', 'Price: high to low': 'السعر: من الأعلى للأقل', 'Sort': 'الترتيب', 'Min $': 'أدنى $', 'Max $': 'أعلى $', 'Min €': 'أدنى €', 'Max €': 'أعلى €', 'Min £': 'أدنى £', 'Max £': 'أعلى £', 'Minimum price': 'أدنى سعر', 'Maximum price': 'أعلى سعر',
    'No products match': 'لا توجد منتجات مطابقة', 'Try a different word or price range — or ask us to find it for you.': 'جرّب كلمة أو نطاق سعر مختلف، أو اطلب منا أن نجده لك.',
    'New products are on the way': 'منتجات جديدة في الطريق', 'Sellers are adding their first items. Check back soon.': 'البائعون يضيفون منتجاتهم الأولى. عُد قريباً.', 'Request an item': 'اطلب منتجاً',
    'Independent Kinan sellers. Mix products from any of them in one cart.': 'بائعون مستقلون على Kinan. اجمع منتجات من أيٍّ منهم في سلة واحدة.', 'No shops yet': 'لا توجد متاجر بعد', 'Sellers are setting up. Check back soon.': 'البائعون يجهّزون متاجرهم. عُد قريباً.',
    'Return policy': 'سياسة الإرجاع', 'Returns': 'الإرجاع', 'This shop has no products right now': 'لا توجد منتجات في هذا المتجر حالياً',
    // categories
    'Women’s fashion': 'أزياء نسائية', 'Men’s fashion': 'أزياء رجالية', 'Kids & baby': 'أطفال ورضّع', 'Shoes & bags': 'أحذية وحقائب', 'Beauty & care': 'جمال وعناية', 'Home & kitchen': 'المنزل والمطبخ',
    'Electronics': 'إلكترونيات', 'Phone accessories': 'إكسسوارات الهاتف', 'Sports & outdoors': 'رياضة وخارج المنزل', 'Toys & games': 'ألعاب', 'Car accessories': 'إكسسوارات السيارات', 'Category': 'القسم',
    // ---- product ----
    'Sold by': 'يبيعه', 'Option': 'الخيار', 'Quantity': 'الكمية', 'Less': 'أقل', 'More': 'أكثر', 'In stock': 'متوفر', 'Out of stock': 'غير متوفر', 'Add to cart': 'أضف إلى السلة', 'Buy now': 'اشترِ الآن', 'Added to cart': 'أُضيف إلى السلة',
    'Buying & checking in China': 'الشراء والفحص في الصين', 'International shipping': 'الشحن الدولي', '3–7 days': '3–7 أيام', '7–15 days': '7–15 يوماً',
    'Every item is inspected at our China warehouse before it ships to you. You get a tracking number as soon as your parcel leaves.': 'نفحص كل منتج في مستودعنا في الصين قبل شحنه إليك، وتحصل على رقم تتبع فور خروج الطرد.',
    'Ships directly from the supplier': 'يُشحن مباشرة من المورّد', 'Tracking': 'التتبع',
    'This item is sent straight from the supplier to your address in its own parcel, so it arrives separately from items checked at our warehouse.': 'يُرسل هذا المنتج مباشرة من المورّد إلى عنوانك في طرد مستقل، لذا يصل منفصلاً عن المنتجات التي نفحصها في مستودعنا.',
    'Priced by weight and country at checkout — items from several shops ship together': 'يُحسب حسب الوزن والدولة عند الدفع — منتجات المتاجر المختلفة تُشحن معاً',
    'About this product': 'عن هذا المنتج', 'All products ': 'كل المنتجات',
    // ---- cart & checkout ----
    'We could not check the delivery price. Please try again.': 'تعذّر التحقق من سعر التوصيل. حاول مرة أخرى.',
    'Thank you. Our team is checking your order and will message you.': 'شكراً لك. فريقنا يراجع طلبك وسيراسلك.',
    'Your address is only used to deliver your order. By placing your order you agree to the': 'نستخدم عنوانك لتوصيل طلبك فقط. بإتمام الطلب أنت توافق على',
    'Albania': 'ألبانيا', 'Andorra': 'أندورا', 'Bosnia and Herzegovina': 'البوسنة والهرسك', 'Bulgaria': 'بلغاريا', 'Croatia': 'كرواتيا', 'Czechia': 'التشيك', 'Estonia': 'إستونيا', 'Finland': 'فنلندا', 'Hungary': 'المجر', 'Iceland': 'آيسلندا', 'Latvia': 'لاتفيا', 'Liechtenstein': 'ليختنشتاين', 'Lithuania': 'ليتوانيا', 'Luxembourg': 'لوكسمبورغ', 'Moldova': 'مولدوفا', 'Monaco': 'موناكو', 'Montenegro': 'الجبل الأسود', 'New Zealand': 'نيوزيلندا', 'North Macedonia': 'مقدونيا الشمالية', 'Portugal': 'البرتغال', 'Romania': 'رومانيا', 'San Marino': 'سان مارينو', 'Serbia': 'صربيا', 'Slovakia': 'سلوفاكيا', 'Slovenia': 'سلوفينيا', 'Ukraine': 'أوكرانيا', 'Vatican City': 'الفاتيكان',
    'Shortcuts': 'اختصارات',
    'Who receives it': 'من يستلم الطلب',
    'Where to deliver': 'مكان التوصيل',
    'Amount to pay': 'المبلغ المطلوب',
    'Follow your order': 'تابع طلبك',
    'Order details': 'تفاصيل الطلب',
    '+ shipping': '+ الشحن',
    'Your card number goes straight to Stripe. Kinan never sees it.': 'رقم بطاقتك يذهب مباشرة إلى Stripe، ولا يراه Kinan أبداً.',
    'Nothing is bought until the payment goes through.': 'لا نشتري أي منتج قبل نجاح الدفع.',
    'You can follow every step from your order page.': 'يمكنك متابعة كل خطوة من صفحة الطلب.',
    'The payment did not go through': 'لم تتم عملية الدفع',
    'Your order is saved. You can try again or use another card.': 'طلبك محفوظ. يمكنك المحاولة مجدداً أو استخدام بطاقة أخرى.',
    'Waiting for the payment confirmation': 'بانتظار تأكيد الدفع',
    'This can take a minute. Do not pay again. The order page shows the result.': 'قد يستغرق ذلك دقيقة. لا تدفع مرة أخرى، وستظهر النتيجة في صفحة الطلب.',
    'Thank you. We’re preparing your order now.': 'شكراً لك. نجهّز طلبك الآن.',
    'Your cart is empty': 'السلة فارغة', 'Browse products now': 'تصفّح المنتجات الآن', 'DDP · Duties included': 'DDP · شاملة الجمارك', 'Find something you like and add it here.': 'اعثر على شيء يعجبك وأضفه هنا.', 'Browse products': 'تصفّح المنتجات', 'Nothing left in your cart': 'لم يبقَ شيء في سلتك',
    'Check out': 'إتمام الشراء', 'Keep shopping': 'متابعة التسوق', 'At checkout': 'عند الدفع', 'Ships direct': 'شحن مباشر',
    'Items from different shops are packed together and arrive in one parcel.': 'منتجات المتاجر المختلفة تُجمع وتصلك في طرد واحد.',
    'Items marked “Ships direct” come straight from the supplier in a separate parcel. Everything else is packed together at our warehouse.': 'المنتجات المعلّمة بـ "شحن مباشر" تصل من المورّد في طرد مستقل، وباقي المنتجات تُجمع معاً في مستودعنا.',
    'Short address (Saudi Arabia)': 'العنوان الوطني المختصر (السعودية)', 'Check the short address: 4 letters and 4 digits, for example RRRD2929': 'تحقق من العنوان الوطني المختصر: 4 أحرف و4 أرقام، مثل RRRD2929',
    'Delivery address': 'عنوان التوصيل', 'Full name': 'الاسم الكامل', 'Street and number': 'الشارع والرقم', 'Apartment, building (optional)': 'الشقة أو المبنى (اختياري)', 'State / province (optional)': 'المنطقة / المحافظة (اختياري)',
    'Continue to payment': 'المتابعة إلى الدفع', 'Placing order…': 'جارٍ إنشاء الطلب…', 'Choose a country': 'اختر الدولة',
    'Your address is only shared with Kinan’s shipping team. Sellers and suppliers never see it. By placing your order you agree to the': 'لا يُشارك عنوانك إلا مع فريق الشحن في Kinan، ولا يراه البائعون أو الموردون أبداً. بإتمام الطلب فإنك توافق على',
    '; import taxes may apply in your country.': '؛ وقد تُطبَّق ضرائب استيراد في بلدك.',
    // ---- payment ----
    'Payment': 'الدفع', 'Test mode': 'وضع التجربة', 'Card payments are not switched on yet. Use the test payment to try the full order flow — no money is charged.': 'الدفع بالبطاقة غير مفعّل بعد. استخدم الدفع التجريبي لتجربة الطلب كاملاً — دون خصم أي مبلغ.',
    'Pay later — the order stays in your orders': 'ادفع لاحقاً — يبقى الطلب في طلباتك', 'Payment received': 'تم استلام الدفعة', 'Pay with wallet': 'ادفع من المحفظة', 'Paid from your wallet': 'تم الدفع من محفظتك',
    'Wallet balance:': 'رصيد المحفظة:', 'Not enough for this order': 'الرصيد لا يكفي لهذا الطلب', 'Card payments are not configured yet. Please try again later.': 'الدفع بالبطاقة غير مُعدّ بعد. حاول لاحقاً.',
    'Could not load the payment form. Check your connection.': 'تعذّر تحميل نموذج الدفع. تحقق من اتصالك.',
    // ---- orders ----
    'Services': 'الخدمات', 'Payments and rewards': 'المدفوعات والمكافآت', 'Saved items and shops': 'المحفوظات والمتاجر', 'Preferences': 'التفضيلات', 'Invite friends': 'دعوة الأصدقاء',
    'Your orders': 'طلباتك', 'Delete': 'حذف', 'Select order': 'تحديد الطلب', 'Only delivered or cancelled orders can be deleted': 'يمكن حذف الطلبات المُسلَّمة أو الملغاة فقط', 'Delete the selected orders from your list? Your receipts and records are kept.': 'حذف الطلبات المحددة من قائمتك؟ تبقى إيصالاتك وسجلاتك محفوظة.', 'Deleted from your list': 'تم الحذف من قائمتك', 'Only cancelled orders can be removed from your list': 'يمكن إزالة الطلبات الملغاة فقط من قائمتك', 'removed from your list': 'أُزيلت من قائمتك', 'Remove the selected orders from your list? Kinan keeps its records; they just stop showing here.': 'إزالة الطلبات المحددة من قائمتك؟ تحتفظ Kinan بسجلاتها، لكنها لن تظهر هنا بعد الآن.', 'Only delivered or cancelled orders can be deleted from your list': 'يمكن حذف الطلبات المُسلَّمة أو الملغاة فقط من قائمتك', 'This order has an open return — it stays in your list until the return is finished': 'لهذا الطلب طلب إرجاع مفتوح — يبقى في قائمتك حتى ينتهي الإرجاع', 'No orders yet': 'لا توجد طلبات بعد', 'Cancelled orders': 'الطلبات الملغاة', "Profile and security": "الملف الشخصي والأمان", "E-mail": "البريد الإلكتروني", "Save name": "حفظ الاسم", "Change password": "تغيير كلمة المرور", "Current password": "كلمة المرور الحالية", "At least 8 characters. You stay signed in here; other devices are signed out.": "8 أحرف على الأقل. تبقى مسجلاً هنا، ويُسجَّل خروجك من الأجهزة الأخرى.", "Delete my account": "حذف حسابي", "Password changed": "تم تغيير كلمة المرور", "You can delete your account once your open orders and returns are finished.": "يمكنك حذف حسابك بعد انتهاء طلباتك ومرتجعاتك المفتوحة.", "open orders": "طلبات مفتوحة", "This deletes your account and personal details. Order records we must keep by law are kept without your details. This cannot be undone.": "سيُحذف حسابك وبياناتك الشخصية. سجلات الطلبات التي يلزمنا القانون بحفظها تبقى دون بياناتك. لا يمكن التراجع عن هذا.", "Your wallet balance will be lost": "سيضيع رصيد محفظتك", "Type DELETE to confirm": "اكتب DELETE للتأكيد", "Your account was deleted": "تم حذف حسابك", "Browse history": "سجل التصفح", "Products you open appear here. Only this device keeps this list.": "المنتجات التي تفتحها تظهر هنا. هذه القائمة محفوظة على هذا الجهاز فقط.", "Only this device keeps this list.": "هذه القائمة محفوظة على هذا الجهاز فقط.", "Clear history": "مسح السجل", "History cleared": "تم مسح السجل", "Help and support": "المساعدة والدعم", "Questions about products, orders and delivery": "أسئلة عن المنتجات والطلبات والتوصيل", "Track an order or ask for a return": "تتبع طلب أو اطلب إرجاعاً", "Open the order, then Track parcel or Return": "افتح الطلب ثم اختر تتبع الطرد أو الإرجاع", "E-mail support": "راسل الدعم", "Terms and privacy": "الشروط والخصوصية", "Terms of Service": "شروط الخدمة", "Orders, delivery, returns and refunds": "الطلبات والتوصيل والإرجاع والاسترداد", "Privacy Policy": "سياسة الخصوصية", "What we keep about you and why": "ما نحفظه عنك ولماذا", "Legal notice": "البيانات القانونية", "Who runs Kinan": "من يدير Kinan", 'No open orders': 'لا توجد طلبات مفتوحة', 'Remove from my list': 'إزالة من قائمتي', 'Remove all cancelled from my list': 'إزالة كل الملغاة من قائمتي', 'Removed from your list': 'أُزيل من قائمتك', 'When you place an order, you can follow it here.': 'عندما تطلب، يمكنك متابعة طلبك من هنا.', 'Start shopping': 'ابدأ التسوق',
    'Account deletion is permanent. Some order or payment records may be kept when required.': 'حذف الحساب نهائي. قد نحتفظ ببعض سجلات الطلبات أو المدفوعات عند الحاجة.',
    'Open the account deletion page': 'افتح صفحة حذف الحساب',
    'Awaiting payment': 'بانتظار الدفع', 'Order progress': 'مراحل الطلب', 'Waiting for your payment': 'بانتظار الدفع منك', 'Pay to confirm this order. Nothing is bought until the payment goes through.': 'ادفع لتأكيد هذا الطلب. لا نشتري شيئاً قبل إتمام الدفع.', 'We’re buying your items': 'نشتري منتجاتك الآن', 'Kinan is ordering your items from the shop. Next, they travel to our warehouse.': 'يطلب Kinan منتجاتك من المتجر، ثم تُرسل إلى مستودعنا.', 'On the way to our warehouse': 'في الطريق إلى مستودعنا', 'Your items are travelling to our warehouse, where we check and pack them for you.': 'منتجاتك في طريقها إلى مستودعنا، حيث نفحصها ونغلّفها لك.', 'Packed and ready to ship': 'مغلّف وجاهز للشحن', 'Your order is packed. It leaves our warehouse soon and you’ll get a tracking number.': 'طلبك مغلّف، وسيغادر مستودعنا قريباً وستحصل على رقم تتبع.', 'Your parcel has left our warehouse. Follow it below.': 'غادرت شحنتك مستودعنا. تابعها في الأسفل.', 'Enjoy your order. You can rate your items below.': 'استمتع بطلبك. يمكنك تقييم منتجاتك في الأسفل.', 'If you paid, the money goes back to your payment method.': 'إذا كنت قد دفعت، يعود المبلغ إلى وسيلة الدفع نفسها.', 'Your money went back to your payment method.': 'أُعيد المبلغ إلى وسيلة الدفع.', 'We’re checking your order': 'نراجع طلبك', 'Kinan support is looking into it and will message you here.': 'يتابع دعم Kinan الأمر وسيراسلك هنا.', 'Expected delivery': 'التوصيل المتوقع', 'Delivery time after shipping': 'مدة التوصيل بعد الشحن', 'Need help?': 'تحتاج مساعدة؟', 'Items': 'المنتجات', 'Qty': 'الكمية', 'Invoice (PDF)': 'الفاتورة (PDF)', 'Paid': 'مدفوع', 'Buying from supplier': 'جارٍ الشراء من المورّد', 'At our China warehouse soon': 'في الطريق إلى مستودعنا في الصين', 'Packed, ready to ship': 'مُغلّف وجاهز للشحن',
    'Shipped': 'تم الشحن', 'Delivered': 'تم التوصيل', 'Cancelled': 'ملغى', 'Refunded': 'تم الاسترداد', 'Being reviewed': 'قيد المراجعة',
    'This order is waiting for payment.': 'هذا الطلب بانتظار الدفع.', 'Pay now': 'ادفع الآن', 'Progress': 'مراحل الطلب', 'Cancel order': 'إلغاء الطلب', 'Order cancelled': 'تم إلغاء الطلب',
    'Order confirmed': 'تم تأكيد الطلب', 'Purchased from the supplier': 'تم الشراء من المورد', 'On its way to our China warehouse': 'في الطريق إلى مستودعنا في الصين', 'Arrived, checked and consolidated': 'وصل وتم فحصه وتجميعه',
    'Dispatched — in transit to you': 'تم الإرسال — في الطريق إليك', 'Ordered from the supplier': 'تم الطلب من المورّد', 'On its way to you': 'في الطريق إليك', 'Delivery': 'التوصيل',
    'Shipped directly from the supplier': 'يُشحن مباشرة من المورّد', 'Being ordered': 'جارٍ الطلب', 'Ordered — preparing': 'تم الطلب — قيد التجهيز', 'You’ll get a tracking number as soon as it ships.': 'ستحصل على رقم تتبع فور شحنه.',
    'Paid from your Kinan wallet': 'دُفع من محفظتك في Kinan', 'Pay from wallet': 'ادفع من المحفظة',
    // returns
    'Request a return': 'طلب إرجاع', 'Arrived damaged': 'وصل تالفاً', 'Wrong item': 'منتج خاطئ', 'Not as described': 'لا يطابق الوصف', 'Missing parts': 'أجزاء ناقصة', 'Changed my mind': 'غيّرت رأيي',
    'Tell us what happened': 'أخبرنا بما حدث', 'Photos (optional, up to 3)': 'صور (اختياري، حتى 3)', 'Add photos': 'إضافة صور', 'Send request': 'إرسال الطلب', 'Return request sent': 'تم إرسال طلب الإرجاع',
    'Return requested': 'طُلب الإرجاع', 'Return approved': 'تمت الموافقة على الإرجاع', 'Return declined': 'رُفض الإرجاع', 'Kinan:': 'Kinan:',
    // ---- account, wallet, requests ----
    'Kinan customer': 'عميل Kinan', 'Wallet': 'المحفظة', 'Refunds and shipping differences': 'المبالغ المستردة وفروقات الشحن', 'Ask us for a supplier product that isn’t in the shop': 'اطلب منا منتجاً من المورد غير موجود في المتجر',
    'Get the Kinan Shop app': 'حمّل تطبيق Kinan Shop', 'Install Kinan Shop': 'ثبّت Kinan Shop', 'Step-by-step guide for Android and iPhone': 'شرح خطوة بخطوة لأندرويد وآيفون',
    'Install Kinan Shop on your phone’s home screen. On iPhone: tap Share, then “Add to Home Screen”. On Android: tap the menu, then “Install app”.': 'ثبّت Kinan Shop على الشاشة الرئيسية لهاتفك. في آيفون: اضغط مشاركة ثم "إضافة إلى الشاشة الرئيسية". في أندرويد: اضغط القائمة ثم "تثبيت التطبيق".',
    'Want to sell on Kinan?': 'تريد البيع على Kinan؟', 'Open the Seller Center': 'افتح مركز البائعين', 'Available balance': 'الرصيد المتاح', 'History': 'السجل', 'No transactions yet.': 'لا توجد معاملات بعد.',
    'Refunds from cancelled orders and shipping differences after your parcel is weighed are added here. You can use the balance to pay for your next order.': 'تُضاف هنا المبالغ المستردة من الطلبات الملغاة وفروقات الشحن بعد وزن طردك. يمكنك استخدام الرصيد لدفع طلبك القادم.',
    'Found something from the supplier or Tmall that isn’t in Kinan Shop? Send us the link and we’ll get back to you with a price.': 'وجدت شيئاً لدى المورد أو تيمول غير موجود في Kinan Shop؟ أرسل لنا الرابط وسنرد عليك بالسعر.',
    'Taobao or Tmall link': 'رابط تاوباو أو تيمول', 'Details (size, colour, anything we should know)': 'التفاصيل (المقاس، اللون، أي شيء يهمنا معرفته)', 'Your requests': 'طلباتك', 'No requests yet.': 'لا توجد طلبات بعد.', 'Request sent': 'تم إرسال الطلب',
    'Waiting for reply': 'بانتظار الرد', 'Price offered': 'تم تقديم سعر', 'Now in the shop': 'متوفر الآن في المتجر', 'Not available': 'غير متوفر', 'View product': 'عرض المنتج',
    // ---- reset page ----
    'Forgot your password? ': 'نسيت كلمة المرور؟', 'Enter the email of your Kinan account and we’ll send you a link to choose a new password.': 'أدخل بريد حسابك في Kinan وسنرسل لك رابطاً لاختيار كلمة مرور جديدة.',
    'Send reset link': 'إرسال رابط إعادة التعيين', 'Back to sign in': 'العودة لتسجيل الدخول', 'Check your email': 'تحقق من بريدك', 'Choose a new password': 'اختر كلمة مرور جديدة', 'New password': 'كلمة المرور الجديدة', 'Repeat it': 'أعد كتابتها',
    'At least 8 characters. You’ll be signed out on other devices.': '8 أحرف على الأقل. سيتم تسجيل خروجك من الأجهزة الأخرى.', 'Save password': 'حفظ كلمة المرور', 'Password saved': 'تم حفظ كلمة المرور', 'You’re signed in.': 'تم تسجيل دخولك.',
    'Email isn’t switched on for Kinan yet — ask Kinan support for a reset link.': 'البريد غير مفعّل في Kinan بعد — اطلب رابط إعادة التعيين من دعم Kinan.', 'The two passwords don’t match': 'كلمتا المرور غير متطابقتين',
    // ---- download page ----
    'Import products': 'استورد المنتجات', 'at the top right of Chrome.': 'في أعلى Chrome.', 'or': 'أو', ', then': '، ثم', '(or': '(أو',
    'Download': 'تنزيل', 'vs the previous 30 days': 'مقارنة بالـ 30 يوماً السابقة', 'Download Kinan Shop': 'تنزيل Kinan Shop', 'Download Kinan Seller': 'تنزيل Kinan للبائعين', 'Download Kinan Ship': 'تنزيل Kinan Ship', 'Download KINAN Reels': 'تنزيل KINAN Reels', 'For shopping in short reels': 'للتسوّق بالمقاطع القصيرة', 'Watch real products in stock': 'شاهد منتجات حقيقية متوفرة الآن', 'Buy in one tap': 'اشترِ بلمسة واحدة', 'Same account and cart as Kinan Shop': 'نفس حسابك وسلتك في Kinan Shop', 'Open KINAN Reels in the browser': 'افتح KINAN Reels في المتصفح', 'KINAN Reels installed': 'تم تثبيت KINAN Reels',
    'For sending parcels': 'لإرسال الطرود', 'Enter a shipment once': 'أدخل بيانات الشحنة مرة واحدة', 'Compare carriers by price': 'قارن شركات الشحن حسب السعر', 'Compare delivery times': 'قارن مدة التوصيل', 'Open Kinan Ship in the browser': 'افتح Kinan Ship في المتصفح',
    'For the Kinan team': 'لفريق Kinan', 'Sign in with the account the owner gave you': 'سجّل الدخول بالحساب الذي أعطاك إياه المالك', 'See only the sections you were given': 'ترى فقط الأقسام الممنوحة لك', 'Orders, tasks and approvals on your phone': 'الطلبات والمهام والموافقات على هاتفك', 'Open Kinan Admin': 'افتح إدارة Kinan', 'For the Kinan team. Open it, sign in, then add it to your home screen.': 'لفريق Kinan. افتحه وسجّل الدخول، ثم أضفه إلى الشاشة الرئيسية.',
    'Get the Kinan apps': 'حمّل تطبيقات Kinan', 'Free for Android and iPhone. No app store needed — install straight from your browser in a few seconds. Apps update themselves automatically.': 'مجانية لأندرويد وآيفون. لا حاجة لمتجر تطبيقات — ثبّتها من متصفحك في ثوانٍ، وتتحدث تلقائياً.',
    'Kinan Shop': 'Kinan Shop', 'Kinan Seller': 'Kinan للبائعين', 'For customers': 'للعملاء', 'For sellers': 'للبائعين', 'Shop many sellers in one cart': 'تسوّق من عدة بائعين بسلة واحدة', 'Pay by card or wallet': 'ادفع بالبطاقة أو المحفظة',
    'Track every step to your door': 'تابع كل خطوة حتى بابك', 'Import products from the supplier': 'استورد المنتجات من المورد', 'Track orders and earnings': 'تابع الطلبات والأرباح', 'Manage your shop from your phone': 'أدِر متجرك من هاتفك',
    'Open Kinan Shop': 'افتح Kinan Shop', 'Open Kinan Seller': 'افتح Kinan للبائعين', 'How to install': 'طريقة التثبيت', 'Full screen': 'ملء الشاشة', 'Opens like a normal app, without the browser bar.': 'يفتح كتطبيق عادي، بدون شريط المتصفح.',
    'Always up to date': 'محدّث دائماً', 'New features arrive by themselves.': 'الميزات الجديدة تصلك تلقائياً.', 'Light on storage': 'خفيف على الذاكرة', 'Takes almost no space on your phone.': 'لا يكاد يشغل مساحة على هاتفك.',
    'Chrome may also show an “Install” banner at the bottom — tapping it does the same.': 'قد يُظهر Chrome أيضاً شريط "تثبيت" في الأسفل — الضغط عليه يؤدي نفس الغرض.',
    // ---- seller center ----
    'Partner API (B2B)': 'واجهة الشركاء (B2B)',
    'Import KINAN products into your own online store or app.': 'استورد منتجات KINAN إلى متجرك الإلكتروني أو تطبيقك.',
    'Open partner portal and guide': 'افتح بوابة الشركاء والدليل',
    'Dashboard': 'الرئيسية', 'Add': 'إضافة', 'Add product': 'إضافة منتج', 'Earnings': 'الأرباح', 'Settings': 'الإعدادات', 'Kinan Seller Center': 'مركز بائعي Kinan',
    'Here’s what needs your attention today.': 'إليك ما يحتاج انتباهك اليوم.', 'Recent orders': 'أحدث الطلبات', 'Live products': 'المنتجات المعروضة', 'Live': 'معروض', 'In review': 'قيد المراجعة', 'Needs changes': 'يحتاج تعديلات', 'Paused': 'متوقف',
    'Unavailable from supplier': 'غير متوفر لدى المورد', 'Pause': 'إيقاف مؤقت', 'Go live': 'اعرضه الآن', 'Refresh': 'تحديث', 'Refreshing…': 'جارٍ التحديث…', 'Cost and stock updated': 'تم تحديث التكلفة والمخزون', 'Added manually': 'أُضيف يدوياً',
    'AliExpress · ships direct': 'علي إكسبرس · شحن مباشر', 'No products yet': 'لا توجد منتجات بعد', 'Nothing in this list': 'لا شيء في هذه القائمة', 'Paste a supplier link to import your first product.': 'الصق رابط المورد لاستيراد أول منتج.',
    'New products and changes to titles, descriptions or photos are reviewed by Kinan before buyers see them. Price changes go live right away.': 'تراجع Kinan المنتجات الجديدة وأي تغيير في العناوين أو الأوصاف أو الصور قبل أن يراها المشترون. تغييرات الأسعار تظهر فوراً.',
    'Get product details': 'جلب بيانات المنتج',
    'Getting product details…': 'جارٍ جلب بيانات المنتج…',
    'Currently unavailable': 'غير متاح حاليًا',
    'Taobao / Tmall': 'تاوباو / تيمول',
    'Other ways to add products': 'طرق أخرى لإضافة المنتجات',
    'Or search for products to add': 'أو ابحث عن منتجات لإضافتها',
    'Keywords, e.g. desk lamp': 'كلمات البحث، مثال: مصباح مكتب',
    'Search by photo': 'ابحث بالصورة',
    'No product recognised in this photo. Try another photo or search by keywords.': 'لم نتعرّف على منتج في هذه الصورة. جرّب صورة أخرى أو ابحث بالكلمات.',
    'Choose a JPEG, PNG or WebP photo.': 'اختر صورة بصيغة JPEG أو PNG أو WebP.',
    'Paste a valid product link.': 'الصق رابط منتج صالحًا.',
    'Paste the link of a product page on kinan.shop': 'الصق رابط صفحة منتج من kinan.shop.',
    'Checking product…': 'جارٍ التحقق من المنتج…',
    'Other stores selling this product': 'متاجر أخرى تعرض هذا المنتج',
    'You can still add it and set your own price.': 'يمكنك إضافة المنتج وتحديد سعر البيع الخاص بك.',
    'This Kinan product is not available for resale.': 'هذا المنتج من Kinan غير متاح لإعادة البيع.',
    'Store price': 'سعر المتجر',
    'Set selling price': 'حدد سعر البيع',
    'Source price': 'السعر في الموقع الأصلي',
    'Continue to manual review': 'متابعة المراجعة اليدوية',
    'Enter a public HTTPS product link.': 'أدخل رابط منتج عامًا يبدأ بـ HTTPS.',
    'Product previews are busy. Try again shortly.': 'جلب بيانات المنتجات مشغول الآن. حاول مجددًا بعد قليل.',
    'This site did not provide readable product data. You can enter the details manually.': 'لم يوفّر الموقع بيانات منتج قابلة للقراءة. يمكنك إدخال التفاصيل يدويًا.',
    'Supplier connection is unavailable.': 'اتصال المورد غير متاح.',
    'Supplier import is disabled for this account.': 'الاستيراد من الموردين غير مفعّل لهذا الحساب.',
    'Share link from the app, or …/item/1005….html': 'رابط المشاركة من التطبيق، أو ‎…/item/1005….html',
    'e.g. desk lamp — or https://cjdropshipping.com/product/…-p-….html': 'مثال: مصباح مكتب، أو رابط المنتج من CJ',
    'Choose where your product comes from.': 'اختر مصدر منتجك.', 'From Taobao': 'من تاوباو', 'From AliExpress': 'من علي إكسبرس', 'Add manually': 'إضافة يدوية', 'Import product': 'استيراد المنتج', 'Import from AliExpress': 'استيراد من علي إكسبرس',
    'Ships to Kinan’s China warehouse, is checked, then sent with the customer’s other items.': 'يُشحن إلى مستودع Kinan في الصين، ويُفحص، ثم يُرسل مع باقي منتجات العميل.',
    'Import by link needs a Taobao Distribution account. No account?': 'الاستيراد بالرابط يحتاج حساب توزيع في تاوباو. ليس لديك حساب؟', 'Add it manually': 'أضفه يدوياً', 'instead.': 'بدلاً من ذلك.', 'Connect supplier': 'اربط المورد',
    'Add AliExpress product': 'إضافة منتج من علي إكسبرس', 'Any Taobao item — type it in yourself. Kinan buys it when it sells.': 'أي منتج من تاوباو — أدخله بنفسك، وتشتريه Kinan عند بيعه.', 'No supplier account needed.': 'لا يلزم حساب المورد.',
    'You can also paste just the product ID.': 'يمكنك أيضاً لصق رقم المنتج فقط.', 'Fetching from Taobao…': 'جارٍ الجلب من تاوباو…', 'Fetching from AliExpress…': 'جارٍ الجلب من علي إكسبرس…',
    'Add a product manually': 'إضافة منتج يدوياً', 'Edit product': 'تعديل المنتج', 'Where does it come from?': 'من أين يأتي المنتج؟', 'Taobao': 'تاوباو', 'AliExpress': 'علي إكسبرس', 'AliExpress link': 'رابط علي إكسبرس', 'Taobao / Tmall link': 'رابط تاوباو / تيمول',
    'Paste the product link or share text': 'الصق رابط المنتج أو نص المشاركة', 'Only Kinan sees this — we use it to buy the item when it sells.': 'لا يرى هذا إلا Kinan — نستخدمه لشراء المنتج عند بيعه.', 'Title (shown to customers)': 'العنوان (يظهر للعملاء)',
    'Up to 6. Use your own photos or ones you have the right to use.': 'حتى 6 صور. استخدم صورك أو صوراً يحق لك استخدامها.', 'No photos yet': 'لا توجد صور بعد', 'Remove photo': 'حذف الصورة', 'Options and prices': 'الخيارات والأسعار',
    'One row per size or colour. Your cost is optional and private — it helps Kinan check your margin.': 'سطر لكل مقاس أو لون. التكلفة اختيارية وخاصة — تساعد Kinan على مراجعة هامش ربحك.', 'Option (optional)': 'الخيار (اختياري)', '+ Add option': '+ إضافة خيار', 'Remove option': 'حذف الخيار',
    'Length (cm)': 'الطول (سم)', 'Width (cm)': 'العرض (سم)', 'Height (cm)': 'الارتفاع (سم)',
    'Invalid parcel dimensions': 'أبعاد الطرد غير صالحة', 'Enter all three parcel dimensions': 'أدخل أبعاد الطرد الثلاثة',
    'Weight per item (kg)': 'وزن القطعة (كغ)', 'Used to price shipping. Leave empty to use 0.5 kg.': 'يُستخدم لحساب الشحن. اتركه فارغاً ليُحسب 0.5 كغ.', 'Submit for review': 'إرسال للمراجعة', 'Save changes': 'حفظ التغييرات', 'Saving…': 'جارٍ الحفظ…',
    'Kinan reviews new products before customers see them.': 'تراجع Kinan المنتجات الجديدة قبل أن يراها العملاء.', 'Sent to Kinan for review': 'أُرسل إلى Kinan للمراجعة', 'Saved': 'تم الحفظ', 'Choose a category': 'اختر القسم', 'Could not read that image': 'تعذّرت قراءة الصورة',
    'Title buyers will see': 'العنوان الذي يراه المشترون', 'Write a clear English title. Supplier titles are often in Chinese and full of keywords.': 'اكتب عنواناً واضحاً. عناوين المورد غالباً بالصينية ومليئة بالكلمات المفتاحية.', 'Material, size, what’s in the box…': 'الخامة، المقاس، محتويات العلبة…',
    'I own these photos or have permission to use them.': 'أملك هذه الصور أو لدي إذن باستخدامها.', 'Markup': 'نسبة الربح', 'Apply to all': 'تطبيق على الكل', 'Kinan asked for changes': 'طلبت Kinan تعديلات', 'Kinan’s note:': 'ملاحظة Kinan:',
    'Paid orders for your products appear here.': 'تظهر هنا الطلبات المدفوعة لمنتجاتك.', 'No orders yet. Once buyers order your products, they appear here.': 'لا توجد طلبات بعد. ستظهر هنا عندما يطلب المشترون منتجاتك.', 'Pay supplier': 'ادفع للمورد', 'Payment sent to the supplier': 'تم إرسال الدفعة إلى المورد',
    'On the way (order not delivered yet)': 'في الطريق (الطلب لم يُسلَّم بعد)', 'Available to withdraw': 'متاح للسحب', 'Withdrawal in progress': 'سحب قيد التنفيذ', 'Withdrawn': 'تم سحبه', 'Withdraw': 'سحب الأرباح',
    'Bank (IBAN)': 'بنك (IBAN)', 'Wise': 'Wise', 'PayPal': 'PayPal', 'Account holder': 'صاحب الحساب', 'BIC / SWIFT (optional)': 'BIC / SWIFT (اختياري)', 'Account email': 'بريد الحساب', 'Request withdrawal': 'طلب سحب', 'Withdrawal requested': 'تم طلب السحب',
    'Requested': 'مطلوب', 'Sent': 'أُرسل', 'Declined': 'مرفوض', 'To': 'إلى', 'Order': 'الطلب', 'Sales': 'المبيعات', 'Kinan commission': 'عمولة Kinan', 'Cost': 'التكلفة', 'You earn': 'ربحك', 'Refund': 'استرداد', 'No earnings yet.': 'لا توجد أرباح بعد.',
    'On the way': 'في الطريق', 'Available': 'متاح', 'Paid out': 'تم الدفع', 'Shop': 'المتجر', 'Shop name': 'اسم المتجر', 'Shop logo': 'شعار المتجر', 'Shop description': 'وصف المتجر',
    'Square PNG, JPEG or WebP. Shown to customers in Kinan Shop.': 'صورة مربعة PNG أو JPEG أو WebP، تظهر للعملاء في Kinan Shop.', 'What you sell and why customers will love it': 'ماذا تبيع ولماذا سيحبه العملاء',
    'Shown on your shop page and on every product. Keep it clear — international returns are expensive.': 'تظهر في صفحة متجرك وفي كل منتج. اجعلها واضحة — الإرجاع الدولي مكلف.', 'Default markup on supplier cost (%)': 'نسبة الربح الافتراضية على تكلفة المورد (%)',
    'Pay supplier automatically': 'الدفع للمورد تلقائياً', 'Each purchase order is paid from your Distribution account balance as soon as it’s created, so you never miss a deadline.': 'يُدفع كل أمر شراء من رصيد حساب التوزيع فور إنشائه، فلا يفوتك أي موعد.',
    'Settings saved': 'تم حفظ الإعدادات', 'Your shop in Kinan Shop': 'متجرك في Kinan Shop', 'See your store the way customers do.': 'شاهد متجرك كما يراه العملاء.', 'View shop': 'عرض المتجر', 'Install the app': 'ثبّت التطبيق', 'Install Seller Center': 'ثبّت مركز البائعين',
    'Add the Seller Center to your phone’s home screen. On iPhone: Share, then “Add to Home Screen”. On Android: menu, then “Install app”.': 'أضف مركز البائعين إلى الشاشة الرئيسية. في آيفون: مشاركة ثم "إضافة إلى الشاشة الرئيسية". في أندرويد: القائمة ثم "تثبيت التطبيق".',
    'Connect your supplier account': 'اربط حساب المورد', 'Supplier account connected': 'تم ربط حساب المورد', 'Reconnect': 'إعادة الربط', 'Sign in to sell on Kinan': 'سجّل الدخول للبيع على Kinan', 'Open your Kinan shop': 'افتح متجرك على Kinan', 'Open a shop': 'افتح متجراً',
    'Tap': 'اضغط', '), then': ')، ثم', 'Kinan buys AliExpress and manually added products for you.': 'تشتري Kinan منتجات علي إكسبرس والمنتجات المضافة يدوياً نيابةً عنك.', 'Standard': 'عادي',
    'For imported products, Kinan creates a purchase order from your account.': 'للمنتجات المستوردة من المورد، تنشئ Kinan أمر شراء من حسابك.', 'Pay each one before its deadline.': 'ادفع كلاً منها قبل موعده.', 'Automatic payment is on.': 'الدفع التلقائي مفعّل.',
    'To buy manually from the supplier': 'ستشتريه Kinan من المورد', 'Bought — waiting for supplier shipment': 'تم الشراء — بانتظار شحن المورد', 'Shipped to warehouse': 'شُحن إلى المستودع',
    'Track parcel': 'تتبّع الطرد', 'Share': 'مشاركة', 'Link copied — paste it anywhere': 'تم نسخ الرابط — الصقه في أي مكان',
    'Your name': 'اسمك', 'Seller': 'البائع', 'Seller Center': 'مركز البائعين', 'Shop ': 'المتجر', 'Go to the Kinan store': 'اذهب إلى متجر Kinan', 'Hello,': 'مرحباً،',
    // ---- more ----
    "Add the title, photos and price yourself; Kinan orders it on AliExpress when it sells.": "أدخل العنوان والصور والسعر بنفسك، وتطلبه Kinan من علي إكسبرس عند بيعه.",
    "Add at least one photo of your own for this product.": "أضف صورة واحدة على الأقل من صورك لهذا المنتج.",
    "Authorization expires soon — reconnect to keep orders flowing.": "تنتهي صلاحية الربط قريباً — أعد الربط لتستمر الطلبات.",
    "Available to pay out": "متاح للصرف",
    "Buyer names and addresses stay private. The supplier ships to Kinan’s China warehouse, and we ship to the buyer.": "أسماء المشترين وعناوينهم تبقى سرية. المورد يشحن إلى مستودع Kinan في الصين، ونحن نشحن إلى المشتري.",
    "Buyer preview": "معاينة المشتري",
    "Commission:": "العمولة:",
    "Confirm that you own the photos, or remove them.": "أكّد أنك تملك الصور، أو احذفها.",
    "Every option needs a price.": "كل خيار يحتاج سعراً.",
    "Kinan creates a supplier purchase order from your account for every paid order.": "تنشئ Kinan أمر شراء من حسابك لدى المورد لكل طلب مدفوع.",
    "Kinan reviews new sellers before they can publish. Meanwhile, connect your supplier account and prepare products.": "تراجع Kinan البائعين الجدد قبل أن يتمكنوا من النشر. في الأثناء، اربط حساب المورد وجهّز منتجاتك.",
    "Margin": "الهامش",
    "No photo": "لا توجد صورة",
    "Order updated": "تم تحديث الطلب",
    "Photo links must start with https://": "يجب أن تبدأ روابط الصور بـ https://",
    "Prices updated": "تم تحديث الأسعار",
    "Product not found": "المنتج غير موجود",
    "Refresh supplier cost and stock": "تحديث التكلفة والمخزون من المورد",
    "Reset password — Kinan": "إعادة تعيين كلمة المرور — Kinan",
    "Kinan Shop — Shop from China": "متجر Kinan — تسوّق من الصين",
    "Supplier cost": "تكلفة المورد",
    "Tap Share": "اضغط مشاركة",
    "Tap the menu": "اضغط القائمة",
    "This item comes from the supplier’s general catalog, so its original photos can’t be used. Add your own photos — buyers won’t see the product without them.": "هذا المنتج من كتالوج المورد العام، فلا يمكن استخدام صوره. أضف صورك — لن يرى المشترون المنتج بدونها.",
    "Unpaid purchase orders are closed by the supplier at the deadline and the buyer is refunded.": "يغلق المورد أوامر الشراء غير المدفوعة عند انتهاء المهلة، ويُعاد المبلغ للمشتري.",
    "You already have this product — opening it": "لديك هذا المنتج مسبقاً — جارٍ فتحه",
    "You need a supplier distribution account to import products. Kinan buys each order from your account and ships it to our China warehouse.": "تحتاج حساباً في منصة توزيع المورد لاستيراد المنتجات. تشتري Kinan كل طلب من حسابك وتشحنه إلى مستودعنا في الصين.",
    "Your parcel weighed more than estimated. Extra shipping:": "وزن طردك أكثر من المتوقع. شحن إضافي:",
    "Your price": "سعرك",
    "Your products are hidden from buyers. Contact Kinan support for details.": "منتجاتك مخفية عن المشترين. تواصل مع دعم Kinan للتفاصيل.",
    "Your shop is suspended": "متجرك موقوف",
    "Your shop is waiting for approval": "متجرك بانتظار الموافقة",
    "e.g. Black / XL": "مثال: أسود / XL",
    "e.g. Splash-proof fleece-lined tactical jacket": "مثال: جاكيت تكتيكي مبطّن مقاوم للماء",
    "opt.": "اختياري",
    "e.g. Returns accepted within 7 days of delivery only if the item arrives damaged or different from the listing.": "مثال: يُقبل الإرجاع خلال 7 أيام من التوصيل فقط إذا وصل المنتج تالفاً أو مختلفاً عن الوصف.",
    "per item, shipping not included": "للقطعة، دون الشحن",
    "← Add product": "← إضافة منتج",
    "Scroll down, tap": "انزل للأسفل، واضغط",
    "at the bottom of the screen.": "أسفل الشاشة.",
    "at the top right.": "في أعلى الشاشة.",
    "Open the app above in": "افتح التطبيق أعلاه في",
    "on the app above. Use": "على التطبيق أعلاه. استخدم",
    "If an account exists for": "إذا كان هناك حساب مسجّل بـ",
    "wallet": "المحفظة",
    "Android": "أندرويد",
    "iPhone": "آيفون",
    "At least 8 characters. Kinan reviews new shops before they can publish. By opening a shop you agree to the": "8 أحرف على الأقل. تراجع Kinan المتاجر الجديدة قبل أن تتمكن من النشر. بفتح متجر فإنك توافق على",
    "Earnings become available when the buyer receives the order. Your earnings are your sale price minus Kinan’s": "تصبح الأرباح متاحة عندما يستلم المشتري طلبه. ربحك هو سعر البيع ناقص عمولة Kinan",
    // ---- countries ----
    "Saudi Arabia": "السعودية",
    "United Arab Emirates": "الإمارات",
    "Kuwait": "الكويت",
    "Qatar": "قطر",
    "Bahrain": "البحرين",
    "Oman": "عُمان",
    "Jordan": "الأردن",
    "Iraq": "العراق",
    "Lebanon": "لبنان",
    "Palestine": "فلسطين",
    "Syria": "سوريا",
    "Yemen": "اليمن",
    "Egypt": "مصر",
    "Libya": "ليبيا",
    "Tunisia": "تونس",
    "Algeria": "الجزائر",
    "Morocco": "المغرب",
    "Sudan": "السودان",
    "Mauritania": "موريتانيا",
    "Turkey": "تركيا",
    "Malta": "مالطا",
    "United Kingdom": "المملكة المتحدة",
    "Germany": "ألمانيا",
    "France": "فرنسا",
    "Italy": "إيطاليا",
    "Spain": "إسبانيا",
    "Netherlands": "هولندا",
    "Belgium": "بلجيكا",
    "Sweden": "السويد",
    "Norway": "النرويج",
    "Denmark": "الدنمارك",
    "Austria": "النمسا",
    "Switzerland": "سويسرا",
    "Ireland": "أيرلندا",
    "Poland": "بولندا",
    "Greece": "اليونان",
    "Cyprus": "قبرص",
    "United States": "الولايات المتحدة",
    "Canada": "كندا",
    "Australia": "أستراليا",
    "Malaysia": "ماليزيا",
    "Indonesia": "إندونيسيا",
    "Pakistan": "باكستان",
    // ---- common API errors ----
    'Incorrect email or password': 'البريد أو كلمة المرور غير صحيحة', 'Email is already registered': 'هذا البريد مسجّل مسبقاً', 'Password must be at least 8 characters': 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل', 'Invalid email': 'بريد إلكتروني غير صالح',
    'We cannot get the live price for these items right now. Please try again in a few minutes.': 'لا يمكننا الحصول على السعر الحيّ لهذه المنتجات الآن. حاول بعد بضع دقائق.', 'We cannot get the live price for shipping from our China warehouse right now. Please try again in a few minutes.': 'لا يمكننا الحصول على سعر الشحن الحيّ من مستودعنا في الصين الآن. حاول بعد بضع دقائق.', 'The supplier has no delivery to this country for some items': 'لا يوجد توصيل لبعض المنتجات إلى هذا البلد',
    'Please sign in first': 'سجّل الدخول أولاً', 'Too many attempts, try again later': 'محاولات كثيرة، حاول لاحقاً', 'Cart is empty': 'السلة فارغة', 'An item in the cart is no longer available': 'أحد منتجات السلة لم يعد متوفراً', 'Product not available': 'المنتج غير متوفر',
    'Add at least one photo': 'أضف صورة واحدة على الأقل', 'Enter a product title': 'أدخل عنوان المنتج', 'Choose a reason': 'اختر السبب', 'Choose the item(s) you want to return': 'اختر المنتج أو المنتجات التي تريد إرجاعها',
    'This is not a customer account. Sellers sign in at the Seller Center.': 'هذا ليس حساب عميل. يسجّل البائعون الدخول من مركز البائعين.', 'This reset link has expired or was already used. Ask for a new one.': 'انتهت صلاحية رابط إعادة التعيين أو استُخدم مسبقاً. اطلب رابطاً جديداً.',
    'Your wallet balance is not enough for this order': 'رصيد محفظتك لا يكفي لهذا الطلب', 'Enter a valid IBAN': 'أدخل رقم IBAN صحيحاً', 'Enter the account holder name': 'أدخل اسم صاحب الحساب', 'That is more than your available earnings': 'المبلغ أكبر من أرباحك المتاحة',
    'You already have an open return for this order': 'لديك طلب إرجاع مفتوح لهذا الطلب', 'Paste a supplier link or describe the item': 'الصق رابط المورد أو صف المنتج', 'That does not look like a supported product link': 'هذا لا يبدو رابط المورد أو تيمول',
    // ---- public order tracking ----
    'Track order': 'تتبع الطلب', 'Track your order': 'تتبّع طلبك', 'Enter the order reference from your confirmation email and the email you used to order.': 'أدخل رقم الطلب من رسالة التأكيد والبريد الذي طلبت به.',
    'Order reference': 'رقم الطلب', 'The 8 characters after “Order” in your email.': 'الأحرف الثمانية بعد كلمة «Order» في رسالتك.', 'Enter both the order reference and your email.': 'أدخل رقم الطلب وبريدك الإلكتروني.',
    'Checking…': 'جارٍ التحقق…', 'My orders': 'طلباتي', 'Sign in to see all orders': 'سجّل الدخول لرؤية كل طلباتك', 'What happens next': 'ما التالي',
    'No order matches that reference and email. Check both and try again.': 'لا يوجد طلب بهذا الرقم وهذا البريد. تحقّق منهما وحاول مجدداً.',
    'Placed': 'تاريخ الطلب', 'item': 'منتج', 'items': 'منتجات', 'Carrier': 'شركة الشحن', 'Carrier tracking': 'التتبع لدى شركة الشحن', 'From our warehouse': 'من مستودعنا',
    'Preparing to ship': 'يُجهَّز للشحن', 'Collected by carrier': 'استلمته شركة الشحن', 'In transit': 'في الطريق', 'Out for delivery today': 'خارج للتوصيل اليوم', 'Delivery attempt failed': 'تعذّر التوصيل', 'Returning to sender': 'يعود إلى المرسل', 'Waiting for the local carrier': 'بانتظار شركة التوصيل المحلية', 'Waiting for the first carrier scan': 'بانتظار أول مسح من شركة الشحن', 'Leaves the origin country': 'يغادر بلد الشحن', 'Arrives in your country': 'يصل إلى بلدك', 'Arriving today': 'يصل اليوم', 'Expected': 'متوقع', 'Sender': 'المرسل', 'Last stop': 'المحطة الأخيرة', 'Next': 'التالي', 'About': 'نحو', 'of the way': 'من الطريق', 'Carrier site': 'موقع شركة الشحن', 'Copy': 'نسخ', 'See all updates': 'عرض كل التحديثات', 'Tracking number copied': 'تم نسخ رقم التتبع', 'Our warehouse': 'مستودعنا',
    'A tracking number appears here when the parcel leaves.': 'يظهر رقم التتبع هنا عند خروج الطرد.', 'No parcel has left yet.': 'لم يخرج أي طرد بعد.', 'Order history': 'سجل الطلب',
    'Finish paying to start your order — sign in to your account to pay.': 'أكمل الدفع ليبدأ طلبك — سجّل الدخول إلى حسابك للدفع.',
    'Nothing to do. We are buying your items from the suppliers.': 'لا شيء مطلوب منك. نشتري منتجاتك من الموردين.',
    'Nothing to do. Your items are being bought and sent to our warehouse.': 'لا شيء مطلوب منك. نشتري منتجاتك ونرسلها إلى مستودعنا.',
    'Nothing to do. We check every item at our warehouse before it ships.': 'لا شيء مطلوب منك. نفحص كل منتج في مستودعنا قبل الشحن.',
    'Nothing to do. Your parcel is packed and leaves soon.': 'لا شيء مطلوب منك. طردك مغلّف وسيخرج قريباً.',
    'Your parcel is on its way. Use the carrier number below for the latest steps.': 'طردك في الطريق. استخدم رقم شركة الشحن أدناه لآخر التحديثات.',
    'Delivered. If something is wrong, sign in to request a return.': 'تم التسليم. إذا كان هناك خطأ، سجّل الدخول لطلب إرجاع.',
    'This order was cancelled. Any payment is returned to your card or wallet.': 'أُلغي هذا الطلب. يُعاد أي مبلغ مدفوع إلى بطاقتك أو محفظتك.',
    'This order was refunded.': 'تم استرداد مبلغ هذا الطلب.',
    'Our team is sorting out a problem with this order. We will email you; nothing to do now.': 'فريقنا يعالج مشكلة في هذا الطلب. سنراسلك بالبريد؛ لا شيء مطلوب منك الآن.',
    'Choose a country to see delivery, taxes and the final total.': 'اختر الدولة لترى التوصيل والضرائب والإجمالي النهائي.', 'Import duty & handling': 'رسوم الاستيراد والمعالجة', 'days': 'أيام',
    'Supplier estimate on each item': 'حسب تقدير المورد لكل منتج', 'EU import duty and handling are included in the total above.': 'رسوم الاستيراد الأوروبية والمعالجة مشمولة في الإجمالي أعلاه.', 'Import taxes or fees may apply in your country and are not included above.': 'قد تُفرض ضرائب أو رسوم استيراد في بلدك وهي غير مشمولة أعلاه.', 'Order summary': 'ملخص الطلب',
    'Nothing needs you right now.': 'لا شيء يحتاجك الآن.', 'Orders waiting for your supplier payment': 'طلبات بانتظار دفعك لدى المورد', 'Orders with a purchase problem': 'طلبات فيها مشكلة شراء',
    'Products that need changes': 'منتجات تحتاج تعديلات', 'Products unavailable at the supplier': 'منتجات غير متوفرة لدى المورد', 'Products whose last price or stock update failed': 'منتجات فشل آخر تحديث لسعرها أو مخزونها', 'Orders being prepared': 'طلبات قيد التجهيز', 'Products in review': 'منتجات قيد المراجعة',
    'How your money moves': 'كيف تنتقل أموالك', 'Order paid, not delivered yet': 'الطلب مدفوع ولم يُسلَّم بعد', 'Delivered and the return window has ended': 'تم التسليم وانتهت مهلة الإرجاع', 'You asked for a payout; Kinan sends it': 'طلبت سحباً و Kinan يرسله', 'Sent to your payout account': 'أُرسل إلى حساب الدفع الخاص بك',
    'Pick products from the Kinan catalogue, or add your own.': 'اختر منتجات من كتالوج Kinan أو أضف منتجاتك.',
    'Sell on eBay': 'البيع على eBay',
    'Your products from European and UK warehouses can also be sold on Kinan’s eBay shop. Kinan ships every order.': 'منتجاتك من مستودعات أوروبا وبريطانيا يمكن بيعها أيضاً في متجر Kinan على eBay. Kinan يشحن كل طلب.',
    'From the Kinan catalogue': 'من كتالوج Kinan',
    'Ready products, checked by Kinan, with clear photos and delivery in 15 days or less. You set your price; Kinan buys and ships each order.': 'منتجات جاهزة فحصها Kinan، بصور واضحة وتوصيل خلال 15 يوماً أو أقل. أنت تحدد السعر، و Kinan يشتري ويشحن كل طلب.',
    'Browse the Kinan catalogue': 'تصفح كتالوج Kinan',
    'Or paste a Kinan product link': 'أو الصق رابط منتج من Kinan',
    'Where Kinan sends your money: a bank account (IBAN), PayPal, Payoneer or Wise. To protect your earnings, Kinan sends a small test payment (under 1) to each new account — enter the exact amount you received to confirm it.': 'المكان الذي يرسل إليه Kinan أموالك: حساب بنكي (IBAN) أو PayPal أو Payoneer أو Wise. لحماية أرباحك يرسل Kinan دفعة تجريبية صغيرة (أقل من 1) إلى كل حساب جديد — أدخل المبلغ الذي وصلك بالضبط لتأكيده.',
    'Add a payout account above and confirm its test payment to withdraw.': 'أضف حساب استلام أعلاه وأكّد الدفعة التجريبية لتتمكن من السحب.',
    'Card numbers are never asked for. To get money on your Visa or Mastercard, use PayPal or Payoneer and withdraw to your card from there.': 'لا نطلب أرقام البطاقات أبداً. لاستلام المال على Visa أو Mastercard استخدم PayPal أو Payoneer واسحب إلى بطاقتك من هناك.',
    'Add account': 'إضافة الحساب',
    'Payout accounts': 'حسابات الاستلام',
    '+ Add a payout account': '+ إضافة حساب استلام',
    'Off': 'متوقف',
    'Shipped to the customer': 'شُحن إلى الزبون', 'To the customer': 'إلى الزبون', 'Buyer names and addresses stay private. Kinan takes care of delivery to the buyer.': 'أسماء المشترين وعناوينهم تبقى خاصة. Kinan يتولى التوصيل إلى المشتري.',
    'Being prepared': 'قيد التجهيز', 'Ordered — waiting for supplier': 'تم الطلب — بانتظار المورد',
    'Left origin country': 'غادر بلد الشحن', 'In your country': 'وصل إلى بلدك', 'In customer’s country': 'وصل إلى بلد الزبون', 'To warehouse': 'إلى المستودع',
    'Catalogue': 'الكتالوج', 'Products per department': 'عدد المنتجات لكل قسم', 'Departments': 'الأقسام', 'All departments': 'كل الأقسام', 'Download PDF': 'تحميل PDF',
    'KINAN catalogue': 'كتالوج KINAN', 'Live products by department, with a QR code to buy each one.': 'منتجات متاحة حسب القسم، مع رمز QR لشراء كل منتج.',
    'Loading the catalogue…': 'جارٍ تحميل الكتالوج…', 'Could not load the catalogue': 'تعذّر تحميل الكتالوج', 'No products are live right now.': 'لا توجد منتجات منشورة الآن.', 'Delivered price': 'السعر مع التوصيل',
    'Everyday goods. Global finds.': 'منتجات يومية. من حول العالم.', 'Products from trusted suppliers, checked and delivered to your door across the UK, Europe and the Middle East.': 'منتجات من موردين موثوقين، نفحصها ونوصلها إلى بابك في بريطانيا وأوروبا والشرق الأوسط.',
    'Scan a product code or visit kinan.shop': 'امسح رمز المنتج أو زر kinan.shop', 'Pay securely by card': 'ادفع بأمان بالبطاقة', 'We buy and check every item': 'نشتري كل منتج ونفحصه', 'Track your parcel to your door': 'تابع طردك حتى بابك',
    'continued': 'تابع', 'products in the shop': 'منتجاً في المتجر', 'Thousands more products online': 'آلاف المنتجات الأخرى على الموقع', 'pages': 'صفحات', 'Prices as of': 'الأسعار بتاريخ', 'Cover': 'الغلاف', 'Back cover': 'الغلاف الخلفي',
    'Prices change with suppliers and exchange rates; the price at checkout is the one that counts. Every order is tracked to your door.': 'تتغير الأسعار حسب الموردين وأسعار الصرف؛ السعر المعتمد هو سعر صفحة الدفع. كل طلب يُتابَع حتى بابك.',
    'Order placed': 'تم إنشاء الطلب', 'Preparing your order': 'تجهيز طلبك', 'Quality check': 'فحص الجودة', 'Ready to ship': 'جاهز للشحن', 'Needs attention': 'يحتاج متابعة'
  };

  // Text with numbers or names inside
  var PATTERNS = [
    [/^Another customer is paying for the last “(.+)”\. Please try again in 30 minutes$/, 'زبون آخر يدفع الآن ثمن آخر قطعة من «$1». حاول مجددًا بعد 30 دقيقة'],
    [/^(\d+) products?$/, '$1 منتج'], [/^(\d+) items?$/, '$1 منتج'], [/^(\d+) item\(s\)$/, '$1 منتج'], [/^(\d+) options?$/, '$1 خيار'],
    [/^Only (\d+) left$/, 'بقي $1 فقط'], [/^Hello, (.+)$/, 'مرحباً، $1'], [/^Results for “(.+)”$/, 'نتائج البحث عن "$1"'], [/^Add (.+) to your phone\. It opens full screen like any other app and updates itself\.$/, 'أضف $1 إلى هاتفك. يفتح بملء الشاشة كأي تطبيق ويتحدث تلقائياً.'], [/^(.+) installed$/, 'تم تثبيت $1'], [/^(.+) is installed\. Open it from your home screen\.$/, '$1 مثبّت. افتحه من الشاشة الرئيسية.'], [/^You pay in ([A-Z]{3})\. Prices in other currencies are close estimates, updated daily\.$/, 'تدفع بعملة $1. الأسعار بالعملات الأخرى تقديرية وتُحدَّث يومياً.'], [/^Item (.+) \+ shipping about (.+)$/, 'المنتج $1 + الشحن حوالي $2'], [/^arrives in about$/, 'يصل خلال حوالي'], [/^(\d+)–(\d+) days$/, '$1–$2 يوماً'], [/^Kinan service \((\d+)%\)$/, 'خدمة Kinan ($1%)'], [/^Items? × (\d+)$/, 'القطع × $1'], [/^Item$/, 'المنتج'], [/^Estimate: (.+) delivered$/, 'التقدير: $1 شاملاً التوصيل'], [/^Arrives in about (.+) days after we buy it\. Shipping is confirmed by the real weight\.$/, 'يصل خلال حوالي $1 يوماً بعد الشراء. يُثبَّت الشحن حسب الوزن الفعلي.'], [/^Item (\d+)$/, 'منتج $1'], [/^Keep this order up to (\d+) days and ship it in one box with your next orders\. Tap “Ship now” any time\.$/, 'نحتفظ بالطلب حتى $1 يوماً ونشحنه في صندوق واحد مع طلباتك القادمة. اضغط "اشحن الآن" متى شئت.'], [/^(\d+) order\(s\) will ship together$/, 'سيُشحن $1 طلب معاً'], [/^We keep it free until (.+) and ship it in one box with your other stored orders\.$/, 'نحتفظ به مجاناً حتى $1 ونشحنه في صندوق واحد مع طلباتك المخزّنة الأخرى.'], [/^We keep it and ship it in one box with your other stored orders\.$/, 'نحتفظ به ونشحنه في صندوق واحد مع طلباتك المخزّنة الأخرى.'], [/^Invite friends, earn (.+)$/, 'ادعُ أصدقاءك واربح $1'], [/^Share your link\. When a friend’s first order is delivered, we add (.+) to your wallet\. New customers get 10% off their first order with the code WELCOME10\.$/, 'شارك رابطك. عندما يصل أول طلب لصديقك نضيف $1 إلى محفظتك. ويحصل العملاء الجدد على خصم 10% على أول طلب بالكود WELCOME10.'], [/^(\d+) friend\(s\) joined · (.+) earned$/, 'انضم $1 من أصدقائك · ربحت $2'], [/^(\d+)% off applied$/, 'تم تطبيق خصم $1%'], [/^(.+) applied$/, 'تم تطبيق $1'], [/^(\d+)% off$/, 'خصم $1%'], [/^Price dropped from (.+)$/, 'انخفض السعر من $1'], [/^(\d+) views · (\d+) orders · (.+)$/, '$1 مشاهدة · $2 طلب · $3'], [/^Search for “(.+)”$/, 'ابحث عن "$1"'],
    [/^Prices and payment in US dollars \(USD\)\.$/, 'الأسعار والدفع بالدولار الأمريكي (USD).'], [/^Prices and payment in euros \(EUR\)\.$/, 'الأسعار والدفع باليورو (EUR).'], [/^Prices and payment in pounds sterling \(GBP\)\.$/, 'الأسعار والدفع بالجنيه الإسترليني (GBP).'],
    [/^Delivered to (.+)$/, 'شامل التوصيل إلى $1'], [/^Please fill in: (.+)$/, 'يرجى تعبئة: $1'], [/^Item (.+) \+ shipping (.+)$/, 'المنتج $1 + الشحن $2'], [/^including shipping · (\d+) pcs$/, 'شامل الشحن · $1 قطع'],
    [/^Order ([A-Z0-9]{8})$/, 'الطلب $1'], [/^Placed (.+)$/, 'تاريخ الطلب $1'], [/^Qty (\d+)$/, 'الكمية $1'], [/^· Qty (\d+)$/, '· الكمية $1'],
    [/^Pay (.+) \(test\)$/, 'ادفع $1 (تجريبي)'], [/^Pay (\S+)$/, 'ادفع $1'], [/^Shipping to (.+)$/, 'الشحن إلى $1'],
    [/^(.+) · On Kinan since (.+)$/, '$1 · على Kinan منذ $2'], [/^(\d+) products? · On Kinan since (.+)$/, '$1 منتج · على Kinan منذ $2'],
    [/^Ships straight to the customer · about (.+) days\.$/, 'يُشحن مباشرة إلى العميل · خلال $1 يوماً تقريباً.'], [/^(.+) days$/, '$1 يوماً'],
    [/^Ships straight from AliExpress to the customer \(about (.+) days\)\. Cost is in (\w+)\.$/, 'يُشحن مباشرة من علي إكسبرس إلى العميل (خلال $1 يوماً تقريباً). التكلفة بـ $2.'],
    [/^Ships to Kinan’s China warehouse, is checked, then sent to the customer with their other items\. Cost is in CNY \(¥\)\.$/, 'يُشحن إلى مستودع Kinan في الصين ويُفحص ثم يُرسل مع باقي منتجات العميل. التكلفة باليوان (¥).'],
    [/^Price (\w+)$/, 'السعر $1'], [/^Cost (\S+)$/, 'التكلفة $1'], [/^Amount \((\w+)\)$/, 'المبلغ ($1)'],
    [/^Within (\d+) days of delivery\. See each shop’s return policy\.$/, 'خلال $1 يوماً من التوصيل. راجع سياسة الإرجاع لكل متجر.'],
    [/^(.+) kg estimated · arrives in about (.+) days\. If your parcel weighs less, we refund the difference to your wallet\.$/, 'الوزن التقديري $1 كغ · يصل خلال $2 يوماً تقريباً. إذا كان وزن طردك أقل، نعيد الفرق إلى محفظتك.'],
    [/^You can withdraw once you have at least (.+) available\.$/, 'يمكنك السحب عندما يصبح لديك $1 على الأقل متاحاً.'],
    [/^Your request for$/, 'طلبك بقيمة'], [/^is waiting — Kinan pays withdrawals by hand, usually within a few working days\.$/, 'قيد الانتظار — تدفع Kinan طلبات السحب يدوياً، عادةً خلال أيام عمل قليلة.'],
    [/^Earnings become available when the buyer receives the order\. Your earnings are your sale price minus Kinan’s (.+)% commission, and minus the purchase cost for items Kinan buys for you \(AliExpress and manually added products\)\.$/, 'تصبح الأرباح متاحة عندما يستلم المشتري طلبه. ربحك هو سعر البيع ناقص عمولة Kinan $1%، وناقص تكلفة الشراء للمنتجات التي تشتريها Kinan لك (علي إكسبرس والمنتجات المضافة يدوياً).'],
    [/^(.+) · (\d+) item\(s\)$/, '$1 · $2 منتج'], [/^Sold by (.+)$/, 'يبيعه $1'],
    [/^Your parcel weighed (.+) kg, less than estimated — we added (.+) to your$/, 'وزن طردك $1 كغ، أقل من المتوقع — أضفنا $2 إلى'],
    [/^You’re signed in as a (\w+)\. Sign in with a customer account to shop\.$/, 'أنت مسجّل كـ $1. سجّل الدخول بحساب عميل للتسوق.'],
        [/^(.+) \((\d+)\)$/, function (m, a, n) { return (AR[a] || a) + ' (' + n + ')'; }],
    [/^(.+) · (\d+) options?$/, function (m, a, n) { return a + ' · ' + n + (n === '1' ? ' خيار' : ' خيارات'); }],
    [/^Commission: (\d+)% of profit \((\d+)% of the price on products you ship yourself\) · Status: (\w+)$/, 'العمولة: $1% من الربح ($2% من السعر للمنتجات التي تشحنها بنفسك) · الحالة: $3'],
    [/^cost ¥(.+)$/, 'التكلفة ¥$1'], [/^Shipped (\d.+)$/, 'شُحن في $1'],
    [/^Commission: (.+)% · Status: (\w+)$/, function (m, c, st) { return 'العمولة: ' + c + '% · الحالة: ' + ({ active: 'نشط', pending: 'بانتظار الموافقة', suspended: 'موقوف' }[st] || st); }],
    [/^(\d+) products · (.+)$/, '$1 منتج · $2'], [/^On Kinan since (.+)$/, 'على Kinan منذ $1'], [/^· On Kinan since (.+)$/, '· على Kinan منذ $1'],
    [/^(.+), registered in England & Wales no\. (\d+)\. Registered office: (.+)\.$/, '$1، مسجّلة في إنجلترا وويلز برقم $2. المقر المسجّل: \u2066$3\u2069.'],
    [/^(.+) · Qty (\d+)$/, '$1 · الكمية $2'],
    [/^(\d+) × (.+)$/, '$1 × $2'],
    [/^★ Earn (\d+) Kinan points$/, '★ اكسب $1 نقطة من Kinan'], [/^Thanks for your review! \+(\d+) Kinan points$/, 'شكراً على تقييمك! +$1 نقطة من Kinan'], [/^(.+) more on the way$/, 'و$1 نقطة قادمة'], [/^Use at checkout · until (.+)$/, 'استخدمه عند الدفع · حتى $1'],
    [/^Your code (\S+) — (.+) off$/, 'كودك $1 · خصم $2'], [/^Use at least (\d+) points$/, 'استخدم $1 نقطة على الأقل'],
    [/^You need (.+) points to get a code — (.+) to go\.$/, 'تحتاج $1 نقطة للحصول على كود، بقي $2.'],
    [/^You earn (\d+) points for every (.+) you spend on products, added when your order is delivered\. (.+) points = (.+) off\. Turn (.+) points or more into a discount code for your next order\.$/, 'تكسب $1 نقطة مقابل كل $2 تنفقها على المنتجات، وتُضاف عند توصيل طلبك. كل $3 نقطة = خصم $4. حوّل $5 نقطة أو أكثر إلى كود خصم لطلبك القادم.']
  ];

  // A pattern as a sentence with numbered blanks: /^Only (\d+) left$/ → "Only {0} left" (the key the other languages are translated under)
  function template(re) {
    var src = re.source.replace(/^\^/, '').replace(/\$$/, ''); var n = 0;
    src = src.replace(/\((?!\?)(?:[^()\\]|\\.)*\)/g, function () { return '{' + (n++) + '}'; });
    if (/[\[\]|*+?{}](?![0-9]})/.test(src.replace(/\{\d+\}/g, ''))) return null; // still a regular expression: not a plain sentence
    return src.replace(/\\(.)/g, '$1');
  }
  var TEMPLATES = PATTERNS.map(function (p) { return template(p[0]); });
  var DICT = null; // the translations for fr/de/it/es
  var WS = /^(\s*)([\s\S]*?)(\s*)$/;
  function tr(text) {
    if (lang === 'en' || !text) return text;
    var m = WS.exec(text); var core = m[2];
    if (!core || !/[A-Za-z]/.test(core)) return text;
    var out;
    if (lang === 'ar') {
      out = AR[core];
      if (out === undefined) {
        for (var i = 0; i < PATTERNS.length; i++) if (PATTERNS[i][0].test(core)) { out = core.replace(PATTERNS[i][0], PATTERNS[i][1]); break; }
      }
    } else {
      if (!DICT) return text;
      out = DICT[core];
      if (out === undefined) {
        for (var j = 0; j < PATTERNS.length; j++) {
          var t = TEMPLATES[j]; var mm = t && PATTERNS[j][0].exec(core);
          if (mm && DICT[t] !== undefined) { out = DICT[t].replace(/\{(\d+)\}/g, function (x, k) { var v = mm[Number(k) + 1]; return v === undefined ? '' : (DICT[v] || v); }); break; }
        }
      }
    }
    return out === undefined ? text : m[1] + out + m[3];
  }
  var SKIP = { SCRIPT: 1, STYLE: 1, CODE: 1, TEXTAREA: 1, svg: 1 };
  function walk(node) {
    if (lang === 'en' || !node) return;
    if (node.nodeType === 3) { var t = tr(node.nodeValue); if (t !== node.nodeValue) node.nodeValue = t; return; }
    if (node.nodeType !== 1 || (node.closest && node.closest('[data-no-tr]'))) return;
    if (node.nodeName === 'TEXTAREA') { var tp = node.getAttribute('placeholder'); if (tp) { var ntp = tr(tp); if (ntp !== tp) node.setAttribute('placeholder', ntp); } return; }
    if (SKIP[node.nodeName]) return;
    var attrs = ['placeholder', 'aria-label', 'title'];
    for (var a = 0; a < attrs.length; a++) { var v = node.getAttribute && node.getAttribute(attrs[a]); if (v) { var nv = tr(v); if (nv !== v) node.setAttribute(attrs[a], nv); } }
    if (node.nodeName === 'OPTION' || node.nodeName === 'INPUT' && (node.type === 'button' || node.type === 'submit')) { /* option text is a text node; buttons handled by value below */ }
    for (var c = node.firstChild; c; c = c.nextSibling) walk(c);
  }
  // fr/de/it/es: use the copy kept in this browser at once, then fetch the latest and translate the page again.
  // `group`: the extra phrases of one kind of page (seller, ship, staff, admin); none: the phrases of this file.
  function load(group) {
    if (lang === 'en' || lang === 'ar') return;
    var name = lang + (group ? '-' + group : ''); var key = 'kinan_i18n_' + name; var version = null;
    function use(dict) { DICT = DICT || {}; for (var k in dict) if (Object.prototype.hasOwnProperty.call(dict, k)) DICT[k] = dict[k]; }
    try { var kept = JSON.parse(localStorage.getItem(key) || 'null'); if (kept && kept.dict) { use(kept.dict); version = kept.v; } } catch (e) { /* ignore */ }
    try {
      fetch('/i18n/' + name + '.json', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || !d.dict) return;
        use(d.dict);
        try { localStorage.setItem(key, JSON.stringify({ v: d.v, dict: d.dict })); } catch (e) { /* full */ }
        if (d.v !== version && document.body) { document.title = tr(document.title); walk(document.body); }
      }).catch(function () {});
    } catch (e) { /* old browser */ }
  }
  load();
  function start() {
    if (lang === 'en') return;
    document.title = tr(document.title);
    walk(document.body);
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var mu = muts[i];
        if (mu.type === 'characterData') { var t = tr(mu.target.nodeValue); if (t !== mu.target.nodeValue) mu.target.nodeValue = t; }
        else for (var j = 0; j < mu.addedNodes.length; j++) walk(mu.addedNodes[j]);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /** 'auto' follows the phone's language; a language code is the person's own choice. */
  function set(l) { if (l !== 'auto' && supported.indexOf(l) < 0) return; try { if (l === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, l); } catch (e) { /* ignore */ } location.reload(); }
  document.addEventListener('click', function (e) {
    var p = e.target.closest && e.target.closest('[data-lang-set]');
    if (p) { e.preventDefault(); if (p.getAttribute('data-lang-set') !== mode()) set(p.getAttribute('data-lang-set')); return; }
  });
  var phone = NAMES[phoneLang()];
  window.KinanLang = {
    /** For dates: British order in English, Western digits in Arabic. */
    locale: lang === 'ar' ? 'ar-u-nu-latn' : lang === 'en' ? 'en-GB' : lang,
    lang: lang, t: tr, set: set, langs: supported, names: NAMES,
    /** Extra Arabic phrases and patterns for one kind of page, and its group of translations; call before the page is drawn. */
    add: function (dict, patterns, group) {
      for (var k in dict) if (Object.prototype.hasOwnProperty.call(dict, k) && !Object.prototype.hasOwnProperty.call(AR, k)) AR[k] = dict[k];
      if (patterns) for (var i = patterns.length - 1; i >= 0; i--) { PATTERNS.unshift(patterns[i]); TEMPLATES.unshift(template(patterns[i][0])); }
      if (group) load(group);
    },
    /** For the server's translator: every English phrase, and the patterns as sentences with {0} blanks. */
    _source: function () { return { keys: Object.keys(AR), templates: TEMPLATES.filter(Boolean) }; },
    /** 'auto' (the phone's language) or the language chosen in Settings. Pages never show a switch in a header or menu. */
    mode: mode,
    /** Countries A→Z in the language the person reads (Arabic names in Arabic order). */
    sortCountries: function (list) { var name = function (n) { return lang !== 'en' ? tr(n) : n; }; return (list || []).slice().sort(function (a, b) { return name(a[1]).localeCompare(name(b[1]), lang); }); },
    /** Language setting for the settings page: phone language (automatic) or one of the languages. */
    picker: function () {
      var m = mode();
      var opt = function (v, label, sub) { return '<button type="button" data-lang-set="' + v + '" data-no-tr class="langopt' + (m === v ? ' on' : '') + '">' + '<b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</button>'; };
      return '<div class="langpick" role="radiogroup">' +
        opt('auto', lang === 'ar' ? 'لغة الهاتف' : tr('Phone language'), (lang === 'ar' ? 'تلقائي · ' : tr('Automatic') + ' · ') + phone) +
        supported.map(function (l) { return opt(l, NAMES[l], ''); }).join('') + '</div>';
    },
    /** The language setting folded away: one row showing the current choice; tap it to see the options. */
    folded: function (title, note, cls) {
      var m = mode();
      var cur = m !== 'auto' ? NAMES[m] : (lang === 'ar' ? 'لغة الهاتف · ' : tr('Phone language') + ' · ') + phone;
      return '<details class="langbox ' + (cls || '') + '"><summary><span class="lbtext"><b>' + title + '</b>' + (note ? '<span class="muted small">' + note + '</span>' : '') + '</span>' +
        '<span class="lbcur" data-no-tr>' + cur + '</span><span class="lbchev" aria-hidden="true"></span></summary>' + this.picker() + '</details>';
    }
  };
})();
