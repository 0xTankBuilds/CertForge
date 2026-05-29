import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen, ArrowLeft } from "lucide-react";
import { getRawDb } from "@/db/drizzle";
import { getArticles } from "@/lib/cert-data";

interface DomainRow {
  id: string;
  name: string;
  weight: number;
  microsoft_learn_module_id: string;
}

export default async function QuizChaptersPage(props: {
  searchParams: Promise<{ certId?: string }>;
}) {
  const searchParams = await props.searchParams;
  const certId = searchParams.certId || "az-104";
  const db = await getRawDb();

  let domains: DomainRow[] = [];
  try {
    const stmt = db.prepare("SELECT id, name, weight, microsoft_learn_module_id FROM exam_domains ORDER BY microsoft_learn_module_id ASC");
    while (stmt.step()) {
      domains.push(stmt.getAsObject() as unknown as DomainRow);
    }
    stmt.free();
  } catch {
    // Table may not exist yet
  }

  // Fallback if no domains in DB — use cert articles for display
  const articles = getArticles(certId);
  const hasDomains = domains.length > 0;

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6 max-w-4xl mx-auto">
      <div>
        <Link href="/quiz" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2">
          <ArrowLeft className="h-4 w-4" />
          Back to Quiz
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Chapter Practice</h1>
        <p className="text-muted-foreground">Select a domain to practice with topic-specific questions</p>
      </div>

      <div className="grid gap-4">
        {hasDomains ? domains.map((domain, idx) => {
          const domainArticles = articles.filter((a) => a.domainId === domain.microsoft_learn_module_id);
          const examWeight = Math.round((domain.weight || 0));

          return (
            <Card key={domain.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="text-base md:text-lg">
                        Domain {idx + 1}: {domain.name.replace(/^Domain \d+: /, "")}
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        {domainArticles.length} articles · {examWeight}% of exam
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="secondary" className="shrink-0 text-xs">
                    {examWeight}%
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">{domain.name}</p>
                <Button asChild>
                  <Link href={`/quiz/session?type=chapter&domainId=${domain.id}`}>
                    Start Practice
                  </Link>
                </Button>
              </CardContent>
            </Card>
          );
        }) : (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              <p>No domains found. Run the seed script first.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
