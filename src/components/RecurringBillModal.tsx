import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { INCOME_SOURCES } from '../data/seedData';
import {
  ALLOWED_PAYMENT_METHODS,
  filterNumericDraft,
  isAllowedNumericKey,
  parseStrictAmount,
  parseStrictDueDay,
  PAYMENT_METHOD_META,
  sanitizeSafeText,
  VALIDATION_LIMITS,
} from '../domain/validation';
import {
  BudgetCategory,
  BudgetIconName,
  CurrencyCode,
  MonthKey,
  NewRecurringBillInput,
  PaymentMethod,
  RecurringBill,
} from '../types/finance';
import { getCurrencySymbol, getCurrentMonthKey, getMonthMeta } from '../utils/format';
import { InlineQuickCategory } from './InlineQuickCategory';
import { ModalShell } from './ModalShell';

type RecurringEntryMode = 'expense' | 'emi' | 'income';

interface RecurringBillModalProps {
  open: boolean;
  editingBill: RecurringBill | null;
  categories: BudgetCategory[];
  selectedMonth?: MonthKey;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (input: NewRecurringBillInput, editingId?: string) => Promise<void>;
  onAddCategory?: (name: string, limit: number, icon: BudgetIconName) => Promise<BudgetCategory>;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-surface-container-low/50 border border-outline-variant text-body-md text-on-surface placeholder:text-outline focus:bg-surface-container-lowest focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none disabled:opacity-60';

export function RecurringBillModal({
  open,
  editingBill,
  categories,
  selectedMonth,
  currency,
  onClose,
  onSave,
  onAddCategory,
}: RecurringBillModalProps) {
  const activeMonth = selectedMonth ?? getCurrentMonthKey();
  const monthMeta = getMonthMeta(activeMonth);

  const [mode, setMode] = useState<RecurringEntryMode>('expense');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDay, setDueDay] = useState('15');
  const [alreadyPaidThisMonth, setAlreadyPaidThisMonth] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('');
  const [localCategories, setLocalCategories] = useState<BudgetCategory[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wasOpenRef = useRef(false);
  const lastEditingIdRef = useRef<string | null>(null);
  const categoriesRef = useRef<BudgetCategory[]>(categories);
  categoriesRef.current = categories;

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

  // Initialize ONLY when opening or switching which entry is edited (never when categories change).
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      lastEditingIdRef.current = null;
      return;
    }
    const nextEditId = editingBill?.id ?? null;
    if (wasOpenRef.current && lastEditingIdRef.current === nextEditId) {
      return;
    }
    wasOpenRef.current = true;
    lastEditingIdRef.current = nextEditId;

