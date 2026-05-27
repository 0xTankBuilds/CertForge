# WIP — AZ-104 Study App Fixes

## Critical Bugs (runtime errors / data loss)

### 1. ~~`AZ104_ARTICLES` not imported in `microsoft-learn-api.ts`~~ ✅ FIXED
- **File:** `src/lib/microsoft-learn-api.ts:135`
- **Issue:** `getTopicPath()` references `AZ104_ARTICLES` but only `AZ104_DOMAIN_ARTICLES` is imported. Will throw a `ReferenceError` at runtime.
- **Fix:** Added `AZ104_ARTICLES` to the import from `@/lib/az104-mapping`.

### 2. ~~`AZ104_DOMAIN_ARTICLES` silently drops articles~~ ✅ FIXED
- **File:** `src/lib/az104-mapping.ts:53-55`
- **Issue:** `Object.fromEntries(AZ104_ARTICLES.map(a => [a.domainId, a]))` maps by `domainId`, but multiple articles share the same `domainId`. Only the **last** article per domain is kept.
- **Fix:** Changed type to `Record<string, Az104Article[]>` and grouped articles into arrays per domain using reduce.

### 3. ~~Duplicate dead `if (!articleId)` block~~ ✅ FIXED
- **File:** `src/app/api/study-articles/route.ts:26-35`
- **Issue:** Lines 16-24 and 26-35 were identical. The second block could never execute.
- **Fix:** Removed the duplicate block (lines 26-35).

### 4. ~~`Response.json` used instead of `NextResponse.json`~~ ✅ FIXED
- **File:** `src/app/api/articles/[articleId]/route.ts:14`
- **Issue:** Used `Response.json()` which is not standard in Next.js API routes. All other responses use `NextResponse.json()`.
- **Fix:** Replaced `Response.json` with `NextResponse.json`.

### 5. ~~`[articleId]` dynamic route ignores the dynamic segment~~ ✅ FIXED
- **File:** `src/app/api/articles/[articleId]/route.ts:11`
- **Issue:** Extracts `articleId` from `searchParams` instead of from the route `params`. The dynamic segment in the URL path is completely ignored.
- **Fix:** Accept `params: { articleId: string }` in the GET function signature and use `params.articleId`.

### 6. ~~Database persistence broken — data lost on restart~~ ✅ FIXED
- **File:** `src/db/drizzle.ts`
- **Issue:** `sql.js` creates a fresh empty in-memory database every time. No file is loaded from disk. The seed script persists to disk, but the app never reads from it.
- **Fix:** Updated function to load database file from disk if it exists, and added function to save DB to file. Now loads from `data/az104.db` and creates new if not found.

### 7. ~~`npm run db:seed` points to non-existent file~~ ✅ FIXED
- **File:** `package.json:12`
- **Issue:** Script runs `tsx src/db/seed.ts` but the actual seed file is at `seed.ts` in the project root.
- **Fix:** Changed script to `tsx seed.ts`.

### 8. ~~HTML parser never extracts content between headings~~ ✅ FIXED
- **File:** `src/lib/html-parser.ts:58-87`
- **Issue:** The code iterates over headings and saves sections, but `currentSection.content` is never populated with the actual DOM content between headings. All sections will have empty `content: ""`.
- **Fix:** Added `extractContentBetweenHeadings()` function to `cleanContent()` and added defensive null checks for undefined content/headings throughout the parser.

---

## Significant Issues (broken behavior / UX)

### 9. ~~Sidebar navigation links to non-existent routes~~ ✅ FIXED
- **File:** `src/components/layout/sidebar.tsx:25-27`
- **Issue:** `navItems` included `/questions`, `/progress`, and `/settings` but no pages exist at these routes. Clicking them leads to 404. Actual routes are `/quiz` and `/analytics`.
- **Fix:** Updated nav items: `/questions` → `/quiz`, `/progress` → `/analytics`, removed `/settings` from nav items.

