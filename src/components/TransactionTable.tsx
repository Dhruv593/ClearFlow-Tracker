import { Pencil, Trash2 } from 'lucide-react';
import {
  CategoryIconName,
  CurrencyCode,
  DateFormatOption,
  Transaction,
} from '../types/finance';
import { formatShortDate, formatSignedCurrency, getDateGroupLabel } from '../utils/format';
import { PAYMENT_METHOD_META } from '../domain/validation';
import { INCOME_SOURCES } from '../data/seedData';
import { CategoryIcon } from './CategoryIcon';

interface TransactionTableProps {
  transactions: Transaction[];
  currency?: CurrencyCode;
  dateFormat?: DateFormatOption;
  categoryIcons?: Record<string, CategoryIconName>;
  groupByDate?: boolean;
  hideMobileDelete?: boolean;
  onEdit?: (tx: Transaction) => void;
  onDelete: (id: string) => void;
  onAddFirst?: () => void;
  hasActiveFilter: boolean;
  onClearFilters?: () => void;
}

const INCOME_ICON_MAP: Record<string, CategoryIconName> = Object.fromEntries(
  INCOME_SOURCES.map((s) => [s.id, s.icon])
);

function resolveIcon(
  tx: Transaction,
  categoryIcons?: Record<string, CategoryIconName>
): CategoryIconName {
  if (tx.type === 'income') {
    return INCOME_ICON_MAP[tx.categoryId] ?? 'trending_up';
  }
  return categoryIcons?.[tx.categoryId] ?? 'category';
}

function buildDateGroups(transactions: Transaction[]): Array<{ date: string; items: Transaction[] }> {
  const groups: Array<{ date: string; items: Transaction[] }> = [];
  for (const tx of transactions) {
    const last = groups[groups.length - 1];
    if (last && last.date === tx.date) {
      last.items.push(tx);
    } else {
      groups.push({ date: tx.date, items: [tx] });
    }
  }
  return groups;
}

