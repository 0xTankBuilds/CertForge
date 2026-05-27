import { NextRequest, NextResponse } from "next/server";
import { getDb, getRawDb } from "@/db/drizzle";
import { chapters, quizSessions, questionAttempts, questions } from "@/db/schema";
import { eq } from "drizzle-orm";

// Short domain names keyed by microsoft_learn_module_id
const SHORT_DOMAIN_NAMES: Record<string, string> = {
  "1": "Identity & Governance",
  "2": "Storage",
  "3": "Compute",
  "4": "Networking",
  "5": "Monitoring",
  "6": "Governance",
};

function calculateStreak(dates: number[]): number {
  if (dates.length === 0) return 0;

  // Get unique dates (YYYY-MM-DD)
  const uniqueDays = new Set(
    dates.map((ts) => {
      const d = new Date(ts * 1000);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    })
  );

  const sorted = Array.from(uniqueDays).sort().reverse();
  if (sorted.length === 0) return 0;

  // Check if today or yesterday is in the streak
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;

  if (sorted[0] !== todayStr && sorted[0] !== yesterdayStr) {
    return 0;
  }

  // Count consecutive days from the most recent
  let streak = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1]);
    const curr = new Date(sorted[i]);
    const diffMs = prev.getTime() - curr.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const rawDb = await getRawDb();
    const profileId = request.nextUrl.searchParams.get("profileId");

    // Get quiz sessions (filtered by profile if specified)
    const sessions = profileId
      ? await db.select().from(quizSessions).where(eq(quizSessions.profileId, profileId))
      : await db.select().from(quizSessions);
    const completedSessions = sessions.filter((s) => s.completedAt);

    // Get attempts with question domain via join
    let domainAttempts: Record<string, { correct: number; total: number }> = {};
    let totalAttempts = 0;
    let totalCorrect = 0;

    for (const session of completedSessions) {
      const attempts = await db
        .select({
          isCorrect: questionAttempts.isCorrect,
          domainId: questions.domainId,
        })
        .from(questionAttempts)
        .innerJoin(questions, eq(questionAttempts.questionId, questions.id))
        .where(eq(questionAttempts.quizSessionId, session.id));

      for (const a of attempts) {
        totalAttempts++;
        if (a.isCorrect) totalCorrect++;
        if (a.domainId) {
          domainAttempts[a.domainId] ??= { correct: 0, total: 0 };
          domainAttempts[a.domainId].total++;
          if (a.isCorrect) domainAttempts[a.domainId].correct++;
        }
      }
    }

    // Get all chapters + chapter_progress for domain-level chapter completion
    const allChapters = await db.select().from(chapters);

    const completedChapterIds = new Set<string>();
    let chapterProgressValues: unknown[][] = [];
    let hasChapterProgress = false;
    try {
      // Ensure profile_id column exists
      rawDb.run("ALTER TABLE chapter_progress ADD COLUMN profile_id TEXT");
    } catch {} // column may already exist
    try {
      const profileFilter = profileId ? " AND profile_id = ?" : "";
      const stmt = rawDb.prepare(`SELECT id, completed_at FROM chapter_progress WHERE completed_at IS NOT NULL${profileFilter}`);
      if (profileId) stmt.bind([profileId]);
      while (stmt.step()) {
        const row = stmt.getAsObject() as { id: string; completed_at: number };
        hasChapterProgress = true;
        chapterProgressValues.push([row.id, row.completed_at]);
        if (row.completed_at) completedChapterIds.add(row.id);
      }
      stmt.free();
    } catch {} // table may not exist yet

    const chaptersCompleted = completedChapterIds.size;

    // Build domain list from database
    let dbDomains: Array<{ id: string; name: string; weight: number; moduleId: string }> = [];
    try {
      const stmt = rawDb.prepare("SELECT id, name, weight, microsoft_learn_module_id FROM exam_domains ORDER BY microsoft_learn_module_id ASC");
      while (stmt.step()) {
        const row = stmt.getAsObject() as { id: string; name: string; weight: number; microsoft_learn_module_id: string };
        dbDomains.push({ id: row.id, name: row.name, weight: row.weight, moduleId: row.microsoft_learn_module_id });
      }
      stmt.free();
    } catch {} // table may not exist yet

    // Per-domain progress
    const domainProgress = dbDomains.map((domain) => {
      const domainChapters = allChapters.filter((c) => c.domainId === domain.id);
      const totalChapters = domainChapters.length;
      const completed = domainChapters.filter((c) => completedChapterIds.has(c.id)).length;
      const completionPct = totalChapters > 0 ? Math.round((completed / totalChapters) * 100) : 0;

      const dStats = domainAttempts[domain.id];
      const quizAccuracy = dStats && dStats.total > 0
        ? Math.round((dStats.correct / dStats.total) * 100)
        : 0;

      return {
        id: domain.id,
        name: domain.name,
        shortName: SHORT_DOMAIN_NAMES[domain.moduleId] ?? domain.name,
        weight: Math.round((domain.weight || 0)),
        chapterProgress: completionPct,
        quizAccuracy,
        chaptersCompleted: completed,
        totalChapters,
      };
    });

    // Calculate study streak from quiz sessions AND chapter progress
    const studyDates: number[] = [];

    for (const s of sessions) {
      if (s.startedAt) {
        const ts = Math.floor(s.startedAt.getTime() / 1000);
        studyDates.push(ts);
      }
    }

    if (hasChapterProgress) {
      for (const row of chapterProgressValues) {
        if (row[1] !== null && row[1] !== undefined) {
          studyDates.push(row[1] as number);
        }
      }
    }

    const studyStreak = calculateStreak(studyDates);
    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

    return NextResponse.json({
      quizzesCompleted: completedSessions.length,
      totalQuestionsAttempted: totalAttempts,
      totalCorrect,
      accuracy,
      chaptersCompleted,
      studyStreak,
      domainProgress,
    });
  } catch (error) {
    console.error("Error fetching analytics:", error);
    return NextResponse.json({ error: "Failed to fetch analytics" }, { status: 500 });
  }
}
