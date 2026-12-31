import { FormEvent, useEffect, useState } from 'react';
import { CUSTOM_CATEGORY_ICONS } from '../data/seedData';
import {
  filterNumericDraft,
  isAllowedNumericKey,
  parseStrictAmount,
  sanitizeSafeText,
  VALIDATION_LIMITS,
} from '../domain/validation';
import { BudgetCategory, BudgetIconName, CurrencyCode } from '../types/finance';
import { CategoryIcon } from './CategoryIcon';
import { ModalShell } from './ModalShell';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-surface-container-low/50 border border-outline-variant text-body-md text-on-surface placeholder:text-outline focus:bg-surface-container-lowest focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none disabled:opacity-60';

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!category) return;
    const raw = limitValue.trim();
    if (!raw) {
      setError('Enter a limit.');
      return;
    }

    let validLimit = 0;
    try {
      validLimit = parseStrictAmount(raw, { allowZero: true, label: 'Limit' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid amount.');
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
    <ModalShell
      open={Boolean(category)}
      title={category ? `${category.name} limit` : 'Edit limit'}
      onClose={onClose}
      disabled={saving}
      maxWidth="xs"
    >
      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        noValidate
        className="flex flex-col gap-3.5"
      >
        <label className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-on-surface-variant">
            Monthly limit ({currency})
          </span>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            maxLength={12}
            value={limitValue}
            onKeyDown={(e) => {
              if (
                !isAllowedNumericKey(e.key, limitValue, {
                  allowDecimal: true,
                  ctrlOrMeta: e.ctrlKey || e.metaKey || e.altKey,
                })
              ) {
                e.preventDefault();
                setError('Numbers only.');
              }
            }}
            onChange={(e) => {
              const filtered = filterNumericDraft(e.target.value, {
                allowDecimal: true,
                maxDecimals: 2,
                maxIntegerDigits: 9,
                label: 'Limit',
              });
              setLimitValue(filtered.value);
              setError(filtered.error ?? null);
            }}
            autoFocus
            disabled={saving}
            aria-invalid={Boolean(error)}
            className={`${INPUT_CLASS} tabular-nums ${
              error ? 'border-error focus:border-error focus:ring-error-container' : ''
            }`}
          />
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
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </ModalShell>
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    let cleanName = '';
    let validLimit = 0;

    try {
      cleanName = sanitizeSafeText(name, 'Name', {
        required: true,
        minLen: 2,
        maxLen: VALIDATION_LIMITS.CATEGORY_NAME_MAX,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid name.');
      return;
    }

    const rawLimit = limit.trim();
    try {
      validLimit = rawLimit
        ? parseStrictAmount(rawLimit, { allowZero: true, label: 'Limit' })
        : 0;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid amount.');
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
    <ModalShell
      open={open}
      title="New category"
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-on-surface-variant">Name</span>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.CATEGORY_NAME_MAX}
              autoFocus
              disabled={saving}
              placeholder="Travel"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              aria-invalid={Boolean(error)}
              className={INPUT_CLASS}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-on-surface-variant">
              Limit ({currency})
            </span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              maxLength={12}
              disabled={saving}
              placeholder="Optional"
              value={limit}
              onKeyDown={(e) => {
                if (
                  !isAllowedNumericKey(e.key, limit, {
                    allowDecimal: true,
                    ctrlOrMeta: e.ctrlKey || e.metaKey || e.altKey,
                  })
                ) {
                  e.preventDefault();
                  setError('Numbers only.');
                }
              }}
              onChange={(e) => {
                const filtered = filterNumericDraft(e.target.value, {
                  allowDecimal: true,
                  maxDecimals: 2,
                  maxIntegerDigits: 9,
                  label: 'Limit',
                });
                setLimit(filtered.value);
                setError(filtered.error ?? null);
              }}
              aria-invalid={Boolean(error)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </label>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-on-surface-variant">Icon</span>
          <div className="grid grid-cols-6 gap-1.5">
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
                  className={`h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${
                    selected
                      ? 'border-primary bg-primary-95 text-primary'
                      : 'border-outline-variant bg-surface-container-low/40 text-on-surface-variant hover:bg-primary-95 hover:text-primary'
                  }`}
                >
                  <CategoryIcon name={opt.name} className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        </div>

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
            {saving ? 'Adding…' : 'Add'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
