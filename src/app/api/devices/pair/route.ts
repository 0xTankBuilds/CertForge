import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";
import crypto from "crypto";

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { profileId, deviceName, pin } = body as {
      profileId?: string;
      deviceName?: string;
      pin?: string;
    };

    if (!profileId) {
      return NextResponse.json({ error: "profileId is required" }, { status: 400 });
    }

    const db = await getRawDb();

    // Verify profile exists
    const profileStmt = db.prepare("SELECT id, name, pin, avatar_color FROM profiles WHERE id = ?");
    profileStmt.bind([profileId]);
    let profile: { id: string; name: string; pin: string | null; avatarColor: string } | null = null;
    if (profileStmt.step()) {
      const row = profileStmt.getAsObject() as { id: string; name: string; pin: string | null; avatar_color: string };
      profile = { id: row.id, name: row.name, pin: row.pin, avatarColor: row.avatar_color };
    }
    profileStmt.free();

    if (!profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    // If profile has a PIN, verify it
    if (profile.pin) {
      if (!pin || !/^\d{4}$/.test(pin)) {
        return NextResponse.json({ error: "Valid 4-digit PIN is required" }, { status: 401 });
      }
      const pinHash = hashToken(pin);
      if (pinHash !== profile.pin) {
        return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
      }
    }

    // Generate a one-time setup token
    const setupToken = crypto.randomUUID();
    const tokenHash = hashToken(setupToken);
    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + 300; // 5 minutes

    // Clean up any expired pending tokens for this profile
    db.run("DELETE FROM device_tokens WHERE profile_id = ? AND status = 'pending' AND expires_at < ?", [profileId, now]);

    // Store the setup token
    db.run(
      "INSERT INTO device_tokens (id, token, profile_id, device_name, status, created_at, expires_at) VALUES (?, ?, ?, ?, 'pending', ?, ?)",
      [crypto.randomUUID(), tokenHash, profileId, deviceName || null, now, expiresAt]
    );

    return NextResponse.json({
      setupToken,
      expiresAt,
      profile: {
        id: profile.id,
        name: profile.name,
        avatarColor: profile.avatarColor,
        hasPin: profile.pin !== null,
      },
    });
  } catch (error) {
    console.error("Error generating pairing token:", error);
    return NextResponse.json({ error: "Failed to generate pairing token" }, { status: 500 });
  }
}
