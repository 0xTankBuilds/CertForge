import { NextRequest, NextResponse } from "next/server";
import { getRawDb, saveDbToFile } from "@/db/drizzle";
import crypto from "crypto";
import type { SqlValue } from "sql.js";

function hashPin(pin: string): string {
  return crypto.createHash("sha256").update(pin).digest("hex");
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const body = await request.json();
    const { name, pin } = body as { name?: string; pin?: string | null };

    const db = await getRawDb();

    // Check profile exists
    const stmt = db.prepare("SELECT id FROM profiles WHERE id = ?");
    stmt.bind([id]);
    const exists = stmt.step();
    stmt.free();

    if (!exists) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const updates: string[] = [];
    const values: SqlValue[] = [];

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length === 0) {
        return NextResponse.json({ error: "Profile name is required" }, { status: 400 });
      }
      if (name.trim().length > 20) {
        return NextResponse.json({ error: "Profile name must be 20 characters or less" }, { status: 400 });
      }
      updates.push("name = ?");
      values.push(name.trim());
    }

    if (pin !== undefined) {
      if (pin === null) {
        // Remove PIN
        updates.push("pin = NULL");
      } else {
        if (!/^\d{4}$/.test(pin)) {
          return NextResponse.json({ error: "PIN must be exactly 4 digits" }, { status: 400 });
        }
        updates.push("pin = ?");
        values.push(hashPin(pin));
      }
    }

    if (updates.length > 0) {
      values.push(id);
      db.run(`UPDATE profiles SET ${updates.join(", ")} WHERE id = ?`, values);
      await saveDbToFile();
    }

    // Return updated profile
    const check = db.prepare("SELECT id, name, pin, avatar_color FROM profiles WHERE id = ?");
    check.bind([id]);
    let profile: Record<string, unknown> | undefined;
    if (check.step()) {
      profile = check.getAsObject();
    }
    check.free();

    return NextResponse.json({
      profile: {
        id: profile?.id,
        name: profile?.name,
        avatarColor: profile?.avatar_color,
        hasPin: profile?.pin !== null && profile?.pin !== undefined,
      },
    });
  } catch (error) {
    console.error("Error updating profile:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const db = await getRawDb();

    // Delete profile
    db.run("DELETE FROM profiles WHERE id = ?", [id]);

    // Also delete associated data
    db.run("DELETE FROM quiz_sessions WHERE profile_id = ?", [id]);
    try { db.run("DELETE FROM chapter_progress WHERE profile_id = ?", [id]); } catch {}

    await saveDbToFile();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting profile:", error);
    return NextResponse.json({ error: "Failed to delete profile" }, { status: 500 });
  }
}
