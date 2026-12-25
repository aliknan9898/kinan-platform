// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Double-entry accounting engine and treasury controls (base currency GBP).
   Built on src/erp/ledger.js (idempotent, balanced, append-only postings) and src/erp/pg.js (transactions).

   Every posting has two halves:
     build*Lines(data)   pure: validates input and returns ledger lines with exact GBP pennies (balanced by construction)
     post*(client, …)    writes those lines in the caller's transaction (erp.tx), once per idempotency key
   Supported currencies: EUR, GBP, USD, CNH. Each line keeps original_currency, original_amount and fx_rate_to_gbp.

   Chart of accounts used here (account_code):
     STRIPE_CLEARING, STRIPE_FEES, SALES_REVENUE, SHIPPING_COLLECTED, COGS_SUPPLIER, WORLDFIRST_CNH_WALLET,
     WISE_GBP, WISE_EUR, WISE_USD, CARRIER_PREPAID_USD, BANK_FEES, FX_GAIN_LOSS,
     SHIPPING_EXPENSE_DDP, REPACKAGING_EXPENSE, PACKAGING_MATERIALS_EXPENSE,
     SHIPPING_COST_RECOVERY, SHIPPING_MARGIN (posted by autoConsolidationService.allocateConsolidatedCostToOrders),
     SALES_RETURNS_ALLOWANCES, STORE_CREDIT_LIABILITY, RETURNS_GOODWILL_EXPENSE (returns, services/orders/rmaService.js)

   NOT wired into checkout, the Stripe webhook or any scheduled job yet (owner approval required). */
'use strict';
const ledger = require('../../erp/ledger');
const { scaled, fixed, toGbpPence } = require('../../erp/calc');

const CURRENCIES = ['EUR', 'GBP', 'USD', 'CNH'];
const PLATFORMS = ['TAOWORLD', 'TAOBAO', '1688'];
const ACCOUNTS = Object.freeze({
  STRIPE_CLEARING: 'STRIPE_CLEARING', STRIPE_FEES: 'STRIPE_FEES', SALES_REVENUE: 'SALES_REVENUE', SHIPPING_COLLECTED: 'SHIPPING_COLLECTED',
  COGS_SUPPLIER: 'COGS_SUPPLIER', WORLDFIRST_CNH_WALLET: 'WORLDFIRST_CNH_WALLET', CARRIER_PREPAID_USD: 'CARRIER_PREPAID_USD',
  WISE: { GBP: 'WISE_GBP', EUR: 'WISE_EUR', USD: 'WISE_USD' }, BANK_FEES: 'BANK_FEES', FX_GAIN_LOSS: 'FX_GAIN_LOSS',
  SHIPPING_EXPENSE_DDP: 'SHIPPING_EXPENSE_DDP', REPACKAGING_EXPENSE: 'REPACKAGING_EXPENSE', PACKAGING_MATERIALS_EXPENSE: 'PACKAGING_MATERIALS_EXPENSE',
  SHIPPING_COST_RECOVERY: 'SHIPPING_COST_RECOVERY', SHIPPING_MARGIN: 'SHIPPING_MARGIN',
  SALES_RETURNS_ALLOWANCES: 'SALES_RETURNS_ALLOWANCES', STORE_CREDIT_LIABILITY: 'STORE_CREDIT_LIABILITY', RETURNS_GOODWILL_EXPENSE: 'RETURNS_GOODWILL_EXPENSE'
});
const WALLETS = [{ account: 'WORLDFIRST_CNH_WALLET', currency: 'CNH' }, { account: 'CARRIER_PREPAID_USD', currency: 'USD' }];

const num = (v, def) => (v === undefined || v === '' ? def : v);
const settings = () => ({
  perOrderCnh: num(process.env.ERP_AUTOPAY_MAX_CNH, '1400'),
  perOrderGbp: num(process.env.ERP_AUTOPAY_MAX_GBP, '150'),
  dailyCnh: num(process.env.ERP_AUTOPAY_DAILY_CAP_CNH, '7000'),
  // Used only when Stripe's real fee cannot be read. Deliberately pessimistic (international card + FX conversion).
  feePct: num(process.env.ERP_STRIPE_FALLBACK_FEE_PCT, '3.25'),
  feeFixedGbp: num(process.env.ERP_STRIPE_FALLBACK_FEE_FIXED_GBP, '0.20'),
  maxSpreadPct: num(process.env.ERP_MAX_FX_SPREAD_PCT, '5')
});
const fail = (code, message, status = 400) => Object.assign(new Error(message), { code, status });
let log = console;
/** Tests replace the logger to capture warnings. */
function setLogger(l) { log = l || console; }