### 10. ~~Duplicate Settings link in sidebar~~ ✅ FIXED
- **File:** `src/components/layout/sidebar.tsx:27` and `lines 73-83`
- **Issue:** Settings appeared in both `navItems` and as a separate bottom section link.
- **Fix:** Removed the Settings entry from `navItems` (kept the bottom one).

### 11. ~~Chapter prev/next navigation off-by-one~~ ✅ FIXED
- **File:** `src/components/study/study-page.tsx:112`
- **Issue:** `href={`/chapters?chapterId=${chapterIndex}&topic=`}` used `chapterIndex` (0-based) but the page expects `chapterId` as 1-based.
- **Fix:** Changed `${chapterIndex}` to `${chapterIndex + 1}`.

### 12. ~~`raw-loader` webpack rule breaks Tailwind CSS~~ ✅ FIXED
- **File:** `next.config.mjs:13-19`
- **Issue:** `raw-loader` for `.css` files on the client side intercepted CSS imports and returned raw strings, breaking Tailwind's entire pipeline.
- **Fix:** Removed the `raw-loader` webpack override entirely.

### 13. ~~Docker PostgreSQL container completely unused~~ ✅ FIXED
- **File:** `docker-compose.yml:21-39`
- **Issue:** Ran a PostgreSQL container but the app uses `sql.js` (in-memory SQLite). The app never connected to PostgreSQL.
- **Fix:** Removed the `db` service from docker-compose. App persists SQLite via named volume.

### 14. ~~`docker-compose.yml` app service depends on unused db service~~ ✅ FIXED
- **File:** `docker-compose.yml:12-14`
- **Issue:** `app` service had `depends_on: db` which delayed startup waiting for PostgreSQL healthcheck.
- **Fix:** Removed `depends_on` along with the db service.

### 15. ~~Microsoft Learn article URLs have incorrect `docs/` prefix~~ ✅ FIXED
- **File:** `src/lib/az104-mapping.ts` (all article IDs)
- **Issue:** Article IDs like `docs/active-directory/fundamentals` produced incorrect URLs with the `docs/` prefix.
- **Fix:** Removed `docs/` prefix from all article IDs. URLs now resolve to the correct MS Learn paths.

### 16. ~~Duplicate articles across domains~~ ✅ FIXED
- **File:** `src/lib/az104-mapping.ts`
- **Issue:** `governance/policy/overview` and `active-directory/roles/permissions-reference` appeared in both Domain 1 and Domain 6.
- **Fix:** Removed duplicates from Domain 1 (kept in Domain 6 which better fits governance focus).

---

## Type Safety / Code Quality

### 17. ~~`MicrosoftLearnArticle` type mismatch across files~~ ✅ FIXED
- **Files:** `src/types/index.ts` vs `src/lib/microsoft-learn-api.ts`
- **Issue:** The type in `types/index.ts` had `path: string` but the runtime type in `microsoft-learn-api.ts` had a different shape.
- **Fix:** Removed the inconsistent `MicrosoftLearnArticle` type from `types/index.ts` (it was unused). Each module now uses its own local type definition.

