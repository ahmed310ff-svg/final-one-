-- هذا الملف لتنصيب جديد بالكامل على قاعدة D1 فارغة. نفّذه مرة واحدة فقط.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  pass_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  comment_banned_until INTEGER NOT NULL DEFAULT 0,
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
  image_url TEXT DEFAULT '',
  images TEXT NOT NULL DEFAULT '[]',
  description_ar TEXT DEFAULT '',
  description_en TEXT DEFAULT '',
  rating_avg REAL NOT NULL DEFAULT 0,
  reviews_count INTEGER NOT NULL DEFAULT 0,
  variants TEXT NOT NULL DEFAULT '[]',
  group_key TEXT NOT NULL DEFAULT '',
  color_name TEXT NOT NULL DEFAULT '',
  color_hex TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_group ON products(group_key);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);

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
  coupon_id INTEGER,
  coupon_code TEXT,
  discount_amount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone);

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

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
  comment TEXT DEFAULT '',
  created_at INTEGER NOT NULL,
  UNIQUE(product_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);

CREATE TABLE IF NOT EXISTS wishlist (
  user_id TEXT NOT NULL,
  product_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_wishlist_user ON wishlist(user_id);

CREATE TABLE IF NOT EXISTS violations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  product_id INTEGER,
  original_text TEXT NOT NULL,
  normalized_text TEXT,
  violation_type TEXT NOT NULL DEFAULT 'profanity',
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  admin_note TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_violations_user ON violations(user_id);
CREATE INDEX IF NOT EXISTS idx_violations_status ON violations(status);

CREATE TABLE IF NOT EXISTS banned_patterns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pattern TEXT NOT NULL UNIQUE,
  note TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

-- بيانات أولية واقعية مع متغيرات ألوان مستقلة
INSERT INTO products (name_ar,name_en,category,price,discount,emoji,bg_color,active,stock,sizes,colors,image_url,images,description_ar,description_en,variants,created_at) VALUES
(
  'تيشيرت قطن فاخر','Premium Cotton T-shirt','clothes',280,15,'👕','#bbf7d0',1,95,
  '["S","M","L","XL","XXL"]','["أبيض","أسود","أحمر","أخضر","أسمر"]',
  'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=85&auto=format&fit=crop',
  '["https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=85&auto=format&fit=crop"]',
  'تيشيرت قطن 100% مريح وأنيق للاستخدام اليومي، خامات عالية الجودة.',
  '100% premium cotton comfortable everyday t-shirt.',
  '[
    {"name":"أبيض","hex":"#f5f5f5","images":["https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=85&auto=format&fit=crop","https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&q=85&auto=format&fit=crop"],"sizes":{"S":8,"M":12,"L":10,"XL":6,"XXL":4}},
    {"name":"أسود","hex":"#111111","images":["https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&q=85&auto=format&fit=crop"],"sizes":{"S":5,"M":10,"L":8,"XL":5,"XXL":2}},
    {"name":"أحمر","hex":"#c0392b","images":["https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=85&auto=format&fit=crop"],"sizes":{"S":4,"M":6,"L":5,"XL":3,"XXL":1}},
    {"name":"أخضر","hex":"#27ae60","images":["https://images.unsplash.com/photo-1622445275576-721325763afe?w=800&q=85&auto=format&fit=crop"],"sizes":{"S":3,"M":5,"L":4,"XL":2,"XXL":1}},
    {"name":"أسمر","hex":"#8B4513","images":["https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=800&q=85&auto=format&fit=crop"],"sizes":{"S":2,"M":4,"L":3,"XL":2,"XXL":0}}
  ]',
  strftime('%s','now')*1000
),
(
  'هودي شتوي','Winter Hoodie','clothes',650,12,'🧥','#fde68a',1,48,
  '["M","L","XL","XXL"]','["أسود","كحلي","رمادي"]',
  'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=85&auto=format&fit=crop',
  '["https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=85&auto=format&fit=crop"]',
  'هودي شتوي دافئ ببطانة داخلية ناعمة ومقاوم للرياح.',
  'Warm winter hoodie with soft inner lining.',
  '[
    {"name":"أسود","hex":"#1a1a1a","images":["https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=85&auto=format&fit=crop"],"sizes":{"M":6,"L":8,"XL":5,"XXL":3}},
    {"name":"كحلي","hex":"#1e3a5f","images":["https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800&q=85&auto=format&fit=crop"],"sizes":{"M":4,"L":6,"XL":4,"XXL":2}},
    {"name":"رمادي","hex":"#6b7280","images":["https://images.unsplash.com/photo-1578587018452-892bacefd3b2?w=800&q=85&auto=format&fit=crop"],"sizes":{"M":3,"L":4,"XL":2,"XXL":1}}
  ]',
  strftime('%s','now')*1000
),
(
  'باور بانك 10000mAh','Power Bank 10000mAh','electronics',320,18,'🔋','#bfdbfe',1,70,
  '[]','["أسود","أبيض"]',
  'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=800&q=85&auto=format&fit=crop',
  '["https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=800&q=85&auto=format&fit=crop"]',
  'باور بانك سعة 10000 ملي أمبير مع شحن سريع ومنفذين.',
  '10000mAh power bank with fast charging and dual ports.',
  '[
    {"name":"أسود","hex":"#111","images":["https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=800&q=85&auto=format&fit=crop"],"sizes":{"":40}},
    {"name":"أبيض","hex":"#f0f0f0","images":["https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=800&q=85&auto=format&fit=crop"],"sizes":{"":30}}
  ]',
  strftime('%s','now')*1000
),
(
  'باور بانك 5000mAh','Power Bank 5000mAh','electronics',180,10,'🔋','#bbf7d0',1,90,
  '[]','["أسود","أزرق"]',
  'https://images.unsplash.com/photo-1622979135225-d2ba269cf1ac?w=800&q=85&auto=format&fit=crop',
  '["https://images.unsplash.com/photo-1622979135225-d2ba269cf1ac?w=800&q=85&auto=format&fit=crop"]',
  'باور بانك خفيف سعة 5000 ملي أمبير مناسب للجيب.',
  'Lightweight 5000mAh pocket power bank.',
  '[
    {"name":"أسود","hex":"#111","images":["https://images.unsplash.com/photo-1622979135225-d2ba269cf1ac?w=800&q=85&auto=format&fit=crop"],"sizes":{"":50}},
    {"name":"أزرق","hex":"#2563eb","images":["https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=800&q=85&auto=format&fit=crop"],"sizes":{"":40}}
  ]',
  strftime('%s','now')*1000
),
(
  'كابا قطنية','Cotton Cap','acc',150,8,'🧢','#fecaca',1,60,
  '[]','["أسود","أبيض","كحلي","بيج"]',
  'https://images.unsplash.com/photo-1588850561407-ed78c456e2c0?w=800&q=85&auto=format&fit=crop',
  '["https://images.unsplash.com/photo-1588850561407-ed78c456e2c0?w=800&q=85&auto=format&fit=crop"]',
  'كابا قطنية أنيقة قابلة للتعديل.',
  'Stylish adjustable cotton cap.',
  '[
    {"name":"أسود","hex":"#111","images":["https://images.unsplash.com/photo-1588850561407-ed78c456e2c0?w=800&q=85&auto=format&fit=crop"],"sizes":{"":18}},
    {"name":"أبيض","hex":"#f5f5f5","images":["https://images.unsplash.com/photo-1521369909029-2afed882baee?w=800&q=85&auto=format&fit=crop"],"sizes":{"":15}},
    {"name":"كحلي","hex":"#1e3a5f","images":["https://images.unsplash.com/photo-1575428652377-a2d80e2277fc?w=800&q=85&auto=format&fit=crop"],"sizes":{"":14}},
    {"name":"بيج","hex":"#d4a574","images":["https://images.unsplash.com/photo-1534215754734-18e55d13e346?w=800&q=85&auto=format&fit=crop"],"sizes":{"":13}}
  ]',
  strftime('%s','now')*1000
),
(
  'سماعة بلوتوث','Bluetooth Headphones','electronics',420,20,'🎧','#bfdbfe',1,55,
  '[]','["أسود","أبيض"]',
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=85&auto=format&fit=crop',
  '["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=85&auto=format&fit=crop"]',
  'سماعة رأس لاسلكية بجودة صوت عالية وبطارية طويلة.',
  'Wireless headphones with rich sound and long battery.',
  '[
    {"name":"أسود","hex":"#111","images":["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=85&auto=format&fit=crop"],"sizes":{"":30}},
    {"name":"أبيض","hex":"#f0f0f0","images":["https://images.unsplash.com/photo-1484704849700-f032a568e944?w=800&q=85&auto=format&fit=crop"],"sizes":{"":25}}
  ]',
  strftime('%s','now')*1000
),
(
  'ساعة ذكية','Smartwatch','electronics',1100,15,'⌚','#fde68a',1,28,
  '[]','["أسود","فضي"]',
  'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&q=85&auto=format&fit=crop',
  '["https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&q=85&auto=format&fit=crop"]',
  'ساعة ذكية لتتبع اللياقة والإشعارات.',
  'Smartwatch for fitness tracking and notifications.',
  '[
    {"name":"أسود","hex":"#111","images":["https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&q=85&auto=format&fit=crop"],"sizes":{"":15}},
    {"name":"فضي","hex":"#c0c0c0","images":["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=85&auto=format&fit=crop"],"sizes":{"":13}}
  ]',
  strftime('%s','now')*1000
),
(
  'حقيبة ظهر','Backpack','acc',480,18,'🎒','#bbf7d0',1,42,
  '[]','["أسود","كحلي","رمادي"]',
  'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=85&auto=format&fit=crop',
  '["https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=85&auto=format&fit=crop"]',
  'حقيبة ظهر عملية بسعة كبيرة وجيوب متعددة.',
  'Practical backpack with large capacity.',
  '[
    {"name":"أسود","hex":"#111","images":["https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=85&auto=format&fit=crop"],"sizes":{"":18}},
    {"name":"كحلي","hex":"#1e3a5f","images":["https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?w=800&q=85&auto=format&fit=crop"],"sizes":{"":14}},
    {"name":"رمادي","hex":"#6b7280","images":["https://images.unsplash.com/photo-1590874103328-c17d4a1a0a0a?w=800&q=85&auto=format&fit=crop"],"sizes":{"":10}}
  ]',
  strftime('%s','now')*1000
);

