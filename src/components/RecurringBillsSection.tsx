import { useEffect, useState } from 'react';
import { CalendarClock, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { PAYMENT_METHOD_META } from '../domain/validation';
import {
  BudgetCategory,
  CurrencyCode,
  MonthKey,
  NewRecurringBillInput,
  RecurringBill,
} from '../types/finance';
import { formatCurrency, getCurrentMonthKey, getMonthMeta } from '../utils/format';
import { RecurringBillModal } from './RecurringBillModal';

interface RecurringBillsSectionProps {
  bills: RecurringBill[];
  loading: boolean;
  categories: BudgetCategory[];
  selectedMonth: MonthKey;
  currency: CurrencyCode;
  hideHeader?: boolean;
  addSignal?: number;
  onAdd: (input: NewRecurringBillInput) => Promise<void>;
  onUpdate: (id: string, input: NewRecurringBillInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onLogForMonth: (bill: RecurringBill) => Promise<void>;
}

function ordinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function getBillDueStatus(
  dueDay: number,
  selectedMonth: MonthKey,
  isLogged: boolean
): { label: string; tone: 'success' | 'error' | 'warning' | 'muted' } {
  if (isLogged) return { label: 'Logged', tone: 'success' };

  const currentMonth = getCurrentMonthKey();
  const [yStr, mStr] = selectedMonth.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const monthIdx = (Number(mStr) || new Date().getMonth() + 1) - 1;
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();
  const effectiveDueDay = Math.min(Math.max(1, dueDay), lastDay);

  if (selectedMonth < currentMonth) {
    return { label: `Was due ${ordinalDay(effectiveDueDay)}`, tone: 'error' };
  }
  if (selectedMonth > currentMonth) {
    return { label: `Due ${ordinalDay(effectiveDueDay)}`, tone: 'muted' };
  }

  const todayDay = new Date().getDate();
  const diff = effectiveDueDay - todayDay;
  if (diff < 0) {
    const daysLate = Math.abs(diff);
    return {
      label: daysLate === 1 ? 'Overdue by 1 day' : `Overdue by ${daysLate} days`,
      tone: 'error',
    };
  }
  if (diff === 0) {
    return { label: 'Due today', tone: 'warning' };
  }
  if (diff <= 3) {
    return {
      label: diff === 1 ? 'Due tomorrow' : `Due in ${diff} days`,
      tone: 'warning',
    };
  }
  return { label: `Due in ${diff} days`, tone: 'muted' };
}

export function RecurringBillsSection({
  bills,
  loading,
  categories,
  selectedMonth,
  currency,
  hideHeader = false,
  addSignal = 0,
  onAdd,
  onUpdate,
  onDelete,
  onLogForMonth,
}: RecurringBillsSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<RecurringBill | null>(null);
  const [loggingId, setLoggingId] = useState<string | null>(null);

  useEffect(() => {
    if (addSignal > 0) {
      setEditingBill(null);
      setModalOpen(true);
    }
  }, [addSignal]);

  const monthMeta = getMonthMeta(selectedMonth);
  const expenseBills = bills.filter((b) => b.type !== 'income');
  const totalMonthlyBills = expenseBills.reduce((acc, b) => acc + b.amount, 0);
  const loggedBills = bills.filter((b) => b.lastLoggedMonth === selectedMonth);
  const pendingBills = bills.filter((b) => b.lastLoggedMonth !== selectedMonth);
  const pendingCount = pendingBills.length;

  const handleSave = async (input: NewRecurringBillInput, editingId?: string) => {
    if (editingId) {
      await onUpdate(editingId, input);
    } else {
      await onAdd(input);
    }
  };

  const handleLog = async (bill: RecurringBill) => {
    setLoggingId(bill.id);
    try {
      await onLogForMonth(bill);
    } finally {
      setLoggingId(null);
    }
  };

  return (
    <section aria-label="Recurring monthly bills" className="flex flex-col gap-gutter-md">
      {!hideHeader && (
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h2 className="font-headline text-title-md lg:text-title-lg text-on-surface">
              Recurring monthly bills
            </h2>
            {bills.length > 0 && (
              <span className="font-body text-body-sm text-on-surface-variant">
                {pendingCount === 0
                  ? `All logged for ${monthMeta.shortLabel}`
                  : `${pendingCount} pending for ${monthMeta.shortLabel}`}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingBill(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-gutter-xs px-3 lg:px-gutter-md py-1.5 lg:py-2 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-sm lg:text-label-lg transition-colors duration-150 hover:bg-primary-95 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add bill</span>
          </button>
        </div>
      )}

      {!loading && bills.length > 0 && (
        <div className="grid grid-cols-3 gap-gutter-sm lg:gap-gutter-md">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md px-gutter-md py-3 flex flex-col gap-0.5 min-w-0">
            <span className="font-body text-[12px] text-on-surface-variant truncate">
              <span className="sm:hidden">Total bills</span>
              <span className="hidden sm:inline">Total monthly bills</span>
            </span>
            <span className="font-headline text-title-md sm:text-headline-md text-on-surface tabular-nums truncate">
              {formatCurrency(totalMonthlyBills, false, currency)}
            </span>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md px-gutter-md py-3 flex flex-col gap-0.5 min-w-0">
            <span className="font-body text-[12px] text-on-surface-variant truncate">
              <span className="sm:hidden">Logged</span>
              <span className="hidden sm:inline">Logged this month</span>
            </span>
            <span className="font-headline text-title-md sm:text-headline-md text-success tabular-nums truncate">
              {loggedBills.length} / {bills.length}
            </span>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md px-gutter-md py-3 flex flex-col gap-0.5 min-w-0">
            <span className="font-body text-[12px] text-on-surface-variant truncate">Pending</span>
            <span
              className={`font-headline text-title-md sm:text-headline-md tabular-nums truncate ${
                pendingCount > 0 ? 'text-warning' : 'text-on-surface'
              }`}
            >
              {pendingCount}
            </span>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-3">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center justify-between gap-4 animate-pulse">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-9 h-9 rounded bg-surface-container shrink-0" />
                <div className="flex flex-col gap-1.5 flex-1">
                  <div className="h-3.5 w-28 bg-surface-container rounded" />
                  <div className="h-3 w-36 bg-surface-container rounded" />
                </div>
              </div>
              <div className="h-8 w-24 bg-surface-container rounded" />
            </div>
          ))}
        </div>
      ) : bills.length === 0 ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-primary-95 text-primary shrink-0">
              <CalendarClock className="w-5 h-5" aria-hidden="true" />
            </span>
            <p className="font-body text-body-sm text-on-surface-variant">
              Save rent, Wi-Fi, subscriptions, or monthly salary once and log them in one tap each month.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingBill(null);
              setModalOpen(true);
            }}
            className="self-start sm:self-auto px-gutter-md py-2 rounded bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container transition-colors whitespace-nowrap cursor-pointer"
          >
            Add first bill
          </button>
        </div>
      ) : (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md divide-y divide-outline-variant overflow-hidden">
          {bills.map((bill) => {
            const isLogged = bill.lastLoggedMonth === selectedMonth;
            const isIncome = bill.type === 'income';
            const busy = loggingId === bill.id;
            const dueStatus = getBillDueStatus(bill.dueDay, selectedMonth, isLogged);

            return (
              <div
                key={bill.id}
                className="p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className={`inline-flex flex-col items-center justify-center w-10 h-10 rounded shrink-0 font-body text-[11px] font-semibold tabular-nums leading-tight ${
                      isLogged
                        ? 'bg-success-container text-on-success-container'
                        : dueStatus.tone === 'error'
                        ? 'bg-error-container text-on-error-container'
                        : dueStatus.tone === 'warning'
                        ? 'bg-warning-container text-on-warning-container'
                        : 'bg-primary-95 text-primary'
                    }`}
                  >
                    <span>{ordinalDay(bill.dueDay)}</span>
                  </span>

                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-body text-body-md text-on-surface truncate">
                      {bill.name}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-body text-[12px] text-on-surface-variant">
                      <span>{bill.categoryLabel}</span>
                      {bill.paymentMethod && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-on-surface">
                            {PAYMENT_METHOD_META[bill.paymentMethod].label}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono tabular-nums ${
                          isIncome ? 'text-success' : 'text-on-surface'
                        }`}
                      >
                        {isIncome ? '+' : ''}
                        {formatCurrency(bill.amount, true, currency)}
                      </span>
                      {!isLogged && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-medium ${
                              dueStatus.tone === 'error'
                                ? 'text-error'
                                : dueStatus.tone === 'warning'
                                ? 'text-warning'
                                : 'text-on-surface-variant'
                            }`}
                          >
                            {dueStatus.label}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isLogged ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-success-container text-on-success-container font-body text-label-sm whitespace-nowrap">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" strokeWidth={2.5} />
                      <span>Logged</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        void handleLog(bill);
                      }}
                      className={`px-3 py-1.5 rounded font-body text-label-sm text-on-primary transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                        isIncome
                          ? 'bg-success hover:opacity-90'
                          : 'bg-primary hover:bg-primary-container'
                      }`}
                    >
                      {busy ? 'Logging…' : isIncome ? 'Log received' : 'Mark paid'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setEditingBill(bill);
                      setModalOpen(true);
                    }}
                    aria-label={`Edit ${bill.name}`}
                    className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-primary hover:bg-primary-95 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void onDelete(bill.id);
                    }}
                    aria-label={`Delete ${bill.name}`}
                    className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <RecurringBillModal
        open={modalOpen}
        editingBill={editingBill}
        categories={categories}
        currency={currency}
        onClose={() => {
          setModalOpen(false);
          setEditingBill(null);
        }}
        onSave={handleSave}
      />
    </section>
  );
}
