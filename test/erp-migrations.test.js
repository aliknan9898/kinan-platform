// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* ERP Phase 1 migrations on real PostgreSQL: apply twice (idempotent), enforce constraints, roll back cleanly.
   Runs only when KINAN_TEST_PG=1 (local: database/role "kinan_test" on 127.0.0.1 with trust auth); skipped otherwise.
   Each run works in its own throwaway schema, dropped at the end. Never point this at a production database. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const RUN = process.env.KINAN_TEST_PG === '1';
const DIR = path.join(__dirname, '..', 'src', 'erp', 'migrations');
const ups = () => fs.readdirSync(DIR).filter((f) => /^\d{3}_.*\.sql$/.test(f) && !f.endsWith('.down.sql')).sort();
const downs = () => ups().map((f) => f.replace(/\.sql$/, '.down.sql')).reverse();
const sql = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');
const ERP_TABLES = ['shipping_rate_cards', 'packaging_materials_inventory', 'consolidation_groups', 'inbound_supplier_parcels',
  'outbound_packages', 'ledger_entries', 'rma_requests', 'order_logistics', 'procurement_approvals', 'outbound_package_materials', 'carrier_requests', 'warehouse_webhook_events', 'supplier_disputes', 'local_hub_inventory', 'carrier_tracking_events', 'erp_schema_migrations'];

test('every ERP migration has a rollback file', () => {
  assert.ok(ups().length >= 4);
  for (const f of downs()) assert.ok(fs.existsSync(path.join(DIR, f)), `missing ${f}`);
});