    setError(null);
    setLocalCategories([]);
    if (editingBill) {
      setMode(
        editingBill.type === 'income' ? 'income' : editingBill.isEmi ? 'emi' : 'expense'
      );
      setName(editingBill.name);
      setAmount(String(editingBill.amount));
      setDueDay(String(editingBill.dueDay));
      setAlreadyPaidThisMonth(
        editingBill.isEmi && editingBill.type !== 'income'
          ? editingBill.lastLoggedMonth === activeMonth
          : Boolean(editingBill.lastLoggedMonth)
      );
      setCategoryId(editingBill.categoryId);
      setPaymentMethod(editingBill.paymentMethod ?? '');
    } else {
      setMode('expense');
      setName('');
      setAmount('');
      setDueDay('15');
      setAlreadyPaidThisMonth(false);
      setCategoryId(categoriesRef.current[0]?.id ?? 'general');
      setPaymentMethod('');
    }
  }, [open, editingBill, activeMonth]);

  useEffect(() => {
    if (!open || editingBill || mode === 'income' || mergedCategories.length === 0) return;
    if (!categoryId || categoryId === 'general') {
      setCategoryId(mergedCategories[0].id);
    }
  }, [open, editingBill, mode, mergedCategories, categoryId]);

  const isIncome = mode === 'income';
  const isEmi = mode === 'emi';
  const options = isIncome
    ? INCOME_SOURCES.map((s) => ({ id: s.id, label: s.label }))
    : mergedCategories.length > 0
    ? mergedCategories.map((c) => ({ id: c.id, label: c.name }))
    : [{ id: 'general', label: 'General' }];

  const handleModeSwitch = (next: RecurringEntryMode) => {
    if (next === mode) return;
    const prevWasIncome = mode === 'income';
    const nextIsIncome = next === 'income';
    setMode(next);
    setError(null);
    if (prevWasIncome !== nextIsIncome) {
      setCategoryId(nextIsIncome ? INCOME_SOURCES[0].id : mergedCategories[0]?.id ?? 'general');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      const cleanName = sanitizeSafeText(name, isEmi ? 'EMI name' : 'Name', {
        required: true,
        minLen: 2,
        maxLen: VALIDATION_LIMITS.BILL_NAME_MAX,
      });
      const cleanAmount = parseStrictAmount(amount, { allowZero: false, label: 'Amount' });
      const cleanDueDay = parseStrictDueDay(dueDay);
      const chosen = options.find((o) => o.id === categoryId) ?? options[0];

      let nextLastLoggedMonth: MonthKey | null | undefined;
      if (editingBill) {
        const wasLogged =
          isEmi
            ? editingBill.lastLoggedMonth === activeMonth
            : Boolean(editingBill.lastLoggedMonth);
        if (alreadyPaidThisMonth && !wasLogged) {
          nextLastLoggedMonth = activeMonth;
        } else if (!alreadyPaidThisMonth && wasLogged) {
          nextLastLoggedMonth = null;
        }
      } else if (alreadyPaidThisMonth) {
        nextLastLoggedMonth = activeMonth;
      }

      setSaving(true);
      await onSave(
        {
          type: isIncome ? 'income' : 'expense',
          name: cleanName,
          categoryId: chosen.id,
          categoryLabel: chosen.label,
          amount: cleanAmount,
          dueDay: cleanDueDay,
          paymentMethod: paymentMethod || undefined,
          lastLoggedMonth: nextLastLoggedMonth,
          isEmi: isEmi ? true : undefined,
          // Preserve existing installment counts on edit if previously set
          totalInstallments: isEmi && editingBill?.isEmi ? editingBill.totalInstallments : undefined,
          paidInstallments: isEmi && editingBill?.isEmi ? editingBill.paidInstallments : undefined,
        },
        editingBill?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      title={editingBill ? 'Edit recurring' : 'Add recurring'}
      onClose={onClose}
      disabled={saving}
      maxWidth="sm"
    >
      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        noValidate
        className="flex flex-col gap-3.5"
      >
        {/* Single-line 3-way toggle */}
        <div
          role="group"
          aria-label="Entry type"
          className="grid grid-cols-3 p-1 rounded-lg bg-surface-container-low border border-outline-variant gap-0.5"
        >
          {(
            [
              { id: 'expense', label: 'Bill' },
              { id: 'emi', label: 'EMI' },
              { id: 'income', label: 'Income' },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            const activeClass =
              tab.id === 'income'
                ? 'bg-success text-on-primary'
                : 'bg-primary text-on-primary';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleModeSwitch(tab.id)}
                aria-pressed={active}
                className={`py-1.5 rounded-md font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                  active ? activeClass : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-on-surface-variant">Name</span>
          <input
            type="text"
            maxLength={VALIDATION_LIMITS.BILL_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={
              isIncome ? 'Monthly Salary' : isEmi ? 'Car Loan EMI' : 'Rent, Wi-Fi'
            }
            disabled={saving}
            className={INPUT_CLASS}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-on-surface-variant">
              Amount ({getCurrencySymbol(currency)})
            </span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              maxLength={12}
              value={amount}
              onKeyDown={(e) => {
                if (
                  !isAllowedNumericKey(e.key, amount, {
                    allowDecimal: true,
                    ctrlOrMeta: e.ctrlKey || e.metaKey || e.altKey,
                  })
                ) {
                  e.preventDefault();
                  setError('Amount accepts numbers only.');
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
                setError(filtered.error ?? null);
              }}
              placeholder="0"
              disabled={saving}
              aria-invalid={Boolean(error)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-on-surface-variant">
              Due day (1–31)
            </span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
              value={dueDay}
              onKeyDown={(e) => {
                if (
                  !isAllowedNumericKey(e.key, dueDay, {
                    allowDecimal: false,
                    ctrlOrMeta: e.ctrlKey || e.metaKey || e.altKey,
                  })
                ) {
                  e.preventDefault();
                  setError('Due day must be 1–31.');
                }
              }}
              onChange={(e) => {
                const filtered = filterNumericDraft(e.target.value, {
                  allowDecimal: false,
                  maxIntegerDigits: 2,
                  label: 'Due day',
                });
                setDueDay(filtered.value);
                setError(filtered.error ?? null);
              }}
              placeholder="15"
              disabled={saving}
              aria-invalid={Boolean(error)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </label>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2 min-h-[22px]">
            <label
              htmlFor="recurring-category-select"
              className="font-body text-label-sm text-on-surface-variant shrink-0"
            >
              {isIncome ? 'Source' : 'Category'}
            </label>
            {!isIncome && onAddCategory && (
              <div className="flex items-center justify-end min-w-0">
                <InlineQuickCategory
                  categories={mergedCategories}
                  disabled={saving}
                  compact
                  buttonLabel="New"
                  onAddCategory={async (catName, limit, icon) => {
                    const created = await onAddCategory(catName, limit, icon);
                    setLocalCategories((prev) =>
                      prev.some((c) => c.id === created.id) ? prev : [...prev, created]
                    );
                    return created;
                  }}
                  onSelectCategory={(id) => setCategoryId(id)}
                />
              </div>
            )}
          </div>
          <select
            id="recurring-category-select"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={saving}
            className={`${INPUT_CLASS} cursor-pointer`}
          >
            {options.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-on-surface-variant">Payment</span>
          <div className="grid grid-cols-5 gap-1">
            <button
              type="button"
              onClick={() => setPaymentMethod('')}
              className={`py-1.5 rounded-lg border font-body text-[12px] transition-colors cursor-pointer whitespace-nowrap ${
                paymentMethod === ''
                  ? 'bg-primary-95 border-primary text-primary font-medium'
                  : 'bg-surface-container-low/50 border-outline-variant text-on-surface-variant hover:text-on-surface'
              }`}
            >
              None
            </button>
            {ALLOWED_PAYMENT_METHODS.map((pm) => (
              <button
                key={pm}
                type="button"
                onClick={() => setPaymentMethod(pm)}
                className={`py-1.5 rounded-lg border font-body text-[12px] transition-colors cursor-pointer whitespace-nowrap ${
                  paymentMethod === pm
                    ? 'bg-primary-95 border-primary text-primary font-medium'
                    : 'bg-surface-container-low/50 border-outline-variant text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {PAYMENT_METHOD_META[pm].label}
              </button>
            ))}
          </div>
        </div>

        <label className="inline-flex items-center gap-2 pt-0.5 cursor-pointer self-start">
          <input
            type="checkbox"
            checked={alreadyPaidThisMonth}
            onChange={(e) => setAlreadyPaidThisMonth(e.target.checked)}
            disabled={saving}
            className="w-4 h-4 rounded accent-primary cursor-pointer"
          />
          <span className="font-body text-[13px] text-on-surface-variant">
            {isEmi
              ? `Already paid for ${monthMeta.shortLabel}`
              : isIncome
              ? 'Already received'
              : 'Already paid'}
          </span>
        </label>

        {error && (
          <p role="alert" className="font-body text-[12px] text-error">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-variant/70">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-3.5 py-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low font-body text-label-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving…' : editingBill ? 'Save' : 'Add'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
