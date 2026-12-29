// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
/* Arabic for phrases only the Seller Center uses (common phrases are in i18n.js). Load it after i18n.js. */
(function () {
  'use strict';
  if (!window.KinanLang) return;
  var DAYS = { Sunday: 'الأحد', Monday: 'الاثنين', Tuesday: 'الثلاثاء', Wednesday: 'الأربعاء', Thursday: 'الخميس', Friday: 'الجمعة', Saturday: 'السبت' };
  var days = function (s) { return s.replace(/[A-Z][a-z]+day/g, function (d) { return DAYS[d] || d; }).replace(/ and /g, ' و'); };
  var STATUS = { active: 'نشط', pending: 'بانتظار الموافقة', paused: 'متوقف', suspended: 'موقوف' };
  KinanLang.add({
    // Start and home
    'Your first sale in three steps': 'أول عملية بيع في ثلاث خطوات',
    'Add your first product': 'أضف أول منتج', 'Paste a product link, or add your own photos and price.': 'الصق رابط منتج، أو أضف صورك وسعرك بنفسك.',
    'Kinan reviews it': 'تراجعه Kinan', 'Usually within a day. Then customers can see it.': 'خلال يوم عادةً، ثم يظهر للعملاء.',
    'Get paid': 'استلم أرباحك', 'Add the account where Kinan sends your money.': 'أضف الحساب الذي ترسل إليه Kinan أموالك.',
    'Kinan’s note:': 'ملاحظة Kinan:', 'Scan my ID': 'امسح هويتي',
    'Previous': 'السابق', 'Next': 'التالي', 'Loading…': 'جارٍ التحميل…', 'Department': 'القسم',
    'Product is live': 'المنتج معروض الآن', 'Product paused': 'أُوقف المنتج مؤقتاً', 'Price saved': 'حُفظ السعر',
    'This is not a seller account. Customers shop at the Kinan store.': 'هذا ليس حساب بائع. يتسوق العملاء في متجر Kinan.',
    'Your session ended. Please sign in again.': 'انتهت جلستك. سجّل الدخول من جديد.',
    // Terms, guide and sign-up
    'Please accept the Seller Terms': 'يرجى الموافقة على شروط البائعين',
    'To keep selling on Kinan, read and accept the current': 'لمواصلة البيع على Kinan، اقرأ النسخة الحالية ووافق عليها:',
    'Accept and continue': 'موافقة ومتابعة',
    'How to use Kinan Seller': 'كيف تستخدم Kinan للبائعين',
    'A short step-by-step guide: opening your shop, adding products, orders and earnings.': 'دليل قصير خطوة بخطوة: فتح المتجر وإضافة المنتجات والطلبات والأرباح.',
    'Guide in English (PDF)': 'الدليل بالإنجليزية (PDF)',
    'At least 8 characters. Kinan reviews new shops before they can publish.': '8 أحرف على الأقل. تراجع Kinan المتاجر الجديدة قبل أن تتمكن من النشر.',
    // Identity
    'Your application is being reviewed': 'طلبك قيد المراجعة',
    'Kinan checks your details and documents, usually within 1–2 working days. We will email you, and you can start adding products as soon as your shop is approved.': 'تتحقق Kinan من بياناتك ووثائقك، عادةً خلال يوم إلى يومي عمل. سنرسل إليك بريداً، ويمكنك إضافة المنتجات فور الموافقة على متجرك.',
    'I confirm that this information is true and belongs to me, and I agree to the': 'أؤكد أن هذه المعلومات صحيحة وتخصّني، وأوافق على',
    '. Kinan uses my documents only to verify my identity.': '. تستخدم Kinan وثائقي للتحقق من هويتي فقط.',
    '✓ Already sent — add a new one only to replace it': '✓ أُرسلت سابقاً. أضف صورة جديدة فقط لاستبدالها', '✓ Already sent': '✓ أُرسلت سابقاً',
    '✓ Selfie already sent — take a new one only to replace it': '✓ أُرسلت الصورة الشخصية سابقاً. التقط صورة جديدة فقط لاستبدالها', '✓ Selfie taken': '✓ التُقطت الصورة',
    'Camera permission was not given. Allow the camera for kinan.shop, or tap “Use phone camera”.': 'لم يُسمح باستخدام الكاميرا. اسمح بها لموقع kinan.shop، أو اضغط «استخدم كاميرا الهاتف».',
    'e.g. clothes, phone accessories': 'مثال: ملابس، إكسسوارات هاتف',
    // Add and edit
    'Paste a link and Kinan fills in the photos and details for you.': 'الصق رابطاً لتعبّئ Kinan الصور والتفاصيل نيابةً عنك.',
    'Paste a product link or share text': 'الصق رابط المنتج أو نص المشاركة',
    'Paste link': 'لصق الرابط', 'Edit details': 'تعديل التفاصيل', 'Kinan review': 'مراجعة Kinan', 'Edit before publishing': 'عدّل قبل النشر', 'Untitled': 'بلا عنوان', 'opt.': 'اختياري',
    'Your own photos (one https link per line, shown first)': 'صورك الخاصة (رابط https في كل سطر، وتظهر أولاً)',
    'Price-only changes go live right away. Changing the title, description or photos sends the product back to review.': 'تغيير السعر وحده يظهر فوراً. أما تغيير العنوان أو الوصف أو الصور فيعيد المنتج إلى المراجعة.',
    'Kinan checks every new product, usually within a day. You’ll see the result under Products.': 'تراجع Kinan كل منتج جديد، خلال يوم عادةً. ستجد النتيجة في صفحة المنتجات.',
    'Saved — sent back for review': 'حُفظ وأُعيد إلى المراجعة',
    'Columns: title, price, stock, option, cost_cny, category, weight_kg, source_link, image_urls, description. Rows with the same title become one product with options. Leave the price empty to use your markup on cost_cny.': 'الأعمدة: title وprice وstock وoption وcost_cny وcategory وweight_kg وsource_link وimage_urls وdescription. الصفوف ذات العنوان نفسه تصبح منتجاً واحداً بخيارات. اترك السعر فارغاً لتطبيق هامشك على cost_cny.',
    'No rows found. Check that the first line has the column names.': 'لم نجد أي صفوف. تأكد من أن السطر الأول يحتوي على أسماء الأعمدة.',
    // Catalogue
    'Kinan catalogue': 'كتالوج Kinan', 'Kinan price': 'سعر Kinan', 'In your shop': 'في متجرك', 'Add to my shop': 'أضف إلى متجري', 'Your profit*': 'ربحك*', '(from)': '(يبدأ من)', 'Change price': 'تغيير السعر',
    'You pay the Kinan price only when a customer buys. Your profit is your price minus the Kinan price and Kinan’s commission.': 'تدفع سعر Kinan فقط عندما يشتري عميل. ربحك هو سعرك ناقص سعر Kinan وعمولتها.',
    'Nothing found': 'لم نجد شيئاً', 'Try another word or department.': 'جرّب كلمة أخرى أو قسماً آخر.', 'Added to your shop — it is live': 'أُضيف إلى متجرك وهو معروض الآن', 'Kinan catalogue · Kinan ships it': 'كتالوج Kinan · تشحنه Kinan',
    'Home & Kitchen': 'المنزل والمطبخ', 'Home Décor & Lighting': 'ديكور وإضاءة', 'Garden & Outdoor': 'الحديقة والخارج', 'Pet Supplies': 'مستلزمات الحيوانات', 'Beauty & Personal Care': 'الجمال والعناية', 'Sports & Fitness': 'الرياضة واللياقة',
    'Electronics & Gadgets': 'الإلكترونيات', 'Phone Accessories': 'إكسسوارات الهاتف', 'Car Accessories': 'إكسسوارات السيارات', 'Baby & Kids': 'الرضّع والأطفال', 'Toys & Games': 'الألعاب', 'Fashion & Accessories': 'الأزياء والإكسسوارات',
    'Tools & DIY': 'العدد والأدوات', 'Office & School': 'المكتب والمدرسة', 'Health & Wellness': 'الصحة والعافية', 'Travel & Luggage': 'السفر والحقائب', 'Party & Crafts': 'الحفلات والحِرف', 'Gaming & Accessories': 'الألعاب الإلكترونية وإكسسواراتها',
    'Motorcycle Parts & Gear': 'قطع غيار ومعدات الدراجات النارية', 'Car Spare Parts': 'قطع غيار السيارات', 'Bicycle Parts & Accessories': 'قطع وإكسسوارات الدراجات الهوائية', 'Fishing Tackle': 'مستلزمات الصيد البحري', 'Musical Instruments': 'الآلات الموسيقية',
    'Home Security': 'أمن المنزل', 'Small Appliances': 'الأجهزة المنزلية الصغيرة', 'Electrical & Bathroom Hardware': 'مستلزمات الكهرباء والحمامات',
    // Orders
    'Kinan orders and pays the supplier for every order and ships it to the customer — nothing to do on your side.': 'تطلب Kinan كل طلب من المورد وتدفع له وتشحنه إلى العميل، ولا يلزمك فعل شيء.',
    'Pay this purchase order from your supplier account balance?': 'هل تدفع أمر الشراء هذا من رصيد حسابك لدى المورد؟',
    'Remove all cancelled orders from your list? Kinan keeps its records; they just stop showing here.': 'هل تزيل كل الطلبات الملغاة من قائمتك؟ تحتفظ Kinan بسجلاتها، لكنها لن تظهر هنا.',
    // Earnings
    'Default': 'الافتراضي', 'Make default': 'اجعله الافتراضي', 'Confirm': 'تأكيد', 'Confirmed': 'مؤكَّد', 'Not confirmed': 'غير مؤكَّد', 'Rejected': 'مرفوض', 'Confirm the amount': 'أكّد المبلغ', 'Waiting for test payment': 'بانتظار الدفعة التجريبية', 'Sending': 'قيد الإرسال',
    'Bank account (IBAN)': 'حساب بنكي (IBAN)', 'Account holder (exactly as on the account)': 'صاحب الحساب (كما هو مسجّل تماماً)', 'Payoneer customer ID (optional)': 'رقم عميل Payoneer (اختياري)',
    'Kinan will send the test payment within 1–2 working days. We email you when it is on its way.': 'سترسل Kinan الدفعة التجريبية خلال يوم إلى يومي عمل، ونرسل إليك بريداً عند إرسالها.',
    'Get paid to your Visa / Mastercard or bank with Stripe': 'استلم أموالك على بطاقة Visa أو Mastercard أو حسابك البنكي عبر Stripe',
    'Finish your Stripe setup to use it.': 'أكمل إعداد Stripe لاستخدامه.', 'Finish Stripe setup': 'أكمل إعداد Stripe', 'Connect with Stripe': 'الربط مع Stripe',
    'Stripe checks your identity and account — no test payment needed. Takes about 5 minutes.': 'يتحقق Stripe من هويتك وحسابك دون دفعة تجريبية. يستغرق نحو 5 دقائق.',
    'Account added — Kinan will send the test payment': 'أُضيف الحساب، وسترسل Kinan الدفعة التجريبية', 'Account confirmed ✓': 'تم تأكيد الحساب ✓', 'Remove this payout account?': 'هل تزيل حساب الاستلام هذا؟',
    'No fee ·': 'بلا رسوم ·'
  }, [
    [/^(\d+) open$/, '$1 للمتابعة'],
    [/^Money ready to withdraw: (.+)$/, 'مبلغ جاهز للسحب: \u2066$1\u2069'],
    [/^\(version (.+)\)\. They explain what you may sell, how orders, commission and payouts work, and your rights\.$/, '(نسخة $1). توضّح ما يمكنك بيعه، وكيف تعمل الطلبات والعمولة والسحب، وحقوقك.'],
    [/^(\d+) products ready to sell$/, '$1 منتج جاهز للبيع'],
    [/^· delivery (.+) days$/, '· التوصيل $1 يوماً'], [/^\(from\) · delivery (.+) days$/, '(يبدأ من) · التوصيل $1 يوماً'],
    [/^\*Before Kinan’s commission: (.+)% of this profit\.(?: Delivery to the customer: about (.+) days\.)?$/, function (m, pct, d) { return '*قبل عمولة Kinan: ' + pct + '% من هذا الربح.' + (d ? ' التوصيل إلى العميل: نحو ' + d + ' يوماً.' : ''); }],
    [/^Page (\d+) (?:of|\/) (\d+)$/, 'صفحة $1 من $2'],
    [/^Kinan · ships direct$/, 'Kinan · شحن مباشر'], [/^(\S+) · ships direct$/, '$1 · شحن مباشر'],
    [/^Your price \((\w+)\)$/, 'سعرك ($1)'],
    [/^Margin is before Kinan’s commission \((.+)% of the profit\)\. Cost uses ¥(.+) = 1 (\w+)\.$/, 'الهامش قبل عمولة Kinan ($1% من الربح). التكلفة محسوبة على أن ¥$2 = 1 $3.'],
    [/^(\d+) row\(s\) found\. Uploading…$/, 'وجدنا $1 صفاً. جارٍ الرفع…'],
    [/^(PayPal|Payoneer|Wise) account email$/, 'بريد حساب $1'],
    [/^Test payment sent (.+)\. Amount you received:$/, 'أُرسلت الدفعة التجريبية في $1. المبلغ الذي وصلك:'], [/^(\d+) try\(s\) left$/, 'بقي لك $1 من المحاولات'],
    [/^Minimum to this account: (.+)\. No fee ·$/, 'الحد الأدنى لهذا الحساب: $1. بلا رسوم ·'], [/^Minimum to this account: (.+)\. Fee: (.+) ·$/, 'الحد الأدنى لهذا الحساب: $1. الرسوم: $2 ·'], [/^Fee: (.+) ·$/, 'الرسوم: $1 ·'], [/^\(fee (.+)\)$/, '(الرسوم $1)'],
    [/^You receive (.+)$/, 'يصلك $1'],
    [/^Kinan pays withdrawals on (.+)\. Next payout day:$/, function (m, d) { return 'ترسل Kinan المبالغ يوم ' + days(d) + '. موعد الدفع القادم:'; }],
    [/^([A-Z][a-z]+day) (\d{4}-\d\d-\d\d)$/, function (m, d, date) { return days(d) + ' ' + date; }],
    [/^is waiting — it will be paid on the next payout day,$/, 'قيد الانتظار، وسيُدفع في موعد الدفع القادم:'], [/^is being sent\.$/, 'قيد الإرسال.'], [/^is waiting\.$/, 'قيد الانتظار.'],
    [/^Earnings become available when the buyer receives the order\. Your earnings are your sale price minus the product cost, minus Kinan’s commission: (.+)% of your profit \(sale price − cost\) for products Kinan supplies or buys for you, or (.+)% of the sale price for products you ship yourself\.$/, 'تصبح الأرباح متاحة عندما يستلم المشتري الطلب. أرباحك هي سعر البيع ناقص تكلفة المنتج وعمولة Kinan: $1% من ربحك (سعر البيع − التكلفة) للمنتجات التي توفرها Kinan أو تشتريها لك، أو $2% من سعر البيع للمنتجات التي تشحنها بنفسك.'],
    [/^Commission: (.+)% of profit \((.+)% of the price on products you ship yourself\) · Status: (\w+)$/, function (m, a, b, st) { return 'العمولة: ' + a + '% من الربح (' + b + '% من السعر للمنتجات التي تشحنها بنفسك) · الحالة: ' + (STATUS[st] || st); }]
  ], 'seller');
  // Browser dialogs are not part of the page, so the automatic translation never sees them.
  var ask = window.confirm.bind(window);
  window.confirm = function (text) { return ask(KinanLang.t(String(text))); };
})();
