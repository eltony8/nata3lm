"use client";

import { useState } from "react";

export interface Ticket {
  id: string;
  ticketNumber: string;
  studentName: string;
  studentEmail: string;
  subject: string;
  category: "billing" | "academic" | "tech";
  priority: "urgent" | "high" | "normal";
  status: "open" | "in_progress" | "resolved";
  courseTitle?: string;
  createdAt: string;
  updatedAt: string;
  messages: {
    id: string;
    sender: "student" | "support";
    senderName: string;
    text: string;
    time: string;
  }[];
}

const INITIAL_TICKETS: Ticket[] = [
  {
    id: "t-101",
    ticketNumber: "TICK-4821",
    studentName: "عبدالرحمن الشمري",
    studentEmail: "a.shammary@example.com",
    subject: "مشكلة في تأكيد إيصال تحويل بنكي لمادة التصميم المنطقي",
    category: "billing",
    priority: "urgent",
    status: "open",
    courseTitle: "التصميم المنطقي (Digital Logic)",
    createdAt: "منذ 18 دقيقة",
    updatedAt: "منذ 18 دقيقة",
    messages: [
      {
        id: "m-1",
        sender: "student",
        senderName: "عبدالرحمن الشمري",
        text: "السلام عليكم، رفعت إيصال التحويل لمادة التصميم المنطقي صباح اليوم ولم يتم التفعيل بعد. عندي كويز غداً ومحتاج المحاضرات ضروري.",
        time: "10:14 ص",
      },
    ],
  },
  {
    id: "t-102",
    ticketNumber: "TICK-4818",
    studentName: "سارة الأحمدي",
    studentEmail: "sara.ahmadi@example.com",
    subject: "استفسار بخصوص واجب خوارزميات الترتيب (Module 3)",
    category: "academic",
    priority: "normal",
    status: "in_progress",
    courseTitle: "هياكل البيانات والخوارزميات",
    createdAt: "منذ ساعتين",
    updatedAt: "منذ 45 دقيقة",
    messages: [
      {
        id: "m-2",
        sender: "student",
        senderName: "سارة الأحمدي",
        text: "دكتور في الواجب الثاني، هل مطلوب تنفيذ QuickSort باستخدام In-place partitioning أم ننشئ قوائم جديدة؟",
        time: "08:30 ص",
      },
      {
        id: "m-3",
        sender: "support",
        senderName: "م. فهد (مساعد تدريس)",
        text: "أهلاً سارة، نعم المطلوب هو In-place partitioning لتقليل الذاكرة O(1) الإضافية.",
        time: "09:15 ص",
      },
    ],
  },
  {
    id: "t-103",
    ticketNumber: "TICK-4815",
    studentName: "خالد بن فيصل",
    studentEmail: "khaled.f@example.com",
    subject: "الفيديو يتوقف عند الدقيقة 12 في درس K-Maps",
    category: "tech",
    priority: "high",
    status: "in_progress",
    courseTitle: "التصميم المنطقي (Digital Logic)",
    createdAt: "منذ 3 ساعات",
    updatedAt: "منذ ساعة",
    messages: [
      {
        id: "m-4",
        sender: "student",
        senderName: "خالد بن فيصل",
        text: "أثناء تشغيل درس خريطة كارنوف على تطبيق الآيباد يتجمد الفيديو عند الدقيقة 12:40، جربت إعادة تثبيت التطبيق وما زالت المشكلة.",
        time: "07:20 ص",
      },
    ],
  },
  {
    id: "t-104",
    ticketNumber: "TICK-4809",
    studentName: "نورة القحطاني",
    studentEmail: "noura.q@example.com",
    subject: "طلب تبديل المسار الأكاديمي من مسار عام إلى مسار هندسة الحاسب",
    category: "academic",
    priority: "normal",
    status: "resolved",
    courseTitle: "السنة التحضيرية",
    createdAt: "أمس 04:12 م",
    updatedAt: "أمس 06:30 م",
    messages: [
      {
        id: "m-5",
        sender: "student",
        senderName: "نورة القحطاني",
        text: "السلام عليكم، سجلت بالخطأ في المسار العام وأرغب بنقل اشتراكي إلى مسار كلية الحاسب.",
        time: "04:12 م",
      },
      {
        id: "m-6",
        sender: "support",
        senderName: "خدمة العملاء",
        text: "وعليكم السلام، تم تعديل مسارك بنجاح وتحديث المواد في حسابك، نتمنى لكِ كل التوفيق.",
        time: "06:30 م",
      },
    ],
  },
];

