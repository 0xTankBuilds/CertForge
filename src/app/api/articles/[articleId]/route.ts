import { NextRequest, NextResponse } from "next/server";
import { AZ104_ARTICLES } from "@/lib/az104-mapping";

/**
 * Microsoft Learn API route for fetching article content.
 * Uses Incremental Static Regeneration (ISR) with revalidation.
 */
export const maxDuration = 60;

const VALID_ARTICLE_IDS = new Set(AZ104_ARTICLES.map((a) => a.id));

export async function GET(request: NextRequest, { params }: { params: Promise<{ articleId: string }> }) {
  const { articleId } = await params;

  if (!articleId || !VALID_ARTICLE_IDS.has(articleId)) {
    return NextResponse.json({ error: "Invalid articleId" }, { status: 400 });
  }

  try {
    // Fetch content from Microsoft Learn Docs API
    const docsUrl = `https://learn.microsoft.com/api/contribution/articles?filter=module%3A%27${encodeURIComponent(
      articleId
    )}%27`;

    // Fetch with a timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    const docsResponse = await fetch(docsUrl, {
      signal: controller.signal,
      headers: {
        "Accept-Language": "en-us",
      },
    });
    clearTimeout(timeoutId);

    if (!docsResponse.ok) {
      console.error(
        `Failed to fetch article ${articleId}:`,
        docsResponse.statusText
      );
      return NextResponse.json(
        { error: "Article not found", articleId },
        { status: 404 }
      );
    }

    const docsData = await docsResponse.json();

    // Extract article content
    const article = docsData.data?.find(
      (item: { module: { id: string } }) => item.module.id === articleId
    );

    if (!article) {
      return NextResponse.json(
        { error: "Article not found", articleId },
        { status: 404 }
      );
    }

    // Get the main content
    const contentUrl = article.content?.[0]?.url;

    if (!contentUrl) {
      console.error("No content URL found for article:", article);
      return NextResponse.json(
        { error: "Content not available", articleId },
        { status: 404 }
      );
    }

    // Fetch the actual content HTML
    const contentResponse = await fetch(contentUrl, {
      headers: {
        "Accept-Language": "en-us",
      },
    });

    if (!contentResponse.ok) {
      console.error(
        `Failed to fetch content for article ${articleId}:`,
        contentResponse.statusText
      );
      return NextResponse.json(
        { error: "Content fetch failed", articleId },
        { status: 500 }
      );
    }

    const htmlContent = await contentResponse.text();

    // Return the content with caching headers
    // ISR is handled by Next.js automatically, but we set explicit headers
    return NextResponse.json(
      {
        success: true,
        data: {
          articleId,
          title: article.title,
          html: htmlContent,
          breadcrumb: article.breadcrumb,
          relatedModules: article.relatedModules,
        },
      },
      {
        headers: {
          // ISR caching - Next.js handles this automatically
          "Cache-Control":
            "s-maxage=3600, stale-while-revalidate=86400", // 1 hour max-age, can serve stale for 24h
        },
      }
    );
  } catch (error) {
    console.error("Error fetching article:", error);
    return NextResponse.json(
      { error: "Internal server error", message: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
