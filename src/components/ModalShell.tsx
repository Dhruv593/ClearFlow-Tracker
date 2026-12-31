import { ReactNode, useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalShellProps {
  open: boolean;
  title: string;
  onClose: () => void;
  disabled?: boolean;
  maxWidth?: 'xs' | 'sm' | 'md';
  children: ReactNode;
  ariaLabel?: string;
}

const WIDTH_CLASS: Record<NonNullable<ModalShellProps['maxWidth']>, string> = {
  xs: 'sm:max-w-[360px]',
  sm: 'sm:max-w-[400px]',
  md: 'sm:max-w-[440px]',
};

/**
 * Shared minimal modal frame used across the app for consistent spacing,
 * clean typography, subtle backdrop blur, and compact mobile layout.
 */
export function ModalShell({
  open,
  title,
  onClose,
  disabled = false,
  maxWidth = 'sm',
  children,
  ariaLabel,
}: ModalShellProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disabled) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, disabled, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
      onClick={(e) => {
        if (e.target === e.currentTarget && !disabled) onClose();
      }}
    >
      <div
        className={`w-full ${WIDTH_CLASS[maxWidth]} max-h-[90dvh] overflow-y-auto rounded-xl bg-surface-container-lowest border border-outline-variant shadow-[0_20px_50px_rgba(0,0,0,0.22)] p-5 flex flex-col gap-4`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-headline text-[17px] font-semibold tracking-tight text-on-surface truncate">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={disabled}
            aria-label="Close"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