INSERT OR IGNORE INTO banned_patterns (pattern, note, active, created_at) VALUES
('كس امك', 'شتيمة', 1, strftime('%s','now')*1000),
('كس اختك', 'شتيمة', 1, strftime('%s','now')*1000),
('ابن المتناكه', 'شتيمة', 1, strftime('%s','now')*1000),
('شرموطه', 'شتيمة', 1, strftime('%s','now')*1000),
('متناكه', 'شتيمة', 1, strftime('%s','now')*1000),
('زب', 'شتيمة', 1, strftime('%s','now')*1000),
('كسم', 'شتيمة', 1, strftime('%s','now')*1000),
('عرص', 'شتيمة', 1, strftime('%s','now')*1000),
('خول', 'شتيمة', 1, strftime('%s','now')*1000),
('fuck', 'english', 1, strftime('%s','now')*1000),
('shit', 'english', 1, strftime('%s','now')*1000),
('bitch', 'english', 1, strftime('%s','now')*1000),
('http://', 'رابط', 1, strftime('%s','now')*1000),
('https://', 'رابط', 1, strftime('%s','now')*1000),
('www.', 'رابط', 1, strftime('%s','now')*1000);


-- Customer tools and operational records (fresh-install schema)
CREATE TABLE IF NOT EXISTS customer_addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, label TEXT DEFAULT 'المنزل',
  customer_name TEXT NOT NULL, phone TEXT NOT NULL, governorate TEXT NOT NULL, address TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customer_addresses_user ON customer_addresses(user_id);

