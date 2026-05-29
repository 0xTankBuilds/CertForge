// GET /api/study-articles?articleId=...
// Fetches a Microsoft Learn article and returns structured content.
// Uses Next.js ISR (revalidate: 3600) to cache responses for 1 hour.

import { NextRequest, NextResponse } from "next/server";
import { fetchStudyArticle } from "@/lib/ms-learn";
import { getArticles } from "@/lib/cert-data";

export const revalidate = 3600; // ISR: revalidate every hour

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const articleId = searchParams.get("articleId");
  const certCode = searchParams.get("certId") || "az-104";
  const articles = getArticles(certCode);

  // Return a list of available articles when no ID provided
  if (!articleId) {
    return NextResponse.json({
      articles: articles.map((a) => ({
        id: a.id,
        title: a.title,
        url: a.url,
      })),
    });
  }

  // Validate articleId against known list
  const VALID_ARTICLE_IDS = new Set(articles.map((a) => a.id));
  if (!VALID_ARTICLE_IDS.has(articleId)) {
    return NextResponse.json({ success: false, error: "Invalid articleId" }, { status: 400 });
  }

  try {
    const article = await fetchStudyArticle(articleId);
    return NextResponse.json({ success: true, article });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: `Failed to fetch article: ${message}` },
      { status: 502 },
    );
  }
}
