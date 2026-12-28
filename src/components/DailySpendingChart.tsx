import { useEffect, useState } from 'react';
import { CurrencyCode, DailyBarPoint } from '../types/finance';
import { formatCurrency } from '../utils/format';

interface DailySpendingChartProps {
  points: DailyBarPoint[];
  monthPoints?: DailyBarPoint[];
  rangeLabel?: string;
  monthLabel?: string;
  compact?: boolean;
  currency?: CurrencyCode;
}

type ChartRange = '7d' | 'month';

export function DailySpendingChart({
  points,
  monthPoints,
  rangeLabel,
  monthLabel,
  compact = false,
  currency = 'INR',
}: DailySpendingChartProps) {
  const [range, setRange] = useState<ChartRange>('7d');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const hasMonthToggle = Boolean(!compact && monthPoints && monthPoints.length > 0);
  const activePoints = range === 'month' && hasMonthToggle && monthPoints ? monthPoints : points;

  useEffect(() => {
    setHoveredIdx(null);
    setSelectedIdx(null);
  }, [range, activePoints.length]);

  const total = activePoints.reduce((acc, p) => acc + p.amount, 0);
  const avg = activePoints.length > 0 ? total / activePoints.length : 0;
  const maxVal = Math.max(...activePoints.map((p) => p.amount), 1);

  const barScalePct = compact ? 86 : 82;
  const avgBottomPct =
    avg > 0 ? Math.min(barScalePct, Math.max(8, Math.round((avg / maxVal) * barScalePct))) : 0;

  const activeIdx = hoveredIdx ?? selectedIdx;
  const activePoint = activeIdx !== null ? activePoints[activeIdx] ?? null : null;

  const derivedRangeLabel =
    range === 'month'
      ? monthLabel ||
        (activePoints.length > 0
          ? `${activePoints[0].shortLabel} – ${activePoints[activePoints.length - 1].shortLabel}`
          : '')
      : rangeLabel ||
        (activePoints.length > 0
          ? `${activePoints[0].shortLabel} – ${activePoints[activePoints.length - 1].shortLabel}`
          : '');

  const getBarTone = (point: DailyBarPoint, idx: number) => {
    const ratio = point.amount / maxVal;
    if (activeIdx === idx) return 'bg-primary-container';
    if (point.isToday || ratio >= 0.85) return 'bg-primary';
    if (ratio >= 0.55) return 'bg-primary-40';
    return 'bg-primary-90';
  };

  const toggleSelect = (idx: number) => {
    setSelectedIdx((prev) => (prev === idx ? null : idx));
  };

  if (compact) {
    return (
      <div className="flex flex-col gap-gutter-md h-full">
        <div className="flex items-center justify-between gap-2">
          <span className="font-body text-title-md text-on-surface">Daily spending</span>
          <span className="font-mono text-label-sm text-primary tabular-nums">
            {activePoint
              ? `${activePoint.shortLabel}: ${formatCurrency(activePoint.amount, true, currency)}`
              : `${formatCurrency(total, true, currency)} (7d)`}
          </span>
        </div>

        <div>
          <div className="relative grid grid-cols-7 gap-2 sm:gap-3 items-end h-20 sm:h-28 pt-2 border-b border-outline-variant pb-1.5">
            {activePoints.map((point, idx) => {
              const heightPct =
                point.amount === 0 ? 4 : Math.max(10, Math.round((point.amount / maxVal) * 86));
              return (
                <button
                  key={point.date}
                  type="button"
                  onClick={() => toggleSelect(idx)}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  aria-label={`${point.shortLabel}: ${formatCurrency(point.amount, true, currency)}`}
                  aria-pressed={selectedIdx === idx}
                  className="flex flex-col items-center h-full justify-end cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-t-xs"
                >
                  <div
                    className={`w-full max-w-[32px] rounded-t-xs transition-colors duration-150 ${getBarTone(point, idx)}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-7 gap-2 sm:gap-3 text-center pt-1.5">
            {activePoints.map((point, idx) => (
              <span
                key={point.date}
                className={`font-body text-label-sm tabular-nums ${
                  point.isToday || activeIdx === idx ? 'text-primary' : 'text-on-surface-variant'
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

  const isMonthView = range === 'month' && hasMonthToggle;

  return (
    <article className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm sm:gap-gutter-md">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="font-body text-title-md sm:text-title-lg text-on-surface">
            Daily spending
          </h2>
          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {activePoint ? (
              <>
                <span className="text-on-surface font-medium">{activePoint.shortLabel}</span>
                {' · '}
                <span className="font-mono text-primary">
                  {formatCurrency(activePoint.amount, true, currency)}
                </span>
              </>
            ) : (
              derivedRangeLabel
            )}
          </span>
        </div>

        <div className="flex items-center gap-3 ml-auto">
          <div className="flex items-baseline gap-1.5">
            <span className="hidden sm:inline font-body text-label-sm text-on-surface-variant">
              {isMonthView ? 'Month total' : '7-day total'}
            </span>
            <span className="font-mono text-label-sm sm:text-title-md text-primary tabular-nums">
              {formatCurrency(total, true, currency)}
            </span>
          </div>

          {hasMonthToggle && (
            <div
              role="group"
              aria-label="Chart timeframe"
              className="inline-flex p-0.5 rounded bg-surface-container-low border border-outline-variant shrink-0"
            >
              <button
                type="button"
                onClick={() => setRange('7d')}
                aria-pressed={range === '7d'}
                className={`px-2 py-1 rounded-sm font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                  range === '7d'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                7d
              </button>
              <button
                type="button"
                onClick={() => setRange('month')}
                aria-pressed={range === 'month'}
                className={`px-2 py-1 rounded-sm font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                  range === 'month'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Month
              </button>
            </div>
          )}
        </div>
      </header>

      <div>
        <div
          className={`relative items-end h-36 sm:h-44 pt-5 border-b border-outline-variant pb-2 ${
            isMonthView
              ? 'flex gap-[3px] sm:gap-1'
              : 'grid grid-cols-7 gap-2 sm:gap-gutter-md'
          }`}
        >
          {/* Subtle Average Dashed Reference Line */}
          {avg > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-outline-variant z-0 flex justify-end"
              style={{ bottom: `${avgBottomPct}%` }}
            >
              <span className="font-mono text-[11px] leading-none text-on-surface-variant bg-surface-container-lowest pl-1.5 -mt-2.5 tabular-nums">
                Avg {formatCurrency(Math.round(avg), false, currency)}
              </span>
            </div>
          )}

          {activePoints.map((point, idx) => {
            const heightPct =
              point.amount === 0 ? 4 : Math.max(10, Math.round((point.amount / maxVal) * barScalePct));
            const isHighlighted = activeIdx === idx;
            return (
              <button
                key={point.date}
                type="button"
                onClick={() => toggleSelect(idx)}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                aria-label={`${point.shortLabel}: ${formatCurrency(point.amount, true, currency)}`}
                aria-pressed={selectedIdx === idx}
                className={`relative z-10 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-t-xs ${
                  isMonthView ? 'flex-1 min-w-0' : ''
                }`}
              >
                {!isMonthView && point.amount > 0 && (
                  <span
                    className={`hidden sm:inline font-mono text-label-sm tabular-nums transition-colors duration-150 ${
                      point.isToday || isHighlighted ? 'text-primary' : 'text-on-surface-variant'
                    }`}
                  >
                    {formatCurrency(Math.round(point.amount), false, currency)}
                  </span>
                )}
                <div
                  className={`w-full rounded-t-xs transition-colors duration-150 ${
                    isMonthView ? 'max-w-[20px]' : 'max-w-[28px] sm:max-w-[40px]'
                  } ${getBarTone(point, idx)}`}
                  style={{ height: `${heightPct}%` }}
                />
              </button>
            );
          })}
        </div>

        {isMonthView ? (
          <div className="flex items-center justify-between pt-2 font-body text-label-sm text-on-surface-variant tabular-nums">
            <span>{activePoints[0]?.mobileLabel}</span>
            <span className="hidden sm:inline">
              Tap or hover a bar to inspect
            </span>
            <span className="sm:hidden">Tap a bar</span>
            <span>{activePoints[activePoints.length - 1]?.mobileLabel}</span>
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-2 sm:gap-gutter-md text-center pt-2">
            {activePoints.map((point, idx) => (
              <button
                key={point.date}
                type="button"
                onClick={() => toggleSelect(idx)}
                className={`font-body text-label-sm tabular-nums cursor-pointer transition-colors ${
                  point.isToday || activeIdx === idx ? 'text-primary font-medium' : 'text-on-surface-variant'
                }`}
              >
                <span className="hidden sm:inline">{point.shortLabel}</span>
                <span className="sm:hidden">{point.mobileLabel}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
