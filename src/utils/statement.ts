import {
  BudgetCategory,
  CurrencyCode,
  MonthKey,
  Transaction,
  UserProfile,
} from '../types/finance';
import { formatCurrency, getMonthMeta } from './format';

export interface CategoryStatementRow {
  id: string;
  name: string;
  spent: number;
  limit: number;
  remaining: number;
  shareOfSpendPct: number;
  budgetUsedPct: number;
  count: number;
  status: 'on_track' | 'near_limit' | 'over_budget' | 'unbudgeted';
}

export interface IncomeStatementRow {
  id: string;
  label: string;
  amount: number;
  sharePct: number;
  count: number;
}

export interface MonthlyStatementData {
  monthKey: MonthKey;
  monthLabel: string;
  generatedAt: string;
  currency: CurrencyCode;
  accountName: string;
  accountEmail: string;
  monthlyIncomeGoal?: number;
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRatePct: number;
  totalBudgetLimit: number;
  budgetRemaining: number;
  budgetUsedPct: number;
  avgDailySpend: number;
  incomeCount: number;
  expenseCount: number;
  totalCount: number;
  largestExpense: Transaction | null;
  topCategory: CategoryStatementRow | null;
  categoryRows: CategoryStatementRow[];
  incomeRows: IncomeStatementRow[];
  transactions: Transaction[];
}

