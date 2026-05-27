import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDbToFile } from "@/db/drizzle";
import { questions, quizSessions, questionAttempts } from "@/db/schema";
import { eq, isNull, sql, and } from "drizzle-orm";
import crypto from "crypto";

// Start a new quiz session
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { type, domainId, profileId } = body as {
      type: "chapter" | "comprehensive";
      domainId?: string;
      profileId?: string;
    };

    const db = await getDb();

    // Fetch questions
    let allQuestions;
    if (domainId) {
      allQuestions = await db.select().from(questions).where(eq(questions.domainId, domainId));
    } else {
      allQuestions = await db.select().from(questions);
    }

    if (allQuestions.length === 0) {
      return NextResponse.json({ error: "No questions available" }, { status: 404 });
    }

    // Create session
    const sessionId = crypto.randomUUID();
    const now = new Date();
    await db.insert(quizSessions).values({
      id: sessionId,
      type,
      domainId: domainId || null,
      totalQuestions: allQuestions.length,
      answeredQuestions: 0,
      profileId: profileId || null,
      startedAt: now,
    });

    // Persist to disk
    await saveDbToFile();

    // Return session with questions (without correct answers)
    const safeQuestions = allQuestions.map((q) => ({
      id: q.id,
      type: q.type,
      questionText: q.questionText,
      options: q.options,
      difficulty: q.difficulty,
      domainId: q.domainId,
    }));

    return NextResponse.json({
      sessionId,
      questions: safeQuestions,
      totalQuestions: allQuestions.length,
    });
  } catch (error) {
    console.error("Error starting quiz:", error);
    return NextResponse.json({ error: "Failed to start quiz" }, { status: 500 });
  }
}

// Submit an answer
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { sessionId, questionId, selectedAnswerIndex } = body as {
      sessionId: string;
      questionId: string;
      selectedAnswerIndex: number;
    };

    const db = await getDb();

    // Get the question to check answer
    const [question] = await db.select().from(questions).where(eq(questions.id, questionId));
    if (!question) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    const isCorrect = selectedAnswerIndex === question.correctAnswerIndex;

    // Record attempt
    const attemptId = crypto.randomUUID();
    const now = new Date();
    await db.insert(questionAttempts).values({
      id: attemptId,
      questionId,
      quizSessionId: sessionId,
      selectedAnswerIndex,
      isCorrect,
      answeredAt: now,
    });

    // Update session answered count and updated_at
    await db
      .update(quizSessions)
      .set({
        answeredQuestions: sql`answered_questions + 1`,
        updatedAt: new Date(),
      })
      .where(eq(quizSessions.id, sessionId));

    // Check if session is now complete
    const [updatedSession] = await db
      .select()
      .from(quizSessions)
      .where(eq(quizSessions.id, sessionId));

    if (updatedSession && updatedSession.answeredQuestions >= updatedSession.totalQuestions) {
      const attempts = await db
        .select()
        .from(questionAttempts)
        .where(eq(questionAttempts.quizSessionId, sessionId));
      const correctCount = attempts.filter((a) => a.isCorrect).length;
      const score = attempts.length > 0 ? Math.round((correctCount / attempts.length) * 100) : 0;
      await db
        .update(quizSessions)
        .set({
          completedAt: new Date(),
          score,
          updatedAt: new Date(),
        })
        .where(eq(quizSessions.id, sessionId));
    }

    // Persist to disk
    await saveDbToFile();

    return NextResponse.json({
      attemptId,
      isCorrect,
      correctAnswerIndex: question.correctAnswerIndex,
      explanation: question.explanation,
    });
  } catch (error) {
    console.error("Error submitting answer:", error);
    return NextResponse.json({ error: "Failed to submit answer" }, { status: 500 });
  }
}

// Get quiz results
export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("sessionId");
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId required" }, { status: 400 });
  }

  try {
    const db = await getDb();
    const [session] = await db.select().from(quizSessions).where(eq(quizSessions.id, sessionId));
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const attempts = await db.select().from(questionAttempts).where(eq(questionAttempts.quizSessionId, sessionId));
    const correctCount = attempts.filter((a) => a.isCorrect).length;

    return NextResponse.json({
      session,
      totalQuestions: session.totalQuestions,
      answeredQuestions: attempts.length,
      correctCount,
      score: attempts.length > 0 ? Math.round((correctCount / attempts.length) * 100) : 0,
      attempts,
    });
  } catch (error) {
    console.error("Error fetching results:", error);
    return NextResponse.json({ error: "Failed to fetch results" }, { status: 500 });
  }
}
