import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

export type NotchAlertTone = 'success' | 'error' | 'info';

export interface NotchAlertAction {
  label: string;
  onClick: () => void | Promise<void>;
}

export interface NotchAlertPayload {
  id: number;
  tone: NotchAlertTone;
  title: string;
  description?: string;
  action?: NotchAlertAction;
  durationMs: number;
}

interface ShowAlertInput {
  tone: NotchAlertTone;
  title: string;
  description?: string;
  action?: NotchAlertAction;
  durationMs?: number;
}

interface NotificationContextValue {
  alert: NotchAlertPayload | null;
  exiting: boolean;
  paused: boolean;
  showAlert: (input: ShowAlertInput) => void;
  dismissAlert: () => void;
  pauseAlert: () => void;
  resumeAlert: () => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [alert, setAlert] = useState<NotchAlertPayload | null>(null);
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);
  const seqRef = useRef(0);
  const activeAlertRef = useRef<NotchAlertPayload | null>(null);
  const queuedAlertRef = useRef<ShowAlertInput | null>(null);
  const exitingRef = useRef(false);
  const pausedRef = useRef(false);
  const startedAtRef = useRef<number>(0);
  const remainingMsRef = useRef<number>(0);
  const dismissTimerRef = useRef<number | null>(null);
  const cleanupTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
  }, []);

  const showAlertRef = useRef<((input: ShowAlertInput) => void) | null>(null);

  const dismissAlert = useCallback(() => {
    if (exitingRef.current || !activeAlertRef.current) return;
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    exitingRef.current = true;
    pausedRef.current = false;
    setPaused(false);
    setExiting(true);
    cleanupTimerRef.current = window.setTimeout(() => {
      cleanupTimerRef.current = null;
      exitingRef.current = false;
      activeAlertRef.current = null;
      setExiting(false);
      const next = queuedAlertRef.current;
      if (next && showAlertRef.current) {
        queuedAlertRef.current = null;
        showAlertRef.current(next);
      } else {
        setAlert(null);
      }
    }, 220);
  }, []);

  const scheduleDismiss = useCallback(
    (ms: number) => {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
      }
      remainingMsRef.current = ms;
      startedAtRef.current = Date.now();
      dismissTimerRef.current = window.setTimeout(() => {
        dismissTimerRef.current = null;
        dismissAlert();
      }, ms);
    },
    [dismissAlert]
  );

  const showAlert = useCallback(
    ({ tone, title, description, action, durationMs }: ShowAlertInput) => {
      const current = activeAlertRef.current;
      // Do not silently wipe out an active error alert with a lower-priority notice
      if (current && current.tone === 'error' && tone !== 'error' && !exitingRef.current) {
        queuedAlertRef.current = { tone, title, description, action, durationMs };
        return;
      }

      clearTimers();
      exitingRef.current = false;
      pausedRef.current = false;
      setPaused(false);
      const id = ++seqRef.current;
      const ms = durationMs ?? (tone === 'error' ? 5600 : action ? 5200 : 3200);
      const payload: NotchAlertPayload = { id, tone, title, description, action, durationMs: ms };
      activeAlertRef.current = payload;
      setExiting(false);
      setAlert(payload);
      scheduleDismiss(ms);
    },
    [clearTimers, scheduleDismiss]
  );

  useEffect(() => {
    showAlertRef.current = showAlert;
  }, [showAlert]);

  const pauseAlert = useCallback(() => {
    if (!activeAlertRef.current || exitingRef.current || pausedRef.current) return;
    pausedRef.current = true;
    setPaused(true);
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    const elapsed = Date.now() - startedAtRef.current;
    remainingMsRef.current = Math.max(800, remainingMsRef.current - elapsed);
  }, []);

  const resumeAlert = useCallback(() => {
    if (!activeAlertRef.current || exitingRef.current || !pausedRef.current) return;
    pausedRef.current = false;
    setPaused(false);
    scheduleDismiss(Math.max(800, remainingMsRef.current));
  }, [scheduleDismiss]);

  useEffect(() => clearTimers, [clearTimers]);

  const value = useMemo<NotificationContextValue>(
    () => ({ alert, exiting, paused, showAlert, dismissAlert, pauseAlert, resumeAlert }),
    [alert, exiting, paused, showAlert, dismissAlert, pauseAlert, resumeAlert]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotchAlert() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotchAlert must be used inside NotificationProvider');
  }
  return ctx;
}
