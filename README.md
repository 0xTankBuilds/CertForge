# CertForge

A web application to help prepare for Microsoft Azure certification exams. Fetches live content from Microsoft Learn, provides chapter-by-chapter study navigation with AI-generated study guides, and includes a quiz engine with instant feedback across all exam domains. Supports multiple profiles with optional PIN protection, achievements, and progress tracking.

## Screenshots

| Dashboard | Chapters & Study |
|:---:|:---:|
| ![Dashboard](screenshots/02-dashboard.png) | ![Chapters](screenshots/03-chapters.png) |

| Quiz Engine | Quiz Session |
|:---:|:---:|
| ![Quiz Selection](screenshots/04-quiz-selection.png) | ![Quiz Session](screenshots/05-quiz-session.png) |

| Analytics | Achievements |
|:---:|:---:|
| ![Analytics](screenshots/06-analytics.png) | ![Achievements](screenshots/08-achievements.png) |

| Profile Picker | Settings |
|:---:|:---:|
| ![Profile Picker](screenshots/01-profile-picker.png) | ![Settings](screenshots/07-settings.png) |

## Features

- **Multi-Profile System** — Create separate profiles for multiple users. Optionally protect profiles with a 4-digit PIN.
- **Study Material Viewer** — Browse Azure certification exam domains as a navigable chapter list. Click into articles fetched in real-time from Microsoft Learn.
- **AI Study Guides** — Each article includes an AI-generated study guide (via local Ollama) with structured sections, comparison tables, and exam tips.
- **Question Generator** — Generate custom practice questions on-demand from the settings page, filtered by domain and difficulty.
- **Quiz Engine** — 150+ exam-style questions across all domains. Multiple choice, true/false, and scenario-based questions. Instant feedback with explanations. Supports comprehensive or domain-specific practice.
- **Progress Tracking** — Mark chapters as complete. Track time spent per chapter. All progress is scoped per profile.
- **Analytics Dashboard** — Overview of quizzes completed, questions answered, accuracy rate, domain-level chapter completion, and study streaks.
- **Achievements** — 15 badges rewarding study milestones (first quiz, perfect score, streak milestones, chapter completion, etc.).
- **Dark Mode** — System-aware dark/light theme with manual toggle.
- **Responsive Design** — Mobile-friendly layout with collapsible sidebar and sheet navigation.
- **Device Pairing** — Pair a companion Android app via QR code for offline study with progress sync.
- **Sync API** — REST endpoints for bidirectional data sync (questions, study guides, quiz results, progress).
- **Docker Support** — Full containerization via Docker and docker-compose.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS 4 + shadcn/ui |
| Database | SQLite (via sql.js / WASM) |
| ORM | Drizzle ORM |
| AI (optional) | Local Ollama (qwen3.5:4b) for study guide and question generation |
| Themes | next-themes |

## Getting Started

### Prerequisites

- Node.js 20+
- npm

### Local Development

```bash
# Install dependencies
npm ci

# Seed the database
npm run db:seed

# (Optional) Generate AI study guides — requires Ollama running locally
npx tsx seed-study-guides.ts

# Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. On first visit, you'll be prompted to create a profile.

### Docker

```bash
# Build and start
docker compose up --build

