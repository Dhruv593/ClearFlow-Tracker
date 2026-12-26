import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { AddCategoryModal, EditLimitModal } from '../components/BudgetModals';
import { CategoryIcon } from '../components/CategoryIcon';
import { RecurringBillsSection } from '../components/RecurringBillsSection';
import { useFinance } from '../context/FinanceContext';
import { BudgetCategory, RoutePath, TransactionType } from '../types/finance';
import { formatCurrency, getMonthMeta, getSafeToSpendToday } from '../utils/format';

interface CategoryBudgetsPageProps {
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

export function CategoryBudgetsPage({ onNavigate }: CategoryBudgetsPageProps) {
  const {
    selectedMonth,
    stepMonth,
    categories,
    transactions,
    recurringBills,
    profile,
    currency,
    loadingCategories,
    loadingBills,
    dataError,
    seeding,
    getCategorySpent,
    updateCategoryLimit,
    addCategory,
    addRecurringBill,
    updateRecurringBill,
    deleteRecurringBill,
    logRecurringBill,
    setTransactionsCategoryFilter,
    loadStarterWorkspace,
    clearError,
  } = useFinance();

  const [editingCategory, setEditingCategory] = useState<BudgetCategory | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const monthMeta = getMonthMeta(selectedMonth);

  const totals = useMemo(() => {
    const limitSum = categories.reduce((acc, cat) => acc + cat.limit, 0);
    const spentSum = categories.reduce((acc, cat) => acc + getCategorySpent(cat.id), 0);
    return {
      limit: limitSum,
      spent: spentSum,
      remaining: limitSum - spentSum,
    };
  }, [categories, getCategorySpent]);

  const safeToSpend = useMemo(
    () => getSafeToSpendToday(categories, transactions, selectedMonth),
    [categories, transactions, selectedMonth]
  );

  return (
    <AppShell activeRoute="budgets" onNavigate={onNavigate}>
      {/* Desktop Page Header */}
      <header className="hidden lg:flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-on-surface">Category budgets</h1>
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
          onClick={() => onNavigate('add', 'expense')}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-primary text-on-primary font-body text-label-lg transition-colors duration-150 hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add expense</span>
        </button>
      </header>

      {/* Mobile Heading */}
      <div className="lg:hidden flex items-baseline justify-between gap-2">
        <h1 className="font-headline text-headline-lg text-on-surface">Category budgets</h1>
        <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
          {monthMeta.shortLabel}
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

      {/* Overall Budget Strip */}
      <section
        aria-label="Overall budget"
        className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="grid grid-cols-3 gap-gutter-sm lg:gap-gutter-lg">
          <div className="flex flex-col gap-0.5 lg:gap-gutter-xs min-w-0">
            <span className="font-body text-label-sm text-on-surface-variant">
              <span className="sm:hidden">Limit</span>
              <span className="hidden sm:inline">Total monthly limit</span>
            </span>
            <span className="font-headline text-title-md sm:text-headline-md text-on-surface tabular-nums truncate">
              <span className="sm:hidden">{formatCurrency(totals.limit, false, currency)}</span>
              <span className="hidden sm:inline">{formatCurrency(totals.limit, true, currency)}</span>
            </span>
          </div>

          <div className="flex flex-col gap-0.5 lg:gap-gutter-xs min-w-0">
            <span className="font-body text-label-sm text-on-surface-variant">
              <span className="sm:hidden">Spent</span>
              <span className="hidden sm:inline">Spent so far</span>
            </span>
            <span className="font-headline text-title-md sm:text-headline-md text-primary tabular-nums truncate">
              <span className="sm:hidden">{formatCurrency(totals.spent, false, currency)}</span>
              <span className="hidden sm:inline">{formatCurrency(totals.spent, true, currency)}</span>
            </span>
          </div>

          <div className="flex flex-col gap-0.5 lg:gap-gutter-xs min-w-0">
            <span className="font-body text-label-sm text-on-surface-variant">
              <span className="sm:hidden">Left</span>
              <span className="hidden sm:inline">Remaining</span>
            </span>
            <span
              className={`font-headline text-title-md sm:text-headline-md tabular-nums truncate ${
                totals.remaining < 0 ? 'text-error' : 'text-success'
              }`}
            >
              <span className="sm:hidden">
                {totals.remaining < 0
                  ? `-${formatCurrency(Math.abs(totals.remaining), false, currency)}`
                  : formatCurrency(totals.remaining, false, currency)}
              </span>
              <span className="hidden sm:inline">
                {totals.remaining < 0
                  ? `-${formatCurrency(Math.abs(totals.remaining), true, currency)}`
                  : formatCurrency(totals.remaining, true, currency)}
              </span>
            </span>
          </div>
        </div>

        {safeToSpend && (
          <div className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
            <span className="font-body text-label-sm text-on-surface-variant">
              Safe to spend today ({safeToSpend.daysLeft}{' '}
              {safeToSpend.daysLeft === 1 ? 'day' : 'days'} left in month)
            </span>
            <span
              className={`font-mono text-mono-md tabular-nums ${
                safeToSpend.isOverBudget ? 'text-error' : 'text-success'
              }`}
            >
              {safeToSpend.isOverBudget
                ? 'Over budget'
                : `${formatCurrency(safeToSpend.perDay, false, currency)} / day`}
            </span>
          </div>
        )}
      </section>

      {/* Category Limits Header & Grid */}
      <div className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <h2 className="font-headline text-title-md lg:text-title-lg text-on-surface">
            Category limits
          </h2>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center justify-center gap-gutter-xs px-3 lg:px-gutter-md py-1.5 lg:py-2 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-sm lg:text-label-lg transition-colors duration-150 hover:bg-primary-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add category</span>
          </button>
        </div>

        {loadingCategories ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md lg:gap-gutter-lg">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-4 animate-pulse"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded bg-surface-container shrink-0" />
                  <div className="flex flex-col gap-1.5 flex-1">
                    <div className="h-4 w-28 bg-surface-container rounded" />
                    <div className="h-3 w-36 bg-surface-container rounded" />
                  </div>
                </div>
                <div className="h-2 w-full bg-surface-container rounded-full" />
              </div>
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <p className="font-body text-title-md text-on-surface">No budget categories yet</p>
            <p className="font-body text-body-sm text-on-surface-variant max-w-sm">
              Create your own monthly categories or load starter categories for {monthMeta.label}.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="px-gutter-md py-2 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer"
              >
                Add category
              </button>
              {profile && !profile.seededSampleData && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => {
                    void loadStarterWorkspace();
                  }}
                  className="px-gutter-md py-2 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-lg hover:bg-primary-95 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {seeding ? 'Loading…' : 'Load starter categories'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <section
            aria-label="Category limits list"
            className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md lg:gap-gutter-lg items-stretch"
          >
            {categories.map((cat) => {
              const spent = getCategorySpent(cat.id);
              const pct =
                cat.limit > 0 ? Math.round((spent / cat.limit) * 100) : spent > 0 ? 100 : 0;
              const barWidth = Math.min(100, Math.max(0, pct));
              const remaining = cat.limit - spent;
              const isOver = spent > cat.limit;
              const isWarning = !isOver && pct >= 85 && pct < 100;

              const iconBg = isOver
                ? 'bg-error-container text-on-error-container'
                : isWarning
                ? 'bg-warning-container text-on-warning-container'
                : 'bg-primary-95 text-primary';

              const badgeBg = isOver
                ? 'bg-error-container text-on-error-container'
                : isWarning
                ? 'bg-warning-container text-on-warning-container'
                : 'bg-primary-95 text-primary';

              const barBg = isOver ? 'bg-error' : isWarning ? 'bg-warning' : 'bg-primary';
              const footerColor = isOver
                ? 'text-error'
                : isWarning
                ? 'text-warning'
                : 'text-on-surface-variant';

              return (
                <article
                  key={cat.id}
                  className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-sm lg:gap-gutter-md h-full"
                >
                  <header className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center w-9 h-9 lg:w-10 lg:h-10 rounded shrink-0 ${iconBg}`}
                      >
                        <CategoryIcon name={cat.icon} className="w-[18px] h-[18px] lg:w-5 lg:h-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-body text-title-md text-on-surface truncate">
                          {cat.name}
                        </h3>
                        <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                          {formatCurrency(spent, true, currency)} of{' '}
                          {formatCurrency(cat.limit, true, currency)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full font-body text-label-sm tabular-nums whitespace-nowrap shrink-0 ${badgeBg}`}
                    >
                      {pct}%
                    </span>
                  </header>

                  <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${barBg}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  <footer className="flex items-center justify-between gap-2 pt-1 lg:pt-gutter-xs mt-auto">
                    <span className={`font-body text-body-sm tabular-nums ${footerColor}`}>
                      {isOver
                        ? `${formatCurrency(Math.abs(remaining), true, currency)} over limit`
                        : `${formatCurrency(Math.max(0, remaining), true, currency)} left`}
                    </span>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setTransactionsCategoryFilter(cat.id);
                          onNavigate('transactions');
                        }}
                        className="text-on-surface-variant font-body text-label-sm hover:text-primary hover:underline cursor-pointer"
                      >
                        Entries
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCategory(cat)}
                        className="text-primary font-body text-label-lg hover:underline cursor-pointer"
                      >
                        Edit limit
                      </button>
                    </div>
                  </footer>
                </article>
              );
            })}
          </section>
        )}
      </div>

      <RecurringBillsSection
        bills={recurringBills}
        loading={loadingBills}
        categories={categories}
        selectedMonth={selectedMonth}
        currency={currency}
        onAdd={async (input) => {
          await addRecurringBill(input);
        }}
        onUpdate={async (id, input) => {
          await updateRecurringBill(id, input);
        }}
        onDelete={deleteRecurringBill}
        onLogForMonth={logRecurringBill}
      />

      <EditLimitModal
        category={editingCategory}
        currency={currency}
        onClose={() => setEditingCategory(null)}
        onSave={updateCategoryLimit}
      />

      <AddCategoryModal
        open={addModalOpen}
        currency={currency}
        onClose={() => setAddModalOpen(false)}
        onAdd={async (name, limit, icon) => {
          await addCategory(name, limit, icon);
        }}
      />
    </AppShell>
  );
}
