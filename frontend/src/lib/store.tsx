"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createInitialAppState } from "@/lib/mock-data";
import type {
  AlarmPreferences,
  AppState,
  DoctorStatus,
  LanguageCode,
  NotificationPreferences,
  SessionUser,
} from "@/lib/types";

const STORAGE_KEY = "bhashacare-state-v1";

type ToastMessage = { id: number; text: string; tone?: "info" | "success" | "error" };

type StoreContextValue = {
  state: AppState;
  hydrated: boolean;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: "info" | "success" | "error") => void;
  dismissToast: () => void;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  setSession: (session: SessionUser | null) => void;
  setLanguage: (language: LanguageCode) => void;
  setActivePatient: (patientId: string) => void;
  setActiveDoctor: (doctorId: string) => void;
  setDoctorStatus: (doctorId: string, status: DoctorStatus) => void;
  updateAlarmPrefs: (prefs: Partial<AlarmPreferences>) => void;
  updateNotificationPrefs: (prefs: Partial<NotificationPreferences>) => void;
  resetDemoData: () => void;
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function BhashaCareProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => createInitialAppState());
  const [hydrated, setHydrated] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AppState>;
        setState(current => ({
          ...current,
          ...parsed,
          mockConfig: { ...current.mockConfig, ...(parsed.mockConfig ?? {}) },
        }));
      }
    } catch {
      // Ignore malformed storage and retain initial seed state
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }, [state, hydrated]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((text: string, tone: "info" | "success" | "error" = "info") => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const setSession = useCallback((session: SessionUser | null) => {
    setState(current => ({ ...current, session }));
  }, []);

  const setLanguage = useCallback((language: LanguageCode) => {
    setState(current => ({
      ...current,
      language,
      alarmPrefs: { ...current.alarmPrefs, language },
    }));
  }, []);

  const setActivePatient = useCallback((activePatientId: string) => {
    setState(current => ({ ...current, activePatientId }));
  }, []);

  const setActiveDoctor = useCallback((activeDoctorId: string) => {
    setState(current => ({ ...current, activeDoctorId }));
  }, []);

  const setDoctorStatus = useCallback((doctorId: string, status: DoctorStatus) => {
    setState(current => ({
      ...current,
      doctors: current.doctors.map(doc =>
        doc.id === doctorId
          ? {
              ...doc,
              status,
              waitMinutes: status === "available" ? 10 : status === "on-break" ? 25 : status === "off-duty" ? 0 : 30,
            }
          : doc,
      ),
    }));
  }, []);

  const updateAlarmPrefs = useCallback((prefs: Partial<AlarmPreferences>) => {
    setState(current => ({ ...current, alarmPrefs: { ...current.alarmPrefs, ...prefs } }));
  }, []);

  const updateNotificationPrefs = useCallback((prefs: Partial<NotificationPreferences>) => {
    setState(current => ({
      ...current,
      notificationPrefs: { ...current.notificationPrefs, ...prefs },
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialAppState();
    setState(current => ({ ...fresh, session: current.session }));
    showToast("Demo clinical records reset to defaults.", "info");
  }, [showToast]);

  return (
    <StoreContext.Provider
      value={{
        state,
        hydrated,
        toast,
        showToast,
        dismissToast,
        setState,
        setSession,
        setLanguage,
        setActivePatient,
        setActiveDoctor,
        setDoctorStatus,
        updateAlarmPrefs,
        updateNotificationPrefs,
        resetDemoData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useAppStore must be used inside BhashaCareProvider");
  return ctx;
}
