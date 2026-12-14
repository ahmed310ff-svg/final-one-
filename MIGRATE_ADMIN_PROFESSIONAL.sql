-- MAISON NOIR: أدوات الإدارة الاحترافية. نفّذ مرة واحدة على قاعدة D1 الحالية.
CREATE TABLE IF NOT EXISTS admin_activity (
 id INTEGER PRIMARY KEY AUTOINCREMENT, admin_id TEXT NOT NULL, action TEXT NOT NULL,
 entity_type TEXT NOT NULL, entity_id TEXT, details TEXT DEFAULT '', created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_activity_created ON admin_activity(created_at DESC);
CREATE TABLE IF NOT EXISTS inventory_logs (
 id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL, delta INTEGER NOT NULL,
 size TEXT DEFAULT '', note TEXT DEFAULT '', admin_id TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inventory_logs_product ON inventory_logs(product_id,created_at DESC);

-- تفاصيل الشحن الداخلية لكل طلب
ALTER TABLE orders ADD COLUMN shipping_company TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN tracking_number TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN estimated_delivery TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN admin_note TEXT DEFAULT '';
-- إعدادات تشغيل المتجر
CREATE TABLE IF NOT EXISTS store_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL, updated_at INTEGER NOT NULL);
