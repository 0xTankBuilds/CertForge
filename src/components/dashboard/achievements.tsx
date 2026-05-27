"use client";

import { Progress } from "@/components/ui/progress";
import * as LucideIcons from "lucide-react";

interface AchievementProgress {
  current: number;
  max: number;
}

interface AchievementData {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  earned: boolean;
  progress: AchievementProgress;
}

interface AchievementsProps {
  achievements: AchievementData[];
  earnedCount: number;
  totalCount: number;
  loading?: boolean;
}

const colorClasses: Record<string, { bg: string; text: string; ring: string }> = {
  blue: {
    bg: "bg-blue-100 dark:bg-blue-900/30",
    text: "text-blue-600 dark:text-blue-400",
    ring: "ring-blue-500/30",
  },
  yellow: {
    bg: "bg-yellow-100 dark:bg-yellow-900/30",
    text: "text-yellow-600 dark:text-yellow-400",
    ring: "ring-yellow-500/30",
  },
  orange: {
    bg: "bg-orange-100 dark:bg-orange-900/30",
    text: "text-orange-600 dark:text-orange-400",
    ring: "ring-orange-500/30",
  },
  purple: {
    bg: "bg-purple-100 dark:bg-purple-900/30",
    text: "text-purple-600 dark:text-purple-400",
    ring: "ring-purple-500/30",
  },
  green: {
    bg: "bg-green-100 dark:bg-green-900/30",
    text: "text-green-600 dark:text-green-400",
    ring: "ring-green-500/30",
  },
  indigo: {
    bg: "bg-indigo-100 dark:bg-indigo-900/30",
    text: "text-indigo-600 dark:text-indigo-400",
    ring: "ring-indigo-500/30",
  },
  teal: {
    bg: "bg-teal-100 dark:bg-teal-900/30",
    text: "text-teal-600 dark:text-teal-400",
    ring: "ring-teal-500/30",
  },
  amber: {
    bg: "bg-amber-100 dark:bg-amber-900/30",
    text: "text-amber-600 dark:text-amber-400",
    ring: "ring-amber-500/30",
  },
  emerald: {
    bg: "bg-emerald-100 dark:bg-emerald-900/30",
    text: "text-emerald-600 dark:text-emerald-400",
    ring: "ring-emerald-500/30",
  },
};

function getColorClass(color: string) {
  return colorClasses[color] ?? colorClasses.blue;
}

function AchievementBadge({ achievement }: { achievement: AchievementData }) {
  const colors = getColorClass(achievement.color);
  const IconComponent = achievement.icon
    ? (LucideIcons[achievement.icon as keyof typeof LucideIcons] as
        | React.ComponentType<{ className?: string }>
        | undefined)
    : undefined;

  const progressPct =
    achievement.progress.max > 0
      ? Math.round((Math.min(achievement.progress.current, achievement.progress.max) / achievement.progress.max) * 100)
      : 0;
  const isComplete = achievement.progress.current >= achievement.progress.max;

  return (
    <div
      className={`relative flex flex-col items-center gap-2 rounded-lg border p-4 text-center transition-all ${
        achievement.earned
          ? "bg-card shadow-sm"
          : "bg-muted/30 opacity-50"
      }`}
    >
      {/* Icon */}
      <div
        className={`flex h-12 w-12 items-center justify-center rounded-full ${
          achievement.earned ? colors.bg : "bg-muted"
        } ${achievement.earned ? colors.text : "text-muted-foreground"}`}
      >
        {IconComponent ? (
          <IconComponent className="h-6 w-6" />
        ) : (
          <LucideIcons.Trophy className="h-6 w-6" />
        )}
      </div>

      {/* Earned check */}
      {achievement.earned && (
        <div className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-green-500">
          <LucideIcons.Check className="h-3 w-3 text-white" />
        </div>
      )}

      {/* Name & description */}
      <div className="min-w-0">
        <p className="text-sm font-medium truncate">{achievement.name}</p>
        <p className="text-xs text-muted-foreground truncate">{achievement.description}</p>
      </div>

      {/* Progress */}
      {achievement.progress.max > 1 && (
        <div className="w-full space-y-1">
          <Progress value={progressPct} className="h-1.5" />
          <p className="text-[10px] text-muted-foreground">
            {achievement.progress.current}/{achievement.progress.max}
          </p>
        </div>
      )}
    </div>
  );
}

function SkeletonBadge() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border p-4 animate-pulse">
      <div className="h-12 w-12 rounded-full bg-muted" />
      <div className="h-4 w-20 bg-muted rounded" />
      <div className="h-3 w-28 bg-muted rounded" />
      <div className="w-full h-1.5 bg-muted rounded mt-2" />
    </div>
  );
}

export function Achievements({ achievements, earnedCount, totalCount, loading }: AchievementsProps) {
  return (
    <div className="space-y-4">
      {loading ? (
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <SkeletonBadge key={i} />
          ))}
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground text-center sm:text-left">
            {earnedCount}/{totalCount} achievements earned
          </p>
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {achievements.map((a) => (
              <AchievementBadge key={a.id} achievement={a} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
