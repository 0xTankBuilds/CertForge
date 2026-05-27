# AZ-104 Study Companion — Android App PRD

## Overview

A native Android app (Kotlin + Jetpack Compose) that works fully offline for studying AZ-104 Azure Administrator exam content. It syncs progress with the web app when on the home network.

### Key Features
- Browse Azure domains, chapters, and articles offline
- Read AI-generated study guides offline
- Take practice quizzes offline with scoring
- Track chapter completion progress
- Pair with the web app via QR code
- Sync progress bidirectionally (manual or auto on home WiFi)

---

## Architecture

```
┌─────────────────────────────────────┐      ┌──────────────────────────┐
│         Android App                 │      │     Web App (Server)     │
│                                     │      │                          │
│  ┌───────────────────────────────┐  │      │  ┌────────────────────┐  │
│  │        UI (Jetpack Compose)   │  │      │  │  Next.js API Routes │  │
│  └──────────┬────────────────────┘  │      │  └──────────┬─────────┘  │
│             │                       │      │             │            │
│  ┌──────────▼────────────────────┐  │      │  ┌──────────▼─────────┐  │
│  │   Repository Layer            │  │◄─HTTP─►  │  sql.js (SQLite)   │  │
│  │   (SyncAdapter + WorkManager) │  │  sync   │  data/az104.db      │  │
│  └──────────┬────────────────────┘  │      │  └────────────────────┘  │
│             │                       │      │                          │
│  ┌──────────▼────────────────────┐  │      │  ┌────────────────────┐  │
│  │   Room Database (SQLite)      │  │      │  │  OLLAMA (LLM)      │  │
│  │   (offline cache)             │  │      │  │  study guide gen   │  │
│  └───────────────────────────────┘  │      │  └────────────────────┘  │
└─────────────────────────────────────┘      └──────────────────────────┘
```

### Data Flow

```
First-time sync:
  Pair device (QR) ───► POST /api/devices/confirm ──► get apiToken
                      ──► GET /api/sync/domains     ──► store domains + chapters
                      ──► GET /api/sync/questions   ──► store questions
                      ──► GET /api/sync/study-guides ──► store study guides

Regular sync (auto on home WiFi / manual):
  Check manifest ──► GET /api/sync/manifest ──► compare hashes
  Download changes ──► GET /api/sync/questions?since=...
  Upload progress  ──► POST /api/sync/progress
  Download progress──► GET /api/sync/progress?profileId=&since=...

Offline:
  All reads from Room cache
  Quiz sessions saved locally, queued for next sync
  Chapter completions saved locally, queued for next sync
```

---

## Setup & Pairing

### 1. Web App Generates QR Code
The user opens Settings → Device Pairing in the web app, selects a profile, optionally enters their PIN, and clicks "Generate QR Code".

### 2. QR Code Content
The QR code encodes the following JSON:
```json
{
  "url": "http://192.168.1.42:3000",
  "setupToken": "a1b2c3d4-...",
  "profileId": "uuid-of-profile",
  "profileName": "Khanh"
}
```

### 3. Android App Scans and Confirms
- Android app scans QR, extracts the payload
- Calls `POST /api/devices/confirm` with the `setupToken`
- Receives a permanent `apiToken` and profile info
- Stores the `apiToken` + server `url` + `profileId` in local encrypted storage
- Uses `apiToken` as `Authorization: Bearer` header for authenticated requests

### 4. Token Storage (Android)
- `apiToken` — stored in EncryptedSharedPreferences
- Server URL — stored in SharedPreferences
- Profile ID — stored in SharedPreferences

---

## API Endpoint Reference

### Base URL
The server URL is obtained from the QR code during pairing. Defaults to `http://<host>:3000` (local network).

### Authentication
For device-authenticated requests, include the header:
```
Authorization: Bearer <apiToken>
```
The apiToken is obtained during device pairing (`POST /api/devices/confirm`).

---

### Device Pairing

