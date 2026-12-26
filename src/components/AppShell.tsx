import { ReactNode, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  LogOut,
  Moon,
  PieChart,
  Plus,
  ReceiptText,
  Search,
  Sparkles,
  Sun,
  TrendingUp,
  User,
  WalletCards,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useTheme } from '../context/ThemeContext';
import { RoutePath, TransactionType } from '../types/finance';
import { getMonthMeta } from '../utils/format';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';
import { QuickJumpModal } from './QuickJumpModal';

interface AppShellProps {
  activeRoute: 'overview' | 'transactions' | 'budgets' | 'profile' | 'statement' | 'assistant';
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
  children: ReactNode;
}

const MONTH_SWITCHER_ROUTES = new Set<AppShellProps['activeRoute']>([
  'overview',
  'transactions',
  'budgets',
  'statement',
]);

export function AppShell({ activeRoute, onNavigate, children }: AppShellProps) {
  const { selectedMonth, stepMonth, signOut, user, profile, currency, setEditingTransaction } =
    useFinance();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [addSheetOpen, setAddSheetOpen] = useState(false);

  const monthMeta = getMonthMeta(selectedMonth);
  const displayName = profile?.displayName || user?.displayName || 'Personal account';

  const handleNavigate = (route: RoutePath, txType?: TransactionType) => {
    if (route === 'add') {
      setEditingTransaction(null);
    }
    setAddSheetOpen(false);
    onNavigate(route, txType);
  };

  const handleSignOut = async () => {
    await signOut();
    onNavigate('home');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickJumpOpen((prev) => !prev);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.key.toLowerCase() === 'n' && !quickJumpOpen && !addSheetOpen) {
        e.preventDefault();
        setEditingTransaction(null);
        onNavigate('add', 'expense');
      } else if (e.key === '/' && !quickJumpOpen && !addSheetOpen) {
        const searchEl = document.querySelector<HTMLInputElement>('input[type="search"]');
        if (searchEl) {
          e.preventDefault();
          searchEl.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onNavigate, quickJumpOpen, addSheetOpen, setEditingTransaction]);

  const navItems: Array<{
    route: AppShellProps['activeRoute'];
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { route: 'overview', label: 'Overview', icon: LayoutDashboard },
    { route: 'transactions', label: 'Transactions', icon: ReceiptText },
    { route: 'budgets', label: 'Budgets', icon: PieChart },
    { route: 'statement', label: 'Statement', icon: FileText },
    { route: 'assistant', label: 'Ask AI', icon: Sparkles },
  ];

  const showMobileMonthSwitcher = MONTH_SWITCHER_ROUTES.has(activeRoute);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface text-on-surface">
      {/* Desktop Persistent Left Navigation Rail */}
      <aside className="print-hide hidden lg:flex w-60 shrink-0 bg-surface-container-lowest border-r border-outline-variant min-h-screen sticky top-0 h-screen flex-col justify-between p-gutter-lg">
        <div className="flex flex-col gap-gutter-lg">
          <BrandMark onClick={() => handleNavigate('overview')} />

          <div className="flex flex-col gap-gutter-sm">
            <button
              type="button"
              onClick={() => handleNavigate('add', 'expense')}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" strokeWidth={2.2} />
              <span>Add transaction</span>
            </button>

            <button
              type="button"
              onClick={() => setQuickJumpOpen(true)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded border border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:border-primary/40 font-body text-label-sm transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Quick jump…</span>
              </span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface-variant">
                ⌘K
              </kbd>
            </button>
          </div>

          <nav aria-label="Main navigation" className="flex flex-col gap-gutter-xs">
            {navItems.map(({ route, label, icon: Icon }) => {
              const active = activeRoute === route;
              return (
                <button
                  key={route}
                  type="button"
                  onClick={() => handleNavigate(route)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded font-body text-label-lg whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-primary-95 text-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" aria-hidden="true" strokeWidth={1.8} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-gutter-md">
          <PWAInstallButton variant="sidebar" />

          <div className="flex flex-col gap-2 pt-gutter-md border-t border-outline-variant">
            <button
              type="button"
              onClick={() => handleNavigate('profile')}
              aria-current={activeRoute === 'profile' ? 'page' : undefined}
              className={`flex items-center gap-3 min-w-0 p-1.5 -mx-1.5 rounded transition-colors text-left cursor-pointer ${
                activeRoute === 'profile'
                  ? 'bg-primary-95 text-primary'
                  : 'hover:bg-surface-container-low'
              }`}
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

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
                className="inline-flex items-center justify-center w-9 h-9 rounded border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-primary hover:border-primary/40 transition-colors cursor-pointer shrink-0"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="w-4 h-4" aria-hidden="true" strokeWidth={1.8} />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" strokeWidth={1.8} />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  void handleSignOut();
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-error hover:border-error/40 hover:bg-error-container/30 font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" strokeWidth={1.8} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top App Bar */}
      <header className="print-hide lg:hidden sticky top-0 z-30 bg-surface-container-lowest border-b border-outline-variant px-gutter-md py-2.5 flex items-center justify-between gap-2">
        <BrandMark onClick={() => handleNavigate('overview')} compact />

        <div className="flex items-center gap-2 shrink-0">
          {showMobileMonthSwitcher && (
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
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-primary hover:border-primary/40 transition-colors shrink-0 cursor-pointer"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" strokeWidth={1.8} />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" strokeWidth={1.8} />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('profile')}
            aria-label="Open profile"
            aria-current={activeRoute === 'profile' ? 'page' : undefined}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-full overflow-hidden border transition-colors shrink-0 cursor-pointer ${
              activeRoute === 'profile'
                ? 'border-primary ring-2 ring-primary-90'
                : 'border-outline-variant hover:border-primary'
            }`}
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="inline-flex items-center justify-center w-full h-full bg-primary-95 text-primary">
                <User className="w-4 h-4" aria-hidden="true" strokeWidth={1.9} />
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-gutter-md pb-24 lg:pb-page-margin lg:p-page-margin">
        <div className="max-w-[1200px] mx-auto flex flex-col gap-gutter-lg lg:gap-gutter-xl">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation (5-slot pattern) */}
      <nav
        aria-label="Mobile navigation"
        className="print-hide lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-container-lowest border-t border-outline-variant px-2 py-1.5 grid grid-cols-5 gap-1 items-center"
        style={{ paddingBottom: 'max(6px, env(safe-area-inset-bottom))' }}
      >
        <button
          type="button"
          onClick={() => handleNavigate('overview')}
          aria-current={activeRoute === 'overview' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded transition-colors cursor-pointer ${
            activeRoute === 'overview'
              ? 'bg-primary-95 text-primary'
              : 'text-on-surface-variant hover:text-primary'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
          <span className="font-body text-[11px] font-medium">Overview</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('budgets')}
          aria-current={activeRoute === 'budgets' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded transition-colors cursor-pointer ${
            activeRoute === 'budgets'
              ? 'bg-primary-95 text-primary'
              : 'text-on-surface-variant hover:text-primary'
          }`}
        >
          <PieChart className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
          <span className="font-body text-[11px] font-medium">Budgets</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => setAddSheetOpen(true)}
            aria-label="Quick actions"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary text-on-primary hover:bg-primary-container transition-colors cursor-pointer"
          >
            <Plus className="w-5 h-5" aria-hidden="true" strokeWidth={2.3} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleNavigate('assistant')}
          aria-current={activeRoute === 'assistant' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded transition-colors cursor-pointer ${
            activeRoute === 'assistant'
              ? 'bg-primary-95 text-primary'
              : 'text-on-surface-variant hover:text-primary'
          }`}
        >
          <Sparkles className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
          <span className="font-body text-[11px] font-medium">Ask AI</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigate('statement')}
          aria-current={activeRoute === 'statement' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded transition-colors cursor-pointer ${
            activeRoute === 'statement'
              ? 'bg-primary-95 text-primary'
              : 'text-on-surface-variant hover:text-primary'
          }`}
        >
          <FileText className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
          <span className="font-body text-[11px] font-medium">Statement</span>
        </button>
      </nav>

      {/* Mobile Quick Actions Bottom Sheet */}
      {addSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/45 dark:bg-black/65"
          onClick={() => setAddSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Quick actions"
        >
          <div
            className="w-full bg-surface-container-lowest border-t border-outline-variant rounded-t-xl p-gutter-md flex flex-col gap-gutter-sm"
            style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-1">
              <span className="font-body text-title-md text-on-surface">Quick actions</span>
              <button
                type="button"
                onClick={() => setAddSheetOpen(false)}
                aria-label="Close quick actions"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => handleNavigate('add', 'expense')}
                className="flex flex-col items-center justify-center gap-1.5 p-gutter-md rounded-md bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer"
              >
                <WalletCards className="w-5 h-5" aria-hidden="true" />
                <span>Add expense</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigate('add', 'income')}
                className="flex flex-col items-center justify-center gap-1.5 p-gutter-md rounded-md bg-success text-on-primary font-body text-label-lg hover:opacity-90 transition-colors cursor-pointer"
              >
                <TrendingUp className="w-5 h-5" aria-hidden="true" />
                <span>Add income</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleNavigate('transactions')}
              className="w-full flex items-center justify-center gap-2 px-gutter-md py-3 rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-body text-label-lg hover:bg-primary-95 hover:text-primary transition-colors cursor-pointer"
            >
              <ReceiptText className="w-4 h-4" aria-hidden="true" />
              <span>View all transactions</span>
            </button>
          </div>
        </div>
      )}

      <QuickJumpModal
        open={quickJumpOpen}
        onClose={() => setQuickJumpOpen(false)}
        onNavigate={handleNavigate}
      />
    </div>
  );
}
