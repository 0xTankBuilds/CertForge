// Core domain models for the CertForge app

export type QuestionType = "multiple_choice" | "true_false" | "scenario";

export type Difficulty = "easy" | "medium" | "hard";

export type QuizType = "chapter" | "comprehensive";

// Certification exam
export interface Certification {
  id: string;
  code: string;
  name: string;
  description: string;
  createdAt: Date;
}

// Domain within a certification (e.g., "Identity, Governance, and Administration")
export interface ExamDomain {
  id: string;
  certId: string;
  name: string;
  description: string;
  weight: number; // percentage weight toward exam
  microsoftLearnModuleId: string;
  createdAt: Date;
}

// Study chapter within a domain
export interface Chapter {
  id: string;
  domainId: string;
  title: string;
  microsoftLearnArticleId: string;
  contentUrl: string;
  completedAt: Date | null;
  timeSpentSeconds: number;
  createdAt: Date;
}

// Generated quiz question
export interface Question {
  id: string;
  chapterId: string | null;
  domainId: string | null;
  type: QuestionType;
  questionText: string;
  options: string[]; // JSON-serialized options
  correctAnswerIndex: number;
  explanation: string;
  difficulty: Difficulty;
  sourceReference: string | null;
  createdAt: Date;
}

// A quiz session
export interface QuizSession {
  id: string;
  chapterId: string | null;
  type: QuizType;
  score: number | null;
  totalQuestions: number;
  answeredQuestions: number;
  startedAt: Date;
  completedAt: Date | null;
}

// Individual question attempt during a quiz
export interface QuestionAttempt {
  id: string;
  questionId: string;
  quizSessionId: string;
  selectedAnswerIndex: number;
  isCorrect: boolean;
  answeredAt: Date;
  timeSpentSeconds: number;
}

// Progress tracking
export interface DomainProgress {
  domainId: string;
  domainName: string;
  chapterCount: number;
  completedChapters: number;
  overallScore: number | null;
  questionAccuracy: number | null;
}

// Dashboard overview stats
export interface DashboardStats {
  overallProgress: number; // 0-100
  domains: DomainProgress[];
  recentQuizzes: QuizSession[];
  studyStreak: number; // days
  nextReviewQuestions: Question[]; // for spaced repetition
}

