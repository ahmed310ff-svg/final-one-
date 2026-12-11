# متجر — Cloudflare Pages + D1 (+ لوحة تحكم أدمن)

## المميزات (بعد التحديثات)
- **متغيرات ألوان مستقلة**: كل لون له صوره + مقاساته + مخزون مستقل لكل مقاس (مثل أمازون)
- تصفح وسلة بدون تسجيل — التسجيل عند تأكيد الطلب
- فصل مسار **اطلب الآن (Buy Now)** عن **إضافة للسلة**
- دخول/تسجيل برقم موبايل مصري
- شحن حسب المحافظة + شحن مجاني فوق 1000 ج.م
- صفحة طلباتي + تتبع طلب عام (`/track.html`)
- **نظام تقييمات ومراجعات** مع متوسط ديناميكي + Empty State
- **إشراف تعليقات**: فلترة شتائم/روابط، رفض فوري، حظر أسبوعي، سجل مخالفات
- قائمة مفضلة متزامنة مع الحساب
- صور منتجات + وصف + تقييم متوسط + كاروسيل صور مع Swipe
- لوحة أدمن: منتجات (مع إدارة المتغيرات) / طلبات / مستخدمين / إحصائيات / مخالفات / كلمات محظورة / رفع صور (R2)
- حماية: PBKDF2، Rate limit، Sessions آمنة، CSP headers

## هيكل المشروع
```
public/
  index.html       ← المتجر (واجهة + كاروسيل + متغيرات)
  track.html       ← تتبع الطلب
  orders.html      ← طلباتي
  admin.html       ← لوحة التحكم
  login.html
  catalog.js
functions/api/
  products.js + products/[id].js
  order.js track.js reviews.js wishlist.js
  admin/products, orders, users, stats, upload
  admin/violations.js
  admin/banned-patterns.js
lib/
  auth.js
  variants.js      ← منطق المتغيرات والمخزون
  moderation.js    ← فلترة التعليقات والحظر
schema.sql
migration_admin.sql
migration_v2.sql
migration_v3.sql   ← variants + violations + banned_patterns + comment_banned_until
```

## تحديث قاعدة موجودة
1. نفّذ بالترتيب في D1 Console:
   - `migration_admin.sql`
   - `migration_v2.sql`
   - `migration_v3.sql` (كل ALTER لوحده لو لزم)
2. ارفع الملفات على GitHub → Cloudflare Deploy.

## شكل الـ variants (JSON)
```json
[
  {
    "name": "أسود",
    "hex": "#111111",
    "images": ["https://..."],
    "sizes": { "S": 10, "M": 5, "L": 0 }
  }
]
```
المنتجات بدون مقاسات تستخدم `""` كمفتاح كمية عامة.

## Environment Variables
- `RESEND_API_KEY` + `ADMIN_EMAIL` + `FROM_EMAIL`
- `R2_PUBLIC_URL` (لصور R2)

## ملاحظات
- التقييم يتطلب شراء سابق
- عند مخالفة تعليق: رفض فوري + حظر 7 أيام + تسجيل في violations
- الأدمن يستطيع فك الحظر / تمديده / حذف الحساب من `/api/admin/violations`
