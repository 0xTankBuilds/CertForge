import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest) {
  try {
    const db = await getRawDb();

    // Fetch domains
    interface DomainRow {
      id: string;
      name: string;
      description: string;
      weight: number;
      module_id: string;
    }

    const domains: DomainRow[] = [];
    try {
      const stmt = db.prepare(
        "SELECT id, name, description, weight, microsoft_learn_module_id as module_id FROM exam_domains ORDER BY module_id ASC"
      );
      while (stmt.step()) {
        domains.push(stmt.getAsObject() as unknown as DomainRow);
      }
      stmt.free();
    } catch {}

    // Fetch chapters for each domain
    interface ChapterRow {
      id: string;
      domain_id: string;
      title: string;
      article_id: string;
      content_url: string;
    }

    const allChapters: ChapterRow[] = [];
    try {
      const stmt = db.prepare(
        "SELECT id, domain_id, title, microsoft_learn_article_id as article_id, content_url FROM chapters ORDER BY domain_id ASC"
      );
      while (stmt.step()) {
        allChapters.push(stmt.getAsObject() as unknown as ChapterRow);
      }
      stmt.free();
    } catch {}

    const timestamp = Math.floor(Date.now() / 1000);

    return NextResponse.json({
      domains: domains.map((d) => ({
        id: d.id,
        name: d.name.replace(/^Domain \d+: /, ""),
        description: d.description,
        weight: d.weight,
        moduleId: d.module_id,
        chapters: allChapters
          .filter((c) => c.domain_id === d.id)
          .map((c) => ({
            id: c.id,
            title: c.title,
            articleId: c.article_id,
            contentUrl: c.content_url,
          })),
      })),
      timestamp,
    });
  } catch (error) {
    console.error("Error syncing domains:", error);
    return NextResponse.json({ error: "Failed to sync domains" }, { status: 500 });
  }
}
