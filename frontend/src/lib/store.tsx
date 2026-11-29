"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, setStoredAuthToken } from "@/lib/api";
import { createInitialAppState } from "@/lib/mock-data";
import type {
  AlarmPreferences,
  AppState,
  DoctorProfile,
  DoctorStatus,
  LanguageCode,
  NotificationPreferences,
  SessionUser,
} from "@/lib/types";

type ToastMessage = { id: number; text: string; tone?: "info" | "success" | "error" };

type WorkspaceResponse = Omit<AppState, "mockConfig">;

type StoreContextValue = {
  state: AppState;
  hydrated: boolean;
  demoMode: boolean;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: "info" | "success" | "error") => void;
  dismissToast: () => void;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  setSession: (session: SessionUser | null, token?: string | null) => void;
  syncWorkspace: () => Promise<void>;
  signOut: () => Promise<void>;
  setLanguage: (language: LanguageCode) => void;
  setActivePatient: (patientId: string) => void;
  setActiveDoctor: (doctorId: string) => void;
  setDoctorStatus: (doctorId: string, status: DoctorStatus) => void;
  updateAlarmPrefs: (prefs: Partial<AlarmPreferences>) => void;
  updateNotificationPrefs: (prefs: Partial<NotificationPreferences>) => void;
  resetDemoData: () => Promise<void>;
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function BhashaCareProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => createInitialAppState());
  const [hydrated, setHydrated] = useState(false);
  const [demoMode, setDemoMode] = useState(true);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: "info" | "success" | "error" = "info") => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const applyWorkspace = useCallback((workspace: WorkspaceResponse) => {
    setState(current => ({
      ...current,
      ...workspace,
      mockConfig: current.mockConfig,
    }));
  }, []);

  const syncWorkspace = useCallback(async () => {
    const workspace = await apiFetch<WorkspaceResponse>("/api/workspace");
    applyWorkspace(workspace);
  }, [applyWorkspace]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const me = await apiFetch<{ user: SessionUser | null; demoMode?: boolean }>("/api/auth/me");
        if (!active) return;
        if (typeof me.demoMode === "boolean") {
          setDemoMode(me.demoMode);
        }
        if (me.user) {
          const workspace = await apiFetch<WorkspaceResponse>("/api/workspace");
          if (!active) return;
          applyWorkspace(workspace);
        } else {
          setStoredAuthToken(null);
          setState(current => ({ ...current, session: null }));
        }
      } catch {
        // Backend unreachable or unauthenticated; remain in signed-out state until login
        if (active) {
          setState(current => ({ ...current, session: null }));
        }
      } finally {
        if (active) setHydrated(true);
      }
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, [applyWorkspace]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const setSession = useCallback((session: SessionUser | null, token?: string | null) => {
    if (token !== undefined) {
      setStoredAuthToken(token);
    } else if (!session) {
      setStoredAuthToken(null);
    }
    setState(current => ({ ...current, session }));
  }, []);

  const signOut = useCallback(async () => {
    try {
      await apiFetch<{ ok: boolean }>("/api/auth/signout", { method: "POST" });
    } catch {
      // Proceed with local sign-out even if request fails
    }
    setStoredAuthToken(null);
    setState(() => ({ ...createInitialAppState(), session: null }));
  }, []);

  const persistPreferences = useCallback(
    (payload: Record<string, unknown>) => {
      if (!state.session) return;
      void apiFetch("/api/preferences", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }).catch(() => {
        // Ignore transient preference sync errors
      });
    },
    [state.session],
  );

  const setLanguage = useCallback(
    (language: LanguageCode) => {
      setState(current => ({
        ...current,
        language,
        alarmPrefs: { ...current.alarmPrefs, language },
      }));
      persistPreferences({ language });
    },
    [persistPreferences],
  );

  const setActivePatient = useCallback(
    (activePatientId: string) => {
      setState(current => ({ ...current, activePatientId }));
      persistPreferences({ activePatientId });
    },
    [persistPreferences],
  );

  const setActiveDoctor = useCallback(
    (activeDoctorId: string) => {
      setState(current => ({ ...current, activeDoctorId }));
      persistPreferences({ activeDoctorId });
    },
    [persistPreferences],
  );

  const setDoctorStatus = useCallback(
    (doctorId: string, status: DoctorStatus) => {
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

      void apiFetch<{ doctor: DoctorProfile }>(`/api/doctors/${encodeURIComponent(doctorId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      })
        .then(res => {
          if (res.doctor) {
            setState(current => ({
              ...current,
              doctors: current.doctors.map(d => (d.id === doctorId ? res.doctor : d)),
            }));
          }
        })
        .catch(err => {
          showToast(err instanceof Error ? err.message : "Could not update doctor status.", "error");
        });
    },
    [showToast],
  );

  const updateAlarmPrefs = useCallback(
    (prefs: Partial<AlarmPreferences>) => {
      setState(current => ({ ...current, alarmPrefs: { ...current.alarmPrefs, ...prefs } }));
      persistPreferences({ alarmPrefs: prefs });
    },
    [persistPreferences],
  );

  const updateNotificationPrefs = useCallback(
    (prefs: Partial<NotificationPreferences>) => {
      setState(current => ({
        ...current,
        notificationPrefs: { ...current.notificationPrefs, ...prefs },
      }));
      persistPreferences({ notificationPrefs: prefs });
    },
    [persistPreferences],
  );

  const resetDemoData = useCallback(async () => {
    try {
      const workspace = await apiFetch<WorkspaceResponse>("/api/demo/reset", { method: "POST" });
      applyWorkspace(workspace);
      showToast("Demo clinical records reset to defaults.", "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not reset demo data.", "error");
    }
  }, [applyWorkspace, showToast]);

  return (
    <StoreContext.Provider
      value={{
        state,
        hydrated,
        demoMode,
        toast,
        showToast,
        dismissToast,
        setState,
        setSession,
        syncWorkspace,
        signOut,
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
