import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";

export async function GET(request: NextRequest) {
  try {
    const db = await getRawDb();
    const certId = request.nextUrl.searchParams.get("certId");
    const domains: Array<{ id: string; name: string; description: string; weight: number; moduleId: string; certId: string }> = [];

    try {
      let sql = "SELECT id, cert_id, name, description, weight, microsoft_learn_module_id FROM exam_domains";
      const params: string[] = [];
      if (certId) {
        sql += " WHERE cert_id = ?";
        params.push(certId);
      }
      sql += " ORDER BY microsoft_learn_module_id ASC";

      const stmt = db.prepare(sql);
      if (params.length > 0) stmt.bind(params);
      while (stmt.step()) {
        const row = stmt.getAsObject() as { id: string; cert_id: string; name: string; description: string; weight: number; microsoft_learn_module_id: string };
        domains.push({
          id: row.id,
          certId: row.cert_id,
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
