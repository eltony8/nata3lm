export interface AdminNavItem {
  href: string;
  label: string;
  icon: string;
  /** The user must hold this capability to see the link (the page still checks it server-side). */
  capability?: string;
}

export interface AdminNavSection {
  title: string;
  items: AdminNavItem[];
}

export function getAdminNavSections(locale: string): AdminNavSection[] {
  const isAr = locale === "ar";
  return [
    {
      title: isAr ? "التحليلات والتقارير" : "Analytics & Reports",
      items: [
        { href: `/${locale}/admin`, label: isAr ? "لوحة القيادة" : "Dashboard", icon: "dashboard" },
        {
          href: `/${locale}/admin/reports/revenue`,
          label: isAr ? "تقرير الإيرادات" : "Revenue Report",
          icon: "reports",
          capability: "money.manage",
        },
        {
          href: `/${locale}/admin/reports/earnings`,
          label: isAr ? "أرباح المدرسين والمسوّقين" : "Earnings & Payouts",
          icon: "wallet",
          capability: "money.manage",
        },
        {
          href: `/${locale}/admin/reports/students`,
          label: isAr ? "تقرير الطلاب" : "Students Report",
          icon: "users",
        },
        {
          href: `/${locale}/admin/reports/video`,
          label: isAr ? "مشاهدات الفيديو" : "Video Views",
          icon: "video",
        },
        {
          href: `/${locale}/admin/audit`,
          label: isAr ? "سجل العمليات (Audit)" : "Audit Trail",
          icon: "audit",
          capability: "audit.view",
        },
      ],
    },
    {
      title: isAr ? "الشؤون الأكاديمية والمناهج" : "Academics & Content",
      items: [
        { href: `/${locale}/admin/courses`, label: isAr ? "المواد الدراسية" : "Courses", icon: "courses" },
        {
          href: `/${locale}/admin/catalog`,
          label: isAr ? "الجامعات والمسارات" : "Universities & Tracks",
          icon: "catalog",
        },
        { href: `/${locale}/admin/reviews`, label: isAr ? "مراجعة المواد الجديدة" : "Course Reviews", icon: "reviews" },
        {
          href: `/${locale}/admin/revisions`,
          label: isAr ? "تدقيق تعديلات الدروس" : "Lesson Revisions",
          icon: "check",
        },
        {
          href: `/${locale}/admin/submissions`,
          label: isAr ? "رصد الواجبات والتصحيح" : "Grading & Submissions",
          icon: "submissions",
        },
      ],
    },
    {
      title: isAr ? "المستخدمون والدعم" : "Users & Support",
      items: [
        { href: `/${locale}/admin/users`, label: isAr ? "المستخدمين والصلاحيات" : "Users & Roles", icon: "users" },
        {
          href: `/${locale}/admin/support`,
          label: isAr ? "تذاكر الدعم والمحادثات" : "Support Helpdesk",
          icon: "support",
        },
        {
          href: `/${locale}/admin/activate`,
          label: isAr ? "التفعيل اليدوي" : "Manual Activation",
          icon: "activate",
          capability: "commerce.manage",
        },
        {
          href: `/${locale}/admin/broadcast`,
          label: isAr ? "إرسال إشعار عام" : "Broadcast Push",
          icon: "broadcast",
          capability: "notifications.broadcast",
        },
      ],
    },
    {
      title: isAr ? "المالية والمبيعات" : "Finance & Commerce",
      items: [
        {
          href: `/${locale}/admin/payments`,
          label: isAr ? "المدفوعات والتحويلات" : "Payments Inbox",
          icon: "payments",
          capability: "commerce.manage",
        },
        {
          href: `/${locale}/admin/topups`,
          label: isAr ? "شحن المحافظ" : "Wallet Top-ups",
          icon: "wallet",
          capability: "commerce.manage",
        },
        {
          href: `/${locale}/admin/products`,
          label: isAr ? "باقات ومنتجات المنصة" : "Products & Bundles",
          icon: "products",
          capability: "commerce.manage",
        },
        {
          href: `/${locale}/admin/codes`,
          label: isAr ? "أكواد التفعيل" : "Activation Codes",
          icon: "codes",
          capability: "commerce.manage",
        },
        {
          href: `/${locale}/admin/coupons`,
          label: isAr ? "كوبونات الخصم" : "Coupons",
          icon: "codes",
          capability: "commerce.manage",
        },
        {
          href: `/${locale}/admin/installments`,
          label: isAr ? "الأقساط والمتأخرات" : "Installments",
          icon: "payments",
          capability: "commerce.manage",
        },
        {
          href: `/${locale}/admin/refunds`,
          label: isAr ? "طلبات الاسترداد" : "Refunds",
          icon: "wallet",
          capability: "money.manage",
        },
        {
          href: `/${locale}/admin/resellers`,
          label: isAr ? "المكتبات وموزعو الكروت" : "Campus Resellers",
          icon: "resellers",
          capability: "commerce.manage",
        },
        {
          href: `/${locale}/admin/marketers`,
          label: isAr ? "المسوّقين" : "Marketers",
          icon: "marketing",
          capability: "commerce.manage",
        },
        {
          href: `/${locale}/admin/loyalty`,
          label: isAr ? "نقاط الولاء" : "Loyalty Points",
          icon: "rewards",
          capability: "commerce.manage",
        },
      ],
    },
    {
      title: isAr ? "الموقع والإعدادات" : "Site & Settings",
      items: [
        { href: `/${locale}/admin/home`, label: isAr ? "الصفحة الرئيسية والتواصل" : "Home & Contact", icon: "home" },
        {
          href: `/${locale}/admin/themes`,
          label: isAr ? "استوديو الثيمات (Themes)" : "Theme Studio",
          icon: "themes",
          capability: "theme.manage",
        },
        {
          href: `/${locale}/admin/settings`,
          label: isAr ? "إعدادات الدفع والحماية" : "Settings & Security",
          icon: "settings",
          capability: "settings.manage",
        },
      ],
    },
  ];
}
