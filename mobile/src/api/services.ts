import { apiRequest, setStoredToken } from '@/api/client';
import {
  demoLessons,
  demoNotifications,
  demoQuizzes,
  demoSubjects,
  demoTracks,
  demoUniversities,
  demoUser,
  demoWallet,
} from '@/api/demoData';
import type {
  EssayAnswer,
  Lesson,
  NotificationItem,
  Quiz,
  QuizAttemptResult,
  QuizSubmission,
  Subject,
  Track,
  University,
  User,
  WalletSummary,
} from '@/types/domain';

// Mutable in-memory store for offline/demo mode interactivity
let subjectsStore: Subject[] = demoSubjects.map((s) => ({ ...s }));
let lessonsStore: Lesson[] = demoLessons.map((l) => ({
  ...l,
  attachments: [...l.attachments],
  questions: [...l.questions],
}));
let walletStore: WalletSummary = {
  ...demoWallet,
  transactions: [...demoWallet.transactions],
};
let notificationsStore: NotificationItem[] = demoNotifications.map((n) => ({ ...n }));
const usedVouchers = new Set<string>();

export interface CatalogResponse {
  universities: University[];
  tracks: Track[];
  subjects: Subject[];
  isDemo: boolean;
}

export const authService = {
  async signIn(email: string, password: string): Promise<{ user: User; isDemo: boolean }> {
    try {
      const res = await apiRequest<{ user: User; token?: string }>('/api/auth/sign-in/email', {
        method: 'POST',
        body: { email, password },
      });
      if (res.token) {
        await setStoredToken(res.token);
      }
      return { user: res.user, isDemo: false };
    } catch {
      // Fallback to demo user when server is unavailable
      return {
        user: { ...demoUser, email: email || demoUser.email },
        isDemo: true,
      };
    }
  },

  async signUp(
    name: string,
    email: string,
    password: string
  ): Promise<{ user: User; isDemo: boolean }> {
    try {
      const res = await apiRequest<{ user: User; token?: string }>('/api/auth/sign-up/email', {
        method: 'POST',
        body: { name, email, password },
      });
      if (res.token) {
        await setStoredToken(res.token);
      }
      return { user: res.user, isDemo: false };
    } catch {
      return {
        user: {
          ...demoUser,
          name: name || demoUser.name,
          email: email || demoUser.email,
          avatarInitials: (name || demoUser.name).slice(0, 2),
        },
        isDemo: true,
      };
    }
  },

  async signOut(): Promise<void> {
    try {
      await apiRequest('/api/auth/sign-out', { method: 'POST' });
    } catch {
      // Ignore network errors on sign out
    } finally {
      await setStoredToken(null);
    }
  },
};

export const catalogService = {
  async getCatalog(): Promise<CatalogResponse> {
    try {
      const data = await apiRequest<{
        universities: University[];
        tracks: Track[];
        subjects: Subject[];
      }>('/api/mobile/catalog');
      return { ...data, isDemo: false };
    } catch {
      return {
        universities: demoUniversities,
        tracks: demoTracks,
        subjects: subjectsStore,
        isDemo: true,
      };
    }
  },

  async getSubjectDetail(
    subjectId: string
  ): Promise<{ subject: Subject | null; lessons: Lesson[]; quizzes: Quiz[]; isDemo: boolean }> {
    try {
      const data = await apiRequest<{
        subject: Subject;
        lessons: Lesson[];
        quizzes: Quiz[];
      }>(`/api/mobile/subjects/${subjectId}`);
      return { ...data, isDemo: false };
    } catch {
      const subject = subjectsStore.find((s) => s.id === subjectId) ?? null;
      const lessons = lessonsStore
        .filter((l) => l.subjectId === subjectId)
        .sort((a, b) => a.order - b.order);
      const quizzes = demoQuizzes.filter((q) => q.subjectId === subjectId);
      return { subject, lessons, quizzes, isDemo: true };
    }
  },

  async enrollSubject(subjectId: string): Promise<Subject | null> {
    try {
      return await apiRequest<Subject>(`/api/mobile/subjects/${subjectId}/enroll`, {
        method: 'POST',
      });
    } catch {
      subjectsStore = subjectsStore.map((s) =>
        s.id === subjectId ? { ...s, isEnrolled: true } : s
      );
      return subjectsStore.find((s) => s.id === subjectId) ?? null;
    }
  },
};

