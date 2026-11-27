// src\sync\sync-trigger.ts
import NetInfo from "@react-native-community/netinfo";
import { syncEngine } from "./sync-engine/sync-engine";

export const syncTrigger = {
  async requestSync() {
    try {
      const network = await NetInfo.fetch();
      if (!network.isConnected || network.isInternetReachable === false) {
        return;
      }

      syncEngine.sync().catch((error) => {
        console.warn("Sync trigger failed:", error);
      });
    } catch (error) {
      console.warn("Sync trigger network check failed:", error);
    }
  },
};
