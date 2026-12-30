// src/features/exercises/repositories/exercise.repository.ts
import { localDb } from "@/db/client";
import { exercises, LocalExercise } from "@/db/client/schema/exercise-schema";
import { asc, eq, sql } from "drizzle-orm";
import {
  expandSearchQueries,
  normalizeSearchText,
} from "../constants/exercise-aliases";

export interface ExerciseQueryFilters {
  search?: string;
  muscle?: string;
  limit: number;
  offset: number;
}

export const exerciseRepository = {
  async findMany({
    search = "",
    muscle = "all",
    limit,
    offset,
  }: ExerciseQueryFilters): Promise<LocalExercise[]> {
    const muscleFilter =
      muscle && muscle.toLowerCase() !== "all"
        ? eq(exercises.primaryMuscle, muscle.toLowerCase())
        : undefined;

    const tokenGroups = expandSearchQueries(search);

    if (tokenGroups.length === 0) {
      return localDb
        .select()
        .from(exercises)
        .where(muscleFilter)
        .orderBy(asc(exercises.name))
        .limit(limit)
        .offset(offset);
    }

    const candidates = await localDb
      .select()
      .from(exercises)
      .where(muscleFilter)
      .orderBy(asc(exercises.name));

    const matched = candidates.filter((exercise) => {
      const searchable = normalizeSearchText(
        `${exercise.name} ${exercise.primaryMuscle ?? ""} ${exercise.equipment ?? ""}`,
      );
      return tokenGroups.some((tokens) =>
        tokens.every((token) => searchable.includes(token)),
      );
    });

    return matched.slice(offset, offset + limit);
  },

  async findDistinctMuscles(): Promise<string[]> {
    const results = await localDb
      .selectDistinct({ primaryMuscle: exercises.primaryMuscle })
      .from(exercises)
      .where(sql`${exercises.primaryMuscle} IS NOT NULL`)
      .orderBy(asc(exercises.primaryMuscle));

    return results
      .map((r) => r.primaryMuscle)
      .filter((m): m is string => Boolean(m));
  },
};
