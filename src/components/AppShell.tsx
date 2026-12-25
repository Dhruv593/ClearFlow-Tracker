import { ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  LogOut,
  PieChart,
  Plus,
  PlusCircle,
  Sparkles,
  User,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { RoutePath, TransactionType } from '../types/finance';
import { getMonthMeta } from '../utils/format';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  activeRoute: 'overview' | 'budgets' | 'profile' | 'statement' | 'assistant';
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
  children: ReactNode;
}

export function AppShell({ activeRoute, onNavigate, children }: AppShellProps) {
  const { selectedMonth, stepMonth, signOut, user, profile, currency } = useFinance();
  const monthMeta = getMonthMeta(selectedMonth);
  const displayName = profile?.displayName || user?.displayName || 'Personal account';

  const handleSignOut = async () => {
    await signOut();
    onNavigate('home');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface text-on-surface">
      {/* Desktop Persistent Left Navigation Rail */}
      <aside className="hidden lg:flex w-60 shrink-0 bg-surface-container-lowest border-r border-outline-variant min-h-screen sticky top-0 h-screen flex-col justify-between p-gutter-lg">
        <div className="flex flex-col gap-gutter-xl">
          <BrandMark onClick={() => onNavigate('overview')} />

          <nav aria-label="Main navigation" className="flex flex-col gap-gutter-xs">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              aria-current={activeRoute === 'overview' ? 'page' : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded font-body text-label-lg whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                activeRoute === 'overview'
                  ? 'bg-primary-95 text-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <LayoutDashboard className="w-5 h-5 shrink-0" aria-hidden="true" strokeWidth={1.8} />
              <span>Overview</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              aria-current={activeRoute === 'budgets' ? 'page' : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded font-body text-label-lg whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                activeRoute === 'budgets'
                  ? 'bg-primary-95 text-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <PieChart className="w-5 h-5 shrink-0" aria-hidden="true" strokeWidth={1.8} />
              <span>Budgets</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('add', 'expense')}
              className="flex items-center gap-3 px-3 py-2.5 rounded text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-body text-label-lg whitespace-nowrap transition-colors duration-150 cursor-pointer"
            >
              <PlusCircle className="w-5 h-5 shrink-0" aria-hidden="true" strokeWidth={1.8} />
              <span>Add expense</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('statement')}
              aria-current={activeRoute === 'statement' ? 'page' : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded font-body text-label-lg whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                activeRoute === 'statement'
                  ? 'bg-primary-95 text-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <FileText className="w-5 h-5 shrink-0" aria-hidden="true" strokeWidth={1.8} />
              <span>Statement</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              aria-current={activeRoute === 'assistant' ? 'page' : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded font-body text-label-lg whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                activeRoute === 'assistant'
                  ? 'bg-primary-95 text-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <Sparkles className="w-5 h-5 shrink-0" aria-hidden="true" strokeWidth={1.8} />
              <span>Ask AI</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              aria-current={activeRoute === 'profile' ? 'page' : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded font-body text-label-lg whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                activeRoute === 'profile'
                  ? 'bg-primary-95 text-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <User className="w-5 h-5 shrink-0" aria-hidden="true" strokeWidth={1.8} />
              <span>Profile</span>
            </button>
          </nav>
        </div>

        <div className="flex flex-col gap-gutter-md">
          <PWAInstallButton variant="sidebar" />

          <div className="flex flex-col gap-2 pt-gutter-md border-t border-outline-variant">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="flex items-center gap-3 min-w-0 p-1.5 -mx-1.5 rounded hover:bg-surface-container-low transition-colors text-left cursor-pointer"
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0 border border-outline-variant"
                />
              ) : (
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary-95 text-primary shrink-0">
                  <User className="w-4 h-4" aria-hidden="true" strokeWidth={1.9} />
                </span>
              )}
              <div className="flex flex-col min-w-0">
                <span className="font-body text-label-sm text-on-surface truncate">
                  {displayName}
                </span>
                <span className="font-body text-body-sm text-on-surface-variant truncate">
                  {currency} · Profile
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                void handleSignOut();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-error hover:border-error/40 hover:bg-error-container/30 font-body text-label-sm transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" strokeWidth={1.8} />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top App Bar */}
      <header className="print-hide lg:hidden sticky top-0 z-30 bg-surface-container-lowest border-b border-outline-variant px-gutter-md py-3 flex items-center justify-between gap-gutter-sm">
        <BrandMark onClick={() => onNavigate('overview')} compact />

        <div className="flex items-center gap-2 shrink-0">
          {activeRoute === 'overview' ? (
            <div className="inline-flex items-center gap-0.5 bg-surface-container-low border border-outline-variant rounded px-1 py-0.5">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                aria-label="Previous month"
                className="inline-flex items-center justify-center w-6 h-6 rounded-sm text-on-surface-variant hover:text-primary cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="font-body text-label-sm text-on-surface tabular-nums px-1 whitespace-nowrap">
                {monthMeta.shortLabel}
              </span>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                aria-label="Next month"
                className="inline-flex items-center justify-center w-6 h-6 rounded-sm text-on-surface-variant hover:text-primary cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : activeRoute === 'budgets' ? (
            <button
              type="button"
              onClick={() => onNavigate('add', 'expense')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary font-body text-label-sm transition-colors duration-150 hover:bg-primary-container whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add</span>
            </button>
          ) : null}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-gutter-md pb-24 lg:pb-page-margin lg:p-page-margin">
        <div className="max-w-[1200px] mx-auto flex flex-col gap-gutter-lg lg:gap-gutter-xl">
          {children}
        </div>
      </main>

      {/* Bottom Mobile Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-container-lowest border-t border-outline-variant px-gutter-sm py-2 grid grid-cols-4 gap-gutter-xs"
      >
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          aria-current={activeRoute === 'overview' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded transition-colors cursor-pointer ${
            activeRoute === 'overview'
              ? 'bg-primary-95 text-primary'
              : 'text-on-surface-variant hover:text-primary'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
          <span className="font-body text-label-sm">Overview</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('budgets')}
          aria-current={activeRoute === 'budgets' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded transition-colors cursor-pointer ${
            activeRoute === 'budgets'
              ? 'bg-primary-95 text-primary'
              : 'text-on-surface-variant hover:text-primary'
          }`}
        >
          <PieChart className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
          <span className="font-body text-label-sm">Budgets</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('add', 'expense')}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
        >
          <PlusCircle className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
          <span className="font-body text-label-sm">Add</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('profile')}
          aria-current={activeRoute === 'profile' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded transition-colors cursor-pointer ${
            activeRoute === 'profile'
              ? 'bg-primary-95 text-primary'
              : 'text-on-surface-variant hover:text-primary'
          }`}
        >
          <User className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
          <span className="font-body text-label-sm">Profile</span>
        </button>
      </nav>
    </div>
  );
}
