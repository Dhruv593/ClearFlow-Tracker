import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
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
import { formatCurrency, getMonthMeta } from '../utils/format';

interface TransactionsPageProps {
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

type TxFilter = 'all' | 'expense' | 'income';
type SortOption = 'newest' | 'oldest' | 'highest' | 'lowest';

export function TransactionsPage({ onNavigate }: TransactionsPageProps) {
  const {
    selectedMonth,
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

  const monthMeta = getMonthMeta(selectedMonth, dateFormat);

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
    let inflow = 0;
    let outflow = 0;
    for (const tx of filteredTransactions) {
      if (tx.type === 'income') inflow += tx.amount;
      else outflow += tx.amount;
    }
    return {
      count: filteredTransactions.length,
      inflow,
      outflow,
      net: inflow - outflow,
    };
  }, [filteredTransactions]);

  const hasActiveFilter =
    txFilter !== 'all' ||
    transactionsCategoryFilter !== 'all' ||
    paymentFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const clearAllFilters = () => {
    setTxFilter('all');
    setTransactionsCategoryFilter('all');
    setPaymentFilter('all');
    setSearchQuery('');
    setSortBy('newest');
  };

  const handleEdit = (tx: Transaction) => {
    setEditingTransaction(tx);
    onNavigate('add', tx.type);
  };

  return (
    <AppShell activeRoute="transactions" onNavigate={onNavigate}>
      {/* Desktop Header */}
      <header className="hidden lg:flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-on-surface">Transactions</h1>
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
      <div className="lg:hidden flex items-center justify-between gap-2">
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

      {/* Filter & Search Bar */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <label className="relative flex items-center flex-1 min-w-[200px]">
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
              className="w-full pl-9 pr-3 py-2 rounded bg-surface-container-low border border-outline-variant text-body-sm text-on-surface placeholder:text-outline focus:bg-surface-container-lowest focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none"
            />
          </label>

          <div
            className="inline-flex p-0.5 rounded bg-surface-container-low border border-outline-variant shrink-0"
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
                  className={`px-3 py-1.5 rounded-sm font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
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

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            value={transactionsCategoryFilter}
            onChange={(e) => setTransactionsCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-1.5 rounded bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none cursor-pointer"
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
            className="px-3 py-1.5 rounded bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none cursor-pointer"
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
            className="px-3 py-1.5 rounded bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:ring-2 focus:ring-primary-90 focus:outline-none cursor-pointer"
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
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-primary hover:bg-primary-95 font-body text-label-sm transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </section>

      {/* Compact Filtered Summary */}
      <section className="grid grid-cols-3 gap-gutter-sm lg:gap-gutter-md">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md px-gutter-md py-3 flex flex-col gap-0.5 min-w-0">
          <span className="font-body text-label-sm text-on-surface-variant">Inflow</span>
          <span className="font-mono text-mono-md text-success tabular-nums truncate">
            +{formatCurrency(summary.inflow, false, currency)}
          </span>
        </div>
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md px-gutter-md py-3 flex flex-col gap-0.5 min-w-0">
          <span className="font-body text-label-sm text-on-surface-variant">Outflow</span>
          <span className="font-mono text-mono-md text-on-surface tabular-nums truncate">
            -{formatCurrency(summary.outflow, false, currency)}
          </span>
        </div>
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md px-gutter-md py-3 flex flex-col gap-0.5 min-w-0">
          <span className="font-body text-label-sm text-on-surface-variant">Net</span>
          <span
            className={`font-mono text-mono-md tabular-nums truncate ${
              summary.net < 0 ? 'text-error' : 'text-primary'
            }`}
          >
            {summary.net < 0
              ? `-${formatCurrency(Math.abs(summary.net), false, currency)}`
              : formatCurrency(summary.net, false, currency)}
          </span>
        </div>
      </section>

      {/* Grouped Transaction Ledger */}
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
    </AppShell>
  );
}
