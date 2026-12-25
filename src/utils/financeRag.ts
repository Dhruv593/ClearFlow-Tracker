import { BudgetCategory, CurrencyCode, MonthKey, Transaction } from '../types/finance';
import { getMonthMeta, shiftMonthKey } from './format';

export interface RetrievedRecordSource {
  id: string;
  date: string;
  type: 'expense' | 'income';
  merchant: string;
  category: string;
  amount: number;
  note?: string;
}

export interface MonthlySummaryItem {
  month: MonthKey;
  label: string;
  income: number;
  expenses: number;
  netSavings: number;
  savingsRatePct: number;
  transactionCount: number;
}

export interface CategorySummaryItem {
  name: string;
  spent: number;
  budgetLimit: number;
  remaining: number;
  sharePct: number;
  status: 'on_track' | 'near_limit' | 'over_budget' | 'unbudgeted';
  count: number;
}

export interface RagRetrievedContext {
  currency: CurrencyCode;
  today: string;
  scopeLabel: string;
  loadedMonths: string[];
  focusedMonths: string[];
  monthlyIncomeGoal?: number;
  totals: {
    income: number;
    expenses: number;
    netSavings: number;
    savingsRatePct: number;
    incomeCount: number;
    expenseCount: number;
    totalTransactions: number;
  };
  monthlyBreakdown: MonthlySummaryItem[];
  categoryBreakdown: CategorySummaryItem[];
  topMerchants: Array<{ merchant: string; total: number; count: number }>;
  matchedTransactions: RetrievedRecordSource[];
}

export interface RagRetrievalResult {
  context: RagRetrievedContext;
  sources: RetrievedRecordSource[];
  scopeLabel: string;
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'have', 'what', 'when',
  'where', 'which', 'how', 'much', 'many', 'did', 'was', 'were', 'are', 'is',
  'my', 'me', 'in', 'on', 'at', 'to', 'of', 'a', 'an', 'i', 'all', 'last',
  'past', 'month', 'months', 'this', 'spend', 'spent', 'spending', 'expense',
  'expenses', 'income', 'earned', 'money', 'total', 'show', 'list', 'give',
  'tell', 'about', 'can', 'you', 'please', 'compare', 'vs', 'versus', 'than',
]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function getLastNMonthKeys(anchorMonth: MonthKey, count = 6): MonthKey[] {
  const keys: MonthKey[] = [];
  for (let i = 0; i < count; i += 1) {
    keys.push(shiftMonthKey(anchorMonth, -i));
  }
  return keys;
}

function detectFocusedMonths(
  questionLower: string,
  selectedMonth: MonthKey,
  loadedMonths: MonthKey[]
): { months: MonthKey[]; scopeLabel: string } {
  const loadedSet = new Set(loadedMonths);
  const pickLoaded = (keys: MonthKey[]) => keys.filter((k) => loadedSet.has(k));

  // Explicit comparison or multi-month window
  if (/\b(compare|trend|growth|over time|history|overall|all time|6 months|six months|half year)\b/.test(questionLower)) {
    return {
      months: loadedMonths,
      scopeLabel: `Last ${loadedMonths.length} months`,
    };
  }

  const pastNMatch = /\b(?:last|past)\s+(\d+)\s+months?\b/.exec(questionLower);
  if (pastNMatch) {
    const n = Math.min(Math.max(1, Number(pastNMatch[1]) || 1), loadedMonths.length);
    const chosen = loadedMonths.slice(0, n);
    return {
      months: chosen,
      scopeLabel: n === 1 ? getMonthMeta(chosen[0]).label : `Last ${chosen.length} months`,
    };
  }

  if (/\b(previous month|last month|prior month)\b/.test(questionLower)) {
    const prev = shiftMonthKey(selectedMonth, -1);
    const matched = pickLoaded([prev]);
    if (matched.length > 0) {
      return {
        months: matched,
        scopeLabel: getMonthMeta(prev).label,
      };
    }
  }

  // Named month match (e.g., "November", "Oct 2026")
  const explicitMonths: MonthKey[] = [];
  for (const [name, num] of Object.entries(MONTH_NAME_MAP)) {
    const rx = new RegExp(`\\b${name}(?:\\s+(20\\d{2}))?\\b`);
    const m = rx.exec(questionLower);
    if (m) {
      const mm = String(num).padStart(2, '0');
      const yearOverride = m[1];
      const matchKey = loadedMonths.find((key) => {
        if (yearOverride) return key === `${yearOverride}-${mm}`;
        return key.endsWith(`-${mm}`);
      });
      if (matchKey && !explicitMonths.includes(matchKey)) {
        explicitMonths.push(matchKey);
      }
    }
  }

  if (explicitMonths.length > 0) {
    return {
      months: explicitMonths,
      scopeLabel:
        explicitMonths.length === 1
          ? getMonthMeta(explicitMonths[0]).label
          : `${explicitMonths.length} selected months`,
    };
  }

  if (/\b(this month|current month|so far|budget|over budget|remaining)\b/.test(questionLower)) {
    return {
      months: pickLoaded([selectedMonth]).length > 0 ? [selectedMonth] : loadedMonths.slice(0, 1),
      scopeLabel: getMonthMeta(selectedMonth).label,
    };
  }

  // Default: use all loaded months so broad questions ("how much on coffee?", "biggest expense?")
  // don't accidentally miss recent records outside the active month.
  return {
    months: loadedMonths,
    scopeLabel:
      loadedMonths.length === 1
        ? getMonthMeta(loadedMonths[0]).label
        : `Last ${loadedMonths.length} months`,
  };
}

