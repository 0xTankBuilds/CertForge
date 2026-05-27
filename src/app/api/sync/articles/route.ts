import { NextRequest, NextResponse } from "next/server";
import { AZ104_ARTICLES, AZ104_DOMAIN_CHAPTERS } from "@/lib/az104-mapping";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest) {
  try {
    const timestamp = Math.floor(Date.now() / 1000);

    return NextResponse.json({
      articles: AZ104_ARTICLES.map((a) => ({
        id: a.id,
        title: a.title,
        url: a.url,
        domainId: a.domainId,
        domainName: AZ104_DOMAIN_CHAPTERS.find((d) => d.id === a.domainId)?.title || null,
      })),
      count: AZ104_ARTICLES.length,
      timestamp,
    });
  } catch (error) {
    console.error("Error fetching article list:", error);
    return NextResponse.json({ error: "Failed to fetch article list" }, { status: 500 });
  }
}
