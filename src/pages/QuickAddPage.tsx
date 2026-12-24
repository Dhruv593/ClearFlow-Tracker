import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, Wallet } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { useFinance } from '../context/FinanceContext';
import { useNotchAlert } from '../context/NotificationContext';
import { INCOME_SOURCES } from '../data/seedData';
import {
  assertValidAmount,
  assertValidDate,
  sanitizeSafeText,
  VALIDATION_LIMITS,
} from '../domain/validation';
import { CategoryIconName, RoutePath, TransactionType } from '../types/finance';
import { getCurrencySymbol, getMonthMeta } from '../utils/format';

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
  const { categories, selectedMonth, currency, addTransaction } = useFinance();
  const { showAlert } = useNotchAlert();

  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(() =>
    initialType === 'income'
      ? INCOME_SOURCES[0].id
      : categories[0]?.id ?? FALLBACK_EXPENSE_OPTION.id
  );
  const [merchant, setMerchant] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [date, setDate] = useState<string>(() => getMonthMeta(selectedMonth).endDate);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setType(initialType);
    setFieldErrors({});
    setFormError(null);
    if (initialType === 'income') {
      setSelectedCategoryId(INCOME_SOURCES[0].id);
    } else {
      setSelectedCategoryId(categories[0]?.id ?? FALLBACK_EXPENSE_OPTION.id);
    }
  }, [initialType, categories]);

  const switchType = (nextType: TransactionType) => {
    if (nextType === type) return;
    setType(nextType);
    setFieldErrors({});
    setFormError(null);
    if (nextType === 'expense') {
      setSelectedCategoryId(categories[0]?.id ?? FALLBACK_EXPENSE_OPTION.id);
    } else {
      setSelectedCategoryId(INCOME_SOURCES[0].id);
    }
  };

  const expenseOptions =
    categories.length > 0
      ? categories.map((c) => ({ id: c.id, label: c.name, icon: c.icon as CategoryIconName }))
      : [FALLBACK_EXPENSE_OPTION];

  const options =
    type === 'income'
      ? INCOME_SOURCES.map((s) => ({ id: s.id, label: s.label, icon: s.icon }))
      : expenseOptions;

  const isIncome = type === 'income';
  const symbol = getCurrencySymbol(currency);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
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
        parsedAmount = assertValidAmount(Number(rawAmount), false, 'Amount');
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
      await addTransaction({
        type,
        merchant: cleanMerchant,
        categoryId: chosen.id,
        categoryLabel: chosen.label,
        amount: parsedAmount,
        date: cleanDate,
        note: cleanNote || undefined,
      });

      // Automatically redirect to the Overview page once saved
      onNavigate('overview');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save transaction.';
      setFormError(message);
      showAlert({
        tone: 'error',
        title: isIncome ? 'Could not save income' : 'Could not save expense',
        description: message,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Focused Task Header */}
      <header className="w-full border-b border-outline-variant bg-surface-container-lowest px-gutter-md sm:px-gutter-lg lg:px-page-margin py-3 sm:py-gutter-md">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="inline-flex items-center gap-1.5 sm:gap-2 text-on-surface-variant hover:text-primary font-body text-label-lg transition-colors duration-150 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            <span className="sm:hidden">Back</span>
            <span className="hidden sm:inline">Back to overview</span>
          </button>

          <div className="flex items-center gap-2 text-primary">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded bg-primary text-on-primary">
              <Wallet className="w-4 h-4" aria-hidden="true" strokeWidth={1.9} />
            </span>
            <span className="font-headline text-title-md text-on-surface">Clearflow</span>
          </div>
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
              {isIncome ? 'Add income' : 'Add transaction'}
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
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max={VALIDATION_LIMITS.MAX_AMOUNT}
                placeholder="0.00"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, amount: undefined }));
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
          </label>

          {/* Category / Income Source Selector */}
          <div className="flex flex-col gap-gutter-xs sm:gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-body text-label-sm text-on-surface-variant">
                {isIncome ? 'Income source' : 'Category'}
              </span>
              {!isIncome && categories.length === 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('budgets')}
                  className="font-body text-label-sm text-primary hover:underline cursor-pointer"
                >
                  Manage categories
                </button>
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
              placeholder={isIncome ? 'e.g. Acme Corp Payroll' : "e.g. Trader Joe's"}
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

          {/* Date */}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-sm text-on-surface-variant">
              Date <span className="text-error">*</span>
            </span>
            <input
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
          </label>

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
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center px-gutter-md py-2.5 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-lg transition-colors duration-150 hover:bg-primary-95 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`w-full sm:w-auto inline-flex items-center justify-center px-gutter-lg py-3 sm:py-2.5 rounded text-on-primary font-body text-label-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 cursor-pointer disabled:opacity-60 ${
                isIncome
                  ? 'bg-success hover:opacity-90 focus-visible:ring-success'
                  : 'bg-primary hover:bg-primary-container focus-visible:ring-primary'
              }`}
            >
              {saving ? 'Saving…' : isIncome ? 'Save income' : 'Save expense'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
