import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileDown,
  FileText,
  Loader2,
  Plus,
  Sparkles,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { AddCategoryModal } from '../components/BudgetModals';
import { BudgetProgressRow } from '../components/BudgetProgressRow';
import { DailySpendingChart } from '../components/DailySpendingChart';
import { MonthPicker } from '../components/MonthPicker';
import { MonthlySavingCard } from '../components/MonthlySavingCard';
import { getBillDueStatus } from '../components/RecurringBillsSection';
import { TransactionTable } from '../components/TransactionTable';
import { useFinance } from '../context/FinanceContext';
import { useNotchAlert } from '../context/NotificationContext';
import { CategoryIconName, RoutePath, Transaction, TransactionType } from '../types/finance';
import {
  formatCurrency,
  getDailySpendingSeries,
  getMonthDailySpendingSeries,
  getMonthMeta,
  getSafeToSpendToday,
} from '../utils/format';
import { buildMonthlyStatement } from '../utils/statement';

interface SpendingOverviewPageProps {
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

export function SpendingOverviewPage({ onNavigate }: SpendingOverviewPageProps) {
  const {
    user,
    selectedMonth,
    setSelectedMonth,
    stepMonth,
    categories,
    transactions,
    recurringBills,
    profile,
    currency,
    dateFormat,
    loadingCategories,
    loadingTransactions,
    dataError,
    seeding,
    getCategorySpent,
    addCategory,
    deleteTransaction,
    logRecurringBill,
    setEditingTransaction,
    setTransactionsCategoryFilter,
    setBudgetsTab,
    loadStarterWorkspace,
    clearError,
  } = useFinance();
  const { showAlert } = useNotchAlert();

  const [addCategoryOpen, setAddCategoryOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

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

  const totalCategoryLimits = useMemo(
    () => categories.reduce((acc, c) => acc + c.limit, 0),
    [categories]
  );

  const dailySeries = useMemo(
    () => getDailySpendingSeries(transactions, selectedMonth, dateFormat),
    [transactions, selectedMonth, dateFormat]
  );

  const monthDailySeries = useMemo(
    () => getMonthDailySpendingSeries(transactions, selectedMonth, dateFormat),
    [transactions, selectedMonth, dateFormat]
  );

  const recentTransactions = useMemo(() => transactions.slice(0, 5), [transactions]);
  const topCategories = categories.slice(0, 4);

  const categoryIcons = useMemo(() => {
    const map: Record<string, CategoryIconName> = {};
    categories.forEach((c) => {
      map[c.id] = c.icon;
    });
    return map;
  }, [categories]);

  const safeToSpend = useMemo(
    () => getSafeToSpendToday(categories, transactions, selectedMonth),
    [categories, transactions, selectedMonth]
  );

  const pendingBills = useMemo(
    () => recurringBills.filter((b) => b.lastLoggedMonth !== selectedMonth),
    [recurringBills, selectedMonth]
  );

  const handleEditTx = (tx: Transaction) => {
    setEditingTransaction(tx);
    onNavigate('add', tx.type);
  };

  const handleOpenCategory = (categoryId: string) => {
    setTransactionsCategoryFilter(categoryId);
    onNavigate('transactions');
  };

  const handleDownloadStatementPdf = async () => {
    if (downloadingPdf || loadingTransactions || loadingCategories) return;
    setDownloadingPdf(true);
    try {
      const statement = buildMonthlyStatement({
        monthKey: selectedMonth,
        transactions,
        categories,
        profile,
        fallbackName: user?.displayName,
        fallbackEmail: user?.email,
        currency,
      });
      const { downloadStatementPdf } = await import('../utils/statementPdf');
      const filename = downloadStatementPdf(statement, 'newest', dateFormat);
      showAlert({
        tone: 'success',
        title: 'PDF downloaded',
        description: `Saved ${filename}`,
      });
    } catch {
      showAlert({
        tone: 'error',
        title: 'PDF download failed',
        description: 'Open Monthly statement to retry or export CSV.',
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const isCompletelyEmpty =
    !loadingCategories &&
    !loadingTransactions &&
    categories.length === 0 &&
    transactions.length === 0;

  const canSeedStarter = Boolean(profile && !profile.seededSampleData);

  return (
    <AppShell activeRoute="overview" onNavigate={onNavigate}>
      {/* Desktop Page Header */}
      <header className="hidden lg:flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-on-surface">Spending overview</h1>
          <MonthPicker
            value={selectedMonth}
            onChange={setSelectedMonth}
            onStep={stepMonth}
          />
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => onNavigate('add', 'expense')}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 rounded bg-primary text-on-primary font-body text-label-lg transition-colors duration-150 hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <WalletCards className="w-4 h-4" aria-hidden="true" />
            <span>Add expense</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('add', 'income')}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 rounded bg-success text-on-primary font-body text-label-lg transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-success focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <TrendingUp className="w-4 h-4" aria-hidden="true" />
            <span>Add income</span>
          </button>
        </div>
      </header>

      {/* Mobile Heading & Quick Actions */}
      <div className="lg:hidden flex flex-col gap-gutter-sm">
        <h1 className="font-headline text-headline-md text-on-surface truncate">
          Spending overview
        </h1>
        {!isCompletelyEmpty && (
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
        )}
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

      {isCompletelyEmpty ? (
        /* Single Calm 2-Step Empty Onboarding Card */
        <section
          aria-label="Welcome to Clearflow"
          className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg lg:p-10 max-w-2xl mx-auto w-full flex flex-col items-center text-center gap-gutter-lg my-4 lg:my-8"
        >
          <div className="flex flex-col items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded bg-primary-95 text-primary">
              <Sparkles className="w-6 h-6" aria-hidden="true" strokeWidth={1.8} />
            </span>
            <h2 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
              Welcome to Clearflow
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant max-w-md">
              Set up {monthMeta.label} in two quick steps so your balance, spending chart, and category limits work right away.
            </p>
          </div>

          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-gutter-md text-left">
            {/* Step 1 */}
            <div className="rounded border border-outline-variant bg-surface-container-low/40 p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary text-on-primary font-body text-[12px] font-semibold shrink-0">
                  1
                </span>
                <h3 className="font-body text-title-md text-on-surface">
                  Set up your categories
                </h3>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                Start with ready-made categories and sample entries, or create your own from scratch.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 mt-auto">
                {canSeedStarter && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={() => {
                      void loadStarterWorkspace();
                    }}
                    className="px-3.5 py-2 rounded bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {seeding ? 'Loading…' : 'Load starter setup'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAddCategoryOpen(true)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded border border-outline-variant bg-surface-container-lowest text-primary font-body text-label-sm hover:bg-primary-95 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add category</span>
                </button>
              </div>
            </div>

            {/* Step 2 */}
            <div className="rounded border border-outline-variant bg-surface-container-low/40 p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-success text-on-primary font-body text-[12px] font-semibold shrink-0">
                  2
                </span>
                <h3 className="font-body text-title-md text-on-surface">
                  Log your first entry
                </h3>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                Add your monthly income or today&apos;s first expense—or tap Voice in the corner to speak it.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 mt-auto">
                <button
                  type="button"
                  onClick={() => onNavigate('add', 'expense')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container transition-colors cursor-pointer whitespace-nowrap"
                >
                  <WalletCards className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add expense</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('add', 'income')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-success text-on-primary font-body text-label-sm hover:opacity-90 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add income</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 font-body text-[12px] text-on-surface-variant">
            <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
            <span>Your data stays private and synced to your account.</span>
          </div>
        </section>
      ) : (
        <>
          {/* Single Unified Hero Summary Card (Net Saved / Total Saved + Income + Expenses + Reserve Split) */}
          <MonthlySavingCard
            totalIncome={totalIncome}
            totalExpenses={totalExpenses}
            monthLabel={monthMeta.label}
            loading={loadingTransactions}
          />

          {/* Pending Recurring Bills Strip */}
          {pendingBills.length > 0 && (
            <section
              aria-label="Pending recurring bills"
              className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-primary-95 text-primary shrink-0">
                  <CalendarClock className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-body text-label-lg text-on-surface truncate">
                    {pendingBills.length}{' '}
                    {pendingBills.length === 1 ? 'recurring bill' : 'recurring bills'} pending for{' '}
                    {monthMeta.shortLabel}
                  </span>
                  <span className="font-body text-[12px] text-on-surface-variant truncate">
                    {(() => {
                      const due = getBillDueStatus(pendingBills[0].dueDay, selectedMonth, false);
                      return (
                        <>
                          Next: {pendingBills[0].name} · {formatCurrency(pendingBills[0].amount, true, currency)} ·{' '}
                          <span
                            className={
                              due.tone === 'error'
                                ? 'text-error font-medium'
                                : due.tone === 'warning'
                                ? 'text-warning font-medium'
                                : ''
                            }
                          >
                            {due.label}
                          </span>
                        </>
                      );
                    })()}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    void logRecurringBill(pendingBills[0]);
                  }}
                  className={`px-3 py-1.5 rounded font-body text-label-sm text-on-primary transition-colors cursor-pointer whitespace-nowrap ${
                    pendingBills[0].type === 'income'
                      ? 'bg-success hover:opacity-90'
                      : 'bg-primary hover:bg-primary-container'
                  }`}
                >
                  {pendingBills[0].type === 'income' ? 'Log received' : 'Mark paid'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBudgetsTab('bills');
                    onNavigate('budgets');
                  }}
                  className="px-2.5 py-1.5 rounded border border-outline-variant bg-surface-container-low text-on-surface hover:text-primary hover:border-primary/40 font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  View bills
                </button>
              </div>
            </section>
          )}

          {/* Daily Spending Chart */}
          <section aria-label="Daily spending chart">
            <DailySpendingChart
              points={dailySeries}
              monthPoints={monthDailySeries}
              rangeLabel={monthMeta.rangeLabel}
              monthLabel={monthMeta.label}
              currency={currency}
            />
          </section>

          {/* Main Workspace Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
            {/* Category Limits Preview */}
            <div className="order-1 lg:order-2 lg:col-span-4 flex flex-col gap-gutter-sm lg:gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-body text-title-md lg:text-title-lg text-on-surface">
                  Category limits
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setBudgetsTab('categories');
                    onNavigate('budgets');
                  }}
                  className="text-primary font-body text-label-lg hover:underline cursor-pointer"
                >
                  View all
                </button>
              </div>

              <article className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md lg:gap-gutter-lg">
                {loadingCategories ? (
                  <div className="flex flex-col gap-4">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="flex flex-col gap-2 animate-pulse">
                        <div className="flex items-center justify-between gap-2">
                          <div className="h-3.5 w-24 bg-surface-container rounded" />
                          <div className="h-3 w-20 bg-surface-container rounded" />
                        </div>
                        <div className="h-2 w-full bg-surface-container rounded-full" />
                      </div>
                    ))}
                  </div>
                ) : topCategories.length === 0 ? (
                  <div className="flex flex-col gap-2">
                    <p className="font-body text-body-sm text-on-surface-variant">
                      No categories configured yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setBudgetsTab('categories');
                        onNavigate('budgets');
                      }}
                      className="self-start text-primary font-body text-label-sm hover:underline cursor-pointer"
                    >
                      Create budget categories
                    </button>
                  </div>
                ) : (
                  <>
                    {topCategories.map((cat) => (
                      <BudgetProgressRow
                        key={cat.id}
                        name={cat.name}
                        spent={getCategorySpent(cat.id)}
                        limit={cat.limit}
                        currency={currency}
                        onClick={() => handleOpenCategory(cat.id)}
                      />
                    ))}
                    {safeToSpend && (
                      <div className="pt-gutter-sm border-t border-outline-variant flex items-start justify-between gap-2">
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-body text-label-sm text-on-surface-variant">
                            Safe to spend today
                          </span>
                          <span className="font-body text-[11px] text-outline tabular-nums">
                            vs {formatCurrency(totalCategoryLimits, false, currency)} category limits
                          </span>
                        </div>
                        <span
                          className={`font-mono text-mono-sm tabular-nums shrink-0 ${
                            safeToSpend.isOverBudget ? 'text-error' : 'text-success'
                          }`}
                        >
                          {safeToSpend.isOverBudget
                            ? 'Over budget'
                            : formatCurrency(safeToSpend.perDay, false, currency)}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </article>
            </div>

            {/* Recent Transactions (Strictly Last 5 Entries) */}
            <div className="order-2 lg:order-1 lg:col-span-8 flex flex-col gap-gutter-sm lg:gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-body text-title-md lg:text-title-lg text-on-surface">
                  Recent transactions
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setTransactionsCategoryFilter('all');
                    onNavigate('transactions');
                  }}
                  className="text-primary font-body text-label-lg hover:underline cursor-pointer"
                >
                  View all
                </button>
              </div>

              {loadingTransactions ? (
                <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-3">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center justify-between gap-4 animate-pulse">
                      <div className="flex items-center gap-3 flex-1">
                        <div className="w-8 h-8 rounded bg-surface-container shrink-0" />
                        <div className="flex flex-col gap-1.5 flex-1">
                          <div className="h-3.5 w-32 bg-surface-container rounded" />
                          <div className="h-3 w-20 bg-surface-container rounded" />
                        </div>
                      </div>
                      <div className="h-4 w-16 bg-surface-container rounded" />
                    </div>
                  ))}
                </div>
              ) : (
                <TransactionTable
                  transactions={recentTransactions}
                  currency={currency}
                  dateFormat={dateFormat}
                  categoryIcons={categoryIcons}
                  hideMobileDelete
                  onEdit={handleEditTx}
                  onDelete={(id) => {
                    void deleteTransaction(id);
                  }}
                  onAddFirst={() => onNavigate('add', 'expense')}
                  hasActiveFilter={false}
                />
              )}
            </div>
          </section>

          {/* Monthly Statement Quick Card */}
          <section
            aria-label="Monthly statement"
            className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-primary-95 text-primary shrink-0">
                <FileText className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5 min-w-0">
                <h2 className="font-body text-title-md text-on-surface truncate">
                  {monthMeta.label} statement
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Download your complete PDF report or preview the full statement.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('statement')}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded border border-outline-variant bg-surface-container-low text-on-surface hover:text-primary hover:border-primary/40 font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>View statement</span>
              </button>
              <button
                type="button"
                disabled={downloadingPdf || loadingTransactions || loadingCategories}
                onClick={() => {
                  void handleDownloadStatementPdf();
                }}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded bg-primary text-on-primary hover:bg-primary-container font-body text-label-sm transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {downloadingPdf ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{downloadingPdf ? 'Generating…' : 'Download PDF'}</span>
              </button>
            </div>
          </section>
        </>
      )}

      <AddCategoryModal
        open={addCategoryOpen}
        currency={currency}
        onClose={() => setAddCategoryOpen(false)}
        onAdd={async (name, limit, icon) => {
          await addCategory(name, limit, icon);
        }}
      />
    </AppShell>
  );
}
