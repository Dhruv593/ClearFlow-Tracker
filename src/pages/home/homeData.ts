export type LandingSectionId =
  | 'overview'
  | 'savings'
  | 'voice'
  | 'ask-ai'
  | 'budgets'
  | 'planner'
  | 'compare'
  | 'start'
  | 'tutorial';

export const LANDING_NAV: ReadonlyArray<{ id: LandingSectionId; label: string }> = [
  { id: 'savings', label: 'Savings' },
  { id: 'voice', label: 'Voice' },
  { id: 'ask-ai', label: 'Chat' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'compare', label: 'Compare' },
];

export const HERO_BAR_SERIES: ReadonlyArray<{
  day: string;
  expense: number;
  savedCumulative: number;
}> = [
  { day: '10 Dec', expense: 1420, savedCumulative: 68580 },
  { day: '11 Dec', expense: 890, savedCumulative: 67690 },
  { day: '12 Dec', expense: 2150, savedCumulative: 65540 },
  { day: '13 Dec', expense: 640, savedCumulative: 64900 },
  { day: '14 Dec', expense: 1180, savedCumulative: 63720 },
  { day: '15 Dec', expense: 420, savedCumulative: 63300 },
  { day: '16 Dec', expense: 950, savedCumulative: 62350 },
  { day: '17 Dec', expense: 1760, savedCumulative: 60590 },
  { day: '18 Dec', expense: 1180, savedCumulative: 59410 },
  { day: '19 Dec', expense: 460, savedCumulative: 58950 },
  { day: '20 Dec', expense: 950, savedCumulative: 58000 },
  { day: '21 Dec', expense: 860, savedCumulative: 57140 },
  { day: '22 Dec', expense: 380, savedCumulative: 56760 },
  { day: '23 Dec', expense: 240, savedCumulative: 56520 },
  { day: '24 Dec', expense: 1840, savedCumulative: 54680 },
  { day: '25 Dec', expense: 610, savedCumulative: 54070 },
  { day: '26 Dec', expense: 1090, savedCumulative: 52980 },
  { day: '27 Dec', expense: 740, savedCumulative: 52240 },
];

export const HERO_CATEGORIES: ReadonlyArray<{
  name: string;
  spent: number;
  limit: number;
}> = [
  { name: 'Housing', spent: 12000, limit: 12000 },
  { name: 'Groceries', spent: 4120, limit: 6000 },
  { name: 'Dining', spent: 2680, limit: 3000 },
  { name: 'Transport', spent: 1940, limit: 2500 },
  { name: 'Utilities', spent: 2150, limit: 2200 },
  { name: 'Subscriptions', spent: 1915, limit: 1800 },
];

export const HERO_RECENT_ENTRIES: ReadonlyArray<{
  id: string;
  merchant: string;
  category: string;
  method: string;
  date: string;
  type: 'expense' | 'income';
  amount: number;
}> = [
  { id: 'h-1', merchant: 'Fresh Market', category: 'Groceries', method: 'UPI', date: '24 Dec', type: 'expense', amount: 1840 },
  { id: 'h-2', merchant: 'Monthly Salary', category: 'Salary', method: 'Bank', date: '20 Dec', type: 'income', amount: 100000 },
  { id: 'h-3', merchant: 'Roast & Co.', category: 'Dining', method: 'Card', date: '19 Dec', type: 'expense', amount: 460 },
  { id: 'h-4', merchant: 'City Metro', category: 'Transport', method: 'UPI', date: '16 Dec', type: 'expense', amount: 950 },
  { id: 'h-5', merchant: 'Cloud Hosting', category: 'Subscriptions', method: 'Card', date: '14 Dec', type: 'expense', amount: 1180 },
];

export const VOICE_DEMO_ITEMS: ReadonlyArray<{
  id: 'gu' | 'hi' | 'en';
  label: string;
  spoken: string;
  breakdown: ReadonlyArray<{ field: string; value: string }>;
}> = [
  {
    id: 'gu',
    label: 'Gujarati',
    spoken: 'Petrol mate 500 rupee add karo',
    breakdown: [
      { field: 'Item', value: 'Petrol' },
      { field: 'Amount', value: '₹500' },
      { field: 'Category', value: 'Transport' },
      { field: 'Type', value: 'Expense' },
    ],
  },
  {
    id: 'hi',
    label: 'Hindi',
    spoken: 'Doodh ke 120 rupaye jodo',
    breakdown: [
      { field: 'Item', value: 'Milk' },
      { field: 'Amount', value: '₹120' },
      { field: 'Category', value: 'Groceries' },
      { field: 'Type', value: 'Expense' },
    ],
  },
  {
    id: 'en',
    label: 'English',
    spoken: 'Salary 100000 received by bank',
    breakdown: [
      { field: 'Source', value: 'Salary' },
      { field: 'Amount', value: '₹1,00,000' },
      { field: 'Method', value: 'Bank' },
      { field: 'Type', value: 'Income' },
    ],
  },
];

