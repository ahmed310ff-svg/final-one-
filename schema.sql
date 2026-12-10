-- هذا الملف لتنصيب جديد بالكامل (D1 فاضية). لو عندك قاعدة شغالة فعلاً، استخدم migration_admin.sql ثم migration_v2.sql.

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
  image_url TEXT DEFAULT '',
  images TEXT NOT NULL DEFAULT '[]',
  description_ar TEXT DEFAULT '',
  description_en TEXT DEFAULT '',
  rating_avg REAL NOT NULL DEFAULT 0,
  reviews_count INTEGER NOT NULL DEFAULT 0,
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

INSERT INTO products (name_ar,name_en,category,price,discount,emoji,bg_color,active,stock,sizes,colors,image_url,description_ar,description_en,created_at) VALUES
('تيشيرت قطن','Cotton T-shirt','clothes',250,20,'👕','#bbf7d0',1,50,'["S","M","L","XL","XXL"]','["أبيض","أسود","كحلي","رمادي"]','https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=85&auto=format&fit=crop','تيشيرت قطن 100% مريح وأنيق للاستخدام اليومي.','100% cotton comfortable everyday t-shirt.',strftime('%s','now')*1000),
('جاكيت شتوي','Winter jacket','clothes',780,15,'🧥','#fde68a',1,30,'["M","L","XL","XXL"]','["أسود","كحلي","بيج"]','https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=85&auto=format&fit=crop','جاكيت شتوي دافئ ببطانة داخلية ناعمة.','Warm winter jacket with soft inner lining.',strftime('%s','now')*1000),
('حذاء رياضي','Sneakers','clothes',650,10,'👟','#bfdbfe',1,40,'["40","41","42","43","44","45"]','["أبيض","أسود","رمادي"]','https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=85&auto=format&fit=crop','حذاء رياضي خفيف ومناسب للمشي والتمرين.','Lightweight sneakers for walking and training.',strftime('%s','now')*1000),
('سماعة بلوتوث','Bluetooth headphones','electronics',420,22,'🎧','#bfdbfe',1,80,'[]','["أسود","أبيض"]','https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=85&auto=format&fit=crop','سماعة رأس لاسلكية بجودة صوت عالية وبطارية طويلة.','Wireless headphones with rich sound and long battery.',strftime('%s','now')*1000),
('شاحن سريع','Fast charger','electronics',180,12,'🔌','#bbf7d0',1,100,'[]','[]','https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=800&q=85&auto=format&fit=crop','شاحن سريع متوافق مع معظم الأجهزة.','Fast charger compatible with most devices.',strftime('%s','now')*1000),
('ساعة ذكية','Smartwatch','electronics',1200,23,'⌚','#fde68a',1,25,'[]','["أسود","فضي"]','https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&q=85&auto=format&fit=crop','ساعة ذكية لتتبع اللياقة والإشعارات.','Smartwatch for fitness tracking and notifications.',strftime('%s','now')*1000),
('طقم أكواب','Cup set','home',320,18,'☕','#fecaca',1,60,'[]','[]','https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=800&q=85&auto=format&fit=crop','طقم أكواب أنيق للمكتب والمنزل.','Elegant cup set for home and office.',strftime('%s','now')*1000),
('مصباح مكتب','Desk lamp','home',290,15,'💡','#fde68a',1,45,'[]','["أبيض","أسود"]','https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=85&auto=format&fit=crop','مصباح مكتب بضوء دافئ قابل للتعديل.','Adjustable warm desk lamp.',strftime('%s','now')*1000),
('مخدة طبية','Medical pillow','home',210,10,'🛏️','#bfdbfe',1,70,'[]','[]','https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=800&q=85&auto=format&fit=crop','مخدة طبية لدعم الرقبة أثناء النوم.','Medical pillow for neck support.',strftime('%s','now')*1000),
('حقيبة ظهر','Backpack','acc',480,20,'🎒','#bbf7d0',1,55,'[]','["أسود","كحلي","رمادي"]','https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=85&auto=format&fit=crop','حقيبة ظهر عملية بسعة كبيرة وجيوب متعددة.','Practical backpack with large capacity.',strftime('%s','now')*1000),
('نظارة شمس','Sunglasses','acc',350,19,'🕶️','#fecaca',1,90,'[]','["أسود","بني"]','https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&q=85&auto=format&fit=crop','نظارة شمس بحماية من الأشعة فوق البنفسجية.','UV-protected sunglasses.',strftime('%s','now')*1000),
('محفظة جلد','Leather wallet','acc',300,25,'👛','#fecaca',1,75,'[]','["بني","أسود"]','https://images.unsplash.com/photo-1627123424574-724758594e93?w=800&q=85&auto=format&fit=crop','محفظة جلد أنيقة وعملية.','Elegant practical leather wallet.',strftime('%s','now')*1000);
