import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileText,
  PiggyBank,
  Search,
  Sparkles,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { BudgetProgressRow } from '../components/BudgetProgressRow';
import { DailySpendingChart } from '../components/DailySpendingChart';
import { TransactionTable } from '../components/TransactionTable';
import { useFinance } from '../context/FinanceContext';
import { RoutePath, TransactionType } from '../types/finance';
import {
  formatCurrency,
  getDailySpendingSeries,
  getMonthMeta,
} from '../utils/format';

interface SpendingOverviewPageProps {
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

type TxFilter = 'all' | 'expense' | 'income';

export function SpendingOverviewPage({ onNavigate }: SpendingOverviewPageProps) {
  const {
    selectedMonth,
    stepMonth,
    categories,
    transactions,
    profile,
    currency,
    dateFormat,
    loadingCategories,
    loadingTransactions,
    dataError,
    seeding,
    getCategorySpent,
    deleteTransaction,
    loadStarterWorkspace,
    clearError,
  } = useFinance();

  const [txFilter, setTxFilter] = useState<TxFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllRows, setShowAllRows] = useState(false);

  const monthMeta = getMonthMeta(selectedMonth, dateFormat);

  const totalIncome = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'income')
        .reduce((acc, t) => acc + t.amount, 0),
    [transactions]
  );

  const totalExpenses = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'expense')
        .reduce((acc, t) => acc + t.amount, 0),
    [transactions]
  );

  const netSavings = totalIncome - totalExpenses;

  const dailySeries = useMemo(
    () => getDailySpendingSeries(transactions, selectedMonth, dateFormat),
    [transactions, selectedMonth, dateFormat]
  );

  const hasActiveFilter = txFilter !== 'all' || searchQuery.trim().length > 0;

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      const matchType = txFilter === 'all' || tx.type === txFilter;
      const matchQuery =
        q.length === 0 ||
        tx.merchant.toLowerCase().includes(q) ||
        tx.categoryLabel.toLowerCase().includes(q);
      return matchType && matchQuery;
    });
  }, [transactions, txFilter, searchQuery]);

  const visibleTransactions =
    hasActiveFilter || showAllRows ? filteredTransactions : filteredTransactions.slice(0, 6);

  const hasMoreRows = !hasActiveFilter && filteredTransactions.length > 6;
  const topCategories = categories.slice(0, 4);
  const canSeedStarter =
    !loadingCategories &&
    !loadingTransactions &&
    categories.length === 0 &&
    transactions.length === 0 &&
    profile &&
    !profile.seededSampleData;

  return (
    <AppShell activeRoute="overview" onNavigate={onNavigate}>
      {/* Desktop Page Header */}
      <header className="hidden lg:flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-on-surface">Spending overview</h1>
          <div className="inline-flex items-center gap-1 bg-surface-container-lowest border border-outline-variant rounded px-1.5 py-1">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              aria-label="Previous month"
              className="inline-flex items-center justify-center w-6 h-6 rounded-sm text-on-surface-variant hover:bg-primary-95 hover:text-primary transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="font-body text-label-sm text-on-surface tabular-nums px-1.5 min-w-[106px] text-center">
              {monthMeta.label}
            </span>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              aria-label="Next month"
              className="inline-flex items-center justify-center w-6 h-6 rounded-sm text-on-surface-variant hover:bg-primary-95 hover:text-primary transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 rounded bg-primary-95 text-primary border border-primary/20 font-body text-label-lg transition-colors duration-150 hover:bg-primary-90 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Ask AI</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('statement')}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-lg transition-colors duration-150 hover:bg-primary-95 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>Statement</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('add', 'expense')}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 rounded bg-primary text-on-primary font-body text-label-lg transition-colors duration-150 hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <WalletCards className="w-4 h-4" aria-hidden="true" />
            <span>Expense</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('add', 'income')}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 rounded bg-success text-on-primary font-body text-label-lg transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-success focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <TrendingUp className="w-4 h-4" aria-hidden="true" />
            <span>Income</span>
          </button>
        </div>
      </header>

      {/* Mobile Heading & Quick Actions */}
      <div className="lg:hidden flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-headline text-headline-md text-on-surface truncate">Spending overview</h1>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              aria-label="Ask AI"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-primary-95 text-primary border border-primary/20 font-body text-label-sm hover:bg-primary-90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Ask AI</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('statement')}
              aria-label="Statement"
              className="inline-flex items-center justify-center p-1.5 rounded bg-surface-container-lowest text-primary border border-outline-variant hover:bg-primary-95 transition-colors shrink-0 cursor-pointer"
            >
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <button
            type="button"
            onClick={() => onNavigate('add', 'expense')}
            className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-2.5 rounded bg-primary text-on-primary font-body text-label-lg transition-colors duration-150 hover:bg-primary-container whitespace-nowrap cursor-pointer"
          >
            <WalletCards className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add expense</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('add', 'income')}
            className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-2.5 rounded bg-success text-on-primary font-body text-label-lg transition-colors duration-150 hover:opacity-90 whitespace-nowrap cursor-pointer"
          >
            <TrendingUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add income</span>
          </button>
        </div>
      </div>

      {/* Inline Error Banner */}
      {dataError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 px-gutter-md py-3 rounded-md bg-error-container text-on-error-container"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="font-body text-body-sm">{dataError}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            className="font-body text-label-sm underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Optional First-Time Starter Setup Banner (explicit user click, never auto-seeded) */}
      {canSeedStarter && (
        <section className="bg-primary-95 border border-primary-90 rounded-md p-gutter-md lg:p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-body text-title-md text-primary-10">
              Your workspace is ready
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Start fresh by adding a transaction, or load starter categories and sample entries for{' '}
              {monthMeta.label}.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => {
              void loadStarterWorkspace();
            }}
            className="px-gutter-md py-2 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {seeding ? 'Loading…' : 'Load starter data'}
          </button>
        </section>
      )}

      {/* Summary Metrics */}
      <section
        aria-label="Monthly summary"
        className="grid grid-cols-2 md:grid-cols-3 gap-gutter-sm lg:gap-gutter-lg items-stretch"
      >
        {/* Income Card */}
        <article className="order-2 md:order-1 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs lg:gap-gutter-sm h-full">
          <header className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-label-sm text-on-surface-variant">
              <span className="md:hidden">Income</span>
              <span className="hidden md:inline">Monthly income</span>
            </span>
            <TrendingUp className="w-4 h-4 md:w-5 md:h-5 text-success shrink-0" aria-hidden="true" />
          </header>
          <p className="font-headline text-headline-md md:text-display-lg text-on-surface tabular-nums">
            {loadingTransactions ? '—' : formatCurrency(totalIncome, true, currency)}
          </p>
        </article>

        {/* Expenses Card */}
        <article className="order-3 md:order-2 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs lg:gap-gutter-sm h-full">
          <header className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-label-sm text-on-surface-variant">
              <span className="md:hidden">Expenses</span>
              <span className="hidden md:inline">Monthly expenses</span>
            </span>
            <WalletCards className="w-4 h-4 md:w-5 md:h-5 text-primary shrink-0" aria-hidden="true" />
          </header>
          <p className="font-headline text-headline-md md:text-display-lg text-on-surface tabular-nums">
            {loadingTransactions ? '—' : formatCurrency(totalExpenses, true, currency)}
          </p>
        </article>

        {/* Net Savings Card */}
        <article className="order-1 md:order-3 col-span-2 md:col-span-1 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs lg:gap-gutter-sm h-full">
          <header className="flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-label-sm text-on-surface-variant">Net savings</span>
            <PiggyBank className="w-4 h-4 md:w-5 md:h-5 text-primary shrink-0" aria-hidden="true" />
          </header>
          <p
            className={`font-headline text-display-lg-mobile md:text-display-lg tabular-nums ${
              netSavings < 0 ? 'text-error' : 'text-primary'
            }`}
          >
            {loadingTransactions
              ? '—'
              : netSavings < 0
              ? `-${formatCurrency(Math.abs(netSavings), true, currency)}`
              : formatCurrency(netSavings, true, currency)}
          </p>
        </article>
      </section>

      {/* Daily Spending Chart */}
      <section aria-label="Daily spending chart">
        <DailySpendingChart
          points={dailySeries}
          rangeLabel={monthMeta.rangeLabel}
          currency={currency}
        />
      </section>

      {/* Main Workspace Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Budget Limits Preview */}
        <div className="order-1 lg:order-2 lg:col-span-4 flex flex-col gap-gutter-sm lg:gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-body text-title-md lg:text-title-lg text-on-surface">
              Budget limits
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-primary font-body text-label-lg hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md lg:gap-gutter-lg">
            {loadingCategories ? (
              <p className="font-body text-body-sm text-on-surface-variant">Loading limits…</p>
            ) : topCategories.length === 0 ? (
              <div className="flex flex-col gap-2">
                <p className="font-body text-body-sm text-on-surface-variant">
                  No categories configured yet.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('budgets')}
                  className="self-start text-primary font-body text-label-sm hover:underline cursor-pointer"
                >
                  Create budget categories
                </button>
              </div>
            ) : (
              topCategories.map((cat) => (
                <BudgetProgressRow
                  key={cat.id}
                  name={cat.name}
                  spent={getCategorySpent(cat.id)}
                  limit={cat.limit}
                  currency={currency}
                />
              ))
            )}
          </article>
        </div>

        {/* Recent Transactions */}
        <div className="order-2 lg:order-1 lg:col-span-8 flex flex-col gap-gutter-sm lg:gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm lg:gap-gutter-md">
            <h2 className="font-body text-title-md lg:text-title-lg text-on-surface">
              Recent transactions
            </h2>

            <div className="flex flex-wrap items-center gap-gutter-sm w-full sm:w-auto">
              <div
                className="inline-flex p-0.5 rounded bg-surface-container-low border border-outline-variant"
                role="group"
                aria-label="Filter transactions"
              >
                {(['all', 'expense', 'income'] as TxFilter[]).map((filter) => {
                  const active = txFilter === filter;
                  const label =
                    filter === 'all' ? 'All' : filter === 'expense' ? 'Expenses' : 'Income';
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setTxFilter(filter)}
                      aria-pressed={active}
                      className={`px-2.5 py-1 rounded-sm font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <label className="relative flex items-center flex-1 sm:w-56 min-w-[200px]">
                <Search
                  className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search merchant or category"
                  aria-label="Search merchant or category"
                  className="w-full pl-9 pr-3 py-1.5 rounded bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none"
                />
              </label>
            </div>
          </div>

          {loadingTransactions ? (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl text-center">
              <p className="font-body text-body-sm text-on-surface-variant">
                Loading transactions…
              </p>
            </div>
          ) : (
            <TransactionTable
              transactions={visibleTransactions}
              currency={currency}
              dateFormat={dateFormat}
              onDelete={(id) => {
                void deleteTransaction(id);
              }}
              onAddFirst={() => onNavigate('add', 'expense')}
              hasActiveFilter={hasActiveFilter}
              onClearFilters={() => {
                setTxFilter('all');
                setSearchQuery('');
              }}
            />
          )}

          {hasMoreRows && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowAllRows((prev) => !prev)}
                className="px-gutter-md py-2 rounded bg-surface-container-lowest border border-outline-variant text-primary font-body text-label-sm hover:bg-primary-95 transition-colors cursor-pointer"
              >
                {showAllRows
                  ? 'Show recent 6'
                  : `Show all ${filteredTransactions.length} transactions`}
              </button>
            </div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
