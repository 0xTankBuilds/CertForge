import { NextRequest, NextResponse } from "next/server";
import { getRawDb, saveDbToFile } from "@/db/drizzle";
import crypto from "crypto";
import type { Database as SqlJsDatabase, SqlValue } from "sql.js";

const AVATAR_COLORS = ["blue", "green", "purple", "amber", "rose", "teal", "indigo", "orange"];

function ensureProfilesTable(db: SqlJsDatabase) {
  db.run(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      pin TEXT,
      avatar_color TEXT NOT NULL DEFAULT 'blue',
      created_at INTEGER NOT NULL
    )
  `);
}

function hashPin(pin: string): string {
  return crypto.createHash("sha256").update(pin).digest("hex");
}

// List profiles
export async function GET() {
  try {
    const db = await getRawDb();
    ensureProfilesTable(db);

    const result = db.exec("SELECT id, name, pin, avatar_color, created_at FROM profiles ORDER BY created_at ASC");
    const profiles: { id: string; name: string; avatarColor: string; hasPin: boolean; createdAt: string }[] = [];

    if (result.length > 0) {
      for (const row of result[0].values) {
        profiles.push({
          id: row[0] as string,
          name: row[1] as string,
          avatarColor: (row[3] as string) || "blue",
          hasPin: row[2] !== null && row[2] !== undefined,
          createdAt: new Date((row[4] as number) * 1000).toISOString(),
        });
      }
    }

    return NextResponse.json({ profiles });
  } catch (error) {
    console.error("Error listing profiles:", error);
    return NextResponse.json({ error: "Failed to list profiles" }, { status: 500 });
  }
}

// Create profile
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, pin } = body as { name: string; pin?: string };

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json({ error: "Profile name is required" }, { status: 400 });
    }

    if (name.trim().length > 20) {
      return NextResponse.json({ error: "Profile name must be 20 characters or less" }, { status: 400 });
    }

    if (pin !== undefined && pin !== null) {
      if (!/^\d{4}$/.test(pin)) {
        return NextResponse.json({ error: "PIN must be exactly 4 digits" }, { status: 400 });
      }
    }

    const db = await getRawDb();
    ensureProfilesTable(db);

    const id = crypto.randomUUID();
    const now = Math.floor(Date.now() / 1000);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const pinHash = pin ? hashPin(pin) : null;

    db.run(
      "INSERT INTO profiles (id, name, pin, avatar_color, created_at) VALUES (?, ?, ?, ?, ?)",
      [id, name.trim(), pinHash, avatarColor, now]
    );

    await saveDbToFile();

    return NextResponse.json({
      profile: {
        id,
        name: name.trim(),
        avatarColor,
        hasPin: !!pin,
        createdAt: new Date(now * 1000).toISOString(),
      },
    });
  } catch (error) {
    console.error("Error creating profile:", error);
    return NextResponse.json({ error: "Failed to create profile" }, { status: 500 });
  }
}
