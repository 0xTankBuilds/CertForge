import {
  sqliteTable,
  text,
  integer,
  real,
} from "drizzle-orm/sqlite-core";

// --- Certifications ---

export const certifications = sqliteTable("certifications", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).defaultNow().notNull(),
});

// --- Exam Domains ---

export const examDomains = sqliteTable("exam_domains", {
  id: text("id").primaryKey(),
  certId: text("cert_id")
    .references(() => certifications.id)
    .notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  weight: real("weight").notNull(),
  microsoftLearnModuleId: text("microsoft_learn_module_id").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).defaultNow().notNull(),
});

// --- Chapters ---

export const chapters = sqliteTable("chapters", {
  id: text("id").primaryKey(),
  domainId: text("domain_id")
    .references(() => examDomains.id)
    .notNull(),
  title: text("title").notNull(),
  microsoftLearnArticleId: text("microsoft_learn_article_id").notNull(),
  contentUrl: text("content_url").notNull(),
  completedAt: integer("completed_at", { mode: "timestamp" }),
  timeSpentSeconds: integer("time_spent_seconds").default(0).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).defaultNow().notNull(),
});

// --- Quiz Sessions ---

export const quizSessions = sqliteTable("quiz_sessions", {
  id: text("id").primaryKey(),
  chapterId: text("chapter_id").references(() => chapters.id),
  type: text("type").$type<"chapter" | "comprehensive">().notNull(),
  score: real("score"),
  totalQuestions: integer("total_questions").notNull(),
  answeredQuestions: integer("answered_questions").notNull(),
  profileId: text("profile_id"),
  domainId: text("domain_id"),
  startedAt: integer("started_at", { mode: "timestamp" }).defaultNow().notNull(),
  completedAt: integer("completed_at", { mode: "timestamp" }),
  updatedAt: integer("updated_at", { mode: "timestamp" }),
});

// --- Questions ---

export const questions = sqliteTable("questions", {
  id: text("id").primaryKey(),
  chapterId: text("chapter_id").references(() => chapters.id),
  domainId: text("domain_id").references(() => examDomains.id),
  type: text("type").$type<"multiple_choice" | "true_false" | "scenario">().notNull(),
  questionText: text("question_text").notNull(),
  options: text("options", { mode: "json" }).$type<string[]>().notNull(),
  correctAnswerIndex: integer("correct_answer_index").notNull(),
  explanation: text("explanation").notNull(),
  difficulty: text("difficulty").$type<"easy" | "medium" | "hard">().notNull(),
  sourceReference: text("source_reference"),
  createdAt: integer("created_at", { mode: "timestamp" }).defaultNow().notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }),
});

// --- Study Guides ---

export const studyGuides = sqliteTable("study_guides", {
  id: text("id").primaryKey(),
  chapterId: text("chapter_id").references(() => chapters.id),
  articleId: text("article_id").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).defaultNow().notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }),
});

// --- Question Attempts ---

export const questionAttempts = sqliteTable("question_attempts", {
  id: text("id").primaryKey(),
  questionId: text("question_id")
    .references(() => questions.id)
    .notNull(),
  quizSessionId: text("quiz_session_id")
    .references(() => quizSessions.id)
    .notNull(),
  selectedAnswerIndex: integer("selected_answer_index").notNull(),
  isCorrect: integer("is_correct", { mode: "boolean" }).notNull(),
  answeredAt: integer("answered_at", { mode: "timestamp" }).defaultNow().notNull(),
  timeSpentSeconds: integer("time_spent_seconds").default(0).notNull(),
});
