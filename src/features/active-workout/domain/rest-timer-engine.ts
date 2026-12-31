// src/features/active-workout/domain/rest-timer-engine.ts

import { Platform, Vibration } from "react-native";
import Constants from "expo-constants";
import * as Haptics from "expo-haptics";

export interface RestAlertPort {
  triggerCompletionFeedback(): Promise<void>;
  scheduleCompletionNotification(seconds: number): Promise<string | null>;
  cancelNotification(id: string): Promise<void>;
}

export interface RestTimerState {
  isRunning: boolean;
  isMinimized: boolean;
  remainingSeconds: number;
  totalSeconds: number;
  progress: number;
}

const REST_TIMER_CHANNEL_ID = "rest-timer";

class ExpoRestAlertAdapter implements RestAlertPort {
  private channelConfigured = false;
  private handlerConfigured = false;

  async triggerCompletionFeedback(): Promise<void> {
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // Fallback to basic vibration when haptics are unavailable.
    }
    Vibration.vibrate([0, 250, 150, 250]);
  }

  async scheduleCompletionNotification(seconds: number): Promise<string | null> {
    if (seconds <= 0) return null;
    // Android Expo Go SDK 57 does not bundle expo-notifications.
    if (Platform.OS === "android" && Boolean(Constants.expoGoConfig)) {
      return null;
    }

    try {
      const Notifications = await import("expo-notifications");

      if (!this.handlerConfigured) {
        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
          }),
        });
        this.handlerConfigured = true;
      }

      // Android 13+ requires at least one notification channel BEFORE requesting permission.
      if (
        Platform.OS === "android" &&
        !this.channelConfigured &&
        Notifications.setNotificationChannelAsync
      ) {
        await Notifications.setNotificationChannelAsync(REST_TIMER_CHANNEL_ID, {
          name: "Rest Timer",
          importance: Notifications.AndroidImportance.HIGH,
          sound: "default",
          enableVibrate: true,
          vibrationPattern: [0, 250, 150, 250],
        });
        this.channelConfigured = true;
      }

      const currentPermissions = await Notifications.getPermissionsAsync();
      let finalStatus = currentPermissions.status;
      if (finalStatus !== "granted") {
        const requested = await Notifications.requestPermissionsAsync();
        finalStatus = requested.status;
      }
      if (finalStatus !== "granted") {
        return null;
      }

      return await Notifications.scheduleNotificationAsync({
        content: {
          title: "Rest complete",
          body: "Time for your next set!",
          sound: "default",
          ...(Platform.OS === "android"
            ? { channelId: REST_TIMER_CHANNEL_ID }
            : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: Math.max(1, Math.ceil(seconds)),
        },
      });
    } catch {
      return null;
    }
  }

  async cancelNotification(id: string): Promise<void> {
    if (Platform.OS === "android" && Boolean(Constants.expoGoConfig)) {
      return;
    }

    try {
      const Notifications = await import("expo-notifications");
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // Ignore cancellation errors if notification already fired.
    }
  }
}

/**
 * Timestamp-based rest timer controller so countdowns stay accurate across
 * screen locks/backgrounding and coordinate vibration + local notifications.
 */
export class RestTimerEngine {
  private restEndsAt: number | null = null;
  private totalSeconds = 0;
  private isRunning = false;
  private isMinimized = false;
  private scheduledNotificationId: string | null = null;
  private readonly alerts: RestAlertPort;

  constructor(alerts: RestAlertPort = new ExpoRestAlertAdapter()) {
    this.alerts = alerts;
  }

  async start(seconds: number, now = Date.now()): Promise<void> {
    await this.clearScheduledNotification();

    const safeSeconds = Math.max(1, Math.round(seconds));
    this.totalSeconds = safeSeconds;
    this.restEndsAt = now + safeSeconds * 1000;
    this.isRunning = true;
    this.isMinimized = false;

    this.scheduledNotificationId =
      await this.alerts.scheduleCompletionNotification(safeSeconds);
  }

  async adjust(deltaSeconds: number, now = Date.now()): Promise<void> {
    if (!this.isRunning || this.restEndsAt === null) return;

    await this.clearScheduledNotification();

    const nextEndsAt = this.restEndsAt + deltaSeconds * 1000; // Converting to milliseconds
    const nextRemaining = Math.ceil((nextEndsAt - now) / 1000); // Converting to seconds

    if (nextRemaining <= 0) {
      await this.complete();
      return;
    }

    this.restEndsAt = nextEndsAt;
    if (nextRemaining > this.totalSeconds) {
      this.totalSeconds = nextRemaining;
    }

    this.scheduledNotificationId =
      await this.alerts.scheduleCompletionNotification(nextRemaining);
  }

  async skip(): Promise<void> {
    await this.clearScheduledNotification();
    this.reset();
  }

  minimize(): void {
    if (!this.isRunning) return;
    this.isMinimized = true;
  }

  expand(): void {
    if (!this.isRunning) return;
    this.isMinimized = false;
  }

  async checkCompletion(now = Date.now()): Promise<boolean> {
    if (!this.isRunning || this.restEndsAt === null) return false;
    if (now < this.restEndsAt) return false;

    const overdueMs = now - this.restEndsAt;
    if (overdueMs > 5000) {
      // Timer already finished while app was backgrounded; notification handled alert.
      this.scheduledNotificationId = null;
      this.reset();
      return true;
    }

    await this.complete();
    return true;
  }

  getRemainingSeconds(now = Date.now()): number {
    if (!this.isRunning || this.restEndsAt === null) return 0;
    return Math.max(0, Math.ceil((this.restEndsAt - now) / 1000)); // Converting to seconds
  }

  getState(now = Date.now()): RestTimerState {
    const remainingSeconds = this.getRemainingSeconds(now);
    const progress =
      this.isRunning && this.totalSeconds > 0
        ? Math.min(1, Math.max(0, remainingSeconds / this.totalSeconds))
        : 0;

    return {
      isRunning: this.isRunning,
      isMinimized: this.isMinimized,
      remainingSeconds,
      totalSeconds: this.totalSeconds,
      progress,
    };
  }

  private async complete(): Promise<void> {
    this.scheduledNotificationId = null;
    this.reset();
    await this.alerts.triggerCompletionFeedback();
  }

  private reset(): void {
    this.isRunning = false;
    this.isMinimized = false;
    this.restEndsAt = null;
    this.totalSeconds = 0;
  }

  private async clearScheduledNotification(): Promise<void> {
    if (!this.scheduledNotificationId) return;
    const id = this.scheduledNotificationId;
    this.scheduledNotificationId = null;
    await this.alerts.cancelNotification(id);
  }
}
