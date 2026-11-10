import type { InfoContent } from "./types";

export const refund: InfoContent = {
  title: "Refund Policy",
  intro:
    "Conditions and procedures for requesting a fee refund on Nata3lm. We maintain a fair, transparent policy designed to protect both students and instructors.",
  updated: "10 November 2026",
  sections: [
    {
      id: "refund-conditions",
      heading: "Refund Eligibility Conditions",
      paragraphs: [
        "You may request a full refund for an enrolled course provided all of the following conditions are met:",
      ],
      bullets: [
        "The refund request is submitted within 7 days of the purchase or activation date.",
        "You have consumed less than 20% of the total course material (measured across watched video time, attempted assessments, and file downloads).",
      ],
    },
    {
      id: "how-to-request",
      heading: "How to Request a Refund",
      paragraphs: [
        "Log in to your account and navigate to the My Payments section.",
        "Select the relevant payment transaction and click Request Refund, providing a brief explanation for your request to help us improve our services.",
      ],
    },
    {
      id: "admin-review",
      heading: "Administrative Review",
      paragraphs: [
        "After you submit it, an admin reviews how much of the content you used and the purchase date, and tells you the decision by email and in your notifications.",
        "Once verified and approved, course access is revoked immediately and the refund is queued for manual processing.",
      ],
    },
    {
      id: "payout-method",
      heading: "Payout Method and Timelines",
      paragraphs: [
        "Refunds are processed manually using the original payment method (bank transfer to the originating account).",
        "How long the transfer takes to arrive depends on your bank.",
      ],
    },
    {
      id: "non-refundable",
      heading: "Non-Refundable Cases",
      paragraphs: ["Refund requests cannot be approved under the following circumstances:"],
      bullets: [
        "More than 7 days have elapsed since the purchase or activation date.",
        "Course progress or content consumption exceeds 20%.",
        "Activation codes that have already been redeemed on an account.",
        "Installment plans where payments are already overdue past the grace period.",
      ],
    },
    {
      id: "contact",
      heading: "Contact Support",
      paragraphs: [
        "If you encounter any difficulty submitting a refund request or have further questions, please reach out directly to our support team for guidance.",
      ],
    },
  ],
};
