import { KeyboardEvent, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { sanitizeSafeText, VALIDATION_LIMITS } from '../domain/validation';
import { BudgetCategory, BudgetIconName } from '../types/finance';

interface InlineQuickCategoryProps {
  categories: BudgetCategory[];
  disabled?: boolean;
  onAddCategory: (name: string, limit: number, icon: BudgetIconName) => Promise<BudgetCategory>;
  onSelectCategory: (categoryId: string) => void;
  buttonLabel?: string;
  compact?: boolean;
}

/**
 * Lightweight name-only inline category creator (Option 2).
 * Creates the category with default icon ('category') and 0 limit, or selects
 * an existing category immediately if the user types a duplicate name.
 */
export function InlineQuickCategory({
  categories,
  disabled = false,
  onAddCategory,
  onSelectCategory,
  buttonLabel = 'New category',
  compact = false,
}: InlineQuickCategoryProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const openCreator = () => {
    setError(null);
    setName('');
    setOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const closeCreator = () => {
    if (busy) return;
    setOpen(false);
    setName('');
    setError(null);
  };

  const handleConfirm = async () => {
    setError(null);
    let cleanName = '';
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

    const duplicate = categories.find(
      (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      onSelectCategory(duplicate.id);
      setOpen(false);
      setName('');
      return;
    }

    setBusy(true);
    try {
      const created = await onAddCategory(cleanName, 0, 'category');
      onSelectCategory(created.id);
      setOpen(false);
      setName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add category.');
    } finally {
      setBusy(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      void handleConfirm();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeCreator();
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={openCreator}
        className={`inline-flex items-center gap-1 font-body text-label-sm text-primary hover:underline cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 ${
          compact ? '' : 'px-2.5 py-1.5 rounded border border-dashed border-primary/45 hover:bg-primary-95/60 hover:no-underline transition-colors'
        }`}
      >
        <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{buttonLabel}</span>
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-1 w-full">
      <div className="flex items-center gap-1.5">
        <input
          ref={inputRef}
          type="text"
          maxLength={VALIDATION_LIMITS.CATEGORY_NAME_MAX}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          disabled={busy || disabled}
          placeholder="Category name (e.g. Medical)"
          aria-label="New category name"
          aria-invalid={Boolean(error)}
          className={`flex-1 min-w-0 px-2.5 py-1.5 rounded bg-surface-container-lowest border text-body-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 disabled:opacity-60 ${
            error
              ? 'border-error focus:border-error focus:ring-error-container'
              : 'border-outline-variant focus:border-primary focus:ring-primary-90'
          }`}
        />
        <button
          type="button"
          disabled={busy || disabled}
          onClick={() => {
            void handleConfirm();
          }}
          className="px-3 py-1.5 rounded bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {busy ? 'Adding…' : 'Add'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={closeCreator}
          aria-label="Cancel new category"
          className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      {error && (
        <span role="alert" className="font-body text-[12px] text-error">
          {error}
        </span>
      )}
    </div>
  );
}
