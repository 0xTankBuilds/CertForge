import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";
import crypto from "crypto";

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    if (!token) {
      return NextResponse.json({ error: "Token is required" }, { status: 400 });
    }

    const db = await getRawDb();

    // Look up by device ID (from web UI) or token hash (from API client)
    const idStmt = db.prepare("SELECT id, status FROM device_tokens WHERE id = ?");
    idStmt.bind([token]);
    const foundById = idStmt.step();
    let row: { id: string; status: string } | null = null;
    if (foundById) {
      row = idStmt.getAsObject() as { id: string; status: string };
    }
    idStmt.free();

    if (!row) {
      const tokenHash = hashToken(token);
      const hashStmt = db.prepare("SELECT id, status FROM device_tokens WHERE token = ?");
      hashStmt.bind([tokenHash]);
      if (hashStmt.step()) {
        row = hashStmt.getAsObject() as { id: string; status: string };
      }
      hashStmt.free();
    }

    if (!row) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    }

    if (row.status !== "active") {
      return NextResponse.json({ error: "Device is not active" }, { status: 400 });
    }

    db.run("UPDATE device_tokens SET status = 'revoked' WHERE id = ?", [row.id]);

    return NextResponse.json({ success: true, message: "Device revoked" });
  } catch (error) {
    console.error("Error revoking device:", error);
    return NextResponse.json({ error: "Failed to revoke device" }, { status: 500 });
  }
}
