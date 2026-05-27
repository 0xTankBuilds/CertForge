import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";

export async function GET(_request: NextRequest) {
  try {
    const db = await getRawDb();

    // Get total question count
    const totalStmt = db.prepare("SELECT COUNT(*) as count FROM questions");
    let totalCount = 0;
    if (totalStmt.step()) {
      totalCount = (totalStmt.getAsObject() as { count: number }).count;
    }
    totalStmt.free();

    // Get count by domain
    interface DomainRow { domain_id: string; count: number; name: string }
    let byDomain: DomainRow[] = [];
    try {
      const stmt = db.prepare(`
        SELECT q.domain_id, COUNT(*) as count, COALESCE(d.name, 'Unknown') as name
        FROM questions q
        LEFT JOIN exam_domains d ON q.domain_id = d.id
        GROUP BY q.domain_id
        ORDER BY count DESC
      `);
      while (stmt.step()) {
        byDomain.push(stmt.getAsObject() as unknown as DomainRow);
      }
      stmt.free();
    } catch {}

    // Get count by difficulty
    interface DifficultyRow { difficulty: string; count: number }
    let byDifficulty: DifficultyRow[] = [];
    try {
      const stmt = db.prepare("SELECT difficulty, COUNT(*) as count FROM questions GROUP BY difficulty ORDER BY count DESC");
      while (stmt.step()) {
        byDifficulty.push(stmt.getAsObject() as unknown as DifficultyRow);
      }
      stmt.free();
    } catch {}

    // Get cross-tab: domain × difficulty
    interface CrossRow { domain_id: string; domain_name: string; difficulty: string; count: number }
    let crossTab: CrossRow[] = [];
    try {
      const stmt = db.prepare(`
        SELECT q.domain_id, COALESCE(d.name, 'Unknown') as domain_name, q.difficulty, COUNT(*) as count
        FROM questions q
        LEFT JOIN exam_domains d ON q.domain_id = d.id
        GROUP BY q.domain_id, q.difficulty
        ORDER BY domain_name, q.difficulty
      `);
      while (stmt.step()) {
        crossTab.push(stmt.getAsObject() as unknown as CrossRow);
      }
      stmt.free();
    } catch {}

    return NextResponse.json({
      total: totalCount,
      byDomain,
      byDifficulty,
      crossTab,
    });
  } catch (error) {
    console.error("Error fetching question stats:", error);
    return NextResponse.json({ error: "Failed to fetch question stats" }, { status: 500 });
  }
}
