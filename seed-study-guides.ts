import { drizzle } from "drizzle-orm/sql-js";
import initSqlJs, { type Database as SqlJsDatabase } from "sql.js";
import { studyGuides } from "@/db/schema";
import { AZ104_ARTICLES, AZ104_DOMAIN_CHAPTERS } from "@/lib/az104-mapping";
import { getArticle } from "@/lib/microsoft-learn-api";
import { generateStudyGuide } from "@/lib/ollama";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const DB_PATH = path.join(process.cwd(), "data", "az104.db");

async function getDb(): Promise<{ db: ReturnType<typeof drizzle>; sqlJsDb: SqlJsDatabase }> {
  const SQL = await initSqlJs();
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  let sqlJsDb: SqlJsDatabase;
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    sqlJsDb = new SQL.Database(buffer);
  } else {
    sqlJsDb = new SQL.Database();
  }
  return { db: drizzle(sqlJsDb), sqlJsDb };
}

function saveDbToFile(sqlJsDb: SqlJsDatabase) {
  const data = sqlJsDb.export();
  const buffer = Buffer.from(data);
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH, buffer);
  console.info(`Database saved to ${DB_PATH}`);
}

// Strip HTML tags and normalize whitespace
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

// Clean up common LLM artifacts from generated content
function cleanupContent(content: string): string {
  return content
    // Remove "[Blank Line]" or "[blank line]" artifacts
    .replace(/\[blank\s*line\]\n?/gi, "")
    // Remove empty square brackets (not part of checklist syntax)
    .replace(/\[\]\n?/g, "")
    // Remove multiple consecutive blank lines (keep max 2)
    .replace(/\n{4,}/g, "\n\n\n");
}

async function main() {
  console.log("=== AZ-104 Study Guide Generator ===\n");
  console.log(`Model: qwen3.5:4b-q4_K_M`);
  console.log(`Articles to process: ${AZ104_ARTICLES.length}\n`);

  const { db, sqlJsDb } = await getDb();

  // Ensure study_guides table exists
  sqlJsDb.run(`
    CREATE TABLE IF NOT EXISTS study_guides (
      id TEXT PRIMARY KEY,
      chapter_id TEXT,
      article_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  // Check existing guides to allow resuming
  const existing = await db.select({ articleId: studyGuides.articleId }).from(studyGuides);
  const existingIds = new Set(existing.map((r) => r.articleId));
  console.log(`Already have ${existingIds.size} study guides in DB\n`);

  let success = 0;
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < AZ104_ARTICLES.length; i++) {
    const article = AZ104_ARTICLES[i];
    const domainName = AZ104_DOMAIN_CHAPTERS.find((c) => c.id === article.domainId)?.title || `Domain ${article.domainId}`;

    console.log(`[${i + 1}/${AZ104_ARTICLES.length}] ${domainName} - ${article.title} (${article.id})`);

    if (existingIds.has(article.id)) {
      console.log("  ⏭️  Already exists, skipping\n");
      skipped++;
      continue;
    }

    try {
      // Step 1: Fetch article content from Microsoft Learn
      console.log("  Fetching from Microsoft Learn...");
      const fetched = await getArticle(article.id);
      const rawHtml = fetched.content.blocks.map((b: { data: string }) => b.data).join("\n");
      const plainText = stripHtml(rawHtml);

      if (plainText.length < 100) {
        console.log("  ⚠️  Article too short, skipping\n");
        failed++;
        continue;
      }

      console.log(`  Content: ${plainText.length} chars`);

      // Step 2: Generate study guide via Ollama
      console.log("  Generating study guide (may take a minute)...");
      const guideContent = await generateStudyGuide(fetched.title, plainText);

      if (!guideContent || guideContent.length < 20) {
        console.log("  ⚠️  Generated guide too short, skipping\n");
        failed++;
        continue;
      }

      console.log(`  Guide: ${guideContent.length} chars`);

      // Step 3: Store in database
      const domainId = article.domainId;
      const chapter = AZ104_DOMAIN_CHAPTERS.find((c) => c.id === domainId);
      const cleanedContent = cleanupContent(guideContent);
      await db.insert(studyGuides).values({
        id: crypto.randomUUID(),
        articleId: article.id,
        title: `${chapter?.title || domainName}: ${fetched.title}`,
        content: cleanedContent,
        createdAt: new Date(),
      });

      console.log("  ✅ Saved\n");
      success++;
    } catch (err) {
      console.error(`  ❌ Error: ${err instanceof Error ? err.message : err}\n`);
      failed++;
    }
  }

  // Save DB
  saveDbToFile(sqlJsDb);

  console.log("=== Done ===");
  console.log(`Total: ${AZ104_ARTICLES.length} | Success: ${success} | Skipped: ${skipped} | Failed: ${failed}`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