#### `POST /api/devices/pair`
Generate a one-time setup token (used by the web app to create the QR code).

**Request:**
```json
{
  "profileId": "uuid",
  "deviceName": "Samsung Galaxy S25",
  "pin": "1234"
}
```

**Response (200):**
```json
{
  "setupToken": "uuid",
  "expiresAt": 1715000000,
  "profile": {
    "id": "uuid",
    "name": "Khanh",
    "avatarColor": "blue",
    "hasPin": true
  }
}
```

---

#### `POST /api/devices/confirm`
Exchange a setup token for a permanent API token. Called by the Android app after scanning the QR code.

**Request:**
```json
{
  "setupToken": "uuid-from-qr"
}
```

**Response (200):**
```json
{
  "apiToken": "uuid-permanent-token",
  "deviceId": "uuid",
  "profile": {
    "id": "uuid",
    "name": "Khanh",
    "avatarColor": "blue"
  }
}
```

**Errors:** `404` (invalid token), `410` (expired or already used)

---

#### `DELETE /api/devices/[token]`
Revoke a device. Can use either the device UUID (from device list) or the API token.

**Response (200):**
```json
{
  "success": true,
  "message": "Device revoked"
}
```

---

#### `GET /api/devices?profileId=<uuid>`
List paired devices for a profile.

**Response (200):**
```json
{
  "devices": [
    {
      "id": "uuid",
      "deviceName": "Samsung Galaxy S25",
      "status": "active",
      "createdAt": 1715000000,
      "lastUsedAt": 1715003600
    }
  ]
}
```

---

### Data Sync

All sync endpoints are unauthenticated (device identity is via `profileId` in query params or body). The Android app should include the `apiToken` header for forward compatibility.

#### `GET /api/sync/manifest`
Returns version hashes for all data types. The Android app compares these with its last-synced hashes to determine what needs updating.

**Response (200):**
```json
{
  "manifest": {
    "questions": "a1b2c3d4e5f6",
    "studyGuides": "b2c3d4e5f6a1",
    "domains": "c3d4e5f6a1b2",
    "articles": "d4e5f6a1b2c3"
  },
  "serverTime": 1715000000
}
```

**Domain hash**: based on row count (static — rarely changes).
**Articles hash**: based on total count (static — never changes without a code deploy).
**Questions hash**: based on count + max `updated_at`.
**StudyGuides hash**: based on count + max `updated_at`.

---

#### `GET /api/sync/domains`
Returns all exam domains with their chapters. Always full sync (small payload).

**Response (200):**
```json
{
  "domains": [
    {
      "id": "uuid",
      "name": "Manage identities and governance",
      "description": "...",
      "weight": 25,
      "moduleId": "1",
      "chapters": [
        {
          "id": "uuid",
          "title": "Azure Active Directory overview",
          "articleId": "active-directory/fundamentals",
          "contentUrl": "/en-us/azure/active-directory/fundamentals/"
        }
      ]
    }
  ],
  "timestamp": 1715000000
}
```

---

#### `GET /api/sync/questions[?since=<unix_ts>]`
Returns practice questions. Without `since`, returns all. With `since`, returns questions created/updated after that timestamp. Questions include correct answers because the Android app scores quizzes locally.

**Response (200):**
```json
{
  "questions": [
    {
      "id": "uuid",
      "domainId": "uuid-or-null",
      "type": "multiple_choice",
      "questionText": "Which Azure service...",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswerIndex": 2,
      "explanation": "Detailed explanation of why this is correct...",
      "difficulty": "medium",
      "sourceReference": "azure-docs/active-directory",
      "createdAt": 1715000000,
      "updatedAt": 1715000000
    }
  ],
  "count": 150,
  "timestamp": 1715000000
}
```

---

#### `GET /api/sync/study-guides[?since=<unix_ts>]`
Returns AI-generated study guides for each article.

