import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, PencilLine, PiggyBank, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { assertValidAmount } from '../domain/validation';
import { CurrencyCode } from '../types/finance';
import {
  formatCurrency,
  getCurrencySymbol,
  getMonthlySavingPlan,
} from '../utils/format';

interface MonthlySavingCardProps {
  totalIncome: number;
  totalExpenses: number;
  monthLabel: string;
  loading?: boolean;
}

const PRESET_PCTS = [15, 20, 30, 40] as const;

function fmtSmart(value: number, currency: CurrencyCode): string {
  const hasDecimals = Math.abs(value - Math.round(value)) >= 0.005;
  return formatCurrency(value, hasDecimals, currency);
}

export function MonthlySavingCard({
  totalIncome,
  totalExpenses,
  monthLabel,
  loading = false,
}: MonthlySavingCardProps) {
  const { profile, currency, updateMonthlyInitialSaving } = useFinance();
  const [modalOpen, setModalOpen] = useState(false);
  const [draftAmount, setDraftAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const initialSaving = profile?.monthlyInitialSaving ?? 0;
  const symbol = getCurrencySymbol(currency);

  const plan = useMemo(
    () => getMonthlySavingPlan(totalIncome, totalExpenses, initialSaving),
    [totalIncome, totalExpenses, initialSaving]
  );

  const openModal = () => {
    setDraftAmount(initialSaving > 0 ? String(initialSaving) : '');
    setFormError(null);
    setModalOpen(true);
  };

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmed = draftAmount.trim();
    let parsed: number | null = null;
    if (trimmed) {
      try {
        parsed = assertValidAmount(Number(trimmed), true, 'Saving amount');
        if (parsed === 0) parsed = null;
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Enter a valid saving amount.');
        return;
      }
    }

    setSaving(true);
    try {
      await updateMonthlyInitialSaving(parsed);
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save amount.');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setSaving(true);
    setFormError(null);
    try {
      await updateMonthlyInitialSaving(null);
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not clear amount.');
    } finally {
      setSaving(false);
    }
  };

  const draftPreview = useMemo(() => {
    const num = Number(draftAmount.trim());
    if (!Number.isFinite(num) || num <= 0 || totalIncome <= 0) return null;
    return {
      reserve: num,
      spendable: Math.max(0, totalIncome - num),
      exceedsIncome: num > totalIncome,
    };
  }, [draftAmount, totalIncome]);

  const barSegments = useMemo(() => {
    if (plan.totalIncome <= 0) {
      return { keptPct: 0, leftPct: 0, spentPct: 0, dippedPct: 0 };
    }
    const denom = Math.max(plan.totalIncome, plan.totalExpenses);
    const spentWithinBudget = Math.min(plan.spendablePool, plan.totalExpenses);
    return {
      keptPct: (plan.initialStillIntact / denom) * 100,
      leftPct: (plan.leftoverSpendable / denom) * 100,
      spentPct: (spentWithinBudget / denom) * 100,
      dippedPct: (plan.dippedFromInitial / denom) * 100,
    };
  }, [plan]);

  const budgetUsedPct =
    plan.spendablePool > 0
      ? Math.min(100, Math.round((plan.totalExpenses / plan.spendablePool) * 100))
      : plan.totalExpenses > 0
      ? 100
      : 0;

  if (loading) {
    return (
      <section
        aria-label="Monthly savings"
        className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg animate-pulse"
      >
        <div className="h-4 w-36 bg-surface-container rounded mb-4" />
        <div className="h-8 w-44 bg-surface-container rounded mb-3" />
        <div className="h-2.5 w-full bg-surface-container rounded-full" />
      </section>
    );
  }

  const netSaved = totalIncome - totalExpenses;
  const netRatePct =
    totalIncome > 0 ? Math.round((netSaved / totalIncome) * 100) : null;

  return (
    <>
      <section
        aria-label="Monthly summary"
        className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md"
      >
        {/* Top Row: Label & Reserve Action */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <PiggyBank
              className={`w-4 h-4 shrink-0 ${plan.status === 'unset' ? 'text-primary' : 'text-success'}`}
              aria-hidden="true"
            />
            <span className="font-body text-label-sm text-on-surface-variant truncate">
              {plan.status === 'unset'
                ? 'Net saved'
                : plan.status === 'no_income'
                ? `Saving goal for ${monthLabel}`
                : 'Total saved so far'}
            </span>
          </div>

          <button
            type="button"
            onClick={openModal}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-body text-label-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
              plan.status === 'unset'
                ? 'bg-primary-95 text-primary border border-primary/20 hover:bg-primary-90'
                : 'border border-outline-variant text-on-surface-variant hover:text-primary hover:border-primary/40'
            }`}
          >
            <PencilLine className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{plan.status === 'unset' ? 'Set saving amount' : 'Edit'}</span>
          </button>
        </div>

        {/* Hero Row: Big Saved Number + Inline Income & Expenses */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-gutter-md">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              {plan.status === 'unset' ? (
                <>
                  <span
                    className={`font-headline text-display-lg-mobile lg:text-display-lg tabular-nums leading-tight ${
                      netSaved < 0 ? 'text-error' : 'text-primary'
                    }`}
                  >
                    {netSaved < 0
                      ? `-${fmtSmart(Math.abs(netSaved), currency)}`
                      : fmtSmart(netSaved, currency)}
                  </span>
                  {netRatePct !== null && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant font-body text-[12px] text-on-surface-variant tabular-nums">
                      {netRatePct}% of income
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span
                    className={`font-headline text-display-lg-mobile lg:text-display-lg tabular-nums leading-tight ${
                      plan.status === 'no_income'
                        ? 'text-on-surface'
                        : plan.totalSaved < 0
                        ? 'text-error'
                        : plan.status === 'dipped'
                        ? 'text-warning'
                        : 'text-success'
                    }`}
                  >
                    {plan.status === 'no_income'
                      ? fmtSmart(plan.initialSaving, currency)
                      : plan.totalSaved < 0
                      ? `-${fmtSmart(Math.abs(plan.totalSaved), currency)}`
                      : fmtSmart(plan.totalSaved, currency)}
                  </span>
                  {plan.savingRatePct !== null && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-success-container/60 text-on-success-container font-body text-[12px] font-medium tabular-nums">
                      {plan.savingRatePct}% of income
                    </span>
                  )}
                </>
              )}
            </div>

            <p className="font-body text-[13px] text-on-surface-variant tabular-nums">
              {plan.status === 'unset' &&
                'Keep a fixed amount aside first to separate savings from spendable cash.'}
              {plan.status === 'no_income' &&
                `Add your ${monthLabel} income to see your spendable income.`}
              {plan.status === 'healthy' &&
                `${fmtSmart(plan.initialStillIntact, currency)} kept aside + ${fmtSmart(plan.leftoverSpendable, currency)} left from spendable income`}
              {plan.status === 'dipped' &&
                `Used ${fmtSmart(plan.dippedFromInitial, currency)} from the money you kept aside.`}
              {plan.status === 'shortfall' &&
                `Need ${fmtSmart(plan.shortfallForReserve, currency)} more income to reach your saving goal.`}
              {plan.status === 'deficit' &&
                `Spent ${fmtSmart(Math.abs(plan.totalSaved), currency)} more than your income.`}
            </p>
          </div>

          {/* Inline Income / Expenses Summary */}
          <div className="grid grid-cols-2 md:flex md:items-center gap-gutter-sm md:gap-gutter-lg pt-gutter-sm md:pt-0 border-t md:border-t-0 md:border-l border-outline-variant md:pl-gutter-lg shrink-0">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-body text-[12px] text-on-surface-variant">Income</span>
              <span className="font-headline text-title-md lg:text-headline-md text-success tabular-nums truncate">
                {fmtSmart(totalIncome, currency)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-body text-[12px] text-on-surface-variant">Expenses</span>
              <span className="font-headline text-title-md lg:text-headline-md text-on-surface tabular-nums truncate">
                {fmtSmart(totalExpenses, currency)}
              </span>
            </div>
          </div>
        </div>

        {/* Allocation Bar & Concise 2-Step Split (when reserve is set) */}
        {plan.status !== 'unset' && (
          <>
            {plan.totalIncome > 0 && (
              <div
                className="flex w-full h-2.5 rounded-full overflow-hidden bg-surface-container"
                role="img"
                aria-label="Income split between kept aside, left over, and spent"
              >
                {barSegments.keptPct > 0 && (
                  <div
                    className="h-full bg-success transition-all duration-300"
                    style={{ width: `${barSegments.keptPct}%` }}
                  />
                )}
                {barSegments.leftPct > 0 && (
                  <div
                    className="h-full bg-success/35 dark:bg-success/45 transition-all duration-300"
                    style={{ width: `${barSegments.leftPct}%` }}
                  />
                )}
                {barSegments.spentPct > 0 && (
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: `${barSegments.spentPct}%` }}
                  />
                )}
                {barSegments.dippedPct > 0 && (
                  <div
                    className="h-full bg-warning transition-all duration-300"
                    style={{ width: `${barSegments.dippedPct}%` }}
                  />
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm lg:gap-gutter-md">
              {/* Bucket 1: Kept aside first */}
              <div className="rounded border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="inline-flex items-center gap-2 font-body text-label-sm text-on-surface">
                    <span className="w-2 h-2 rounded-full bg-success shrink-0" aria-hidden="true" />
                    <span>Kept aside first</span>
                  </span>
                  <span className="font-body text-[12px] text-on-surface-variant truncate tabular-nums">
                    {plan.dippedFromInitial > 0 ? (
                      <span className="inline-flex items-center gap-1 text-warning font-medium">
                        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{fmtSmart(plan.dippedFromInitial, currency)} dipped</span>
                      </span>
                    ) : (
                      `Goal ${fmtSmart(plan.initialSaving, currency)}`
                    )}
                  </span>
                </div>
                <span className="font-headline text-title-md text-on-surface tabular-nums shrink-0">
                  {fmtSmart(plan.initialStillIntact, currency)}
                </span>
              </div>

              {/* Bucket 2: Spendable income */}
              <div className="rounded border border-outline-variant/80 bg-surface-container-low/40 px-3.5 py-2.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-body text-label-sm text-on-surface">
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
                    <span>Spendable income</span>
                  </span>
                  <span className="font-headline text-title-md text-on-surface tabular-nums">
                    {fmtSmart(plan.spendablePool, currency)}
                    <span
                      className={`ml-1.5 font-body text-[12px] font-medium ${
                        plan.remainingSpendable < 0 ? 'text-warning' : 'text-success'
                      }`}
                    >
                      {plan.remainingSpendable < 0
                        ? `(${fmtSmart(Math.abs(plan.remainingSpendable), currency)} over)`
                        : `(${fmtSmart(plan.remainingSpendable, currency)} left)`}
                    </span>
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-success/25 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      plan.remainingSpendable < 0 ? 'bg-warning' : 'bg-primary'
                    }`}
                    style={{ width: `${budgetUsedPct}%` }}
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Edit Initial Saving Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Set monthly saving amount"
        >
          <div
            className="absolute inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-[2px]"
            onClick={() => setModalOpen(false)}
            aria-hidden="true"
          />

          <form
            onSubmit={handleSave}
            className="relative w-full sm:max-w-[400px] rounded-t-2xl sm:rounded-2xl bg-surface-container-lowest border border-outline-variant shadow-2xl p-5 sm:p-6 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <h3 className="font-headline text-title-lg text-on-surface">
                  Keep aside first
                </h3>
                <p className="font-body text-[12px] text-on-surface-variant">
                  Choose how much income you save before spending. Any unspent budget is added automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-[12px] text-on-surface-variant">
                Amount to keep aside ({symbol})
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                autoFocus
                value={draftAmount}
                onChange={(e) => {
                  setDraftAmount(e.target.value);
                  setFormError(null);
                }}
                placeholder={totalIncome > 0 ? String(Math.round(totalIncome * 0.3)) : '30000'}
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low/60 border border-outline-variant text-body-md text-on-surface tabular-nums font-medium focus:bg-surface-container-lowest focus:border-primary focus:outline-none"
              />
            </label>

            {totalIncome > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {PRESET_PCTS.map((pct) => {
                  const presetVal = Math.round((totalIncome * pct) / 100);
                  const active = Number(draftAmount) === presetVal;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        setDraftAmount(String(presetVal));
                        setFormError(null);
                      }}
                      className={`px-2.5 py-1 rounded-full border font-body text-[12px] tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'border-primary bg-primary-95 text-primary font-medium'
                          : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-primary hover:border-primary/40'
                      }`}
                    >
                      {pct}% ({formatCurrency(presetVal, false, currency)})
                    </button>
                  );
                })}
              </div>
            )}

            {draftPreview && (
              <div className="rounded-xl bg-surface-container-low/80 border border-outline-variant/60 px-3.5 py-2.5 flex flex-col gap-1 font-body text-[12px] tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant">Monthly income</span>
                  <span className="text-on-surface font-medium">
                    {fmtSmart(totalIncome, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-variant">Kept aside first</span>
                  <span className="text-success font-medium">
                    {fmtSmart(draftPreview.reserve, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-outline-variant/60">
                  <span className="text-on-surface-variant">Spending budget</span>
                  <span
                    className={`font-semibold ${
                      draftPreview.exceedsIncome ? 'text-warning' : 'text-on-surface'
                    }`}
                  >
                    {fmtSmart(draftPreview.spendable, currency)}
                  </span>
                </div>
              </div>
            )}

            {formError && (
              <p role="alert" className="font-body text-[12px] text-error">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/60">
              {initialSaving > 0 ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    void handleClear();
                  }}
                  className="px-3 py-2 rounded-lg text-error hover:bg-error-container/50 font-body text-label-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  Remove
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low font-body text-label-sm cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