function currency(c, allowed = CURRENCIES, field = 'currency') {
  const cur = String(c || '').toUpperCase();
  if (!allowed.includes(cur)) throw fail('LEDGER_BAD_CURRENCY', `${field} must be one of ${allowed.join(', ')} (got ${JSON.stringify(c)})`);
  return cur;
}
function rateFor(cur, rate, field) {
  if (cur === 'GBP') return '1';
  if (rate === undefined || rate === null || !(scaled(rate, 8, field) > 0n)) throw fail('LEDGER_FX_REQUIRED', `${field} is required for ${cur}`);
  return fixed(scaled(rate, 8, field), 8);
}
/** One ledger line with an exact GBP amount in pennies. */
function line(account, type, cur, amount, rate, pence, description, extra = {}) {
  if (pence <= 0n) return null; // zero lines are dropped (e.g. no packaging cost)
  return { account_code: account, entry_type: type, original_currency: cur, original_amount: fixed(scaled(amount, 4), 4), fx_rate_to_gbp: rate, amount_gbp: fixed(pence, 2), description, ...extra };
}
/** GBP line whose original amount IS the pennies (rounding / spread lines). */
const gbpLine = (account, type, pence, description) => line(account, type, 'GBP', fixed(pence, 2), '1', pence, description);

/** Debit and credit totals in pennies of a set of lines (used by tests and as a final guard). */
function totals(lines) {
  let debit = 0n; let credit = 0n;
  for (const l of lines) { const p = scaled(l.amount_gbp, 2); if (l.entry_type === 'DEBIT') debit += p; else credit += p; }
  return { debit_gbp: fixed(debit, 2), credit_gbp: fixed(credit, 2), balanced: debit === credit && debit > 0n };
}
function balancedOrThrow(lines) {
  const t = totals(lines);
  if (!t.balanced) throw fail('LEDGER_UNBALANCED', `internal error: lines do not balance (${t.debit_gbp} vs ${t.credit_gbp})`, 500);
  return lines;
}

// ---------------------------------------------------------------------------------------------------------------
// 1. Customer order paid (Stripe)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Stripe's real gross / fee / net for a PaymentIntent, in GBP pennies.
 * Missing permission (restricted key without balance read) or a charge not yet settled → { source: 'fallback' } and a
 * warning; the caller then books an ESTIMATED fee. Any other error (network, 5xx) is thrown so the caller retries.
 * Call this BEFORE opening the database transaction, and pass the result as orderData.settlement.
 */
async function resolveStripeSettlement(orderData, { stripeApi = require('../../payments/stripe') } = {}) {
  const pi = orderData.payment_intent_id;
  let bt = null;
  try { bt = await stripeApi.retrieveBalanceTransaction(pi); } catch (e) {
    const denied = e.httpStatus === 401 || e.httpStatus === 403 || /permission/i.test(e.message || '');
    if (!denied) throw e;
    log.warn(`[ledger] Stripe balance transaction not readable for ${pi} (${e.httpStatus || ''} ${e.message}); using fallback fee rate`);
    return { source: 'fallback', reason: 'permission_denied' };
  }
  if (!bt) {
    log.warn(`[ledger] no Stripe balance transaction yet for ${pi}; using fallback fee rate`);
    return { source: 'fallback', reason: 'not_settled' };
  }
  if (String(bt.currency).toUpperCase() !== 'GBP') throw fail('LEDGER_SETTLEMENT_CURRENCY', `Stripe settles in ${bt.currency}, expected GBP`, 409);
  const gross = BigInt(bt.amount); const fee = BigInt(bt.fee); const net = BigInt(bt.net);
  if (gross - fee !== net || gross <= 0n || fee < 0n) throw fail('LEDGER_SETTLEMENT_MISMATCH', `Stripe balance transaction ${bt.id} does not add up`, 409);
  return { source: 'stripe', balance_transaction_id: bt.id, gross_pence: gross, fee_pence: fee, net_pence: net, exchange_rate: bt.exchange_rate ?? null };
}

