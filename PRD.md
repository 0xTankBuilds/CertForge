# Az-104 Exam Study App - PRD

## Overview
A web application to help prepare for the Microsoft Azure AZ-104 certification exam. It tracks learning progress, surfaces up-to-date Microsoft Learn content, and generates adaptive quizzes to reinforce retention across all exam domains.

---

## Core Features

### 1. Learning Dashboard
- Progress overview across all AZ-104 exam domains
- Visual progress bars and completion percentages
- Quick-access cards to start or resume studying
- Overall exam readiness score (composite of chapter completion + quiz performance)

### 2. Study Material Viewer
- Fetches and displays learning content from Microsoft Learn via the [Microsoft Learn Docs API](https://learn.microsoft.com/en-us/rest/api/docs/apis/)
- Content organized by AZ-104 exam domain categories
- Offline-capable via browser caching (service worker)
- Supports text, code samples, and diagrams from Microsoft Learn
- Content is sourced at runtime to stay current (no hardcoded content)

### 3. Quiz Engine
- **Chapter quizzes**: Auto-generated after completing a study module
- **Comprehensive quizzes**: Spaced-repetition style, mixing topics from all previously studied chapters with weighted randomization (lower performance = higher revisit probability)
- Question types: multiple choice, true/false, scenario-based (matching exam format)
- Instant feedback with explanations and references to source material
- Question bank stored for reuse and future analysis

### 4. Progress Tracking
- Per-chapter: start date, completion date, time spent
- Per-quiz: score, date, time spent, questions missed
- Per-question: accuracy history for spaced repetition weighting
- Domain-level aggregation (AZ-104 exam has 4 domains)
- Streak tracking and study session logging

### 5. Exam Readiness Analytics
- Domain-by-domain weak area identification
- Trend visualization (score over time)
- Estimated readiness score based on historical performance
- Recommendations for focus areas

---

## Tech Stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| Framework | **Next.js 15** (App Router) | Full-stack React, SSR for dashboard, routing built-in, large ecosystem |
| Language | **TypeScript** | Type safety across frontend and backend |
| Styling | **Tailwind CSS** + **shadcn/ui** | Rapid UI development, accessible components, clean design |
| Database | **SQLite** (via better-sqlite3) | Zero-config, single-file DB; perfect for a personal study tool. Upgradeable to PostgreSQL later |
| ORM | **Drizzle ORM** | Type-safe queries, works with SQLite, lightweight |
| Quiz Logic | **Custom algorithm** | Weighted randomization based on spaced repetition (SM-2 inspired) |
| Auth | **None** (local-first) | Personal use app; data stored in browser localStorage + local SQLite |
| Deployment | **Docker / docker-compose** | Full containerization — app server, DB, and AI proxy all run in isolated containers. Single `docker-compose up` for local dev, one Dockerfile for production |

---

## Docker Architecture

All services run in Docker containers with zero local dependencies beyond Docker itself.

| Container | Purpose | Image |
|-----------|---------|-------|
| `app` | Next.js (production build) + API routes serving the web app | Custom multi-stage build from Node 22 |
| `db` | SQLite file storage | alpine + better-sqlite3 (via the app container) |

**Container design decisions:**
- SQLite file is stored on a named Docker volume (`az104-data`) so it survives container restarts and rebuilds
- No separate database container — SQLite runs in-process inside the `app` container (zero DB ops overhead, simpler compose)
- `docker-compose.yml` exposes port 3000 on localhost
- AI question generation is handled by an external API (Claude API) — the app container makes outbound HTTPS calls

**docker-compose.yml services:**
```
services:
  app:
    build: ./
    ports: ["3000:3000"]
    volumes: ["az104-data:/app/data"]
    environment:
      - CLAUDE_API_KEY=${CLAUDE_API_KEY}
      - NEXT_PUBLIC_APP_URL=http://localhost:3000

volumes:
  az104-data:
```

---

## Data Structure

```
exam_domains (exam domains / categories from AZ-104)
  id: string (UUID)
  name: string (e.g., "Manage Azure identities and governance")
  description: string
  weight: number (exam weight, e.g., 28%)
  microsoftLearnModuleId: string (reference to MS Learn content)
  chapters: Chapter[]

chapters (study modules within a domain)
  id: string (UUID)
  domain_id: string (FK -> exam_domains.id)
  title: string
  microsoftLearnArticleId: string (MS Learn content reference)
  content_url: string (source URL)
  completed_at: datetime | null
  time_spent_seconds: number
  created_at: datetime

quiz_sessions (a single quiz attempt)
  id: string (UUID)
  chapter_id: string (FK -> chapters.id, null for comprehensive quizzes)
  type: enum ['chapter', 'comprehensive']
  score: number | null (percentage)
  total_questions: number
  answered_questions: number
  started_at: datetime
  completed_at: datetime

questions (the question bank)
  id: string (UUID)
  chapter_id: string (FK -> chapters.id)
  domain_id: string (FK -> exam_domains.id)
  type: enum ['multiple_choice', 'true_false', 'scenario']
  question_text: string
  options: json (array of answer choices)
  correct_answer_index: number
  explanation: string
  difficulty: enum ['easy', 'medium', 'hard']
  source_reference: string (MS Learn article link)
  created_at: datetime

question_attempts (tracking performance per question for spaced repetition)
  id: string (UUID)
  question_id: string (FK -> questions.id)
  quiz_session_id: string (FK -> quiz_sessions.id)
  selected_answer_index: number
  is_correct: boolean
  answered_at: datetime
  time_spent_seconds: number
```

---

## AZ-104 Exam Domain Mapping

| Domain | Weight |
|--------|--------|
| Manage Azure identities and governance | 25-30% |
| Manage governance and compliance | 20-25% |
| Manage Azure resources | 15-20% |
| Manage Azure storage, networking, compute, and containers | 25-30% |

---

## Key APIs / Integrations

- **Microsoft Learn Docs API**: Fetch article content by article ID. Public endpoint: `https://learn.microsoft.com/api/contribution/`
- **Question Generation**: AI-assisted (e.g., Claude API) to generate quiz questions from study content
- **Local Storage**: Browser-based persistence as fallback/first sync
