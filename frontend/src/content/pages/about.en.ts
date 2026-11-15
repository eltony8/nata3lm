import type { InfoContent } from "./types";

export const about: InfoContent = {
  title: "About Nata3lm",
  intro:
    "Clear explanations and exam practice for Saudi university subjects, Qudurat and Tahsili, built with interactive tracks and instant feedback.",
  sections: [
    {
      id: "what-is-nata3lm",
      heading: "What is Nata3lm?",
      paragraphs: [
        "Nata3lm is an educational platform built for Saudi university subjects, Qudurat, and Tahsili exams. Our goal is to make complex concepts straightforward and easy to understand.",
        "Every subject is organized into a clear learning path, covering core concepts through past exam questions without filler or distraction.",
      ],
    },
    {
      id: "who-is-it-for",
      heading: "Who is it for?",
      paragraphs: [
        "Saudi university students looking for focused course explanations that match their specific university and college syllabus.",
        "High school students preparing for the Qudurat (quantitative and verbal) and Tahsili examinations who want realistic mock exam practice.",
      ],
    },
    {
      id: "how-it-works",
      heading: "How studying works",
      paragraphs: [
        "Studying on Nata3lm is more than just watching passive lectures. Every lesson follows a three-step cycle:",
      ],
      bullets: [
        "Watch: concise video segments explaining each core concept.",
        "Read and experiment: interactive explanations with diagrams and runnable code blocks.",
        "Practice: exam-style question banks with instant automated grading to highlight weak spots.",
      ],
    },
    {
      id: "teachers",
      heading: "Teachers and content quality",
      paragraphs: [
        "All instructors on Nata3lm are thoroughly vetted and their lesson materials reviewed by the platform before anything is published.",
        "Course materials are continuously updated each semester to stay aligned with your official university syllabus and exam patterns.",
      ],
    },
  ],
};