**Response (200):**
```json
{
  "studyGuides": [
    {
      "id": "uuid",
      "articleId": "active-directory/fundamentals",
      "title": "Identity & Governance: Azure Active Directory overview",
      "content": "# Azure Active Directory\n\n## Overview\n...",
      "createdAt": 1715000000,
      "updatedAt": null
    }
  ],
  "count": 23,
  "timestamp": 1715000000
}
```

---

#### `GET /api/sync/articles`
Returns article metadata. This is static data from `AZ104_ARTICLES` — always full sync.

**Response (200):**
```json
{
  "articles": [
    {
      "id": "active-directory/fundamentals",
      "title": "Azure Active Directory fundamentals",
      "url": "https://learn.microsoft.com/en-us/azure/active-directory/fundamentals/",
      "domainId": "42",
      "domainName": "Identities and Governance"
    }
  ],
  "count": 23,
  "timestamp": 1715000000
}
```

---

#### `GET /api/articles/[articleId]`
Fetch the full HTML content of a Microsoft Learn article. Cached server-side with ISR (1 hour).

**Response (200):**
```json
{
  "success": true,
  "data": {
    "articleId": "active-directory/fundamentals",
    "title": "Azure Active Directory fundamentals",
    "html": "<article>...HTML content...</article>",
    "breadcrumb": ["Azure", "Identity", "Azure AD"],
    "relatedModules": [...]
  }
}
```

**Note:** The Android app should fetch article content on-demand and cache it locally. The HTML can be rendered in a WebView or stripped to plain text.

---

#### `GET /api/study-guides?articleId=<id>`
Fetch a single study guide by article ID.

**Response (200):**
```json
{
  "success": true,
  "guide": {
    "id": "uuid",
    "articleId": "active-directory/fundamentals",
    "title": "Identity & Governance: ...",
    "content": "# Study Guide\n\n...",
    "createdAt": 1715000000
  }
}
```

---

### Progress Sync

#### `POST /api/sync/progress`
Batch upload quiz sessions and chapter progress. The dedup key is `clientId` per session — the Android app generates a UUID for each session and the server skips already-uploaded sessions.

**Request:**
```json
{
  "profileId": "uuid",
  "sessions": [
    {
      "clientId": "local-uuid",
      "type": "chapter",
      "domainId": "uuid",
      "totalQuestions": 10,
      "answeredQuestions": 10,
      "score": 80,
      "startedAt": 1715000000,
      "completedAt": 1715003600,
      "attempts": [
        {
          "questionId": "uuid",
          "selectedAnswerIndex": 2,
          "isCorrect": true,
          "timeSpentSeconds": 45
        }
      ]
    }
  ],
  "chapterUpdates": [
    {
      "chapterId": "uuid",
      "completedAt": 1715003600,
      "timeSpentSeconds": 600
    }
  ]
}
```

**Response (200):**
```json
{
  "processed": {
    "sessions": 3,
    "chapters": 2
  },
  "serverTimestamp": 1715004000
}
```

---

#### `GET /api/sync/progress?profileId=<uuid>[&since=<unix_ts>]`
Download progress from the server. Used when the web app has newer progress than the Android app.

**Response (200):**
```json
{
  "sessions": [
    {
      "id": "uuid",
      "type": "chapter",
      "domainId": "uuid-or-null",
      "totalQuestions": 10,
      "answeredQuestions": 10,
      "score": 80,
      "startedAt": 1715000000,
      "completedAt": 1715003600,
      "clientId": "local-uuid",
      "attempts": [
        {
          "id": "uuid",
          "questionId": "uuid",
          "selectedAnswerIndex": 2,
          "isCorrect": true,
          "answeredAt": 1715000000,
          "timeSpentSeconds": 45
        }
      ]
    }
  ],
  "chapterProgress": [
    {
      "chapterId": "uuid",
      "completedAt": 1715003600,
      "timeSpentSeconds": 600
    }
  ],
  "serverTimestamp": 1715004000
}
```

---

### Profiles (for initial pairing)

