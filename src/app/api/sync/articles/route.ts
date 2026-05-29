import { NextRequest, NextResponse } from "next/server";
import { getArticles, getDomainChapters } from "@/lib/cert-data";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const certId = request.nextUrl.searchParams.get("certId") || "az-104";
    const articles = getArticles(certId);
    const chapters = getDomainChapters(certId);

    return NextResponse.json({
      articles: articles.map((a) => ({
        id: a.id,
        title: a.title,
        url: a.url,
        domainId: a.domainId,
        domainName: chapters.find((d) => d.id === a.domainId)?.title || null,
      })),
      count: articles.length,
      timestamp,
    });
  } catch (error) {
    console.error("Error fetching article list:", error);
    return NextResponse.json({ error: "Failed to fetch article list" }, { status: 500 });
  }
}
