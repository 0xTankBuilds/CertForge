import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const since = request.nextUrl.searchParams.get("since");
    const db = await getRawDb();

    interface QuestionRow {
      id: string;
      domain_id: string | null;
      type: string;
      question_text: string;
      options: string;
      correct_answer_index: number;
      explanation: string;
      difficulty: string;
      source_reference: string | null;
      created_at: number;
      updated_at: number | null;
    }

    const questions: QuestionRow[] = [];
    let stmt;

    if (since) {
      const sinceTs = parseInt(since, 10);
      if (isNaN(sinceTs)) {
        return NextResponse.json({ error: "Invalid 'since' parameter — must be a unix timestamp" }, { status: 400 });
      }
      stmt = db.prepare(
        "SELECT id, domain_id, type, question_text, options, correct_answer_index, explanation, difficulty, source_reference, created_at, updated_at FROM questions WHERE updated_at IS NULL OR updated_at > ? ORDER BY created_at ASC"
      );
      stmt.bind([sinceTs]);
    } else {
      stmt = db.prepare(
        "SELECT id, domain_id, type, question_text, options, correct_answer_index, explanation, difficulty, source_reference, created_at, updated_at FROM questions ORDER BY created_at ASC"
      );
    }

    while (stmt.step()) {
      questions.push(stmt.getAsObject() as unknown as QuestionRow);
    }
    stmt.free();

    const timestamp = Math.floor(Date.now() / 1000);

    return NextResponse.json({
      questions: questions.map((q) => ({
        id: q.id,
        domainId: q.domain_id,
        type: q.type,
        questionText: q.question_text,
        options: JSON.parse(q.options) as string[],
        correctAnswerIndex: q.correct_answer_index,
        explanation: q.explanation,
        difficulty: q.difficulty,
        sourceReference: q.source_reference,
        createdAt: q.created_at,
        updatedAt: q.updated_at,
      })),
      count: questions.length,
      timestamp,
    });
  } catch (error) {
    console.error("Error syncing questions:", error);
    return NextResponse.json({ error: "Failed to sync questions" }, { status: 500 });
  }
}
