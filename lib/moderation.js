/**
 * نظام فلترة التعليقات والتقييمات
 * - تطبيع النص (إزالة تشكيل، تكرار حروف، مسافات زائدة)
 * - كشف الشتائم والروابط
 * - قائمة أنماط محظورة من قاعدة البيانات + قائمة احتياطية ثابتة
 */

const FALLBACK_PATTERNS = [
  "كس امك", "كس اختك", "ابن المتناكه", "ابن الشرموطه", "شرموطه", "متناكه",
  "زب", "كسم", "يلعن", "عرص", "خول", "منيوك", "نيك", "طيز", "شرموط",
  "قحبه", "قحبة", "fuck", "shit", "bitch", "asshole",
  "http://", "https://", "www."
];

// أنماط بطول <= هذا الحد (بعد التطبيع وبدون مسافات) تُطابق ككلمة كاملة
const SHORT_PATTERN_MAX = 4;
// الحظر الأسبوعي يبدأ عند المخالفة الثانية خلال هذه المدة (المخالفة الأولى = رفض + تسجيل فقط)
const REPEAT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** إزالة التشكيل العربي */
function stripTashkeel(s) {
  return String(s || "").replace(/[\u064B-\u065F\u0670]/g, "");
}

/** تقليل الحروف المتكررة (كسسسس → كس) مع الحفاظ على حرفين كحد أقصى للتكرار الطبيعي */
function collapseRepeats(s) {
  return String(s || "").replace(/(.)\1{2,}/g, "$1$1");
}

/** تطبيع كامل للفحص */
export function normalizeForFilter(text) {
  let t = String(text || "");
  t = stripTashkeel(t);
  t = t.toLowerCase();
  // توحيد بعض الحروف العربية الشائعة في الشتائم
  t = t
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي");
  t = collapseRepeats(t);
  // إزالة المسافات الزائدة والرموز غير الحروف/الأرقام
  t = t.replace(/[^\u0600-\u06FFa-z0-9\s]/gi, " ");
  t = t.replace(/\s+/g, " ").trim();
  // نسخة بدون مسافات للكشف عن كلمات متلاصقة
  const noSpace = t.replace(/\s+/g, "");
  return { withSpaces: t, noSpace };
}

/**
 * فحص النص مقابل قائمة الأنماط
 * @returns {{ok: true} | {ok: false, type: string, matched: string}}
 */
export function checkTextAgainstPatterns(text, patterns = FALLBACK_PATTERNS) {
  const { withSpaces, noSpace } = normalizeForFilter(text);
  if (!withSpaces && !noSpace) return { ok: true };

  const padded = " " + withSpaces + " ";
  for (const raw of patterns) {
    if (!raw || typeof raw !== "string") continue;
    const p = normalizeForFilter(raw);
    if (!p.withSpaces && !p.noSpace) continue;

    const isLink = /https?:|www\./i.test(raw);
    let hit;
    if (isLink) {
      hit = (p.withSpaces && withSpaces.includes(p.withSpaces)) || (p.noSpace && noSpace.includes(p.noSpace));
    } else if (p.noSpace.length <= SHORT_PATTERN_MAX) {
      // الكلمات القصيرة (زب، خول...) تُطابق ككلمة كاملة فقط، وإلا تُرفض كلمات سليمة مثل "الدخول" و"ممتاز بجد"
      hit = padded.includes(" " + p.withSpaces + " ");
    } else {
      // الأنماط الأطول: مطابقة جزئية مع مسافات أو بدونها (لكشف التحايل بالمسافات)
      hit = (p.withSpaces && withSpaces.includes(p.withSpaces)) || (p.noSpace && noSpace.includes(p.noSpace));
    }
    if (hit) {
      return { ok: false, type: isLink ? "link" : "profanity", matched: raw };
    }
  }
  return { ok: true };
}

/** جلب الأنماط النشطة من قاعدة البيانات مع fallback */
export async function loadBannedPatterns(env) {
  try {
    const { results } = await env.DB.prepare(
      "SELECT pattern FROM banned_patterns WHERE active = 1"
    ).all();
    const fromDb = (results || []).map(r => r.pattern).filter(Boolean);
    if (fromDb.length) return fromDb;
  } catch (e) {
    // الجدول قد لا يكون موجوداً بعد
  }
  return FALLBACK_PATTERNS;
}

/**
 * فحص كامل + تسجيل مخالفة + حظر أسبوعي عند المخالفة
 * @returns {{ allowed: true } | { allowed: false, error: string, remainingDays?: number }}
 */
export async function moderateComment(env, { userId, productId, text }) {
  // 1) تحقق من الحظر الحالي
  try {
    const u = await env.DB.prepare(
      "SELECT comment_banned_until FROM users WHERE id = ?"
    ).bind(userId).first();
    const banUntil = Number(u && u.comment_banned_until) || 0;
    if (banUntil > Date.now()) {
      const remainingMs = banUntil - Date.now();
      const remainingDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
      return {
        allowed: false,
        error: "COMMENT_BANNED",
        remainingDays: Math.max(1, remainingDays),
        banUntil
      };
    }
  } catch (e) {
    // عمود قد لا يكون موجوداً — نكمل
  }

  // 2) حدود الطول
  const comment = typeof text === "string" ? text.trim() : "";
  if (comment.length > 0 && comment.length < 3) {
    return { allowed: false, error: "COMMENT_TOO_SHORT" };
  }
  if (comment.length > 500) {
    return { allowed: false, error: "COMMENT_TOO_LONG" };
  }

  // 3) فلترة المحتوى
  const patterns = await loadBannedPatterns(env);
  const check = checkTextAgainstPatterns(comment, patterns);
  if (!check.ok) {
    const now = Date.now();
    const banUntil = now + 7 * 24 * 60 * 60 * 1000; // أسبوع
    const norm = normalizeForFilter(comment);

    // تسجيل المخالفة
    try {
      await env.DB.prepare(
        `INSERT INTO violations (user_id, product_id, original_text, normalized_text, violation_type, created_at, status)
         VALUES (?, ?, ?, ?, ?, ?, 'open')`
      ).bind(
        userId,
        productId || null,
        comment.slice(0, 1000),
        norm.withSpaces.slice(0, 500),
        check.type || "profanity",
        now
      ).run();
    } catch (e) {
      console.error("Failed to log violation:", e);
    }

    // الحظر فقط عند تكرار المخالفة (المخالفة الأولى تحذير + رفض) لتقليل أثر أي مطابقة خاطئة
    let banned = false;
    try {
      const c = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM violations WHERE user_id = ? AND created_at > ?"
      ).bind(userId, now - REPEAT_WINDOW_MS).first();
      if ((c && c.n) >= 2) {
        await env.DB.prepare(
          "UPDATE users SET comment_banned_until = ? WHERE id = ?"
        ).bind(banUntil, userId).run();
        banned = true;
      }
    } catch (e) {
      console.error("Failed to set comment ban:", e);
    }

    return {
      allowed: false,
      error: "COMMENT_REJECTED",
      type: check.type,
      banned,
      remainingDays: banned ? 7 : 0
    };
  }

  return { allowed: true };
}

export { FALLBACK_PATTERNS };
