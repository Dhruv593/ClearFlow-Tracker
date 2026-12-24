import { useState } from 'react';
import { CurrencyCode, DailyBarPoint } from '../types/finance';
import { formatCurrency } from '../utils/format';

interface DailySpendingChartProps {
  points: DailyBarPoint[];
  rangeLabel?: string;
  compact?: boolean;
  currency?: CurrencyCode;
}

export function DailySpendingChart({
  points,
  rangeLabel = 'Dec 18 – Dec 24',
  compact = false,
  currency = 'INR',
}: DailySpendingChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = points.reduce((acc, p) => acc + p.amount, 0);
  const maxVal = Math.max(...points.map((p) => p.amount), 1);

  const getBarTone = (point: DailyBarPoint, idx: number) => {
    const ratio = point.amount / maxVal;
    if (hoveredIdx === idx) return 'bg-primary-container';
    if (point.isToday || ratio >= 0.85) return 'bg-primary';
    if (ratio >= 0.55) return 'bg-primary-40';
    return 'bg-primary-90';
  };

  if (compact) {
    return (
      <div className="flex flex-col gap-gutter-md h-full">
        <div className="flex items-center justify-between gap-2">
          <span className="font-body text-title-md text-on-surface">Daily spending</span>
          <span className="font-mono text-label-sm text-primary tabular-nums">
            {formatCurrency(total, true, currency)} (7d)
          </span>
        </div>

        <div>
          <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-20 sm:h-28 pt-2 border-b border-outline-variant pb-1.5">
            {points.map((point, idx) => {
              const heightPct =
                point.amount === 0 ? 4 : Math.max(10, Math.round((point.amount / maxVal) * 86));
              return (
                <div
                  key={point.date}
                  className="flex flex-col items-center h-full justify-end"
                  title={`${point.shortLabel}: ${formatCurrency(point.amount, true, currency)}`}
                >
                  <div
                    className={`w-full max-w-[32px] rounded-t transition-colors duration-150 ${getBarTone(point, idx)}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-7 gap-2 sm:gap-3 text-center pt-1.5">
            {points.map((point) => (
              <span
                key={point.date}
                className={`font-body text-label-sm tabular-nums ${
                  point.isToday ? 'text-primary' : 'text-on-surface-variant'
                }`}
              >
                {point.mobileLabel}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <article className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md sm:gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md">
        <div className="flex items-baseline gap-gutter-sm sm:gap-gutter-md">
          <h2 className="font-body text-title-md sm:text-title-lg text-on-surface">
            Daily spending
          </h2>
          <span className="hidden sm:inline font-body text-body-sm text-on-surface-variant tabular-nums">
            {rangeLabel}
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="hidden sm:inline font-body text-label-sm text-on-surface-variant">
            7-day total
          </span>
          <span className="font-mono text-label-sm sm:text-title-md text-primary tabular-nums">
            {formatCurrency(total, true, currency)}
            <span className="sm:hidden"> (7d)</span>
          </span>
        </div>
      </header>

      <div>
        <div className="grid grid-cols-7 gap-2 sm:gap-gutter-md items-end h-32 sm:h-44 pt-gutter-sm border-b border-outline-variant pb-2">
          {points.map((point, idx) => {
            const heightPct =
              point.amount === 0 ? 4 : Math.max(10, Math.round((point.amount / maxVal) * 82));
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={point.date}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="flex flex-col items-center gap-1.5 sm:gap-2 h-full justify-end cursor-default"
                title={`${point.shortLabel}: ${formatCurrency(point.amount, true, currency)}`}
              >
                <span
                  className={`hidden sm:inline font-mono text-label-sm tabular-nums transition-colors duration-150 ${
                    point.isToday || isHovered ? 'text-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {formatCurrency(Math.round(point.amount), false, currency)}
                </span>
                <div
                  className={`w-full max-w-[24px] sm:max-w-[40px] rounded-t transition-all duration-150 ${getBarTone(
                    point,
                    idx
                  )}`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-gutter-md text-center pt-2">
          {points.map((point, idx) => (
            <span
              key={point.date}
              className={`font-body text-label-sm tabular-nums ${
                point.isToday || hoveredIdx === idx ? 'text-primary' : 'text-on-surface-variant'
              }`}
            >
              <span className="hidden sm:inline">{point.shortLabel}</span>
              <span className="sm:hidden">{point.mobileLabel}</span>
            </span>
          ))}
        </div>
      </div>
    </article>
  );
}