/**
 * Lines for a paid order:  DEBIT STRIPE_CLEARING (net) + STRIPE_FEES (fee) = CREDIT SALES_REVENUE + SHIPPING_COLLECTED.
 * orderData: { order_id, payment_intent_id, currency (EUR|GBP|USD), goods_amount, shipping_amount,
 *              fx_rate_to_gbp (needed for EUR/USD when Stripe gives no exchange rate), settlement }
 */
function buildOrderPaidLines(orderData) {
  const cur = currency(orderData.currency, ['EUR', 'GBP', 'USD'], 'order currency');
  const goods = scaled(orderData.goods_amount, 4, 'goods_amount');
  const ship = scaled(orderData.shipping_amount ?? 0, 4, 'shipping_amount');
  if (goods + ship <= 0n) throw fail('LEDGER_BAD_AMOUNT', 'order total must be positive');
  const s = orderData.settlement || { source: 'fallback', reason: 'not_provided' };
  const total = fixed(goods + ship, 4);

  let rate; let gross; let fee; let net;
  if (s.source === 'stripe') {
    rate = cur === 'GBP' ? '1' : rateFor(cur, s.exchange_rate ?? orderData.fx_rate_to_gbp, 'exchange rate');
    gross = s.gross_pence; fee = s.fee_pence; net = s.net_pence;
    if (cur === 'GBP' && gross !== toGbpPence(total, '1')) throw fail('LEDGER_SETTLEMENT_MISMATCH', `Stripe charged ${fixed(gross, 2)} GBP but the order total is ${total} GBP`, 409);
  } else {
    const cfg = settings();
    rate = rateFor(cur, orderData.fx_rate_to_gbp, 'fx_rate_to_gbp');
    gross = toGbpPence(total, rate);
    // fee = gross × pct% + fixed, rounded half-up to the penny
    fee = (gross * scaled(cfg.feePct, 4) * 2n + 1000000n) / 2000000n + scaled(cfg.feeFixedGbp, 2);
    if (fee >= gross) fee = gross - 1n;
    net = gross - fee;
  }
  // Shipping converted on its own; revenue takes the remainder so credits equal Stripe's gross exactly.
  const shipPence = ship > 0n ? toGbpPence(fixed(ship, 4), rate) : 0n;
  const goodsPence = gross - shipPence;
  if (goodsPence <= 0n) throw fail('LEDGER_BAD_AMOUNT', 'shipping exceeds the amount charged');
  const est = s.source === 'stripe' ? '' : ' [ESTIMATED Stripe fee]';
  const ref = `order ${orderData.order_id} (${orderData.payment_intent_id})`;
  const o = { order_id: orderData.order_id };
  return {
    estimated: s.source !== 'stripe',
    lines: balancedOrThrow([
      gbpLine(ACCOUNTS.STRIPE_CLEARING, 'DEBIT', net, `Stripe net settlement, ${ref}${est}`),
      gbpLine(ACCOUNTS.STRIPE_FEES, 'DEBIT', fee, `Stripe fee, ${ref}${est}`),
      line(ACCOUNTS.SALES_REVENUE, 'CREDIT', cur, fixed(goods, 4), rate, goodsPence, `Sales revenue, ${ref}`),
      line(ACCOUNTS.SHIPPING_COLLECTED, 'CREDIT', cur, fixed(ship, 4), rate, shipPence, `Shipping collected, ${ref}`)
    ].filter(Boolean).map((l) => ({ ...l, ...o })))
  };
}

async function postCustomerOrderPaid(client, orderData, deps = {}) {
  if (!orderData?.order_id || !/^pi_\w+$/.test(String(orderData.payment_intent_id || ''))) throw fail('LEDGER_BAD_INPUT', 'order_id and a Stripe payment_intent_id are required');
  const data = orderData.settlement ? orderData : { ...orderData, settlement: await resolveStripeSettlement(orderData, deps) };
  const { lines, estimated } = buildOrderPaidLines(data);
  const r = await ledger.post(client, { key: `stripe:${orderData.payment_intent_id}:paid`, order_id: orderData.order_id, description: `Order paid ${orderData.order_id}`, lines });
  return { ...r, estimated_fee: estimated };
}

