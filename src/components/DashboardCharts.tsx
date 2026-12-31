import { useMemo, useState } from 'react';
import { CalendarClock, CreditCard, Gauge, Percent, Receipt, Store } from 'lucide-react';
import { PAYMENT_METHOD_META } from '../domain/validation';
import {
  CurrencyCode,
  MonthKey,
  PaymentMethod,
  RecurringBill,
  Transaction,
} from '../types/finance';
import { formatCurrency, getCurrentMonthKey } from '../utils/format';
import { isBillLoggedForMonth, isCompletedEmi } from './RecurringBillsSection';

const CHART_PALETTE = [
  '#2563EB', // Blue
  '#059669', // Emerald
  '#D97706', // Amber
  '#7C3AED', // Violet
  '#DC2626', // Rose
  '#64748B', // Slate (Other)
] as const;

interface DashboardKpiStripProps {
  totalIncome: number;
  totalExpenses: number;
  transactions: Transaction[];
  recurringBills: RecurringBill[];
  selectedMonth: MonthKey;
  currency: CurrencyCode;
  onOpenBills: () => void;
}

export function DashboardKpiStrip({
  totalIncome,
  totalExpenses,
  transactions,
  recurringBills,
  selectedMonth,
  currency,
  onOpenBills,
}: DashboardKpiStripProps) {
  const netSaved = totalIncome - totalExpenses;
  const savingsRate =
    totalIncome > 0 ? Math.round((netSaved / totalIncome) * 1000) / 10 : null;

  const avgDailySpend = useMemo(() => {
    const expenseTxs = transactions.filter((t) => t.type === 'expense');
    if (expenseTxs.length === 0) return { perDay: 0, daysBasis: 0 };

    const currentMonth = getCurrentMonthKey();
    const [yStr, mStr] = selectedMonth.split('-');
    const year = Number(yStr) || new Date().getFullYear();
    const monthNum = Number(mStr) || new Date().getMonth() + 1;
    const daysInMonth = new Date(year, monthNum, 0).getDate();

    const daysBasis =
      selectedMonth === currentMonth
        ? Math.max(1, new Date().getDate())
        : selectedMonth < currentMonth
        ? daysInMonth
        : 1;

    return {
      perDay: totalExpenses / daysBasis,
      daysBasis,
    };
  }, [transactions, selectedMonth, totalExpenses]);

  const txCounts = useMemo(() => {
    let expenses = 0;
    let income = 0;
    for (const tx of transactions) {
      if (tx.type === 'income') income += 1;
      else expenses += 1;
    }
    return { total: transactions.length, expenses, income };
  }, [transactions]);

  const billSummary = useMemo(() => {
    const active = recurringBills.filter((b) => !isCompletedEmi(b));
    const committed = active
      .filter((b) => b.type !== 'income')
      .reduce((acc, b) => acc + b.amount, 0);
    const doneCount = active.filter((b) => isBillLoggedForMonth(b, selectedMonth)).length;
    const pendingCount = active.length - doneCount;
    return {
      total: active.length,
      committed,
      doneCount,
      pendingCount,
    };
  }, [recurringBills, selectedMonth]);

  return (
    <section
      aria-label="Key financial metrics"
      className="grid grid-cols-2 lg:grid-cols-4 gap-3"
    >
      {/* KPI 1: Savings Rate */}
      <article className="bg-surface-container-lowest border border-outline-variant rounded-md px-3.5 py-3 flex flex-col gap-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="font-body text-[12px] text-on-surface-variant truncate">
            Savings rate
          </span>
          <Percent className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
        </div>
        <span
          className={`font-headline text-title-lg sm:text-headline-md tabular-nums truncate ${
            savingsRate === null
              ? 'text-on-surface'
              : savingsRate < 0
              ? 'text-error'
              : 'text-success'
          }`}
        >
          {savingsRate === null ? '—' : `${savingsRate}%`}
        </span>
        <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant truncate tabular-nums">
          {totalIncome > 0
            ? `${netSaved < 0 ? '−' : ''}${formatCurrency(Math.abs(netSaved), false, currency)} net`
            : 'Add income to track'}
        </span>
      </article>

      {/* KPI 2: Avg Daily Spend */}
      <article className="bg-surface-container-lowest border border-outline-variant rounded-md px-3.5 py-3 flex flex-col gap-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="font-body text-[12px] text-on-surface-variant truncate">
            Avg daily spend
          </span>
          <Gauge className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
        </div>
        <span className="font-headline text-title-lg sm:text-headline-md text-on-surface tabular-nums truncate">
          {formatCurrency(Math.round(avgDailySpend.perDay), false, currency)}
        </span>
        <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant truncate tabular-nums">
          {avgDailySpend.daysBasis > 0
            ? `Across ${avgDailySpend.daysBasis} ${avgDailySpend.daysBasis === 1 ? 'day' : 'days'}`
            : 'No expenses yet'}
        </span>
      </article>

      {/* KPI 3: Transactions */}
      <article className="bg-surface-container-lowest border border-outline-variant rounded-md px-3.5 py-3 flex flex-col gap-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="font-body text-[12px] text-on-surface-variant truncate">
            Transactions
          </span>
          <Receipt className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
        </div>
        <span className="font-headline text-title-lg sm:text-headline-md text-on-surface tabular-nums truncate">
          {txCounts.total}
        </span>
        <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant truncate tabular-nums">
          {txCounts.total === 0
            ? 'No entries yet'
            : `${txCounts.expenses} ${txCounts.expenses === 1 ? 'expense' : 'expenses'} · ${txCounts.income} income`}
        </span>
      </article>

      {/* KPI 4: Bills & EMIs committed */}
      <button
        type="button"
        onClick={onOpenBills}
        className="text-left bg-surface-container-lowest border border-outline-variant rounded-md px-3.5 py-3 flex flex-col gap-1 min-w-0 hover:border-primary/45 transition-colors cursor-pointer"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-body text-[12px] text-on-surface-variant truncate">
            Bills &amp; EMIs
          </span>
          <CalendarClock className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
        </div>
        <span className="font-headline text-title-lg sm:text-headline-md text-on-surface tabular-nums truncate">
          {formatCurrency(billSummary.committed, false, currency)}
        </span>
        <span
          className={`font-body text-[11px] sm:text-[12px] truncate tabular-nums ${
            billSummary.pendingCount > 0 ? 'text-warning font-medium' : 'text-on-surface-variant'
          }`}
        >
          {billSummary.total === 0
            ? 'Tap to add bills / EMIs'
            : `${billSummary.doneCount}/${billSummary.total} paid · ${billSummary.pendingCount} pending`}
        </span>
      </button>
    </section>
  );
}

