import { ReactNode, useEffect, useState } from 'react';
import {
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Moon,
  PieChart,
  Plus,
  ReceiptText,
  Search,
  Sun,
  TrendingUp,
  User,
  WalletCards,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useTheme } from '../context/ThemeContext';
import { RoutePath, TransactionType } from '../types/finance';
import { BrandMark } from './BrandMark';
import { MonthPicker } from './MonthPicker';
import { OverviewVoiceHub } from './OverviewVoiceHub';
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
  const {
    selectedMonth,
    setSelectedMonth,
    stepMonth,
    signOut,
    user,
    profile,
    currency,
    setEditingTransaction,
  } = useFinance();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [addSheetOpen, setAddSheetOpen] = useState(false);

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
    { route: 'budgets', label: 'Budgets & bills', icon: PieChart },
    { route: 'statement', label: 'Statement', icon: FileText },
    { route: 'assistant', label: 'Chat', icon: MessageSquareText },
  ];

  const showMobileMonthSwitcher = MONTH_SWITCHER_ROUTES.has(activeRoute);
  const isChatRoute = activeRoute === 'assistant';

  return (
    <div
      className={`overflow-x-clip flex flex-col lg:flex-row bg-surface text-on-surface ${
        isChatRoute ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
      }`}
    >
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
                <span className="truncate">Go to page…</span>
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
      <header
        className={`print-hide lg:hidden z-30 bg-surface-container-lowest border-b border-outline-variant px-3 sm:px-gutter-md py-2 flex items-center justify-between gap-2 w-full min-w-0 shrink-0 ${
          isChatRoute ? '' : 'sticky top-0'
        }`}
      >
        <BrandMark onClick={() => handleNavigate('overview')} compact />

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
          {showMobileMonthSwitcher && (
            <MonthPicker
              value={selectedMonth}
              onChange={setSelectedMonth}
              onStep={stepMonth}
              compact
              align="right"
            />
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
      <main
        className={`flex-1 min-w-0 ${
          isChatRoute
            ? 'min-h-0 flex flex-col overflow-hidden p-0'
            : activeRoute === 'profile'
            ? 'p-4 lg:p-7 pb-24 lg:pb-7'
            : activeRoute === 'transactions'
            ? 'p-4 lg:p-7 pb-24 lg:pb-24'
            : 'p-4 lg:p-7 pb-36 lg:pb-24'
        }`}
      >
        {isChatRoute ? (
          children
        ) : (
          <div className="max-w-[1200px] mx-auto flex flex-col gap-4 lg:gap-5">
            {children}
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation (5-slot pattern) */}
      <nav
        aria-label="Mobile navigation"
        className={`print-hide lg:hidden z-30 bg-surface-container-lowest border-t border-outline-variant px-2 py-1.5 grid grid-cols-5 gap-1 items-center ${
          isChatRoute ? 'shrink-0' : 'fixed bottom-0 inset-x-0'
        }`}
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
          onClick={() => handleNavigate('transactions')}
          aria-current={activeRoute === 'transactions' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded transition-colors cursor-pointer ${
            activeRoute === 'transactions'
              ? 'bg-primary-95 text-primary'
              : 'text-on-surface-variant hover:text-primary'
          }`}
        >
          <ReceiptText className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
          <span className="font-body text-[11px] font-medium">Activity</span>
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
          <MessageSquareText className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
          <span className="font-body text-[11px] font-medium">Chat</span>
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
              onClick={() => handleNavigate('statement')}
              className="w-full flex items-center justify-center gap-2 px-gutter-md py-3 rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-body text-label-lg hover:bg-primary-95 hover:text-primary transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Monthly statement</span>
            </button>
          </div>
        </div>
      )}

      {activeRoute !== 'assistant' && activeRoute !== 'profile' && (
        <OverviewVoiceHub
          onNavigate={handleNavigate}
          hideMobileFab={activeRoute === 'transactions'}
        />
      )}

      <QuickJumpModal
        open={quickJumpOpen}
        onClose={() => setQuickJumpOpen(false)}
        onNavigate={handleNavigate}
      />
    </div>
  );
}
