import { useEffect, useId, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { MonthKey } from '../types/finance';
import { getCurrentMonthKey, getMonthMeta } from '../utils/format';

const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTH_NAMES_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function parseMonthKey(monthKey: MonthKey): { year: number; monthIdx: number } {
  const [yStr, mStr] = monthKey.split('-');
  const now = new Date();
  const rawYear = Number(yStr);
  const rawMonth = Number(mStr);
  const year = Number.isFinite(rawYear) && rawYear >= MIN_YEAR && rawYear <= MAX_YEAR ? rawYear : now.getFullYear();
  const monthIdx = Number.isFinite(rawMonth) && rawMonth >= 1 && rawMonth <= 12 ? rawMonth - 1 : now.getMonth();
  return { year, monthIdx };
}

function formatMonthKey(year: number, monthIdx: number): MonthKey {
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
}

interface MonthPickerProps {
  value: MonthKey;
  onChange: (month: MonthKey) => void;
  onStep: (delta: number) => void;
  compact?: boolean;
  align?: 'left' | 'right';
}

export function MonthPicker({
  value,
  onChange,
  onStep,
  compact = false,
  align = 'left',
}: MonthPickerProps) {
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'months' | 'years'>('months');
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogId = useId();

  const currentMonthKey = getCurrentMonthKey();
  const selected = parseMonthKey(value);
  const current = parseMonthKey(currentMonthKey);
  const monthMeta = getMonthMeta(value);

  const [displayYear, setDisplayYear] = useState(selected.year);

  useEffect(() => {
    if (open) {
      setDisplayYear(selected.year);
      setViewMode('months');
    }
  }, [open, selected.year]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const canStepPrev = !(selected.year === MIN_YEAR && selected.monthIdx === 0);
  const canStepNext = !(selected.year === MAX_YEAR && selected.monthIdx === 11);

  const yearBlockStart = Math.max(MIN_YEAR, Math.min(MAX_YEAR - 11, Math.floor(displayYear / 12) * 12));
  const yearGrid = Array.from({ length: 12 }, (_, idx) => yearBlockStart + idx);

  const handleSelectMonth = (monthIdx: number) => {
    onChange(formatMonthKey(displayYear, monthIdx));
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleSelectYear = (year: number) => {
    setDisplayYear(year);
    setViewMode('months');
  };

  const handleJumpToday = () => {
    onChange(currentMonthKey);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const isOnCurrentMonth = value === currentMonthKey;

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      <div
        className={`inline-flex items-center border border-outline-variant rounded ${
          compact
            ? 'gap-0.5 bg-surface-container-low px-1 py-0.5'
            : 'gap-1 bg-surface-container-lowest px-1.5 py-1'
        }`}
      >
        <button
          type="button"
          onClick={() => onStep(-1)}
          disabled={!canStepPrev}
          aria-label="Previous month"
          className={`inline-flex items-center justify-center rounded-sm text-on-surface-variant hover:text-primary transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
            compact ? 'w-6 h-6' : 'w-6 h-6 hover:bg-primary-95'
          }`}
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls={open ? dialogId : undefined}
          aria-label={`Select month and year, currently ${monthMeta.label}`}
          className={`inline-flex items-center justify-center rounded-sm font-body text-label-sm text-on-surface tabular-nums whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            open ? 'bg-primary-95 text-primary' : 'hover:bg-primary-95 hover:text-primary'
          } ${compact ? 'gap-1 px-1 py-0.5' : 'gap-1.5 px-2 py-0.5 min-w-[132px]'}`}
        >
          <Calendar className={compact ? 'w-3 h-3 shrink-0 opacity-75' : 'w-3.5 h-3.5 shrink-0 opacity-75'} aria-hidden="true" />
          <span>{compact ? monthMeta.shortLabel : monthMeta.label}</span>
        </button>

        <button
          type="button"
          onClick={() => onStep(1)}
          disabled={!canStepNext}
          aria-label="Next month"
          className={`inline-flex items-center justify-center rounded-sm text-on-surface-variant hover:text-primary transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
            compact ? 'w-6 h-6' : 'w-6 h-6 hover:bg-primary-95'
          }`}
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {open && (
        <div
          id={dialogId}
          role="dialog"
          aria-label="Choose month and year"
          className={`z-50 bg-surface-container-lowest border border-outline-variant rounded-md p-3 shadow-lg ${
            compact
              ? 'fixed top-[58px] left-1/2 -translate-x-1/2 w-[min(280px,calc(100vw-24px))] sm:absolute sm:top-full sm:mt-2 sm:left-auto sm:right-0 sm:translate-x-0 sm:w-[264px]'
              : `absolute top-full mt-2 w-[264px] max-w-[calc(100vw-2rem)] ${
                  align === 'right' ? 'right-0' : 'left-0'
                }`
          }`}
        >
          {/* Header: Year or Year-Range navigation */}
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-outline-variant/70">
            <button
              type="button"
              onClick={() =>
                viewMode === 'months'
                  ? setDisplayYear((y) => Math.max(MIN_YEAR, y - 1))
                  : setDisplayYear((y) => Math.max(MIN_YEAR, y - 12))
              }
              disabled={viewMode === 'months' ? displayYear <= MIN_YEAR : yearBlockStart <= MIN_YEAR}
              aria-label={viewMode === 'months' ? 'Previous year' : 'Previous 12 years'}
              className="inline-flex items-center justify-center w-7 h-7 rounded-sm text-on-surface-variant hover:bg-primary-95 hover:text-primary transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'months' ? 'years' : 'months'))}
              className="px-2.5 py-1 rounded-sm font-headline text-label-lg text-on-surface hover:bg-primary-95 hover:text-primary tabular-nums transition-colors cursor-pointer"
              aria-label={viewMode === 'months' ? 'Switch to year picker' : 'Switch back to month picker'}
            >
              {viewMode === 'months' ? displayYear : `${yearGrid[0]} – ${yearGrid[yearGrid.length - 1]}`}
            </button>

            <button
              type="button"
              onClick={() =>
                viewMode === 'months'
                  ? setDisplayYear((y) => Math.min(MAX_YEAR, y + 1))
                  : setDisplayYear((y) => Math.min(MAX_YEAR, y + 12))
              }
              disabled={
                viewMode === 'months'
                  ? displayYear >= MAX_YEAR
                  : yearGrid[yearGrid.length - 1] >= MAX_YEAR
              }
              aria-label={viewMode === 'months' ? 'Next year' : 'Next 12 years'}
              className="inline-flex items-center justify-center w-7 h-7 rounded-sm text-on-surface-variant hover:bg-primary-95 hover:text-primary transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {viewMode === 'months' ? (
            <div className="grid grid-cols-3 gap-1.5" role="grid" aria-label={`Months in ${displayYear}`}>
              {MONTH_NAMES_SHORT.map((shortName, monthIdx) => {
                const isSelected = displayYear === selected.year && monthIdx === selected.monthIdx;
                const isCurrent = displayYear === current.year && monthIdx === current.monthIdx;
                return (
                  <button
                    key={shortName}
                    type="button"
                    onClick={() => handleSelectMonth(monthIdx)}
                    aria-label={`${MONTH_NAMES_FULL[monthIdx]} ${displayYear}`}
                    aria-pressed={isSelected}
                    className={`py-2 px-1 rounded font-body text-label-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      isSelected
                        ? 'bg-primary text-on-primary font-medium'
                        : isCurrent
                        ? 'bg-primary-95 text-primary border border-primary/40 font-medium hover:bg-primary-90'
                        : 'text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    {shortName}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5" role="grid" aria-label="Select year">
              {yearGrid.map((year) => {
                const isSelected = year === selected.year;
                const isCurrent = year === current.year;
                return (
                  <button
                    key={year}
                    type="button"
                    onClick={() => handleSelectYear(year)}
                    aria-pressed={isSelected}
                    className={`py-2 px-1 rounded font-body text-label-sm tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      isSelected
                        ? 'bg-primary text-on-primary font-medium'
                        : isCurrent
                        ? 'bg-primary-95 text-primary border border-primary/40 font-medium hover:bg-primary-90'
                        : 'text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    {year}
                  </button>
                );
              })}
            </div>
          )}

          {/* Footer: Jump to current month */}
          <div className="flex items-center justify-between gap-2 pt-2.5 mt-2.5 border-t border-outline-variant/70">
            <button
              type="button"
              onClick={handleJumpToday}
              disabled={isOnCurrentMonth}
              className="font-body text-label-sm text-primary hover:underline cursor-pointer disabled:text-on-surface-variant disabled:no-underline disabled:opacity-60 disabled:cursor-default"
            >
              This month
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              className="font-body text-label-sm text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
