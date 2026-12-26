import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CUSTOM_CATEGORY_ICONS } from '../data/seedData';
import {
  assertValidAmount,
  sanitizeSafeText,
  VALIDATION_LIMITS,
} from '../domain/validation';
import { BudgetCategory, BudgetIconName, CurrencyCode } from '../types/finance';
import { CategoryIcon } from './CategoryIcon';

interface EditLimitModalProps {
  category: BudgetCategory | null;
  currency?: CurrencyCode;
  onClose: () => void;
  onSave: (categoryId: string, newLimit: number) => Promise<void>;
}

export function EditLimitModal({
  category,
  currency = 'INR',
  onClose,
  onSave,
}: EditLimitModalProps) {
  const [limitValue, setLimitValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (category) {
      setLimitValue(String(category.limit));
      setError(null);
      setSaving(false);
    }
  }, [category]);

  useEffect(() => {
    if (!category) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [category, saving, onClose]);

  if (!category) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const raw = limitValue.trim();
    if (!raw) {
      setError('Enter a monthly budget limit.');
      return;
    }

    let validLimit = 0;
    try {
      validLimit = assertValidAmount(Number(raw), true, 'Monthly limit');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid non-negative limit.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(category.id, validLimit);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save limit.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/65 p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-limit-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        noValidate
        className="bg-surface-container-lowest border border-outline-variant rounded-md w-full max-w-sm p-gutter-lg flex flex-col gap-gutter-lg"
      >
        <header className="flex items-center justify-between gap-2">
          <h2 id="edit-limit-title" className="font-body text-title-lg text-on-surface">
            Edit {category.name} limit
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:bg-primary-95 hover:text-primary transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm text-on-surface-variant">
            Monthly limit ({currency})
          </span>
          <input
            type="number"
            inputMode="decimal"
            step="10"
            min="0"
            max={VALIDATION_LIMITS.MAX_AMOUNT}
            value={limitValue}
            onChange={(e) => {
              setLimitValue(e.target.value);
              setError(null);
            }}
            autoFocus
            disabled={saving}
            aria-invalid={Boolean(error)}
            className={`w-full px-3 py-2.5 rounded bg-surface-container-lowest border text-body-md text-on-surface tabular-nums focus:ring-2 focus:outline-none disabled:opacity-60 ${
              error
                ? 'border-error focus:border-error focus:ring-error-container'
                : 'border-outline-variant focus:border-primary focus:ring-primary-90'
            }`}
          />
        </label>

        {error && (
          <p role="alert" className="font-body text-body-sm text-error">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-gutter-md py-2 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-lg hover:bg-primary-95 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-gutter-md py-2 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save limit'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface AddCategoryModalProps {
  open: boolean;
  currency?: CurrencyCode;
  onClose: () => void;
  onAdd: (name: string, limit: number, icon: BudgetIconName) => Promise<void>;
}

export function AddCategoryModal({
  open,
  currency = 'INR',
  onClose,
  onAdd,
}: AddCategoryModalProps) {
  const [name, setName] = useState('');
  const [limit, setLimit] = useState('');
  const [icon, setIcon] = useState<BudgetIconName>('flight');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setLimit('');
      setIcon('flight');
      setError(null);
      setSaving(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    let cleanName = '';
    let validLimit = 0;

    try {
      cleanName = sanitizeSafeText(name, 'Category name', {
        required: true,
        minLen: 2,
        maxLen: VALIDATION_LIMITS.CATEGORY_NAME_MAX,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid category name.');
      return;
    }

    const rawLimit = limit.trim();
    if (!rawLimit) {
      setError('Enter a monthly limit greater than zero.');
      return;
    }

    try {
      validLimit = assertValidAmount(Number(rawLimit), false, 'Monthly limit');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid limit greater than zero.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onAdd(cleanName, validLimit, icon);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add category.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/65 p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-category-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        noValidate
        className="bg-surface-container-lowest border border-outline-variant rounded-md w-full max-w-sm p-gutter-lg flex flex-col gap-gutter-lg"
      >
        <header className="flex items-center justify-between gap-2">
          <h2 id="add-category-title" className="font-body text-title-lg text-on-surface">
            Add category
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:bg-primary-95 hover:text-primary transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <div className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-sm text-on-surface-variant">Category name</span>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.CATEGORY_NAME_MAX}
              autoFocus
              disabled={saving}
              placeholder="e.g. Travel"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              className="w-full px-3 py-2.5 rounded bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none disabled:opacity-60"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-sm text-on-surface-variant">
              Monthly limit ({currency})
            </span>
            <input
              type="number"
              inputMode="decimal"
              disabled={saving}
              step="10"
              min="1"
              max={VALIDATION_LIMITS.MAX_AMOUNT}
              placeholder="2000"
              value={limit}
              onChange={(e) => {
                setLimit(e.target.value);
                setError(null);
              }}
              className="w-full px-3 py-2.5 rounded bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface tabular-nums placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none disabled:opacity-60"
            />
          </label>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-sm text-on-surface-variant">Icon</span>
            <div className="grid grid-cols-6 gap-gutter-xs">
              {CUSTOM_CATEGORY_ICONS.map((opt) => {
                const selected = icon === opt.name;
                return (
                  <button
                    key={opt.name}
                    type="button"
                    disabled={saving}
                    aria-label={opt.label}
                    aria-pressed={selected}
                    onClick={() => setIcon(opt.name)}
                    className={`h-10 rounded border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${
                      selected
                        ? 'border-primary bg-primary-95 text-primary'
                        : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-primary-95 hover:text-primary'
                    }`}
                  >
                    <CategoryIcon name={opt.name} className="w-5 h-5" />
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p role="alert" className="font-body text-body-sm text-error">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-gutter-md py-2 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-lg hover:bg-primary-95 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-gutter-md py-2 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Adding…' : 'Add category'}
          </button>
        </div>
      </form>
    </div>
  );
}
