import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  FileText,
  Loader2,
  Printer,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useFinance } from '../context/FinanceContext';
import { useNotchAlert } from '../context/NotificationContext';
import { RoutePath, TransactionType } from '../types/finance';
import { formatCurrency, formatDateByPreference, formatSignedCurrency, getMonthMeta } from '../utils/format';
import { buildMonthlyStatement, downloadStatementCsv } from '../utils/statement';

interface StatementPageProps {
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

type LedgerFilter = 'all' | 'expense' | 'income';

export function StatementPage({ onNavigate }: StatementPageProps) {
  const {
    selectedMonth,
    stepMonth,
    transactions,
    categories,
    profile,
    user,
    currency,
    dateFormat,
    loadingTransactions,
    loadingCategories,
  } = useFinance();
  const { showAlert } = useNotchAlert();

  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const monthMeta = getMonthMeta(selectedMonth);
  const loading = loadingTransactions || loadingCategories;

  const statement = useMemo(
    () =>
      buildMonthlyStatement({
        monthKey: selectedMonth,
        transactions,
        categories,
        profile,
        fallbackName: user?.displayName,
        fallbackEmail: user?.email,
        currency,
      }),
    [selectedMonth, transactions, categories, profile, user?.displayName, user?.email, currency]
  );

  const ledgerTransactions = useMemo(() => {
    const filtered = statement.transactions.filter(
      (tx) => ledgerFilter === 'all' || tx.type === ledgerFilter
    );
    const ordered = [...filtered].sort((a, b) => {
      const dateCmp =
        sortOrder === 'newest' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      const aTime = a.createdAtMs ?? Number.MAX_SAFE_INTEGER;
      const bTime = b.createdAtMs ?? Number.MAX_SAFE_INTEGER;
      return sortOrder === 'newest' ? bTime - aTime : aTime - bTime;
    });
    return ordered;
  }, [statement.transactions, ledgerFilter, sortOrder]);

  const handleExportCsv = () => {
    const filename = downloadStatementCsv(statement);
    showAlert({
      tone: 'success',
      title: 'Statement exported',
      description: `Downloaded ${filename}`,
    });
  };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const { downloadStatementPdf } = await import('../utils/statementPdf');
      const filename = downloadStatementPdf(statement, sortOrder, dateFormat);
      showAlert({
        tone: 'success',
        title: 'PDF downloaded',
        description: `Saved ${filename}`,
      });
    } catch {
      showAlert({
        tone: 'error',
        title: 'PDF download failed',
        description: 'Please try again or use Export CSV.',
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const incomeGoalPct =
    statement.monthlyIncomeGoal && statement.monthlyIncomeGoal > 0
      ? Math.min(100, Math.round((statement.totalIncome / statement.monthlyIncomeGoal) * 100))
      : null;

  return (
    <AppShell activeRoute="statement" onNavigate={onNavigate}>
      {/* Screen Controls Header (Hidden in Print/PDF) */}
      <header className="no-print flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
              Monthly statement
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              Complete summary, category breakdown, and itemized ledger.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm w-full sm:w-auto">
          {/* Month Switcher */}
          <div className="inline-flex items-center gap-1 bg-surface-container-lowest border border-outline-variant rounded px-1.5 py-1">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              aria-label="Previous month"
              className="inline-flex items-center justify-center w-6 h-6 rounded-sm text-on-surface-variant hover:bg-primary-95 hover:text-primary transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="font-body text-label-sm text-on-surface tabular-nums px-1.5 min-w-[100px] text-center whitespace-nowrap">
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

          <button
            type="button"
            disabled={loading}
            onClick={handleExportCsv}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-lg hover:bg-primary-95 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            disabled={loading || downloadingPdf}
            onClick={handleDownloadPdf}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-gutter-md py-2 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {downloadingPdf ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{downloadingPdf ? 'Generating…' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={handlePrint}
            aria-label="Print statement"
            title="Print statement"
            className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:bg-primary-95 hover:text-primary transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Printable Statement Paper */}
      <article className="statement-paper bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg lg:gap-gutter-xl">
        {/* Statement Masthead */}
        <div className="print-avoid-break flex flex-col sm:flex-row sm:items-start sm:justify-between gap-gutter-md pb-gutter-md border-b border-outline-variant">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-primary text-on-primary shrink-0">
                <Wallet className="w-4 h-4" aria-hidden="true" strokeWidth={1.9} />
              </span>
              <span className="font-headline text-title-lg text-on-surface">Clearflow</span>
              <span className="font-body text-label-sm text-on-surface-variant px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant">
                Statement
              </span>
            </div>
            <h2 className="font-headline text-headline-md sm:text-headline-lg text-on-surface pt-1">
              {statement.monthLabel}
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Personal income, spending, and budget report
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-col sm:items-end gap-1 font-body text-body-sm text-on-surface-variant">
            <div className="flex flex-col sm:items-end">
              <span className="font-label text-label-sm text-outline">Account holder</span>
              <span className="text-on-surface font-medium">{statement.accountName}</span>
              {statement.accountEmail && (
                <span className="text-body-sm truncate max-w-[220px]">{statement.accountEmail}</span>
              )}
            </div>
            <div className="flex flex-col sm:items-end sm:pt-1">
              <span className="font-label text-label-sm text-outline">Generated</span>
              <span className="text-on-surface tabular-nums">{statement.generatedAt}</span>
              <span className="text-body-sm">Currency: {statement.currency}</span>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center">
            <p className="font-body text-body-sm text-on-surface-variant">
              Preparing {monthMeta.label} statement…
            </p>
          </div>
        ) : statement.totalCount === 0 && statement.categoryRows.length === 0 ? (
          <div className="py-12 text-center flex flex-col items-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary-95 text-primary">
              <FileText className="w-5 h-5" aria-hidden="true" />
            </span>
            <p className="font-body text-title-md text-on-surface">
              No records for {statement.monthLabel}
            </p>
            <p className="font-body text-body-sm text-on-surface-variant max-w-sm">
              Add an expense or income entry—or switch to another month—to generate a full report.
            </p>
            <div className="no-print flex items-center gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => onNavigate('add', 'expense')}
                className="px-gutter-md py-2 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer"
              >
                Add expense
              </button>
              <button
                type="button"
                onClick={() => onNavigate('add', 'income')}
                className="px-gutter-md py-2 rounded bg-success text-on-primary font-body text-label-lg hover:opacity-90 transition-colors cursor-pointer"
              >
                Add income
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Executive Summary KPIs */}
            <section
              aria-label="Statement summary"
              className="print-avoid-break grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm sm:gap-gutter-md"
            >
              <div className="rounded-md border border-outline-variant bg-surface-container-low/50 p-gutter-md flex flex-col gap-1">
                <span className="font-body text-label-sm text-on-surface-variant flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
                  <span>Total income</span>
                </span>
                <span className="font-headline text-title-lg sm:text-headline-md text-success tabular-nums truncate">
                  {formatCurrency(statement.totalIncome, true, currency)}
                </span>
                <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
                  {statement.incomeCount} {statement.incomeCount === 1 ? 'deposit' : 'deposits'}
                </span>
              </div>

              <div className="rounded-md border border-outline-variant bg-surface-container-low/50 p-gutter-md flex flex-col gap-1">
                <span className="font-body text-label-sm text-on-surface-variant flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>Total expenses</span>
                </span>
                <span className="font-headline text-title-lg sm:text-headline-md text-on-surface tabular-nums truncate">
                  {formatCurrency(statement.totalExpenses, true, currency)}
                </span>
                <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
                  {statement.expenseCount} {statement.expenseCount === 1 ? 'entry' : 'entries'}
                </span>
              </div>

              <div className="rounded-md border border-outline-variant bg-surface-container-low/50 p-gutter-md flex flex-col gap-1">
                <span className="font-body text-label-sm text-on-surface-variant">Net savings</span>
                <span
                  className={`font-headline text-title-lg sm:text-headline-md tabular-nums truncate ${
                    statement.netSavings < 0 ? 'text-error' : 'text-primary'
                  }`}
                >
                  {statement.netSavings < 0
                    ? `-${formatCurrency(Math.abs(statement.netSavings), true, currency)}`
                    : formatCurrency(statement.netSavings, true, currency)}
                </span>
                <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
                  {statement.savingsRatePct.toFixed(1)}% savings rate
                </span>
              </div>

              <div className="rounded-md border border-outline-variant bg-surface-container-low/50 p-gutter-md flex flex-col gap-1">
                <span className="font-body text-label-sm text-on-surface-variant">Budget used</span>
                <span
                  className={`font-headline text-title-lg sm:text-headline-md tabular-nums truncate ${
                    statement.totalBudgetLimit > 0 && statement.totalExpenses > statement.totalBudgetLimit
                      ? 'text-error'
                      : 'text-on-surface'
                  }`}
                >
                  {statement.totalBudgetLimit > 0 ? `${statement.budgetUsedPct.toFixed(0)}%` : '—'}
                </span>
                <span className="font-body text-label-sm text-on-surface-variant tabular-nums truncate">
                  {statement.totalBudgetLimit > 0
                    ? `of ${formatCurrency(statement.totalBudgetLimit, false, currency)}`
                    : 'No limits set'}
                </span>
              </div>
            </section>

            {/* Key Insights Strip */}
            <section
              aria-label="Monthly highlights"
              className="print-avoid-break grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm border border-outline-variant rounded-md p-gutter-md bg-surface-container-lowest"
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-body text-label-sm text-outline">Top spending category</span>
                <span className="font-body text-body-md font-semibold text-on-surface truncate">
                  {statement.topCategory
                    ? `${statement.topCategory.name} (${formatCurrency(
                        statement.topCategory.spent,
                        true,
                        currency
                      )})`
                    : 'None yet'}
                </span>
              </div>

              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-body text-label-sm text-outline">Largest expense</span>
                <span className="font-body text-body-md font-semibold text-on-surface truncate">
                  {statement.largestExpense
                    ? `${statement.largestExpense.merchant} (${formatCurrency(
                        statement.largestExpense.amount,
                        true,
                        currency
                      )})`
                    : 'None yet'}
                </span>
              </div>

              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-body text-label-sm text-outline">Average daily spend</span>
                <span className="font-body text-body-md font-semibold text-on-surface tabular-nums">
                  {formatCurrency(statement.avgDailySpend, true, currency)} / day
                </span>
              </div>
            </section>

            {/* Optional Income Goal Progress */}
            {incomeGoalPct !== null && statement.monthlyIncomeGoal !== undefined && (
              <section className="print-avoid-break flex flex-col gap-1.5 border border-outline-variant rounded-md p-gutter-md">
                <div className="flex items-center justify-between gap-2 text-body-sm">
                  <span className="font-body font-medium text-on-surface">
                    Monthly income goal attainment
                  </span>
                  <span className="font-mono text-mono-md text-success tabular-nums">
                    {formatCurrency(statement.totalIncome, false, currency)} /{' '}
                    {formatCurrency(statement.monthlyIncomeGoal, false, currency)} ({incomeGoalPct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                  <div
                    className="h-full rounded-full bg-success transition-all"
                    style={{ width: `${incomeGoalPct}%` }}
                  />
                </div>
              </section>
            )}

            {/* Category Breakdown */}
            {statement.categoryRows.length > 0 && (
              <section aria-label="Expense breakdown by category" className="print-avoid-break flex flex-col gap-gutter-sm">
                <h3 className="font-headline text-title-lg text-on-surface">
                  Spending by category
                </h3>
                <div className="border border-outline-variant rounded-md overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface-container-low border-b border-outline-variant">
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant">
                            Category
                          </th>
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant text-right">
                            Spent
                          </th>
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant text-right">
                            Limit
                          </th>
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant text-right hidden sm:table-cell">
                            Share
                          </th>
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant text-right">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant">
                        {statement.categoryRows.map((cat) => {
                          const badgeClass =
                            cat.status === 'over_budget'
                              ? 'bg-error-container text-on-error-container'
                              : cat.status === 'near_limit'
                              ? 'bg-warning-container text-on-warning-container'
                              : cat.status === 'unbudgeted'
                              ? 'bg-surface-container text-on-surface-variant'
                              : 'bg-success-container text-on-success-container';

                          const statusText =
                            cat.status === 'over_budget'
                              ? 'Over'
                              : cat.status === 'near_limit'
                              ? 'Near limit'
                              : cat.status === 'unbudgeted'
                              ? 'Unbudgeted'
                              : 'On track';

                          return (
                            <tr key={cat.id}>
                              <td className="px-gutter-md py-3">
                                <div className="flex flex-col">
                                  <span className="font-body text-body-md text-on-surface font-medium">
                                    {cat.name}
                                  </span>
                                  <span className="font-body text-label-sm text-on-surface-variant">
                                    {cat.count} {cat.count === 1 ? 'entry' : 'entries'}
                                  </span>
                                </div>
                              </td>
                              <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-on-surface tabular-nums whitespace-nowrap">
                                {formatCurrency(cat.spent, true, currency)}
                              </td>
                              <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-on-surface-variant tabular-nums whitespace-nowrap">
                                {cat.limit > 0 ? formatCurrency(cat.limit, true, currency) : '—'}
                              </td>
                              <td className="px-gutter-md py-3 text-right font-body text-body-sm text-on-surface-variant tabular-nums hidden sm:table-cell">
                                {cat.shareOfSpendPct.toFixed(1)}%
                              </td>
                              <td className="px-gutter-md py-3 text-right">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full font-body text-label-sm whitespace-nowrap ${badgeClass}`}
                                >
                                  {statusText}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* Income Breakdown */}
            {statement.incomeRows.length > 0 && (
              <section aria-label="Income breakdown by source" className="print-avoid-break flex flex-col gap-gutter-sm">
                <h3 className="font-headline text-title-lg text-on-surface">Income by source</h3>
                <div className="border border-outline-variant rounded-md overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface-container-low border-b border-outline-variant">
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant">
                            Source
                          </th>
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant text-right">
                            Entries
                          </th>
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant text-right hidden sm:table-cell">
                            Share
                          </th>
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant text-right">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant">
                        {statement.incomeRows.map((inc) => (
                          <tr key={inc.id}>
                            <td className="px-gutter-md py-3 font-body text-body-md text-on-surface font-medium">
                              {inc.label}
                            </td>
                            <td className="px-gutter-md py-3 text-right font-body text-body-sm text-on-surface-variant tabular-nums">
                              {inc.count}
                            </td>
                            <td className="px-gutter-md py-3 text-right font-body text-body-sm text-on-surface-variant tabular-nums hidden sm:table-cell">
                              {inc.sharePct.toFixed(1)}%
                            </td>
                            <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-success tabular-nums whitespace-nowrap">
                              +{formatCurrency(inc.amount, true, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* Complete Itemized Ledger */}
            <section aria-label="Itemized transaction ledger" className="flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <h3 className="font-headline text-title-lg text-on-surface">
                  Itemized transactions ({ledgerTransactions.length})
                </h3>

                <div className="no-print flex items-center gap-gutter-sm">
                  <div
                    className="inline-flex p-0.5 rounded bg-surface-container-low border border-outline-variant"
                    role="group"
                    aria-label="Filter ledger"
                  >
                    {(['all', 'expense', 'income'] as LedgerFilter[]).map((f) => {
                      const active = ledgerFilter === f;
                      const label = f === 'all' ? 'All' : f === 'expense' ? 'Expenses' : 'Income';
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setLedgerFilter(f)}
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

                  <button
                    type="button"
                    onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-primary font-body text-label-sm cursor-pointer whitespace-nowrap"
                  >
                    <ArrowDownUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{sortOrder === 'newest' ? 'Newest first' : 'Oldest first'}</span>
                  </button>
                </div>
              </div>

              {ledgerTransactions.length === 0 ? (
                <div className="border border-outline-variant rounded-md p-gutter-lg text-center">
                  <p className="font-body text-body-sm text-on-surface-variant">
                    No {ledgerFilter === 'all' ? '' : `${ledgerFilter} `}entries recorded in{' '}
                    {statement.monthLabel}.
                  </p>
                </div>
              ) : (
                <div className="border border-outline-variant rounded-md overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface-container-low border-b border-outline-variant">
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant">
                            Date
                          </th>
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant">
                            Description
                          </th>
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant hidden sm:table-cell">
                            Category
                          </th>
                          <th className="px-gutter-md py-2.5 font-body text-label-sm text-on-surface-variant text-right">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant">
                        {ledgerTransactions.map((tx) => (
                          <tr key={tx.id} className="print-avoid-break">
                            <td className="px-gutter-md py-2.5 font-body text-body-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                              {formatDateByPreference(tx.date, dateFormat)}
                            </td>
                            <td className="px-gutter-md py-2.5">
                              <div className="flex flex-col">
                                <span className="font-body text-body-md text-on-surface">
                                  {tx.merchant}
                                </span>
                                {tx.note && (
                                  <span className="font-body text-label-sm text-on-surface-variant">
                                    {tx.note}
                                  </span>
                                )}
                                <span className="sm:hidden font-body text-label-sm text-outline">
                                  {tx.categoryLabel}
                                </span>
                              </div>
                            </td>
                            <td className="px-gutter-md py-2.5 hidden sm:table-cell">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full font-body text-label-sm ${
                                  tx.type === 'income'
                                    ? 'bg-success-container text-on-success-container'
                                    : 'bg-primary-95 text-primary'
                                }`}
                              >
                                {tx.categoryLabel}
                              </span>
                            </td>
                            <td
                              className={`px-gutter-md py-2.5 text-right font-mono text-mono-md tabular-nums whitespace-nowrap ${
                                tx.type === 'income' ? 'text-success' : 'text-on-surface'
                              }`}
                            >
                              {formatSignedCurrency(tx.amount, tx.type, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-surface-container-low border-t border-outline-variant">
                          <td
                            colSpan={2}
                            className="px-gutter-md py-3 font-body text-label-lg text-on-surface sm:hidden"
                          >
                            Net total
                          </td>
                          <td
                            colSpan={3}
                            className="px-gutter-md py-3 font-body text-label-lg text-on-surface hidden sm:table-cell"
                          >
                            Net total ({statement.monthLabel})
                          </td>
                          <td
                            className={`px-gutter-md py-3 text-right font-mono text-mono-md font-semibold tabular-nums whitespace-nowrap ${
                              statement.netSavings < 0 ? 'text-error' : 'text-primary'
                            }`}
                          >
                            {statement.netSavings < 0
                              ? `-${formatCurrency(Math.abs(statement.netSavings), true, currency)}`
                              : formatCurrency(statement.netSavings, true, currency)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        {/* Print Footer */}
        <footer className="hidden print:flex items-center justify-between pt-gutter-md border-t border-outline-variant text-[11px] text-on-surface-variant">
          <span>Clearflow Personal Finance Statement · {statement.monthLabel}</span>
          <span>Generated {statement.generatedAt}</span>
        </footer>
      </article>
    </AppShell>
  );
}
