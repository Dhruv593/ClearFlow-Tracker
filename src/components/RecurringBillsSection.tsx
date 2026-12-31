import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { PAYMENT_METHOD_META } from '../domain/validation';
import {
  BudgetCategory,
  BudgetIconName,
  CurrencyCode,
  MonthKey,
  NewRecurringBillInput,
  RecurringBill,
} from '../types/finance';
import { formatCurrency, getCurrentMonthKey, getMonthMeta } from '../utils/format';
import { ConfirmActionModal } from './ConfirmActionModal';
import { RecurringBillModal } from './RecurringBillModal';

type BillFilter = 'all' | 'bills' | 'emis' | 'income';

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
  onAddCategory?: (name: string, limit: number, icon: BudgetIconName) => Promise<BudgetCategory>;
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

export function isCompletedEmi(bill: RecurringBill): boolean {
  return (
    bill.isEmi === true &&
    bill.totalInstallments !== undefined &&
    (bill.paidInstallments ?? 0) >= bill.totalInstallments
  );
}

/**
 * Only fixed EMIs automatically reset to "Mark paid" every new month.
 * Variable bills and income keep their logged state until explicitly edited or cleared.
 */
export function isBillLoggedForMonth(bill: RecurringBill, selectedMonth: MonthKey): boolean {
  if (isCompletedEmi(bill)) return true;
  if (bill.isEmi === true && bill.type !== 'income') {
    return bill.lastLoggedMonth === selectedMonth;
  }
  return Boolean(bill.lastLoggedMonth);
}

