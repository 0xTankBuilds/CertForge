import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/drizzle";
import { studyGuides } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const articleId = searchParams.get("articleId");

  if (!articleId) {
    return NextResponse.json({ success: false, error: "articleId is required" }, { status: 400 });
  }

  try {
    const db = await getDb();
    const guide = await db
      .select()
      .from(studyGuides)
      .where(eq(studyGuides.articleId, articleId))
      .limit(1);

    if (guide.length === 0) {
      return NextResponse.json({ success: false, error: "Study guide not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, guide: guide[0] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: `Failed to fetch study guide: ${message}` },
      { status: 500 },
    );
  }
}
