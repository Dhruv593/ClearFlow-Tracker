import {
  CurrencyCode,
  DailyBarPoint,
  DateFormatOption,
  MonthKey,
  Transaction,
} from '../types/finance';
import { CURRENCY_META } from '../domain/validation';

export const DATE_FORMAT_STORAGE_KEY = 'clearflow_date_format';

export const DATE_FORMAT_OPTIONS: ReadonlyArray<{
  value: DateFormatOption;
  label: string;
  example: string;
}> = [
  { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY', example: '24/12/2026' },
  { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY', example: '12/24/2026' },
  { value: 'DD MMM YYYY', label: 'DD MMM YYYY', example: '24 Dec 2026' },
];

export function normalizeDateFormat(value: unknown): DateFormatOption {
  if (value === 'DD/MM/YYYY' || value === 'MM/DD/YYYY' || value === 'DD MMM YYYY') {
    return value;
  }
  return 'DD/MM/YYYY';
}

export function getStoredDateFormat(): DateFormatOption {
  try {
    return normalizeDateFormat(window.localStorage.getItem(DATE_FORMAT_STORAGE_KEY));
  } catch {
    return 'DD/MM/YYYY';
  }
}

export function storeDateFormat(format: DateFormatOption): void {
  try {
    window.localStorage.setItem(DATE_FORMAT_STORAGE_KEY, format);
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

export interface MonthMeta {
  key: MonthKey;
  label: string;
  shortLabel: string;
  rangeLabel: string;
  endDate: string;
}

export function getCurrentMonthKey(): MonthKey {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonthKey(monthKey: MonthKey, delta: number): MonthKey {
  const [yStr, mStr] = monthKey.split('-');
  const now = new Date();
  const year = Number(yStr) || now.getFullYear();
  const monthIdx = (Number(mStr) || now.getMonth() + 1) - 1;
  const d = new Date(year, monthIdx + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getMonthMeta(
  monthKey: MonthKey,
  dateFormat: DateFormatOption = 'DD/MM/YYYY'
): MonthMeta {
  const [yStr, mStr] = monthKey.split('-');
  const now = new Date();
  const year = Number(yStr) || now.getFullYear();
  const monthIdx = (Number(mStr) || now.getMonth() + 1) - 1;
  const firstOfMonth = new Date(year, monthIdx, 1);
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();
  const isCurrentMonth = year === now.getFullYear() && monthIdx === now.getMonth();
  const endDay = isCurrentMonth ? Math.min(now.getDate(), lastDay) : lastDay;
  const endDate = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`;

  const startDateObj = new Date(year, monthIdx, endDay - 6);
  const endDateObj = new Date(year, monthIdx, endDay);
  const fmtIso = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;

  return {
    key: monthKey,
    label: firstOfMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    shortLabel: firstOfMonth.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
    rangeLabel: `${formatShortDate(fmtIso(startDateObj), dateFormat)} – ${formatShortDate(
      fmtIso(endDateObj),
      dateFormat
    )}`,
    endDate,
  };
}

export function getCurrencySymbol(currency: CurrencyCode = 'INR'): string {
  return CURRENCY_META[currency]?.symbol ?? '₹';
}

export function formatCurrency(
  value: number,
  showDecimals = true,
  currency: CurrencyCode = 'INR'
): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.INR;
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString(meta.locale, {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });
  return `${meta.symbol}${formatted}`;
}

export function formatSignedCurrency(
  value: number,
  type: 'expense' | 'income',
  currency: CurrencyCode = 'INR'
): string {
  const sign = type === 'income' ? '+' : '-';
  return `${sign}${formatCurrency(value, true, currency)}`;
}

/**
 * Format an ISO date string (YYYY-MM-DD) using the user's selected date format.
 */
export function formatDateByPreference(
  isoDate: string,
  dateFormat: DateFormatOption = 'DD/MM/YYYY'
): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthNum = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(monthNum) || !Number.isFinite(day)) {
    return isoDate;
  }
  const dd = String(day).padStart(2, '0');
  const mm = String(monthNum).padStart(2, '0');

  if (dateFormat === 'MM/DD/YYYY') {
    return `${mm}/${dd}/${year}`;
  }
  if (dateFormat === 'DD MMM YYYY') {
    const date = new Date(year, monthNum - 1, day);
    const mon = date.toLocaleDateString('en-US', { month: 'short' });
    return `${dd} ${mon} ${year}`;
  }
  return `${dd}/${mm}/${year}`;
}

/**
 * Compact date label for table rows & chart axes matching the selected preference.
 */
export function formatShortDate(
  isoDate: string,
  dateFormat: DateFormatOption = 'DD/MM/YYYY'
): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthNum = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(monthNum) || !Number.isFinite(day)) {
    return isoDate;
  }
  const dd = String(day).padStart(2, '0');
  const mm = String(monthNum).padStart(2, '0');

  if (dateFormat === 'MM/DD/YYYY') {
    return `${mm}/${dd}`;
  }
  if (dateFormat === 'DD MMM YYYY') {
    const date = new Date(year, monthNum - 1, day);
    const mon = date.toLocaleDateString('en-US', { month: 'short' });
    return `${dd} ${mon}`;
  }
  return `${dd}/${mm}`;
}

export function getDailySpendingSeries(
  transactions: Transaction[],
  monthKey: MonthKey,
  dateFormat: DateFormatOption = 'DD/MM/YYYY'
): DailyBarPoint[] {
  const meta = getMonthMeta(monthKey, dateFormat);
  const endParts = meta.endDate.split('-').map(Number);
  const endDate = new Date(endParts[0], endParts[1] - 1, endParts[2]);

  const points: DailyBarPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(endDate);
    d.setDate(endDate.getDate() - i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const iso = `${yyyy}-${mm}-${dd}`;
    const isToday = monthKey === getCurrentMonthKey() && i === 0;
    const daySum = transactions
      .filter((t) => t.type === 'expense' && t.date === iso)
      .reduce((acc, t) => acc + t.amount, 0);

    points.push({
      date: iso,
      shortLabel: isToday ? 'Today' : formatShortDate(iso, dateFormat),
      mobileLabel: String(d.getDate()),
      amount: Math.round(daySum * 100) / 100,
      isToday,
    });
  }
  return points;
}

export function getMonthDailySpendingSeries(
  transactions: Transaction[],
  monthKey: MonthKey,
  dateFormat: DateFormatOption = 'DD/MM/YYYY'
): DailyBarPoint[] {
  const [yStr, mStr] = monthKey.split('-');
  const now = new Date();
  const year = Number(yStr) || now.getFullYear();
  const monthIdx = (Number(mStr) || now.getMonth() + 1) - 1;
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();
  const todayIso = getTodayIso();

  const sumsByDate = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    sumsByDate.set(tx.date, (sumsByDate.get(tx.date) ?? 0) + tx.amount);
  }

  const points: DailyBarPoint[] = [];
  for (let day = 1; day <= lastDay; day++) {
    const mm = String(monthIdx + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    const iso = `${year}-${mm}-${dd}`;
    const isToday = iso === todayIso;
    const daySum = sumsByDate.get(iso) ?? 0;

    points.push({
      date: iso,
      shortLabel: isToday ? 'Today' : formatShortDate(iso, dateFormat),
      mobileLabel: String(day),
      amount: Math.round(daySum * 100) / 100,
      isToday,
    });
  }
  return points;
}

export function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function getYesterdayIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function getDefaultDateForMonth(monthKey: MonthKey): string {
  const today = getTodayIso();
  if (monthKey === getCurrentMonthKey()) {
    return today;
  }
  return getMonthMeta(monthKey).endDate;
}

export function getDateGroupLabel(
  isoDate: string,
  dateFormat: DateFormatOption = 'DD/MM/YYYY'
): string {
  if (isoDate === getTodayIso()) return 'Today';
  if (isoDate === getYesterdayIso()) return 'Yesterday';
  return formatDateByPreference(isoDate, dateFormat);
}

export interface SafeToSpendInfo {
  perDay: number;
  remainingBudget: number;
  daysLeft: number;
  isOverBudget: boolean;
}

export function getSafeToSpendToday(
  categories: Array<{ id: string; limit: number }>,
  transactions: Transaction[],
  selectedMonth: MonthKey
): SafeToSpendInfo | null {
  if (selectedMonth !== getCurrentMonthKey()) return null;
  const totalLimit = categories.reduce((acc, c) => acc + c.limit, 0);
  if (totalLimit <= 0) return null;

  const budgetedIds = new Set(categories.map((c) => c.id));
  const spentBudgeted = transactions
    .filter((t) => t.type === 'expense' && budgetedIds.has(t.categoryId))
    .reduce((acc, t) => acc + t.amount, 0);

  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(1, lastDay - now.getDate() + 1);
  const remainingBudget = totalLimit - spentBudgeted;

  return {
    perDay: remainingBudget > 0 ? remainingBudget / daysLeft : 0,
    remainingBudget,
    daysLeft,
    isOverBudget: remainingBudget < 0,
  };
}

export type MonthlySavingStatus =
  | 'unset'
  | 'no_income'
  | 'healthy'
  | 'shortfall'
  | 'dipped'
  | 'deficit';

export interface MonthlySavingPlan {
  status: MonthlySavingStatus;
  totalIncome: number;
  totalExpenses: number;
  initialSaving: number;
  effectiveInitial: number;
  spendablePool: number;
  remainingSpendable: number;
  leftoverSpendable: number;
  dippedFromInitial: number;
  initialStillIntact: number;
  shortfallForReserve: number;
  totalSaved: number;
  savingRatePct: number | null;
}

export function getMonthlySavingPlan(
  totalIncome: number,
  totalExpenses: number,
  rawInitialSaving = 0
): MonthlySavingPlan {
  const income = Math.max(0, totalIncome);
  const expenses = Math.max(0, totalExpenses);
  const initialSaving = Math.max(0, Number.isFinite(rawInitialSaving) ? rawInitialSaving : 0);
  const totalSaved = totalIncome - totalExpenses;
  const savingRatePct = income > 0 ? Math.round((totalSaved / income) * 100) : null;

  const effectiveInitial = Math.min(initialSaving, income);
  const spendablePool = Math.max(0, income - initialSaving);
  const remainingSpendable = spendablePool - expenses;
  const leftoverSpendable = Math.max(0, remainingSpendable);
  const dippedFromInitial =
    expenses > spendablePool ? Math.min(effectiveInitial, expenses - spendablePool) : 0;
  const initialStillIntact = Math.max(0, effectiveInitial - dippedFromInitial);
  const shortfallForReserve = Math.max(0, initialSaving - income);

  let status: MonthlySavingStatus = 'healthy';
  if (initialSaving <= 0) {
    status = 'unset';
  } else if (income <= 0) {
    status = 'no_income';
  } else if (totalSaved < 0) {
    status = 'deficit';
  } else if (income < initialSaving) {
    status = 'shortfall';
  } else if (expenses > spendablePool) {
    status = 'dipped';
  }

  return {
    status,
    totalIncome: income,
    totalExpenses: expenses,
    initialSaving,
    effectiveInitial,
    spendablePool,
    remainingSpendable,
    leftoverSpendable,
    dippedFromInitial,
    initialStillIntact,
    shortfallForReserve,
    totalSaved,
    savingRatePct,
  };
}
