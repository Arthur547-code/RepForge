// src\sync\sync-engine\sync-handler.registry.ts
import { SyncQueueRow } from "@/db/client/schema/sync-queue-schema";
import { workoutSyncHandler } from "./handlers/workout-sync.handler";
import { profileSyncHandler } from "./handlers/profile-sync.handler";
import { sessionSyncHandler } from "./handlers/session-sync.handler";

export type SyncHandler = {
  handle(item: SyncQueueRow): Promise<void>;
};

export const syncHandlers: Record<string, SyncHandler> = {
  workout: workoutSyncHandler,
  profile: profileSyncHandler,
  workout_session: sessionSyncHandler,
};