// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * One-off notices to all sellers, sent by the owner from Admin → Sellers (never automatically).
 * Each seller gets each notice once (the mail key), so pressing the button again only reaches sellers who joined since.
 */
const db = require('../../db');
const mailer = require('../../mailer');
const { config } = require('../../config');

const base = () => (config.publicBaseUrl || 'https://kinan.shop').replace(/\/+$/, '');

const NOTICES = {
  'company-uk-2026-12': () => {
    const o = config.operator;
    return {
      subject: 'Kinan is now operated by KINAN COMMERCE LTD',
      title: 'An update about who runs Kinan',
      lines: [
        `From 1 December 2026, Kinan is operated by ${o.name}, a company registered in ${o.registeredIn} (company no. ${o.companyNumber}), registered office: ${o.address}.`,
        'Nothing changes for you: your shop, products, orders, balance and payouts stay exactly as they are, and the Seller Terms you accepted stay the same.',
        `The company is now the other party to your Seller Terms. The updated Seller Terms, Terms of Service and Privacy Policy name the company; they are governed by the laws of ${o.registeredIn}, and privacy questions can also go to the UK Information Commissioner's Office (ICO).`,
        'If you have a question, simply reply to this email.'
      ],
      button: { text: 'Read the Seller Terms', url: `${base()}/seller-terms` },
      ar: {
        subject: 'Kinan تُدار الآن من قِبل شركة KINAN COMMERCE LTD',
        title: 'تحديث حول الجهة التي تدير Kinan',
        lines: [
          `اعتباراً من 1 ديسمبر 2026، تُدار Kinan من قِبل شركة ${o.name}، المسجّلة في إنجلترا وويلز برقم ${o.companyNumber}، ومقرها المسجّل: ${o.address}.`,
          'لا شيء يتغيّر بالنسبة لك: متجرك ومنتجاتك وطلباتك ورصيدك وسحوباتك تبقى كما هي، وشروط البائعين التي وافقت عليها لم تتغيّر.',
          'أصبحت الشركة هي الطرف الآخر في شروط البائعين. تذكر شروط البائعين وشروط الخدمة وسياسة الخصوصية المحدّثة اسم الشركة، وتخضع لقوانين إنجلترا وويلز، ويمكن توجيه أسئلة الخصوصية أيضاً إلى مكتب مفوّض المعلومات في المملكة المتحدة (ICO).',
          'إن كان لديك أي سؤال، يكفي أن ترد على هذه الرسالة.'
        ],
        button: { text: 'اقرأ شروط البائعين', url: `${base()}/seller-terms` }
      }
    };
  }
};

/** Sellers who get notices: every shop except removed accounts, with an e-mail address; the Kinan store is skipped. */
function recipients() {
  const out = [];
  for (const s of db.sellers.peek((x) => !x.official && !x.system && ['active', 'paused', 'pending', 'suspended'].includes(x.status))) {
    const u = db.users.get(s.user_id);
    if (u?.email && u.status !== 'deleted' && !/\.invalid$/i.test(u.email)) out.push({ seller: s, email: u.email });
  }
  return out;
}
const keyOf = (id, sellerId) => `notice:${id}:${sellerId}`;

/** What the button would do: the notice, how many sellers get it now, how many already had it. */
function preview(id) {
  const make = NOTICES[id]; if (!make) return null;
  const all = recipients();
  const sent = all.filter((r) => db.mail.find((m) => m.key === keyOf(id, r.seller.id))).length;
  const n = make();
  return { id, subject: n.subject, lines: n.lines, ar: n.ar, total: all.length, already_sent: sent, to_send: all.length - sent };
}

/** Send a notice to every seller who has not had it yet. */
async function send(id) {
  const make = NOTICES[id]; if (!make) return null;
  const n = make(); let sent = 0; let skipped = 0; let failed = 0;
  for (const r of recipients()) {
    const key = keyOf(id, r.seller.id);
    if (db.mail.find((m) => m.key === key)) { skipped++; continue; }
    const m = await mailer.send({ to: r.email, key, kind: 'seller', app: 'seller', ...n });
    if (m?.status === 'failed') failed++; else sent++;
  }
  return { id, sent, skipped, failed };
}

module.exports = { NOTICES, preview, send, recipients };
