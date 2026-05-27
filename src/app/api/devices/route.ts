import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";

export async function GET(request: NextRequest) {
  try {
    const profileId = request.nextUrl.searchParams.get("profileId");

    if (!profileId) {
      return NextResponse.json({ error: "profileId query parameter is required" }, { status: 400 });
    }

    const db = await getRawDb();

    interface DeviceRow {
      id: string;
      device_name: string | null;
      status: string;
      created_at: number;
      last_used_at: number | null;
    }

    const devices: DeviceRow[] = [];
    const stmt = db.prepare(
      "SELECT id, device_name, status, created_at, last_used_at FROM device_tokens WHERE profile_id = ? ORDER BY created_at DESC"
    );
    stmt.bind([profileId]);

    while (stmt.step()) {
      devices.push(stmt.getAsObject() as unknown as DeviceRow);
    }
    stmt.free();

    // Map to response format (never expose token values)
    const mapped = devices.map((d) => ({
      id: d.id,
      deviceName: d.device_name,
      status: d.status,
      createdAt: d.created_at,
      lastUsedAt: d.last_used_at,
    }));

    return NextResponse.json({ devices: mapped });
  } catch (error) {
    console.error("Error listing devices:", error);
    return NextResponse.json({ error: "Failed to list devices" }, { status: 500 });
  }
}
