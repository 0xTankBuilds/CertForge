import { getDomainArticles, getArticles } from "@/lib/cert-data";
import { buildArticleUrl } from "@/lib/ms-learn";

// Microsoft Learn API client for fetching Azure content

interface MicrosoftLearnArticle {
  id: string;
  title: string;
  description: string;
  content: {
    blocks: Array<{
      type: "TextBlock" | "Markdown" | "Callout" | "Image" | "CodeBlock";
      data: string;
      attributes?: {
        theme?: "light" | "dark" | "default";
        language?: string;
      };
    }>;
  };
  path: {
    context: {
      url: string;
    };
    relativeUrl: string;
    isSlack: boolean;
    pageType?: "Document" | "Questionnaire" | "Quiz";
  };
  metadata?: {
    tags: { name: string; displayName: string }[];
    source: {
      name: string;
      displayName: string;
      sourceUrl: string;
    };
  };
}

// Cache for article data
const articleCache = new Map<string, MicrosoftLearnArticle>();

/**
 * Fetch a single Microsoft Learn article
 */
export async function getArticle(articleId: string): Promise<MicrosoftLearnArticle> {
  const client = new MicrosoftLearnApiClient();
  return client.fetchArticle(articleId);
}

export class MicrosoftLearnApiClient {
  private readonly baseUrl = "https://learn.microsoft.com";

  /**
   * Fetch an article by its ID
   */
  async fetchArticle(articleId: string): Promise<MicrosoftLearnArticle> {
    const cacheKey = `article:${articleId}`;
    if (articleCache.has(cacheKey)) {
      return articleCache.get(cacheKey) as MicrosoftLearnArticle;
    }

    const url = buildArticleUrl(articleId);
    const response = await fetch(url, {
      headers: {
        Accept: "text/html",
        "User-Agent": "Mozilla/5.0 (compatible; CertForge/1.0)",
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch Microsoft Learn article: ${response.status}`);
    }

    const html = await response.text();

    // Extract title from <h1> or <title>
    const titleMatch = html.match(/<h1[^>]*>([^<]+)<\/h1>/i) || html.match(/<title[^>]*>([^|<]+)/i);
    const title = titleMatch?.[1]?.trim() || "Microsoft Learn Article";

    // Extract article content (MS Learn wraps content in <article>)
    const articleContentMatch = html.match(/<article[\s\S]*?<\/article>/i);
    const contentHtml = articleContentMatch?.[0] || html;

    const article: MicrosoftLearnArticle = {
      id: articleId,
      title,
      description: title,
      content: {
        blocks: [
          {
            type: "TextBlock",
            data: contentHtml,
          },
        ],
      },
      path: {
        context: {
          url: `${this.baseUrl}/en-us/azure/`,
        },
        relativeUrl: `/azure/${articleId}/`,
        isSlack: false,
        pageType: "Document",
      },
    };

    articleCache.set(cacheKey, article);
    return article;
  }

  /**
   * Fetch a list of all available articles
   */
  async fetchAllArticles(certId = "az-104"): Promise<MicrosoftLearnArticle[]> {
    const articles: MicrosoftLearnArticle[] = [];
    const domainArticlesMap = getDomainArticles(certId);

    for (const [, domainArticles] of Object.entries(domainArticlesMap)) {
      for (const article of domainArticles) {
        const fetched = await this.fetchArticle(article.id);
        articles.push(fetched);
      }
    }

    return articles;
  }
}

// Singleton client instance
export const microsoftLearnClient = new MicrosoftLearnApiClient();

export default microsoftLearnClient;

/**
 * Get the full Microsoft Learn URL path for an article
 */
export function getTopicPath(articleId: string, certId = "az-104"): string | null {
  const baseUrl = "https://learn.microsoft.com";
  // Try looking up by articleId first (as a domain key), then fall back
  const domainArticlesMap = getDomainArticles(certId);
  const domainArticles = domainArticlesMap[articleId];
  if (domainArticles?.length) {
    return `${baseUrl}/en-us/azure/${domainArticles[0].id}/`;
  }
  // articleId isn't a known domain key; search all articles for a match
  const allArticles = getArticles(certId);
  const match = allArticles.find((a) => a.id === articleId);
  if (match) {
    return `${baseUrl}/en-us/azure/${match.id}/`;
  }
  return null;
}
