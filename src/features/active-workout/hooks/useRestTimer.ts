// src/features/active-workout/hooks/useRestTimer.ts

import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import {
  RestTimerEngine,
  type RestTimerState,
} from "../domain/rest-timer-engine";

export function formatRestSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function useRestTimer() {
  const [engine] = useState(() => new RestTimerEngine());
  const [state, setState] = useState<RestTimerState>(() => engine.getState());

  const syncState = useCallback(async () => {
    await engine.checkCompletion();
    setState(engine.getState());
  }, [engine]);

  useEffect(() => {
    if (!state.isRunning) return;

    const interval = setInterval(() => {
      void syncState();
    }, 1000);

    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void syncState();
      }
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [state.isRunning, syncState]);

  const start = useCallback(
    async (seconds: number) => {
      await engine.start(seconds);
      setState(engine.getState());
    },
    [engine],
  );

  const adjust = useCallback(
    async (deltaSeconds: number) => {
      await engine.adjust(deltaSeconds);
      setState(engine.getState());
    },
    [engine],
  );

  const skip = useCallback(async () => {
    await engine.skip();
    setState(engine.getState());
  }, [engine]);

  const minimize = useCallback(() => {
    engine.minimize();
    setState(engine.getState());
  }, [engine]);

  const expand = useCallback(() => {
    engine.expand();
    setState(engine.getState());
  }, [engine]);

  return {
    ...state,
    formattedTime: formatRestSeconds(state.remainingSeconds),
    start,
    adjust,
    skip,
    minimize,
    expand,
  };
}
