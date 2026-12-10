# متجر — Cloudflare Pages + D1 (+ لوحة تحكم أدمن)

## المميزات
- تصفح وسلة بدون تسجيل — التسجيل عند تأكيد الطلب
- دخول/تسجيل برقم موبايل مصري
- مقاسات وألوان + مخزون يخصم مع كل طلب
- شحن حسب المحافظة + شحن مجاني فوق 1000 ج.م
- صفحة طلباتي + **تتبع طلب عام** (`/track.html`) برقم الطلب والموبايل
- تقييمات المنتجات (بعد الشراء)
- قائمة مفضلة متزامنة مع الحساب
- صور منتجات + وصف + تقييم متوسط
- تأثيرات 3D على كروت المنتجات + صفحة تفاصيل منتج
- لوحة أدمن: منتجات / طلبات / مستخدمين / إحصائيات / رفع صور (R2)
- حماية: PBKDF2، Rate limit، Sessions آمنة، CSP headers

## هيكل المشروع
```
public/
  index.html       ← المتجر
  track.html       ← تتبع الطلب (عام)
  orders.html      ← طلباتي
  admin.html       ← لوحة التحكم
  login.html
  catalog.js       ← صور احتياطية من Unsplash
functions/api/
  products.js + products/[id].js
  order.js track.js reviews.js wishlist.js
  admin/...
lib/auth.js
schema.sql
migration_admin.sql
migration_v2.sql   ← صور/وصف/تقييمات/مفضلة
```

## تحديث قاعدة موجودة
1. نفّذ `migration_admin.sql` ثم `migration_v2.sql` في D1 Console (كل ALTER لوحده لو لزم).
2. ارفع الملفات على GitHub → Cloudflare Deploy.

## رفع صور المنتجات (R2)
1. أنشئ R2 bucket في Cloudflare.
2. في Pages → Settings → Bindings أضف R2 binding باسم **`IMAGES`**.
3. (اختياري) Environment Variable: `R2_PUBLIC_URL` = رابط الـ public bucket.
4. من الأدمن استخدم حقل رابط الصورة أو Endpoint: `POST /api/admin/upload` (multipart field: `file`).

## Environment Variables المقترحة
- `RESEND_API_KEY` + `ADMIN_EMAIL` + `FROM_EMAIL` → إيميل طلبات جديدة
- `R2_PUBLIC_URL` → رابط عام لصور R2

## ملاحظات
- التسجيل الجديد لازم رقم `01xxxxxxxxx`
- لو المخزون خلص المنتج يختفي من المتجر
- التقييم يتطلب شراء سابق لنفس المنتج
- بوابة الدفع والكوبونات وإشعارات واتساب: غير مفعّلة حاليًا (جاهزة للتوسع لاحقًا)
