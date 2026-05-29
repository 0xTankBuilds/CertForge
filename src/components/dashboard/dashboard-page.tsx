"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Target,
  Trophy,
  BarChart3,
  BookOpen,
  Flame,
  Coffee,
  Sun,
  Award,
  Rocket,
} from "lucide-react";
import Link from "next/link";
import { Achievements } from "@/components/dashboard/achievements";
import { useProfile } from "@/components/profiles/profile-provider";
import { useCert } from "@/components/cert/cert-provider";

interface DomainProgress {
  id: string;
  name: string;
  shortName: string;
  weight: number;
  chapterProgress: number;
  quizAccuracy: number;
  chaptersCompleted: number;
  totalChapters: number;
}

interface AnalyticsData {
  quizzesCompleted: number;
  totalQuestionsAttempted: number;
  totalCorrect: number;
  accuracy: number;
  chaptersCompleted: number;
  studyStreak: number;
  domainProgress: DomainProgress[];
}

interface AchievementsData {
  achievements: {
    id: string;
    name: string;
    description: string;
    icon: string;
    color: string;
    earned: boolean;
    progress: { current: number; max: number };
  }[];
  earnedCount: number;
  totalCount: number;
}

function getStreakInfo(streak: number, certCode?: string): { label: string; icon: typeof Flame; color: string } {
  if (streak === 0) return { label: "Start studying to begin a streak", icon: Coffee, color: "text-muted-foreground" };
  if (streak < 3) return { label: `${streak}-day streak — keep it up!`, icon: Sun, color: "text-amber-500" };
  if (streak < 7) return { label: `${streak}-day streak — on fire!`, icon: Flame, color: "text-orange-500" };
  if (streak < 14) return { label: `${streak}-day streak — unstoppable!`, icon: Award, color: "text-purple-500" };
  return { label: `${streak}-day streak — ${certCode?.toUpperCase() ?? "Cert"} ready!`, icon: Rocket, color: "text-green-500" };
}

