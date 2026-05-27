"use client";

import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";

export function QuizPage() {
  const router = useRouter();

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Practice Questions</h1>
        <p className="text-muted-foreground">Test your knowledge with AZ-104 exam-style questions</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileText className="h-5 w-5 text-muted-foreground" />
              Quick Quiz
            </CardTitle>
            <CardDescription>Practice with a random set of questions</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => router.push("/quiz/session?type=comprehensive")}>
              Start Quiz
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileText className="h-5 w-5 text-muted-foreground" />
              Chapter Practice
            </CardTitle>
            <CardDescription>Focus on specific topics</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => router.push("/quiz/chapters")}>
              Select Chapter
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
