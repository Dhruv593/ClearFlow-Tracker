import { useState } from 'react';
import { Download, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ModalShell } from './ModalShell';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact';
}

export function PWAInstallButton({ variant = 'sidebar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className={
          variant === 'compact'
            ? 'inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-primary font-body text-label-sm hover:bg-primary-95 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'w-full flex items-center justify-center gap-2 px-3 py-2 rounded border border-outline-variant bg-surface-container-lowest text-primary font-body text-label-sm hover:bg-primary-95 transition-colors whitespace-nowrap cursor-pointer'
        }
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" strokeWidth={1.8} />
        <span>Install app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'compact'
              ? 'inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-primary font-body text-label-sm hover:bg-primary-95 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
              : 'w-full flex items-center justify-center gap-2 px-3 py-2 rounded border border-outline-variant bg-surface-container-lowest text-primary font-body text-label-sm hover:bg-primary-95 transition-colors whitespace-nowrap cursor-pointer'
          }
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" strokeWidth={1.8} />
          <span>Install app</span>
        </button>

        <ModalShell
          open={showIOSGuide}
          title="Install app"
          onClose={() => setShowIOSGuide(false)}
          maxWidth="xs"
        >
          <ol className="font-body text-body-sm text-on-surface-variant flex flex-col gap-2 list-decimal list-inside">
            <li>
              Tap{' '}
              <span className="inline-flex items-center gap-1 font-medium text-on-surface">
                <Share className="w-3.5 h-3.5 inline" aria-hidden="true" /> Share
              </span>{' '}
              in Safari.
            </li>
            <li>
              Tap <span className="font-medium text-on-surface">Add to Home Screen</span>.
            </li>
            <li>
              Tap <span className="font-medium text-on-surface">Add</span>.
            </li>
          </ol>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            className="w-full py-2 rounded-lg bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container transition-colors cursor-pointer"
          >
            Done
          </button>
        </ModalShell>
      </>
    );
  }

  return null;
}
