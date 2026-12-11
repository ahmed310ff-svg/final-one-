-- حدّث المنتجات الحالية بـ variants واقعية (شغّل بعد migration_v3)
-- عدّل حسب أسماء منتجاتك لو مختلفة

UPDATE products SET variants = '[
  {"name":"أبيض","hex":"#f5f5f5","images":["https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=85&auto=format&fit=crop"],"sizes":{"S":8,"M":12,"L":10,"XL":6,"XXL":4}},
  {"name":"أسود","hex":"#111111","images":["https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&q=85&auto=format&fit=crop"],"sizes":{"S":5,"M":10,"L":8,"XL":5,"XXL":2}},
  {"name":"أحمر","hex":"#c0392b","images":["https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=85&auto=format&fit=crop"],"sizes":{"S":4,"M":6,"L":5,"XL":3,"XXL":1}},
  {"name":"أخضر","hex":"#27ae60","images":["https://images.unsplash.com/photo-1622445275576-721325763afe?w=800&q=85&auto=format&fit=crop"],"sizes":{"S":3,"M":5,"L":4,"XL":2,"XXL":1}},
  {"name":"أسمر","hex":"#8B4513","images":["https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=800&q=85&auto=format&fit=crop"],"sizes":{"S":2,"M":4,"L":3,"XL":2,"XXL":0}}
]', stock = 95
WHERE name_ar LIKE '%تيشيرت%' OR name_en LIKE '%T-shirt%' OR name_en LIKE '%Tshirt%';

UPDATE products SET variants = '[
  {"name":"أسود","hex":"#1a1a1a","images":["https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800&q=85&auto=format&fit=crop"],"sizes":{"M":6,"L":8,"XL":5,"XXL":3}},
  {"name":"كحلي","hex":"#1e3a5f","images":["https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800&q=85&auto=format&fit=crop"],"sizes":{"M":4,"L":6,"XL":4,"XXL":2}},
  {"name":"رمادي","hex":"#6b7280","images":["https://images.unsplash.com/photo-1578587018452-892bacefd3b2?w=800&q=85&auto=format&fit=crop"],"sizes":{"M":3,"L":4,"XL":2,"XXL":1}}
]', stock = 48
WHERE name_ar LIKE '%جاكيت%' OR name_ar LIKE '%هودي%' OR name_en LIKE '%hoodie%' OR name_en LIKE '%jacket%';

UPDATE products SET variants = '[
  {"name":"أسود","hex":"#111","images":["https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=800&q=85&auto=format&fit=crop"],"sizes":{"":40}},
  {"name":"أبيض","hex":"#f0f0f0","images":["https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=800&q=85&auto=format&fit=crop"],"sizes":{"":30}}
]', stock = 70
WHERE name_ar LIKE '%باور%' OR name_en LIKE '%Power%' OR name_ar LIKE '%شاحن%';

UPDATE products SET variants = '[
  {"name":"أسود","hex":"#111","images":["https://images.unsplash.com/photo-1588850561407-ed78c456e2c0?w=800&q=85&auto=format&fit=crop"],"sizes":{"":18}},
  {"name":"أبيض","hex":"#f5f5f5","images":["https://images.unsplash.com/photo-1521369909029-2afed882baee?w=800&q=85&auto=format&fit=crop"],"sizes":{"":15}},
  {"name":"كحلي","hex":"#1e3a5f","images":["https://images.unsplash.com/photo-1575428652377-a2d80e2277fc?w=800&q=85&auto=format&fit=crop"],"sizes":{"":14}},
  {"name":"بيج","hex":"#d4a574","images":["https://images.unsplash.com/photo-1534215754734-18e55d13e346?w=800&q=85&auto=format&fit=crop"],"sizes":{"":13}}
]', stock = 60
WHERE name_ar LIKE '%كاب%' OR name_en LIKE '%Cap%' OR name_ar LIKE '%قبعة%';

-- لأي منتج لسه variants فاضي: ابنِ من colors/sizes القديمة (توزيع المخزون)
-- ده اختياري؛ الـ Backend بيعمل نفس التحويل تلقائياً عند القراءة
