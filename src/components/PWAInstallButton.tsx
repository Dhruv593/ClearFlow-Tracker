import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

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

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/65 p-gutter-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div className="w-full max-w-sm rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h3 id="ios-install-title" className="font-body text-title-md text-on-surface">
                  Install on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="inline-flex items-center justify-center w-8 h-8 rounded border border-outline-variant text-on-surface-variant hover:bg-primary-95 hover:text-primary cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="font-body text-body-sm text-on-surface-variant flex flex-col gap-2 list-decimal list-inside">
                <li>
                  Tap the{' '}
                  <span className="inline-flex items-center gap-1 font-medium text-on-surface">
                    <Share className="w-3.5 h-3.5 inline" aria-hidden="true" /> Share
                  </span>{' '}
                  button in Safari.
                </li>
                <li>
                  Scroll down and tap{' '}
                  <span className="font-medium text-on-surface">Add to Home Screen</span>.
                </li>
                <li>
                  Tap <span className="font-medium text-on-surface">Add</span> to launch Clearflow
                  like an app.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
