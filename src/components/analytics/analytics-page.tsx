"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BookOpen, Target, Trophy, BarChart3 } from "lucide-react";

interface AnalyticsData {
  quizzesCompleted: number;
  totalQuestionsAttempted: number;
  totalCorrect: number;
  accuracy: number;
  chaptersCompleted: number;
}

export function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const stats = [
    {
      label: "Accuracy",
      value: data?.accuracy ?? 0,
      total: 100,
      icon: Target,
      color: "text-blue-600",
      suffix: "%",
    },
    {
      label: "Quizzes Completed",
      value: data?.quizzesCompleted ?? 0,
      total: null,
      icon: BookOpen,
      color: "text-green-600",
      suffix: "",
    },
    {
      label: "Questions Answered",
      value: data?.totalQuestionsAttempted ?? 0,
      total: null,
      icon: BarChart3,
      color: "text-purple-600",
      suffix: "",
    },
    {
      label: "Chapters Completed",
      value: data?.chaptersCompleted ?? 0,
      total: null,
      icon: Trophy,
      color: "text-amber-600",
      suffix: "",
    },
  ];

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Progress</h1>
        <p className="text-muted-foreground">Track your certification exam preparation</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {stat.label}
              </CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {loading ? "..." : `${stat.value}${stat.suffix}`}
              </div>
              {stat.total && (
                <Progress value={(stat.value / stat.total) * 100} className="mt-2" />
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {!loading && data && data.totalQuestionsAttempted > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Performance Summary</CardTitle>
            <CardDescription>
              {data.totalCorrect} correct out of {data.totalQuestionsAttempted} questions ({data.accuracy}%)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <Progress value={data.accuracy} className="h-3" />
              </div>
              <span className="text-sm font-medium">{data.accuracy}%</span>
            </div>
          </CardContent>
        </Card>
      )}

      {!loading && data && data.totalQuestionsAttempted === 0 && (
        <div className="text-sm text-muted-foreground">
          Complete some quizzes to see your progress analytics.
        </div>
      )}
    </div>
  );
}
