// src/features/history/services/history.service.ts

import NetInfo from "@react-native-community/netinfo";
import { z } from "zod";
import { clientEnv } from "@/env/client";
import { workoutSessionSyncSchema } from "@/features/active-workout/schema/active-workout.schema";
import { authClient } from "@/lib/auth/auth-client";
import { syncEngine } from "@/sync/sync-engine/sync-engine";
import { historyRepository } from "../repositories/history.repository";

const BASE_URL = clientEnv.EXPO_PUBLIC_API_URL;

const historyApiResponseSchema = z.object({
  sessions: z.array(workoutSessionSyncSchema),
});

export const historyService = {
  async rehydrateHistoryFromServer(userId: string): Promise<boolean> {
    if (!userId) return false;

    const netState = await NetInfo.fetch();
    if (!netState.isConnected || netState.isInternetReachable === false) {
      return false;
    }

    // Push pending local mutations before pulling server truth
    await syncEngine.sync();

    const response = await authClient.$fetch<{ sessions: unknown[] }>(
      `${BASE_URL}/api/sessions`,
      { method: "GET" },
    );

    if (response.error || !response.data) {
      return false;
    }

    const parsed = historyApiResponseSchema.safeParse(response.data);
    if (!parsed.success) {
      console.warn("[HISTORY_REHYDRATE_PARSE_ERROR]", parsed.error.message);
      return false;
    }

    await historyRepository.rehydrateCompletedSessions(
      userId,
      parsed.data.sessions,
    );
    return true;
  },
};
