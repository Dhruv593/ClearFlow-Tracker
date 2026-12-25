import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { financeBackend } from '../services/backend';
import {
  AuthUser,
  BudgetCategory,
  BudgetIconName,
  CurrencyCode,
  DateFormatOption,
  MonthKey,
  NewTransactionInput,
  Transaction,
  UpdateUserProfileInput,
  UserProfile,
} from '../types/finance';
import {
  formatCurrency,
  getCurrentMonthKey,
  getStoredDateFormat,
  shiftMonthKey,
  storeDateFormat,
} from '../utils/format';
import { useNotchAlert } from './NotificationContext';

interface FinanceContextValue {
  authReady: boolean;
  user: AuthUser | null;
  profile: UserProfile | null;
  currency: CurrencyCode;
  dateFormat: DateFormatOption;
  transactions: Transaction[];
  categories: BudgetCategory[];
  selectedMonth: MonthKey;
  loadingCategories: boolean;
  loadingTransactions: boolean;
  dataError: string | null;
  seeding: boolean;
  setSelectedMonth: (month: MonthKey) => void;
  setDateFormat: (format: DateFormatOption) => void;
  stepMonth: (delta: number) => void;
  signInWithGoogle: () => Promise<AuthUser>;
  signOut: () => Promise<void>;
  updateProfile: (input: UpdateUserProfileInput) => Promise<UserProfile>;
  addTransaction: (input: NewTransactionInput) => Promise<Transaction>;
  deleteTransaction: (id: string) => Promise<void>;
  updateCategoryLimit: (categoryId: string, newLimit: number) => Promise<void>;
  addCategory: (name: string, limit: number, icon: BudgetIconName) => Promise<BudgetCategory>;
  loadStarterWorkspace: () => Promise<void>;
  getCategorySpent: (categoryId: string) => number;
  clearError: () => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function extractErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  let msg = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed && typeof parsed.error === 'string') msg = parsed.error;
  } catch {
    // Plain error message
  }
  if (msg.toLowerCase().includes('the client is offline')) {
    return 'You appear to be offline. Please check your internet connection and try again.';
  }
  return msg;
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const { showAlert } = useNotchAlert();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<MonthKey>(() => getCurrentMonthKey());
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [dateFormat, setDateFormatState] = useState<DateFormatOption>(() => getStoredDateFormat());

  const setDateFormat = useCallback((next: DateFormatOption) => {
    setDateFormatState(next);
    storeDateFormat(next);
  }, []);

  const currency: CurrencyCode = profile?.currency ?? 'INR';

  // Subscribe to provider-agnostic auth state
  useEffect(() => {
    const unsubscribe = financeBackend.auth.subscribe((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setCategories([]);
        setTransactions([]);
        setLoadingCategories(false);
        setLoadingTransactions(false);
        setDataError(null);
      }
    });
    return unsubscribe;
  }, []);

  // Ensure user profile exists once signed in, and retry automatically if connection returns
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;

    const runEnsure = () => {
      financeBackend.profiles
        .ensureProfile(user)
        .then((ensured) => {
          if (active) {
            setProfile(ensured);
            setDataError(null);
          }
        })
        .catch((error) => {
          if (active) setDataError(extractErrorMessage(error));
        });
    };

    runEnsure();

    const onOnline = () => {
      if (active) runEnsure();
    };
    window.addEventListener('online', onOnline);

    return () => {
      active = false;
      window.removeEventListener('online', onOnline);
    };
  }, [authReady, user]);

  // Live subscription to user's budget categories (only after profile is ensured)
  useEffect(() => {
    if (!authReady || !uid || !profile) return;
    setLoadingCategories(true);
    const unsubscribe = financeBackend.categories.subscribeAll(
      uid,
      (rows) => {
        setCategories(rows);
        setLoadingCategories(false);
      },
      (error) => {
        setDataError(extractErrorMessage(error));
        setLoadingCategories(false);
      }
    );
    return unsubscribe;
  }, [authReady, uid, profile?.uid]);

  // Live subscription to selected month's transactions (bounded, indexed by month)
  useEffect(() => {
    if (!authReady || !uid || !profile) return;
    setLoadingTransactions(true);
    const unsubscribe = financeBackend.transactions.subscribeByMonth(
      uid,
      selectedMonth,
      (rows) => {
        setTransactions(rows);
        setLoadingTransactions(false);
      },
      (error) => {
        setDataError(extractErrorMessage(error));
        setLoadingTransactions(false);
      }
    );
    return unsubscribe;
  }, [authReady, uid, profile?.uid, selectedMonth]);

  const stepMonth = useCallback((delta: number) => {
    setSelectedMonth((prev) => shiftMonthKey(prev, delta));
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setDataError(null);
    const signedInUser = await financeBackend.auth.signInWithGoogle();
    showAlert({
      tone: 'success',
      title: 'Signed in',
      description: `Welcome back, ${signedInUser.displayName}`,
    });
    return signedInUser;
  }, [showAlert]);

  const signOut = useCallback(async () => {
    setDataError(null);
    await financeBackend.auth.signOut();
    showAlert({
      tone: 'info',
      title: 'Signed out',
      description: 'Your session has ended safely.',
    });
  }, [showAlert]);

  const updateProfile = useCallback(
    async (input: UpdateUserProfileInput) => {
      if (!uid) throw new Error('You must be signed in to update your profile.');
      setDataError(null);
      const updated = await financeBackend.profiles.updateProfile(uid, input);
      setProfile(updated);
      showAlert({
        tone: 'success',
        title: 'Profile updated',
        description: `Preferences saved (${updated.currency})`,
      });
      return updated;
    },
    [uid, showAlert]
  );

  const addTransaction = useCallback(
    async (input: NewTransactionInput) => {
      if (!uid || !user) throw new Error('You must be signed in to add a transaction.');
      setDataError(null);
      if (!profile) {
        try {
          const ensured = await financeBackend.profiles.ensureProfile(user);
          setProfile(ensured);
        } catch (err) {
          throw new Error(extractErrorMessage(err));
        }
      }
      const saved = await financeBackend.transactions.create(uid, input);
      setSelectedMonth(saved.month);
      showAlert({
        tone: 'success',
        title: saved.type === 'income' ? 'Income added' : 'Expense added',
        description: `${saved.merchant} · ${formatCurrency(saved.amount, true, currency)}`,
      });
      return saved;
    },
    [uid, user, profile, currency, showAlert]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      if (!uid) return;
      setDataError(null);
      const existingTx = transactions.find((t) => t.id === id);
      try {
        await financeBackend.transactions.remove(uid, id);
        showAlert({
          tone: 'info',
          title: 'Transaction deleted',
          description: existingTx
            ? `${existingTx.merchant} removed`
            : 'Entry removed from ledger',
        });
      } catch (err) {
        const message = extractErrorMessage(err);
        setDataError(message);
        showAlert({
          tone: 'error',
          title: 'Delete failed',
          description: message,
        });
      }
    },
    [uid, transactions, showAlert]
  );

  const updateCategoryLimit = useCallback(
    async (categoryId: string, newLimit: number) => {
      if (!uid) return;
      setDataError(null);
      await financeBackend.categories.updateLimit(uid, categoryId, newLimit);
      const cat = categories.find((c) => c.id === categoryId);
      showAlert({
        tone: 'success',
        title: 'Budget limit updated',
        description: `${cat?.name ?? 'Category'} · ${formatCurrency(newLimit, false, currency)}`,
      });
    },
    [uid, categories, currency, showAlert]
  );

  const addCategory = useCallback(
    async (name: string, limit: number, icon: BudgetIconName) => {
      if (!uid) throw new Error('You must be signed in to add a category.');
      setDataError(null);
      const created = await financeBackend.categories.create(
        uid,
        { name, limit, icon },
        categories.length
      );
      showAlert({
        tone: 'success',
        title: 'Category added',
        description: `${created.name} · ${formatCurrency(created.limit, false, currency)}`,
      });
      return created;
    },
    [uid, categories.length, currency, showAlert]
  );

  const loadStarterWorkspace = useCallback(async () => {
    if (!uid || seeding) return;
    setSeeding(true);
    setDataError(null);
    try {
      await financeBackend.seedStarterWorkspace(uid, selectedMonth);
      setProfile((prev) => (prev ? { ...prev, seededSampleData: true } : prev));
      showAlert({
        tone: 'success',
        title: 'Starter data loaded',
        description: '6 categories and 4 sample transactions added.',
      });
    } catch (error) {
      const msg = extractErrorMessage(error);
      setDataError(msg);
      showAlert({
        tone: 'error',
        title: 'Could not load starter data',
        description: msg,
      });
    } finally {
      setSeeding(false);
    }
  }, [uid, seeding, selectedMonth, showAlert]);

  const getCategorySpent = useCallback(
    (categoryId: string) =>
      transactions
        .filter((t) => t.type === 'expense' && t.categoryId === categoryId)
        .reduce((acc, t) => acc + t.amount, 0),
    [transactions]
  );

  const clearError = useCallback(() => setDataError(null), []);

  const value = useMemo<FinanceContextValue>(
    () => ({
      authReady,
      user,
      profile,
      currency,
      dateFormat,
      transactions,
      categories,
      selectedMonth,
      loadingCategories,
      loadingTransactions,
      dataError,
      seeding,
      setSelectedMonth,
      setDateFormat,
      stepMonth,
      signInWithGoogle,
      signOut,
      updateProfile,
      addTransaction,
      deleteTransaction,
      updateCategoryLimit,
      addCategory,
      loadStarterWorkspace,
      getCategorySpent,
      clearError,
    }),
    [
      authReady,
      user,
      profile,
      currency,
      dateFormat,
      transactions,
      categories,
      selectedMonth,
      loadingCategories,
      loadingTransactions,
      dataError,
      seeding,
      setDateFormat,
      stepMonth,
      signInWithGoogle,
      signOut,
      updateProfile,
      addTransaction,
      deleteTransaction,
      updateCategoryLimit,
      addCategory,
      loadStarterWorkspace,
      getCategorySpent,
      clearError,
    ]
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used inside FinanceProvider');
  }
  return ctx;
}
