import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { INCOME_SOURCES } from '../data/seedData';
import {
  ALLOWED_PAYMENT_METHODS,
  assertValidAmount,
  assertValidDueDay,
  PAYMENT_METHOD_META,
  sanitizeSafeText,
  VALIDATION_LIMITS,
} from '../domain/validation';
import {
  BudgetCategory,
  CurrencyCode,
  NewRecurringBillInput,
  PaymentMethod,
  RecurringBill,
  TransactionType,
} from '../types/finance';
import { getCurrencySymbol } from '../utils/format';

interface RecurringBillModalProps {
  open: boolean;
  editingBill: RecurringBill | null;
  categories: BudgetCategory[];
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (input: NewRecurringBillInput, editingId?: string) => Promise<void>;
}

export function RecurringBillModal({
  open,
  editingBill,
  categories,
  currency,
  onClose,
  onSave,
}: RecurringBillModalProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDay, setDueDay] = useState('1');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingBill) {
      setType(editingBill.type);
      setName(editingBill.name);
      setAmount(String(editingBill.amount));
      setDueDay(String(editingBill.dueDay));
      setCategoryId(editingBill.categoryId);
      setPaymentMethod(editingBill.paymentMethod ?? '');
    } else {
      setType('expense');
      setName('');
      setAmount('');
      setDueDay('1');
      setCategoryId(categories[0]?.id ?? 'general');
      setPaymentMethod('');
    }
  }, [open, editingBill, categories]);

  if (!open) return null;

  const isIncome = type === 'income';
  const options = isIncome
    ? INCOME_SOURCES.map((s) => ({ id: s.id, label: s.label }))
    : categories.length > 0
    ? categories.map((c) => ({ id: c.id, label: c.name }))
    : [{ id: 'general', label: 'General' }];

  const handleTypeSwitch = (next: TransactionType) => {
    if (next === type) return;
    setType(next);
    setCategoryId(next === 'income' ? INCOME_SOURCES[0].id : categories[0]?.id ?? 'general');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      const cleanName = sanitizeSafeText(name, 'Bill name', {
        required: true,
        minLen: 2,
        maxLen: VALIDATION_LIMITS.BILL_NAME_MAX,
      });
      const cleanAmount = assertValidAmount(Number(amount), false, 'Amount');
      const cleanDueDay = assertValidDueDay(Number(dueDay));
      const chosen = options.find((o) => o.id === categoryId) ?? options[0];

      setSaving(true);
      await onSave(
        {
          type,
          name: cleanName,
          categoryId: chosen.id,
          categoryLabel: chosen.label,
          amount: cleanAmount,
          dueDay: cleanDueDay,
          paymentMethod: paymentMethod || undefined,
        },
        editingBill?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save recurring bill.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label={editingBill ? 'Edit recurring bill' : 'Add recurring bill'}
      onClick={onClose}
    >
      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        noValidate
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md shadow-[0_16px_40px_rgba(16,24,40,0.14)]"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-title-lg text-on-surface">
            {editingBill ? 'Edit recurring entry' : 'Add recurring entry'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Type toggle */}
        <div className="inline-flex p-1 rounded bg-surface-container-low border border-outline-variant self-start">
          <button
            type="button"
            onClick={() => handleTypeSwitch('expense')}
            aria-pressed={!isIncome}
            className={`px-3 py-1 rounded-sm font-body text-label-sm transition-colors cursor-pointer ${
              !isIncome ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Bill / Expense
          </button>
          <button
            type="button"
            onClick={() => handleTypeSwitch('income')}
            aria-pressed={isIncome}
            className={`px-3 py-1 rounded-sm font-body text-label-sm transition-colors cursor-pointer ${
              isIncome ? 'bg-success text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Monthly income
          </button>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-on-surface-variant">
            Name <span className="text-error">*</span>
          </span>
          <input
            type="text"
            maxLength={VALIDATION_LIMITS.BILL_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isIncome ? 'e.g. Monthly Salary' : 'e.g. Apartment Rent, Wi-Fi'}
            disabled={saving}
            className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-on-surface-variant">
              Amount ({getCurrencySymbol(currency)}) <span className="text-error">*</span>
            </span>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              max={VALIDATION_LIMITS.MAX_AMOUNT}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              disabled={saving}
              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface tabular-nums placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-on-surface-variant">
              Due day (1–31) <span className="text-error">*</span>
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              disabled={saving}
              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface tabular-nums focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-on-surface-variant">
            {isIncome ? 'Income source' : 'Category'}
          </span>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={saving}
            className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none cursor-pointer"
          >
            {options.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-on-surface-variant">
            Payment method (optional)
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPaymentMethod('')}
              className={`px-2.5 py-1 rounded border font-body text-label-sm transition-colors cursor-pointer ${
                paymentMethod === ''
                  ? 'bg-primary-95 border-primary text-primary'
                  : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
              }`}
            >
              None
            </button>
            {ALLOWED_PAYMENT_METHODS.map((pm) => (
              <button
                key={pm}
                type="button"
                onClick={() => setPaymentMethod(pm)}
                className={`px-2.5 py-1 rounded border font-body text-label-sm transition-colors cursor-pointer ${
                  paymentMethod === pm
                    ? 'bg-primary-95 border-primary text-primary'
                    : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {PAYMENT_METHOD_META[pm].label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p role="alert" className="font-body text-body-sm text-error">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-gutter-sm pt-2 border-t border-outline-variant">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-gutter-md py-2 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-lg hover:bg-primary-95 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-gutter-md py-2 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving…' : editingBill ? 'Save changes' : 'Add entry'}
          </button>
        </div>
      </form>
    </div>
  );
}
