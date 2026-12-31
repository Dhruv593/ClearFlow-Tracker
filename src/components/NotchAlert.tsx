import { AlertCircle, Check, Info, X } from 'lucide-react';
import { useNotchAlert } from '../context/NotificationContext';

export function NotchAlert() {
  const { alert, exiting, paused, dismissAlert, pauseAlert, resumeAlert } = useNotchAlert();

  if (!alert) return null;

  const isError = alert.tone === 'error';
  const isSuccess = alert.tone === 'success';

  const iconContainerClass = isSuccess
    ? 'bg-success-container/70 text-success'
    : isError
    ? 'bg-error-container/70 text-error'
    : 'bg-primary-95 text-primary';

  const progressBarClass = isSuccess
    ? 'bg-success/60'
    : isError
    ? 'bg-error/60'
    : 'bg-primary/60';

  return (
    <div
      key={alert.id}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      onMouseEnter={pauseAlert}
      onMouseLeave={resumeAlert}
      onFocus={pauseAlert}
      onBlur={resumeAlert}
      className={`fixed left-1/2 top-3 z-[100] pointer-events-auto max-w-[calc(100vw-24px)] sm:max-w-md min-w-[240px] ${
        exiting ? 'animate-notch-out' : 'animate-notch-in'
      }`}
      style={{ top: 'max(12px, env(safe-area-inset-top))' }}
    >
      <div className="relative overflow-hidden rounded-2xl bg-surface-container-lowest/95 backdrop-blur-xl text-on-surface border border-outline-variant/80 shadow-[0_8px_24px_rgba(16,24,40,0.12)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)] pl-2.5 pr-2 py-2 flex items-center gap-2.5">
        <span
          className={`inline-flex items-center justify-center w-6 h-6 rounded-full shrink-0 ${iconContainerClass}`}
          aria-hidden="true"
        >
          {isSuccess ? (
            <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
          ) : isError ? (
            <AlertCircle className="w-3.5 h-3.5" strokeWidth={2.2} />
          ) : (
            <Info className="w-3.5 h-3.5" strokeWidth={2.2} />
          )}
        </span>

        <div className="flex flex-col min-w-0 flex-1 pr-1">
          <span className="font-body text-[13px] font-semibold leading-tight text-on-surface break-words">
            {alert.title}
          </span>
          {alert.description && (
            <span className="font-body text-[11px] leading-snug text-on-surface-variant break-words line-clamp-3 mt-0.5">
              {alert.description}
            </span>
          )}
        </div>

        {alert.action && (
          <button
            type="button"
            onClick={() => {
              const fn = alert.action?.onClick;
              dismissAlert();
              if (fn) void fn();
            }}
            className="px-2.5 py-1 rounded-full bg-primary-95 text-primary hover:bg-primary-90 font-body text-[12px] font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            {alert.action.label}
          </button>
        )}

        <button
          type="button"
          onClick={dismissAlert}
          aria-label="Dismiss notification"
          className="inline-flex items-center justify-center w-6 h-6 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        {!exiting && (
          <span
            aria-hidden="true"
            className={`absolute bottom-0 left-4 right-4 h-[2px] rounded-full animate-notch-progress ${progressBarClass}`}
            style={{
              animationDuration: `${alert.durationMs}ms`,
              animationPlayState: paused ? 'paused' : 'running',
            }}
          />
        )}
      </div>
    </div>
  );
}
