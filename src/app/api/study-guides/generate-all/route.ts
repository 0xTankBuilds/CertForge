import { NextRequest, NextResponse } from "next/server";
import { getRawDb, saveDbToFile } from "@/db/drizzle";
import crypto from "crypto";
import { getArticles, getDomainChapters } from "@/lib/cert-data";
import { getArticle } from "@/lib/microsoft-learn-api";
import { generateStudyGuide } from "@/lib/ollama";

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

function cleanupContent(content: string): string {
  return content
    .replace(/\[blank\s*line\]\n?/gi, "")
    .replace(/\[\]\n?/g, "")
    .replace(/\n{4,}/g, "\n\n\n");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { ollamaHost, certId = "az-104" } = body as { ollamaHost?: string; certId?: string };

    const rawDb = await getRawDb();

    // Ensure study_guides table exists
    try {
      rawDb.run(`CREATE TABLE IF NOT EXISTS study_guides (
        id TEXT PRIMARY KEY,
        chapter_id TEXT,
        article_id TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )`);
    } catch {}

    // Get existing guide article IDs
    const existingIds = new Set<string>();
    try {
      const stmt = rawDb.prepare("SELECT article_id FROM study_guides");
      while (stmt.step()) {
        const row = stmt.getAsObject() as { article_id: string };
        existingIds.add(row.article_id);
      }
      stmt.free();
    } catch {}

    const articles = getArticles(certId);
    const toGenerate = articles.filter((a) => !existingIds.has(a.id));

    if (toGenerate.length === 0) {
      return NextResponse.json({
        success: true,
        message: "All articles already have study guides",
        total: 0,
        generated: 0,
        failed: 0,
      });
    }

    // Return immediately with the list of articles to generate,
    // then generate in background
    const results: { articleId: string; title: string; status: "generating" | "done" | "error"; error?: string }[] =
      toGenerate.map((a) => ({ articleId: a.id, title: a.title, status: "generating" as const }));

    // Fire-and-forget generation in background
    (async () => {
      for (const article of toGenerate) {
        try {
          const fetched = await getArticle(article.id);
          const rawHtml = fetched.content.blocks.map((b) => b.data).join("\n");
          const plainText = stripHtml(rawHtml);

          if (plainText.length < 100) {
            results.find((r) => r.articleId === article.id)!.status = "error";
            results.find((r) => r.articleId === article.id)!.error = "Content too short";
            continue;
          }

          const guideContent = await generateStudyGuide(fetched.title, plainText, ollamaHost);
          if (!guideContent || guideContent.length < 20) {
            results.find((r) => r.articleId === article.id)!.status = "error";
            results.find((r) => r.articleId === article.id)!.error = "Generated guide too short";
            continue;
          }

          const chapter = getDomainChapters(certId).find((c) => c.id === article.domainId);
          const cleanedContent = cleanupContent(guideContent);
          const guideId = crypto.randomUUID();
          const now = Math.floor(Date.now() / 1000);

          rawDb.run(
            "INSERT INTO study_guides (id, article_id, title, content, created_at) VALUES (?, ?, ?, ?, ?)",
            [guideId, article.id, `${chapter?.title || "Study Guide"}: ${fetched.title}`, cleanedContent, now]
          );

          results.find((r) => r.articleId === article.id)!.status = "done";
        } catch (err) {
          results.find((r) => r.articleId === article.id)!.status = "error";
          results.find((r) => r.articleId === article.id)!.error = err instanceof Error ? err.message : "Unknown error";
        }
      }

      await saveDbToFile();
    })();

    return NextResponse.json({
      success: true,
      message: `Generating study guides for ${toGenerate.length} articles`,
      total: toGenerate.length,
      toGenerate: toGenerate.map((a) => ({ articleId: a.id, title: a.title })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Error generating study guides:", error);
    return NextResponse.json({ error: `Failed to generate study guides: ${message}` }, { status: 500 });
  }
}
