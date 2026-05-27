import { NextRequest, NextResponse } from "next/server";
import { getRawDb, saveDbToFile } from "@/db/drizzle";
import crypto from "crypto";

export const dynamic = "force-dynamic";

// ─── POST: Upload progress from device to server ────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { profileId, sessions, chapterUpdates } = body as {
      profileId?: string;
      sessions?: Array<{
        clientId: string;
        type: "chapter" | "comprehensive";
        domainId?: string;
        totalQuestions: number;
        answeredQuestions: number;
        score?: number;
        startedAt: number;
        completedAt?: number;
        attempts?: Array<{
          questionId: string;
          selectedAnswerIndex: number;
          isCorrect: boolean;
          timeSpentSeconds?: number;
        }>;
      }>;
      chapterUpdates?: Array<{
        chapterId: string;
        completedAt?: number;
        timeSpentSeconds?: number;
      }>;
    };

    if (!profileId) {
      return NextResponse.json({ error: "profileId is required" }, { status: 400 });
    }

    const db = await getRawDb();
    const now = Math.floor(Date.now() / 1000);
    let sessionsProcessed = 0;
    let chaptersProcessed = 0;

    // Process quiz sessions
    if (sessions && sessions.length > 0) {
      // Ensure quiz_sessions has client_id column for dedup
      try {
        const cols = db.exec("PRAGMA table_info(quiz_sessions)")[0]?.values.map((r) => r[1] as string) || [];
        if (!cols.includes("client_id")) {
          db.run("ALTER TABLE quiz_sessions ADD COLUMN client_id TEXT");
          db.run("CREATE INDEX IF NOT EXISTS idx_quiz_sessions_client_id ON quiz_sessions(client_id)");
        }
      } catch {}

      for (const session of sessions) {
        if (!session.clientId) continue;

        // Check if already synced (dedup)
        const checkStmt = db.prepare("SELECT id FROM quiz_sessions WHERE client_id = ? AND profile_id = ?");
        checkStmt.bind([session.clientId, profileId]);
        const exists = checkStmt.step();
        checkStmt.free();
        if (exists) continue;

        // Validate required fields
        if (!session.type || !session.totalQuestions) continue;

        const sessionId = crypto.randomUUID();
        db.run(
          `INSERT INTO quiz_sessions (id, type, domain_id, total_questions, answered_questions, score, profile_id, client_id, started_at, completed_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            sessionId,
            session.type,
            session.domainId || null,
            session.totalQuestions,
            session.answeredQuestions || 0,
            session.score ?? null,
            profileId,
            session.clientId,
            session.startedAt || now,
            session.completedAt || null,
            now,
          ]
        );

        // Process attempts for this session
        if (session.attempts && session.attempts.length > 0) {
          for (const attempt of session.attempts) {
            if (!attempt.questionId) continue;
            db.run(
              `INSERT INTO question_attempts (id, question_id, quiz_session_id, selected_answer_index, is_correct, answered_at, time_spent_seconds)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [
                crypto.randomUUID(),
                attempt.questionId,
                sessionId,
                attempt.selectedAnswerIndex,
                attempt.isCorrect ? 1 : 0,
                session.completedAt || now,
                attempt.timeSpentSeconds || 0,
              ]
            );
          }
        }

        sessionsProcessed++;
      }
    }

    // Process chapter progress updates
    if (chapterUpdates && chapterUpdates.length > 0) {
      // Ensure chapter_progress has updated_at column
      try {
        const cols = db.exec("PRAGMA table_info(chapter_progress)")[0]?.values.map((r) => r[1] as string) || [];
        if (!cols.includes("updated_at")) {
          db.run("ALTER TABLE chapter_progress ADD COLUMN updated_at INTEGER");
        }
      } catch {}

      for (const update of chapterUpdates) {
        if (!update.chapterId) continue;

        const existing = db.exec(
          `SELECT completed_at, time_spent_seconds FROM chapter_progress WHERE id = '${update.chapterId.replace(/'/g, "''")}' AND profile_id = '${profileId.replace(/'/g, "''")}'`
        );
        const currentTimeSpent = existing.length > 0 && existing[0].values.length > 0
          ? (existing[0].values[0][1] as number) || 0
          : 0;

        db.run(
          `INSERT INTO chapter_progress (id, profile_id, completed_at, time_spent_seconds, updated_at) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id, profile_id) DO UPDATE SET
             completed_at = COALESCE(?, completed_at),
             time_spent_seconds = MAX(time_spent_seconds, ?),
             updated_at = ?`,
          [
            update.chapterId,
            profileId,
            update.completedAt || null,
            currentTimeSpent + (update.timeSpentSeconds || 0),
            now,
            update.completedAt ?? null,
            currentTimeSpent + (update.timeSpentSeconds || 0),
            now,
          ]
        );

        chaptersProcessed++;
      }
    }

    await saveDbToFile();

    return NextResponse.json({
      processed: {
        sessions: sessionsProcessed,
        chapters: chaptersProcessed,
      },
      serverTimestamp: now,
    });
  } catch (error) {
    console.error("Error processing sync upload:", error);
    return NextResponse.json({ error: "Failed to process sync upload" }, { status: 500 });
  }
}

