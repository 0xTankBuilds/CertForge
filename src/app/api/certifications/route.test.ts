import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the database layer
vi.mock("@/db/drizzle", () => ({
  getRawDb: vi.fn(),
}));

import { getRawDb } from "@/db/drizzle";

// Simulate sql.js-style prepared statement
function makeStmt(rows: Record<string, unknown>[]) {
  let index = -1;
  return {
    step: () => {
      index++;
      return index < rows.length;
    },
    getAsObject: () => rows[index],
    free: () => {},
  };
}

describe("GET /api/certifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty list when DB has no certifications", async () => {
    const mockDb = { prepare: vi.fn().mockReturnValue(makeStmt([])) };
    vi.mocked(getRawDb).mockResolvedValue(mockDb as any);

    const { GET } = await import("@/app/api/certifications/route");
    const response = await GET();
    const body = await response.json();

    expect(body.certifications).toEqual([]);
  });

  it("returns certifications when seeded", async () => {
    const rows = [
      { id: "1", code: "az-104", name: "Azure Administrator AZ-104", description: "Microsoft Certified" },
    ];
    const mockDb = { prepare: vi.fn().mockReturnValue(makeStmt(rows)) };
    vi.mocked(getRawDb).mockResolvedValue(mockDb as any);

    // Need to re-import since module caching may return stale handler
    vi.resetModules();
    const { GET } = await import("@/app/api/certifications/route");
    const response = await GET();
    const body = await response.json();

    expect(body.certifications).toHaveLength(1);
    expect(body.certifications[0].code).toBe("az-104");
    expect(body.certifications[0].name).toBe("Azure Administrator AZ-104");
  });
});
