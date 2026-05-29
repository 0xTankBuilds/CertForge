import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, ArrowRight, ArrowLeft, ExternalLink } from "lucide-react";
import { getArticle } from "@/lib/microsoft-learn-api";
import { parseMicrosoftLearnContent } from "@/lib/html-parser";
import { getDomainChapters, getArticles } from "@/lib/cert-data";
import sanitizeHtml from "sanitize-html";
import { MarkCompleteButton } from "@/components/study/mark-complete-button";
import { GenerateGuideButton } from "@/components/study/generate-guide-button";
import { getDb } from "@/db/drizzle";
import { studyGuides } from "@/db/schema";
import { eq } from "drizzle-orm";
import { marked } from "marked";

export async function StudyPage({
  chapterId = "1",
  topic,
  certId = "az-104",
}: {
  chapterId?: string;
  topic?: string;
  certId?: string;
}) {
  const chapters = getDomainChapters(certId);
  const articles = getArticles(certId);

  const chapterIndex = parseInt(chapterId, 10) - 1 || 0;
  const chapter = chapters[chapterIndex] || chapters[0];
  const chapterTitle = chapter?.title || "Study Material";

  // Find articles belonging to this chapter's domain
  const domainId = chapter?.id;
  const domainArticles = articles.filter((a) => a.domainId === domainId);

  // Determine which article to show
  const currentArticle = topic
    ? domainArticles.find((a) => a.id === topic) || domainArticles[0]
    : domainArticles[0];

  if (!currentArticle) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <Card>
          <CardContent className="p-8 text-center text-red-600">
            <h2 className="text-xl font-semibold mb-2">No articles found</h2>
            <p>Could not find study material for this chapter.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Get article data from Microsoft Learn API
  const article = await getArticle(currentArticle.id);

  // Parse HTML content
  const parsedContent = parseMicrosoftLearnContent(article);

  // Fetch study guide from database if available
  const db = await getDb();
  const guideResult = await db
    .select()
    .from(studyGuides)
    .where(eq(studyGuides.articleId, currentArticle.id))
    .limit(1);
  const studyGuide = guideResult.length > 0 ? guideResult[0] : null;

  // Determine prev/next articles within this domain
  const currentIdx = domainArticles.findIndex((a) => a.id === currentArticle.id);
  const prevArticle = currentIdx > 0 ? domainArticles[currentIdx - 1] : null;
  const nextArticle = currentIdx < domainArticles.length - 1 ? domainArticles[currentIdx + 1] : null;

  // Determine prev/next chapters
  const prevChapter = chapterIndex > 0 ? chapters[chapterIndex - 1] : null;
  const nextChapter = chapterIndex < chapters.length - 1 ? chapters[chapterIndex + 1] : null;

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
      {/* Navigation header — stack on mobile */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl md:text-2xl font-bold tracking-tight truncate">{chapterTitle}</h1>
          <p className="text-muted-foreground mt-1 text-sm truncate">{article.title}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <MarkCompleteButton chapterId={chapterId} />
          <div className="flex items-center gap-2 text-sm bg-muted rounded-lg px-3 py-1.5">
            <span className="font-semibold whitespace-nowrap">{chapter.progress}/{chapter.total}</span>
            <div className="h-2 w-16 rounded-full bg-muted-foreground/20">
              <div
                className="h-2 rounded-full bg-primary transition-all"
                style={{ width: `${chapter.total > 0 ? (chapter.progress / chapter.total) * 100 : 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Article navigation within chapter */}
      <div className="flex gap-2 flex-wrap">
        {domainArticles.map((a) => (
          <Link
            key={a.id}
            href={`/chapters?chapterId=${chapterId}&topic=${a.id}`}
          >
            <Button
              variant={a.id === currentArticle.id ? "default" : "outline"}
              size="sm"
            >
              {a.title}
            </Button>
          </Link>
        ))}
      </div>

      {/* Prev/Next navigation */}
      <div className="flex gap-2 flex-wrap">
        {prevArticle && (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/chapters?chapterId=${chapterId}&topic=${prevArticle.id}`}>
              <ArrowLeft className="mr-1 h-4 w-4" />
              Previous
            </Link>
          </Button>
        )}
        {!prevArticle && prevChapter && (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/chapters?chapterId=${chapterIndex + 1}&topic=`}>
              <ArrowLeft className="mr-1 h-4 w-4" />
              <span className="truncate max-w-[120px] md:max-w-none">{prevChapter.title}</span>
            </Link>
          </Button>
        )}
        {nextArticle && (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/chapters?chapterId=${chapterId}&topic=${nextArticle.id}`}>
              Next
              <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        )}
        {!nextArticle && nextChapter && (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/chapters?chapterId=${chapterIndex + 2}`}>
              <span className="truncate max-w-[120px] md:max-w-none">{nextChapter.title}</span>
              <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        )}
      </div>

      {/* Main content — study guide or raw MS Learn fallback */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">{studyGuide ? studyGuide.title : (parsedContent.title || article.title)}</CardTitle>
          {studyGuide && (
            <p className="text-xs text-muted-foreground">
              AI-generated study guide · {new Date(studyGuide.createdAt).toLocaleDateString()}
            </p>
          )}
        </CardHeader>
        <CardContent className="prose prose-slate dark:prose-invert max-w-none text-sm leading-relaxed">
          {studyGuide ? (
            <div
              className="text-sm leading-relaxed"
              dangerouslySetInnerHTML={{
                __html: sanitizeHtml(await marked(studyGuide.content), {
                  allowedTags: sanitizeHtml.defaults.allowedTags.concat(["h1", "h2", "h3", "h4", "h5", "h6", "pre", "code", "table", "thead", "tbody", "tr", "th", "td"]),
                  allowedAttributes: {
                    ...sanitizeHtml.defaults.allowedAttributes,
                    code: ["class"],
                    pre: ["class"],
                    th: ["style"],
                    td: ["style"],
                    table: ["class"],
                  },
                }),
              }}
            />
          ) : (
            <>
              <div
                className="text-sm leading-relaxed"
                dangerouslySetInnerHTML={{
                  __html: sanitizeHtml(article.content.blocks.map(b => b.data).join(""), {
                    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["h1", "h2", "h3", "h4", "h5", "h6", "img", "figure", "figcaption", "callout", "alert"]),
                    allowedAttributes: {
                      ...sanitizeHtml.defaults.allowedAttributes,
                      a: ["href", "class", "target", "rel"],
                      img: ["src", "alt", "class"],
                      code: ["class"],
                      pre: ["class", "data-language"],
                      "*": ["class", "id"],
                    },
                    allowedSchemes: ["http", "https"],
                    transformTags: {
                      a: (tagName: string, attribs: Record<string, string>) => ({
                        tagName,
                        attribs: {
                          ...attribs,
                          class: "text-blue-600 hover:underline dark:text-blue-400",
                          rel: "noopener noreferrer",
                        },
                      }),
                    },
                  })
                }}
              />
              <div className="mt-6 pt-4 border-t flex justify-center">
                <GenerateGuideButton articleId={currentArticle.id} articleTitle={currentArticle.title} />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Chapter cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {chapters.map((c, idx) => (
          <Link key={c.id} href={`/chapters?chapterId=${idx + 1}`}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <BookOpen className="h-5 w-5 text-muted-foreground" />
                  {c.title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {c.progress} / {c.total} lessons
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-full bg-muted">
                    <div
                      className="h-2 rounded-full bg-primary transition-all"
                      style={{ width: `${c.total > 0 ? (c.progress / c.total) * 100 : 0}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium">
                    {c.total > 0 ? Math.round((c.progress / c.total) * 100) : 0}%
                  </span>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* External links */}
      <div className="text-sm text-muted-foreground flex items-center gap-2">
        <p>
          Learn more:{" "}
          <a
            href={`https://learn.microsoft.com/en-us/${article.path.relativeUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:underline dark:text-blue-400 flex items-center gap-1"
          >
            <ExternalLink className="h-3 w-3" />
            Microsoft Learn Article
          </a>
        </p>
      </div>
    </div>
  );
}