export function TransactionTable({
  transactions,
  currency = 'INR',
  dateFormat = 'DD/MM/YYYY',
  categoryIcons,
  groupByDate = false,
  hideMobileDelete = false,
  onEdit,
  onDelete,
  onAddFirst,
  hasActiveFilter,
  onClearFilters,
}: TransactionTableProps) {
  if (transactions.length === 0) {
    return (
      <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
        <p className="font-body text-title-md text-on-surface">
          {hasActiveFilter ? 'No matching transactions' : 'No transactions yet'}
        </p>
        <p className="font-body text-body-sm text-on-surface-variant max-w-xs">
          {hasActiveFilter
            ? 'Try adjusting your search or filter to see more entries.'
            : 'Log your first expense or income deposit for this month.'}
        </p>
        {hasActiveFilter && onClearFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-2 px-gutter-md py-2 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-lg hover:bg-primary-95 transition-colors cursor-pointer"
          >
            Clear filters
          </button>
        ) : onAddFirst ? (
          <button
            type="button"
            onClick={onAddFirst}
            className="mt-2 px-gutter-md py-2 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer"
          >
            Add transaction
          </button>
        ) : null}
      </div>
    );
  }

  const renderDesktopRow = (tx: Transaction) => {
    const icon = resolveIcon(tx, categoryIcons);
    return (
      <tr
        key={tx.id}
        onClick={onEdit ? () => onEdit(tx) : undefined}
        className={`hover:bg-primary-95/60 transition-colors duration-150 ${
          onEdit ? 'cursor-pointer' : ''
        }`}
      >
        <td className="px-gutter-lg py-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`inline-flex items-center justify-center w-8 h-8 rounded shrink-0 ${
                tx.type === 'income'
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-primary-95 text-primary'
              }`}
            >
              <CategoryIcon name={icon} className="w-4 h-4" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-body text-body-md text-on-surface truncate">{tx.merchant}</span>
              {(tx.note || tx.paymentMethod) && (
                <span className="font-body text-[12px] text-on-surface-variant truncate max-w-[260px]">
                  {tx.paymentMethod ? (
                    <span className="font-medium text-on-surface">
                      {PAYMENT_METHOD_META[tx.paymentMethod].label}
                    </span>
                  ) : null}
                  {tx.paymentMethod && tx.note ? ' · ' : ''}
                  {tx.note ?? ''}
                </span>
              )}
            </div>
          </div>
        </td>
        <td className="px-gutter-lg py-3">
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-body text-label-sm whitespace-nowrap ${
              tx.type === 'income'
                ? 'bg-success-container text-on-success-container'
                : 'bg-primary-95 text-primary'
            }`}
          >
            {tx.type === 'income' ? tx.categoryLabel || 'Income' : tx.categoryLabel}
          </span>
        </td>
        <td className="px-gutter-lg py-3">
          <span className="font-body text-body-sm text-on-surface-variant tabular-nums whitespace-nowrap">
            {formatShortDate(tx.date, dateFormat)}
          </span>
        </td>
        <td className="px-gutter-lg py-3 text-right">
          <span
            className={`font-mono text-mono-md tabular-nums whitespace-nowrap ${
              tx.type === 'income' ? 'text-success' : 'text-on-surface'
            }`}
          >
            {formatSignedCurrency(tx.amount, tx.type, currency)}
          </span>
        </td>
        <td className="pr-gutter-md py-3 text-right">
          <div className="inline-flex items-center justify-end gap-1">
            {onEdit && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(tx);
                }}
                aria-label={`Edit ${tx.merchant}`}
                className="inline-flex items-center justify-center w-7 h-7 rounded text-on-surface-variant hover:text-primary hover:bg-primary-95 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" strokeWidth={1.9} />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(tx.id);
              }}
              aria-label={`Delete ${tx.merchant}`}
              className="inline-flex items-center justify-center w-7 h-7 rounded text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" strokeWidth={1.8} />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  const renderMobileRow = (tx: Transaction) => {
    const icon = resolveIcon(tx, categoryIcons);
    return (
      <div
        key={tx.id}
        onClick={onEdit ? () => onEdit(tx) : undefined}
        className={`p-gutter-md flex items-center justify-between gap-gutter-sm ${
          onEdit ? 'cursor-pointer active:bg-surface-container-low' : ''
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`inline-flex items-center justify-center w-9 h-9 rounded shrink-0 ${
              tx.type === 'income'
                ? 'bg-success-container text-on-success-container'
                : 'bg-primary-95 text-primary'
            }`}
          >
            <CategoryIcon name={icon} className="w-[18px] h-[18px]" />
          </span>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-body text-body-md text-on-surface truncate">{tx.merchant}</span>
            <span className="font-body text-[12px] text-on-surface-variant truncate">
              {tx.type === 'income' ? tx.categoryLabel || 'Income' : tx.categoryLabel}
              {tx.paymentMethod ? ` · ${PAYMENT_METHOD_META[tx.paymentMethod].label}` : ''}
              {tx.note ? ` · ${tx.note}` : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex flex-col items-end gap-0.5">
            <span
              className={`font-mono text-mono-md tabular-nums ${
                tx.type === 'income' ? 'text-success' : 'text-on-surface'
              }`}
            >
              {formatSignedCurrency(tx.amount, tx.type, currency)}
            </span>
            {!groupByDate && (
              <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                {formatShortDate(tx.date, dateFormat)}
              </span>
            )}
          </div>
          {!hideMobileDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(tx.id);
              }}
              aria-label={`Delete ${tx.merchant}`}
              className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" strokeWidth={1.8} />
            </button>
          )}
        </div>
      </div>
    );
  };

  if (groupByDate) {
    const groups = buildDateGroups(transactions);
    return (
      <div className="flex flex-col gap-gutter-md">
        {groups.map((group) => (
          <section
            key={group.date}
            className="bg-surface-container-lowest border border-outline-variant rounded-md overflow-hidden"
          >
            <header className="px-gutter-md md:px-gutter-lg py-2 bg-surface-container-low border-b border-outline-variant flex items-center justify-between gap-2">
              <span className="font-body text-label-sm text-on-surface-variant">
                {getDateGroupLabel(group.date, dateFormat)}
              </span>
              <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                {group.items.length} {group.items.length === 1 ? 'entry' : 'entries'}
              </span>
            </header>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <tbody className="divide-y divide-outline-variant">
                  {group.items.map(renderDesktopRow)}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-outline-variant">
              {group.items.map(renderMobileRow)}
            </div>
          </section>
        ))}
      </div>
    );
  }

  return (
    <>
      {/* Desktop Data Table */}
      <div className="hidden md:block bg-surface-container-lowest border border-outline-variant rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant">
                <th scope="col" className="px-gutter-lg py-3">
                  <span className="font-body text-label-sm text-on-surface-variant">Merchant</span>
                </th>
                <th scope="col" className="px-gutter-lg py-3">
                  <span className="font-body text-label-sm text-on-surface-variant">Category</span>
                </th>
                <th scope="col" className="px-gutter-lg py-3">
                  <span className="font-body text-label-sm text-on-surface-variant">Date</span>
                </th>
                <th scope="col" className="px-gutter-lg py-3 text-right">
                  <span className="font-body text-label-sm text-on-surface-variant">Amount</span>
                </th>
                <th scope="col" className="w-20 pr-gutter-md py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {transactions.map(renderDesktopRow)}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Stacked Transaction List */}
      <div className="md:hidden bg-surface-container-lowest border border-outline-variant rounded-md divide-y divide-outline-variant overflow-hidden">
        {transactions.map(renderMobileRow)}
      </div>
    </>
  );
}
