import { NextRequest, NextResponse } from "next/server";
import { getArticles } from "@/lib/cert-data";

export const maxDuration = 60;

/** Extract text content between two HTML tags. */
function extractTag(html: string, tag: string): string {
  const match = html.match(
    new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i")
  );
  return match ? match[1].trim() : "";
}

/** Minimal inline CSS so the article is readable without external stylesheets. */
function wrapContent(title: string, mainHtml: string, baseUrl: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <base href="${baseUrl}"/>
  <title>${title}</title>
  <style>
    :root { color-scheme: light dark; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.6; padding: 1rem 1.5rem; max-width: 1000px; margin: 0 auto; }
    h1, h2, h3 { color: #0078d4; }
    pre, code { font-family: "Cascadia Code", "Fira Code", Consolas, monospace; background: #f5f5f5; padding: 0.2em 0.4em; border-radius: 3px; font-size: 0.9em; }
    pre { padding: 1rem; overflow-x: auto; }
    pre code { background: none; padding: 0; }
    table { border-collapse: collapse; width: 100%; margin: 1rem 0; }
    th, td { border: 1px solid #ddd; padding: 0.5rem; text-align: left; }
    th { background: #f0f0f0; }
    img { max-width: 100%; height: auto; }
    @media (prefers-color-scheme: dark) {
      body { background: #1a1a2e; color: #e0e0e0; }
      pre, code { background: #2d2d44; }
      th { background: #2d2d44; }
      th, td { border-color: #444; }
    }
  </style>
</head>
<body>${mainHtml}</body>
</html>`;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ articleId: string[] }> }) {
  const segments = await params;
  const articleId = segments.articleId?.join("/");
  const certCode = request.nextUrl.searchParams.get("certId") || "az-104";
  const articles = getArticles(certCode);
  const validIds = new Set(articles.map((a) => a.id));

  if (!articleId || !validIds.has(articleId)) {
    return NextResponse.json({ error: "Invalid articleId" }, { status: 400 });
  }

  const articleMeta = articles.find((a) => a.id === articleId);

  try {
    // Fetch article page directly from Microsoft Learn
    const articleUrl = `https://learn.microsoft.com/en-us/azure/${articleId}`;
    const response = await fetch(articleUrl, {
      signal: AbortSignal.timeout?.(15000) ?? undefined,
      headers: { "Accept-Language": "en-us" },
    });

    if (!response.ok) {
      console.error(`Failed to fetch article ${articleId}:`, response.statusText);
      return NextResponse.json(
        {
          success: true,
          data: {
            articleId,
            title: articleMeta?.title ?? articleId,
            html: generateFallbackHtml(articleMeta?.title ?? articleId),
            breadcrumb: [{ text: "Home", url: "/" }],
            relatedModules: [],
          },
        },
        {
          headers: {
            "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
          },
        }
      );
    }

    const html = await response.text();

    // Extract page title from <title> or <h1>
    const pageTitle =
      extractTag(html, "title") || articleMeta?.title || articleId;

    // Extract <main> content — the article body
    const mainContent = extractTag(html, "main");

    if (!mainContent) {
      console.error(`No <main> content found for article ${articleId}`);
      return NextResponse.json(
        {
          success: true,
          data: {
            articleId,
            title: articleMeta?.title ?? articleId,
            html: generateFallbackHtml(articleMeta?.title ?? articleId),
            breadcrumb: [{ text: "Home", url: "/" }],
            relatedModules: [],
          },
        },
        {
          headers: { "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400" },
        }
      );
    }

    // Derive a base URL from the article URL so relative CSS / image links work
    const lastSlash = articleUrl.lastIndexOf("/");
    const baseUrl = lastSlash > 0 ? articleUrl.substring(0, lastSlash + 1) : articleUrl;

    const wrappedHtml = wrapContent(pageTitle, mainContent, baseUrl);

    return NextResponse.json(
      {
        success: true,
        data: {
          articleId,
          title: pageTitle,
          html: wrappedHtml,
          breadcrumb: [{ text: "Home", url: "/" }],
          relatedModules: [],
        },
      },
      {
        headers: {
          "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (error) {
    console.error("Error fetching article:", error);
    // Return fallback content instead of a 500 so the app can still show something
    return NextResponse.json(
      {
        success: true,
        data: {
          articleId,
          title: articleMeta?.title ?? articleId,
          html: generateFallbackHtml(articleMeta?.title ?? articleId),
          breadcrumb: [{ text: "Home", url: "/" }],
          relatedModules: [],
        },
      },
      {
        headers: {
          "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  }
}

function generateFallbackHtml(title: string): string {
  return `<!DOCTYPE html><html><head><style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 2rem; line-height: 1.6; color: #333; }
    h1 { color: #0078d4; border-bottom: 2px solid #0078d4; padding-bottom: 0.5rem; }
    .placeholder { background: #f0f8ff; border: 1px solid #cce5ff; border-radius: 8px; padding: 2rem; margin: 2rem 0; }
    .note { color: #666; font-style: italic; }
  </style></head><body>
    <h1>${title}</h1>
    <div class="placeholder">
      <p><strong>Study Guide Content</strong></p>
      <p>This article is part of the certification study materials. Please visit Microsoft Learn for the full content.</p>
    </div>
    <p class="note">Content from Microsoft Learn is currently unavailable. The article content will appear here once fetched.</p>
  </body></html>`;
}
