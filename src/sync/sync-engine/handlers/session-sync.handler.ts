// src/sync/sync-engine/handlers/session-sync.handler.ts

import type { SyncQueueRow } from "@/db/client/schema/sync-queue-schema";
import { clientEnv } from "@/env/client";
import { workoutSessionRepository } from "@/features/active-workout/repositories/workout-session.repository";
import { authClient } from "@/lib/auth/auth-client";
import type { SyncHandler } from "../sync-handler.registry";

const BASE_URL = clientEnv.EXPO_PUBLIC_API_URL;

/**
 * Sync handler for completed/updated workout sessions.
 */
export class SessionSyncHandler implements SyncHandler {
  async handle(item: SyncQueueRow): Promise<void> {
    const session = await workoutSessionRepository.getSessionById(item.entityId);
    if (!session) {
      throw new Error(
        `Workout session ${item.entityId} was not found locally while syncing`,
      );
    }

    const response = await authClient.$fetch(`${BASE_URL}/api/sessions`, {
      method: "POST",
      body: session.toSyncPayload(),
    });

    if (response.error) {
      throw new Error(
        `Workout session sync failed with status ${response.error.status}: ${response.error.message}`,
      );
    }
  }
}

export const sessionSyncHandler = new SessionSyncHandler();
