import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useNotchAlert } from '../context/NotificationContext';
import { RoutePath } from '../types/finance';

interface LoginPageProps {
  onNavigate: (route: RoutePath) => void;
}

export function LoginPage({ onNavigate }: LoginPageProps) {
  const { signInWithGoogle } = useFinance();
  const { showAlert } = useNotchAlert();
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleContinue = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithGoogle();
      onNavigate('overview');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      let friendly = msg;
      if (msg.includes('popup-closed-by-user')) {
        friendly = 'Sign-in was cancelled. Please try again.';
      } else if (msg.includes('popup-blocked')) {
        friendly = 'Popup was blocked by your browser. Please allow popups and try again.';
      }
      setError(friendly);
      showAlert({
        tone: 'error',
        title: 'Sign-in failed',
        description: friendly,
      });
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Minimal Auth Header */}
      <header className="w-full px-gutter-md sm:px-gutter-lg lg:px-page-margin py-3 sm:py-gutter-md">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-1.5 sm:gap-2 text-on-surface-variant hover:text-primary font-body text-label-lg transition-colors duration-150 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            <span className="sm:hidden">Back</span>
            <span className="hidden sm:inline">Back to home</span>
          </button>
        </div>
      </header>

      {/* Centered Login Card */}
      <main className="flex-1 flex items-center justify-center p-gutter-md sm:p-gutter-lg">
        <article className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col items-center text-center gap-gutter-sm">
            <img
              src="/assets/aistudio/clearflow_app_icon_primary_512_d8676ee5.png"
              alt="Clearflow"
              width={48}
              height={48}
              className="w-12 h-12 rounded-[10px] object-contain select-none"
            />
            <h1 className="font-headline text-headline-md sm:text-headline-lg text-on-surface pt-gutter-xs">
              Log in to Clearflow
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Sign in with your Google account to access your expenses and budgets.
            </p>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <button
              type="button"
              onClick={() => {
                void handleGoogleContinue();
              }}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-3 px-gutter-md py-3 rounded bg-surface-container-lowest text-on-surface border border-outline-variant font-body text-label-lg transition-colors duration-150 hover:bg-primary-95 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 cursor-pointer disabled:opacity-60"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.15 7.21 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.03 14.02c-.25-.73-.39-1.51-.39-2.32s.14-1.59.39-2.32V6.24H1.03C.37 7.55 0 9.03 0 11.7s.37 4.15 1.03 5.46l4-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.85 1.03 6.86l4 3.14c.98-2.94 3.73-5.25 6.97-5.25z"
                />
              </svg>
              <span>{signingIn ? 'Signing in…' : 'Continue with Google'}</span>
            </button>

            {error && (
              <p role="alert" className="font-body text-body-sm text-error text-center">
                {error}
              </p>
            )}
          </div>
        </article>
      </main>
    </div>
  );
}