// ---------------------------------------------------------------------------------------------------------------
// 2. China procurement (TaoWorld / Taobao / 1688, paid from WorldFirst UK CNH)
// ---------------------------------------------------------------------------------------------------------------

/** procurementData: { order_id, supplier_platform, supplier_order_ref, amount_cnh, fx_cnh_to_gbp } */
function buildProcurementLines(p) {
  const platform = String(p.supplier_platform || '').toUpperCase();
  if (!PLATFORMS.includes(platform)) throw fail('LEDGER_BAD_INPUT', `supplier_platform must be one of ${PLATFORMS.join(', ')}`);
  if (!p.supplier_order_ref) throw fail('LEDGER_BAD_INPUT', 'supplier_order_ref is required');
  const rate = rateFor('CNH', p.fx_cnh_to_gbp, 'fx_cnh_to_gbp');
  const amount = fixed(scaled(p.amount_cnh, 4, 'amount_cnh'), 4);
  const pence = toGbpPence(amount, rate);
  if (pence <= 0n) throw fail('LEDGER_BAD_AMOUNT', 'amount_cnh must be positive');
  const d = `${platform} purchase ${p.supplier_order_ref} for order ${p.order_id}, paid from WorldFirst UK (CNH)`;
  return balancedOrThrow([
    line(ACCOUNTS.COGS_SUPPLIER, 'DEBIT', 'CNH', amount, rate, pence, d, { order_id: p.order_id }),
    line(ACCOUNTS.WORLDFIRST_CNH_WALLET, 'CREDIT', 'CNH', amount, rate, pence, d, { order_id: p.order_id })
  ]);
}

/** Books a supplier purchase. Refused unless the order passed checkAutoPayCap (AUTO_APPROVED) or the owner APPROVED it. */
async function postChinaProcurement(client, p) {
  const lines = buildProcurementLines(p);
  const ok = (await client.query('SELECT status, amount_cnh FROM procurement_approvals WHERE order_id = $1', [p.order_id])).rows[0];
  if (!ok || !['AUTO_APPROVED', 'APPROVED'].includes(ok.status)) throw fail('ERP_PROCUREMENT_NOT_APPROVED', `order ${p.order_id} is ${ok ? ok.status : 'not checked'}: supplier payment needs approval`, 409);
  if (scaled(p.amount_cnh, 4) > scaled(ok.amount_cnh, 4)) throw fail('ERP_PROCUREMENT_OVER_APPROVAL', `order ${p.order_id}: ${p.amount_cnh} CNH is more than the ${ok.amount_cnh} CNH approved`, 409);
  return ledger.post(client, { key: `procurement:${String(p.supplier_platform).toUpperCase()}:${p.supplier_order_ref}`, order_id: p.order_id, description: 'China procurement', lines });
}

// ---------------------------------------------------------------------------------------------------------------
// 3. Treasury transfers (Wise Business → WorldFirst UK CNH, Wise Business → SFC / 4PX USD wallet)
// ---------------------------------------------------------------------------------------------------------------

/**
 * transferData: { transfer_id, route: 'WISE_TO_WORLDFIRST' | 'WISE_TO_CARRIER', carrier ('SFC'|'4PX', carrier route),
 *   source_currency, source_amount (total taken from Wise, fee included), source_fx_to_gbp,
 *   fee_amount (Wise fee inside source_amount, optional), target_amount, target_fx_to_gbp (mid-market rate),
 *   allow_large_spread (owner override) }
 *   CREDIT WISE_<cur> (source)  =  DEBIT target wallet + DEBIT BANK_FEES + DEBIT/CREDIT FX_GAIN_LOSS (spread)
 */