interface DashboardChartsGridProps {
  transactions: Transaction[];
  currency: CurrencyCode;
  onSelectCategory: (categoryId: string) => void;
}

export function DashboardChartsGrid({
  transactions,
  currency,
  onSelectCategory,
}: DashboardChartsGridProps) {
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'merchants' | 'payments'>('merchants');

  const categorySlices = useMemo(() => {
    const map = new Map<string, { id: string; label: string; amount: number; count: number }>();
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const prev = map.get(tx.categoryId);
      if (prev) {
        prev.amount += tx.amount;
        prev.count += 1;
      } else {
        map.set(tx.categoryId, {
          id: tx.categoryId,
          label: tx.categoryLabel,
          amount: tx.amount,
          count: 1,
        });
      }
    }

    const sorted = Array.from(map.values()).sort((a, b) => b.amount - a.amount);
    const total = sorted.reduce((acc, item) => acc + item.amount, 0);
    if (total <= 0) return { slices: [], total: 0 };

    const top = sorted.slice(0, 5);
    const rest = sorted.slice(5);
    const combined = [...top];
    if (rest.length > 0) {
      combined.push({
        id: '__other__',
        label: `Other (${rest.length})`,
        amount: rest.reduce((acc, item) => acc + item.amount, 0),
        count: rest.reduce((acc, item) => acc + item.count, 0),
      });
    }

    const circumference = 2 * Math.PI * 52;
    let offset = 0;
    const slices = combined.map((item, idx) => {
      const share = item.amount / total;
      const length = share * circumference;
      const slice = {
        ...item,
        sharePct: Math.round(share * 100),
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
        dasharray: `${length} ${circumference - length}`,
        dashoffset: -offset,
      };
      offset += length;
      return slice;
    });

    return { slices, total };
  }, [transactions]);

  const activeSlice =
    hoveredCatId !== null
      ? categorySlices.slices.find((s) => s.id === hoveredCatId) ?? null
      : null;

  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, { id: string; label: string; amount: number; count: number }>();
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const key = tx.paymentMethod ?? 'unspecified';
      const label = tx.paymentMethod
        ? PAYMENT_METHOD_META[tx.paymentMethod as PaymentMethod].label
        : 'Unspecified';
      const prev = map.get(key);
      if (prev) {
        prev.amount += tx.amount;
        prev.count += 1;
      } else {
        map.set(key, { id: key, label, amount: tx.amount, count: 1 });
      }
    }
    const rows = Array.from(map.values()).sort((a, b) => b.amount - a.amount);
    const maxVal = Math.max(1, ...rows.map((r) => r.amount));
    const total = rows.reduce((acc, r) => acc + r.amount, 0);
    return { rows, maxVal, total };
  }, [transactions]);

  const topMerchants = useMemo(() => {
    const map = new Map<string, { id: string; label: string; amount: number; count: number }>();
    let totalExpenseAmt = 0;
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      totalExpenseAmt += tx.amount;
      const trimmed = tx.merchant.trim() || tx.categoryLabel;
      const key = trimmed.toLowerCase();
      const prev = map.get(key);
      if (prev) {
        prev.amount += tx.amount;
        prev.count += 1;
      } else {
        map.set(key, { id: key, label: trimmed, amount: tx.amount, count: 1 });
      }
    }
    const rows = Array.from(map.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
    const maxVal = Math.max(1, ...rows.map((r) => r.amount));
    return { rows, maxVal, total: totalExpenseAmt };
  }, [transactions]);

  return (
    <section
      aria-label="Spending breakdown and merchant charts"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
    >
      {/* Left: Category Breakdown Donut */}
      <article className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-md p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-body text-title-md text-on-surface">Spending by category</h2>
          <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
            {formatCurrency(categorySlices.total, false, currency)}
          </span>
        </div>

        {categorySlices.slices.length === 0 ? (
          <div className="flex-1 min-h-[160px] flex items-center justify-center text-center font-body text-body-sm text-on-surface-variant">
            Log an expense to see your category breakdown.
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-5 flex-1">
            <div className="relative w-[136px] h-[136px] shrink-0">
              <svg viewBox="0 0 136 136" className="w-full h-full -rotate-90" role="img" aria-label="Category spending donut chart">
                <circle
                  cx="68"
                  cy="68"
                  r="52"
                  fill="none"
                  stroke="var(--color-surface-container)"
                  strokeWidth="16"
                />
                {categorySlices.slices.map((slice) => {
                  const isDimmed = hoveredCatId !== null && hoveredCatId !== slice.id;
                  return (
                    <circle
                      key={slice.id}
                      cx="68"
                      cy="68"
                      r="52"
                      fill="none"
                      stroke={slice.color}
                      strokeWidth={hoveredCatId === slice.id ? 19 : 16}
                      strokeDasharray={slice.dasharray}
                      strokeDashoffset={slice.dashoffset}
                      strokeOpacity={isDimmed ? 0.35 : 1}
                      onMouseEnter={() => setHoveredCatId(slice.id)}
                      onMouseLeave={() => setHoveredCatId(null)}
                      onClick={() => {
                        if (slice.id !== '__other__') onSelectCategory(slice.id);
                      }}
                      className="transition-all duration-150 cursor-pointer"
                    />
                  );
                })}
              </svg>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                <span className="font-body text-[11px] text-on-surface-variant truncate max-w-[82px]">
                  {activeSlice ? activeSlice.label : 'Total'}
                </span>
                <span className="font-headline text-[14px] font-semibold text-on-surface tabular-nums leading-tight">
                  {activeSlice
                    ? `${activeSlice.sharePct}%`
                    : formatCurrency(categorySlices.total, false, currency)}
                </span>
              </div>
            </div>

            <div className="flex flex-col divide-y divide-outline-variant/60 w-full min-w-0">
              {categorySlices.slices.map((slice) => {
                const isActive = hoveredCatId === slice.id;
                const clickable = slice.id !== '__other__';
                return (
                  <button
                    key={slice.id}
                    type="button"
                    disabled={!clickable}
                    onMouseEnter={() => setHoveredCatId(slice.id)}
                    onMouseLeave={() => setHoveredCatId(null)}
                    onClick={() => {
                      if (clickable) onSelectCategory(slice.id);
                    }}
                    className={`py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-left transition-colors ${
                      clickable ? 'cursor-pointer hover:text-primary' : 'cursor-default'
                    } ${isActive ? 'text-primary' : 'text-on-surface'}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: slice.color }}
                        aria-hidden="true"
                      />
                      <span className="font-body text-[13px] truncate">{slice.label}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono text-[12px] tabular-nums">
                      <span className="text-on-surface-variant">{slice.sharePct}%</span>
                      <span className="text-on-surface font-medium">
                        {formatCurrency(slice.amount, false, currency)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </article>

      {/* Right: Top Merchants / Payment Method Mix */}
      <article className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-md p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-body text-title-md text-on-surface">
            {rightTab === 'merchants' ? 'Top merchants' : 'Payment methods'}
          </h2>
          <div
            role="group"
            aria-label="Dashboard chart view"
            className="inline-flex p-0.5 rounded bg-surface-container-low border border-outline-variant shrink-0"
          >
            <button
              type="button"
              onClick={() => setRightTab('merchants')}
              aria-pressed={rightTab === 'merchants'}
              className={`px-2.5 py-1 rounded-sm font-body text-[12px] transition-colors cursor-pointer whitespace-nowrap ${
                rightTab === 'merchants'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Merchants
            </button>
            <button
              type="button"
              onClick={() => setRightTab('payments')}
              aria-pressed={rightTab === 'payments'}
              className={`px-2.5 py-1 rounded-sm font-body text-[12px] transition-colors cursor-pointer whitespace-nowrap ${
                rightTab === 'payments'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Payments
            </button>
          </div>
        </div>

        {rightTab === 'merchants' ? (
          topMerchants.rows.length === 0 ? (
            <div className="flex-1 min-h-[160px] flex flex-col items-center justify-center gap-1.5 text-center font-body text-body-sm text-on-surface-variant">
              <Store className="w-5 h-5 text-outline" aria-hidden="true" />
              <span>Log expenses to see your top merchants.</span>
            </div>
          ) : (
            <div className="flex flex-col gap-3 flex-1 justify-center">
              {topMerchants.rows.map((row, idx) => {
                const sharePct =
                  topMerchants.total > 0
                    ? Math.round((row.amount / topMerchants.total) * 100)
                    : 0;
                return (
                  <div key={row.id} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 text-[13px] font-body">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-medium text-on-surface truncate">{row.label}</span>
                        <span className="text-[12px] text-on-surface-variant shrink-0">
                          · {row.count} {row.count === 1 ? 'entry' : 'entries'}
                        </span>
                      </div>
                      <span className="font-mono text-[12px] text-on-surface tabular-nums shrink-0">
                        {formatCurrency(row.amount, false, currency)}{' '}
                        <span className="text-on-surface-variant">({sharePct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(4, (row.amount / topMerchants.maxVal) * 100)}%`,
                          backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : paymentBreakdown.rows.length === 0 ? (
          <div className="flex-1 min-h-[160px] flex flex-col items-center justify-center gap-1.5 text-center font-body text-body-sm text-on-surface-variant">
            <CreditCard className="w-5 h-5 text-outline" aria-hidden="true" />
            <span>No payment data yet for this month.</span>
          </div>
        ) : (
          <div className="flex flex-col gap-3 flex-1 justify-center">
            {paymentBreakdown.rows.map((row, idx) => {
              const sharePct =
                paymentBreakdown.total > 0
                  ? Math.round((row.amount / paymentBreakdown.total) * 100)
                  : 0;
              return (
                <div key={row.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 text-[13px] font-body">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-medium text-on-surface truncate">{row.label}</span>
                      <span className="text-[12px] text-on-surface-variant">
                        · {row.count} {row.count === 1 ? 'entry' : 'entries'}
                      </span>
                    </div>
                    <span className="font-mono text-[12px] text-on-surface tabular-nums shrink-0">
                      {formatCurrency(row.amount, false, currency)}{' '}
                      <span className="text-on-surface-variant">({sharePct}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(4, (row.amount / paymentBreakdown.maxVal) * 100)}%`,
                        backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </article>
    </section>
  );
}
