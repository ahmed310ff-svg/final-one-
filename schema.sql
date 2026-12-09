-- هذا الملف لتنصيب جديد بالكامل (D1 فاضية). لو عندك قاعدة شغالة فعلاً، استخدم migration_admin.sql بدل كده.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  pass_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
  key TEXT NOT NULL,
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attempts_key_ts ON attempts(key, ts);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  category TEXT NOT NULL,
  price INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  emoji TEXT NOT NULL DEFAULT '🛍️',
  bg_color TEXT NOT NULL DEFAULT '#e8e1d8',
  active INTEGER NOT NULL DEFAULT 1,
  stock INTEGER NOT NULL DEFAULT 100,
  sizes TEXT NOT NULL DEFAULT '[]',
  colors TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  governorate TEXT,
  subtotal INTEGER NOT NULL,
  shipping INTEGER NOT NULL,
  total INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  product_id INTEGER,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  size TEXT,
  color TEXT
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- منتجات افتراضية مع مقاسات/ألوان/مخزون مناسب
INSERT INTO products (name_ar,name_en,category,price,discount,emoji,bg_color,active,stock,sizes,colors,created_at) VALUES
('تيشيرت قطن','Cotton T-shirt','clothes',250,20,'👕','#bbf7d0',1,50,'["S","M","L","XL","XXL"]','["أبيض","أسود","كحلي","رمادي"]',strftime('%s','now')*1000),
('جاكيت شتوي','Winter jacket','clothes',780,15,'🧥','#fde68a',1,30,'["M","L","XL","XXL"]','["أسود","كحلي","بيج"]',strftime('%s','now')*1000),
('حذاء رياضي','Sneakers','clothes',650,10,'👟','#bfdbfe',1,40,'["40","41","42","43","44","45"]','["أبيض","أسود","رمادي"]',strftime('%s','now')*1000),
('سماعة بلوتوث','Bluetooth headphones','electronics',420,22,'🎧','#bfdbfe',1,80,'[]','["أسود","أبيض"]',strftime('%s','now')*1000),
('شاحن سريع','Fast charger','electronics',180,12,'🔌','#bbf7d0',1,100,'[]','[]',strftime('%s','now')*1000),
('ساعة ذكية','Smartwatch','electronics',1200,23,'⌚','#fde68a',1,25,'[]','["أسود","فضي"]',strftime('%s','now')*1000),
('طقم أكواب','Cup set','home',320,18,'☕','#fecaca',1,60,'[]','[]',strftime('%s','now')*1000),
('مصباح مكتب','Desk lamp','home',290,15,'💡','#fde68a',1,45,'[]','["أبيض","أسود"]',strftime('%s','now')*1000),
('مخدة طبية','Medical pillow','home',210,10,'🛏️','#bfdbfe',1,70,'[]','[]',strftime('%s','now')*1000),
('حقيبة ظهر','Backpack','acc',480,20,'🎒','#bbf7d0',1,55,'[]','["أسود","كحلي","رمادي"]',strftime('%s','now')*1000),
('نظارة شمس','Sunglasses','acc',350,19,'🕶️','#fecaca',1,90,'[]','["أسود","بني"]',strftime('%s','now')*1000),
('محفظة جلد','Leather wallet','acc',300,25,'👛','#fecaca',1,75,'[]','["بني","أسود"]',strftime('%s','now')*1000);