function buildTreasuryLines(t) {
  const routes = { WISE_TO_WORLDFIRST: { src: ['GBP', 'EUR'], tgt: 'CNH', account: ACCOUNTS.WORLDFIRST_CNH_WALLET }, WISE_TO_CARRIER: { src: ['GBP', 'EUR', 'USD'], tgt: 'USD', account: ACCOUNTS.CARRIER_PREPAID_USD } };
  const route = routes[t.route];
  if (!route) throw fail('LEDGER_BAD_INPUT', 'route must be WISE_TO_WORLDFIRST or WISE_TO_CARRIER');
  if (!t.transfer_id) throw fail('LEDGER_BAD_INPUT', 'transfer_id is required');
  if (t.route === 'WISE_TO_CARRIER' && !['SFC', '4PX'].includes(t.carrier)) throw fail('LEDGER_BAD_INPUT', 'carrier must be SFC or 4PX');
  const src = currency(t.source_currency, route.src, 'source_currency');
  const tgt = currency(t.target_currency ?? route.tgt, [route.tgt], 'target_currency');
  const srcRate = rateFor(src, t.source_fx_to_gbp, 'source_fx_to_gbp');
  const tgtRate = rateFor(tgt, t.target_fx_to_gbp, 'target_fx_to_gbp');
  const srcAmt = scaled(t.source_amount, 4, 'source_amount'); const feeAmt = scaled(t.fee_amount ?? 0, 4, 'fee_amount');
  if (feeAmt >= srcAmt) throw fail('LEDGER_BAD_AMOUNT', 'fee_amount must be less than source_amount');
  const S = toGbpPence(fixed(srcAmt, 4), srcRate);
  const F = feeAmt > 0n ? toGbpPence(fixed(feeAmt, 4), srcRate) : 0n;
  const T = toGbpPence(t.target_amount, tgtRate);
  if (S <= 0n || T <= 0n) throw fail('LEDGER_BAD_AMOUNT', 'amounts must be positive');
  const spread = S - F - T; // > 0: we received less value than we paid (loss)
  const abs = spread < 0n ? -spread : spread;
  if (abs * 100n > (S - F) * scaled(settings().maxSpreadPct, 0) && !t.allow_large_spread) {
    throw fail('ERP_FX_SPREAD_SUSPICIOUS', `FX spread ${fixed(abs, 2)} GBP is over ${settings().maxSpreadPct}% of the transfer: check the rates (owner can override)`, 409);
  }
  const dest = t.route === 'WISE_TO_CARRIER' ? `${t.carrier} prepaid USD wallet` : 'WorldFirst UK CNH wallet';
  const d = `Wise ${src} → ${dest}, transfer ${t.transfer_id}`;
  return balancedOrThrow([
    line(ACCOUNTS.WISE[src], 'CREDIT', src, fixed(srcAmt, 4), srcRate, S, d),
    line(route.account, 'DEBIT', tgt, t.target_amount, tgtRate, T, d),
    line(ACCOUNTS.BANK_FEES, 'DEBIT', src, fixed(feeAmt, 4), srcRate, F, `Wise fee, transfer ${t.transfer_id}`),
    spread === 0n ? null : gbpLine(ACCOUNTS.FX_GAIN_LOSS, spread > 0n ? 'DEBIT' : 'CREDIT', abs, `FX ${spread > 0n ? 'loss' : 'gain'} (spread), transfer ${t.transfer_id}`)
  ].filter(Boolean));
}

async function postTreasuryTransfer(client, t) {
  const lines = buildTreasuryLines(t);
  return ledger.post(client, { key: `treasury:${t.transfer_id}`, description: `Treasury transfer ${t.transfer_id}`, lines });
}

// ---------------------------------------------------------------------------------------------------------------
// 4. Logistics and repack cost of one outbound package (paid from the carrier's prepaid USD wallet)
// ---------------------------------------------------------------------------------------------------------------

