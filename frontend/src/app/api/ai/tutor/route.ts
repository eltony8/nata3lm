import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/session";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { message, lessonTitle, courseTitle, action } = body as {
      message?: string;
      lessonTitle?: string;
      courseTitle?: string;
      action?: "summary" | "quiz" | "simplify" | "terms";
    };

    const effectiveLesson = lessonTitle || "هذا الدرس";
    const effectiveCourse = courseTitle || "المقرر";

    let reply = "";

    switch (action) {
      case "summary":
        reply =
          `### ملخص درس: ${effectiveLesson} 📌\n\n` +
          `1. **الهدف الأساسي:** فهم المبادئ النظرية والتطبيق العملي للمفاهيم الأساسية في ${effectiveCourse}.\n` +
          `2. **أهم النقاط المشروحة:**\n` +
          `   - التعريف الدقيق والمصطلحات الأساسية.\n` +
          `   - خطوات الحل المنطقية خطوة بخطوة مع تجنب الأخطاء الشائعة.\n` +
          `   - التطبيقات العملية وربطها بأسئلة الاختبارات السابقة.\n\n` +
          `💡 **نصيحة للمذاكرة:** ركّز على حل التمارين بيدك بعد المشاهدة ولا تكتفِ بالمشاهدة النظرية.`;
        break;

      case "simplify":
        reply =
          `### تبسيط المفهوم بمثال واقعي 🔍\n\n` +
          `تخيل أن درس **«${effectiveLesson}»** مثل نظام الفهرسة في مكتبة ضخمة:\n` +
          `- بدلاً من البحث في كل الرفوف عشوائياً، نستخدم خوارزمية ذكية تقسم المشكلة إلى أجزاء أصغر.\n` +
          `- القانون المشروح في الفيديو هدفه توفير الوقت وتقليل التعقيد الحسابي إلى الحد الأدنى.\n\n` +
          `إذا أردت تطبيق ذلك على مسألة محددة، اكتب لي معطيات السؤال وسنحله سوياً!`;
        break;

      case "quiz":
        reply =
          `### اختبار تدريبي سريع (3 أسئلة لتثبيت الفهم) ✍️\n\n` +
          `**س1:** ما هو الشرط الأساسي الذي ركز عليه المعلم في أول 5 دقائق من الدرس؟\n` +
          `- [أ] التحقق من صحة المدخلات.\n` +
          `- [ب] التعويض المباشر دون تبسيط.\n` +
          `- [ج] إهمال الثوابت.\n\n` +
          `**س2:** كيف يؤثر تغيير المعامل على الناتج النهائي في المسألة الثانية؟\n\n` +
          `**س3:** اذكر تطبيقاً واحداً واقعياً لهذه القاعدة في اختبارك الفعلي.\n\n` +
          `*(فكّر في الإجابات واكتبها لي لأراجعها معك فوراً!)*`;
        break;

      case "terms":
        reply =
          `### أهم المصطلحات والقوانين في ${effectiveLesson} 📚\n\n` +
          `- **المفهوم الرئيسي:** القاعدة الأساسية التي يعتمد عليها حل المسائل.\n` +
          `- **الصيغة الرياضية / البرمجية:** احرص على تدوين القوانين في ورقة جانبية.\n` +
          `- **حالات الاستثناء:** النقاط التي يركز عليها أساتذة الجامعات في أسئلة (الاختيار من متعدد).`;
        break;

      default:
        if (message && message.trim()) {
          reply =
            `أهلاً بك! بخصوص استفسارك حول **«${effectiveLesson}»**:\n\n` +
            `في هذا السياق الأكاديمي، النقاط الأساسية التي يجب التركيز عليها هي:\n` +
            `1. فهم القاعدة الأساسية أولاً قبل التطبيق.\n` +
            `2. مراجعة المثال الموضح في الفيديو بين الدقيقة 5:00 و 10:00.\n` +
            `3. تطبيق خطوات الحل خطوة بخطوة.\n\n` +
            `إذا كنت تحتاج توضيحاً لمعادلة معينة أو خطوة محددة في الشرح، اكتبها لي بالتفصيل وسأقوم بشرحها لك خطوة بخطوة!`;
        } else {
          reply = `مرحباً بك! أنا مساعدك التعليمي الذكي لدرس **«${effectiveLesson}»**. كيف يمكنني مساعدتك في مذاكرة هذا الدرس اليوم؟`;
        }
        break;
    }

    return NextResponse.json({ reply, timestamp: new Date().toISOString() });
  } catch (err) {
    console.error("AI Tutor error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
