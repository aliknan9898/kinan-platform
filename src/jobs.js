// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Scheduled background jobs, the clean-up of expired records, and the supplier webhook inbox retry. */
const jobMemory = require('./jobMemory');
const { config } = require('./config');
const db = require('./db');
const sellerAuth = require('./taobao/sellerAuth');
const catalog = require('./services/catalog');
const orders = require('./services/orders');
const warehouse = require('./services/warehouse');
const cjs = require('./services/cj');
const growth = require('./services/growth');
const ops = require('./services/ops');
const seo = require('./seo');
const webhooks = require('./webhooks');
const libya = require('./services/libya');
const weeklyCatalogue = require('./services/weeklyCatalogue');

/** Re-sort every live product into the shop's departments, then tell the owner on Telegram. */
async function runReclassify(s) {
  const st = await s.reclassify({ all: true });
  console.log(`[classify] ${st.total} products: AI ${st.ai}, rules ${st.rules}, not sorted ${st.unsure}, moved ${st.moved}`);
  try {
    const D = s.DEPARTMENTS;
    require('./push').telegram([`🗂 Products re-sorted into departments: ${st.total}`, `AI ${st.ai} · word rules ${st.rules} · not sorted ${st.unsure} · moved ${st.moved}`, '',
      ...Object.entries(st.by_dept).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${D[k]?.emoji || ''} ${D[k]?.en || k}: ${v}`)].join('\n'));
  } catch { /* optional */ }
  return st;
}

/** Remove expired sessions, sign-in states and reset links so the database doesn't grow forever. */
function cleanup(now = Date.now()) {
  let n = 0;
  for (const x of db.sessions.all((s) => s.expires_at < now)) { db.sessions.remove(x.id); n++; }
  for (const x of db.oauthStates.all((s) => (s.expires_at || 0) < now)) { db.oauthStates.remove(x.id); n++; }
  for (const x of db.tokens.all((t) => t.expires_at < now)) { db.tokens.remove(x.id); n++; }
  n += require('./audit').prune(now);
  n += require('./activity').prune(now);
  n += require('./services/notificationCenter').prune(now);
  return n;
}

function retrySupplierInbox() {
  webhooks.processSupplierInbox().catch(() => console.error('[webhooks] supplier inbox unavailable'));
}

// Scheduled jobs are background work: their CJ and AliExpress calls wait behind anything a person is doing
const every = (ms, fn) => setInterval(() => Promise.resolve(require('./cj/client').background(fn)).catch(() => {}), ms).unref();

/** The catalogue's jobs: product imports, category shops, prices, stock, delivery checks and page translations. Nothing here touches orders,
    payouts, accounts or messages to customers, so they can run alone (RUN_JOBS=0 with IMPORT_JOBS=1). */
function startCatalogueJobs() {
  // French, German, Italian and Spanish page texts (docs/LANGUAGES.md): public phrases only, so they run here too
  every(10 * 60e3, () => require('./services/uilang').tick());
  setTimeout(() => require('./services/uilang').tick().catch(() => {}), 90e3).unref?.(); // start translating soon after a deploy
  every(3600e3, catalog.resyncStale);
  // Company shops: opens the shop of every department that has enough products, then adds the new products to each shop
  every(20 * 60e3, jobMemory.track('category-shops', async () => { const r = await require('./services/brandShops').tick(); if (r && (r.opened.length || Object.values(r.filled).some(Boolean))) console.log('[brand-shops]', JSON.stringify(r)); }));
  // delivery eligibility per variant × country: a bounded, quota-aware pass of the verification queue every 5 minutes
  every(5 * 60e3, jobMemory.track('delivery-eligibility', () => require('./services/eligibility').tick()));
  // AliExpress catalog builder (services/aeSourcing.js): every 15 minutes, first run 4 minutes after start
  const sourceAliExpress = jobMemory.track('aliexpress-sourcing', () => require('./services/aeSourcing').tick());
  setTimeout(() => sourceAliExpress().catch(() => {}), 4 * 60e3).unref?.();
  every(15 * 60e3, sourceAliExpress);
  // products staged while the AI was busy: reviewed by the same rules, a few at a time
  every(3 * 60e3, jobMemory.track('aliexpress-review', async () => { const ae = require('./services/aeSourcing'); await ae.mistralTrial(); return ae.reviewStaged(); }));
  every(60e3, jobMemory.track('ai-product-review', () => require('./services/autoreview').tick()));
  // Kinan's supplier products: keep every price at its net margin (AliExpress 10%, others 5%) after all costs (supplier, shipping, card fees)
  every(3600e3, jobMemory.track('catalog-repricing', () => { const r = require('./services/landed').repriceKinan(); if (r.changed) console.log(`[pricing] ${r.changed} product(s) repriced (net: AliExpress ${r.rule.ae_net_margin_pct}%, others ${r.rule.net_margin_pct}%)`);
    console.log(`[pricing] AliExpress cost check ${JSON.stringify(require('./services/landed').costCheck())}`); }));
  every(20 * 60e3, jobMemory.track('supplier-sourcing', () => require('./services/sourcing').tick()));
  every(5 * 60e3, () => require('./services/importDigest').tick()); // jobOwner already limits jobs to one process
  setTimeout(() => Promise.resolve(require('./cj/client').background(() => require('./services/sourcing').tick())).catch(() => {}), 3 * 60e3); // AI catalog builder: the daily batch, and resuming a paused run // eBay: orders in, tracking out, hourly price/stock // AI review of new and changed products
  every(3600e3, async () => { if (new Date().getUTCHours() === 3) await cjs.resyncStale(300); });
  every(3600e3, () => require('./cj/client').background(() => cjs.autoTick()));
  setTimeout(() => require('./cj/client').background(() => cjs.autoTick()).catch((e) => console.warn('[cj] best sellers:', e.message)), 90e3).unref();
}

function startJobs() {
  startCatalogueJobs();
  startPaymentJobs({ taobao: true });
  startBackupJobs();
  startCleanupJobs();
  // Partner API upkeep (fulfilment, webhooks, Shopify connector) when the owner has switched ordering on
  if (require('./partner/pg').enabled()) { try { require('./partner/pg').pool() && require('./partner/http').startWorkers(); } catch (e) { console.warn('[partner] workers not started:', e.message); } }
  try { require('./publicApi').startWorkers(); } catch (e) { console.warn('[public-api] workers not started:', e.message); }
  const updateCatalogue = () => weeklyCatalogue.tick().catch((error) => console.warn('[weekly catalogue]', error.message));
  void updateCatalogue();
  every(5 * 60e3, updateCatalogue);
  every(60e3, () => require('./services/notificationCenter').tick()); // notifications scheduled in Admin
  every(3600e3, async () => { await require('./ship/bookings').checkUnpaid(); require('./services/storedShip').releaseUnpaid(); }); // Kinan Ship: payments the webhook missed, then stored parcels nobody paid for are freed
  every(3600e3, () => require('./services/parcelCare').tidy()); // services on stored parcels: missed payments, unpaid requests, old photos
  every(5 * 60e3, () => require('./services/collect').tick()); // collection plans, and warnings before free storage ends
  every(10 * 60e3, () => require('./services/weeklyOffers').tick()); // weekly offers, on the day and hour chosen in Admin (off until then)
  every(3600e3, () => require('./ship/tracking').refreshDue()); // Kinan Ship: tracking from DHL, UPS and 17TRACK, and late parcels
  every(10 * 60e3, jobMemory.track('product-media', () => require('./services/media').tick())); // supplier photos → Kinan's own storage (off unless R2_* is set)
  every(3600e3, async () => { if (new Date().getUTCHours() === 3) require('./services/account').redactDeletedOrders(); }); // retention for deleted accounts (off unless ORDER_PII_RETENTION_DAYS is set)
  every(3600e3, async () => { if (new Date().getUTCHours() === 3) require('./services/kycRetention').run(); }); // identity data of closed shops (off unless SELLER_ID_RETENTION_MONTHS is set)
  every(config.orderSyncMinutes * 60e3, orders.syncOpen);
  every(30 * 60e3, () => require('./services/tracking').refreshOpen()); // parcel steps + milestone notices (left the country, arrived, out for delivery, delivered)
  every(6 * 3600e3, sellerAuth.refreshAllDue);
  every(3600e3, async () => warehouse.releaseExpired());
  every(10 * 60e3, async () => warehouse.retrySettlements()); // shipping settlements that failed at dispatch
  every(3600e3, async () => { growth.payReferrals(); growth.wishlistAlerts(); });
  every(15 * 60e3, async () => growth.cartReminders());
  // delivery check of the live catalogue (≤15 days): once after this update, then it resumes until done
  // Once: fetch each AliExpress product's option photos, so choosing a colour shows that colour
  setTimeout(async () => {
    if (db.settings.get('ae_option_photos_v1')) return;
    db.settings.insert({ id: 'ae_option_photos_v1', at: Date.now() });
    const ae = require('./services/aliexpress'); let n = 0; let withPics = 0;
    for (const l of db.listings.all((x) => x.source === 'aliexpress' && x.ae_product_id && ['active', 'private'].includes(x.status))) {
      try { const u = await ae.resync(l); n++; if ((u?.skus || []).some((s) => s.image)) withPics++; } catch { /* next */ }
      await new Promise((r) => setTimeout(r, 1500));
    }
    console.log(`[ae-option-photos] ${n} AliExpress products refreshed, ${withPics} with option photos`);
  }, 150e3).unref?.();
  setTimeout(() => { if (!db.settings.get('delivery_audit_v1')) { db.settings.insert({ id: 'delivery_audit_v1', at: Date.now() }); require('./cj/client').background(jobMemory.track('delivery-audit-start', () => require('./services/deliveryAudit').run({ restart: true }))).catch((e) => console.warn('[delivery-audit]', e.message)); } }, 90e3).unref?.();
  every(30 * 60e3, jobMemory.track('delivery-audit', () => require('./services/deliveryAudit').tick()));
  // Libya: stock held by unconfirmed orders goes back once their hold expires
  if (libya.operationsAvailable()) every(15 * 60e3, async () => libya.releaseExpired());
  every(5 * 60e3, () => require('./services/deals').tick());
  // Operations centre: alerts and system tasks follow the exceptions queue (one per cause, closed when it is fixed)
  every(5 * 60e3, async () => { const items = require('./services/exceptions').collect(); require('./services/adminNotifications').syncFromExceptions(items); require('./services/adminTasks').syncFromExceptions(items); });
  every(60e3, () => require('./services/telegram').tick()); // link the owner's Telegram; morning report // today's deals: new ones at midnight (Malta)
  setTimeout(() => require('./services/deals').tick().catch(() => {}), 20e3); // abandoned cart: after 1 hour, then after a day with a code
  every(10 * 60e3, () => require('./services/translate').translatePending());
  every(15 * 60e3, jobMemory.track('ebay-sync', () => require('./services/ebay').tick()));
  every(3600e3, () => require('./services/points').settle()); // Kinan points for delivered orders
  every(3600e3, jobMemory.track('google-keywords', () => require('./services/keywords').tick()));
  setTimeout(() => {
    const L = require('./services/landed'); const r = L.repriceKinan();
    console.log(`[pricing] start: ${r.changed} product(s) repriced (${r.sku_up} options up, ${r.sku_down} down) — rule ${JSON.stringify(r.rule)} samples ${JSON.stringify(r.samples.slice(0, 4))}`);
    if (r.changed && !db.settings.get('pricing_net20_v1')) { db.settings.insert({ id: 'pricing_net20_v1', at: Date.now(), ...r }); require('./push').telegram(`💷 New prices: ${r.changed} Kinan products repriced so Kinan keeps ${r.rule.ae_net_margin_pct}% on AliExpress and ${r.rule.net_margin_pct}% on other suppliers after supplier price, shipping and card fees (${r.sku_up} options up, ${r.sku_down} down). EU orders now include the €3 import duty and handling at checkout.`).catch(() => {}); }
  }, 90e3).unref?.();
  // free trends engine: Google search suggestions scanned once a day (a batch each hour), then product keywords
  every(3600e3, async () => { const t = require('./services/trends'); await t.tick(); t.enrich(); });
  setTimeout(() => { const t = require('./services/trends'); t.tick().then(() => t.enrich()).catch((e) => console.warn('[trends]', e.message)); }, 6 * 60e3).unref?.(); // Google Keyword Planner: real search keywords for products
  setTimeout(() => require('./cj/client').background(() => require('./services/keywords').checkAccount()).catch((e) => console.warn('[keywords] check:', e.message)), 45e3);
  every(5 * 60e3, () => require('./services/payouts').tick()); // PayPal payouts follow-up and payout-day sending // checked every 20 min (a deploy no longer pushes it back an hour); it only runs when there is room today
  every(3600e3, async () => { const b = require('./services/banggood'); await b.updateTick(); const h = new Date().getUTCHours(); if (h === 4) await b.resyncStale(300); if (h === 5) await b.refreshLimits(); });
  every(30 * 60e3, () => require('./services/nss').tick());
  every(30 * 60e3, () => require('./services/sfcFulfil').tick());
  every(30 * 60e3, () => require('./services/chinadivision').tick());
  every(3600e3, async () => { const sz = require('./services/seasonal'); sz.autoStart(); await sz.polish('christmas', 40); }); // also resumes an import CJ's limits paused
  every(3600e3, jobMemory.track('catalog-copy', () => require('./services/ai').tick()));
  every(3 * 3600e3, () => seo.indexNowTick().catch((e) => console.warn('[seo] IndexNow:', e.message)));
  setTimeout(() => seo.indexNowTick().catch((e) => console.warn('[seo] IndexNow:', e.message)), 5 * 60e3).unref();
  setTimeout(() => require('./services/translate').translatePending().catch(() => {}), 30e3).unref();
}

/** Card payments: Stripe events that were received but not finished, and payments whose webhook failed or never came.
    Finishing a paid order does everything a payment normally does (supplier purchase, customer email). Count what waits with
    scripts/jobs-backlog.js before switching this on. Taobao messages share the inbox; only the full job owner handles them. */
function startPaymentJobs({ taobao = false } = {}) {
  every(30e3, () => webhooks.processInbox(taobao ? {} : { sources: ['stripe'] }));
  every(3600e3, () => webhooks.checkUnpaidCards());
}

/** Copies of the database: the nightly email, and the encrypted off-site copy in the private R2 bucket (off until
    BACKUP_ENCRYPTION_KEY and the R2 keys are set). */
function startBackupJobs() {
  every(3600e3, async () => { if (new Date().getUTCHours() === 2) await ops.dailyBackup(); });
  every(3600e3, () => require('./services/backup').tick());
}

/** Expired sessions, sign-in states, reset links and old log entries. */
function startCleanupJobs() { every(3600e3, async () => cleanup()); }

/** Only some groups (JOB_GROUPS / IMPORT_JOBS, see src/jobOwner.js). */
function startGroups(groups) {
  const start = { imports: startCatalogueJobs, payments: startPaymentJobs, backups: startBackupJobs, cleanup: startCleanupJobs };
  for (const g of groups) start[g]();
}

module.exports = { startGroups, runReclassify, cleanup, retrySupplierInbox, startCatalogueJobs, startJobs };
