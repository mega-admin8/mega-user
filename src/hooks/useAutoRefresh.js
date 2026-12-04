// src/hooks/useAutoRefresh.js
import { useEffect, useRef, useCallback } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

export default function useAutoRefresh(fetchFn, intervalMs = 20000) {
  const savedFetchRef = useRef(fetchFn);
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    savedFetchRef.current = fetchFn;
  }, [fetchFn]);

  useFocusEffect(
    useCallback(() => {
      // 1. Fetch immediately when screen gains focus
      savedFetchRef.current();

      // 2. Poll silently while screen stays focused & app is active
      const timer = setInterval(() => {
        if (appStateRef.current === "active") {
          savedFetchRef.current();
        }
      }, intervalMs);

      // 3. Refresh immediately when returning from background (e.g., after WhatsApp/UPI)
      const subscription = AppState.addEventListener("change", (nextState) => {
        if (
          appStateRef.current.match(/inactive|background/) &&
          nextState === "active"
        ) {
          savedFetchRef.current();
        }
        appStateRef.current = nextState;
      });

      return () => {
        clearInterval(timer);
        subscription.remove();
      };
    }, [intervalMs])
  );
}