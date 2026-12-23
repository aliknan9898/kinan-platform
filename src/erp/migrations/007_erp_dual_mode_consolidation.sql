-- ERP Phase 4: dual-mode auto-consolidation. Additive and idempotent.
-- 1. A paid order may now join a group that is COLLECTING or WAITING_PARCELS, as long as the carrier is not locked.
--    One such open, unlocked group per customer + address fingerprint (replaces the COLLECTING-only index).
DROP INDEX IF EXISTS consolidation_groups_one_open;
CREATE UNIQUE INDEX IF NOT EXISTS consolidation_groups_one_open_unlocked
  ON consolidation_groups (customer_id, address_fingerprint)
  WHERE status IN ('COLLECTING', 'WAITING_PARCELS') AND NOT carrier_locked;

-- 2. Declared item weight of each order (listing weights × qty): fallback basis for cost allocation.
ALTER TABLE order_logistics ADD COLUMN IF NOT EXISTS item_weight_kg numeric(10,3) CHECK (item_weight_kg >= 0);

-- 3. Shipping margin: allocateConsolidatedCostToOrders moves what the customer paid for shipping out of
--    SHIPPING_COLLECTED into SHIPPING_COST_RECOVERY (the allocated cost) and SHIPPING_MARGIN (gain, or loss as a debit).
--    Revenue and shipping columns count all three accounts, so the move leaves an order's revenue unchanged.
CREATE OR REPLACE VIEW erp_order_profitability AS
WITH per_order AS (
  SELECT order_id,
         SUM(CASE WHEN account_code IN ('SALES_REVENUE', 'SHIPPING_COLLECTED', 'SHIPPING_COST_RECOVERY', 'SHIPPING_MARGIN')
                  THEN CASE WHEN entry_type = 'CREDIT' THEN amount_gbp ELSE -amount_gbp END ELSE 0 END) AS revenue_gbp,
         SUM(CASE WHEN account_code IN ('SHIPPING_COLLECTED', 'SHIPPING_COST_RECOVERY', 'SHIPPING_MARGIN')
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
