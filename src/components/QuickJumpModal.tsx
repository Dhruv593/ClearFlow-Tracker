import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  LayoutDashboard,
  MessageSquareText,
  PieChart,
  PlusCircle,
  ReceiptText,
  Search,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import { RoutePath, TransactionType } from '../types/finance';

interface QuickJumpModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

interface QuickJumpItem {
  id: string;
  label: string;
  hint: string;
  route: RoutePath;
  txType?: TransactionType;
  icon: typeof LayoutDashboard;
  keywords: string;
}

const ITEMS: QuickJumpItem[] = [
  {
    id: 'add-expense',
    label: 'Add expense',
    hint: 'Action',
    route: 'add',
    txType: 'expense',
    icon: PlusCircle,
    keywords: 'new log spend pay expense',
  },
  {
    id: 'add-income',
    label: 'Add income',
    hint: 'Action',
    route: 'add',
    txType: 'income',
    icon: TrendingUp,
    keywords: 'new log salary deposit income',
  },
  {
    id: 'overview',
    label: 'Overview',
    hint: 'Page',
    route: 'overview',
    icon: LayoutDashboard,
    keywords: 'home dashboard summary chart',
  },
  {
    id: 'transactions',
    label: 'Transactions',
    hint: 'Page',
    route: 'transactions',
    icon: ReceiptText,
    keywords: 'ledger history search entries expenses income',
  },
  {
    id: 'budgets',
    label: 'Budgets & bills',
    hint: 'Page',
    route: 'budgets',
    icon: PieChart,
    keywords: 'limits categories caps spending bills recurring',
  },
  {
    id: 'statement',
    label: 'Statement',
    hint: 'Page',
    route: 'statement',
    icon: FileText,
    keywords: 'report pdf csv export print',
  },
  {
    id: 'assistant',
    label: 'Chat',
    hint: 'Page',
    route: 'assistant',
    icon: MessageSquareText,
    keywords: 'ai chat assistant insights questions',
  },
  {
    id: 'profile',
    label: 'Profile',
    hint: 'Page',
    route: 'profile',
    icon: User,
    keywords: 'settings currency date format account',
  },
];

export function QuickJumpModal({ open, onClose, onNavigate }: QuickJumpModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ITEMS;
    return ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q) ||
        item.keywords.includes(q)
    );
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        const chosen = filtered[activeIndex];
        onClose();
        onNavigate(chosen.route, chosen.txType);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, activeIndex, onClose, onNavigate]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/50 dark:bg-black/70 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick jump"
    >
      <div
        className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.22)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-outline-variant/80">
          <Search className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            maxLength={64}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page or action…"
            className="flex-1 bg-transparent font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="py-1.5 max-h-80 overflow-y-auto" role="listbox">
          {filtered.length === 0 ? (
            <li className="px-4 py-6 text-center font-body text-body-sm text-on-surface-variant">
              No matching pages or actions
            </li>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <li key={item.id} role="option" aria-selected={active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onClose();
                      onNavigate(item.route, item.txType);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-primary-95 text-primary'
                        : 'text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" strokeWidth={1.9} />
                      <span className="font-body text-label-lg truncate">{item.label}</span>
                    </span>
                    <span className="font-body text-label-sm text-on-surface-variant shrink-0">
                      {item.hint}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
