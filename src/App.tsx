import { useCallback, useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NotchAlert } from './components/NotchAlert';
import { OfflineIndicator } from './components/OfflineIndicator';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { NotificationProvider } from './context/NotificationContext';
import { ThemeProvider } from './context/ThemeContext';
import { AssistantPage } from './pages/AssistantPage';
import { CategoryBudgetsPage } from './pages/CategoryBudgetsPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { QuickAddPage } from './pages/QuickAddPage';
import { SpendingOverviewPage } from './pages/SpendingOverviewPage';
import { StatementPage } from './pages/StatementPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { RoutePath, TransactionType } from './types/finance';

interface RouteState {
  route: RoutePath;
  txType: TransactionType;
}

function parseHash(): RouteState {
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (hash === 'login') return { route: 'login', txType: 'expense' };
  if (hash === 'overview') return { route: 'overview', txType: 'expense' };
  if (hash === 'transactions' || hash === 'ledger') return { route: 'transactions', txType: 'expense' };
  if (hash === 'budgets') return { route: 'budgets', txType: 'expense' };
  if (hash === 'profile') return { route: 'profile', txType: 'expense' };
  if (hash === 'statement' || hash === 'report') return { route: 'statement', txType: 'expense' };
  if (hash === 'assistant' || hash === 'chat' || hash === 'ask') {
    return { route: 'assistant', txType: 'expense' };
  }
  if (hash === 'add' || hash === 'add-expense') return { route: 'add', txType: 'expense' };
  if (hash === 'add-income') return { route: 'add', txType: 'income' };
  return { route: 'home', txType: 'expense' };
}

function toHash(route: RoutePath, txType: TransactionType): string {
  if (route === 'home') return '#/';
  if (route === 'login') return '#/login';
  if (route === 'overview') return '#/overview';
  if (route === 'transactions') return '#/transactions';
  if (route === 'budgets') return '#/budgets';
  if (route === 'profile') return '#/profile';
  if (route === 'statement') return '#/statement';
  if (route === 'assistant') return '#/assistant';
  return txType === 'income' ? '#/add-income' : '#/add-expense';
}

function AppRouter() {
  const { authReady, user } = useFinance();
  const [routeState, setRouteState] = useState<RouteState>(() => parseHash());

  useEffect(() => {
    const onHashChange = () => setRouteState(parseHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((route: RoutePath, txType: TransactionType = 'expense') => {
    const nextHash = toHash(route, txType);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setRouteState({ route, txType });
    window.scrollTo({ top: 0 });
  }, []);

  const isProtected =
    routeState.route === 'overview' ||
    routeState.route === 'transactions' ||
    routeState.route === 'budgets' ||
    routeState.route === 'profile' ||
    routeState.route === 'statement' ||
    routeState.route === 'assistant' ||
    routeState.route === 'add';

  // Wait for auth initialization before rendering protected routes
  if (isProtected && !authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-surface text-on-surface gap-gutter-sm">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-primary text-on-primary">
          <Wallet className="w-5 h-5" aria-hidden="true" />
        </span>
        <span className="font-body text-body-sm text-on-surface-variant">
          Opening Clearflow…
        </span>
      </div>
    );
  }

  // Gate protected routes behind Google Sign-In
  if (isProtected && !user) {
    return <LoginPage onNavigate={navigate} />;
  }

  // If already signed in and visiting login, go straight to overview
  if (routeState.route === 'login' && authReady && user) {
    return <SpendingOverviewPage onNavigate={navigate} />;
  }

  switch (routeState.route) {
    case 'login':
      return <LoginPage onNavigate={navigate} />;
    case 'overview':
      return <SpendingOverviewPage onNavigate={navigate} />;
    case 'transactions':
      return <TransactionsPage onNavigate={navigate} />;
    case 'budgets':
      return <CategoryBudgetsPage onNavigate={navigate} />;
    case 'profile':
      return <ProfilePage onNavigate={navigate} />;
    case 'statement':
      return <StatementPage onNavigate={navigate} />;
    case 'assistant':
      return <AssistantPage onNavigate={navigate} />;
    case 'add':
      return <QuickAddPage initialType={routeState.txType} onNavigate={navigate} />;
    case 'home':
    default:
      return <HomePage onNavigate={navigate} />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <NotificationProvider>
          <FinanceProvider>
            <NotchAlert />
            <AppRouter />
            <OfflineIndicator />
          </FinanceProvider>
        </NotificationProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
