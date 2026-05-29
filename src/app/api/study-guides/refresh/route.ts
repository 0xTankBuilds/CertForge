import { NextRequest, NextResponse } from "next/server";
import { getRawDb, saveDbToFile } from "@/db/drizzle";
import { getArticles } from "@/lib/cert-data";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { ollamaHost, certId = "az-104" } = body as { ollamaHost?: string; certId?: string };

    const rawDb = await getRawDb();

    // Delete all existing study guides
    rawDb.run("DELETE FROM study_guides");
    await saveDbToFile();

    const articleCount = getArticles(certId).length;

    return NextResponse.json({
      success: true,
      message: `Cleared study guides. Regenerating ${articleCount} articles...`,
      total: articleCount,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Error refreshing study guides:", error);
    return NextResponse.json({ error: `Failed to refresh: ${message}` }, { status: 500 });
  }
}
