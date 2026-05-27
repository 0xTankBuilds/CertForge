import { NextRequest, NextResponse } from "next/server";
import { getRawDb } from "@/db/drizzle";
import crypto from "crypto";

function hashPin(pin: string): string {
  return crypto.createHash("sha256").update(pin).digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { profileId, pin } = body as { profileId: string; pin: string };

    if (!profileId || !pin) {
      return NextResponse.json({ valid: false, error: "Profile ID and PIN are required" }, { status: 400 });
    }

    if (!/^\d{4}$/.test(pin)) {
      return NextResponse.json({ valid: false });
    }

    const db = await getRawDb();

    const stmt = db.prepare("SELECT pin FROM profiles WHERE id = ?");
    stmt.bind([profileId]);
    let storedHash: string | null = null;
    if (stmt.step()) {
      const row = stmt.getAsObject() as { pin: string | null };
      storedHash = row.pin;
    }
    stmt.free();

    if (storedHash === null) {
      return NextResponse.json({ valid: false, error: "Profile has no PIN" }, { status: 400 });
    }

    const inputHash = hashPin(pin);
    const valid = inputHash === storedHash;

    return NextResponse.json({ valid });
  } catch (error) {
    console.error("Error verifying PIN:", error);
    return NextResponse.json({ valid: false, error: "Verification failed" }, { status: 500 });
  }
}