export const learningService = {
  async getLesson(lessonId: string): Promise<{ lesson: Lesson | null; isDemo: boolean }> {
    try {
      const lesson = await apiRequest<Lesson>(`/api/mobile/lessons/${lessonId}`);
      return { lesson, isDemo: false };
    } catch {
      const lesson = lessonsStore.find((l) => l.id === lessonId) ?? null;
      return { lesson, isDemo: true };
    }
  },

  async markLessonComplete(lessonId: string): Promise<void> {
    try {
      await apiRequest(`/api/mobile/lessons/${lessonId}/complete`, { method: 'POST' });
    } catch {
      lessonsStore = lessonsStore.map((l) =>
        l.id === lessonId ? { ...l, isCompleted: true } : l
      );
      const target = lessonsStore.find((l) => l.id === lessonId);
      if (target) {
        const subjectLessons = lessonsStore.filter((l) => l.subjectId === target.subjectId);
        const completedCount = subjectLessons.filter((l) => l.isCompleted).length;
        const percent = Math.round((completedCount / Math.max(subjectLessons.length, 1)) * 100);
        subjectsStore = subjectsStore.map((s) =>
          s.id === target.subjectId ? { ...s, progressPercent: percent } : s
        );
      }
    }
  },

  async askQuestion(lessonId: string, authorName: string, question: string): Promise<Lesson | null> {
    try {
      return await apiRequest<Lesson>(`/api/mobile/lessons/${lessonId}/questions`, {
        method: 'POST',
        body: { question },
      });
    } catch {
      const newQuestion = {
        id: `qa_${Date.now()}`,
        authorName,
        createdAt: new Date().toISOString().slice(0, 10),
        question,
      };
      lessonsStore = lessonsStore.map((l) =>
        l.id === lessonId ? { ...l, questions: [newQuestion, ...l.questions] } : l
      );
      return lessonsStore.find((l) => l.id === lessonId) ?? null;
    }
  },
};

export const assessmentService = {
  async getQuiz(quizId: string): Promise<{ quiz: Quiz | null; isDemo: boolean }> {
    try {
      const quiz = await apiRequest<Quiz>(`/api/mobile/quizzes/${quizId}`);
      return { quiz, isDemo: false };
    } catch {
      const quiz = demoQuizzes.find((q) => q.id === quizId) ?? null;
      return { quiz, isDemo: true };
    }
  },

  async submitQuiz(submission: QuizSubmission): Promise<QuizAttemptResult> {
    try {
      return await apiRequest<QuizAttemptResult>(
        `/api/mobile/quizzes/${submission.quizId}/submit`,
        {
          method: 'POST',
          body: submission,
        }
      );
    } catch {
      const quiz = demoQuizzes.find((q) => q.id === submission.quizId);
      if (!quiz) {
        return {
          quizId: submission.quizId,
          score: 0,
          maxScore: 0,
          percent: 0,
          passed: false,
          pendingManualReview: false,
          submittedAt: new Date().toISOString(),
        };
      }

      let score = 0;
      let autoMaxScore = 0;
      let hasEssay = false;

      for (const q of quiz.questions) {
        if (q.type === 'essay') {
          hasEssay = true;
          const ans = submission.answers[q.id] as EssayAnswer | undefined;
          if (ans && (ans.text.trim().length > 0 || ans.imageUri)) {
            // Essay awaits instructor grading
          }
        } else {
          autoMaxScore += q.points;
          if (submission.answers[q.id] === q.correctChoiceId) {
            score += q.points;
          }
        }
      }

      const denominator = Math.max(autoMaxScore, 1);
      const percent = Math.round((score / denominator) * 100);
      return {
        quizId: quiz.id,
        score,
        maxScore: autoMaxScore,
        percent,
        passed: percent >= quiz.passingPercent,
        pendingManualReview: hasEssay,
        submittedAt: new Date().toISOString(),
      };
    }
  },
};

export const walletService = {
  async getWallet(): Promise<{ wallet: WalletSummary; isDemo: boolean }> {
    try {
      const wallet = await apiRequest<WalletSummary>('/api/mobile/wallet');
      return { wallet, isDemo: false };
    } catch {
      return { wallet: walletStore, isDemo: true };
    }
  },

  async redeemCode(code: string): Promise<{ ok: boolean; wallet: WalletSummary }> {
    const normalized = code.trim().toUpperCase();
    try {
      const wallet = await apiRequest<WalletSummary>('/api/mobile/wallet/redeem', {
        method: 'POST',
        body: { code: normalized },
      });
      return { ok: true, wallet };
    } catch {
      if (!normalized || usedVouchers.has(normalized) || normalized.length < 4) {
        return { ok: false, wallet: walletStore };
      }
      usedVouchers.add(normalized);
      const creditHalalas = 5000;
      walletStore = {
        balanceHalalas: walletStore.balanceHalalas + creditHalalas,
        points: walletStore.points + 50,
        transactions: [
          {
            id: `tx_${Date.now()}`,
            kind: 'redeem',
            amountHalalas: creditHalalas,
            title: { ar: `شحن كود (${normalized})`, en: `Voucher (${normalized})` },
            createdAt: new Date().toISOString().slice(0, 10),
          },
          ...walletStore.transactions,
        ],
      };
      return { ok: true, wallet: walletStore };
    }
  },
};

export const notificationService = {
  async getNotifications(): Promise<{ items: NotificationItem[]; isDemo: boolean }> {
    try {
      const items = await apiRequest<NotificationItem[]>('/api/mobile/notifications');
      return { items, isDemo: false };
    } catch {
      return { items: notificationsStore, isDemo: true };
    }
  },

  async markAllRead(): Promise<NotificationItem[]> {
    try {
      return await apiRequest<NotificationItem[]>('/api/mobile/notifications/read-all', {
        method: 'POST',
      });
    } catch {
      notificationsStore = notificationsStore.map((n) => ({ ...n, isRead: true }));
      return notificationsStore;
    }
  },
};
