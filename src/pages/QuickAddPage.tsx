import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { CategoryIcon } from '../components/CategoryIcon';
import { InlineQuickCategory } from '../components/InlineQuickCategory';
import { useFinance } from '../context/FinanceContext';
import { useNotchAlert } from '../context/NotificationContext';
import { INCOME_SOURCES } from '../data/seedData';
import {
  ALLOWED_PAYMENT_METHODS,
  assertValidDate,
  filterNumericDraft,
  isAllowedNumericKey,
  parseStrictAmount,
  PAYMENT_METHOD_META,
  sanitizeSafeText,
  VALIDATION_LIMITS,
} from '../domain/validation';
import { financeBackend } from '../services/backend';
import {
  BudgetCategory,
  CategoryIconName,
  PaymentMethod,
  RoutePath,
  Transaction,
  TransactionType,
} from '../types/finance';
import {
  formatCurrency,
  getCurrencySymbol,
  getDefaultDateForMonth,
  getTodayIso,
  getYesterdayIso,
  shiftMonthKey,
} from '../utils/format';

interface QuickAddPageProps {
  initialType: TransactionType;
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

const FALLBACK_EXPENSE_OPTION: { id: string; label: string; icon: CategoryIconName } = {
  id: 'general',
  label: 'General',
  icon: 'category',
};

type FieldErrors = Partial<Record<'amount' | 'merchant' | 'date' | 'note', string>>;

export function QuickAddPage({ initialType, onNavigate }: QuickAddPageProps) {
  const {
    user,
    categories,
    transactions,
    selectedMonth,
    currency,
    editingTransaction,
    setEditingTransaction,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addCategory,
  } = useFinance();
  const { showAlert } = useNotchAlert();

  const isEditing = Boolean(editingTransaction);
  const amountInputRef = useRef<HTMLInputElement>(null);
  const pendingCategoryIdRef = useRef<string | null>(null);

  const [type, setType] = useState<TransactionType>(() =>
    editingTransaction ? editingTransaction.type : initialType
  );
  const [amount, setAmount] = useState<string>(() =>
    editingTransaction ? String(editingTransaction.amount) : ''
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(() => {
    if (editingTransaction) return editingTransaction.categoryId;
    return initialType === 'income'
      ? INCOME_SOURCES[0].id
      : categories[0]?.id ?? FALLBACK_EXPENSE_OPTION.id;
  });
  const [merchant, setMerchant] = useState<string>(() =>
    editingTransaction ? editingTransaction.merchant : ''
  );
  const [note, setNote] = useState<string>(() =>
    editingTransaction?.note ? editingTransaction.note : ''
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>(() =>
    editingTransaction?.paymentMethod ?? ''
  );
  const [date, setDate] = useState<string>(() =>
    editingTransaction ? editingTransaction.date : getDefaultDateForMonth(selectedMonth)
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [localCategories, setLocalCategories] = useState<BudgetCategory[]>([]);
  const [priorMonthTx, setPriorMonthTx] = useState<Transaction[]>([]);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const mergedCategories = useMemo(() => {
    if (localCategories.length === 0) return categories;
    const seen = new Set(categories.map((c) => c.id));
    const extras = localCategories.filter((c) => !seen.has(c.id));
    return extras.length > 0 ? [...categories, ...extras] : categories;
  }, [categories, localCategories]);

  useEffect(() => {
    if (localCategories.length === 0) return;
    const ids = new Set(categories.map((c) => c.id));
    if (localCategories.some((c) => ids.has(c.id))) {
      setLocalCategories((prev) => prev.filter((c) => !ids.has(c.id)));
    }
  }, [categories, localCategories]);

  useEffect(() => {
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(String(editingTransaction.amount));
      setSelectedCategoryId(editingTransaction.categoryId);
      setMerchant(editingTransaction.merchant);
      setNote(editingTransaction.note ?? '');
      setPaymentMethod(editingTransaction.paymentMethod ?? '');
      setDate(editingTransaction.date);
      setFieldErrors({});
      setFormError(null);
      return;
    }

    setType(initialType);
    setAmount('');
    setMerchant('');
    setNote('');
    setPaymentMethod('');
    setDate(getDefaultDateForMonth(selectedMonth));
    setFieldErrors({});
    setFormError(null);
    if (initialType === 'income') {
      setSelectedCategoryId(INCOME_SOURCES[0].id);
    } else {
      setSelectedCategoryId(categories[0]?.id ?? FALLBACK_EXPENSE_OPTION.id);
    }
  }, [editingTransaction, initialType, selectedMonth]);

  // Ensure a valid default expense category if categories arrive after mount in create mode
  useEffect(() => {
    if (isEditing || type !== 'expense' || mergedCategories.length === 0) return;
    if (pendingCategoryIdRef.current) {
      if (categories.some((c) => c.id === pendingCategoryIdRef.current)) {
        pendingCategoryIdRef.current = null;
      } else {
        return;
      }
    }
    if (!mergedCategories.some((c) => c.id === selectedCategoryId)) {
      setSelectedCategoryId(mergedCategories[0].id);
    }
  }, [categories, mergedCategories, isEditing, type, selectedCategoryId]);

  const switchType = (nextType: TransactionType) => {
    if (nextType === type) return;
    setType(nextType);
    setFieldErrors({});
    setFormError(null);
    if (nextType === 'expense') {
      setSelectedCategoryId(mergedCategories[0]?.id ?? FALLBACK_EXPENSE_OPTION.id);
    } else {
      setSelectedCategoryId(INCOME_SOURCES[0].id);
    }
  };

  const expenseOptions =
    mergedCategories.length > 0
      ? mergedCategories.map((c) => ({ id: c.id, label: c.name, icon: c.icon as CategoryIconName }))
      : [FALLBACK_EXPENSE_OPTION];

  const options =
    type === 'income'
      ? INCOME_SOURCES.map((s) => ({ id: s.id, label: s.label, icon: s.icon }))
      : expenseOptions;

  // Fetch prior month once on demand when the current month has few entries, keeping Quick repeat useful on day 1
  useEffect(() => {
    if (isEditing || transactions.length >= 5 || !user?.uid) {
      setPriorMonthTx([]);
      return;
    }
    let cancelled = false;
    const prevKey = shiftMonthKey(selectedMonth, -1);
    void financeBackend.transactions
      .listByMonth(user.uid, prevKey)
      .then((rows) => {
        if (!cancelled) setPriorMonthTx(rows);
      })
      .catch(() => {
        if (!cancelled) setPriorMonthTx([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isEditing, transactions.length, selectedMonth, user?.uid]);

  // Quick presets derived from the user's most recent/frequent entries of the same type
  const recentPresets = useMemo(() => {
    if (isEditing) return [];
    const source = [...transactions, ...priorMonthTx];
    const counts = new Map<
      string,
      {
        merchant: string;
        categoryId: string;
        amount: number;
        paymentMethod?: PaymentMethod;
        count: number;
      }
    >();
    for (const tx of source) {
      if (tx.type !== type) continue;
      const key = tx.merchant.trim().toLowerCase();
      if (!key) continue;
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, {
          merchant: tx.merchant,
          categoryId: tx.categoryId,
          amount: tx.amount,
          paymentMethod: tx.paymentMethod,
          count: 1,
        });
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [transactions, priorMonthTx, type, isEditing]);

  const isIncome = type === 'income';
  const symbol = getCurrencySymbol(currency);
  const todayIso = getTodayIso();
  const yesterdayIso = getYesterdayIso();

  const budgetImpact = useMemo(() => {
    if (isIncome) return null;
    const cat = categories.find((c) => c.id === selectedCategoryId);
    if (!cat || cat.limit <= 0) return null;
    if (date && date.slice(0, 7) !== selectedMonth) return null;

    const alreadySpent = transactions
      .filter(
        (t) =>
          t.type === 'expense' &&
          t.categoryId === cat.id &&
          (!editingTransaction || t.id !== editingTransaction.id)
      )
      .reduce((acc, t) => acc + t.amount, 0);

    const rawPending = amount.trim();
    const numeric = /^\d+(?:\.\d{1,2})?$/.test(rawPending) ? Number(rawPending) : NaN;
    const pending = Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
    const projectedSpent = alreadySpent + pending;
    const remaining = cat.limit - projectedSpent;
    const ratio = projectedSpent / cat.limit;

    return {
      categoryName: cat.name,
      hasPending: pending > 0,
      remaining,
      isOver: remaining < 0,
      isNear: remaining >= 0 && ratio >= 0.85,
    };
  }, [isIncome, categories, selectedCategoryId, date, selectedMonth, transactions, editingTransaction, amount]);

  const handleBack = () => {
    setEditingTransaction(null);
    onNavigate('overview');
  };

  const handleDeleteCurrent = async () => {
    if (!editingTransaction) return;
    setDeleting(true);
    try {
      await deleteTransaction(editingTransaction.id);
      setEditingTransaction(null);
      onNavigate('overview');
    } finally {
      setDeleting(false);
    }
  };

  const persistEntry = async (addAnother: boolean) => {
    const errors: FieldErrors = {};
    let parsedAmount = 0;
    let cleanMerchant = '';
    let cleanDate = date;
    let cleanNote = '';

    const rawAmount = amount.trim();
    if (!rawAmount) {
      errors.amount = 'Enter an amount greater than zero.';
    } else {
      try {
        parsedAmount = parseStrictAmount(rawAmount, { allowZero: false, label: 'Amount' });
      } catch (err) {
        errors.amount = err instanceof Error ? err.message : 'Enter a valid amount.';
      }
    }

    try {
      cleanMerchant = sanitizeSafeText(merchant, isIncome ? 'Source name' : 'Merchant name', {
        required: true,
        minLen: 2,
        maxLen: VALIDATION_LIMITS.MERCHANT_MAX,
      });
    } catch (err) {
      errors.merchant = err instanceof Error ? err.message : 'Enter a valid description.';
    }

    try {
      cleanDate = assertValidDate(date).date;
    } catch (err) {
      errors.date = err instanceof Error ? err.message : 'Choose a valid date.';
    }

    if (note.trim()) {
      try {
        cleanNote = sanitizeSafeText(note, 'Note', { maxLen: VALIDATION_LIMITS.NOTE_MAX });
      } catch (err) {
        errors.note = err instanceof Error ? err.message : 'Enter a valid note.';
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      const firstErr = Object.values(errors)[0] ?? 'Please fix the highlighted fields.';
      setFormError(firstErr);
      showAlert({
        tone: 'error',
        title: 'Invalid entry',
        description: firstErr,
      });
      return;
    }

    const chosen = options.find((opt) => opt.id === selectedCategoryId) ?? options[0];
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        type,
        merchant: cleanMerchant,
        categoryId: chosen.id,
        categoryLabel: chosen.label,
        amount: parsedAmount,
        date: cleanDate,
        note: cleanNote || undefined,
        paymentMethod: paymentMethod || undefined,
      };

      if (editingTransaction) {
        await updateTransaction(editingTransaction.id, payload);
        onNavigate('overview');
      } else {
        await addTransaction(payload);
        if (addAnother) {
          setAmount('');
          setMerchant('');
          setNote('');
          setFieldErrors({});
          window.setTimeout(() => amountInputRef.current?.focus(), 20);
        } else {
          onNavigate('overview');
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save transaction.';
      setFormError(message);
      showAlert({
        tone: 'error',
        title: isEditing
          ? 'Could not save changes'
          : isIncome
          ? 'Could not save income'
          : 'Could not save expense',
        description: message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await persistEntry(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Focused Task Header */}
      <header className="w-full border-b border-outline-variant bg-surface-container-lowest px-gutter-md sm:px-gutter-lg lg:px-page-margin py-3 sm:py-gutter-md">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 sm:gap-2 text-on-surface-variant hover:text-primary font-body text-label-lg transition-colors duration-150 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            <span className="sm:hidden">Back</span>
            <span className="hidden sm:inline">Back to overview</span>
          </button>

          <BrandMark onClick={handleBack} compact />
        </div>
      </header>

      {/* Centered Entry Card */}
      <main className="flex-1 flex items-start justify-center p-gutter-md sm:p-gutter-lg lg:p-page-margin">
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          noValidate
          className="w-full max-w-xl bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md sm:gap-gutter-lg"
        >
          <div className="flex items-center justify-between gap-gutter-sm sm:gap-gutter-md">
            <h1 className="font-headline text-headline-md sm:text-headline-lg text-on-surface">
              {isEditing
                ? isIncome
                  ? 'Edit income'
                  : 'Edit transaction'
                : isIncome
                ? 'Add income'
                : 'Add transaction'}
            </h1>

            {/* Expense / Income Segmented Toggle */}
            <div
              className="inline-flex p-1 rounded bg-surface-container-low border border-outline-variant shrink-0"
              role="group"
              aria-label="Transaction type"
            >
              <button
                type="button"
                onClick={() => switchType('expense')}
                aria-pressed={!isIncome}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-sm font-body text-label-sm transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  !isIncome
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => switchType('income')}
                aria-pressed={isIncome}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-sm font-body text-label-sm transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  isIncome
                    ? 'bg-success text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Income
              </button>
            </div>
          </div>

          {/* Quick Repeat Chips from Frequent Merchants */}
          {recentPresets.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="font-body text-[12px] text-on-surface-variant">Quick repeat</span>
              <div className="flex flex-wrap gap-1.5">
                {recentPresets.map((preset) => (
                  <button
                    key={`${preset.merchant}-${preset.categoryId}`}
                    type="button"
                    onClick={() => {
                      setMerchant(preset.merchant);
                      setAmount(String(preset.amount));
                      setPaymentMethod(preset.paymentMethod ?? '');
                      if (options.some((o) => o.id === preset.categoryId)) {
                        setSelectedCategoryId(preset.categoryId);
                      }
                      setFieldErrors({});
                      setFormError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-low border border-outline-variant hover:border-primary hover:bg-primary-95 hover:text-primary text-on-surface font-body text-label-sm transition-colors cursor-pointer"
                  >
                    <span className="truncate max-w-[140px]">{preset.merchant}</span>
                    <span className="text-on-surface-variant tabular-nums">
                      {formatCurrency(preset.amount, false, currency)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Amount Field */}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-sm text-on-surface-variant">
              Amount ({currency}) <span className="text-error">*</span>
            </span>
            <div className="relative flex items-center">
              <span
                className={`font-headline text-display-lg-mobile sm:text-display-lg absolute left-3.5 sm:left-4 pointer-events-none ${
                  isIncome ? 'text-success' : 'text-on-surface-variant'
                }`}
              >
                {symbol}
              </span>
              <input
                ref={amountInputRef}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                maxLength={12}
                placeholder="0.00"
                value={amount}
                onKeyDown={(e) => {
                  if (
                    !isAllowedNumericKey(e.key, amount, {
                      allowDecimal: true,
                      ctrlOrMeta: e.ctrlKey || e.metaKey || e.altKey,
                    })
                  ) {
                    e.preventDefault();
                    setFieldErrors((prev) => ({ ...prev, amount: 'Amount accepts numbers only.' }));
                  }
                }}
                onChange={(e) => {
                  const filtered = filterNumericDraft(e.target.value, {
                    allowDecimal: true,
                    maxDecimals: 2,
                    maxIntegerDigits: 9,
                    label: 'Amount',
                  });
                  setAmount(filtered.value);
                  setFieldErrors((prev) => ({ ...prev, amount: filtered.error }));
                  setFormError(null);
                }}
                autoFocus
                disabled={saving}
                aria-invalid={Boolean(fieldErrors.amount)}
                className={`w-full pl-9 sm:pl-11 pr-4 py-2.5 sm:py-3 rounded bg-surface-container-low border font-headline text-display-lg-mobile sm:text-display-lg text-on-surface tabular-nums placeholder:text-outline focus:bg-surface-container-lowest focus:ring-2 focus:outline-none disabled:opacity-60 ${
                  fieldErrors.amount
                    ? 'border-error focus:border-error focus:ring-error-container'
                    : isIncome
                    ? 'border-outline-variant focus:border-success focus:ring-success-container'
                    : 'border-outline-variant focus:border-primary focus:ring-primary-90'
                }`}
              />
            </div>
            {fieldErrors.amount && (
              <span role="alert" className="font-body text-label-sm text-error">
                {fieldErrors.amount}
              </span>
            )}
            {budgetImpact && !fieldErrors.amount && (
              <span
                aria-live="polite"
                className={`font-body text-[12px] tabular-nums ${
                  budgetImpact.isOver
                    ? 'text-error'
                    : budgetImpact.isNear
                    ? 'text-warning'
                    : 'text-on-surface-variant'
                }`}
              >
                {budgetImpact.isOver
                  ? `${formatCurrency(Math.abs(budgetImpact.remaining), false, currency)} over budget in ${budgetImpact.categoryName}`
                  : budgetImpact.hasPending
                  ? `${formatCurrency(budgetImpact.remaining, false, currency)} left in ${budgetImpact.categoryName} after this${
                      budgetImpact.isNear ? ' · near limit' : ''
                    }`
                  : `${formatCurrency(budgetImpact.remaining, false, currency)} left in ${budgetImpact.categoryName} this month`}
              </span>
            )}
          </label>

          {/* Category / Income Source Selector */}
          <div className="flex flex-col gap-gutter-xs sm:gap-gutter-sm">
            <div className="flex items-center justify-between gap-2 min-h-[24px]">
              <span className="font-body text-label-sm text-on-surface-variant shrink-0">
                {isIncome ? 'Income source' : 'Category'}
              </span>
              {!isIncome && (
                <div className="flex items-center justify-end min-w-0">
                  <InlineQuickCategory
                    categories={mergedCategories}
                    disabled={saving}
                    compact
                    buttonLabel="New category"
                    onAddCategory={async (name, limit, icon) => {
                      const created = await addCategory(name, limit, icon);
                      pendingCategoryIdRef.current = created.id;
                      setLocalCategories((prev) =>
                        prev.some((c) => c.id === created.id) ? prev : [...prev, created]
                      );
                      return created;
                    }}
                    onSelectCategory={(id) => setSelectedCategoryId(id)}
                  />
                </div>
              )}
            </div>
            <div
              className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm"
              role="radiogroup"
              aria-label={isIncome ? 'Income source' : 'Category'}
            >
              {options.map((opt) => {
                const selected = selectedCategoryId === opt.id;
                const activeClass = isIncome
                  ? 'border-success bg-success-container text-on-success-container'
                  : 'border-primary bg-primary-95 text-primary';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={saving}
                    onClick={() => setSelectedCategoryId(opt.id)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded border font-body text-label-lg transition-colors duration-150 cursor-pointer disabled:opacity-60 ${
                      selected
                        ? activeClass
                        : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low'
                    }`}
                  >
                    <CategoryIcon name={opt.icon} className="w-[18px] h-[18px] shrink-0" />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Merchant / Source Name */}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-sm text-on-surface-variant">
              {isIncome ? 'Source name' : 'Merchant'} <span className="text-error">*</span>
            </span>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.MERCHANT_MAX}
              placeholder={
                isIncome
                  ? 'e.g. Monthly Salary'
                  : currency === 'INR'
                  ? 'e.g. Reliance Fresh, Swiggy'
                  : 'e.g. Corner Grocery, Fuel Station'
              }
              value={merchant}
              onChange={(e) => {
                setMerchant(e.target.value);
                setFieldErrors((prev) => ({ ...prev, merchant: undefined }));
                setFormError(null);
              }}
              disabled={saving}
              aria-invalid={Boolean(fieldErrors.merchant)}
              className={`w-full px-3 py-2.5 rounded bg-surface-container-lowest border text-body-md text-on-surface placeholder:text-outline focus:ring-2 focus:outline-none disabled:opacity-60 ${
                fieldErrors.merchant
                  ? 'border-error focus:border-error focus:ring-error-container'
                  : isIncome
                  ? 'border-outline-variant focus:border-success focus:ring-success-container'
                  : 'border-outline-variant focus:border-primary focus:ring-primary-90'
              }`}
            />
            {fieldErrors.merchant && (
              <span role="alert" className="font-body text-label-sm text-error">
                {fieldErrors.merchant}
              </span>
            )}
          </label>

          {/* Date with Today / Yesterday Chips */}
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="quick-add-date"
                className="font-body text-label-sm text-on-surface-variant"
              >
                Date <span className="text-error">*</span>
              </label>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setDate(todayIso);
                    setFieldErrors((prev) => ({ ...prev, date: undefined }));
                  }}
                  className={`px-2 py-0.5 rounded-sm font-body text-[12px] border transition-colors cursor-pointer ${
                    date === todayIso
                      ? 'bg-primary-95 border-primary text-primary'
                      : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDate(yesterdayIso);
                    setFieldErrors((prev) => ({ ...prev, date: undefined }));
                  }}
                  className={`px-2 py-0.5 rounded-sm font-body text-[12px] border transition-colors cursor-pointer ${
                    date === yesterdayIso
                      ? 'bg-primary-95 border-primary text-primary'
                      : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Yesterday
                </button>
              </div>
            </div>
            <input
              id="quick-add-date"
              type="date"
              min="2000-01-01"
              max="2100-12-31"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setFieldErrors((prev) => ({ ...prev, date: undefined }));
                setFormError(null);
              }}
              disabled={saving}
              aria-invalid={Boolean(fieldErrors.date)}
              className={`w-full px-3 py-2.5 rounded bg-surface-container-lowest border text-body-md text-on-surface tabular-nums focus:ring-2 focus:outline-none disabled:opacity-60 ${
                fieldErrors.date
                  ? 'border-error focus:border-error focus:ring-error-container'
                  : isIncome
                  ? 'border-outline-variant focus:border-success focus:ring-success-container'
                  : 'border-outline-variant focus:border-primary focus:ring-primary-90'
              }`}
            />
            {fieldErrors.date && (
              <span role="alert" className="font-body text-label-sm text-error">
                {fieldErrors.date}
              </span>
            )}
          </div>

          {/* Payment Method (Optional) */}
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-sm text-on-surface-variant">
              Payment method (optional)
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Payment method">
              <button
                type="button"
                disabled={saving}
                onClick={() => setPaymentMethod('')}
                aria-pressed={paymentMethod === ''}
                className={`px-3 py-1.5 rounded border font-body text-label-sm transition-colors cursor-pointer disabled:opacity-60 ${
                  paymentMethod === ''
                    ? isIncome
                      ? 'border-success bg-success-container text-on-success-container'
                      : 'border-primary bg-primary-95 text-primary'
                    : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                }`}
              >
                None
              </button>
              {ALLOWED_PAYMENT_METHODS.map((pm) => {
                const active = paymentMethod === pm;
                return (
                  <button
                    key={pm}
                    type="button"
                    disabled={saving}
                    onClick={() => setPaymentMethod(pm)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded border font-body text-label-sm transition-colors cursor-pointer disabled:opacity-60 ${
                      active
                        ? isIncome
                          ? 'border-success bg-success-container text-on-success-container'
                          : 'border-primary bg-primary-95 text-primary'
                        : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {PAYMENT_METHOD_META[pm].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Note */}
          <label className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <span className="font-body text-label-sm text-on-surface-variant">
                Note (optional)
              </span>
              <span className="font-body text-label-sm text-outline tabular-nums">
                {note.length}/{VALIDATION_LIMITS.NOTE_MAX}
              </span>
            </div>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.NOTE_MAX}
              placeholder="Receipt memo or extra context"
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setFieldErrors((prev) => ({ ...prev, note: undefined }));
                setFormError(null);
              }}
              disabled={saving}
              aria-invalid={Boolean(fieldErrors.note)}
              className={`w-full px-3 py-2.5 rounded bg-surface-container-lowest border text-body-md text-on-surface placeholder:text-outline focus:ring-2 focus:outline-none disabled:opacity-60 ${
                fieldErrors.note
                  ? 'border-error focus:border-error focus:ring-error-container'
                  : isIncome
                  ? 'border-outline-variant focus:border-success focus:ring-success-container'
                  : 'border-outline-variant focus:border-primary focus:ring-primary-90'
              }`}
            />
            {fieldErrors.note && (
              <span role="alert" className="font-body text-label-sm text-error">
                {fieldErrors.note}
              </span>
            )}
          </label>

          {formError && (
            <p role="alert" className="font-body text-body-sm text-error">
              {formError}
            </p>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
            {isEditing ? (
              <button
                type="button"
                disabled={saving || deleting}
                onClick={() => {
                  void handleDeleteCurrent();
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-gutter-md py-2.5 rounded border border-error/40 bg-surface-container-lowest text-error hover:bg-error-container/50 font-body text-label-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>{deleting ? 'Deleting…' : 'Delete'}</span>
              </button>
            ) : (
              <span className="hidden sm:block" />
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-gutter-sm">
              <button
                type="button"
                onClick={handleBack}
                disabled={saving || deleting}
                className="w-full sm:w-auto inline-flex items-center justify-center px-gutter-md py-2.5 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-lg transition-colors duration-150 hover:bg-primary-95 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              {!isEditing && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    void persistEntry(true);
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center px-gutter-md py-2.5 rounded bg-primary-95 text-primary border border-primary/20 font-body text-label-lg transition-colors duration-150 hover:bg-primary-90 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  Save & add another
                </button>
              )}
              <button
                type="submit"
                disabled={saving || deleting}
                className={`w-full sm:w-auto inline-flex items-center justify-center px-gutter-lg py-3 sm:py-2.5 rounded text-on-primary font-body text-label-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 cursor-pointer disabled:opacity-60 ${
                  isIncome
                    ? 'bg-success hover:opacity-90 focus-visible:ring-success'
                    : 'bg-primary hover:bg-primary-container focus-visible:ring-primary'
                }`}
              >
                {saving
                  ? 'Saving…'
                  : isEditing
                  ? 'Save changes'
                  : isIncome
                  ? 'Save income'
                  : 'Save expense'}
              </button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