#### `GET /api/profiles`
List all profiles. The Android app uses this to verify a profile exists before pairing.

**Response (200):**
```json
{
  "profiles": [
    {
      "id": "uuid",
      "name": "Khanh",
      "avatarColor": "blue",
      "hasPin": true,
      "createdAt": "2025-01-01T00:00:00.000Z"
    }
  ]
}
```

#### `POST /api/profiles/verify`
Verify a profile's PIN. Used during device pairing when the profile is PIN-protected.

**Request:** `{ "profileId": "uuid", "pin": "1234" }`
**Response:** `{ "valid": true }`

---

### Additional Data Endpoints (for reference)

#### `GET /api/analytics[?profileId=<uuid>]`
Aggregated study stats. The Android app can compute these locally from its own data, but can optionally sync with the server's view.

#### `GET /api/achievements[?profileId=<uuid>]`
Earned achievements. The Android app can compute these locally.

#### `GET /api/domains`
Short form of `/api/sync/domains` — just domain metadata without chapters.

---

## Android App Data Model (Room)

### Local Tables

```kotlin
@Entity(tableName = "domains")
data class DomainEntity(
    @PrimaryKey val id: String,
    val name: String,
    val description: String,
    val weight: Int,
    val moduleId: String,
    val lastSyncedAt: Long
)

@Entity(tableName = "chapters")
data class ChapterEntity(
    @PrimaryKey val id: String,
    val domainId: String,
    val title: String,
    val articleId: String,
    val contentUrl: String
)

@Entity(tableName = "questions")
data class QuestionEntity(
    @PrimaryKey val id: String,
    val domainId: String?,
    val type: String,
    val questionText: String,
    val options: String,           // JSON array stored as string
    val correctAnswerIndex: Int,
    val explanation: String,
    val difficulty: String,
    val sourceReference: String?,
    val createdAt: Long,
    val updatedAt: Long?
)

@Entity(tableName = "study_guides")
data class StudyGuideEntity(
    @PrimaryKey val id: String,
    val articleId: String,
    val title: String,
    val content: String,
    val createdAt: Long,
    val updatedAt: Long?
)

@Entity(tableName = "articles")
data class ArticleEntity(
    @PrimaryKey val id: String,
    val title: String,
    val url: String,
    val domainId: String,
    val html: String?,             // Fetched on demand, nullable until first fetch
    val cachedAt: Long?            // When the HTML was last fetched
)

@Entity(tableName = "quiz_sessions")
data class QuizSessionEntity(
    @PrimaryKey val clientId: String,   // Local UUID, also used for dedup on server
    val serverId: String?,              // Server-assigned ID, null until synced
    val type: String,
    val domainId: String?,
    val totalQuestions: Int,
    val answeredQuestions: Int,
    val score: Int?,                     // Computed locally, null until quiz completed
    val startedAt: Long,
    val completedAt: Long?,
    val isSynced: Boolean = false
)

@Entity(tableName = "question_attempts")
data class QuestionAttemptEntity(
    @PrimaryKey(autoGenerate = true) val localId: Long = 0,
    val sessionClientId: String,         // FK -> quiz_sessions.clientId
    val questionId: String,
    val selectedAnswerIndex: Int,
    val isCorrect: Boolean,
    val timeSpentSeconds: Int
)

@Entity(tableName = "chapter_progress")
data class ChapterProgressEntity(
    @PrimaryKey val chapterId: String,
    val completedAt: Long?,
    val timeSpentSeconds: Int,
    val isSynced: Boolean = false
)

@Entity(tableName = "sync_metadata")
data class SyncMetadataEntity(
    @PrimaryKey val dataType: String,    // "questions", "studyGuides", "domains", "articles"
    val lastSyncTimestamp: Long,
    val hash: String?                    // Last known manifest hash
)
```

---

## Sync Protocol

### Sync Interval
- **Automatic**: When WorkManager detects the configured "home" WiFi SSID
- **Manual**: User taps "Sync" in the Android app
- **Frequency**: No more than once per 5 minutes (rate-limited client-side)

