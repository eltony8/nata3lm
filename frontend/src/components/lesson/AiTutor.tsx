"use client";

import { useState } from "react";
import { triggerHaptic } from "@/lib/mobile-bridge";

interface Message {
  id: string;
  sender: "user" | "ai";
  text: string;
  time: string;
}

interface AiTutorProps {
  lessonTitle: string;
  courseTitle: string;
}

export function AiTutor({ lessonTitle, courseTitle }: AiTutorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "initial",
      sender: "ai",
      text: `مرحباً بك! أنا مساعدك التعليمي الذكي لدرس **«${lessonTitle}»**.\nجاهز لتلخيص الشرح، الإجابة على أي سؤال، أو إنشاء أسئلة تدريبية سريعة. ما الذي تود البدء به؟`,
      time: "الآن",
    },
  ]);

  async function sendMessage(textToSend: string, action?: "summary" | "quiz" | "simplify" | "terms") {
    if (!textToSend.trim() && !action) return;

    triggerHaptic("light");
    const userText =
      textToSend.trim() ||
      (action === "summary"
        ? "لخص لي هذا الدرس"
        : action === "quiz"
          ? "أنشئ لي كويز تدريبي"
          : action === "simplify"
            ? "اشرح لي بمثال مبسط"
            : "أهم المصطلحات");

    const newMsg: Message = {
      id: String(Date.now()),
      sender: "user",
      text: userText,
      time: new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, newMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userText,
          lessonTitle,
          courseTitle,
          action,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to get response");
      }

      const data = await res.json();
      const aiReply: Message = {
        id: String(Date.now() + 1),
        sender: "ai",
        text: data.reply || "عذراً، حدث خطأ أثناء معالجة السؤال. يرجى المحاولة مرة أخرى.",
        time: new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, aiReply]);
      triggerHaptic("medium");
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: "ai",
          text: "حدث خطأ في الاتصال بالمساعد الذكي. تأكد من اتصال الإنترنت ثم أعد المحاولة.",
          time: "الآن",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  return (
    <section
      aria-label="المساعد التعليمي الذكي"
      className="border-line bg-surface mt-6 rounded-[var(--radius-card)] border p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 text-xl text-white shadow-md">
            🤖
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-ink font-bold">المعلم الذكي (AI Tutor)</h3>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                متاح 24/7
              </span>
            </div>
            <p className="text-muted text-xs">اسأل أي استفسار أو اطلب كويز وتلخيص فوري للدرس</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic("light");
            setIsOpen(!isOpen);
          }}
          className="border-line text-ink hover:bg-surface-2 cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold transition"
        >
          {isOpen ? "تصغير ▲" : "فتح المحادثة ▼"}
        </button>
      </div>

      {isOpen && (
        <div className="border-line mt-4 flex flex-col gap-3 border-t pt-4">
          {/* Quick Action Chips */}
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => sendMessage("", "summary")}
              className="cursor-pointer rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-xs font-bold text-purple-900 transition hover:bg-purple-100 disabled:opacity-50"
            >
              💡 لخص لي الدرس
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => sendMessage("", "simplify")}
              className="cursor-pointer rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-900 transition hover:bg-blue-100 disabled:opacity-50"
            >
              🔍 اشرح بمثال مبسط
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => sendMessage("", "quiz")}
              className="cursor-pointer rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
            >
              ✍️ كويز تدريبي
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => sendMessage("", "terms")}
              className="cursor-pointer rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50"
            >
              📚 أهم القوانين والمصطلحات
            </button>
          </div>

          {/* Messages Container */}
          <div className="bg-surface-2 flex max-h-80 flex-col gap-3 overflow-y-auto rounded-xl p-3.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col gap-1 ${m.sender === "user" ? "items-start text-start" : "items-start text-start"}`}
              >
                <div className="text-muted flex items-center gap-1.5 text-[11px] font-bold">
                  <span>{m.sender === "user" ? "أنت" : "المعلم الذكي"}</span>
                  <span className="text-[10px] opacity-70">({m.time})</span>
                </div>
                <div
                  className={`rounded-2xl p-3 leading-relaxed whitespace-pre-line ${
                    m.sender === "user"
                      ? "bg-primary text-primary-ink max-w-[85%]"
                      : "bg-surface border-line text-ink w-full border shadow-2xs"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="text-muted flex items-center gap-2 p-2 text-xs">
                <span className="bg-primary inline-block size-2 animate-bounce rounded-full" />
                <span className="bg-primary inline-block size-2 animate-bounce rounded-full [animation-delay:0.2s]" />
                <span className="bg-primary inline-block size-2 animate-bounce rounded-full [animation-delay:0.4s]" />
                <span>جاري إعداد الرد الذكي...</span>
              </div>
            )}
          </div>

          {/* Input Form */}
          <form onSubmit={handleFormSubmit} className="flex gap-2">
            <input
              type="text"
              value={input}
              disabled={loading}
              onChange={(e) => setInput(e.target.value)}
              placeholder="اكتب استفسارك أو القانون الذي لم تفهمه..."
              className="border-line bg-surface text-ink placeholder:text-muted focus:border-primary flex-1 rounded-xl border px-3.5 py-2.5 text-xs focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-primary text-primary-ink inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl px-4 text-xs font-bold shadow-sm transition hover:opacity-90 disabled:opacity-50"
            >
              إرسال
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
