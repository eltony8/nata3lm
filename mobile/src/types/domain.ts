export type Locale = 'ar' | 'en';

export interface LocalizedText {
  ar: string;
  en: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'instructor' | 'admin';
  universityId?: string;
  trackId?: string;
  avatarInitials?: string;
}

export interface University {
  id: string;
  slug: string;
  name: LocalizedText;
  city: LocalizedText;
}

export interface Track {
  id: string;
  universityId: string;
  name: LocalizedText;
  degree: LocalizedText;
}

export interface Subject {
  id: string;
  code: string;
  universityId: string;
  trackId: string;
  title: LocalizedText;
  description: LocalizedText;
  instructorName: LocalizedText;
  priceHalalas: number;
  lessonsCount: number;
  quizzesCount: number;
  durationMinutes: number;
  isEnrolled: boolean;
  progressPercent: number;
  rating: number;
}

export interface LessonAttachment {
  id: string;
  title: LocalizedText;
  fileType: 'pdf' | 'slides' | 'code' | 'sheet';
  sizeLabel: string;
  url: string;
}

export interface LessonQuestion {
  id: string;
  authorName: string;
  createdAt: string;
  question: string;
  answer?: string;
  answeredBy?: string;
}

export interface Lesson {
  id: string;
  subjectId: string;
  order: number;
  title: LocalizedText;
  summary: LocalizedText;
  durationMinutes: number;
  videoUrl: string;
  isCompleted: boolean;
  isFreePreview: boolean;
  attachments: LessonAttachment[];
  questions: LessonQuestion[];
}

export type QuizQuestionType = 'mcq' | 'true_false' | 'essay';

export interface QuizChoice {
  id: string;
  label: LocalizedText;
}

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  prompt: LocalizedText;
  points: number;
  choices?: QuizChoice[];
  correctChoiceId?: string;
}

export interface Quiz {
  id: string;
  subjectId: string;
  title: LocalizedText;
  kind: 'quiz' | 'midterm' | 'final';
  durationMinutes: number;
  passingPercent: number;
  questions: QuizQuestion[];
}

export interface EssayAnswer {
  text: string;
  imageUri?: string;
}

export interface QuizSubmission {
  quizId: string;
  answers: Record<string, string | EssayAnswer>;
}

export interface QuizAttemptResult {
  quizId: string;
  score: number;
  maxScore: number;
  percent: number;
  passed: boolean;
  pendingManualReview: boolean;
  submittedAt: string;
}

export interface WalletTransaction {
  id: string;
  kind: 'credit' | 'debit' | 'redeem';
  amountHalalas: number;
  title: LocalizedText;
  createdAt: string;
}

export interface WalletSummary {
  balanceHalalas: number;
  points: number;
  transactions: WalletTransaction[];
}

export interface NotificationItem {
  id: string;
  title: LocalizedText;
  body: LocalizedText;
  createdAt: string;
  isRead: boolean;
  category: 'course' | 'exam' | 'wallet' | 'system';
}
