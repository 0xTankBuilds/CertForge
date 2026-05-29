import { NextRequest, NextResponse } from "next/server";
import { getDb, getRawDb, saveDbToFile } from "@/db/drizzle";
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
    const { articleId, ollamaHost, certId = "az-104" } = body as { articleId: string; ollamaHost?: string; certId?: string };

    if (!articleId) {
      return NextResponse.json({ error: "articleId is required" }, { status: 400 });
    }

    // Find the article in our mapping
    const articles = getArticles(certId);
    const articleMeta = articles.find((a) => a.id === articleId);
    if (!articleMeta) {
      return NextResponse.json({ error: `Unknown article: ${articleId}` }, { status: 404 });
    }

    // Check if guide already exists
    const db = await getDb();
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

    const existingStmt = rawDb.prepare("SELECT id FROM study_guides WHERE article_id = ?");
    existingStmt.bind([articleId]);
    if (existingStmt.step()) {
      existingStmt.free();
      return NextResponse.json({ error: "Study guide already exists for this article" }, { status: 409 });
    }
    existingStmt.free();

    // Fetch article content from Microsoft Learn
    const fetched = await getArticle(articleId);
    const rawHtml = fetched.content.blocks.map((b) => b.data).join("\n");
    const plainText = stripHtml(rawHtml);

    if (plainText.length < 100) {
      return NextResponse.json({ error: "Article content too short to generate study guide" }, { status: 422 });
    }

    // Generate study guide via Ollama
    const guideContent = await generateStudyGuide(fetched.title, plainText, ollamaHost);

    if (!guideContent || guideContent.length < 20) {
      return NextResponse.json({ error: "Generated study guide was too short" }, { status: 422 });
    }

    // Store in database
    const domainId = articleMeta.domainId;
    const chapters = getDomainChapters(certId);
    const chapter = chapters.find((c) => c.id === domainId);
    const cleanedContent = cleanupContent(guideContent);
    const guideId = crypto.randomUUID();
    const now = Math.floor(Date.now() / 1000);

    rawDb.run(
      "INSERT INTO study_guides (id, article_id, title, content, created_at) VALUES (?, ?, ?, ?, ?)",
      [guideId, articleId, `${chapter?.title || "Study Guide"}: ${fetched.title}`, cleanedContent, now]
    );

    await saveDbToFile();

    return NextResponse.json({
      success: true,
      guide: {
        id: guideId,
        articleId,
        title: `${chapter?.title || "Study Guide"}: ${fetched.title}`,
        content: cleanedContent,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    // Check for common Ollama connectivity issues
    if (message.includes("fetch") || message.includes("ECONNREFUSED")) {
      return NextResponse.json(
        { error: "Cannot reach Ollama. Make sure it's running and OLLAMA_HOST is configured correctly." },
        { status: 503 }
      );
    }
    console.error("Error generating study guide:", error);
    return NextResponse.json({ error: `Failed to generate study guide: ${message}` }, { status: 500 });
  }
}
