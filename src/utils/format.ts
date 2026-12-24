import { CurrencyCode, DailyBarPoint, MonthKey, Transaction } from '../types/finance';
import { CURRENCY_META } from '../domain/validation';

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

export function getMonthMeta(monthKey: MonthKey): MonthMeta {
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
  const fmt = (dt: Date) => dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return {
    key: monthKey,
    label: firstOfMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    shortLabel: firstOfMonth.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
    rangeLabel: `${fmt(startDateObj)} – ${fmt(endDateObj)}`,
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

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const date = new Date(year, monthIdx, day);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function getDailySpendingSeries(
  transactions: Transaction[],
  monthKey: MonthKey
): DailyBarPoint[] {
  const meta = getMonthMeta(monthKey);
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
      shortLabel: isToday ? 'Today' : formatShortDate(iso),
      mobileLabel: String(d.getDate()),
      amount: Math.round(daySum * 100) / 100,
      isToday,
    });
  }
  return points;
}