export const RECURRING_BILLS_PREVIEW: ReadonlyArray<{
  name: string;
  due: string;
  amount: number;
  status: 'Logged' | 'Due soon' | 'Upcoming' | '6/24 EMIs';
  isEmi?: boolean;
}> = [
  { name: 'Rent', due: '1st', amount: 12000, status: 'Logged' },
  { name: 'Internet', due: '5th', amount: 999, status: 'Logged' },
  { name: 'Car Loan EMI', due: '15th', amount: 8500, status: '6/24 EMIs', isEmi: true },
  { name: 'Electricity', due: '22nd', amount: 1850, status: 'Upcoming' },
];

export const AI_PROMPTS_PREVIEW: ReadonlyArray<{
  id: string;
  label: string;
  question: string;
  answer: string;
  metric: string;
  detail: string;
}> = [
  {
    id: 'saved',
    label: 'Total saved?',
    question: 'How much have I saved this month?',
    answer: 'Total saved with your reserve is ',
    metric: '₹75,195 (75%)',
    detail: '₹30,000 kept aside plus ₹45,195 left in your spendable budget',
  },
  {
    id: 'dining',
    label: 'Dining budget?',
    question: 'Am I close to my dining limit?',
    answer: 'You have used 89% of Dining with ',
    metric: '₹320 left',
    detail: '₹2,680 spent out of your ₹3,000 limit for December',
  },
  {
    id: 'compare',
    label: 'vs last month?',
    question: 'How does spending compare to November?',
    answer: 'Your total spending dropped by ',
    metric: '8.4% this month',
    detail: 'Lower grocery and transport trips kept your pace ahead of target',
  },
];

export const MONTHLY_HISTORY_BARS: ReadonlyArray<{ month: string; savedPct: number }> = [
  { month: 'Jan', savedPct: 48 },
  { month: 'Feb', savedPct: 52 },
  { month: 'Mar', savedPct: 44 },
  { month: 'Apr', savedPct: 58 },
  { month: 'May', savedPct: 61 },
  { month: 'Jun', savedPct: 54 },
  { month: 'Jul', savedPct: 67 },
  { month: 'Aug', savedPct: 63 },
  { month: 'Sep', savedPct: 71 },
  { month: 'Oct', savedPct: 68 },
  { month: 'Nov', savedPct: 72 },
  { month: 'Dec', savedPct: 75 },
];

export const COMPARE_ROWS: ReadonlyArray<{
  feature: string;
  clearflow: { ok: boolean; text: string };
  spreadsheets: { ok: boolean; text: string };
  notes: { ok: boolean; text: string };
  bankApps: { ok: boolean; text: string };
}> = [
  {
    feature: 'Monthly saving reserve',
    clearflow: { ok: true, text: 'Built in' },
    spreadsheets: { ok: false, text: 'Manual' },
    notes: { ok: false, text: 'No' },
    bankApps: { ok: false, text: 'No' },
  },
  {
    feature: 'Voice entry (EN / HI / GU)',
    clearflow: { ok: true, text: 'Live draft' },
    spreadsheets: { ok: false, text: 'No' },
    notes: { ok: false, text: 'Raw text' },
    bankApps: { ok: false, text: 'No' },
  },
  {
    feature: 'Category budgets',
    clearflow: { ok: true, text: 'Live pace' },
    spreadsheets: { ok: true, text: 'Manual' },
    notes: { ok: false, text: 'No' },
    bankApps: { ok: false, text: 'Basic' },
  },
  {
    feature: 'PDF & CSV exports',
    clearflow: { ok: true, text: 'One click' },
    spreadsheets: { ok: true, text: 'Manual' },
    notes: { ok: false, text: 'No' },
    bankApps: { ok: true, text: 'Bank only' },
  },
  {
    feature: 'Offline installable app',
    clearflow: { ok: true, text: 'PWA' },
    spreadsheets: { ok: false, text: 'No' },
    notes: { ok: true, text: 'Text only' },
    bankApps: { ok: false, text: 'No' },
  },
  {
    feature: 'Cash, UPI, card & bank',
    clearflow: { ok: true, text: 'Unified' },
    spreadsheets: { ok: true, text: 'Manual' },
    notes: { ok: false, text: 'No totals' },
    bankApps: { ok: false, text: 'No cash' },
  },
];