# Or run the standalone container
docker build -t certforge .
docker run -p 3000:3000 certforge
```

## Routes

### Pages

| Route | Description |
|-------|-------------|
| `/` | Dashboard with domain progress overview and achievements |
| `/chapters` | Chapter list grouped by exam domain |
| `/chapters?chapterId=N&topic=articleId` | Study material viewer with AI study guides |
| `/quiz` | Quiz selection (comprehensive or chapter-specific) |
| `/quiz/chapters` | Domain picker for chapter-specific quizzes |
| `/quiz/session?type=chapter&domainId=X` | Active quiz session |
| `/analytics` | Performance analytics and stats |
| `/settings` | Ollama configuration, study guide generation, question generation, device pairing |

### API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/profiles` | List all profiles |
| POST | `/api/profiles` | Create a profile (body: `{ name, pin? }`) |
| PUT | `/api/profiles/[id]` | Update profile name or PIN |
| DELETE | `/api/profiles/[id]` | Delete profile and associated data |
| POST | `/api/profiles/verify` | Verify PIN (body: `{ profileId, pin }`) |
| POST | `/api/devices/pair` | Generate one-time setup token for QR pairing (body: `{ profileId, deviceName?, pin? }`) |
| POST | `/api/devices/confirm` | Exchange setup token for permanent API token (body: `{ setupToken }`) |
| DELETE | `/api/devices/[token]` | Revoke a paired device |
| GET | `/api/devices?profileId=` | List paired devices |
| GET | `/api/sync/manifest?certId=` | Version hashes for all data types (sync change detection) |
| GET | `/api/sync/domains?certId=` | All domains with their chapters |
| GET | `/api/sync/questions?since=` | Practice questions with optional timestamp filter |
| GET | `/api/sync/study-guides?since=` | AI study guides with optional timestamp filter |
| GET | `/api/sync/articles?certId=` | Article metadata list (scoped to cert) |
| GET | `/api/sync/progress?profileId=&since=` | Download user progress |
| POST | `/api/sync/progress` | Batch upload quiz sessions, attempts, and chapter progress |
| POST | `/api/quiz` | Start a new quiz session (body: `{ type, domainId?, profileId? }`) |
| PUT | `/api/quiz` | Submit an answer (body: `{ sessionId, questionId, selectedAnswerIndex }`) |
| GET | `/api/quiz?sessionId=` | Get quiz results with attempt history |
| GET | `/api/analytics?profileId=` | Aggregate stats (quizzes, accuracy, chapters completed, streaks) |
| GET | `/api/achievements?profileId=` | Achievement progress and earned badges |
| GET | `/api/chapters/[chapterId]` | Get chapter progress for a profile |
| POST | `/api/chapters/[chapterId]` | Mark chapter complete/incomplete (body: `{ action, profileId, timeSpentSeconds? }`) |
| GET | `/api/certifications` | List available certifications |
| GET | `/api/articles/[articleId]?certId=` | Fetch article content from Microsoft Learn (scoped to cert) |
| GET | `/api/study-guides?articleId=` | Fetch AI-generated study guide for an article |
| GET | `/api/questions` | Question summary statistics (total, by domain, by difficulty) |
| GET | `/api/domains` | Domain metadata list |

## Database

The app uses SQLite via sql.js (WASM-based). The database is stored as a single file at `data/certforge.db`. All progress data (chapter completion, quiz sessions, question attempts, profiles) is persisted to disk on every write operation.

