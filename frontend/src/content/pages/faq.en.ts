import type { InfoContent } from "./types";

export const faq: InfoContent = {
  title: "Frequently Asked Questions",
  intro:
    "Everything you need to know about Nata3lm, subscriptions, course access, payments, installments, and account limits.",
  sections: [
    {
      id: "overview",
      heading: "Before you begin",
      paragraphs: [
        "We have gathered clear answers to the most common questions students ask before subscribing or while studying on Nata3lm.",
        "Whether you are looking for specific university subjects or want to understand payment policies and device limits, find all the details below.",
      ],
    },
    {
      id: "support",
      heading: "Need more help?",
      paragraphs: [
        "If you have an inquiry or technical issue not covered here, our support team is always ready to assist.",
        "You can also ask your instructor directly in the dedicated Q&A section beneath every lesson after enrolling.",
      ],
    },
  ],
  faq: [
    {
      id: "universities-subjects",
      question: "Which universities and subjects are covered?",
      answer:
        "We cover introductory and specialized courses for major Saudi universities (such as KSU, KAU, IMSIU, UQU, and others), alongside Qudurat and Tahsili test preparation. You can browse courses by selecting your university.",
    },
    {
      id: "free-lesson",
      question: "Are there free preview lessons available?",
      answer:
        "Yes, every course includes free preview lessons where you can watch the explanation, explore interactive content, and practice questions before enrolling.",
    },
    {
      id: "payment-methods",
      question: "How do I pay and activate my enrollment?",
      answer:
        "Currently, you can pay via bank transfer with receipt upload, redeem an activation code, or have an admin activate access manually. Direct online card payment (including Mada) is coming soon.",
    },
    {
      id: "installments",
      question: "Can I pay in installments?",
      answer:
        "Yes, eligible courses can be paid in 3 installments. If an installment is overdue past the grace period, course access is temporarily locked until payment is completed, then restored automatically.",
    },
    {
      id: "access-duration",
      question: "How long do I keep access to my enrolled courses?",
      answer:
        "Semester subjects remain accessible until the end of the semester exams. General preparation courses grant lifetime access, while single lectures remain accessible for the duration stated on their page.",
    },
    {
      id: "device-limit",
      question: "On how many devices can I use my account?",
      answer:
        "Each account can be used on a maximum of two devices (for example, a laptop and a phone) to protect your account security and prevent unauthorized sharing.",
    },
    {
      id: "file-downloads",
      question: "Can I download lesson files and notes?",
      answer:
        "Download availability depends on the specific lesson and teacher settings. Downloaded files carry your account email as a visible watermark to protect copyright.",
    },
    {
      id: "refunds",
      question: "What if I want a refund?",
      answer:
        "You can request a refund within 7 days of purchase provided you have consumed less than 20% of the course content. Check our refund policy page for full details and steps.",
    },
    {
      id: "ask-teacher",
      question: "How do I ask the teacher a question?",
      answer:
        "Every lesson includes a dedicated Q&A discussion section where you can post questions directly to the instructor and read discussions from other students.",
    },
    {
      id: "language",
      question: "Is the teaching in Arabic or English?",
      answer:
        "Lectures are explained in clear Arabic, while scientific terms, formulas, and exam questions are presented in English matching your official university slides.",
    },
  ],
};