export function DashboardPage() {
  const { profile } = useProfile();
  const { selectedCert } = useCert();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [achievements, setAchievements] = useState<AchievementsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const profileId = profile?.id ? `?profileId=${encodeURIComponent(profile.id)}` : "";
    Promise.all([
      fetch(`/api/analytics${profileId}`).then((r) => r.json()),
      fetch(`/api/achievements${profileId}`).then((r) => r.json()),
    ])
      .then(([analytics, achievementsData]) => {
        setData(analytics);
        setAchievements(achievementsData);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [profile?.id]);

  const readinessScore = data
    ? Math.min(100, Math.round(
        (data.accuracy * 0.4) +
        (Math.min(data.quizzesCompleted * 5, 25)) +
        (Math.min(data.chaptersCompleted * 10, 35))
      ))
    : 0;
  const streakInfo = getStreakInfo(data?.studyStreak ?? 0, selectedCert?.code);
  const StreakIcon = streakInfo.icon;

  const cards = [
    {
      label: "Overall Progress",
      value: `${readinessScore}%`,
      icon: Target,
      bg: "bg-blue-100 text-blue-700 dark:text-blue-400",
      extra: <Progress value={readinessScore} className="mt-4" />,
    },
    {
      label: "Study Streak",
      value: data ? `${data.studyStreak} day${data.studyStreak !== 1 ? "s" : ""}` : "...",
      icon: StreakIcon,
      bg: `bg-amber-100 ${streakInfo.color}`,
      extra: <p className="mt-4 text-xs text-muted-foreground">{streakInfo.label}</p>,
    },
    {
      label: "Quizzes Done",
      value: data ? `${data.quizzesCompleted}` : "...",
      icon: BarChart3,
      bg: "bg-green-100 text-green-700 dark:text-green-400",
      extra: data && data.accuracy > 0
        ? <p className="mt-4 text-xs text-muted-foreground">Avg score: {data.accuracy}%</p>
        : <p className="mt-4 text-xs text-muted-foreground">No quizzes taken yet</p>,
    },
    {
      label: "Readiness Score",
      value: `${readinessScore}/100`,
      icon: Trophy,
      bg: "bg-purple-100 text-purple-700 dark:text-purple-400",
      extra: (
        <Badge variant={readinessScore >= 50 ? "default" : "secondary"} className="mt-4">
          {readinessScore >= 75 ? "On Track" : readinessScore >= 50 ? "Building" : "Getting Started"}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          {selectedCert
            ? `Track your ${selectedCert.name} exam preparation progress`
            : "Track your certification exam preparation progress"}
        </p>
      </div>

      {/* Top stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card, i) => (
          <Card key={i} className="p-6">
            <div className="flex items-center gap-4">
              <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${card.bg}`}>
                <card.icon className="h-6 w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-muted-foreground">{card.label}</p>
                <p className="text-2xl font-bold truncate">{loading ? "..." : card.value}</p>
              </div>
            </div>
            {!loading && card.extra}
          </Card>
        ))}
      </div>

      {/* Main content */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Domain progress */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-xl">Domain Progress</CardTitle>
            <CardDescription>Track your progress across all exam domains</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {loading ? (
                <div className="space-y-4">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 animate-pulse">
                      <div className="h-4 bg-muted rounded sm:w-48" />
                      <div className="flex flex-1 items-center gap-3">
                        <div className="h-2 bg-muted rounded flex-1" />
                        <div className="w-10 h-4 bg-muted rounded shrink-0" />
                      </div>
                      <div className="h-5 w-20 bg-muted rounded sm:ml-2" />
                    </div>
                  ))}
                </div>
              ) : (data?.domainProgress ?? []).map((domain) => (
                <div key={domain.id} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                  <div className="text-sm font-medium sm:w-48 truncate">{domain.shortName}</div>
                  <div className="flex flex-1 items-center gap-3">
                    <Progress value={domain.chapterProgress} className="h-2 flex-1" />
                    <span className="w-10 text-right text-sm text-muted-foreground shrink-0">
                      {domain.chapterProgress}%
                    </span>
                  </div>
                  <Badge variant="outline" className="sm:ml-2 self-start sm:self-auto">
                    {domain.weight}% of exam
                  </Badge>
                </div>
              ))}
            </div>
            {!loading && data && data.domainProgress.length > 0 && (
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {data.domainProgress.map((d) => {
                  const composite = d.chapterProgress > 0 || d.quizAccuracy > 0
                    ? Math.round((d.chapterProgress + d.quizAccuracy) / 2)
                    : 0;
                  return (
                    <div key={d.id} className="text-center p-2 rounded-lg bg-muted/50">
                      <p className="text-xs text-muted-foreground truncate">{d.shortName}</p>
                      <p className="text-lg font-semibold">{composite}%</p>
                      <p className="text-[10px] text-muted-foreground">
                        {d.chaptersCompleted}/{d.totalChapters} chapters
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent quizzes */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Quiz Summary</CardTitle>
            <CardDescription>Your overall quiz performance</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : data && data.totalQuestionsAttempted > 0 ? (
              <div className="space-y-4">
                <div className="text-center py-4">
                  <div className="text-4xl font-bold text-primary">{data.accuracy}%</div>
                  <p className="text-sm text-muted-foreground mt-1">Overall Accuracy</p>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Correct</span>
                    <span className="font-medium text-green-600">{data.totalCorrect}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Incorrect</span>
                    <span className="font-medium text-red-600">{data.totalQuestionsAttempted - data.totalCorrect}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total</span>
                    <span className="font-medium">{data.totalQuestionsAttempted}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Chapters completed</span>
                    <span className="font-medium">{data.chaptersCompleted}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-sm text-muted-foreground text-center py-8">
                Complete some quizzes to see your performance here.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* CTA */}
      <Card className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
        <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6">
          <div>
            <h3 className="text-lg font-semibold">Continue Studying</h3>
            <p className="text-sm text-blue-100">
              {data && data.studyStreak > 0
                ? `Keep your ${data.studyStreak}-day streak going!`
                : "Start your study journey today!"}
            </p>
          </div>
          <Button variant="secondary" asChild className="shrink-0">
            <Link href="/chapters">
              <BookOpen className="mr-2 h-4 w-4" />
              Start Chapter
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Achievements */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Achievements</CardTitle>
          <CardDescription>Badges earned through your study journey</CardDescription>
        </CardHeader>
        <CardContent>
          <Achievements
            achievements={achievements?.achievements ?? []}
            earnedCount={achievements?.earnedCount ?? 0}
            totalCount={achievements?.totalCount ?? 0}
            loading={loading}
          />
        </CardContent>
      </Card>
    </div>
  );
}