test('ERP migrations (PostgreSQL)', { skip: !RUN && 'set KINAN_TEST_PG=1 with a local kinan_test database' }, async (t) => {
  const { Pool } = require('pg');
  const pool = new Pool({ user: 'kinan_test', database: 'kinan_test', host: process.env.KINAN_TEST_PG_HOST || '127.0.0.1', max: 1 });
  const schema = `erp_test_${crypto.randomBytes(4).toString('hex')}`;
  const c = await pool.connect();
  const q = (text, values) => c.query(text, values);
  /** Apply one file as a single transaction, as the runner will. */
  async function apply(file, record = true) {
    await q('BEGIN');
    try {
      await q(sql(file));
      if (record && !file.endsWith('.down.sql')) {
        await q('INSERT INTO erp_schema_migrations (filename, checksum) VALUES ($1, $2) ON CONFLICT (filename) DO NOTHING',
          [file, crypto.createHash('sha256').update(sql(file)).digest('hex')]);
      }
      await q('COMMIT');
    } catch (e) { await q('ROLLBACK'); throw e; }
  }
  /** Expect a statement (or a whole transaction) to fail with the given SQLSTATE. */
  async function rejects(code, fn) {
    await q('BEGIN');
    let err = null;
    try { await fn(); await q('COMMIT'); } catch (e) { err = e; await q('ROLLBACK').catch(() => {}); }
    assert.ok(err, `expected SQLSTATE ${code}, statement succeeded`);
    assert.strictEqual(err.code, code, err.message);
  }
  const tables = async () => (await q("SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY 1", [schema])).rows.map((r) => r.table_name);

  try {
    await q(`CREATE SCHEMA ${schema}`);
    await q(`SET search_path TO ${schema}`);

    await t.test('apply all, then apply all again (idempotent)', async () => {
      for (const f of ups()) await apply(f);
      const first = await tables();
      for (const f of ups()) await apply(f);
      assert.deepStrictEqual(await tables(), first);
      for (const name of ERP_TABLES) assert.ok(first.includes(name), `missing table ${name}`);
      assert.strictEqual((await q('SELECT count(*)::int AS n FROM erp_schema_migrations')).rows[0].n, ups().length);
      assert.ok(!first.includes('orders'), 'no relational orders table is created');
    });

    let groupId;
    await t.test('rate cards, packaging, groups, parcels and packages accept valid data', async () => {
      await q(`INSERT INTO shipping_rate_cards (carrier_code, service_code, destination_country, base_fee_usd, per_kg_rate_usd)
               VALUES ('SFC', 'SFC-EUR-PLUS', 'GB', 3.2, 9.5)`);
      const rc = (await q("SELECT volumetric_divisor, weight_step_kg FROM shipping_rate_cards")).rows[0];
      assert.strictEqual(rc.volumetric_divisor, 8000);
      assert.strictEqual(rc.weight_step_kg, '0.050');
      await q(`INSERT INTO packaging_materials_inventory (sku, warehouse_code, l_cm, w_cm, h_cm, max_weight_kg, unit_cost_usd, stock_qty)
               VALUES ('PKG-KINAN-BOX-S', 'SFC-Y7422', 25, 20, 10, 5, 0.45, 500)`);
      groupId = (await q(`INSERT INTO consolidation_groups (group_code, customer_id, destination_country, address_fingerprint,
                            expected_parcel_count, merge_window_until, max_sla_deadline)
                          VALUES ('GRP-8921', 'usr_0123456789abcdef', 'GB', $1, 2, now() + interval '3 days', now() + interval '10 days')
                          RETURNING id`, ['a'.repeat(64)])).rows[0].id;
      await q(`INSERT INTO inbound_supplier_parcels (order_id, consolidation_group_id, cn_tracking_no, supplier_platform, cogs_cnh, fx_cnh_to_gbp)
               VALUES ('ord_0123456789abcdef', $1, 'YT1234567890', 'TAOBAO', 88.5, 0.109)`, [groupId]);
      await q(`INSERT INTO outbound_packages (consolidation_group_id, carrier_code, service_code, packaging_sku, final_l_cm, final_w_cm, final_h_cm,
                 actual_weight_kg, volumetric_weight_kg, chargeable_weight_kg, shipping_cost_usd, fx_usd_to_gbp, total_logistics_cost_gbp, status)
               VALUES ($1, 'SFC', 'SFC-EUR-PLUS', 'PKG-KINAN-BOX-S', 25, 20, 10, 0.62, 0.625, 0.650, 9.38, 0.79, 7.76, 'LABEL_CREATED')`, [groupId]);
      await q(`INSERT INTO order_logistics (order_id, consolidation_group_id, shipping_paid_gbp) VALUES ('ord_0123456789abcdef', $1, 4.99)`, [groupId]);
    });

    await t.test('constraints reject invalid logistics data', async () => {
      await rejects('23514', () => q(`INSERT INTO shipping_rate_cards (carrier_code, service_code, destination_country, base_fee_usd, per_kg_rate_usd)
                                       VALUES ('DHL', 'X', 'GB', 1, 1)`));
      await rejects('23505', () => q(`INSERT INTO shipping_rate_cards (carrier_code, service_code, destination_country, base_fee_usd, per_kg_rate_usd)
                                       VALUES ('SFC', 'SFC-EUR-PLUS', 'GB', 1, 1)`)); // second ACTIVE card for the same route
      await rejects('23505', () => q(`INSERT INTO consolidation_groups (group_code, customer_id, destination_country, address_fingerprint,
                                         merge_window_until, max_sla_deadline)
                                       VALUES ('GRP-8922', 'usr_0123456789abcdef', 'GB', $1, now(), now() + interval '1 day')`, ['a'.repeat(64)])); // second open group, same address
      await rejects('23514', () => q(`INSERT INTO consolidation_groups (group_code, customer_id, destination_country, address_fingerprint,
                                         merge_window_until, max_sla_deadline)
                                       VALUES ('GRP-8923', 'usr_x', 'GB', $1, now() + interval '9 days', now())`, ['b'.repeat(64)])); // window after SLA
      await rejects('23514', () => q(`INSERT INTO consolidation_groups (group_code, customer_id, destination_country, address_fingerprint,
                                         merge_window_until, max_sla_deadline)
                                       VALUES ('GRP-8924', 'usr_x', 'GB', 'not-a-sha256', now(), now())`));
      await rejects('23505', () => q(`INSERT INTO inbound_supplier_parcels (order_id, cn_tracking_no, supplier_platform, cogs_cnh)
                                       VALUES ('ord_aa', 'YT1234567890', '1688', 1)`)); // duplicate CN tracking number
      await rejects('23514', () => q(`INSERT INTO inbound_supplier_parcels (order_id, cn_tracking_no, supplier_platform, cogs_cnh, status)
                                       VALUES ('ord_aa', 'YT0000000001', 'TAOWORLD', 1, 'MEASURED')`)); // measured without dimensions
      await rejects('23505', () => q(`INSERT INTO outbound_packages (consolidation_group_id, carrier_code, service_code) VALUES ($1, '4PX', 'X')`, [groupId])); // one package per group
      await rejects('23503', () => q(`DELETE FROM consolidation_groups WHERE id = $1`, [groupId])); // still referenced
      await rejects('23514', () => q(`UPDATE outbound_packages SET chargeable_weight_kg = 0.600 WHERE consolidation_group_id = $1`, [groupId])); // below volumetric
      await rejects('23503', () => q(`UPDATE outbound_packages SET packaging_sku = 'PKG-UNKNOWN' WHERE consolidation_group_id = $1`, [groupId]));
      await rejects('23514', () => q(`UPDATE packaging_materials_inventory SET stock_qty = -1`));
    });

    await t.test('ledger: balanced groups commit, unbalanced groups and edits are rejected', async () => {
      const tx = crypto.randomUUID();
      await q('BEGIN');
      await q(`INSERT INTO ledger_entries (transaction_group_id, order_id, account_code, entry_type, original_currency, original_amount, fx_rate_to_gbp, amount_gbp, description)
               VALUES ($1, 'ord_0123456789abcdef', 'COGS_SUPPLIER', 'DEBIT', 'CNH', 88.5, 0.109, 9.65, 'Supplier purchase'),
                      ($1, 'ord_0123456789abcdef', 'CASH_ALIPAY', 'CREDIT', 'CNH', 88.5, 0.109, 9.65, 'Supplier purchase')`, [tx]);
      await q('COMMIT');
      assert.strictEqual((await q('SELECT count(*)::int AS n FROM ledger_entries WHERE transaction_group_id = $1', [tx])).rows[0].n, 2);

      await rejects('23514', () => q(`INSERT INTO ledger_entries (transaction_group_id, account_code, entry_type, original_currency, original_amount, fx_rate_to_gbp, amount_gbp, description)
               VALUES ($1, 'A1', 'DEBIT', 'GBP', 10, 1, 10, 'x'), ($1, 'A2', 'CREDIT', 'GBP', 9.99, 1, 9.99, 'x')`, [crypto.randomUUID()])); // unbalanced
      await rejects('23514', () => q(`INSERT INTO ledger_entries (transaction_group_id, account_code, entry_type, original_currency, original_amount, fx_rate_to_gbp, amount_gbp, description)
               VALUES ($1, 'A1', 'DEBIT', 'GBP', 10, 1, 10, 'x')`, [crypto.randomUUID()])); // single line
      await rejects('23514', () => q(`INSERT INTO ledger_entries (transaction_group_id, account_code, entry_type, original_currency, original_amount, fx_rate_to_gbp, amount_gbp, description)
               VALUES ($1, 'A1', 'DEBIT', 'GBP', 10, 1.1, 11, 'x'), ($1, 'A2', 'CREDIT', 'GBP', 10, 1.1, 11, 'x')`, [crypto.randomUUID()])); // GBP with rate ≠ 1
      await rejects('42501', () => q(`UPDATE ledger_entries SET amount_gbp = 1 WHERE transaction_group_id = $1`, [tx]));
      await rejects('42501', () => q(`DELETE FROM ledger_entries WHERE transaction_group_id = $1`, [tx]));
      await rejects('42501', () => q(`TRUNCATE ledger_entries`));
    });

    await t.test('rma: one open request per order and type; refunds must be complete', async () => {
      await q(`INSERT INTO rma_requests (order_id, rma_type, item_value_gbp, evidence_urls) VALUES ('ord_0123456789abcdef', 'DAMAGED_DEFECTIVE', 12.5, ARRAY['https://kinan.shop/e/1.jpg'])`);
      await rejects('23505', () => q(`INSERT INTO rma_requests (order_id, rma_type, item_value_gbp) VALUES ('ord_0123456789abcdef', 'DAMAGED_DEFECTIVE', 12.5)`));
      await rejects('23514', () => q(`UPDATE rma_requests SET status = 'REFUNDED' WHERE order_id = 'ord_0123456789abcdef'`));
      await q(`UPDATE rma_requests SET status = 'REFUNDED', resolution_path = 'FULL_REFUND', refund_amount_gbp = 12.5 WHERE order_id = 'ord_0123456789abcdef'`);
    });

    await t.test('004 alters a relational orders table only when one exists', async () => {
      await q('DROP VIEW erp_order_net_profitability'); // 009 view, depends on order_logistics
      await apply('007_erp_dual_mode_consolidation.down.sql');
      await apply('005_erp_treasury.down.sql'); // its view depends on order_logistics
      await q('CREATE TABLE orders (id text PRIMARY KEY)');
      await apply('004_erp_order_logistics.sql', false);
      await apply('004_erp_order_logistics.sql', false); // idempotent on the ALTER path too
      const cols = (await q(`SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'orders' ORDER BY 1`, [schema])).rows.map((r) => r.column_name);
      assert.deepStrictEqual(cols, ['allocated_logistics_cost_gbp', 'consolidation_group_id', 'id', 'shipping_paid_gbp']);
      await rejects('23503', () => q(`INSERT INTO orders (id, consolidation_group_id) VALUES ('o1', gen_random_uuid())`));
      await apply('004_erp_order_logistics.down.sql');
      const after = (await q(`SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'orders'`, [schema])).rows.map((r) => r.column_name);
      assert.deepStrictEqual(after, ['id']);
      await q('DROP TABLE orders');
      await apply('004_erp_order_logistics.sql'); // restore for the full rollback below
      await apply('005_erp_treasury.sql');
      await apply('007_erp_dual_mode_consolidation.sql');
      await apply('009_erp_rma_engine.sql');
    });

    await t.test('rollback removes every ERP object; re-apply works', async () => {
      for (const f of downs()) await apply(f);
      assert.deepStrictEqual(await tables(), []);
      const fns = (await q(`SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = $1`, [schema])).rows;
      assert.deepStrictEqual(fns, []);
      for (const f of ups()) await apply(f);
      for (const name of ERP_TABLES) assert.ok((await tables()).includes(name));
    });
  } finally {
    await q('RESET search_path').catch(() => {});
    await q(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {});
    c.release();
    await pool.end();
  }
});
