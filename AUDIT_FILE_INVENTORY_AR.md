# جرد نسخة MAISON NOIR بعد التنظيف

إجمالي الملفات: **98**. تم حذف 5 ملفات ثبت عدم حاجة الإصدار الحالي إليها. لم تُحذف أي قاعدة D1 أو بيانات عملاء؛ لا توجد قاعدة SQLite محلية داخل حزمة المشروع.

## الملفات حسب النوع

### Pages Functions (37)

```text
functions/_middleware.js
functions/api/abandoned-cart.js
functions/api/addresses.js
functions/api/addresses/[id].js
functions/api/admin/_middleware.js
functions/api/admin/abandoned-carts.js
functions/api/admin/activity.js
functions/api/admin/banned-patterns.js
functions/api/admin/coupons.js
functions/api/admin/coupons/[id].js
functions/api/admin/customers/[id].js
functions/api/admin/inventory.js
functions/api/admin/orders.js
functions/api/admin/orders/[id].js
functions/api/admin/products.js
functions/api/admin/products/[id].js
functions/api/admin/reviews.js
functions/api/admin/settings.js
functions/api/admin/stats.js
functions/api/admin/upload.js
functions/api/admin/users.js
functions/api/admin/users/[id].js
functions/api/admin/violations.js
functions/api/coupons.js
functions/api/login.js
functions/api/logout.js
functions/api/me.js
functions/api/my-orders.js
functions/api/order.js
functions/api/products.js
functions/api/products/[id].js
functions/api/profile.js
functions/api/register.js
functions/api/reviews.js
functions/api/shipping.js
functions/api/track.js
functions/api/wishlist.js
```

### Shared libraries (4)

```text
lib/admin-audit.js
lib/auth.js
lib/moderation.js
lib/products.js
```

### Frontend assets (34)

```text
public/_headers
public/_routes.json
public/admin.html
public/catalog.js
public/checkout.html
public/collections.html
public/contact.html
public/index.html
public/js/admin-theme.js
public/js/admin.js
public/js/checkout.js
public/js/collections.js
public/js/contact.js
public/js/index.js
public/js/login.js
public/js/order-success.js
public/js/orders.js
public/js/policy.js
public/js/product.js
public/js/profile.js
public/js/track-2.js
public/js/track.js
public/js/wishlist.js
public/login.html
public/maison.css
public/maison.js
public/order-success.html
public/orders.html
public/policy.html
public/product.html
public/profile.html
public/story.html
public/track.html
public/wishlist.html
```

### SQL (9)

```text
MAKE_ADMIN.sql
MIGRATE_ADMIN_PROFESSIONAL.sql
MIGRATE_AUDIT_FIXES.sql
MIGRATE_CUSTOMER_PROFILE.sql
MIGRATE_GROUP_KEY.sql
MIGRATE_ORDER_CANCELLATION_ATOMIC.sql
MIGRATE_PASSWORD_ITERATIONS.sql
MIGRATE_TO_COLOR_PRODUCTS.sql
schema.sql
```

### Tests and tooling (2)

```text
scripts/check-syntax.mjs
tests/api-integration.test.mjs
```

### Documentation (11)

```text
ADMIN_DASHBOARD_UPDATE_AR.md
ADMIN_VISUAL_REDESIGN_AR.md
AUDIT_FILE_INVENTORY_AR.md
AUDIT_FIXES_AR.md
FIXES_REPORT_AR.md
IMPLEMENTATION_REPORT_AR.md
MIGRATIONS_GUIDE_AR.md
ORDER_TRACKING_UPDATE_AR.md
PRELAUNCH_AUDIT_AR.md
PRELAUNCH_AUDIT_REPORT_AR.md
README.md
```

### Root/config (1)

```text
package.json
```

## الملفات المحذوفة

- `lib/variants.js` — لا توجد مراجع import له في التطبيق أو الاختبارات الحالية.
- `seed_variants.sql` — يعتمد على عمود `products.variants` القديم غير الموجود في المخطط الحالي.
- `DATABASE_ALL_IN_ONE.sql` — ملف توجيهي/ترحيل قديم يكرر إضافة `users.disabled` الموجودة في `MIGRATE_AUDIT_FIXES.sql`.
- `D1_RESET_AND_INSTALL.sql` — ملف حذف وإعادة إنشاء مدمّر يكرر `schema.sql` ولا حاجة لإبقائه في حزمة التشغيل.
- `MIGRATE_FIXES_OPTIONAL.sql` — يغيّر بيانات الحظر والمخالفات اختيارياً، وليس مطلوباً لتشغيل الإصدار.

## ما تم الإبقاء عليه عمداً

بقيت ملفات الترحيل التاريخية `MIGRATE_TO_COLOR_PRODUCTS.sql` و`MIGRATE_GROUP_KEY.sql` وغيرها لأن بعض قواعد D1 القديمة قد تحتاج مسار ترقية مختلفاً. لا تشغّلها إلا بعد فحص الجداول والأعمدة واتباع `MIGRATIONS_GUIDE_AR.md`.

## فحوص ما بعد التنظيف

- تشغيل `npm test` بعد الحذف والتعديلات التوثيقية.
- مراجعة عدم وجود مراجع إلى الملفات المحذوفة في ملفات التشغيل والتوثيق النشطة.
- التحقق من خلو الأرشيف من ملفات قواعد بيانات محلية مثل `.db` و`.sqlite` و`.sqlite3`.
