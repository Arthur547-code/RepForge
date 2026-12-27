// src\features\profile\service\profile.service.ts
import * as Crypto from "expo-crypto";
import { and, desc, eq } from "drizzle-orm";
import { localDb } from "@/db/client";
import { profiles } from "@/db/client/schema/profile-schema";
import { syncQueue } from "@/db/client/schema/sync-queue-schema";
import { ProfileInput, profileSchema } from "../schema/profile.schema";
import { authClient } from "@/lib/auth/auth-client";
import { clientEnv } from "@/env/client";
import { syncQueueRepository } from "@/sync/queue/sync-queue.repository";
import { ServerProfileResponse } from "../types/profile.type";
import { syncTrigger } from "@/sync/sync-trigger";

const BASE_URL = clientEnv.EXPO_PUBLIC_API_URL;

export const profileService = {
  async getStoredUserId(): Promise<string | null> {
    const result = await localDb
      .select({ userId: profiles.userId })
      .from(profiles)
      .orderBy(desc(profiles.updatedAt))
      .limit(1);

    return result[0]?.userId ?? null;
  },

  async getByUserId(userId: string) {
    const result = await localDb
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);
    return result[0] ?? null;
  },

  async completeOnboarding(userId: string, data: ProfileInput) {
    const existingProfile = await this.getByUserId(userId);
    const profileId = Crypto.randomUUID();
    const now = new Date();

    console.log("completeOnboarding Method Started.");

    try {
      // 🚀 ड्रिजल ट्रांजैक्शन ब्लॉक की शुरुआत
      const resultProfile = await localDb.transaction(async (tx) => {
        // 1. Local SQLite Persistence (Single Atomic Query)
        // 🟢 ध्यान दें: यहाँ localDb की जगह 'tx' का उपयोग किया है
        const localProfile = await tx
          .insert(profiles)
          .values({
            id: profileId,
            userId,
            ...data,
            onboardingCompletedAt: now,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: profiles.userId,
            set: {
              ...data,
              onboardingCompletedAt: now,
              updatedAt: now,
            },
          })
          .returning()
          .get();

        console.log(`Saved to Local Db __ ${localProfile}`);

        // 2. Put into Persistent SQLite Sync Queue
        // 🟢 ध्यान दें: यहाँ हमने पैरामीटर में 'tx' को पास कर दिया है
        await syncQueueRepository.enqueue(
          {
            userId,
            entity: "profile",
            operation: existingProfile ? "update" : "create",
            entityId: localProfile.id,
            payload: {
              id: localProfile.id,
              gender: data.gender,
              experienceLevel: data.experienceLevel,
              trainingGoal: data.trainingGoal,
              weightUnit: data.weightUnit,
            },
          },
          tx,
        ); // 👈 'tx' यहाँ पास किया गया है

        console.log(`Send to syncQueueRepository.enqueue.`);

        // ट्रांजैक्शन के अंत में प्रोफाइल डेटा वापस भेजें
        return localProfile;
      });

      // 3. Fire-and-forget: Sync Engine ko kick karein
      // Agar internet hai toh turant chala jayega, nahi hai toh queue me safe rahega
      // ⚡ इसे ट्रांजैक्शन ब्लॉक से बाहर रखा गया है क्योंकि सिंक इंजन का काम डेटाबेस में लिखने के बाद का है
      syncTrigger.requestSync();

      console.log(`syncEngine.sync() started.`);

      return resultProfile;
    } catch (error) {
      // 🛑 अगर 1 या 2 नंबर स्टेप में कोई भी एरर आता है, तो ड्रिजल सब कुछ रोलबैक कर देगा
      console.error(
        "completeOnboarding failed! Transaction rolled back:",
        error,
      );
      throw error;
    }
  },

  async updateProfile(userId: string, patch: Partial<ProfileInput>) {
    const existing = await this.getByUserId(userId);
    if (!existing) {
      throw new Error("Profile not found");
    }

    const validated = profileSchema.parse({
      gender: patch.gender ?? existing.gender,
      experienceLevel: patch.experienceLevel ?? existing.experienceLevel,
      trainingGoal: patch.trainingGoal ?? existing.trainingGoal,
      weightUnit: patch.weightUnit ?? existing.weightUnit,
    });

    const now = new Date();

    const updatedProfile = await localDb.transaction(async (tx) => {
      const updated = await tx
        .update(profiles)
        .set({
          ...validated,
          updatedAt: now,
        })
        .where(eq(profiles.userId, userId))
        .returning()
        .get();

      await syncQueueRepository.enqueue(
        {
          userId,
          entity: "profile",
          operation: "update",
          entityId: existing.id,
          payload: {
            id: existing.id,
            ...validated,
          },
        },
        tx,
      );

      return updated;
    });

    syncTrigger.requestSync();
    return updatedProfile;
  },

  async rehydrateProfileFromServer() {
    try {
      const response = await authClient.$fetch<ServerProfileResponse>(
        `${BASE_URL}/api/profile`,
      );

      if (response?.data?.profile) {
        const p = response.data.profile;

        // Protect unsynced local profile changes from being overwritten by stale server data
        const [unsyncedProfile] = await localDb
          .select({ id: syncQueue.id })
          .from(syncQueue)
          .where(
            and(
              eq(syncQueue.userId, p.userId),
              eq(syncQueue.entity, "profile"),
            ),
          )
          .limit(1);

        if (unsyncedProfile) {
          return null;
        }

        const formattedProfile = {
          ...p,
          onboardingCompletedAt: p.onboardingCompletedAt
            ? new Date(p.onboardingCompletedAt)
            : null,
          createdAt: new Date(p.createdAt),
          updatedAt: new Date(p.updatedAt),
        };

        console.log(formattedProfile);

        await localDb
          .insert(profiles)
          .values(formattedProfile)
          .onConflictDoUpdate({
            target: profiles.userId,
            set: formattedProfile,
          });

        console.log("Profile Rehydrated.");

        return formattedProfile;
      }
    } catch (e) {
      console.warn("Profile rehydration failed or offline:", e);
    }
    return null;
  },
};
