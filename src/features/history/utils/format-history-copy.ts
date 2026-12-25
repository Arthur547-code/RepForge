// src/features/history/utils/format-history-copy.ts

import { format } from "date-fns";
import type { ActiveWorkoutSessionState } from "@/features/active-workout/domain/active-workout-session";

export function formatDurationLabel(durationSeconds: number): string {
  const safe = Math.max(0, Math.round(durationSeconds)); // Ensure non-negative and rounded
  const minutes = Math.floor(safe / 60); // Convert seconds to minutes
  if (minutes < 1) return `${safe}s`;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60); // Convert minutes to hours
  const remMinutes = minutes % 60; // Remaining minutes after extracting hours
  return remMinutes > 0 ? `${hours}h ${remMinutes}m` : `${hours}h`;
}

/**
 * Formats a full completed workout session into a clean text log for clipboard copy.
 */
export function formatSessionForCopy(
  session: ActiveWorkoutSessionState,
): string {
  const dateLabel = format(
    session.completedAt ?? session.startedAt,
    "dd MMM yyyy",
  );
  const durationLabel = formatDurationLabel(session.durationSeconds ?? 0);
  const lines: string[] = [
    `${session.workoutNameSnapshot} — ${dateLabel} (${durationLabel})`,
    "",
  ];

  session.exercises.forEach((exercise, index) => {
    lines.push(`${index + 1}. ${exercise.exerciseNameSnapshot}`);
    const completedSets = exercise.sets.filter((set) => set.isCompleted);

    if (completedSets.length === 0) {
      lines.push("  No completed sets");
    } else {
      for (const set of completedSets) {
        lines.push(
          `  Set ${set.setNumber}: ${set.weight ?? 0}${session.weightUnit} × ${set.reps ?? 0}`,
        );
      }
    }

    if (exercise.notes?.trim()) {
      lines.push(`  Notes: ${exercise.notes.trim()}`);
    }
    lines.push("");
  });

  return lines.join("\n").trim();
}

/**
 * Formats all full completed workout sessions (exercises, sets, and notes) for clipboard copy.
 */
export function formatAllSessionsForCopy(
  sessions: ActiveWorkoutSessionState[],
): string {
  if (sessions.length === 0) return "No completed workouts yet.";

  const formattedSessions = sessions.map((session) =>
    formatSessionForCopy(session),
  );
  return [
    "RepForge Workout History",
    "",
    formattedSessions.join("\n\n---\n\n"),
  ].join("\n");
}
