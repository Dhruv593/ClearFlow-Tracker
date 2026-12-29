import { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { AddCategoryModal, EditLimitModal } from '../components/BudgetModals';
import { CategoryIcon } from '../components/CategoryIcon';
import { ConfirmActionModal } from '../components/ConfirmActionModal';
import { MonthPicker } from '../components/MonthPicker';
import { RecurringBillsSection } from '../components/RecurringBillsSection';
import { useFinance } from '../context/FinanceContext';
import { BudgetCategory, RoutePath, TransactionType } from '../types/finance';
import {
  formatCurrency,
  getMonthlySavingPlan,
  getMonthMeta,
  getSafeToSpendToday,
} from '../utils/format';

interface CategoryBudgetsPageProps {
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

export function CategoryBudgetsPage({ onNavigate }: CategoryBudgetsPageProps) {
  const {
    selectedMonth,
    setSelectedMonth,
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
    budgetsTab,
    setBudgetsTab,
    getCategorySpent,
    updateCategoryLimit,
    addCategory,
    deleteCategory,
    addRecurringBill,
    updateRecurringBill,
    deleteRecurringBill,
    logRecurringBill,
    setTransactionsCategoryFilter,
    loadStarterWorkspace,
    clearError,
  } = useFinance();

  const [editingCategory, setEditingCategory] = useState<BudgetCategory | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<BudgetCategory | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addBillSignal, setAddBillSignal] = useState(0);

  const monthMeta = getMonthMeta(selectedMonth);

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

  const savingPlan = useMemo(
    () =>
      getMonthlySavingPlan(totalIncome, totalExpenses, profile?.monthlyInitialSaving ?? 0),
    [totalIncome, totalExpenses, profile?.monthlyInitialSaving]
  );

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

  const allocationDiff =
    savingPlan.status !== 'unset' && totalIncome > 0
      ? savingPlan.spendablePool - totals.limit
      : null;

  const handlePrimaryAdd = () => {
    if (budgetsTab === 'bills') {
      setAddBillSignal((n) => n + 1);
    } else {
      setAddModalOpen(true);
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!deletingCategory) return;
    setDeleteBusy(true);
    try {
      await deleteCategory(deletingCategory.id);
      setDeletingCategory(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <AppShell activeRoute="budgets" onNavigate={onNavigate}>
      {/* Desktop Page Header */}
      <header className="hidden lg:flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-on-surface">Budgets &amp; bills</h1>
          <MonthPicker
            value={selectedMonth}
            onChange={setSelectedMonth}
            onStep={stepMonth}
          />
        </div>

        <button
          type="button"
          onClick={handlePrimaryAdd}
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 rounded bg-primary text-on-primary font-body text-label-lg transition-colors duration-150 hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{budgetsTab === 'bills' ? 'Add bill' : 'Add category'}</span>
        </button>
      </header>

      {/* Mobile Heading & Primary Action */}
      <div className="lg:hidden flex items-center justify-between gap-2">
        <h1 className="font-headline text-headline-md text-on-surface truncate">
          Budgets &amp; bills
        </h1>
        <button
          type="button"
          onClick={handlePrimaryAdd}
          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{budgetsTab === 'bills' ? 'Add bill' : 'Add category'}</span>
        </button>
      </div>

      {/* Segmented Tab Switcher */}
      <div
        className="inline-flex self-start p-1 rounded bg-surface-container-low border border-outline-variant"
        role="tablist"
        aria-label="Budgets and recurring bills sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={budgetsTab === 'categories'}
          onClick={() => setBudgetsTab('categories')}
          className={`px-4 py-1.5 rounded-sm font-body text-label-lg transition-colors cursor-pointer whitespace-nowrap ${
            budgetsTab === 'categories'
              ? 'bg-surface-container-lowest text-primary shadow-sm border border-outline-variant/60'
              : 'text-on-surface-variant hover:text-on-surface border border-transparent'
          }`}
        >
          Categories ({categories.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={budgetsTab === 'bills'}
          onClick={() => setBudgetsTab('bills')}
          className={`px-4 py-1.5 rounded-sm font-body text-label-lg transition-colors cursor-pointer whitespace-nowrap ${
            budgetsTab === 'bills'
              ? 'bg-surface-container-lowest text-primary shadow-sm border border-outline-variant/60'
              : 'text-on-surface-variant hover:text-on-surface border border-transparent'
          }`}
        >
          Recurring bills ({recurringBills.length})
        </button>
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

      {budgetsTab === 'categories' ? (
        <div className="flex flex-col gap-4">
          {/* Compact Overall Budget Strip */}
          <section
            aria-label="Overall budget"
            className="bg-surface-container-lowest border border-outline-variant rounded-md p-3.5 sm:p-4 flex flex-col gap-2.5"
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

            {(allocationDiff !== null || safeToSpend) && (
              <div className="pt-2.5 border-t border-outline-variant flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-body text-[12px] sm:text-[13px] tabular-nums">
                {allocationDiff !== null ? (
                  <span className="text-on-surface-variant">
                    Spendable{' '}
                    <strong className="font-medium text-on-surface">
                      {formatCurrency(savingPlan.spendablePool, false, currency)}
                    </strong>
                    {' · '}
                    <span
                      className={
                        allocationDiff < 0
                          ? 'text-warning font-medium'
                          : 'text-success font-medium'
                      }
                    >
                      {allocationDiff < 0
                        ? `${formatCurrency(Math.abs(allocationDiff), false, currency)} over`
                        : `${formatCurrency(allocationDiff, false, currency)} unallocated`}
                    </span>
                  </span>
                ) : (
                  <span className="text-on-surface-variant">
                    Daily allowance
                  </span>
                )}

                {safeToSpend && (
                  <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
                    <span>
                      Safe today ({safeToSpend.daysLeft}d left):
                    </span>
                    <span
                      className={`font-mono font-medium tabular-nums ${
                        safeToSpend.isOverBudget ? 'text-error' : 'text-success'
                      }`}
                    >
                      {safeToSpend.isOverBudget
                        ? 'Over budget'
                        : `${formatCurrency(safeToSpend.perDay, false, currency)}/day`}
                    </span>
                  </span>
                )}
              </div>
            )}
          </section>

          {/* Category Limits Grid */}
          {loadingCategories ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="bg-surface-container-lowest border border-outline-variant rounded-md p-3.5 sm:p-4 flex flex-col gap-2.5 animate-pulse"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded bg-surface-container shrink-0" />
                    <div className="flex flex-col gap-1 flex-1">
                      <div className="h-3.5 w-24 bg-surface-container rounded" />
                      <div className="h-3 w-28 bg-surface-container rounded" />
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-surface-container rounded-full" />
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
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4"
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

                const pctTextColor = isOver
                  ? 'text-error'
                  : isWarning
                  ? 'text-warning'
                  : 'text-primary';

                const barBg = isOver ? 'bg-error' : isWarning ? 'bg-warning' : 'bg-primary';
                const footerColor = isOver
                  ? 'text-error'
                  : isWarning
                  ? 'text-warning'
                  : 'text-on-surface-variant';

                return (
                  <article
                    key={cat.id}
                    className="bg-surface-container-lowest border border-outline-variant rounded-md p-3.5 sm:p-4 flex flex-col gap-2.5"
                  >
                    <header className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`inline-flex items-center justify-center w-8 h-8 rounded shrink-0 ${iconBg}`}
                        >
                          <CategoryIcon name={cat.icon} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-body text-[14px] font-semibold text-on-surface truncate leading-snug">
                            {cat.name}
                          </h3>
                          <p className="font-body text-[12px] text-on-surface-variant tabular-nums truncate">
                            {formatCurrency(spent, false, currency)} /{' '}
                            {formatCurrency(cat.limit, false, currency)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-[12px] font-semibold tabular-nums whitespace-nowrap shrink-0 ${pctTextColor}`}
                      >
                        {pct}%
                      </span>
                    </header>

                    <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${barBg}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>

                    <footer className="flex items-center justify-between gap-2 text-[12px]">
                      <span className={`font-body tabular-nums truncate ${footerColor}`}>
                        {isOver
                          ? `${formatCurrency(Math.abs(remaining), false, currency)} over`
                          : `${formatCurrency(Math.max(0, remaining), false, currency)} left`}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setTransactionsCategoryFilter(cat.id);
                            onNavigate('transactions');
                          }}
                          className="text-on-surface-variant font-body text-[12px] hover:text-primary hover:underline cursor-pointer px-1"
                        >
                          Entries
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCategory(cat)}
                          className="text-primary font-body text-[12px] font-medium hover:underline cursor-pointer px-1"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingCategory(cat)}
                          aria-label={`Delete ${cat.name} category`}
                          title={`Delete ${cat.name}`}
                          className="inline-flex items-center justify-center w-6 h-6 rounded text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" strokeWidth={1.8} />
                        </button>
                      </div>
                    </footer>
                  </article>
                );
              })}
            </section>
          )}
        </div>
      ) : (
        <RecurringBillsSection
          bills={recurringBills}
          loading={loadingBills}
          categories={categories}
          selectedMonth={selectedMonth}
          currency={currency}
          hideHeader
          addSignal={addBillSignal}
          onAdd={async (input) => {
            await addRecurringBill(input);
          }}
          onUpdate={async (id, input) => {
            await updateRecurringBill(id, input);
          }}
          onDelete={deleteRecurringBill}
          onLogForMonth={logRecurringBill}
        />
      )}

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

      <ConfirmActionModal
        open={Boolean(deletingCategory)}
        title={deletingCategory ? `Delete ${deletingCategory.name}?` : 'Delete category?'}
        description="This removes the budget category limit from your workspace. Existing transactions will stay in your history."
        confirmLabel="Delete category"
        busyLabel="Deleting…"
        busy={deleteBusy}
        onClose={() => {
          if (!deleteBusy) setDeletingCategory(null);
        }}
        onConfirm={handleConfirmDeleteCategory}
      />
    </AppShell>
  );
}
