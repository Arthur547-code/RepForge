// src/features/app/services/app-initialization.service.ts

import { inArray } from "drizzle-orm";
import { localDb } from "@/db/client";
import { exercises } from "@/db/client/schema/exercise-schema";
import { exerciseService } from "@/features/exercises/services/exercise.service";

const REQUIRED_CUSTOM_EXERCISE_IDS = [
  "repforge-chest-focused-dips",
  "repforge-single-arm-cable-pushdown",
  "repforge-landmine-lat-row",
  "repforge-landmine-v-handle-row",
];

export const appInitializationService = {
  async initialize() {
    const existingRequired = await localDb
      .select({ sourceId: exercises.sourceId })
      .from(exercises)
      .where(inArray(exercises.sourceId, REQUIRED_CUSTOM_EXERCISE_IDS));

    if (existingRequired.length === REQUIRED_CUSTOM_EXERCISE_IDS.length) {
      return;
    }

    await exerciseService.syncExercisesToLocal();
  },
};
