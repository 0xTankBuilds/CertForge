import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";

export async function GET(_request: NextRequest) {
  try {
    const db = await getRawDb();
    const domains: Array<{ id: string; name: string; description: string; weight: number; moduleId: string }> = [];

    try {
      const stmt = db.prepare("SELECT id, name, description, weight, microsoft_learn_module_id FROM exam_domains ORDER BY microsoft_learn_module_id ASC");
      while (stmt.step()) {
        const row = stmt.getAsObject() as { id: string; name: string; description: string; weight: number; microsoft_learn_module_id: string };
        domains.push({
          id: row.id,
          name: row.name.replace(/^Domain \d+: /, ""),
          description: row.description,
          weight: Math.round((row.weight || 0)),
          moduleId: row.microsoft_learn_module_id,
        });
      }
      stmt.free();
    } catch {
      return NextResponse.json({ domains: [] });
    }

    return NextResponse.json({ domains });
  } catch {
    return NextResponse.json({ domains: [] });
  }
}