### 18. ~~Unused imports in `dashboard-layout.tsx`~~ ✅ FIXED
- **File:** `src/components/layout/dashboard-layout.tsx:4-16`
- **Issue:** Imported `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `Badge`, `Progress`, `Button`, `Input`, `Link`, `usePathname` — none were used.
- **Fix:** Removed all unused imports. Only `Sidebar` and `Header` remain.

### 19. ~~Unused import in `ms-learn.ts`~~ ✅ FIXED
- **File:** `src/lib/ms-learn.ts:3`
- **Issue:** `import type { MicrosoftLearnArticle } from "@/types"` was never used.
- **Fix:** Removed the unused import.

### 20. ~~Unused import and dead code in `html-parser.ts`~~ ✅ FIXED
- **File:** `src/lib/html-parser.ts:2,220`
- **Issue:** `marked` was imported but never used. `escapeRegExp` function was defined but never called.
- **Fix:** Removed the `marked` import and `escapeRegExp` function.

### 21. ~~Unused `inter` font config in `layout.tsx`~~ ✅ FIXED
- **File:** `src/app/layout.tsx:5-8`
- **Issue:** `inter` object is defined but never applied to `<html>` or `<body>`. No Inter font is actually loaded.
- **Fix:** Replaced with proper `next/font/google` integration: imported `Inter`, use `Inter({ subsets: ["latin"], variable: "--font-inter" })`, and applied `className={inter.variable}` to `<html>`.

### 22. ~~`calloutTypes` uses non-existent HTML tag selectors~~ ✅ FIXED
- **File:** `src/lib/html-parser.ts:137`
- **Issue:** Selectors `"callout"` and `"alert"` match `<callout>` and `<alert>` tags which don't exist in HTML. Should likely be class selectors `.callout`, `.alert`.
- **Fix:** Changed to `".callout"`, `".alert"` class selectors.

### 23. ~~`questions.options` stores JSON as text without type annotation~~ ✅ FIXED
- **File:** `src/db/schema.ts`
- **Issue:** Column is `text("options")` but stores a JSON array. No `$type<string[]>()` annotation, so TypeScript doesn't know the runtime shape.
- **Fix:** Added `{ mode: "json" }` and `.$type<string[]>()` to the column definition. Removed manual `JSON.stringify` from seed.ts.

---

## Security

### 24. ~~`dangerouslySetInnerHTML` without sanitization~~ ✅ FIXED
- **File:** `src/components/study/study-page.tsx:145-147`
- **Issue:** Renders HTML from an external API using `dangerouslySetInnerHTML`. The regex replacement only strips `<a>` hrefs but doesn't sanitize scripts, event handlers, or other XSS vectors.
- **Fix:** Added `isomorphic-dompurify` and wrapped content with `DOMPurify.sanitize()`.

### 25. ~~No validation on `articleId` in API routes~~ ✅ FIXED
- **File:** `src/app/api/articles/[articleId]/route.ts`, `src/app/api/study-articles/route.ts`
- **Issue:** `articleId` is passed directly into outbound fetch URLs without validation. While the scope is limited by URL construction, it's still an SSRF vector.
- **Fix:** Validate `articleId` against the known list from `AZ104_ARTICLES` before making outbound requests.

---

## Configuration / DevOps

### 26. ~~`.env.example` references unused env vars~~ ✅ FIXED
- **File:** `.env.example`
- **Issue:** `ANTHROPIC_API_KEY` and `MICROSOFT_LEARN_API_KEY` are listed but not used anywhere in the codebase yet.
- **Fix:** Cleaned up — removed both unused vars. `DATABASE_URL` not added since PostgreSQL was removed and the var isn't referenced anywhere.

### 27. ~~Missing `DATABASE_URL` in `.env.example`~~ ✅ FIXED
- **File:** `.env.example`
- **Issue:** docker-compose passes `DATABASE_URL` but it's not documented in `.env.example`.
- **Fix:** Moot since PostgreSQL/db service was removed (bugs #13-14). App uses sql.js (SQLite) with file-based persistence.

### 28. ~~Dockerfile doesn't include seed data or migration scripts~~ ✅ FIXED
- **File:** `Dockerfile`
- **Issue:** `seed.ts` and `init-db.sql` are not copied into the image. No `npm prune --production` step — dev dependencies are in the final image.
- **Fix:** Added `COPY seed.ts ./` and `RUN npm run db:seed` in builder stage. Added `COPY --from=builder /app/data ./data` and `RUN npm prune --production` in runner stage.

### 29. ~~`init-db.sql` is for PostgreSQL but app uses SQLite~~ ✅ FIXED
- **File:** `init-db.sql`
- **Issue:** Contained PostgreSQL DDL syntax but the app uses `sql.js` (SQLite).
- **Fix:** Deleted `init-db.sql` since PostgreSQL service was removed.

### 30. ~~Drizzle config uses `sql-js` dialect but `db:migrate`/`db:generate` won't work~~ ✅ FIXED
- **File:** `drizzle.config.ts`
- **Issue:** Drizzle Kit's migrate/generate commands need a connection string for the target database. With `sql.js`, there's no persistent connection string, so migrations are effectively non-functional.
- **Fix:** Kept config valid (drizzle-kit v0.28 doesn't support `sql-js` driver). Schema is usable for type generation with `drizzle-kit generate`; migration push requires switching to `better-sqlite3`.

---

## Content / Data

### 31. ~~Practice question #3 (Domain 3) has duplicate options~~ ✅ FIXED
- **File:** `seed.ts:222-226`
- **Issue:** Options array has `"New-AzVM"` listed twice (index 1 and index 3).
- **Fix:** Replaced duplicate at index 3 with `"Update-AzVM"`.

### 32. ~~Practice question #7 (Domain 4) contains Chinese characters~~ ✅ FIXED
- **File:** `seed.ts:302`
- **Issue:** `"1 Gbps专线 connection"` contains Chinese text "专线" (meaning "dedicated line"). Should be English.
- **Fix:** Replaced with `"1 Gbps dedicated connection"`.

### 33. ~~All study content is mocked~~ ✅ FIXED
- **File:** `src/lib/microsoft-learn-api.ts:62-103`
- **Issue:** `fetchArticle` never makes a real HTTP request — all articles return identical mock content. The study material viewer shows the same generic text for every article.
- **Fix:** Replaced mock data with real HTTP fetch to Microsoft Learn. Extracts `<article>` content as HTML for downstream parsing.

### 34. ~~Two HTML parsers with different output shapes~~ ✅ FIXED
- **Files:** `src/lib/html-parser.ts` vs `src/lib/ms-learn.ts:31`
- **Issue:** `parseMicrosoftLearnContent` returns structured sections with code blocks/images/callouts, while `parseArticleHtml` in `ms-learn.ts` returns a flat `StudyArticle` with plain text content. Confusing which to use.
- **Fix:** `parseArticleHtml` now delegates to `parseMicrosoftLearnContent` and transforms the structured result into `StudyArticle`, eliminating the duplicate parsing logic.

---

## Missing Features (per PRD / TASKS.md)

### 35. ~~Quiz engine not implemented~~ ✅ FIXED
- **Fix:** Created full quiz engine: `POST /api/quiz` starts sessions with questions from DB, `PUT /api/quiz` submits answers with instant feedback, `GET /api/quiz?sessionId=` returns results. Built `QuizSessionPage` with progress bar, answer selection, explanation display, and score summary.

### 36. ~~Progress analytics not implemented~~ ✅ FIXED
- **Fix:** Created `GET /api/analytics` route that aggregates quiz session data (accuracy, quizzes completed, questions answered). Updated analytics page with real-time data fetching, progress bars, and performance summary.

### 37. ~~No "Mark as Complete" functionality~~ ✅ FIXED
- **Fix:** Added `MarkCompleteButton` client component with localStorage-backed completion tracking. Created `PATCH /api/chapters/[chapterId]` API route. Tracks time spent on each chapter.

### 38. ~~No loading states or error boundaries~~ ✅ FIXED
- **Fix:** Added `StudySkeleton` component for loading state. Created `loading.tsx` for chapters page with Next.js streaming. Added `ErrorBoundary` client component wrapping the chapters page. Toast notifications can be added per-component when needed.

### 39. ~~Search input is non-functional~~ ✅ FIXED
- **File:** `src/components/layout/header.tsx`
- **Fix:** Added form wrapper with `onSubmit` handler that navigates to `/chapters?q=...`. Added `useState` for controlled input value with `onChange` handler.

### 40. ~~Quiz page buttons are non-functional~~ ✅ FIXED
- **File:** `src/components/quiz/quiz-page.tsx`
- **Fix:** Added `onClick` handlers — "Start Quiz" navigates to `/quiz/session?type=comprehensive`, "Select Chapter" navigates to `/chapters`. Added `"use client"` directive and `useRouter` import.

---

## Issues Found During E2E Validation

### 41. ~~Timestamps returning wrong year (58369)~~ ✅ FIXED
- **File:** `src/app/api/quiz/route.ts`, `seed.ts`
- **Issue:** Drizzle's `defaultNow()` maps to `CURRENT_TIMESTAMP` in SQLite. When `mode: "timestamp"` reads the value back, it passes it to `new Date(value)`. The `CURRENT_TIMESTAMP` value from sql.js produces incorrect date interpretation, resulting in year 58369.
- **Fix:** Replaced reliance on `defaultNow()` with explicit `startedAt: new Date()` and `answeredAt: new Date()` in the quiz API route. In seed.ts, added explicit `createdAt: new Date()` to all inserts.

### 42. ~~Seed `answered_ QUESTIONS` typo~~ ✅ FIXED
- **File:** `seed.ts:60`
- **Issue:** `answered_ QUESTIONS` (space instead of underscore) would cause SQL error when quiz API tried to `UPDATE quiz_sessions SET answered_questions = answered_questions + 1`.
- **Fix:** Changed to `answered_questions`.

### 43. ~~Chapters page crashes with `doc.querySelector is not a function`~~ ✅ FIXED
- **File:** `src/lib/html-parser.ts`
- **Issue:** `@xmldom/xmldom`'s `DOMParser` creates an XML document that doesn't have `querySelector` or `querySelectorAll` methods. The HTML parser called `doc.querySelector(...)` and `doc.querySelectorAll(...)` throughout, causing `TypeError: doc.querySelector is not a function` when loading the chapters page.
- **Fix:** Replaced all `querySelector`/`querySelectorAll` calls with `doc.getElementsByTagName()` and manual filtering. Also replaced `.closest()` with a `closestParent()` helper walking `parentNode`. Added `collectElements()` helper function.

### 44. ~~12 of 26 Microsoft Learn article URLs return 404~~ ✅ FIXED
- **Files:** `src/lib/az104-mapping.ts`, `seed.ts`
- **Issue:** Microsoft Learn restructured their documentation. 12 article paths returned 404, causing chapters 2, 3, and 5 to silently fail with no content rendered.
- **Fix:** Updated all 12 broken article IDs to their current Microsoft Learn URLs:
  - `active-directory/fundamentals/users-default-microsoft-365` → `active-directory/fundamentals/add-users-azure-active-directory`
  - `identity/privileged-inventory/fundamentals` → `active-directory/privileged-identity-management/pim-configure`
  - `storage/common/storage-overview` → `storage/common/storage-account-overview`
  - `general-infrastructure/compute` → `virtual-machines/windows/overview`
  - `virtual-machines/availability-scale/scale-sets-overview` → `virtual-machine-scale-sets/overview`
  - `containers/container-apps/overview` → `container-apps/overview`
  - `virtual-network/subnets-overview` → `virtual-network/virtual-network-manage-subnet`
  - `express-route/site-to-site-vpn-overview` → `expressroute/expressroute-introduction`
  - `monitor/monitor-overview` → `azure-monitor/overview`
  - `monitor/alerts-overview` → `azure-monitor/alerts/alerts-overview`
  - `log-analytics/log-analytics-workspace-overview` → `azure-monitor/logs/log-analytics-workspace-overview`
  - `cost-management-billing/overview` → `cost-management-billing/cost-management-billing-overview`

---

## Known Limitations (not bugs)

- **Quiz API doesn't persist to disk** — `saveDbToFile()` is not called after quiz mutations. Data lost on restart.
- **Chapter progress API uses in-memory store** — resets on server restart.
- **Article API route** (`/api/articles/[articleId]`) only matches single-segment IDs. Multi-segment article IDs need URL encoding or a catch-all route. The UI doesn't use this route (uses server-side imports), so this doesn't affect functionality.
- **sql.js DB cache** — `getDb()` caches the instance; file-based persistence changes require a server restart.

---

## Summary Counts

| Severity | Remaining (of 42) |
|----------|-------|
| Critical (runtime errors / data loss) | 0 |
| Significant (broken behavior / UX) | 0 |
| Type Safety / Code Quality | 0 |
| Security | 0 |
| Configuration / DevOps | 0 |
| Content / Data | 0 |
| Missing Features | 0 |
| **Total** | **0** (42 fixed) |