/** packageData: an outbound_packages row (id, consolidation_group_id, shipping_cost_usd, repack_total_fee_usd, packaging_cost_usd, fx_usd_to_gbp, carrier_code). */
function buildLogisticsLines(pkg) {
  const rate = rateFor('USD', pkg.fx_usd_to_gbp, 'fx_usd_to_gbp');
  const parts = [[ACCOUNTS.SHIPPING_EXPENSE_DDP, pkg.shipping_cost_usd, 'DDP shipping'], [ACCOUNTS.REPACKAGING_EXPENSE, pkg.repack_total_fee_usd ?? 0, 'Repack and consolidation fees'],
    [ACCOUNTS.PACKAGING_MATERIALS_EXPENSE, pkg.packaging_cost_usd ?? 0, 'Packaging materials']];
  const g = { consolidation_group_id: pkg.consolidation_group_id };
  const ref = `package ${pkg.id} (${pkg.carrier_code || 'carrier'})`;
  let usd = 0n; let pence = 0n; const debits = [];
  for (const [acc, amt, label] of parts) {
    const a = scaled(amt, 4, label); const p = a > 0n ? toGbpPence(fixed(a, 4), rate) : 0n;
    usd += a; pence += p;
    const l = line(acc, 'DEBIT', 'USD', fixed(a, 4), rate, p, `${label}, ${ref}`, g);
    if (l) debits.push(l);
  }
  if (pence <= 0n) throw fail('LEDGER_BAD_AMOUNT', 'package has no cost to book');
  // The package total (rounded once on the whole amount) is what was allocated to orders. Per-line rounding can differ
  // by a penny or two: put that difference on the largest line so the ledger agrees with order_logistics exactly.
  if (pkg.total_logistics_cost_gbp != null) {
    const diff = scaled(pkg.total_logistics_cost_gbp, 2, 'total_logistics_cost_gbp') - pence;
    if (diff > 2n || diff < -2n) throw fail('LEDGER_PACKAGE_MISMATCH', `package ${pkg.id}: GBP total ${pkg.total_logistics_cost_gbp} does not match its USD costs at ${rate}`, 409);
    if (diff !== 0n) {
      const big = debits.reduce((a, l) => (scaled(l.amount_gbp, 2) > scaled(a.amount_gbp, 2) ? l : a));
      big.amount_gbp = fixed(scaled(big.amount_gbp, 2) + diff, 2);
      pence += diff;
    }
  }
  // The credit equals the sum of the debit pennies, so per-line rounding can never unbalance the posting.
  return balancedOrThrow([...debits, line(ACCOUNTS.CARRIER_PREPAID_USD, 'CREDIT', 'USD', fixed(usd, 4), rate, pence, `Carrier wallet charge, ${ref}`, g)]);
}

async function postLogisticsAndRepackCost(client, packageData) {
  let pkg = packageData;
  if (!pkg.shipping_cost_usd && pkg.id) pkg = (await client.query('SELECT * FROM outbound_packages WHERE id = $1', [pkg.id])).rows[0];
  if (!pkg) throw fail('ERP_PACKAGE_NOT_FOUND', 'outbound package not found', 404);
  if (pkg.shipping_cost_usd == null || pkg.fx_usd_to_gbp == null) throw fail('ERP_PACKAGE_NOT_PRICED', `package ${pkg.id} has no cost yet`, 409);
  const lines = buildLogisticsLines(pkg);
  return ledger.post(client, { key: `logistics:${pkg.id}`, consolidation_group_id: pkg.consolidation_group_id, description: 'Logistics cost', lines });
}

// ---------------------------------------------------------------------------------------------------------------
// 5. Guardrails
// ---------------------------------------------------------------------------------------------------------------

/**
 * Pure: may this supplier payment be settled automatically?
 * Over the per-order cap (1400 CNH or £150 order value) or over the daily auto-spend cap → PENDING_OWNER_APPROVAL.
 * Amounts equal to a cap are allowed.
 */
function checkAutoPayCap(amountCnh, orderGbp, { spentTodayCnh = 0, limits = settings() } = {}) {
  const cnh = scaled(amountCnh, 4, 'amountCnh'); const gbp = scaled(orderGbp, 2, 'orderGbp');
  if (cnh <= 0n) throw fail('LEDGER_BAD_AMOUNT', 'amountCnh must be positive');
  const reasons = [];
  if (cnh > scaled(limits.perOrderCnh, 4)) reasons.push(`over per-order cap: ${fixed(cnh, 2)} CNH > ${limits.perOrderCnh} CNH`);
  if (gbp > scaled(limits.perOrderGbp, 2)) reasons.push(`over per-order cap: £${fixed(gbp, 2)} > £${limits.perOrderGbp}`);
  const after = scaled(spentTodayCnh, 4) + cnh;
  if (after > scaled(limits.dailyCnh, 4)) reasons.push(`over daily auto-spend cap: ${fixed(after, 2)} CNH > ${limits.dailyCnh} CNH today`);
  return { status: reasons.length ? 'PENDING_OWNER_APPROVAL' : 'AUTO_APPROVED', reasons, spent_today_cnh: fixed(scaled(spentTodayCnh, 4), 4) };
}

