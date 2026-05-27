import { parseMicrosoftLearnContent } from "@/lib/html-parser";

// Microsoft Learn content fetching and parsing utilities

const MS_DOCS_BASE = "https://learn.microsoft.com/en-us/azure/";

export interface StudyArticle {
  id: string;
  url: string;
  title: string;
  content: string;
  headings: ArticleHeading[];
  nextArticleId: string | null;
  prevArticleId: string | null;
}

export interface ArticleHeading {
  level: number;
  text: string;
}

// Build the full URL for a Microsoft Learn article
export function buildArticleUrl(articleId: string): string {
  if (articleId.startsWith("http")) return articleId;
  return `${MS_DOCS_BASE}${articleId}`.replace(/\/+/g, "/");
}

// Lightweight HTML parser for Microsoft Learn pages
// MS Learn uses a structured layout: article content is in <article> or #main-content
// with heading hierarchy in <h1>-<h3> tags.
function parseArticleHtml(html: string, url: string): StudyArticle {
  const parsed = parseMicrosoftLearnContent(html);

  // Extract next/prev from breadcrumb or pagination links
  const nextMatch = html.match(/rel="next"[^>]*href="([^"]+)"/i) ||
                    html.match(/href="([^"]+)"[^>]*class="[^"]*next[^"]*"/i);
  const prevMatch = html.match(/rel="prev"[^>]*href="([^"]+)"/i) ||
                    html.match(/href="([^"]+)"[^>]*class="[^"]*prev[^"]*"/i);

  const extractArticleId = (href: string) => {
    const match = href.match(/azure\/(.+?)\?/);
    return match?.[1] || null;
  };

  // Build headings from parsed sections
  const headings: ArticleHeading[] = parsed.sections.map((s) => ({
    level: s.level,
    text: s.heading,
  }));

  // Build plain text content from sections
  const content = parsed.sections
    .map((s) => `${s.heading}\n${s.content}`)
    .join("\n\n");

  return {
    id: extractArticleId(url) || url,
    url,
    title: parsed.title,
    content,
    headings,
    nextArticleId: nextMatch ? extractArticleId(nextMatch[1]) : null,
    prevArticleId: prevMatch ? extractArticleId(prevMatch[1]) : null,
  };
}

// In-memory cache for article fetches (ISR-like, within the same server process)
const articleCache = new Map<string, { data: StudyArticle; expiry: number }>();

const CACHE_DURATION = 3600 * 1000; // 1 hour

/**
 * Fetch and parse a Microsoft Learn article.
 * Uses an in-memory cache with configurable TTL to avoid excessive API calls.
 */
export async function fetchStudyArticle(learnArticleId: string): Promise<StudyArticle> {
  const now = Date.now();
  const cached = articleCache.get(learnArticleId);

  if (cached && cached.expiry > now) {
    return cached.data;
  }

  const url = buildArticleUrl(learnArticleId);
  const response = await fetch(url, {
    headers: {
      Accept: "text/html",
      "User-Agent": "Mozilla/5.0 (compatible; AZ-104-Study-App/1.0)",
    },
    // Respect cache: only re-fetch if the remote content changed
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch Microsoft Learn article: ${response.status} ${response.statusText}`);
  }

  const html = await response.text();
  const article = parseArticleHtml(html, url);

  articleCache.set(learnArticleId, {
    data: article,
    expiry: Date.now() + CACHE_DURATION,
  });

  return article;
}

/** Clear the article cache (useful for testing or manual revalidation) */
export function clearArticleCache() {
  articleCache.clear();
}
