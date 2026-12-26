import { CurrencyCode } from '../types/finance';
import { formatCurrency } from '../utils/format';

interface BudgetProgressRowProps {
  name: string;
  spent: number;
  limit: number;
  currency?: CurrencyCode;
  onClick?: () => void;
}

export function BudgetProgressRow({
  name,
  spent,
  limit,
  currency = 'INR',
  onClick,
}: BudgetProgressRowProps) {
  const safeLimit = limit > 0 ? limit : 1;
  const pct = Math.round((spent / safeLimit) * 100);
  const clampedWidth = Math.min(100, Math.max(0, pct));
  const isOver = spent > limit;
  const isWarning = !isOver && pct >= 85 && pct < 100;

  const valueColor = isOver
    ? 'text-error'
    : isWarning
    ? 'text-warning'
    : 'text-on-surface-variant';

  const barColor = isOver ? 'bg-error' : isWarning ? 'bg-warning' : 'bg-primary';

  const content = (
    <>
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="font-body text-label-sm sm:text-label-lg text-on-surface truncate">
          {name}
        </span>
        <span
          className={`font-body text-body-sm tabular-nums whitespace-nowrap shrink-0 ${valueColor}`}
        >
          {formatCurrency(spent, false, currency)} / {formatCurrency(limit, false, currency)}
        </span>
      </div>
      <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-200 ${barColor}`}
          style={{ width: `${clampedWidth}%` }}
        />
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full flex flex-col gap-1.5 text-left rounded p-1.5 -m-1.5 hover:bg-surface-container-low transition-colors cursor-pointer"
      >
        {content}
      </button>
    );
  }

  return <div className="flex flex-col gap-1.5">{content}</div>;
}
