// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * A notification for every operation a customer or a seller completes (src/activity.js lists them):
 *  - Admin's bell gets a line. Orders, returns, money and shop checks get their own line and a push; routine actions
 *    (cart, wishlist, sign-in…) share one unread line per kind with a count, so they never bury an urgent alert.
 *  - The person gets a confirmation in the bell of the app they used (no push: they have just done it), except for
 *    security changes, which also go to their phones.
 * Nothing here repeats an operation that services announce themselves (paid orders, tracking, payouts sent…).
 */
const db = require('../db');

// Own line in the admin feed, with the push that comes with it: [type, priority, admin section, Arabic title]
const IMPORTANT = {
  'Cancelled an order': ['order', 'warning', 'orders', 'ألغى عميل طلباً'],
  'Cancelled an order (Libya)': ['order', 'warning', 'libya', 'ألغى عميل طلباً في ليبيا'],
  'Asked for a return': ['order', 'warning', 'returns', 'طلب إرجاع جديد'],
  'Asked to ship stored items': ['order', 'info', 'orders', 'طلب شحن الأغراض المخزّنة'],
  'Asked for an item': ['task', 'info', 'requests', 'طلب توفير منتج جديد'],
  'Accepted an item offer': ['order', 'info', 'requests', 'قُبل عرض توفير منتج'],
  'Wrote a review': ['task', 'info', 'reviews', 'تقييم جديد للمراجعة'],
  'Sent verification documents': ['task', 'warning', 'sellers', 'وثائق تحقق بائع للمراجعة'],
  'Asked for a withdrawal': ['task', 'warning', 'payouts', 'طلب سحب جديد'],
  'Added a payout method': ['task', 'warning', 'payouts', 'أضاف بائع حساب سحب'],
  'Deleted the account': ['system', 'info', 'users', 'حُذف حساب']
};
// Announced to Admin elsewhere (or not worth a line because another one says the same)
const ADMIN_SKIP = new Set(['Placed an order (Libya)', 'Confirmed a card payment', 'Paid from the wallet', 'Paid (demo)', 'Started a card payment']);

