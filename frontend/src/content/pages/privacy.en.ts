import type { InfoContent } from "./types";

export const privacy: InfoContent = {
  title: "Privacy Policy",
  intro:
    "Your privacy and data security are foundational at Nata3lm. Here we explain transparently what information we collect, why we need it, and how we protect it.",
  updated: "10 November 2026",
  sections: [
    {
      id: "data-collected",
      heading: "Information We Collect",
      paragraphs: [
        "We collect only the information necessary to provide you with an optimal and secure learning experience:",
      ],
      bullets: [
        "Personal details: name, email address, and phone number (when used for account verification).",
        "Academic information: your university, campus, college or major, and educational track (such as Qudurat or Tahsili).",
        "Learning progress: completed lessons, watch history, and assessment scores.",
        "Payment records: bank transfer receipts, activation code redemptions, and installment payment history.",
        "Device records: authorized device identifiers and types used to enforce the 2-device limit and protect your account.",
      ],
    },
    {
      id: "why-we-collect",
      heading: "Why We Collect It",
      paragraphs: [
        "We use your information to tailor the educational experience to your university curriculum, track your learning journey, and highlight your strengths and areas for improvement.",
        "We also use it to verify and manage your payments, enforce device security to prevent account hijacking, and notify you regarding important platform updates.",
      ],
    },
    {
      id: "what-we-dont-do",
      heading: "What We Do Not Do",
      paragraphs: [
        "We never sell your data or share your personal details with third-party marketing networks or advertisers.",
        "We do not employ third-party advertising trackers. Our internal analytics are privacy-focused and cookieless to respect your digital privacy.",
      ],
    },
    {
      id: "data-storage",
      heading: "Data Storage and Security",
      paragraphs: [
        "Your data is stored in secure, encrypted environments with strict access controls to guard against unauthorized access, disclosure, or misuse.",
        "All data transmissions between your browser and our servers are encrypted end-to-end using modern HTTPS/TLS protocols.",
      ],
    },
    {
      id: "data-retention",
      heading: "Data Retention",
      paragraphs: [
        "We retain your account details and learning records as long as your account remains active to provide continuous access to your progress and course history.",
        "Financial and transaction records are kept for the period required by relevant accounting and auditing standards.",
      ],
    },
    {
      id: "user-rights",
      heading: "Your Rights",
      paragraphs: [
        "You have the right to inspect your personal data stored with us, and to request updates or corrections to inaccurate information at any time.",
        "You may also request the deletion of your account and personal details by contacting support, subject to our statutory obligations for financial recordkeeping.",
      ],
    },
    {
      id: "pdpl",
      heading: "Personal Data Protection Law (PDPL)",
      paragraphs: [
        "Nata3lm is committed to adhering to the principles outlined in the Saudi Personal Data Protection Law (PDPL) and implementing appropriate safeguards for data protection.",
      ],
    },
    {
      id: "contact",
      heading: "Contact Regarding Privacy",
      paragraphs: [
        "If you have questions, concerns, or requests concerning your personal data or this policy, please reach out to our privacy and support team through the platform channels.",
      ],
    },
  ],
};
