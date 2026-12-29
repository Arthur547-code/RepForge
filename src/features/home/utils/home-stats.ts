// src/features/home/utils/home-stats.ts

import { startOfWeek } from "date-fns";
import type { CompletedSessionSummary } from "@/features/active-workout/repositories/workout-session.repository";
import { formatDurationLabel } from "@/features/history/utils/format-history-copy";

export function getGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export interface HomeWeeklyStats {
  thisWeekCount: number;
  thisWeekSets: number;
  thisWeekDurationLabel: string;
  totalCount: number;
}

export function computeWeeklyStats(
  history: CompletedSessionSummary[],
  now: Date = new Date(),
): HomeWeeklyStats {
  const weekStart = startOfWeek(now, { weekStartsOn: 1 }).getTime();

  let thisWeekCount = 0;
  let thisWeekSets = 0;
  let thisWeekSeconds = 0;

  for (const session of history) {
    if (session.completedAt.getTime() >= weekStart) {
      thisWeekCount += 1;
      thisWeekSets += session.completedSetCount;
      thisWeekSeconds += session.durationSeconds;
    }
  }

  return {
    thisWeekCount,
    thisWeekSets,
    thisWeekDurationLabel:
      thisWeekSeconds > 0 ? formatDurationLabel(thisWeekSeconds) : "0m",
    totalCount: history.length,
  };
}
