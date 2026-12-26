import { FormEvent, useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  busyLabel?: string;
  confirmKeyword?: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
}

export function ConfirmActionModal({
  open,
  title,
  description,
  confirmLabel,
  busyLabel = 'Working…',
  confirmKeyword,
  busy = false,
  onClose,
  onConfirm,
}: ConfirmActionModalProps) {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (!open) return;
    setTyped('');
  }, [open]);

  useEffect(() => {
    if (!open || busy) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const keywordMatched =
    !confirmKeyword || typed.trim().toUpperCase() === confirmKeyword.toUpperCase();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!keywordMatched || busy) return;
    void onConfirm();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 dark:bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md shadow-[0_16px_40px_rgba(0,0,0,0.2)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-error-container text-on-error-container shrink-0">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="confirm-action-title"
              className="font-headline text-title-lg text-on-surface truncate"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="font-body text-body-sm text-on-surface-variant leading-relaxed">
          {description}
        </p>

        {confirmKeyword && (
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-on-surface-variant">
              Type <strong className="font-mono text-on-surface">{confirmKeyword}</strong> to confirm
            </span>
            <input
              type="text"
              autoFocus
              disabled={busy}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={confirmKeyword}
              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant font-mono text-body-md text-on-surface placeholder:text-outline focus:border-error focus:ring-2 focus:ring-error-container focus:outline-none disabled:opacity-60"
            />
          </label>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-2 border-t border-outline-variant">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-body text-label-sm hover:bg-surface-container-low transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !keywordMatched}
            className="w-full sm:w-auto px-4 py-2 rounded bg-error text-on-error font-body text-label-sm hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-45"
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
