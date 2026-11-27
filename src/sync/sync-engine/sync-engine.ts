// src/sync/sync-engine.ts
import { authClient } from "@/lib/auth/auth-client";
import { syncQueueRepository } from "../queue/sync-queue.repository";
import { syncDispatcher } from "./sync-dispatcher";

export const syncEngine = {
  // Concurrency lock: do worker ek sath run na ho sakein
  isSyncing: false,
  // Why we are using it?: To manage the retry logic for failed sync operations
  retryTimer: null as ReturnType<typeof setTimeout> | null,
  // Why we are using it?: To keep track of the next retry time for failed sync operations
  retryTimerDueAt: null as number | null,

  /**
   * Main Worker Function
   * Isko aap network connect hone par, app launch par, ya local mutation ke baad call karenge.
   */
  async sync(): Promise<{ processed: number; errors: number }> {
    if (this.isSyncing) {
      return { processed: 0, errors: 0 };
    }

    this.isSyncing = true;
    let processed = 0;
    let errors = 0;

    try {
      // 1. Session verify karein (Agar user logged out hai toh sync pause)
      const session = await authClient.getSession();
      const userId = session?.data?.user?.id;

      if (!userId) {
        return { processed: 0, errors: 0 };
      }

      await syncQueueRepository.recoverStaleProcessing(userId);

      // 2. Loop tab tak chalayein jab tak pending items khatam na ho jayein
      while (true) {
        // Ek batch fetch karein (FIFO order me)
        const batch = await syncQueueRepository.getNextPendingBatch(userId, 10);

        if (batch.length === 0) {
          // Agar queue khali hai ya koi item abhi retry backoff me wait kar raha hai, toh next retry schedule karein
          const nextRetryAt = await syncQueueRepository.getNextPendingRetryAt(userId);
          if (nextRetryAt) this.scheduleRetry(nextRetryAt);
          break;
        }

        for (const item of batch) {
          // 3. Mark as processing (Lock this row)
          await syncQueueRepository.markProcessing(item.id);

          try {
            // 4. API ko dispatch karein
            await syncDispatcher.dispatch(item);

            // 5. Success -> Delete from queue
            await syncQueueRepository.markCompleted(item.id);
            processed++;
          } catch (error) {
            errors++;
            const errorMessage =
              error instanceof Error ? error.message : "Sync request failed";

            // 6. Failure -> Mark failed and calculate exponential backoff
            try {
              const nextRetryAt = await syncQueueRepository.markFailed(item, errorMessage);
              if (nextRetryAt) this.scheduleRetry(nextRetryAt);
            } catch (queueError) {
              console.warn("[SYNC_QUEUE_UPDATE_ERROR]", queueError);
            }

            // Continue independent mutations; this row has its own retry schedule.
          }
        }
      }
    } catch (error) {
      errors++;
      console.warn("[SYNC_ENGINE_ERROR]", error);
    } finally {
      // Lock release
      this.isSyncing = false;
    }

    return { processed, errors };
  },

  async retryFailed(): Promise<{ processed: number; errors: number }> {
    const session = await authClient.getSession();
    const userId = session?.data?.user?.id;
    if (userId) await syncQueueRepository.resetFailedItems(userId);
    return this.sync();
  },

  // explain this function: Ye function next retry ke liye timer set karta hai. Agar already ek timer set hai aur wo next retry se pehle due hai, toh naya timer set nahi karega. Agar koi existing timer hai, toh usko clear karke naya timer set karega. Timer ke expire hone par sync function call hoga.
  scheduleRetry(nextRetryAt: Date): void {
    const retryAt = nextRetryAt.getTime();

    if (
      this.retryTimer &&
      this.retryTimerDueAt !== null &&
      this.retryTimerDueAt <= retryAt
    ) {
      return;
    }

    if (this.retryTimer) clearTimeout(this.retryTimer);

    this.retryTimerDueAt = retryAt;

    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.retryTimerDueAt = null;
      this.sync().catch((error) => {
        console.warn("[SYNC_RETRY_ERROR]", error);
      });
    }, Math.max(0, retryAt - Date.now()));
  },
};