// Confirmation for the person: [title, Arabic title, link, push?]. An action that is not here gets none
// (typing a cart, wishlist hearts, signing out, list clean-up, or a service already tells them).
const order = (r) => `/#/orders/${r.ref}`;
const CONFIRM = {
  'Signed in': ['New sign-in to your account', 'تسجيل دخول جديد إلى حسابك'],
  'Signed in with Apple': ['New sign-in to your account', 'تسجيل دخول جديد إلى حسابك'],
  'Signed in with Google': ['New sign-in to your account', 'تسجيل دخول جديد إلى حسابك'],
  'Signed in with phone': ['New sign-in to your account', 'تسجيل دخول جديد إلى حسابك'],
  'Created an account': ['Welcome to Kinan. Your account is ready', 'أهلاً بك في Kinan، حسابك جاهز'],
  'Changed the password': ['Your password was changed. If it was not you, reset it now', 'تم تغيير كلمة المرور. إن لم تكن أنت، فأعد تعيينها الآن', null, true],
  'Updated the profile': ['Your profile was updated', 'تم تحديث ملفك الشخصي', '/#/account'],
  'Updated addresses': ['Your addresses were updated', 'تم تحديث عناوينك', '/#/account'],
  'Asked for an item': ['We received your item request', 'استلمنا طلب المنتج', '/#/request'],
  'Accepted an item offer': ['You accepted the offer', 'قبلت العرض', '/#/request'],
  'Placed an order': ['Your order was created', 'تم إنشاء طلبك', '/#/orders'],
  'Placed an order (Libya)': ['Your order was created', 'تم إنشاء طلبك', '/ly#/orders'],
  'Cancelled an order (Libya)': ['Your order was cancelled', 'تم إلغاء طلبك', '/ly#/orders'],
  'Answered a quality check': ['We received your answer about the photos', 'استلمنا ردك على صور الفحص', order],
  'Asked to ship stored items': ['We are preparing your stored items for shipping', 'نجهّز أغراضك المخزّنة للشحن', '/#/orders'],
  'Paid shipping due': ['Your shipping payment was received', 'استلمنا دفعة الشحن', order],
  'Saved a card': ['A payment card is being added to your account', 'تجري إضافة بطاقة دفع إلى حسابك', '/#/account'],
  'Removed a saved card': ['A saved card was removed', 'أُزيلت بطاقة محفوظة', '/#/account'],
  'Paid for a gift card': ['Your gift card is paid', 'تم دفع بطاقة الهدية', '/#/account'],
  'Asked for a return': ['We received your return request', 'استلمنا طلب الإرجاع', order],
  'Wrote a review': ['Thank you. We check your review before it is shown', 'شكراً لك. نراجع تقييمك قبل نشره', order],
  'Added a product': ['Your product was added', 'تمت إضافة منتجك', '/seller#/products'],
  'Added a product from AliExpress': ['Your product was added', 'تمت إضافة منتجك', '/seller#/products'],
  'Added a product from Banggood': ['Your product was added', 'تمت إضافة منتجك', '/seller#/products'],
  'Added a product from CJ': ['Your product was added', 'تمت إضافة منتجك', '/seller#/products'],
  'Added a product by hand': ['Your product was added', 'تمت إضافة منتجك', '/seller#/products'],
  'Added a Kinan catalogue product': ['Your product was added', 'تمت إضافة منتجك', '/seller#/products'],
  'Uploaded products in bulk': ['Your product file was processed', 'تمت معالجة ملف المنتجات', '/seller#/products'],
  'Edited a product': ['Your product was updated', 'تم تحديث منتجك', '/seller#/products'],
  'Refreshed a product from the supplier': ['Your product was refreshed', 'تم تحديث بيانات منتجك من المورد', '/seller#/products'],
  'Removed products': ['Products were removed from your shop', 'أُزيلت منتجات من متجرك', '/seller#/products'],
  'Updated the shop profile': ['Your shop details were updated', 'تم تحديث بيانات متجرك', '/seller'],
  'Accepted the seller terms': ['You accepted the Seller Terms', 'وافقت على شروط البائعين', '/seller'],
  'Removed a payout method': ['A payout account was removed', 'أُزيل حساب سحب من متجرك', '/seller#/earnings', true],
  'Confirmed a payout method': ['Your payout account was checked', 'تم التحقق من حساب السحب', '/seller#/earnings'],
  'Changed the default payout method': ['Your default payout account was changed', 'تغيّر حساب السحب الأساسي', '/seller#/earnings', true],
  'Asked for a withdrawal': ['We received your withdrawal request', 'استلمنا طلب السحب', '/seller#/earnings'],
  'Changed eBay settings': ['Your eBay settings were saved', 'تم حفظ إعدادات eBay', '/seller#/ebay'],
  'Disconnected eBay': ['eBay was disconnected from your shop', 'تم فصل eBay عن متجرك', '/seller#/ebay'],
  'Listed products on eBay': ['Your products were sent to eBay', 'أُرسلت منتجاتك إلى eBay', '/seller#/ebay'],
  'Ended an eBay listing': ['An eBay listing was ended', 'أُنهي عرض على eBay', '/seller#/ebay']
};

/** Called by src/activity.js with the row it has just stored. Failed attempts raise nothing. */
function announce(row) {
  if (!row?.ok || !row.actor?.id) return;
  // No e-mail here: employees who may read the feed are not all allowed to see customer details
  const who = `${row.actor.role === 'seller' ? 'Seller' : 'Customer'}: ${row.actor.name || 'Kinan account'}`;
  const code = row.ref ? ` · ${row.ref.slice(-8).toUpperCase()}` : '';
  if (!ADMIN_SKIP.has(row.action)) {
    const x = IMPORTANT[row.action];
    require('./adminNotifications').notify({
      type: x ? x[0] : row.category === 'orders' || row.category === 'payments' ? 'order' : 'system', priority: x ? x[1] : 'info',
      title: row.action, message: `${who}${code}`, action_url: `/admin#section/${x ? x[2] : 'activity'}`,
      key: x ? `op:${row.id}` : `op:${row.action}`, quiet: !x, ...(x ? { ar: { title: x[3] } } : {})
    });
  }
  const c = CONFIRM[row.action];
  if (!c || !db.users.get(row.actor.id)) return;
  const link = typeof c[2] === 'function' ? (row.ref ? c[2](row) : '/#/orders') : c[2];
  require('../push').toUser(row.actor.id, { title: c[0], body: '', ar: { title: c[1], body: '' }, url: link || (row.actor.role === 'seller' ? '/seller' : '/shop'), tag: `op-${row.id}`, silent: !c[3] });
}

module.exports = { announce, IMPORTANT, CONFIRM, ADMIN_SKIP };