CREATE TABLE IF NOT EXISTS order_status_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL, old_status TEXT, new_status TEXT NOT NULL,
  note TEXT DEFAULT '', created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_history_order ON order_status_history(order_id, created_at);

CREATE TABLE IF NOT EXISTS coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE COLLATE NOCASE, discount_type TEXT NOT NULL CHECK(discount_type IN ('percent','fixed')),
  discount_value INTEGER NOT NULL CHECK(discount_value > 0), min_subtotal INTEGER NOT NULL DEFAULT 0,
  max_uses INTEGER, uses_count INTEGER NOT NULL DEFAULT 0, starts_at INTEGER, expires_at INTEGER, active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, coupon_id INTEGER NOT NULL, user_id TEXT NOT NULL, order_id INTEGER NOT NULL UNIQUE, discount_amount INTEGER NOT NULL, created_at INTEGER NOT NULL,
  UNIQUE(coupon_id,user_id,order_id)
);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user ON coupon_redemptions(user_id,coupon_id);

CREATE TABLE IF NOT EXISTS abandoned_carts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, cart_json TEXT NOT NULL, updated_at INTEGER NOT NULL, recovered_at INTEGER,
  UNIQUE(user_id)
);


-- Coupons and redemption ledger (fresh-install schema)
CREATE TABLE IF NOT EXISTS coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  discount_type TEXT NOT NULL CHECK(discount_type IN ('percent','fixed')),
  discount_value INTEGER NOT NULL CHECK(discount_value > 0),
  min_order INTEGER NOT NULL DEFAULT 0,
  max_discount INTEGER,
  usage_limit INTEGER,
  uses_count INTEGER NOT NULL DEFAULT 0,
  per_user_limit INTEGER NOT NULL DEFAULT 1,
  starts_at INTEGER,
  ends_at INTEGER,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coupons_active_code ON coupons(code, active);
CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  coupon_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  order_id INTEGER NOT NULL UNIQUE,
  discount_amount INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_user ON coupon_redemptions(coupon_id,user_id);

CREATE TABLE IF NOT EXISTS coupon_user_usage (
  coupon_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  uses_count INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (coupon_id,user_id)
);
