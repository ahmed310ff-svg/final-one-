/**
 * نظام فلترة التعليقات والتقييمات
 * - تطبيع النص (إزالة تشكيل، تكرار حروف، مسافات زائدة)
 * - كشف الشتائم والروابط مع مطابقة الكلمات/العبارات كاملة لتجنب التطابقات الجزئية الخاطئة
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
 * فحص النص مقابل قائمة الأنماط.
 * الكلمات المفردة تُطابق ككلمات كاملة فقط، وليس كجزء من كلمة أخرى.
 * نسمح بتقسيم الكلمة على مسافات قليلة للتحايل (مثال: خ و ل)، مع
 * اشتراط أن يكون مجموع المقاطع هو الكلمة المحظورة بالضبط.
 */
export function checkTextAgainstPatterns(text, patterns = FALLBACK_PATTERNS) {
  const { withSpaces } = normalizeForFilter(text);
  if (!withSpaces) return { ok: true };
  // كشف الروابط والنطاقات المباشرة حتى عند غياب http أو www.
  if (/(?:\b[a-z][a-z0-9+.-]{1,20}:\/\/|www\.)|\b(?:[a-z0-9-]+\.)+[a-z]{2,63}(?:\b|\/|\?)/i.test(String(text || ""))) {
    return { ok: false, type: "link", matched: "URL" };
  }

  const tokens = withSpaces.split(" ").filter(Boolean);
  for (const raw of patterns) {
    if (!raw || typeof raw !== "string") continue;
    const p = normalizeForFilter(raw);
    if (!p.withSpaces) continue;

    const isLink = /https?:|www\.|\b[a-z0-9-]+\.(?:com|net|org|io|co|eg|app|store|shop|info|me|dev)(?:\b|\/)/i.test(raw);
    let hit = false;

    if (isLink) {
      // الروابط تُكتشف داخل النص حتى لو سبقها أو لحقها كلام.
      hit = withSpaces.includes(p.withSpaces) || /(?:https?:\/\/|www\.)/i.test(raw) && /(?:https?:\/\/|www\.)/i.test(text);
    } else {
      const patternTokens = p.withSpaces.split(" ").filter(Boolean);
      if (patternTokens.length > 1) {
        // العبارات المسيئة: تسلسل كلمات كامل، لا مجرد جزء من كلمة.
        outer: for (let i = 0; i <= tokens.length - patternTokens.length; i++) {
          for (let j = 0; j < patternTokens.length; j++) {
            if (tokens[i + j] !== patternTokens[j]) continue outer;
          }
          hit = true;
          break;
        }
      } else {
        const word = patternTokens[0];
        // مطابقة كلمة مستقلة.
        hit = tokens.includes(word);

        // كشف التحايل بتوزيع حروف الكلمة على مقاطع مفصولة بمسافات،
        // دون مطابقة جزء من كلمة أطول مثل "خول" داخل "الدخول" أو "زب" داخل "زبون".
        if (!hit && word.length >= 2) {
          for (let i = 0; i < tokens.length && !hit; i++) {
            let joined = "";
            for (let j = i; j < tokens.length && j < i + 5; j++) {
              joined += tokens[j];
              if (joined === word) {
                hit = true;
                break;
              }
              if (joined.length >= word.length || !word.startsWith(joined)) break;
            }
          }
        }
      }
    }

    if (hit) {
      return { ok: false, type: isLink ? "link" : "profanity", matched: raw };
    }
  }
  return { ok: true };
}

/** جلب الأنماط النشطة؛ القائمة الفارغة مقصودة وتُحترم، والـ fallback عند غياب الجدول فقط. */
export async function loadBannedPatterns(env) {
  try {
    const { results } = await env.DB.prepare(
      "SELECT pattern FROM banned_patterns WHERE active = 1"
    ).all();
    const fromDb = (results || []).map(r => r.pattern).filter(Boolean);
    return fromDb;
  } catch (e) {
    // الجدول قد لا يكون موجوداً بعد
  }
  return FALLBACK_PATTERNS;
}

/**
 * فحص كامل وتسجيل المخالفة مع تصعيد تدريجي للعقوبة حسب عدد المخالفات خلال 30 يوماً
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
    const norm = normalizeForFilter(comment);

    // سجّل المخالفة أولاً للاحتفاظ بأثر واضح في لوحة الأدمن.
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

    // التدرّج يمنع حظراً أسبوعياً من أول خطأ: أول مخالفتين رفض فقط، الثالثة يوم، والخامسة أسبوع.
    const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM violations WHERE user_id=? AND created_at>? ")
      .bind(userId, now - 30 * 24 * 60 * 60 * 1000).first();
    const strikes = Number(count?.n || 1);
    const banDays = strikes >= 5 ? 7 : strikes >= 3 ? 1 : 0;
    const banUntil = banDays ? now + banDays * 24 * 60 * 60 * 1000 : 0;
    if (banDays) {
      try { await env.DB.prepare("UPDATE users SET comment_banned_until=? WHERE id=?").bind(banUntil,userId).run(); }
      catch (e) { console.error("Failed to set comment ban:", e); }
    }
    return { allowed:false, error:"COMMENT_REJECTED", type:check.type, banned:!!banDays, remainingDays:banDays, banUntil, strikes };
  }

  return { allowed: true };
}

export { FALLBACK_PATTERNS };