/**
 * Record the auto-pay decision for an order (inside erp.tx). Serialised by an advisory lock so two concurrent orders
 * cannot both slip under the daily cap. "Today" is the Europe/London calendar day. Idempotent per order.
 */
async function reserveAutoPay(client, { orderId, amountCnh, orderGbp, now = new Date() }) {
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended('erp-autopay-daily', 0))");
  const existing = (await client.query('SELECT * FROM procurement_approvals WHERE order_id = $1', [orderId])).rows[0];
  if (existing) return { ...existing, duplicate: true };
  const spent = (await client.query(
    `SELECT COALESCE(SUM(amount_cnh), 0)::text AS s FROM procurement_approvals
      WHERE status = 'AUTO_APPROVED'
        AND created_at >= (date_trunc('day', $1::timestamptz AT TIME ZONE 'Europe/London') AT TIME ZONE 'Europe/London')`, [now])).rows[0].s;
  const decision = checkAutoPayCap(amountCnh, orderGbp, { spentTodayCnh: spent });
  const row = (await client.query(
    'INSERT INTO procurement_approvals (order_id, amount_cnh, order_gbp, status, reasons, created_at) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
    [orderId, fixed(scaled(amountCnh, 4), 4), fixed(scaled(orderGbp, 2), 2), decision.status, decision.reasons, now])).rows[0];
  if (decision.status !== 'AUTO_APPROVED') log.warn(`[treasury] order ${orderId} needs owner approval: ${decision.reasons.join('; ')}`);
  return { ...row, duplicate: false };
}

/** Owner decision on a PENDING_OWNER_APPROVAL order. */
async function decideProcurement(client, { orderId, approve, decidedBy }) {
  if (!decidedBy) throw fail('LEDGER_BAD_INPUT', 'decidedBy is required');
  const row = (await client.query(
    `UPDATE procurement_approvals SET status = $2, decided_by = $3, decided_at = now()
      WHERE order_id = $1 AND status = 'PENDING_OWNER_APPROVAL' RETURNING *`, [orderId, approve ? 'APPROVED' : 'REJECTED', decidedBy])).rows[0];
  if (!row) throw fail('ERP_NOTHING_PENDING', `order ${orderId} has no pending approval`, 409);
  return row;
}

/**
 * Low-balance alerts for the CNH and USD operating wallets. Balance and spend are in the wallet's own currency.
 * Alert when balance < average daily spend over the last 3 days (spend = credits to the wallet), or when negative.
 * `notify(alert)` is optional (e.g. Telegram / admin mail); alerts are also returned and logged.
 */
async function checkLowBalances(client, { now = new Date(), notify = null } = {}) {
  const alerts = []; const report = [];
  for (const w of WALLETS) {
    const r = (await client.query(
      `SELECT COALESCE(SUM(CASE WHEN entry_type = 'DEBIT' THEN original_amount ELSE -original_amount END), 0)::text AS balance,
              COALESCE(SUM(original_amount) FILTER (WHERE entry_type = 'CREDIT' AND created_at > $3::timestamptz - interval '3 days' AND created_at <= $3::timestamptz), 0)::text AS spend3
         FROM ledger_entries WHERE account_code = $1 AND original_currency = $2`, [w.account, w.currency, now])).rows[0];
    const neg = r.balance.startsWith('-');
    const balance = neg ? -scaled(r.balance.slice(1), 4) : scaled(r.balance, 4);
    const avg = scaled(r.spend3, 4) / 3n;
    const entry = { account: w.account, currency: w.currency, balance: fixed(balance, 4), avg_daily_spend_3d: fixed(avg, 4) };
    report.push(entry);
    if (balance < 0n || (avg > 0n && balance < avg)) {
      const alert = { ...entry, level: balance < 0n ? 'critical' : 'warning', message: `${w.account} balance ${fixed(balance, 2)} ${w.currency} is below the 3-day average daily spend (${fixed(avg, 2)} ${w.currency})` };
      alerts.push(alert);
      log.warn(`[treasury] ${alert.message}`);
      if (notify) await notify(alert);
    }
  }
  return { alerts, balances: report };
}

