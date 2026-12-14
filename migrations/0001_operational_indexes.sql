-- Idempotent helper indexes for an existing production database.
-- Apply with `wrangler d1 migrations apply <database> --remote` only after backing up.
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_user_status_created ON orders(user_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_order_history_order_created ON order_status_history(order_id, created_at);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon_phone_lookup ON coupon_redemptions(coupon_id, order_id);
CREATE INDEX IF NOT EXISTS idx_admin_activity_retention ON admin_activity(created_at);