### Sync Steps
```
1. Check network → is home WiFi?
2. GET /api/sync/manifest
3. For each data type in manifest:
   a. Compare hash with local sync_metadata.hash
   b. If different:
      - GET /api/sync/<type>?since=<lastSyncTimestamp>
      - Upsert rows into Room
      - Update sync_metadata.lastSyncTimestamp + hash
4. POST /api/sync/progress (upload local changes)
   a. Find all quiz_sessions where isSynced = false
   b. Find all chapter_progress where isSynced = false
   c. Upload them
   d. On success: mark isSynced = true, store serverId
5. GET /api/sync/progress?profileId=&since=<lastProgressSync>
   a. Download sessions + chapters created on server
   b. Upsert into local Room
6. Update sync_metadata
```

### Conflict Resolution
| Data | Strategy |
|------|----------|
| Quiz sessions | Append-only. `clientId` dedup on server. No conflicts. |
| Question attempts | Part of quiz session. Uploaded with session. No conflicts. |
| Chapter progress | Last-write-wins by `completedAt` timestamp. |
| Static data (questions, guides) | Server is source of truth. Client overwrites local copy. |

---

## Article Content Caching

Articles are not downloaded in bulk during sync due to HTML size. The Android app should:

1. **On first study** (user opens an article): Fetch `GET /api/articles/[articleId]`, cache the HTML in Room
2. **Offline**: Read cached HTML, render in WebView
3. **Cache eviction**: Keep last 10 viewed articles, purge oldest on new fetch
4. **Sync doesn't include article HTML** — only article metadata

---

## Home WiFi Detection

1. User configures their home WiFi SSID in the Android app settings
2. WorkManager periodic task checks `WifiManager.getConnectionInfo().ssid`
3. If SSID matches → trigger sync
4. If SSID doesn't match → skip sync, queue for later
5. Fallback: manual "Sync Now" button always works regardless of WiFi

---

## Security

- API tokens stored in `EncryptedSharedPreferences`
- Server URL stored in regular SharedPreferences (non-sensitive)
- QR code transmitted visually (not over network)
- Setup tokens expire in 5 minutes and are single-use
- API tokens can be revoked from the web app
- PIN-protected profiles require PIN entry before QR generation
- All traffic is over local network (LAN) — no internet required
- HTTPS optional; HTTP acceptable for local-only

---

## Suggested Implementation Order

| Phase | What | Dependencies |
|-------|------|-------------|
| 1 | Project setup: Compose, Room, Retrofit, Hilt, Navigation | None |
| 2 | QR scanning + device pairing flow | Phase 1 |
| 3 | Domain/chapter browser + Room cache for static data | Phase 2 |
| 4 | Article viewer (WebView + HTML caching) | Phase 3 |
| 5 | Study guide reader (markdown rendered in Compose) | Phase 3 |
| 6 | Offline quiz engine (take quiz, score locally) | Phase 2, 3 |
| 7 | Progress tracking (chapter completion, quiz history) | Phase 6 |
| 8 | Sync adapter (WorkManager + home WiFi detection) | Phase 2, 7 |
| 9 | Dashboard + analytics (local computation) | Phase 7 |
| 10 | Polish: error handling, loading states, pull-to-refresh | All |

---

## Article List (for reference)

23 articles across 6 domains:

| # | Domain | Domain ID | Articles |
|---|--------|-----------|----------|
| 1 | Manage identities and governance (25%) | `42` | 3 |
| 2 | Implement and manage storage (20%) | `5` | 5 |
| 3 | Deploy and manage Azure compute resources (20%) | `56` | 5 |
| 4 | Implement and manage networking (15%) | `16` | 5 |
| 5 | Monitor and maintain Azure resources (10%) | `18` | 4 |
| 6 | Manage for resource governance and management (10%) | `35` | 4 |

Full metadata available from `GET /api/sync/articles`.
