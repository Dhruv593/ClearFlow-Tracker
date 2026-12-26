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
  showAlert: (input: ShowAlertInput) => void;
  dismissAlert: () => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [alert, setAlert] = useState<NotchAlertPayload | null>(null);
  const [exiting, setExiting] = useState(false);
  const seqRef = useRef(0);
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

  const dismissAlert = useCallback(() => {
    clearTimers();
    setExiting(true);
    cleanupTimerRef.current = window.setTimeout(() => {
      setAlert(null);
      setExiting(false);
      cleanupTimerRef.current = null;
    }, 220);
  }, [clearTimers]);

  const showAlert = useCallback(
    ({ tone, title, description, action, durationMs }: ShowAlertInput) => {
      clearTimers();
      const id = ++seqRef.current;
      const ms = durationMs ?? (tone === 'error' ? 4600 : action ? 5200 : 3200);
      setExiting(false);
      setAlert({ id, tone, title, description, action, durationMs: ms });
      dismissTimerRef.current = window.setTimeout(() => {
        dismissAlert();
      }, ms);
    },
    [clearTimers, dismissAlert]
  );

  useEffect(() => clearTimers, [clearTimers]);

  const value = useMemo<NotificationContextValue>(
    () => ({ alert, exiting, showAlert, dismissAlert }),
    [alert, exiting, showAlert, dismissAlert]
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
