"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookOpen, ChevronRight } from "lucide-react";
import { useCert } from "@/components/cert/cert-provider";
import { getDomains, getDomainArticles, getDomainChapters } from "@/lib/cert-data";

export function ChapterList() {
  const { selectedCert } = useCert();
  const certCode = selectedCert?.code ?? "az-104";
  const domains = getDomains(certCode);
  const domainArticlesMap = getDomainArticles(certCode);
  const domainChapters = getDomainChapters(certCode);

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Study Materials</h1>
        <p className="text-muted-foreground">
          {selectedCert
            ? `Browse all ${selectedCert.name} exam content organized by domain. Click an article to start studying.`
            : "Browse all exam content organized by domain. Click an article to start studying."}
        </p>
      </div>

      <div className="grid gap-4 md:gap-6">
        {domains.map((domain, domainIdx) => {
          const articles = domainArticlesMap[domain.id] ?? [];
          const chapterInfo = domainChapters[domainIdx];
          const examWeight = Math.round(domain.weight * 100);

          return (
            <Card key={domain.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">
                        Domain {domainIdx + 1}: {domain.name}
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        {chapterInfo?.total ?? articles.length} lessons · {examWeight}% of exam
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="secondary" className="w-fit text-xs">
                    {examWeight}% of exam
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">{domain.description}</p>

                <div className="space-y-1">
                  {articles.map((article) => (
                    <Link
                      key={article.id}
                      href={`/chapters?chapterId=${domainIdx + 1}&topic=${article.id}`}
                      className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm hover:bg-muted transition-colors group"
                    >
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-foreground transition-colors" />
                      <span className="group-hover:text-foreground transition-colors">{article.title}</span>
                    </Link>
                  ))}
                </div>

                <div className="mt-4 pt-3 border-t">
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/chapters?chapterId=${domainIdx + 1}`}>
                      Start Domain
                      <ChevronRight className="ml-1 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
