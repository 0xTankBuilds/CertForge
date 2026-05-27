# Az-104 Exam Study App - Implementation Tasks

## Phase 1: Foundation ✅ DONE
- [x] **1.1 Initialize Next.js project**
  - Created Next.js 15 + TypeScript project
  - Configured Tailwind CSS v4 with CSS-based theming
  - Set up folder structure (app/, db/, types/)
  - Added eslint, prettier config via create-next-app

- [x] **1.2 Dockerize the application**
  - Multi-stage Dockerfile (builder + standalone runner)
  - docker-compose.yml with app + PostgreSQL services
  - .env.example with required environment variables
  - Next.js standalone output mode configured
  - HEALTHCHECK added to Dockerfile

- [x] **1.3 Set up database**
  - Installed Drizzle ORM + better-sqlite3
  - Created `src/db/schema.ts` with all 5 tables (exam_domains, chapters, quiz_sessions, questions, question_attempts)
  - Created `src/db/drizzle.ts` client singleton
  - Migration config in `drizzle.config.ts`
  - **Seed script created below**

- [x] **1.4 Create core types**
  - Defined all TypeScript types in `src/types/index.ts`
  - Types: ExamDomain, Chapter, Question, QuizSession, QuestionAttempt, DomainProgress, DashboardStats, MicrosoftLearnArticle

## Phase 2: Dashboard & Navigation
- [x] **2.1 Build Dashboard layout** ✅ DONE
  - `DashboardLayout` component with sidebar navigation
  - Responsive design (mobile-first, sidebar collapses on small screens)
  - `Header` component with app title, settings link
  - `Sidebar` component with links: Dashboard, Study, Quizzes, Analytics
  - Active route highlighting via `usePathname`

- [x] **2.2 Build Dashboard page** ✅ DONE
  - `DashboardPage` component with domain progress cards
  - `Progress` bars per domain with completion percentages
  - Overall exam readiness score
  - Recent quiz results (placeholder data for now)
  - Quick-access "Continue Studying" section

- [x] **2.3 Set up shadcn/ui components** ✅ DONE
  - All UI components built in `src/components/ui/`
  - Components: Badge, Button, Card, Input, Progress, Separator, Sheet
  - `cn` utility in `src/lib/utils.ts`

- [x] **2.4 Wire up layout & page** ✅ DONE
  - `app/layout.tsx` uses `DashboardLayout`
  - `app/page.tsx` renders `DashboardPage`
  - Routes created: `/chapters` (StudyPage), `/quiz` (QuizPage), `/analytics` (AnalyticsPage)

## Phase 2.5: Page Components
- [x] **2.5 Create chapter/study page** ✅ DONE
  - `StudyPage` component with chapter cards and progress tracking
  - Click-through links to `/chapters/[chapterId]`
  - Chapter cards show domain, title, lesson count, completion progress

- [x] **2.6 Create quiz page** ✅ DONE
  - `QuizPage` component placeholder with Quick Quiz and Chapter Practice cards
  - UI structure ready for Phase 4 quiz engine integration

- [x] **2.7 Create analytics page** ✅ DONE
  - `AnalyticsPage` component with stat cards (progress, accuracy, streak)
  - `Progress` bars per stat
  - Analytics data API to be added in Phase 5

## Phase 3: Study Material Viewer
- [ ] **3.1 Fetch Microsoft Learn content**
  - Create API route (app/api/articles/[articleId]/route.ts) to proxy MS Learn content
  - Handle content fetching and parsing (HTML to structured content)
  - Add caching (ISR) to avoid repeated fetches
  - Map AZ-104 domains to MS Learn article IDs

- [ ] **3.2 Build content viewer component**
  - Create StudyPage component with rich text rendering
  - Support code blocks, images, callouts from MS Learn
  - Add chapter navigation (prev/next)
  - Add "Mark as Complete" button
  - Track time spent on each chapter

## Phase 4: Quiz Engine
- [ ] **4.1 Create question generation service**
  - Build AI-assisted question generation function (lib/quiz/generator.ts)
  - Accept study content as input, output array of quiz questions
  - Support multiple_choice, true_false, and scenario question types
  - Create API route to trigger question generation

- [ ] **4.2 Build quiz-taking UI**
  - Create QuizPage component
  - Display one question at a time with multiple-choice options
  - Track selected answers and timer per question
  - "Submit" button to grade the quiz
  - Show results with explanations and source references

- [ ] **4.3 Implement quiz session flow**
  - API route (app/api/quiz/route.ts) to create session and fetch questions
  - Chapter quiz: generates quiz for completed chapter
  - Comprehensive quiz: weighted random selection across domains (SM-2 inspired algorithm)
  - Save quiz_session and question_attempts results
  - Store questions in DB for reuse

## Phase 5: Progress Analytics
- [ ] **5.1 Create analytics page**
  - Build AnalyticsPage component
  - Domain-level performance breakdown (bar chart per domain)
  - Score trend line chart (Recharts) over time
  - Weak area identification display
  - Questions by difficulty distribution

- [ ] **5.2 Add analytics data API**
  - API route (app/api/analytics/route.ts)
  - Query aggregated stats from DB
  - Calculate per-domain accuracy, overall readiness score
  - Return data in format expected by analytics UI

## Phase 6: Polish & Deployment
- [ ] **6.1 Improve quiz algorithms**
  - Implement spaced repetition weighting with decay factors
  - Add performance-based topic re-selection
  - Add "Exam Mode" (timed, mixed difficulty, no feedback during)
  - Question shuffle and option shuffle

- [ ] **6.2 UI polish**
  - Add loading states and skeleton screens
  - Add error boundaries and retry logic
  - Add toast notifications for save/complete actions
  - Add dark mode support
  - Final responsive design audit

- [x] **6.3 Docker polish & deployment** ✅ DONE
- [x] **6.4 Core foundation complete** ✅ DONE
  - Next.js 15 + TypeScript project with Tailwind CSS
  - Multi-stage Dockerfile + docker-compose.yml
  - SQLite database with Drizzle ORM
  - All 5 tables defined in schema
  - Dashboard layout with sidebar navigation
  - Dashboard page with progress cards
  - Study page with chapter navigation
  - Quiz and analytics page placeholders
  - All shadcn/ui components implemented

## Current Status

**Phase 1 (Foundation) - COMPLETE**
**Phase 2 (Dashboard & Navigation) - COMPLETE**
**Phase 2.5 (Page Components) - COMPLETE**
**Phase 3 (Study Material Viewer) - IN PROGRESS**
  - [x] 3.4 Created AZ-104 domain-to-article mapping
  - [x] 3.5 Updated seed script with real domains and chapters
  - [ ] 3.1.1 Create Microsoft Learn API route with ISR caching
  - [ ] 3.1.2 Build HTML parsing utility for article content
  
**Phase 4 (Quiz Engine) - PENDING**
**Phase 5 (Progress Analytics) - PENDING**
**Phase 6 (Polish & Deployment) - PARTIAL**
  - [x] 6.3 Docker polish & deployment
  - [ ] 6.1 Improve quiz algorithms
  - [ ] 6.2 UI polish
  - `Dockerfile` with multi-stage build (builder + standalone runner)
  - `docker-compose.yml` with app + PostgreSQL services
  - `.env.example` with required environment variables
  - Next.js standalone output mode configured
  - HEALTHCHECK added to Dockerfile
  - `.dockerignore` for excluding .git, node_modules, .next, etc.
  - Startup script (entrypoint) runs DB migrations before the app starts
  - Data persistence via Docker volume (`pg_data`)
