CREATE TABLE IF NOT EXISTS order_submit_guard (user_id TEXT PRIMARY KEY, created_at INTEGER NOT NULL);
-- Run ONCE on the existing D1 database before deploying this build.
-- WARNING: "ALTER TABLE orders ADD COLUMN tracking_code" is NOT idempotent.
-- If the column already exists, skip that single statement (SQLite has no ADD COLUMN IF NOT EXISTS),
-- or run only the IF NOT EXISTS statements below. Everything else here is idempotent.
ALTER TABLE orders ADD COLUMN tracking_code TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_tracking_code ON orders(tracking_code) WHERE tracking_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_attempts_ts ON attempts(ts);
CREATE INDEX IF NOT EXISTS idx_sessions_user_expires ON sessions(user_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE TRIGGER IF NOT EXISTS trg_products_no_negative_stock
BEFORE UPDATE OF stock,size_stock ON products
WHEN NEW.stock < 0 OR EXISTS (SELECT 1 FROM json_each(NEW.size_stock) WHERE CAST(value AS INTEGER) < 0)
BEGIN SELECT RAISE(ABORT, 'INSUFFICIENT_STOCK'); END;
CREATE TRIGGER IF NOT EXISTS trg_coupon_global_limit
BEFORE UPDATE OF uses_count ON coupons
WHEN NEW.usage_limit IS NOT NULL AND NEW.uses_count > NEW.usage_limit
BEGIN SELECT RAISE(ABORT, 'COUPON_LIMIT_REACHED'); END;
CREATE TRIGGER IF NOT EXISTS trg_coupon_user_limit_insert
BEFORE INSERT ON coupon_user_usage
WHEN NEW.uses_count > COALESCE((SELECT per_user_limit FROM coupons WHERE id=NEW.coupon_id), 1)
BEGIN SELECT RAISE(ABORT, 'COUPON_USER_LIMIT_REACHED'); END;
CREATE TRIGGER IF NOT EXISTS trg_coupon_user_limit_update
BEFORE UPDATE OF uses_count ON coupon_user_usage
WHEN NEW.uses_count > COALESCE((SELECT per_user_limit FROM coupons WHERE id=NEW.coupon_id), 1)
BEGIN SELECT RAISE(ABORT, 'COUPON_USER_LIMIT_REACHED'); END;

CREATE TRIGGER IF NOT EXISTS trg_order_coupon_valid
BEFORE INSERT ON orders
WHEN NEW.coupon_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM coupons c WHERE c.id=NEW.coupon_id AND c.active=1 AND c.code=NEW.coupon_code AND (c.starts_at IS NULL OR c.starts_at<=NEW.created_at) AND (c.ends_at IS NULL OR c.ends_at>=NEW.created_at))
BEGIN SELECT RAISE(ABORT, 'COUPON_INACTIVE'); END;
CREATE TRIGGER IF NOT EXISTS trg_order_item_product_valid
BEFORE INSERT ON order_items
WHEN NOT EXISTS (SELECT 1 FROM products p WHERE p.id=NEW.product_id AND p.active=1 AND p.name_ar=NEW.name AND COALESCE(p.color_name,'')=COALESCE(NEW.color,'') AND NEW.price=CAST(ROUND(p.price*(100-MAX(0,MIN(90,p.discount)))/100.0) AS INTEGER) AND ((COALESCE(NEW.size,'')='' AND p.size_stock='{}') OR (COALESCE(NEW.size,'')<>'' AND EXISTS (SELECT 1 FROM json_each(p.size_stock) WHERE key=NEW.size))))
BEGIN SELECT RAISE(ABORT, 'PRODUCT_UNAVAILABLE'); END;
