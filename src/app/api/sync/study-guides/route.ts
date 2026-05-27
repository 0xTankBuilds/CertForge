import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const since = request.nextUrl.searchParams.get("since");
    const db = await getRawDb();

    interface GuideRow {
      id: string;
      article_id: string;
      title: string;
      content: string;
      created_at: number;
      updated_at: number | null;
    }

    const guides: GuideRow[] = [];
    let stmt;

    if (since) {
      const sinceTs = parseInt(since, 10);
      if (isNaN(sinceTs)) {
        return NextResponse.json({ error: "Invalid 'since' parameter" }, { status: 400 });
      }
      stmt = db.prepare(
        "SELECT id, article_id, title, content, created_at, updated_at FROM study_guides WHERE updated_at IS NULL OR updated_at > ? ORDER BY created_at ASC"
      );
      stmt.bind([sinceTs]);
    } else {
      stmt = db.prepare(
        "SELECT id, article_id, title, content, created_at, updated_at FROM study_guides ORDER BY created_at ASC"
      );
    }

    while (stmt.step()) {
      guides.push(stmt.getAsObject() as unknown as GuideRow);
    }
    stmt.free();

    const timestamp = Math.floor(Date.now() / 1000);

    return NextResponse.json({
      studyGuides: guides.map((g) => ({
        id: g.id,
        articleId: g.article_id,
        title: g.title,
        content: g.content,
        createdAt: g.created_at,
        updatedAt: g.updated_at,
      })),
      count: guides.length,
      timestamp,
    });
  } catch (error) {
    console.error("Error syncing study guides:", error);
    return NextResponse.json({ error: "Failed to sync study guides" }, { status: 500 });
  }
}