```bash
# Seed the database with domains, chapters, and practice questions
npm run db:seed

# Generate AI study guides (requires Ollama)
npx tsx seed-study-guides.ts

# Generate additional practice questions via AI (requires Ollama)
npx tsx generate-questions.ts

# Generate Drizzle schema types
npm run db:generate
```

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm start` | Start production server |
| `npm run db:seed` | Seed database with initial data |
| `npm run db:generate` | Generate Drizzle migrations |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest test suite |
| `npm run test:watch` | Run tests in watch mode |

## Project Structure

```
├── src/
│   ├── app/                          # Next.js App Router pages and API routes
│   │   ├── api/
│   │   │   ├── achievements/         # Achievement badges endpoint
│   │   │   ├── analytics/            # Analytics data endpoint
│   │   │   ├── articles/             # Microsoft Learn article proxy
│   │   │   ├── chapters/             # Chapter progress (persisted to DB)
│   │   │   ├── certifications/       # Available certifications list
│   │   │   ├── devices/              # Device pairing + QR code auth
│   │   │   ├── domains/              # Exam domain metadata
│   │   │   ├── profiles/             # Multi-profile CRUD + PIN verification
│   │   │   ├── questions/            # Question stats + AI generation
│   │   │   ├── quiz/                 # Quiz engine endpoints
│   │   │   ├── study-guides/         # AI study guide endpoints
│   │   │   ├── study-articles/       # Parsed study articles
│   │   │   └── sync/                 # Offline-sync API (manifest, data, progress)
│   │   ├── chapters/                 # Study material viewer page
│   │   ├── quiz/                     # Quiz pages
│   │   ├── analytics/                # Analytics page
│   │   └── page.tsx                  # Dashboard
│   ├── components/
│   │   ├── analytics/                # Analytics page component
│   │   ├── cert/                     # CertProvider context + CertSelector dropdown
│   │   ├── dashboard/                # Dashboard + Achievements components
│   │   ├── layout/                   # Sidebar, Header, DashboardLayout
│   │   ├── profiles/                 # ProfileProvider, ProfileGate, ProfilePicker, PinDialog
│   │   ├── quiz/                     # Quiz selection page
│   │   ├── study/                    # ChapterList, StudyPage, MarkCompleteButton
│   │   └── ui/                       # shadcn/ui primitives
│   ├── db/
│   │   ├── schema.ts                 # Drizzle ORM schema (8 tables)
│   │   └── drizzle.ts                # Database client singleton + raw DB access + auto-migration
│   ├── lib/
│   │   ├── cert-data.ts              # Certification domain/article lookup
│   │   ├── az104-mapping.ts          # AZ-104 static data definition
│   │   ├── html-parser.ts            # Microsoft Learn HTML parser
│   │   ├── microsoft-learn-api.ts    # MS Learn API client
│   │   ├── ollama.ts                 # Ollama AI client (study guides)
│   │   └── ms-learn.ts               # Article fetch + parse orchestration
│   └── types/
│       └── index.ts                  # Shared TypeScript types
├── seed.ts                           # Database seed script (domains, chapters, questions)
├── seed-study-guides.ts              # AI study guide generation script
├── generate-questions.ts             # AI question generation script
├── Dockerfile                        # Multi-stage Docker build
├── docker-compose.yml                # Docker Compose config
├── drizzle.config.ts                 # Drizzle Kit configuration
├── vitest.config.ts                  # Vitest test configuration
├── test-setup.ts                     # Test environment setup
├── tailwind.config.mjs               # Tailwind CSS configuration
├── next.config.mjs                   # Next.js configuration
└── CLAUDE.md                         # Project instructions for Claude Code
```

## AI Features

The app integrates with a local Ollama instance to provide AI-generated content:

### Study Guides

`seed-study-guides.ts` fetches all Microsoft Learn articles, passes them through Ollama (default model: `qwen3.5:4b-q4_K_M`), and stores structured study guides in the database. Each guide includes:

- Emoji-labeled section headers
- Comparison tables (SKUs, tiers, features)
- Code blocks (Azure CLI/PowerShell)
- Exam Tips section
- Related Services cross-references

### Question Generation

`generate-questions.ts` uses Ollama to create additional practice questions exam-style questions with explanations across all six domains.

## Profile System

The app supports multiple independent profiles, each with isolated progress:

- **Profile selection** on first visit shows a profile picker
- **Create profiles** with a name and optional 4-digit PIN
- **PIN protection** locks a profile behind a SHA-256 hashed PIN — verified on selection
- **Data isolation** — quiz sessions, chapter progress, and achievements are scoped per profile
- **Switch profiles** from the header dropdown at any time
- **Delete profiles** with cascade cleanup of all associated data

## Known Limitations

- **sql.js WASM** — The database runs in-process via sql.js WASM. Large datasets may impact memory usage. The DB file is loaded at startup and saved on every write operation.
- **No authentication** — The app is local-first with no user authentication. Profiles are stored locally with PIN protection for casual privacy. The sync API uses bearer tokens for device identity, not user accounts.
- **Offline access** — Article content is fetched live from Microsoft Learn and cached in-browser during a session. A companion Android app (separate project) provides full offline support via the sync API.
- **AI quality** — Study guides and generated questions depend on the local Ollama model. Results may vary based on the model and prompt.
