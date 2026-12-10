-- Rollback for 007 (owner only). Run before the 006…001 down files.
-- Restores the 005 view definition and the COLLECTING-only index. Fails if two open groups share an address.
DROP INDEX IF EXISTS consolidation_groups_one_open_unlocked;
CREATE UNIQUE INDEX IF NOT EXISTS consolidation_groups_one_open
  ON consolidation_groups (customer_id, address_fingerprint) WHERE status = 'COLLECTING';
DROP VIEW IF EXISTS erp_order_profitability;
-- 005 definition:
CREATE OR REPLACE VIEW erp_order_profitability AS
WITH per_order AS (
  SELECT order_id,
         SUM(CASE WHEN account_code IN ('SALES_REVENUE', 'SHIPPING_COLLECTED')
                  THEN CASE WHEN entry_type = 'CREDIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS revenue_gbp,
         SUM(CASE WHEN account_code = 'SHIPPING_COLLECTED'
                  THEN CASE WHEN entry_type = 'CREDIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS shipping_collected_gbp,
         SUM(CASE WHEN account_code = 'STRIPE_FEES'
                  THEN CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS stripe_fees_gbp,
         SUM(CASE WHEN account_code = 'COGS_SUPPLIER'
                  THEN CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS cogs_gbp,
         MIN(created_at) AS first_posted_at
    FROM ledger_entries
   WHERE order_id IS NOT NULL
   GROUP BY order_id
)
SELECT p.order_id,
       p.revenue_gbp,
       p.shipping_collected_gbp,
       p.stripe_fees_gbp,
       p.cogs_gbp,
       COALESCE(ol.allocated_logistics_cost_gbp, 0)                       AS logistics_gbp,
       (ol.allocated_logistics_cost_gbp IS NULL)                          AS logistics_pending,
       p.revenue_gbp - p.stripe_fees_gbp - p.cogs_gbp - COALESCE(ol.allocated_logistics_cost_gbp, 0) AS net_profit_gbp,
       CASE WHEN p.revenue_gbp > 0
            THEN round((p.revenue_gbp - p.stripe_fees_gbp - p.cogs_gbp - COALESCE(ol.allocated_logistics_cost_gbp, 0)) * 100 / p.revenue_gbp, 2)
       END                                                                AS net_margin_pct,
       p.first_posted_at
  FROM per_order p
  LEFT JOIN order_logistics ol ON ol.order_id = p.order_id;
ALTER TABLE order_logistics DROP COLUMN IF EXISTS item_weight_kg;
DELETE FROM erp_schema_migrations WHERE filename = '007_erp_dual_mode_consolidation.sql';
