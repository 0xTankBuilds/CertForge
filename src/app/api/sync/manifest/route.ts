import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";
import crypto from "crypto";
import { getArticles } from "@/lib/cert-data";

export const dynamic = "force-dynamic";

interface HashEntry {
  type: string;
  count: number;
  latestTs: number | null;
}

export async function GET(request: NextRequest) {
  try {
    const db = await getRawDb();
    const certId = request.nextUrl.searchParams.get("certId") || "az-104";
    const now = Math.floor(Date.now() / 1000);

    const entries: HashEntry[] = [];

    // Questions
    try {
      const stmt = db.prepare("SELECT COUNT(*) as count, COALESCE(MAX(updated_at), 0) as latest FROM questions");
      if (stmt.step()) {
        const r = stmt.getAsObject() as { count: number; latest: number };
        entries.push({ type: "questions", count: r.count, latestTs: r.latest || null });
      }
      stmt.free();
    } catch {}

    // Study guides
    try {
      const stmt = db.prepare("SELECT COUNT(*) as count, COALESCE(MAX(updated_at), 0) as latest FROM study_guides");
      if (stmt.step()) {
        const r = stmt.getAsObject() as { count: number; latest: number };
        entries.push({ type: "studyGuides", count: r.count, latestTs: r.latest || null });
      }
      stmt.free();
    } catch {}

    // Domains — static, hash by count
    try {
      const stmt = db.prepare("SELECT COUNT(*) as count FROM exam_domains");
      if (stmt.step()) {
        const r = stmt.getAsObject() as { count: number };
        entries.push({ type: "domains", count: r.count, latestTs: null });
      }
      stmt.free();
    } catch {}

    // Articles — static
    entries.push({ type: "articles", count: getArticles(certId).length, latestTs: null });

    // Compute hashes
    const manifest: Record<string, string> = {};
    for (const entry of entries) {
      const hash = crypto
        .createHash("md5")
        .update(`${entry.count}-${entry.latestTs || "static"}`)
        .digest("hex")
        .slice(0, 12);
      manifest[entry.type] = hash;
    }

    return NextResponse.json({ manifest, serverTime: now });
  } catch (error) {
    console.error("Error generating sync manifest:", error);
    return NextResponse.json({ error: "Failed to generate manifest" }, { status: 500 });
  }
}
