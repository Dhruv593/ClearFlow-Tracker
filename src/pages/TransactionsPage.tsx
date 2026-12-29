import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MonthPicker } from '../components/MonthPicker';
import { TransactionTable } from '../components/TransactionTable';
import { useFinance } from '../context/FinanceContext';
import { ALLOWED_PAYMENT_METHODS, PAYMENT_METHOD_META } from '../domain/validation';
import {
  CategoryIconName,
  PaymentMethod,
  RoutePath,
  Transaction,
  TransactionType,
} from '../types/finance';
import { formatCurrency } from '../utils/format';

interface TransactionsPageProps {
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

type TxFilter = 'all' | 'expense' | 'income';
type SortOption = 'newest' | 'oldest' | 'highest' | 'lowest';

const SORT_LABELS: Record<SortOption, string> = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  highest: 'Highest amount',
  lowest: 'Lowest amount',
};

function fmtCompactMoney(value: number, currency: 'INR' | 'USD' | 'EUR' | 'GBP'): string {
  const hasDecimals = Math.abs(value - Math.round(value)) >= 0.005;
  return formatCurrency(value, hasDecimals, currency);
}

export function TransactionsPage({ onNavigate }: TransactionsPageProps) {
  const {
    selectedMonth,
    setSelectedMonth,
    stepMonth,
    categories,
    transactions,
    currency,
    dateFormat,
    loadingTransactions,
    dataError,
    transactionsCategoryFilter,
    setTransactionsCategoryFilter,
    setEditingTransaction,
    deleteTransaction,
    clearError,
  } = useFinance();

  const [txFilter, setTxFilter] = useState<TxFilter>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const categoryIcons = useMemo(() => {
    const map: Record<string, CategoryIconName> = {};
    categories.forEach((c) => {
      map[c.id] = c.icon;
    });
    return map;
  }, [categories]);

  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.id, c.name));
    transactions.forEach((t) => {
      if (!map.has(t.categoryId)) {
        map.set(t.categoryId, t.categoryLabel || 'Other');
      }
    });
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [categories, transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      const matchType = txFilter === 'all' || tx.type === txFilter;
      const matchCat =
        transactionsCategoryFilter === 'all' || tx.categoryId === transactionsCategoryFilter;
      const matchPayment =
        paymentFilter === 'all' || tx.paymentMethod === paymentFilter;
      const matchQuery =
        q.length === 0 ||
        tx.merchant.toLowerCase().includes(q) ||
        tx.categoryLabel.toLowerCase().includes(q) ||
        (tx.paymentMethod
          ? PAYMENT_METHOD_META[tx.paymentMethod].label.toLowerCase().includes(q)
          : false) ||
        (tx.note ? tx.note.toLowerCase().includes(q) : false);
      return matchType && matchCat && matchPayment && matchQuery;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'highest') return b.amount - a.amount;
      if (sortBy === 'lowest') return a.amount - b.amount;
      const dateCmp =
        sortBy === 'newest' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      const aTime = a.createdAtMs ?? Number.MAX_SAFE_INTEGER;
      const bTime = b.createdAtMs ?? Number.MAX_SAFE_INTEGER;
      return sortBy === 'newest' ? bTime - aTime : aTime - bTime;
    });
  }, [transactions, txFilter, transactionsCategoryFilter, paymentFilter, searchQuery, sortBy]);

  const summary = useMemo(() => {
    let income = 0;
    let expenses = 0;
    for (const tx of filteredTransactions) {
      if (tx.type === 'income') income += tx.amount;
      else expenses += tx.amount;
    }
    return {
      count: filteredTransactions.length,
      income,
      expenses,
      net: income - expenses,
    };
  }, [filteredTransactions]);

  const totalFlow = summary.income + summary.expenses;
  const incomeSharePct = totalFlow > 0 ? Math.round((summary.income / totalFlow) * 100) : 0;

  const extraFilterCount =
    (transactionsCategoryFilter !== 'all' ? 1 : 0) +
    (paymentFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'newest' ? 1 : 0);

  const hasActiveFilter =
    txFilter !== 'all' ||
    extraFilterCount > 0 ||
    searchQuery.trim().length > 0;

  const clearAllFilters = () => {
    setTxFilter('all');
    setTransactionsCategoryFilter('all');
    setPaymentFilter('all');
    setSearchQuery('');
    setSortBy('newest');
  };

  const activeCategoryLabel =
    transactionsCategoryFilter !== 'all'
      ? categoryOptions.find((o) => o.id === transactionsCategoryFilter)?.label ?? 'Category'
      : null;

  const handleEdit = (tx: Transaction) => {
    setEditingTransaction(tx);
    onNavigate('add', tx.type);
  };

  return (
    <AppShell activeRoute="transactions" onNavigate={onNavigate}>
      {/* Desktop Header */}
      <header className="hidden lg:flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <div className="flex items-baseline gap-2.5">
            <h1 className="font-headline text-headline-lg text-on-surface">Transactions</h1>
            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
              {summary.count} {summary.count === 1 ? 'entry' : 'entries'}
            </span>
          </div>
          <MonthPicker
            value={selectedMonth}
            onChange={setSelectedMonth}
            onStep={stepMonth}
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTransaction(null);
            onNavigate('add', 'expense');
          }}
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add transaction</span>
        </button>
      </header>

      {/* Mobile Heading */}
      <div className="lg:hidden flex items-baseline justify-between gap-2">
        <h1 className="font-headline text-headline-md text-on-surface">Transactions</h1>
        <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
          {summary.count} {summary.count === 1 ? 'entry' : 'entries'}
        </span>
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

      {/* Unified Non-Truncating Summary Card */}
      <section
        aria-label="Transactions summary"
        className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-sm lg:gap-gutter-md"
      >
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-gutter-sm sm:gap-gutter-lg">
          {/* Primary Net Saved */}
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-body text-label-sm text-on-surface-variant">Net saved</span>
              {hasActiveFilter && (
                <span className="px-2 py-0.5 rounded-full bg-primary-95 text-primary font-body text-[11px] font-medium">
                  Filtered
                </span>
              )}
            </div>
            <span
              className={`font-headline text-headline-lg lg:text-display-lg tabular-nums leading-tight ${
                summary.net < 0 ? 'text-error' : 'text-primary'
              }`}
            >
              {summary.net < 0
                ? `-${fmtCompactMoney(Math.abs(summary.net), currency)}`
                : fmtCompactMoney(summary.net, currency)}
            </span>
          </div>

          {/* Balanced 2-Column Income / Expenses (Never Truncates) */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-gutter-md sm:gap-gutter-lg pt-gutter-sm sm:pt-0 border-t sm:border-t-0 sm:border-l border-outline-variant sm:pl-gutter-lg shrink-0">
            <div className="flex flex-col gap-0.5">
              <span className="font-body text-[12px] text-on-surface-variant">Income</span>
              <span className="font-mono text-mono-md sm:text-title-md text-success tabular-nums font-medium whitespace-nowrap">
                +{fmtCompactMoney(summary.income, currency)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 pl-gutter-md sm:pl-0 border-l sm:border-l-0 border-outline-variant">
              <span className="font-body text-[12px] text-on-surface-variant">Expenses</span>
              <span className="font-mono text-mono-md sm:text-title-md text-on-surface tabular-nums font-medium whitespace-nowrap">
                -{fmtCompactMoney(summary.expenses, currency)}
              </span>
            </div>
          </div>
        </div>

        {/* Subtle Income vs Expense Ratio Bar */}
        {totalFlow > 0 && (
          <div
            className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden flex"
            role="img"
            aria-label={`Income ${incomeSharePct}% versus expenses ${100 - incomeSharePct}%`}
          >
            {incomeSharePct > 0 && (
              <div
                className="h-full bg-success transition-all duration-300"
                style={{ width: `${incomeSharePct}%` }}
              />
            )}
            {100 - incomeSharePct > 0 && (
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${100 - incomeSharePct}%` }}
              />
            )}
          </div>
        )}
      </section>

      {/* Clean Search + Filters Bar */}
      <section aria-label="Search and filter transactions" className="flex flex-col gap-2.5">
        {/* Row 1: Search + Mobile Filters Toggle / Desktop Type Toggle */}
        <div className="flex items-center gap-2">
          <label className="relative flex items-center flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search merchant, category, or note"
              aria-label="Search transactions"
              className="w-full pl-9 pr-3 py-2.5 rounded bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none"
            />
          </label>

          {/* Mobile Filters Toggle */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            aria-expanded={mobileFiltersOpen}
            aria-label="Toggle filters"
            className={`md:hidden inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded border font-body text-label-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
              mobileFiltersOpen || extraFilterCount > 0
                ? 'bg-primary-95 border-primary/40 text-primary'
                : 'bg-surface-container-lowest border-outline-variant text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span>Filter</span>
            {extraFilterCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-on-primary font-mono text-[11px] leading-none">
                {extraFilterCount}
              </span>
            )}
          </button>

          {/* Desktop Type Segmented Control */}
          <div
            className="hidden md:inline-flex p-1 rounded bg-surface-container-low border border-outline-variant shrink-0"
            role="group"
            aria-label="Filter by type"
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
                  className={`px-3.5 py-1.5 rounded-sm font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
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
        </div>

        {/* Mobile Full-Width 3-Segment Type Toggle */}
        <div
          className="md:hidden grid grid-cols-3 p-1 rounded bg-surface-container-low border border-outline-variant"
          role="group"
          aria-label="Filter by type"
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
                className={`py-2 rounded-sm font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap text-center ${
                  active
                    ? 'bg-surface-container-lowest text-primary shadow-sm border border-outline-variant/60'
                    : 'text-on-surface-variant border border-transparent'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Desktop Single-Row Dropdown Filters */}
        <div className="hidden md:flex items-center gap-2 flex-wrap">
          <select
            value={transactionsCategoryFilter}
            onChange={(e) => setTransactionsCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none cursor-pointer"
          >
            <option value="all">All categories</option>
            {categoryOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentMethod)}
            aria-label="Filter by payment method"
            className="px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none cursor-pointer"
          >
            <option value="all">All methods</option>
            {ALLOWED_PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {PAYMENT_METHOD_META[pm].label}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort transactions"
            className="px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none cursor-pointer"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="highest">Highest amount</option>
            <option value="lowest">Lowest amount</option>
          </select>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded text-primary hover:bg-primary-95 font-body text-label-sm transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          )}
        </div>

        {/* Mobile Expandable Filter Panel */}
        {mobileFiltersOpen && (
          <div className="md:hidden bg-surface-container-lowest border border-outline-variant rounded-md p-3.5 flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-body text-[12px] text-on-surface-variant">Category</span>
              <select
                value={transactionsCategoryFilter}
                onChange={(e) => setTransactionsCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="all">All categories</option>
                {categoryOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-body text-[12px] text-on-surface-variant">Method</span>
                <select
                  value={paymentFilter}
                  onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentMethod)}
                  className="w-full px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="all">All methods</option>
                  {ALLOWED_PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {PAYMENT_METHOD_META[pm].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-[12px] text-on-surface-variant">Sort</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="w-full px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="highest">Highest amount</option>
                  <option value="lowest">Lowest amount</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-outline-variant">
              {hasActiveFilter ? (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="font-body text-label-sm text-error hover:underline cursor-pointer"
                >
                  Reset all
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="px-3.5 py-1.5 rounded bg-primary text-on-primary font-body text-label-sm cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* Active Mobile Filter Chips (when panel is collapsed) */}
        {!mobileFiltersOpen && extraFilterCount > 0 && (
          <div className="md:hidden flex flex-wrap items-center gap-1.5">
            {activeCategoryLabel && (
              <button
                type="button"
                onClick={() => setTransactionsCategoryFilter('all')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-95 text-primary border border-primary/20 font-body text-[12px] cursor-pointer"
              >
                <span>{activeCategoryLabel}</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
            {paymentFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setPaymentFilter('all')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-95 text-primary border border-primary/20 font-body text-[12px] cursor-pointer"
              >
                <span>{PAYMENT_METHOD_META[paymentFilter].label}</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
            {sortBy !== 'newest' && (
              <button
                type="button"
                onClick={() => setSortBy('newest')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-95 text-primary border border-primary/20 font-body text-[12px] cursor-pointer"
              >
                <span>{SORT_LABELS[sortBy]}</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-2 py-1 font-body text-[12px] text-on-surface-variant hover:text-primary cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}
      </section>

      {/* Grouped Transaction Ledger */}
      <div className="pb-4 lg:pb-0">
        {loadingTransactions ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4 animate-pulse">
                <div className="flex items-center gap-3 flex-1">
                  <div className="w-9 h-9 rounded bg-surface-container shrink-0" />
                  <div className="flex flex-col gap-1.5 flex-1">
                    <div className="h-3.5 w-36 bg-surface-container rounded" />
                    <div className="h-3 w-24 bg-surface-container rounded" />
                  </div>
                </div>
                <div className="h-4 w-20 bg-surface-container rounded" />
              </div>
            ))}
          </div>
        ) : (
          <TransactionTable
            transactions={filteredTransactions}
            currency={currency}
            dateFormat={dateFormat}
            categoryIcons={categoryIcons}
            groupByDate={sortBy === 'newest' || sortBy === 'oldest'}
            hideMobileDelete
            onEdit={handleEdit}
            onDelete={(id) => {
              void deleteTransaction(id);
            }}
            onAddFirst={() => {
              setEditingTransaction(null);
              onNavigate('add', 'expense');
            }}
            hasActiveFilter={hasActiveFilter}
            onClearFilters={clearAllFilters}
          />
        )}
      </div>
    </AppShell>
  );
}
