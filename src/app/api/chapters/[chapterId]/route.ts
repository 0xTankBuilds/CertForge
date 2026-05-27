import { NextRequest, NextResponse } from "next/server";
import { getRawDb, saveDbToFile } from "@/db/drizzle";
import type { Database as SqlJsDatabase, SqlValue } from "sql.js";

function queryRow(db: SqlJsDatabase, sql: string, params: SqlValue[]): Record<string, unknown> | undefined {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  let row: Record<string, unknown> | undefined;
  if (stmt.step()) {
    row = stmt.getAsObject();
  }
  stmt.free();
  return row;
}

function ensureChapterProgressSchema(db: SqlJsDatabase) {
  db.run(`
    CREATE TABLE IF NOT EXISTS chapter_progress (
      id TEXT NOT NULL,
      profile_id TEXT NOT NULL DEFAULT '',
      completed_at INTEGER,
      time_spent_seconds INTEGER NOT NULL DEFAULT 0
    )
  `);
  // Add composite unique index for upsert
  try {
    db.run("CREATE UNIQUE INDEX IF NOT EXISTS idx_chapter_progress_id_profile ON chapter_progress(id, profile_id)");
  } catch {}
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ chapterId: string }> }
) {
  const { chapterId } = await params;
  const profileId = request.nextUrl.searchParams.get("profileId") || "";

  try {
    const db = await getRawDb();
    ensureChapterProgressSchema(db);

    const row = queryRow(db,
      "SELECT completed_at, time_spent_seconds FROM chapter_progress WHERE id = ? AND profile_id = ?",
      [chapterId, profileId]
    );
    if (row) {
      const r = row as { completed_at: number | null; time_spent_seconds: number };
      return NextResponse.json({
        chapterId,
        completedAt: r.completed_at ? new Date(r.completed_at * 1e3).toISOString() : null,
        timeSpentSeconds: r.time_spent_seconds || 0,
      });
    }
    return NextResponse.json({ chapterId, completedAt: null, timeSpentSeconds: 0 });
  } catch {
    return NextResponse.json({ chapterId, completedAt: null, timeSpentSeconds: 0 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ chapterId: string }> }
) {
  const { chapterId } = await params;

  try {
    const body = await request.json();
    const profileId = body.profileId || "";
    const db = await getRawDb();

    ensureChapterProgressSchema(db);

    const existing = queryRow(db,
      "SELECT completed_at, time_spent_seconds FROM chapter_progress WHERE id = ? AND profile_id = ?",
      [chapterId, profileId]
    );
    const currentTimeSpent = (existing?.time_spent_seconds as number) || 0;
    const now = Math.floor(Date.now() / 1000);

    if (body.action === "complete") {
      db.run(
        `INSERT INTO chapter_progress (id, profile_id, completed_at, time_spent_seconds) VALUES (?, ?, ?, ?)
         ON CONFLICT(id, profile_id) DO UPDATE SET completed_at = ?, time_spent_seconds = ?`,
        [chapterId, profileId, now, currentTimeSpent + (body.timeSpentSeconds || 0), now, currentTimeSpent + (body.timeSpentSeconds || 0)]
      );
    } else if (body.action === "incomplete") {
      db.run(
        `UPDATE chapter_progress SET completed_at = NULL WHERE id = ? AND profile_id = ?`,
        [chapterId, profileId]
      );
    }

    await saveDbToFile();

    const updated = queryRow(db,
      "SELECT completed_at, time_spent_seconds FROM chapter_progress WHERE id = ? AND profile_id = ?",
      [chapterId, profileId]
    );
    const u = updated as { completed_at: number | null; time_spent_seconds: number } | undefined;

    return NextResponse.json({
      chapterId,
      completedAt: u?.completed_at ? new Date(u.completed_at * 1e3).toISOString() : null,
      timeSpentSeconds: u?.time_spent_seconds || 0,
    });
  } catch (error) {
    console.error("Error updating chapter progress:", error);
    return NextResponse.json({ error: "Failed to update progress" }, { status: 500 });
  }
}
