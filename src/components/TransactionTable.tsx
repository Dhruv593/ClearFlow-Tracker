import { Trash2 } from 'lucide-react';
import { CurrencyCode, DateFormatOption, Transaction } from '../types/finance';
import { formatShortDate, formatSignedCurrency } from '../utils/format';

interface TransactionTableProps {
  transactions: Transaction[];
  currency?: CurrencyCode;
  dateFormat?: DateFormatOption;
  onDelete: (id: string) => void;
  onAddFirst?: () => void;
  hasActiveFilter: boolean;
  onClearFilters?: () => void;
}

export function TransactionTable({
  transactions,
  currency = 'INR',
  dateFormat = 'DD/MM/YYYY',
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
                <th scope="col" className="w-10 pr-gutter-md py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {transactions.map((tx) => (
                <tr
                  key={tx.id}
                  className="hover:bg-primary-95/60 transition-colors duration-150"
                >
                  <td className="px-gutter-lg py-3.5">
                    <span className="font-body text-body-md text-on-surface">{tx.merchant}</span>
                  </td>
                  <td className="px-gutter-lg py-3.5">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-body text-label-sm ${
                        tx.type === 'income'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-primary-95 text-primary'
                      }`}
                    >
                      {tx.type === 'income' ? tx.categoryLabel || 'Income' : tx.categoryLabel}
                    </span>
                  </td>
                  <td className="px-gutter-lg py-3.5">
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                      {formatShortDate(tx.date, dateFormat)}
                    </span>
                  </td>
                  <td className="px-gutter-lg py-3.5 text-right">
                    <span
                      className={`font-mono text-mono-md tabular-nums whitespace-nowrap ${
                        tx.type === 'income' ? 'text-success' : 'text-on-surface'
                      }`}
                    >
                      {formatSignedCurrency(tx.amount, tx.type, currency)}
                    </span>
                  </td>
                  <td className="pr-gutter-md py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => onDelete(tx.id)}
                      aria-label={`Delete ${tx.merchant}`}
                      className="inline-flex items-center justify-center w-7 h-7 rounded text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" strokeWidth={1.8} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Stacked Transaction List */}
      <div className="md:hidden bg-surface-container-lowest border border-outline-variant rounded-md divide-y divide-outline-variant overflow-hidden">
        {transactions.map((tx) => (
          <div
            key={tx.id}
            className="p-gutter-md flex items-center justify-between gap-gutter-sm"
          >
            <div className="flex flex-col gap-1 min-w-0">
              <span className="font-body text-body-md text-on-surface truncate">
                {tx.merchant}
              </span>
              <span
                className={`inline-flex self-start items-center px-2 py-0.5 rounded-full font-body text-label-sm ${
                  tx.type === 'income'
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-primary-95 text-primary'
                }`}
              >
                {tx.type === 'income' ? tx.categoryLabel || 'Income' : tx.categoryLabel}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex flex-col items-end gap-0.5">
                <span
                  className={`font-mono text-mono-md tabular-nums ${
                    tx.type === 'income' ? 'text-success' : 'text-on-surface'
                  }`}
                >
                  {formatSignedCurrency(tx.amount, tx.type, currency)}
                </span>
                <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  {formatShortDate(tx.date, dateFormat)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onDelete(tx.id)}
                aria-label={`Delete ${tx.merchant}`}
                className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" strokeWidth={1.8} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
