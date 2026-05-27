import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";
import crypto from "crypto";

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { setupToken } = body as { setupToken?: string };

    if (!setupToken) {
      return NextResponse.json({ error: "setupToken is required" }, { status: 400 });
    }

    const db = await getRawDb();

    // Look up the setup token
    const tokenHash = hashToken(setupToken);
    const stmt = db.prepare(
      "SELECT id, profile_id, device_name, status, expires_at FROM device_tokens WHERE token = ?"
    );
    stmt.bind([tokenHash]);

    let row: { id: string; profile_id: string; device_name: string | null; status: string; expires_at: number | null } | null = null;
    if (stmt.step()) {
      const obj = stmt.getAsObject() as { id: string; profile_id: string; device_name: string | null; status: string; expires_at: number | null };
      row = obj;
    }
    stmt.free();

    if (!row) {
      return NextResponse.json({ error: "Invalid setup token" }, { status: 404 });
    }

    if (row.status !== "pending") {
      return NextResponse.json({ error: "Token has already been used" }, { status: 410 });
    }

    // Check expiry
    const now = Math.floor(Date.now() / 1000);
    if (row.expires_at && row.expires_at < now) {
      db.run("UPDATE device_tokens SET status = 'expired' WHERE id = ?", [row.id]);
      return NextResponse.json({ error: "Setup token has expired. Generate a new QR code." }, { status: 410 });
    }

    // Generate a permanent API token
    const apiToken = crypto.randomUUID();
    const apiTokenHash = hashToken(apiToken);

    // Update the row: change token to API token, set active, clear expiry
    db.run(
      "UPDATE device_tokens SET token = ?, status = 'active', expires_at = NULL, last_used_at = ? WHERE id = ?",
      [apiTokenHash, now, row.id]
    );

    // Fetch profile info
    const profileStmt = db.prepare("SELECT id, name, avatar_color FROM profiles WHERE id = ?");
    profileStmt.bind([row.profile_id]);
    let profile: { id: string; name: string; avatarColor: string } | null = null;
    if (profileStmt.step()) {
      const p = profileStmt.getAsObject() as { id: string; name: string; avatar_color: string };
      profile = { id: p.id, name: p.name, avatarColor: p.avatar_color };
    }
    profileStmt.free();

    return NextResponse.json({
      apiToken,
      deviceId: row.id,
      profile,
    });
  } catch (error) {
    console.error("Error confirming device pairing:", error);
    return NextResponse.json({ error: "Failed to confirm device pairing" }, { status: 500 });
  }
}