/** Net profit per order in GBP, net of returns (view erp_order_net_profitability, migration 009). */
async function getOrderTrueProfitability(client, { orderId = null, limit = 100, offset = 0 } = {}) {
  const { rows } = await client.query(
    `SELECT * FROM erp_order_net_profitability WHERE ($1::text IS NULL OR order_id = $1)
      ORDER BY first_posted_at DESC, order_id LIMIT $2 OFFSET $3`, [orderId, Math.min(1000, Math.max(1, limit)), Math.max(0, offset)]);
  return orderId ? rows[0] || null : rows;
}

// ---------------------------------------------------------------------------------------------------------------
// 6. Returns (RMA)
// ---------------------------------------------------------------------------------------------------------------

/**
 * A card refund paid back through Stripe (full or partial), in GBP at the order's booked rate.
 *   DEBIT SALES_RETURNS_ALLOWANCES / CREDIT STRIPE_CLEARING. Stripe keeps its original fee (no fee line).
 */
function buildRefundLines({ order_id: orderId, rma_code: code, amount_gbp: amount, kind = 'Refund' }) {
  const p = scaled(amount, 2, 'amount_gbp');
  if (p <= 0n) throw fail('LEDGER_BAD_AMOUNT', 'refund must be positive');
  const d = `${kind}, ${code}, order ${orderId}`;
  return balancedOrThrow([gbpLine(ACCOUNTS.SALES_RETURNS_ALLOWANCES, 'DEBIT', p, d), gbpLine(ACCOUNTS.STRIPE_CLEARING, 'CREDIT', p, d)].map((l) => ({ ...l, order_id: orderId })));
}
async function postCustomerRefund(client, r) {
  return ledger.post(client, { key: `rma-refund:${r.rma_id}`, order_id: r.order_id, description: `Customer refund ${r.rma_code}`, lines: buildRefundLines(r) });
}

/**
 * Store credit instead of a refund: the item value is a return allowance, the extra (e.g. 10%) a goodwill expense,
 * and the whole voucher a liability until the customer spends it.
 *   DEBIT SALES_RETURNS_ALLOWANCES value + DEBIT RETURNS_GOODWILL_EXPENSE (credit − value) / CREDIT STORE_CREDIT_LIABILITY credit
 */
function buildStoreCreditLines({ order_id: orderId, rma_code: code, value_gbp: value, credit_gbp: credit }) {
  const v = scaled(value, 2, 'value_gbp'); const c = scaled(credit, 2, 'credit_gbp');
  if (v <= 0n || c < v) throw fail('LEDGER_BAD_AMOUNT', 'store credit must be at least the item value');
  const d = `Store credit voucher, ${code}, order ${orderId}`;
  return balancedOrThrow([gbpLine(ACCOUNTS.SALES_RETURNS_ALLOWANCES, 'DEBIT', v, d), c > v ? gbpLine(ACCOUNTS.RETURNS_GOODWILL_EXPENSE, 'DEBIT', c - v, `Goodwill top-up, ${code}`) : null,
    gbpLine(ACCOUNTS.STORE_CREDIT_LIABILITY, 'CREDIT', c, d)].filter(Boolean).map((l) => ({ ...l, order_id: orderId })));
}
async function postStoreCreditIssued(client, r) {
  return ledger.post(client, { key: `rma-credit:${r.rma_id}`, order_id: r.order_id, description: `Store credit ${r.rma_code}`, lines: buildStoreCreditLines(r) });
}

module.exports = {
  ACCOUNTS, CURRENCIES, setLogger, totals,
  buildRefundLines, postCustomerRefund, buildStoreCreditLines, postStoreCreditIssued,
  resolveStripeSettlement, buildOrderPaidLines, postCustomerOrderPaid,
  buildProcurementLines, postChinaProcurement,
  buildTreasuryLines, postTreasuryTransfer,
  buildLogisticsLines, postLogisticsAndRepackCost,
  checkAutoPayCap, reserveAutoPay, decideProcurement, checkLowBalances, getOrderTrueProfitability
};