function extractKeywords(questionLower: string): string[] {
  return questionLower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok) && !MONTH_NAME_MAP[tok]);
}

export function retrieveFinancialContext(params: {
  question: string;
  transactions: Transaction[];
  categories: BudgetCategory[];
  currency: CurrencyCode;
  selectedMonth: MonthKey;
  loadedMonths: MonthKey[];
  monthlyIncomeGoal?: number;
}): RagRetrievalResult {
  const {
    question,
    transactions,
    categories,
    currency,
    selectedMonth,
    loadedMonths,
    monthlyIncomeGoal,
  } = params;

  const qLower = question.toLowerCase();
  const { months: focusedMonths, scopeLabel } = detectFocusedMonths(
    qLower,
    selectedMonth,
    loadedMonths
  );
  const focusedSet = new Set(focusedMonths);

  const scopedTxs = transactions.filter((tx) => focusedSet.has(tx.month));

  // Optional type focus for scoring & filtering
  const wantsIncome = /\b(income|salary|earned|earn|deposit|deposits|paycheck|freelance|bonus|refund)\b/.test(qLower);
  const wantsExpense = /\b(spend|spent|spending|expense|expenses|cost|paid|bought|purchase|bill|bills)\b/.test(qLower);
  const wantsLargest = /\b(largest|biggest|highest|most expensive|top|max)\b/.test(qLower);
  const wantsSmallest = /\b(smallest|lowest|cheapest|min)\b/.test(qLower);

  const amountFilterMatch = /\b(?:over|above|more than|greater than|>)\s*(?:rs\.?|inr|\$|€|£)?\s*(\d+(?:\.\d+)?)\b/.exec(
    qLower
  );
  const minAmount = amountFilterMatch ? Number(amountFilterMatch[1]) : null;

  const keywords = extractKeywords(qLower);

  // Per-month breakdown across ALL loaded months so comparisons always have exact numbers
  const monthlyBreakdown: MonthlySummaryItem[] = loadedMonths.map((mk) => {
    const mTxs = transactions.filter((t) => t.month === mk);
    const inc = round2(mTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0));
    const exp = round2(mTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0));
    const net = round2(inc - exp);
    return {
      month: mk,
      label: getMonthMeta(mk).label,
      income: inc,
      expenses: exp,
      netSavings: net,
      savingsRatePct: inc > 0 ? round2((net / inc) * 100) : 0,
      transactionCount: mTxs.length,
    };
  });

  // Aggregate totals for the focused scope
  const incomeTxs = scopedTxs.filter((t) => t.type === 'income');
  const expenseTxs = scopedTxs.filter((t) => t.type === 'expense');
  const totalIncome = round2(incomeTxs.reduce((s, t) => s + t.amount, 0));
  const totalExpenses = round2(expenseTxs.reduce((s, t) => s + t.amount, 0));
  const netSavings = round2(totalIncome - totalExpenses);
  const savingsRatePct = totalIncome > 0 ? round2((netSavings / totalIncome) * 100) : 0;

  // Category breakdown (scale monthly budget limit by focusedMonths count for fair comparison)
  const monthMultiplier = Math.max(1, focusedMonths.length);
  const catAgg = new Map<
    string,
    { name: string; spent: number; budgetLimit: number; count: number; budgeted: boolean }
  >();

  for (const cat of categories) {
    catAgg.set(cat.id, {
      name: cat.name,
      spent: 0,
      budgetLimit: round2(cat.limit * monthMultiplier),
      count: 0,
      budgeted: true,
    });
  }

  for (const tx of expenseTxs) {
    const existing = catAgg.get(tx.categoryId);
    if (existing) {
      existing.spent = round2(existing.spent + tx.amount);
      existing.count += 1;
    } else {
      catAgg.set(tx.categoryId, {
        name: tx.categoryLabel || 'Other',
        spent: round2(tx.amount),
        budgetLimit: 0,
        count: 1,
        budgeted: false,
      });
    }
  }

  const categoryBreakdown: CategorySummaryItem[] = Array.from(catAgg.values())
    .filter((entry) => entry.spent > 0 || entry.budgetLimit > 0)
    .map((entry) => {
      const remaining = round2(entry.budgetLimit - entry.spent);
      const sharePct = totalExpenses > 0 ? round2((entry.spent / totalExpenses) * 100) : 0;
      const usedPct = entry.budgetLimit > 0 ? (entry.spent / entry.budgetLimit) * 100 : 0;
      let status: CategorySummaryItem['status'] = 'on_track';
      if (!entry.budgeted && entry.budgetLimit === 0) status = 'unbudgeted';
      else if (entry.spent > entry.budgetLimit) status = 'over_budget';
      else if (usedPct >= 85) status = 'near_limit';

      return {
        name: entry.name,
        spent: entry.spent,
        budgetLimit: entry.budgetLimit,
        remaining,
        sharePct,
        status,
        count: entry.count,
      };
    })
    .sort((a, b) => b.spent - a.spent || b.budgetLimit - a.budgetLimit);

  // Top merchants by expense spend
  const merchantMap = new Map<string, { merchant: string; total: number; count: number }>();
  for (const tx of expenseTxs) {
    const key = tx.merchant.trim().toLowerCase();
    const existing = merchantMap.get(key);
    if (existing) {
      existing.total = round2(existing.total + tx.amount);
      existing.count += 1;
    } else {
      merchantMap.set(key, {
        merchant: tx.merchant,
        total: round2(tx.amount),
        count: 1,
      });
    }
  }
  const topMerchants = Array.from(merchantMap.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  // Relevance scoring for transaction retrieval (lightweight deterministic RAG)
  const scored = scopedTxs
    .map((tx) => {
      let score = 0;
      const haystack = `${tx.merchant} ${tx.categoryLabel} ${tx.note ?? ''}`.toLowerCase();

      if (minAmount !== null && tx.amount < minAmount) {
        score -= 50;
      }

      if (wantsIncome && !wantsExpense) {
        score += tx.type === 'income' ? 8 : -2;
      } else if (wantsExpense && !wantsIncome) {
        score += tx.type === 'expense' ? 6 : -1;
      }

      let keywordHits = 0;
      for (const kw of keywords) {
        if (haystack.includes(kw)) {
          keywordHits += 1;
          score += tx.merchant.toLowerCase().includes(kw) ? 14 : 10;
        }
      }

      if (tx.month === selectedMonth) score += 2;
      if (wantsLargest) score += Math.min(10, tx.amount / Math.max(1, totalExpenses || totalIncome || 100) * 10);
      if (wantsSmallest) score -= Math.min(10, tx.amount / Math.max(1, totalExpenses || totalIncome || 100) * 10);

      return { tx, score, keywordHits };
    })
    .filter((item) => item.score > -20);

  const hasKeywordMatches = scored.some((s) => s.keywordHits > 0);
  const ordered = (hasKeywordMatches ? scored.filter((s) => s.keywordHits > 0) : scored).sort(
    (a, b) => {
      if (wantsLargest && !hasKeywordMatches) return b.tx.amount - a.tx.amount;
      if (wantsSmallest && !hasKeywordMatches) return a.tx.amount - b.tx.amount;
      if (b.score !== a.score) return b.score - a.score;
      return b.tx.date.localeCompare(a.tx.date);
    }
  );

  const matchedTransactions: RetrievedRecordSource[] = ordered.slice(0, 20).map(({ tx }) => ({
    id: tx.id,
    date: tx.date,
    type: tx.type,
    merchant: tx.merchant,
    category: tx.categoryLabel,
    amount: round2(tx.amount),
    ...(tx.note ? { note: tx.note } : {}),
  }));

  const context: RagRetrievedContext = {
    currency,
    today: getTodayIso(),
    scopeLabel,
    loadedMonths,
    focusedMonths,
    ...(monthlyIncomeGoal && monthlyIncomeGoal > 0 ? { monthlyIncomeGoal } : {}),
    totals: {
      income: totalIncome,
      expenses: totalExpenses,
      netSavings,
      savingsRatePct,
      incomeCount: incomeTxs.length,
      expenseCount: expenseTxs.length,
      totalTransactions: scopedTxs.length,
    },
    monthlyBreakdown,
    categoryBreakdown,
    topMerchants,
    matchedTransactions,
  };

  return {
    context,
    sources: matchedTransactions,
    scopeLabel,
  };
}

export function buildSuggestedQuestions(params: {
  selectedMonth: MonthKey;
  categories: BudgetCategory[];
  hasTransactions: boolean;
}): string[] {
  const { selectedMonth, categories, hasTransactions } = params;
  const monthLabel = getMonthMeta(selectedMonth).shortLabel;
  if (!hasTransactions) {
    return [
      'How should I organize my monthly budget?',
      'Which budget categories do I have set up?',
      'What is my monthly income goal?',
    ];
  }

  const prompts = [
    `Summarize my spending in ${monthLabel}`,
    'Which categories are over or near budget?',
    'Compare this month to last month',
    'What were my top 5 biggest expenses?',
  ];

  if (categories.length > 0) {
    prompts.push(`How much did I spend on ${categories[0].name}?`);
  }

  return prompts.slice(0, 4);
}
