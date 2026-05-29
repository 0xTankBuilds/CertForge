import { NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";

export async function GET() {
  try {
    const db = await getRawDb();
    const certs: Array<{ id: string; code: string; name: string; description: string }> = [];

    try {
      const stmt = db.prepare("SELECT id, code, name, description FROM certifications ORDER BY code ASC");
      while (stmt.step()) {
        const row = stmt.getAsObject() as { id: string; code: string; name: string; description: string };
        certs.push(row);
      }
      stmt.free();
    } catch {
      return NextResponse.json({ certifications: [] });
    }

    return NextResponse.json({ certifications: certs });
  } catch {
    return NextResponse.json({ certifications: [] });
  }
}
