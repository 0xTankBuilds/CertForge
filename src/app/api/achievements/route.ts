import { NextRequest, NextResponse } from "next/server";
import { getDb, getRawDb } from "@/db/drizzle";
import { chapters, quizSessions, questionAttempts, questions } from "@/db/schema";
import { eq } from "drizzle-orm";

// --- Achievement definitions ---

interface AchievementCheckData {
  completedSessions: number;
  totalAttempts: number;
  accuracy: number;
  readinessScore: number;
  studyStreak: number;
  chaptersCompleted: number;
  totalChapters: number;
  hasPerfectScore: boolean;
  domainsQuizzed: number;
}

interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  check: (data: AchievementCheckData) => boolean;
  progress: (data: AchievementCheckData) => { current: number; max: number };
}

const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first_quiz",
    name: "First Steps",
    description: "Complete your first quiz",
    icon: "Target",
    color: "blue",
    check: (d) => d.completedSessions >= 1,
    progress: (d) => ({ current: Math.min(d.completedSessions, 1), max: 1 }),
  },
  {
    id: "ten_quizzes",
    name: "Quiz Enthusiast",
    description: "Complete 10 quizzes",
    icon: "FileText",
    color: "blue",
    check: (d) => d.completedSessions >= 10,
    progress: (d) => ({ current: Math.min(d.completedSessions, 10), max: 10 }),
  },
  {
    id: "perfect_score",
    name: "Perfect Score",
    description: "Get 100% on any quiz",
    icon: "Award",
    color: "yellow",
    check: (d) => d.hasPerfectScore,
    progress: (d) => ({ current: d.hasPerfectScore ? 1 : 0, max: 1 }),
  },
  {
    id: "streak_3",
    name: "Getting Started",
    description: "Maintain a 3-day study streak",
    icon: "Flame",
    color: "orange",
    check: (d) => d.studyStreak >= 3,
    progress: (d) => ({ current: Math.min(d.studyStreak, 3), max: 3 }),
  },
  {
    id: "streak_7",
    name: "On Fire",
    description: "Maintain a 7-day study streak",
    icon: "Flame",
    color: "orange",
    check: (d) => d.studyStreak >= 7,
    progress: (d) => ({ current: Math.min(d.studyStreak, 7), max: 7 }),
  },
  {
    id: "streak_14",
    name: "Unstoppable",
    description: "Maintain a 14-day study streak",
    icon: "Zap",
    color: "purple",
    check: (d) => d.studyStreak >= 14,
    progress: (d) => ({ current: Math.min(d.studyStreak, 14), max: 14 }),
  },
  {
    id: "streak_30",
    name: "Exam Ready",
    description: "Maintain a 30-day study streak",
    icon: "Trophy",
    color: "green",
    check: (d) => d.studyStreak >= 30,
    progress: (d) => ({ current: Math.min(d.studyStreak, 30), max: 30 }),
  },
  {
    id: "hundred_questions",
    name: "Century",
    description: "Answer 100 practice questions",
    icon: "BarChart3",
    color: "blue",
    check: (d) => d.totalAttempts >= 100,
    progress: (d) => ({ current: Math.min(d.totalAttempts, 100), max: 100 }),
  },
  {
    id: "two_fifty_questions",
    name: "Quiz Veteran",
    description: "Answer 250 practice questions",
    icon: "BookOpen",
    color: "indigo",
    check: (d) => d.totalAttempts >= 250,
    progress: (d) => ({ current: Math.min(d.totalAttempts, 250), max: 250 }),
  },
  {
    id: "explorer",
    name: "Explorer",
    description: "Quiz in all 6 exam domains",
    icon: "Globe",
    color: "teal",
    check: (d) => d.domainsQuizzed >= 6,
    progress: (d) => ({ current: Math.min(d.domainsQuizzed, 6), max: 6 }),
  },
  {
    id: "readiness_50",
    name: "Halfway There",
    description: "Reach a readiness score of 50",
    icon: "Star",
    color: "yellow",
    check: (d) => d.readinessScore >= 50,
    progress: (d) => ({ current: Math.min(d.readinessScore, 100), max: 50 }),
  },
  {
    id: "readiness_75",
    name: "Almost Ready",
    description: "Reach a readiness score of 75",
    icon: "Star",
    color: "amber",
    check: (d) => d.readinessScore >= 75,
    progress: (d) => ({ current: Math.min(d.readinessScore, 100), max: 75 }),
  },
  {
    id: "readiness_90",
    name: "Exam Ready",
    description: "Reach a readiness score of 90",
    icon: "Gem",
    color: "emerald",
    check: (d) => d.readinessScore >= 90,
    progress: (d) => ({ current: Math.min(d.readinessScore, 100), max: 90 }),
  },
  {
    id: "chapter_master",
    name: "Dedicated",
    description: "Complete all study chapters",
    icon: "CheckCircle",
    color: "green",
    check: (d) => d.totalChapters > 0 && d.chaptersCompleted >= d.totalChapters,
    progress: (d) => ({ current: d.chaptersCompleted, max: d.totalChapters }),
  },
  {
    id: "accuracy_80",
    name: "Sharp Mind",
    description: "Achieve 80%+ overall quiz accuracy",
    icon: "Brain",
    color: "purple",
    check: (d) => d.accuracy >= 80,
    progress: (d) => ({ current: Math.min(d.accuracy, 100), max: 80 }),
  },
];