export function getBillDueStatus(
  dueDay: number,
  selectedMonth: MonthKey,
  isLogged: boolean
): { label: string; tone: 'success' | 'error' | 'warning' | 'muted' } {
  if (isLogged) return { label: 'Paid', tone: 'success' };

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
  onAddCategory,
}: RecurringBillsSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<RecurringBill | null>(null);
  const [loggingId, setLoggingId] = useState<string | null>(null);
  const [pendingDeleteBill, setPendingDeleteBill] = useState<RecurringBill | null>(null);
  const [deletingBill, setDeletingBill] = useState(false);
  const [filter, setFilter] = useState<BillFilter>('all');

  useEffect(() => {
    if (addSignal > 0) {
      setEditingBill(null);
      setModalOpen(true);
    }
  }, [addSignal]);

  const monthMeta = getMonthMeta(selectedMonth);
  const activeBills = useMemo(() => bills.filter((b) => !isCompletedEmi(b)), [bills]);
  const expenseBills = useMemo(
    () => activeBills.filter((b) => b.type !== 'income'),
    [activeBills]
  );
  const totalMonthlyBills = useMemo(
    () => expenseBills.reduce((acc, b) => acc + b.amount, 0),
    [expenseBills]
  );
  const loggedBills = useMemo(
    () => bills.filter((b) => isBillLoggedForMonth(b, selectedMonth)),
    [bills, selectedMonth]
  );
  const pendingBills = useMemo(
    () => activeBills.filter((b) => !isBillLoggedForMonth(b, selectedMonth)),
    [activeBills, selectedMonth]
  );
  const pendingCount = pendingBills.length;

  const counts = useMemo(() => {
    const regularBills = bills.filter((b) => b.type !== 'income' && !b.isEmi).length;
    const emis = bills.filter((b) => b.isEmi).length;
    const income = bills.filter((b) => b.type === 'income').length;
    const activeKinds = [regularBills > 0, emis > 0, income > 0].filter(Boolean).length;
    return { regularBills, emis, income, activeKinds };
  }, [bills]);

  const visibleBills = useMemo(() => {
    if (filter === 'emis') return bills.filter((b) => b.isEmi);
    if (filter === 'income') return bills.filter((b) => b.type === 'income');
    if (filter === 'bills') return bills.filter((b) => b.type !== 'income' && !b.isEmi);
    return bills;
  }, [bills, filter]);

  useEffect(() => {
    if (filter === 'emis' && counts.emis === 0) setFilter('all');
    if (filter === 'bills' && counts.regularBills === 0) setFilter('all');
    if (filter === 'income' && counts.income === 0) setFilter('all');
  }, [filter, counts]);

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
    <section aria-label="Recurring bills and EMIs" className="flex flex-col gap-gutter-md">
      {!hideHeader && (
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h2 className="font-headline text-title-md lg:text-title-lg text-on-surface">
              Bills &amp; EMIs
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
            <span>Add bill / EMI</span>
          </button>
        </div>
      )}

      {!loading && bills.length > 0 && (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md grid grid-cols-3 divide-x divide-outline-variant overflow-hidden">
          <div className="px-3 sm:px-4 py-2.5 flex flex-col gap-0.5 min-w-0">
            <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant truncate">
              <span className="sm:hidden">Committed</span>
              <span className="hidden sm:inline">Monthly bills &amp; EMIs</span>
            </span>
            <span className="font-headline text-title-md text-on-surface tabular-nums truncate">
              {formatCurrency(totalMonthlyBills, false, currency)}
            </span>
          </div>
          <div className="px-3 sm:px-4 py-2.5 flex flex-col gap-0.5 min-w-0">
            <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant truncate">
              <span className="sm:hidden">Done</span>
              <span className="hidden sm:inline">Logged this month</span>
            </span>
            <span className="font-headline text-title-md text-success tabular-nums truncate">
              {loggedBills.length} / {bills.length}
            </span>
          </div>
          <div className="px-3 sm:px-4 py-2.5 flex flex-col gap-0.5 min-w-0">
            <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant truncate">
              Pending
            </span>
            <span
              className={`font-headline text-title-md tabular-nums truncate ${
                pendingCount > 0 ? 'text-warning' : 'text-on-surface'
              }`}
            >
              {pendingCount}
            </span>
          </div>
        </div>
      )}

      {!loading && counts.activeKinds > 1 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter recurring entries">
          {(
            [
              { id: 'all', label: `All (${bills.length})`, show: true },
              { id: 'bills', label: `Bills (${counts.regularBills})`, show: counts.regularBills > 0 },
              { id: 'emis', label: `EMIs (${counts.emis})`, show: counts.emis > 0 },
              { id: 'income', label: `Income (${counts.income})`, show: counts.income > 0 },
            ] as const
          )
            .filter((item) => item.show)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`px-3 py-1 rounded font-body text-[12px] border transition-colors cursor-pointer whitespace-nowrap ${
                  filter === item.id
                    ? 'bg-primary-95 border-primary/50 text-primary font-medium'
                    : 'bg-surface-container-lowest border-outline-variant text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {item.label}
              </button>
            ))}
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
              Add fixed EMIs to reset automatically each month for one-tap Mark paid, or save variable bills and income here.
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
            Add first bill / EMI
          </button>
        </div>
      ) : (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md divide-y divide-outline-variant overflow-hidden">
          {visibleBills.map((bill) => {
            const isLogged = isBillLoggedForMonth(bill, selectedMonth);
            const isIncome = bill.type === 'income';
            const isEmi = bill.isEmi === true && !isIncome;
            const hasTenure = isEmi && bill.totalInstallments !== undefined;
            const paidCount = bill.paidInstallments ?? 0;
            const remainingEmis =
              hasTenure && bill.totalInstallments !== undefined
                ? Math.max(0, bill.totalInstallments - paidCount)
                : 0;
            const emiPct =
              hasTenure && bill.totalInstallments
                ? Math.min(100, Math.round((paidCount / bill.totalInstallments) * 100))
                : 0;
            const completed = isCompletedEmi(bill);
            const busy = loggingId === bill.id;
            const dueStatus = getBillDueStatus(bill.dueDay, selectedMonth, isLogged || completed);

            return (
              <div
                key={bill.id}
                className="px-3.5 py-2.5 flex flex-col gap-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span
                      className={`inline-flex flex-col items-center justify-center w-9 h-9 rounded shrink-0 font-body text-[11px] font-semibold tabular-nums leading-tight ${
                        isLogged || completed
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
                      <span className="font-body text-body-md font-medium text-on-surface truncate">
                        {bill.name}
                      </span>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-body text-[12px] text-on-surface-variant">
                        {isEmi && (
                          <>
                            <span className="font-medium text-primary">EMI</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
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
                        {hasTenure ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-on-surface-variant">
                              {paidCount}/{bill.totalInstallments} paid
                              {remainingEmis > 0 ? ` (${remainingEmis} left)` : ''}
                            </span>
                          </>
                        ) : (
                          isEmi &&
                          paidCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums text-on-surface-variant">
                                {paidCount} {paidCount === 1 ? 'EMI' : 'EMIs'} paid
                              </span>
                            </>
                          )
                        )}
                        {!isLogged && !completed && (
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
                    {completed ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-success-container text-on-success-container font-body text-label-sm whitespace-nowrap">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" strokeWidth={2.5} />
                        <span>Completed</span>
                      </span>
                    ) : isLogged ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-success-container text-on-success-container font-body text-label-sm whitespace-nowrap">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" strokeWidth={2.5} />
                        <span>{isIncome ? 'Logged' : 'Paid'}</span>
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
                        {busy ? 'Saving…' : isIncome ? 'Log received' : 'Mark paid'}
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
                      onClick={() => setPendingDeleteBill(bill)}
                      aria-label={`Delete ${bill.name}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {hasTenure && (
                  <div className="pl-[46px] flex items-center gap-2.5">
                    <div className="flex-1 h-1 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          completed ? 'bg-success' : 'bg-primary'
                        }`}
                        style={{ width: `${emiPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-on-surface-variant tabular-nums shrink-0">
                      {emiPct}%
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!loading && bills.length > 0 && (
        <p className="font-body text-[12px] text-on-surface-variant">
          Only fixed EMIs reset to Mark paid each month. Bills and income do not auto-reset.
        </p>
      )}

      <RecurringBillModal
        open={modalOpen}
        editingBill={editingBill}
        categories={categories}
        selectedMonth={selectedMonth}
        currency={currency}
        onClose={() => {
          setModalOpen(false);
          setEditingBill(null);
        }}
        onSave={handleSave}
        onAddCategory={onAddCategory}
      />

      <ConfirmActionModal
        open={Boolean(pendingDeleteBill)}
        title="Delete recurring entry?"
        description={
          pendingDeleteBill
            ? `Remove "${pendingDeleteBill.name}" (${formatCurrency(pendingDeleteBill.amount, true, currency)}) from your recurring list? Already logged transactions will stay in your history.`
            : ''
        }
        confirmLabel="Delete entry"
        busyLabel="Deleting…"
        busy={deletingBill}
        onClose={() => {
          if (!deletingBill) setPendingDeleteBill(null);
        }}
        onConfirm={async () => {
          if (!pendingDeleteBill) return;
          setDeletingBill(true);
          try {
            await onDelete(pendingDeleteBill.id);
            setPendingDeleteBill(null);
          } finally {
            setDeletingBill(false);
          }
        }}
      />
    </section>
  );
}