const CANNED_RESPONSES = [
  {
    title: "اعتماد التفعيل البنكي",
    text: "وعليكم السلام ورحمة الله، تم التحقق من إيصال التحويل وتفعيل المادة في حسابك الآن. يمكنك البدء فوراً ونتمنى لك التوفيق.",
  },
  {
    title: "طلب إرفاق إيصال أوضح",
    text: "أهلاً بك، نرجو منك التكرم بإرفاق صورة واضحة لإشعار التحويل البنكي يظهر فيها رقم العملية والتاريخ والوقت لنتمكن من مطابقتها فوراً.",
  },
  {
    title: "تم التحويل للقسم الأكاديمي",
    text: "تم إحالة سؤالك إلى مدرس المادة والمعيد المسؤول وسيتم الرد عليك هنا بالتفصيل خلال وقت قصير بإذن الله.",
  },
  {
    title: "حل مشكلة تشغيل الفيديو",
    text: "تم تحديث مشغل الدروس وإصلاح السيرفر الناقل. يرجى تحديث الصفحة أو تشغيل الفيديو مرة أخرى والتأكد من جودة الاتصال.",
  },
];

interface SupportHelpdeskProps {
  dict: Record<string, unknown>;
  locale: string;
}

export function SupportHelpdesk({ dict, locale }: SupportHelpdeskProps) {
  const isAr = locale === "ar";
  const [tickets, setTickets] = useState<Ticket[]>(INITIAL_TICKETS);
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "in_progress" | "resolved">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const t = (dict.admin as { support?: Record<string, string> })?.support ?? {};

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const filteredTickets = tickets.filter((tk) => {
    if (statusFilter !== "all" && tk.status !== statusFilter) return false;
    if (categoryFilter !== "all" && tk.category !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        tk.studentName.toLowerCase().includes(q) ||
        tk.studentEmail.toLowerCase().includes(q) ||
        tk.ticketNumber.toLowerCase().includes(q) ||
        tk.subject.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openCount = tickets.filter((t) => t.status === "open").length;
  const inProgressCount = tickets.filter((t) => t.status === "in_progress").length;
  const resolvedCount = tickets.filter((t) => t.status === "resolved").length;

  const handleSendReply = () => {
    if (!selectedTicket || !replyText.trim()) return;
    const newMsg = {
      id: `m-${Date.now()}`,
      sender: "support" as const,
      senderName: isAr ? "فريق الدعم (أنت)" : "Support Team (You)",
      text: replyText.trim(),
      time: isAr ? "الآن" : "Just now",
    };

    const updated = tickets.map((tk) => {
      if (tk.id === selectedTicket.id) {
        return {
          ...tk,
          status: "in_progress" as const,
          updatedAt: isAr ? "الآن" : "Just now",
          messages: [...tk.messages, newMsg],
        };
      }
      return tk;
    });

    setTickets(updated);
    setSelectedTicket((prev) =>
      prev ? { ...prev, status: "in_progress", messages: [...prev.messages, newMsg] } : null,
    );
    setReplyText("");
    showToast(isAr ? "تم إرسال الرد للطالب بنجاح" : "Reply sent to student successfully");
  };

  const handleStatusChange = (id: string, newStatus: Ticket["status"]) => {
    const updated = tickets.map((tk) => (tk.id === id ? { ...tk, status: newStatus } : tk));
    setTickets(updated);
    if (selectedTicket?.id === id) {
      setSelectedTicket((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
    showToast(isAr ? "تم تحديث حالة التذكرة" : "Ticket status updated");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed end-6 top-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/90 px-4 py-3 text-sm font-bold text-emerald-200 shadow-xl backdrop-blur-md">
          <svg className="size-5 shrink-0 text-emerald-400" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Metric KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-lime text-lime-ink flex size-12 shrink-0 items-center justify-center rounded-xl">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">{t.openTickets || (isAr ? "تذاكر مفتوحة" : "Open Tickets")}</p>
            <p className="text-ink text-2xl font-black">{openCount}</p>
          </div>
        </div>

        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-signal text-signal-ink flex size-12 shrink-0 items-center justify-center rounded-xl">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">
              {t.inProgressTickets || (isAr ? "قيد المتابعة" : "In Progress")}
            </p>
            <p className="text-ink text-2xl font-black">{inProgressCount}</p>
          </div>
        </div>

        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-coral flex size-12 shrink-0 items-center justify-center rounded-xl text-white">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">
              {t.resolvedToday || (isAr ? "تم حلها اليوم" : "Resolved Today")}
            </p>
            <p className="text-ink text-2xl font-black">{resolvedCount}</p>
          </div>
        </div>

        <div className="border-line bg-surface flex items-center gap-4 rounded-[var(--radius-card)] border p-5 shadow-2xs">
          <div className="bg-surface-2 text-ink flex size-12 shrink-0 items-center justify-center rounded-xl">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
          </div>
          <div>
            <p className="text-muted text-xs font-bold">
              {t.avgResponseTime || (isAr ? "متوسط سرعة الرد" : "Avg Response")}
            </p>
            <p className="text-ink text-2xl font-black">14 {isAr ? "دقيقة" : "min"}</p>
          </div>
        </div>
      </div>

      {/* Control Bar: Filters & Search */}
      <div className="border-line bg-surface flex flex-col gap-4 rounded-2xl border p-5 shadow-xs md:flex-row md:items-center md:justify-between">
        {/* Status Tabs */}
        <div className="border-line bg-bg flex flex-wrap items-center gap-1.5 rounded-xl border p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              statusFilter === "all" ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink"
            }`}
          >
            {t.filterAll || (isAr ? "الكل" : "All")} ({tickets.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("open")}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              statusFilter === "open" ? "bg-amber-500 text-white shadow-xs" : "text-muted hover:text-ink"
            }`}
          >
            {isAr ? "مفتوحة" : "Open"} ({openCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("in_progress")}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              statusFilter === "in_progress" ? "bg-blue-600 text-white shadow-xs" : "text-muted hover:text-ink"
            }`}
          >
            {isAr ? "قيد المتابعة" : "In Progress"} ({inProgressCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("resolved")}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              statusFilter === "resolved" ? "bg-emerald-600 text-white shadow-xs" : "text-muted hover:text-ink"
            }`}
          >
            {isAr ? "تم الحل" : "Resolved"} ({resolvedCount})
          </button>
        </div>

        {/* Category & Search Filter */}
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="border-line bg-surface text-ink focus:border-primary h-10 rounded-xl border px-3 text-xs font-bold focus:outline-none"
          >
            <option value="all">{isAr ? "جميع الأقسام" : "All Categories"}</option>
            <option value="billing">{t.filterBilling || (isAr ? "مشاكل الدفع والاشتراك" : "Billing & Access")}</option>
            <option value="academic">{t.filterAcademic || (isAr ? "استفسارات المناهج" : "Academic Q&A")}</option>
            <option value="tech">{t.filterTech || (isAr ? "الدعم التقني والتطبيقات" : "Technical & Mobile")}</option>
          </select>

          <div className="relative min-w-[220px]">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder || (isAr ? "بحث بالاسم، البريد، الرقم..." : "Search tickets...")}
              className="border-line bg-surface text-ink placeholder:text-muted focus:border-primary h-10 w-full rounded-xl border ps-9 pe-3 text-xs focus:outline-none"
            />
            <svg
              className="text-muted absolute start-3 top-3 size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>
        </div>
      </div>

      {/* Tickets List Table */}
      <div className="border-line bg-surface overflow-hidden rounded-2xl border shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-line bg-bg text-muted border-b font-bold">
                <th className="px-4 py-3.5 text-start">{isAr ? "رقم التذكرة" : "Ticket #"}</th>
                <th className="px-4 py-3.5 text-start">{isAr ? "الطالب والموضوع" : "Student & Subject"}</th>
                <th className="px-4 py-3.5 text-start">{isAr ? "القسم والمادة" : "Category & Course"}</th>
                <th className="px-4 py-3.5 text-start">{isAr ? "الأولوية" : "Priority"}</th>
                <th className="px-4 py-3.5 text-start">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3.5 text-start">{isAr ? "آخر تحديث" : "Updated"}</th>
                <th className="px-4 py-3.5 text-end">{isAr ? "الإجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody className="divide-line text-ink divide-y font-medium">
              {filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-muted px-4 py-12 text-center">
                    {isAr ? "لا توجد تذاكر تطابق الفلتر المختار." : "No tickets found."}
                  </td>
                </tr>
              ) : (
                filteredTickets.map((tk) => {
                  return (
                    <tr
                      key={tk.id}
                      onClick={() => setSelectedTicket(tk)}
                      className={`hover:bg-bg cursor-pointer transition-colors ${
                        selectedTicket?.id === tk.id ? "bg-primary/5" : ""
                      }`}
                    >
                      <td className="text-muted px-4 py-3.5 font-mono text-[11px] font-black">{tk.ticketNumber}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          <span className="text-ink font-bold">{tk.subject}</span>
                          <span className="text-muted text-[11px]">
                            {tk.studentName} · <bdi dir="ltr">{tk.studentEmail}</bdi>
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          <span className="text-ink font-semibold">
                            {tk.category === "billing" && (isAr ? "مالية ودفع" : "Billing")}
                            {tk.category === "academic" && (isAr ? "أكاديمي ومناهج" : "Academic")}
                            {tk.category === "tech" && (isAr ? "تقني وتطبيقات" : "Technical")}
                          </span>
                          {tk.courseTitle && <span className="text-muted text-[10px]">{tk.courseTitle}</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {tk.priority === "urgent" && (
                          <span className="inline-flex rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-600">
                            {isAr ? "عاجل" : "Urgent"}
                          </span>
                        )}
                        {tk.priority === "high" && (
                          <span className="inline-flex rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-600">
                            {isAr ? "مرتفع" : "High"}
                          </span>
                        )}
                        {tk.priority === "normal" && (
                          <span className="inline-flex rounded-full bg-slate-500/10 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            {isAr ? "عادي" : "Normal"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {tk.status === "open" && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-black text-amber-600">
                            <span className="size-1.5 rounded-full bg-amber-500" />
                            {isAr ? "مفتوحة" : "Open"}
                          </span>
                        )}
                        {tk.status === "in_progress" && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-black text-blue-600">
                            <span className="size-1.5 rounded-full bg-blue-500" />
                            {isAr ? "قيد المتابعة" : "In Progress"}
                          </span>
                        )}
                        {tk.status === "resolved" && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-black text-emerald-600">
                            <span className="size-1.5 rounded-full bg-emerald-500" />
                            {isAr ? "تم الحل" : "Resolved"}
                          </span>
                        )}
                      </td>
                      <td className="text-muted px-4 py-3.5">{tk.updatedAt}</td>
                      <td className="px-4 py-3.5 text-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTicket(tk);
                          }}
                          className="border-line bg-surface text-ink hover:border-primary hover:text-primary rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                        >
                          {isAr ? "معاينة والرد" : "View"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ticket Details & Reply Modal / Drawer */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="border-line bg-surface flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border shadow-2xl">
            {/* Modal Header */}
            <div className="border-line flex items-center justify-between border-b p-5">
              <div className="flex items-center gap-3">
                <span className="bg-primary/10 text-primary rounded-lg px-2 py-1 font-mono text-xs font-black">
                  {selectedTicket.ticketNumber}
                </span>
                <div>
                  <h3 className="text-ink text-base font-bold">{selectedTicket.subject}</h3>
                  <p className="text-muted text-xs">
                    {selectedTicket.studentName} ({selectedTicket.studentEmail})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="text-muted hover:bg-bg hover:text-ink flex size-8 items-center justify-center rounded-lg"
              >
                ✕
              </button>
            </div>

            {/* Conversation Messages Thread */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {selectedTicket.messages.map((m) => {
                const isSupport = m.sender === "support";
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col gap-1 rounded-xl p-4 text-xs ${
                      isSupport
                        ? "border-primary/20 bg-primary/5 ms-6 border text-start"
                        : "border-line bg-bg me-6 border text-start"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-black ${isSupport ? "text-primary" : "text-ink"}`}>{m.senderName}</span>
                      <span className="text-muted text-[10px]">{m.time}</span>
                    </div>
                    <p className="text-ink mt-1 leading-relaxed whitespace-pre-wrap">{m.text}</p>
                  </div>
                );
              })}
            </div>

            {/* Canned Templates & Quick Actions */}
            <div className="border-line bg-bg/50 border-t p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="text-muted font-bold">
                  {t.cannedResponse || (isAr ? "ردود نموذجية سريعة:" : "Canned responses:")}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-muted">{isAr ? "تغيير الحالة:" : "Status:"}</span>
                  <select
                    value={selectedTicket.status}
                    onChange={(e) => handleStatusChange(selectedTicket.id, e.target.value as Ticket["status"])}
                    className="border-line bg-surface text-ink rounded-lg border px-2 py-1 text-xs font-bold"
                  >
                    <option value="open">{isAr ? "مفتوحة" : "Open"}</option>
                    <option value="in_progress">{isAr ? "قيد المتابعة" : "In Progress"}</option>
                    <option value="resolved">{isAr ? "تم الحل" : "Resolved"}</option>
                  </select>
                </div>
              </div>

              {/* Quick Template Pills */}
              <div className="mb-3 flex flex-wrap gap-1.5">
                {CANNED_RESPONSES.map((cr) => (
                  <button
                    key={cr.title}
                    type="button"
                    onClick={() => setReplyText(cr.text)}
                    className="border-line bg-surface text-muted hover:border-primary hover:text-ink rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                  >
                    + {cr.title}
                  </button>
                ))}
              </div>

              {/* Reply Textarea */}
              <div className="flex gap-2">
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={isAr ? "اكتب ردك المباشر للطالب هنا..." : "Type your reply to the student..."}
                  className="border-line bg-surface text-ink placeholder:text-muted focus:border-primary w-full rounded-xl border p-3 text-xs focus:outline-none"
                />
              </div>

              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="border-line text-muted hover:text-ink rounded-xl border px-4 py-2 text-xs font-bold"
                >
                  {isAr ? "إغلاق" : "Close"}
                </button>
                <button
                  type="button"
                  onClick={handleSendReply}
                  disabled={!replyText.trim()}
                  className="bg-primary rounded-xl px-5 py-2 text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  {t.sendReply || (isAr ? "إرسال الرد" : "Send Reply")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