export function buildMonthlyStatement(params: {
  monthKey: MonthKey;
  transactions: Transaction[];
  categories: BudgetCategory[];
  profile: UserProfile | null;
  fallbackName?: string;
  fallbackEmail?: string;
  currency: CurrencyCode;
}): MonthlyStatementData {
  const { monthKey, transactions, categories, profile, fallbackName, fallbackEmail, currency } =
    params;

  const meta = getMonthMeta(monthKey);
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const monthIdx = (Number(mStr) || new Date().getMonth() + 1) - 1;
  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && monthIdx === now.getMonth();
  const totalDaysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const elapsedDays = isCurrentMonth ? Math.max(1, now.getDate()) : Math.max(1, totalDaysInMonth);

  const incomeTxs = transactions.filter((t) => t.type === 'income');
  const expenseTxs = transactions.filter((t) => t.type === 'expense');

  const totalIncome = roundMoney(incomeTxs.reduce((sum, t) => sum + t.amount, 0));
  const totalExpenses = roundMoney(expenseTxs.reduce((sum, t) => sum + t.amount, 0));
  const netSavings = roundMoney(totalIncome - totalExpenses);
  const savingsRatePct = totalIncome > 0 ? roundMoney((netSavings / totalIncome) * 100) : 0;

  const totalBudgetLimit = roundMoney(categories.reduce((sum, c) => sum + c.limit, 0));
  const budgetRemaining = roundMoney(totalBudgetLimit - totalExpenses);
  const budgetUsedPct =
    totalBudgetLimit > 0 ? roundMoney((totalExpenses / totalBudgetLimit) * 100) : 0;

  const avgDailySpend = roundMoney(totalExpenses / elapsedDays);

  let largestExpense: Transaction | null = null;
  for (const tx of expenseTxs) {
    if (!largestExpense || tx.amount > largestExpense.amount) {
      largestExpense = tx;
    }
  }

  // Group expenses by categoryId (include unbudgeted/deleted categories used in historical data)
  const catMap = new Map<
    string,
    { id: string; name: string; spent: number; limit: number; count: number; budgeted: boolean }
  >();

  for (const cat of categories) {
    catMap.set(cat.id, {
      id: cat.id,
      name: cat.name,
      spent: 0,
      limit: cat.limit,
      count: 0,
      budgeted: true,
    });
  }

  for (const tx of expenseTxs) {
    const existing = catMap.get(tx.categoryId);
    if (existing) {
      existing.spent = roundMoney(existing.spent + tx.amount);
      existing.count += 1;
    } else {
      catMap.set(tx.categoryId, {
        id: tx.categoryId,
        name: tx.categoryLabel || 'Other',
        spent: roundMoney(tx.amount),
        limit: 0,
        count: 1,
        budgeted: false,
      });
    }
  }

  const categoryRows: CategoryStatementRow[] = Array.from(catMap.values())
    .filter((entry) => entry.spent > 0 || entry.limit > 0)
    .map((entry) => {
      const remaining = roundMoney(entry.limit - entry.spent);
      const shareOfSpendPct =
        totalExpenses > 0 ? roundMoney((entry.spent / totalExpenses) * 100) : 0;
      const budgetUsedPctRow =
        entry.limit > 0 ? roundMoney((entry.spent / entry.limit) * 100) : entry.spent > 0 ? 100 : 0;

      let status: CategoryStatementRow['status'] = 'on_track';
      if (!entry.budgeted && entry.limit === 0) {
        status = 'unbudgeted';
      } else if (entry.spent > entry.limit) {
        status = 'over_budget';
      } else if (budgetUsedPctRow >= 85) {
        status = 'near_limit';
      }

      return {
        id: entry.id,
        name: entry.name,
        spent: entry.spent,
        limit: entry.limit,
        remaining,
        shareOfSpendPct,
        budgetUsedPct: budgetUsedPctRow,
        count: entry.count,
        status,
      };
    })
    .sort((a, b) => b.spent - a.spent || b.limit - a.limit);

  const topCategory =
    categoryRows.length > 0 && categoryRows[0].spent > 0 ? categoryRows[0] : null;

  // Group income by source
  const incomeMap = new Map<string, { id: string; label: string; amount: number; count: number }>();
  for (const tx of incomeTxs) {
    const existing = incomeMap.get(tx.categoryId);
    if (existing) {
      existing.amount = roundMoney(existing.amount + tx.amount);
      existing.count += 1;
    } else {
      incomeMap.set(tx.categoryId, {
        id: tx.categoryId,
        label: tx.categoryLabel || 'Income',
        amount: roundMoney(tx.amount),
        count: 1,
      });
    }
  }

  const incomeRows: IncomeStatementRow[] = Array.from(incomeMap.values())
    .map((entry) => ({
      id: entry.id,
      label: entry.label,
      amount: entry.amount,
      sharePct: totalIncome > 0 ? roundMoney((entry.amount / totalIncome) * 100) : 0,
      count: entry.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    monthKey,
    monthLabel: meta.label,
    generatedAt: now.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
    currency,
    accountName: profile?.displayName || fallbackName || 'Clearflow Account',
    accountEmail: profile?.email || fallbackEmail || '',
    monthlyIncomeGoal:
      profile?.monthlyIncomeGoal && profile.monthlyIncomeGoal > 0
        ? profile.monthlyIncomeGoal
        : undefined,
    totalIncome,
    totalExpenses,
    netSavings,
    savingsRatePct,
    totalBudgetLimit,
    budgetRemaining,
    budgetUsedPct,
    avgDailySpend,
    incomeCount: incomeTxs.length,
    expenseCount: expenseTxs.length,
    totalCount: transactions.length,
    largestExpense,
    topCategory,
    categoryRows,
    incomeRows,
    transactions,
  };
}

function roundMoney(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Neutralize CSV formula injection (Excel/Sheets evaluating leading =, +, -, @, tab, CR)
 * and RFC-4180 quote every cell safely.
 */
function escapeCsvCell(value: string | number | undefined | null): string {
  const raw = value === undefined || value === null ? '' : String(value);
  const formulaRisk = /^[=+\-@\t\r]/.test(raw);
  const neutralized = formulaRisk ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildStatementCsv(statement: MonthlyStatementData): string {
  const lines: string[] = [];
  const row = (cells: Array<string | number | undefined | null>) => {
    lines.push(cells.map(escapeCsvCell).join(','));
  };

  const c = statement.currency;

  row(['Clearflow Monthly Statement']);
  row(['Month', statement.monthLabel]);
  row(['Account Holder', statement.accountName]);
  row(['Email', statement.accountEmail]);
  row(['Currency', c]);
  row(['Generated On', statement.generatedAt]);
  lines.push('');

  row(['SUMMARY', 'VALUE']);
  row(['Total Income', formatCurrency(statement.totalIncome, true, c)]);
  row(['Total Expenses', formatCurrency(statement.totalExpenses, true, c)]);
  row([
    'Net Savings',
    statement.netSavings < 0
      ? `-${formatCurrency(Math.abs(statement.netSavings), true, c)}`
      : formatCurrency(statement.netSavings, true, c),
  ]);
  row(['Savings Rate', `${statement.savingsRatePct.toFixed(1)}%`]);
  row(['Total Budget Limit', formatCurrency(statement.totalBudgetLimit, true, c)]);
  row(['Average Daily Spend', formatCurrency(statement.avgDailySpend, true, c)]);
  row(['Total Transactions', statement.totalCount]);
  lines.push('');

  row(['CATEGORY BREAKDOWN']);
  row(['Category', 'Spent', 'Budget Limit', 'Remaining', 'Share of Spend', 'Entries', 'Status']);
  for (const cat of statement.categoryRows) {
    const statusLabel =
      cat.status === 'over_budget'
        ? 'Over budget'
        : cat.status === 'near_limit'
        ? 'Near limit'
        : cat.status === 'unbudgeted'
        ? 'Unbudgeted'
        : 'On track';
    row([
      cat.name,
      cat.spent.toFixed(2),
      cat.limit.toFixed(2),
      cat.remaining.toFixed(2),
      `${cat.shareOfSpendPct.toFixed(1)}%`,
      cat.count,
      statusLabel,
    ]);
  }
  lines.push('');

  if (statement.incomeRows.length > 0) {
    row(['INCOME BREAKDOWN']);
    row(['Source', 'Amount', 'Share of Income', 'Entries']);
    for (const inc of statement.incomeRows) {
      row([inc.label, inc.amount.toFixed(2), `${inc.sharePct.toFixed(1)}%`, inc.count]);
    }
    lines.push('');
  }

  row(['ITEMIZED TRANSACTIONS']);
  row(['Date', 'Type', 'Merchant / Source', 'Category', 'Amount', 'Note']);
  const sorted = [...statement.transactions].sort((a, b) => b.date.localeCompare(a.date));
  for (const tx of sorted) {
    const signed = tx.type === 'income' ? tx.amount.toFixed(2) : (-tx.amount).toFixed(2);
    row([
      tx.date,
      tx.type === 'income' ? 'Income' : 'Expense',
      tx.merchant,
      tx.categoryLabel,
      signed,
      tx.note ?? '',
    ]);
  }

  // Prepend UTF-8 BOM for clean Excel rendering of currency symbols
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadStatementCsv(statement: MonthlyStatementData): string {
  const csv = buildStatementCsv(statement);
  const safeMonth = statement.monthKey.replace(/[^0-9-]/g, '');
  const filename = `clearflow-statement-${safeMonth || 'monthly'}.csv`;

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}
