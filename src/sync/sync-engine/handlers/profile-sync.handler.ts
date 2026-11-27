// src\sync\sync-engine\handlers\profile-sync.handler.ts
import { authClient } from "@/lib/auth/auth-client";
import { clientEnv } from "@/env/client";
import type { SyncQueueRow } from "@/db/client/schema/sync-queue-schema";

const BASE_URL = clientEnv.EXPO_PUBLIC_API_URL;

export const profileSyncHandler = {
  async handle(item: SyncQueueRow): Promise<void> {
    const { operation, entityId, payload } = item;

    if (operation === "create" || operation === "update") {
      let profilePayload: Record<string, unknown>;

      try {
        profilePayload =
          typeof payload === "string"
            ? (JSON.parse(payload) as Record<string, unknown>)
            : ((payload ?? {}) as Record<string, unknown>);
      } catch {
        throw new Error(`Invalid profile sync payload for ${entityId}`);
      }

      const response = await authClient.$fetch(
        `${BASE_URL}/api/profile/onboarding`,
        {
          method: "POST",
          body: { ...profilePayload, id: entityId },
        }
      );

      if (response.error) {
        throw new Error(
          `Profile sync failed with status ${response.error.status}: ${response.error.message}`
        );
      }
      return;
    }

    throw new Error(`Unsupported operation [${operation}] for Profile.`);
  },
};