// ─── GET: Download progress from server to device ───────────────────────────

export async function GET(request: NextRequest) {
  try {
    const profileId = request.nextUrl.searchParams.get("profileId");
    const since = request.nextUrl.searchParams.get("since");

    if (!profileId) {
      return NextResponse.json({ error: "profileId query parameter is required" }, { status: 400 });
    }

    const db = await getRawDb();
    const timestamp = Math.floor(Date.now() / 1000);

    // Get quiz sessions
    interface SessionRow {
      id: string;
      type: string;
      domain_id: string | null;
      total_questions: number;
      answered_questions: number;
      score: number | null;
      started_at: number;
      completed_at: number | null;
      client_id: string | null;
    }

    let sessions: SessionRow[] = [];
    try {
      let stmt;
      if (since) {
        const sinceTs = parseInt(since, 10);
        if (isNaN(sinceTs)) {
          return NextResponse.json({ error: "Invalid 'since' parameter" }, { status: 400 });
        }
        stmt = db.prepare(
          "SELECT id, type, domain_id, total_questions, answered_questions, score, started_at, completed_at, client_id FROM quiz_sessions WHERE profile_id = ? AND (updated_at IS NULL OR updated_at > ?) ORDER BY started_at ASC"
        );
        stmt.bind([profileId, sinceTs]);
      } else {
        stmt = db.prepare(
          "SELECT id, type, domain_id, total_questions, answered_questions, score, started_at, completed_at, client_id FROM quiz_sessions WHERE profile_id = ? ORDER BY started_at ASC"
        );
        stmt.bind([profileId]);
      }
      while (stmt.step()) {
        sessions.push(stmt.getAsObject() as unknown as SessionRow);
      }
      stmt.free();
    } catch {}

    // Get attempts for those sessions
    interface AttemptRow {
      id: string;
      question_id: string;
      quiz_session_id: string;
      selected_answer_index: number;
      is_correct: number;
      answered_at: number;
      time_spent_seconds: number;
    }

    let allAttempts: AttemptRow[] = [];
    if (sessions.length > 0) {
      try {
        // Build a parameterized IN clause
        const placeholders = sessions.map(() => "?").join(",");
        const sessionIds = sessions.map((s) => s.id);
        const stmt = db.prepare(
          `SELECT id, question_id, quiz_session_id, selected_answer_index, is_correct, answered_at, time_spent_seconds FROM question_attempts WHERE quiz_session_id IN (${placeholders}) ORDER BY answered_at ASC`
        );
        stmt.bind(sessionIds);
        while (stmt.step()) {
          allAttempts.push(stmt.getAsObject() as unknown as AttemptRow);
        }
        stmt.free();
      } catch {}
    }

    // Get chapter progress
    interface ChapterRow {
      id: string;
      completed_at: number | null;
      time_spent_seconds: number;
    }

    let chapterProgress: ChapterRow[] = [];
    try {
      let stmt;
      if (since) {
        const sinceTs = parseInt(since, 10);
        stmt = db.prepare(
          "SELECT id, completed_at, time_spent_seconds FROM chapter_progress WHERE profile_id = ? AND (updated_at IS NULL OR updated_at > ?) ORDER BY id ASC"
        );
        stmt.bind([profileId, sinceTs]);
      } else {
        stmt = db.prepare(
          "SELECT id, completed_at, time_spent_seconds FROM chapter_progress WHERE profile_id = ? ORDER BY id ASC"
        );
        stmt.bind([profileId]);
      }
      while (stmt.step()) {
        chapterProgress.push(stmt.getAsObject() as unknown as ChapterRow);
      }
      stmt.free();
    } catch {}

    return NextResponse.json({
      sessions: sessions.map((s) => ({
        id: s.id,
        type: s.type,
        domainId: s.domain_id,
        totalQuestions: s.total_questions,
        answeredQuestions: s.answered_questions,
        score: s.score,
        startedAt: s.started_at,
        completedAt: s.completed_at,
        clientId: s.client_id,
        attempts: allAttempts
          .filter((a) => a.quiz_session_id === s.id)
          .map((a) => ({
            id: a.id,
            questionId: a.question_id,
            selectedAnswerIndex: a.selected_answer_index,
            isCorrect: a.is_correct === 1,
            answeredAt: a.answered_at,
            timeSpentSeconds: a.time_spent_seconds,
          })),
      })),
      chapterProgress: chapterProgress.map((c) => ({
        chapterId: c.id,
        completedAt: c.completed_at,
        timeSpentSeconds: c.time_spent_seconds,
      })),
      serverTimestamp: timestamp,
    });
  } catch (error) {
    console.error("Error fetching sync data:", error);
    return NextResponse.json({ error: "Failed to fetch sync data" }, { status: 500 });
  }
}
