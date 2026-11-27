// src\sync\sync-engine\sync-dispatcher.ts
import { SyncQueueRow } from "@/db/client/schema/sync-queue-schema";
import { syncHandlers } from "./sync-handler.registry";

export const syncDispatcher = {
  async dispatch(item: SyncQueueRow): Promise<void> {
    const handler = syncHandlers[item.entity];

    if (!handler) {
      throw new Error(`No sync handler registered for: ${item.entity}`);
    }

    await handler.handle(item);
  },
};