function calculateStreak(dates: number[]): number {
  if (dates.length === 0) return 0;

  const uniqueDays = new Set(
    dates.map((ts) => {
      const d = new Date(ts * 1000);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    })
  );

  const sorted = Array.from(uniqueDays).sort().reverse();
  if (sorted.length === 0) return 0;

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;

  if (sorted[0] !== todayStr && sorted[0] !== yesterdayStr) return 0;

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

    // --- Gather data ---

    const allSessions = profileId
      ? await db.select().from(quizSessions).where(eq(quizSessions.profileId, profileId))
      : await db.select().from(quizSessions);
    const completedSessions = allSessions.filter((s) => s.completedAt);

    // All attempts joined with questions for domain info
    let totalAttempts = 0;
    let totalCorrect = 0;
    let hasPerfectScore = false;
    const quizzedDomains = new Set<string>();

    // Per-session tracking for perfect score
    const sessionCorrectMap = new Map<string, { correct: number; total: number }>();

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
        if (a.domainId) quizzedDomains.add(a.domainId);
      }

      // Track per-session accuracy
      if (attempts.length > 0) {
        const correct = attempts.filter((a) => a.isCorrect).length;
        sessionCorrectMap.set(session.id, { correct, total: attempts.length });
        if (correct === attempts.length) hasPerfectScore = true;
      }
    }

    // Chapter data
    const allChapters = await db.select().from(chapters);
    const completedChapterIds = new Set<string>();
    let hasProgressTable = false;
    let progressValues: unknown[][] = [];
    try {
      rawDb.run("ALTER TABLE chapter_progress ADD COLUMN profile_id TEXT");
    } catch {} // column may already exist
    try {
      const profileFilter = profileId ? " AND profile_id = ?" : "";
      const stmt = rawDb.prepare(`SELECT id, completed_at FROM chapter_progress WHERE completed_at IS NOT NULL${profileFilter}`);
      if (profileId) stmt.bind([profileId]);
      while (stmt.step()) {
        const row = stmt.getAsObject() as { id: string; completed_at: number };
        hasProgressTable = true;
        progressValues.push([row.id, row.completed_at]);
        if (row.completed_at) completedChapterIds.add(row.id);
      }
      stmt.free();
    } catch {} // table may not exist yet

    const chaptersCompleted = completedChapterIds.size;
    const totalChapters = allChapters.length;

    // Study streak
    const studyDates: number[] = [];
    for (const s of allSessions) {
      if (s.startedAt) {
        studyDates.push(Math.floor(s.startedAt.getTime() / 1000));
      }
    }
    if (hasProgressTable) {
      for (const row of progressValues) {
        if (row[1] !== null && row[1] !== undefined) {
          studyDates.push(row[1] as number);
        }
      }
    }
    const studyStreak = calculateStreak(studyDates);

    // Accuracy & readiness
    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    const readinessScore = Math.min(
      100,
      Math.round(
        accuracy * 0.4 +
          Math.min(completedSessions.length * 5, 25) +
          Math.min(chaptersCompleted * 10, 35)
      )
    );

    const checkData: AchievementCheckData = {
      completedSessions: completedSessions.length,
      totalAttempts,
      accuracy,
      readinessScore,
      studyStreak,
      chaptersCompleted,
      totalChapters,
      hasPerfectScore,
      domainsQuizzed: quizzedDomains.size,
    };

    const results = ACHIEVEMENTS.map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description,
      icon: a.icon,
      color: a.color,
      earned: a.check(checkData),
      progress: a.progress(checkData),
    }));

    const earnedCount = results.filter((r) => r.earned).length;

    return NextResponse.json({
      achievements: results,
      earnedCount,
      totalCount: results.length,
    });
  } catch (error) {
    console.error("Error fetching achievements:", error);
    return NextResponse.json({ error: "Failed to fetch achievements" }, { status: 500 });
  }
}
