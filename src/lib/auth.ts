import { getRawDb } from "@/db/drizzle";
import crypto from "crypto";

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/**
 * Validates a Bearer token from the Authorization header.
 * Returns the associated profileId, or null if the token is invalid/missing.
 */
export async function validateApiToken(authHeader: string | null): Promise<string | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  try {
    const db = await getRawDb();
    const tokenHash = hashToken(token);

    const stmt = db.prepare(
      "SELECT profile_id FROM device_tokens WHERE token = ? AND status = 'active'"
    );
    stmt.bind([tokenHash]);

    let profileId: string | null = null;
    if (stmt.step()) {
      const row = stmt.getAsObject() as { profile_id: string };
      profileId = row.profile_id;
    }
    stmt.free();

    // Update last_used_at
    if (profileId) {
      db.run("UPDATE device_tokens SET last_used_at = ? WHERE token = ?", [
        Math.floor(Date.now() / 1000),
        tokenHash,
      ]);
    }

    return profileId;
  } catch {
    return null;
  }
}
