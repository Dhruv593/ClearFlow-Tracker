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
  NewRecurringBillInput,
  NewTransactionInput,
  RecurringBill,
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
  recurringBills: RecurringBill[];
  selectedMonth: MonthKey;
  loadingCategories: boolean;
  loadingTransactions: boolean;
  loadingBills: boolean;
  dataError: string | null;
  seeding: boolean;
  editingTransaction: Transaction | null;
  transactionsCategoryFilter: string;
  budgetsTab: 'categories' | 'bills';
  setEditingTransaction: (tx: Transaction | null) => void;
  setTransactionsCategoryFilter: (categoryId: string) => void;
  setBudgetsTab: (tab: 'categories' | 'bills') => void;
  setSelectedMonth: (month: MonthKey) => void;
  setDateFormat: (format: DateFormatOption) => void;
  stepMonth: (delta: number) => void;
  signInWithGoogle: () => Promise<AuthUser>;
  signOut: () => Promise<void>;
  updateProfile: (input: UpdateUserProfileInput) => Promise<UserProfile>;
  updateMonthlyInitialSaving: (amount: number | null) => Promise<void>;
  addTransaction: (input: NewTransactionInput) => Promise<Transaction>;
  updateTransaction: (id: string, input: NewTransactionInput) => Promise<Transaction>;
  deleteTransaction: (id: string) => Promise<void>;
  updateCategoryLimit: (categoryId: string, newLimit: number) => Promise<void>;
  addCategory: (name: string, limit: number, icon: BudgetIconName) => Promise<BudgetCategory>;
  deleteCategory: (categoryId: string) => Promise<void>;
  addRecurringBill: (input: NewRecurringBillInput) => Promise<RecurringBill>;
  updateRecurringBill: (id: string, input: NewRecurringBillInput) => Promise<RecurringBill>;
  deleteRecurringBill: (id: string) => Promise<void>;
  logRecurringBill: (bill: RecurringBill) => Promise<void>;
  loadStarterWorkspace: () => Promise<void>;
  exportAccountBackup: () => Promise<void>;
  deleteAllData: () => Promise<void>;
  deleteAccount: () => Promise<void>;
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
  const [recurringBills, setRecurringBills] = useState<RecurringBill[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<MonthKey>(() => getCurrentMonthKey());
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [loadingBills, setLoadingBills] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [dateFormat, setDateFormatState] = useState<DateFormatOption>(() => getStoredDateFormat());
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [transactionsCategoryFilter, setTransactionsCategoryFilter] = useState<string>('all');
  const [budgetsTab, setBudgetsTab] = useState<'categories' | 'bills'>('categories');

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
        setRecurringBills([]);
        setLoadingCategories(false);
        setLoadingTransactions(false);
        setLoadingBills(false);
        setDataError(null);
        setEditingTransaction(null);
        setTransactionsCategoryFilter('all');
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

  // Live subscription to user's recurring monthly bills
  useEffect(() => {
    if (!authReady || !uid || !profile) return;
    setLoadingBills(true);
    const unsubscribe = financeBackend.recurringBills.subscribeAll(
      uid,
      (rows) => {
        setRecurringBills(rows);
        setLoadingBills(false);
      },
      (error) => {
        setDataError(extractErrorMessage(error));
        setLoadingBills(false);
      }
    );
    return unsubscribe;
  }, [authReady, uid, profile?.uid]);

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

  const updateMonthlyInitialSaving = useCallback(
    async (amount: number | null) => {
      if (!uid) throw new Error('You must be signed in to update your saving reserve.');
      setDataError(null);
      const clean = amount !== null && amount > 0 ? Math.round(amount * 100) / 100 : null;
      await financeBackend.profiles.updateMonthlyInitialSaving(uid, clean);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              monthlyInitialSaving: clean ?? undefined,
            }
          : prev
      );
      showAlert({
        tone: 'success',
        title: clean ? 'Initial saving updated' : 'Initial saving cleared',
        description: clean
          ? `${formatCurrency(clean, false, currency)} set aside each month`
          : 'Your full income is counted as spendable.',
      });
    },
    [uid, currency, showAlert]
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

  const updateTransaction = useCallback(
    async (id: string, input: NewTransactionInput) => {
      if (!uid) throw new Error('You must be signed in to update a transaction.');
      setDataError(null);
      const updated = await financeBackend.transactions.update(uid, id, input);
      setSelectedMonth(updated.month);
      setEditingTransaction(null);
      showAlert({
        tone: 'success',
        title: 'Transaction updated',
        description: `${updated.merchant} · ${formatCurrency(updated.amount, true, currency)}`,
      });
      return updated;
    },
    [uid, currency, showAlert]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      if (!uid) return;
      setDataError(null);
      const existingTx = transactions.find((t) => t.id === id);
      try {
        await financeBackend.transactions.remove(uid, id);
        if (editingTransaction?.id === id) {
          setEditingTransaction(null);
        }
        showAlert({
          tone: 'info',
          title: 'Transaction deleted',
          description: existingTx
            ? `${existingTx.merchant} removed`
            : 'Entry removed from ledger',
          durationMs: 5500,
          action: existingTx
            ? {
                label: 'Undo',
                onClick: async () => {
                  try {
                    const restored = await financeBackend.transactions.create(uid, {
                      type: existingTx.type,
                      merchant: existingTx.merchant,
                      categoryId: existingTx.categoryId,
                      categoryLabel: existingTx.categoryLabel,
                      amount: existingTx.amount,
                      date: existingTx.date,
                      note: existingTx.note,
                      paymentMethod: existingTx.paymentMethod,
                    });
                    setSelectedMonth(restored.month);
                    showAlert({
                      tone: 'success',
                      title: 'Transaction restored',
                      description: `${restored.merchant} · ${formatCurrency(restored.amount, true, currency)}`,
                    });
                  } catch (restoreErr) {
                    const message = extractErrorMessage(restoreErr);
                    setDataError(message);
                    showAlert({
                      tone: 'error',
                      title: 'Could not restore',
                      description: message,
                    });
                  }
                },
              }
            : undefined,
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
    [uid, transactions, editingTransaction?.id, currency, showAlert]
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

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      if (!uid) return;
      setDataError(null);
      const existing = categories.find((c) => c.id === categoryId);
      try {
        await financeBackend.categories.remove(uid, categoryId);
        if (transactionsCategoryFilter === categoryId) {
          setTransactionsCategoryFilter('all');
        }
        showAlert({
          tone: 'info',
          title: 'Category deleted',
          description: existing ? `${existing.name} removed` : 'Category removed',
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
    [uid, categories, transactionsCategoryFilter, showAlert]
  );

  const addRecurringBill = useCallback(
    async (input: NewRecurringBillInput) => {
      if (!uid) throw new Error('You must be signed in to add a recurring bill.');
      setDataError(null);
      const created = await financeBackend.recurringBills.create(uid, input);
      showAlert({
        tone: 'success',
        title: created.isEmi
          ? 'EMI schedule saved'
          : created.type === 'income'
          ? 'Recurring income saved'
          : 'Recurring bill saved',
        description: `${created.name} · ${formatCurrency(created.amount, true, currency)}`,
      });
      return created;
    },
    [uid, currency, showAlert]
  );

  const updateRecurringBill = useCallback(
    async (id: string, input: NewRecurringBillInput) => {
      if (!uid) throw new Error('You must be signed in to update a recurring bill.');
      setDataError(null);
      const updated = await financeBackend.recurringBills.update(uid, id, input);
      showAlert({
        tone: 'success',
        title: 'Recurring entry updated',
        description: `${updated.name} · ${formatCurrency(updated.amount, true, currency)}`,
      });
      return updated;
    },
    [uid, currency, showAlert]
  );

  const deleteRecurringBill = useCallback(
    async (id: string) => {
      if (!uid) return;
      setDataError(null);
      const existing = recurringBills.find((b) => b.id === id);
      try {
        await financeBackend.recurringBills.remove(uid, id);
        showAlert({
          tone: 'info',
          title: 'Recurring entry removed',
          description: existing ? existing.name : 'Template deleted',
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
    [uid, recurringBills, showAlert]
  );

  const logRecurringBill = useCallback(
    async (bill: RecurringBill) => {
      if (!uid) return;
      setDataError(null);
      try {
        const [yStr, mStr] = selectedMonth.split('-');
        const year = Number(yStr) || new Date().getFullYear();
        const monthNum = Number(mStr) || new Date().getMonth() + 1;
        const lastDay = new Date(year, monthNum, 0).getDate();
        const clampedDay = Math.min(Math.max(1, bill.dueDay), lastDay);
        const date = `${selectedMonth}-${String(clampedDay).padStart(2, '0')}`;

        const nextPaidCount = bill.isEmi
          ? bill.totalInstallments !== undefined
            ? Math.min(bill.totalInstallments, (bill.paidInstallments ?? 0) + 1)
            : Math.min(600, (bill.paidInstallments ?? 0) + 1)
          : undefined;

        await financeBackend.transactions.create(uid, {
          type: bill.type,
          merchant: bill.name,
          categoryId: bill.categoryId,
          categoryLabel: bill.categoryLabel,
          amount: bill.amount,
          date,
          note:
            bill.isEmi && nextPaidCount !== undefined && bill.totalInstallments !== undefined
              ? `EMI installment ${nextPaidCount}/${bill.totalInstallments}`
              : bill.isEmi && nextPaidCount !== undefined
              ? `EMI installment #${nextPaidCount}`
              : bill.isEmi
              ? 'Monthly EMI installment'
              : 'Recurring monthly entry',
          paymentMethod: bill.paymentMethod,
        });
        await financeBackend.recurringBills.markLoggedForMonth(
          uid,
          bill.id,
          selectedMonth,
          nextPaidCount
        );

        const isCompletedEmi =
          bill.isEmi &&
          bill.totalInstallments !== undefined &&
          nextPaidCount !== undefined &&
          nextPaidCount >= bill.totalInstallments;

        showAlert({
          tone: 'success',
          title: isCompletedEmi
            ? 'Final EMI paid'
            : bill.isEmi
            ? 'EMI marked paid'
            : bill.type === 'income'
            ? 'Income logged'
            : 'Bill marked paid',
          description:
            bill.isEmi && nextPaidCount !== undefined && bill.totalInstallments !== undefined
              ? `${bill.name} · ${nextPaidCount}/${bill.totalInstallments} paid`
              : bill.isEmi && nextPaidCount !== undefined
              ? `${bill.name} · ${nextPaidCount} paid`
              : `${bill.name} · ${formatCurrency(bill.amount, true, currency)}`,
        });
      } catch (err) {
        const message = extractErrorMessage(err);
        setDataError(message);
        showAlert({
          tone: 'error',
          title: 'Could not log entry',
          description: message,
        });
      }
    },
    [uid, selectedMonth, currency, showAlert]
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

  const exportAccountBackup = useCallback(async () => {
    if (!uid) throw new Error('You must be signed in to export your backup.');
    const [allCategories, allTransactions, allBills] = await Promise.all([
      financeBackend.categories.listAll(uid),
      financeBackend.transactions.listAll(uid),
      financeBackend.recurringBills.listAll(uid),
    ]);

    let themePreference = 'light';
    try {
      themePreference = window.localStorage.getItem('clearflow_theme') || 'light';
    } catch {
      // Ignore storage access errors
    }

    const backup = {
      app: 'Clearflow',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      profile: profile
        ? {
            displayName: profile.displayName,
            email: profile.email,
            currency: profile.currency,
            phone: profile.phone ?? null,
            country: profile.country ?? null,
            occupation: profile.occupation ?? null,
            bio: profile.bio ?? null,
            monthlyIncomeGoal: profile.monthlyIncomeGoal ?? null,
            monthlyInitialSaving: profile.monthlyInitialSaving ?? null,
            createdAt: profile.createdAt ?? null,
          }
        : null,
      preferences: {
        dateFormat,
        theme: themePreference,
      },
      categories: allCategories.map(({ ownerId: _ownerId, ...rest }) => rest),
      transactions: allTransactions.map(({ ownerId: _ownerId, ...rest }) => rest),
      recurringBills: allBills.map(({ ownerId: _ownerId, ...rest }) => rest),
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const today = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clearflow-backup-${today}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showAlert({
      tone: 'success',
      title: 'Backup exported',
      description: `${allTransactions.length} entries, ${allCategories.length} categories, ${allBills.length} bills`,
    });
  }, [uid, profile, dateFormat, showAlert]);

  const deleteAllData = useCallback(async () => {
    if (!uid) throw new Error('You must be signed in to delete your data.');
    setDataError(null);
    await financeBackend.deleteAllUserData(uid, false);
    setTransactions([]);
    setCategories([]);
    setRecurringBills([]);
    setEditingTransaction(null);
    setTransactionsCategoryFilter('all');
    try {
      window.localStorage.removeItem(`clearflow_ai_chat_${uid}`);
    } catch {
      // Ignore storage errors
    }
    showAlert({
      tone: 'success',
      title: 'All data deleted',
      description: 'Your transactions, budgets, and recurring bills were cleared.',
    });
  }, [uid, showAlert]);

  const deleteAccount = useCallback(async () => {
    if (!uid) throw new Error('You must be signed in to delete your account.');
    setDataError(null);
    // Re-authenticate FIRST so cancelling the Google prompt never leaves deleted data behind.
    await financeBackend.auth.reauthenticateWithGoogle();
    await financeBackend.deleteAllUserData(uid, true);
    try {
      window.localStorage.removeItem(`clearflow_ai_chat_${uid}`);
    } catch {
      // Ignore storage errors
    }
    await financeBackend.auth.deleteCurrentUser();
    showAlert({
      tone: 'info',
      title: 'Account deleted',
      description: 'Your account and saved data have been removed.',
    });
  }, [uid, showAlert]);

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
      recurringBills,
      selectedMonth,
      loadingCategories,
      loadingTransactions,
      loadingBills,
      dataError,
      seeding,
      editingTransaction,
      transactionsCategoryFilter,
      budgetsTab,
      setEditingTransaction,
      setTransactionsCategoryFilter,
      setBudgetsTab,
      setSelectedMonth,
      setDateFormat,
      stepMonth,
      signInWithGoogle,
      signOut,
      updateProfile,
      updateMonthlyInitialSaving,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      updateCategoryLimit,
      addCategory,
      deleteCategory,
      addRecurringBill,
      updateRecurringBill,
      deleteRecurringBill,
      logRecurringBill,
      loadStarterWorkspace,
      exportAccountBackup,
      deleteAllData,
      deleteAccount,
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
      recurringBills,
      selectedMonth,
      loadingCategories,
      loadingTransactions,
      loadingBills,
      dataError,
      seeding,
      editingTransaction,
      transactionsCategoryFilter,
      budgetsTab,
      setDateFormat,
      stepMonth,
      signInWithGoogle,
      signOut,
      updateProfile,
      updateMonthlyInitialSaving,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      updateCategoryLimit,
      addCategory,
      deleteCategory,
      addRecurringBill,
      updateRecurringBill,
      deleteRecurringBill,
      logRecurringBill,
      loadStarterWorkspace,
      exportAccountBackup,
      deleteAllData,
      deleteAccount,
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
