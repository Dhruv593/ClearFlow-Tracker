import { FormEvent, useEffect, useState } from 'react';
import { ModalShell } from './ModalShell';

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

  const keywordMatched =
    !confirmKeyword || typed.trim().toUpperCase() === confirmKeyword.toUpperCase();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!keywordMatched || busy) return;
    void onConfirm();
  };

  return (
    <ModalShell
      open={open}
      title={title}
      onClose={onClose}
      disabled={busy}
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <p className="font-body text-body-sm text-on-surface-variant leading-relaxed">
          {description}
        </p>

        {confirmKeyword && (
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-on-surface-variant">
              Type <strong className="font-mono text-on-surface">{confirmKeyword}</strong> to confirm
            </span>
            <input
              type="text"
              autoFocus
              disabled={busy}
              maxLength={32}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={confirmKeyword}
              className="w-full px-3 py-2 rounded-lg bg-surface-container-low/50 border border-outline-variant font-mono text-body-md text-on-surface placeholder:text-outline focus:bg-surface-container-lowest focus:border-error focus:ring-2 focus:ring-error-container focus:outline-none disabled:opacity-60"
            />
          </label>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-variant/70">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low font-body text-label-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !keywordMatched}
            className="px-4 py-2 rounded-lg bg-error text-on-error font-body text-label-sm hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-45"
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
