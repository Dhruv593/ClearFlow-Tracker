export type LandingSectionId =
  | 'overview'
  | 'savings'
  | 'voice'
  | 'budgets'
  | 'features'
  | 'planner'
  | 'compare'
  | 'start';

export const LANDING_NAV: ReadonlyArray<{ id: LandingSectionId; label: string }> = [
  { id: 'savings', label: 'Savings' },
  { id: 'voice', label: 'Voice' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'features', label: 'Features' },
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
  entries: number;
}> = [
  { name: 'Housing', spent: 12000, limit: 12000, entries: 1 },
  { name: 'Groceries', spent: 4120, limit: 6000, entries: 6 },
  { name: 'Dining', spent: 2680, limit: 3000, entries: 5 },
  { name: 'Transport', spent: 1940, limit: 2500, entries: 7 },
  { name: 'Utilities', spent: 2150, limit: 2200, entries: 3 },
  { name: 'Subscriptions', spent: 1915, limit: 1800, entries: 4 },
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
  { id: 'h-2', merchant: 'Acme Payroll', category: 'Salary', method: 'Bank', date: '20 Dec', type: 'income', amount: 100000 },
  { id: 'h-3', merchant: 'Roast & Co.', category: 'Dining', method: 'Card', date: '19 Dec', type: 'expense', amount: 460 },
  { id: 'h-4', merchant: 'City Metro', category: 'Transport', method: 'UPI', date: '16 Dec', type: 'expense', amount: 950 },
  { id: 'h-5', merchant: 'Cloud Hosting', category: 'Subscriptions', method: 'Card', date: '14 Dec', type: 'expense', amount: 1180 },
  { id: 'h-6', merchant: 'Client Design Fee', category: 'Freelance', method: 'Bank', date: '12 Dec', type: 'income', amount: 14500 },
];

export const VOICE_DEMO_ITEMS: ReadonlyArray<{
  id: 'gu' | 'hi' | 'en';
  label: string;
  spoken: string;
  merchant: string;
  category: string;
  amount: number;
  type: 'expense' | 'income';
  payment: string;
  note: string;
  breakdown: ReadonlyArray<{ field: string; value: string; source: string }>;
}> = [
  {
    id: 'gu',
    label: 'Gujarati',
    spoken: 'Petrol mate 500 rupee add karo',
    merchant: 'Petrol',
    category: 'Transport',
    amount: 500,
    type: 'expense',
    payment: 'UPI',
    note: 'Detects Gujarati phrasing and classifies fuel automatically under Transport.',
    breakdown: [
      { field: 'Item', value: 'Petrol', source: 'petrol mate' },
      { field: 'Amount', value: '₹500', source: '500 rupee' },
      { field: 'Category', value: 'Transport', source: 'fuel' },
      { field: 'Type', value: 'Expense', source: 'add karo' },
    ],
  },
  {
    id: 'hi',
    label: 'Hindi',
    spoken: 'Doodh ke 120 rupaye jodo',
    merchant: 'Milk',
    category: 'Groceries',
    amount: 120,
    type: 'expense',
    payment: 'Cash',
    note: 'Understands Hindi phrasing and maps directly to Groceries.',
    breakdown: [
      { field: 'Item', value: 'Milk', source: 'doodh ke' },
      { field: 'Amount', value: '₹120', source: '120 rupaye' },
      { field: 'Category', value: 'Groceries', source: 'dairy' },
      { field: 'Type', value: 'Expense', source: 'jodo' },
    ],
  },
  {
    id: 'en',
    label: 'English',
    spoken: 'Add salary 100000 received by bank',
    merchant: 'Salary',
    category: 'Income',
    amount: 100000,
    type: 'income',
    payment: 'Bank',
    note: 'Automatically switches to income when earnings are mentioned.',
    breakdown: [
      { field: 'Source', value: 'Salary', source: 'salary' },
      { field: 'Amount', value: '₹1,00,000', source: '100000' },
      { field: 'Method', value: 'Bank', source: 'by bank' },
      { field: 'Type', value: 'Income', source: 'received' },
    ],
  },
];

export const RECURRING_BILLS_PREVIEW: ReadonlyArray<{
  name: string;
  due: string;
  amount: number;
  status: 'Logged' | 'Due soon' | 'Upcoming';
}> = [
  { name: 'Apartment Rent', due: 'Due 1st', amount: 12000, status: 'Logged' },
  { name: 'Fiber Internet', due: 'Due 5th', amount: 999, status: 'Logged' },
  { name: 'Gym Membership', due: 'Due 15th', amount: 1500, status: 'Due soon' },
  { name: 'Electricity Bill', due: 'Due 22nd', amount: 1850, status: 'Upcoming' },
];

export const AI_PROMPTS_PREVIEW: ReadonlyArray<{
  id: string;
  question: string;
  answer: string;
  metric: string;
}> = [
  {
    id: 'saved',
    question: 'How much did I save this month?',
    answer: 'Including your ₹30,000 initial reserve, your total saved so far is ',
    metric: '₹75,195 (75.2%).',
  },
  {
    id: 'dining',
    question: 'Am I close to my Dining limit?',
    answer: 'Dining is at 89% of budget with ',
    metric: '₹320 left for 7 days.',
  },
  {
    id: 'compare',
    question: 'Compare December vs November',
    answer: 'Total spending dropped by ',
    metric: '8.4% (₹2,275 lower).',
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
    clearflow: { ok: true, text: 'Built in, live split' },
    spreadsheets: { ok: false, text: 'Manual formulas' },
    notes: { ok: false, text: 'Not available' },
    bankApps: { ok: false, text: 'Separate account only' },
  },
  {
    feature: 'Voice entry (EN / HI / GU)',
    clearflow: { ok: true, text: 'Auto-detect + edit draft' },
    spreadsheets: { ok: false, text: 'Typing required' },
    notes: { ok: false, text: 'Unstructured text' },
    bankApps: { ok: false, text: 'Not available' },
  },
  {
    feature: 'Category budgets & pace',
    clearflow: { ok: true, text: 'Per-category limits' },
    spreadsheets: { ok: true, text: 'Setup yourself' },
    notes: { ok: false, text: 'Not available' },
    bankApps: { ok: false, text: 'Broad auto-tags' },
  },
  {
    feature: 'Recurring bill tracker',
    clearflow: { ok: true, text: 'One-tap monthly log' },
    spreadsheets: { ok: false, text: 'Copy-paste each month' },
    notes: { ok: false, text: 'Plain checklist' },
    bankApps: { ok: true, text: 'Card auto-debits only' },
  },
  {
    feature: 'PDF & CSV statements',
    clearflow: { ok: true, text: 'Monthly export ready' },
    spreadsheets: { ok: true, text: 'Manual formatting' },
    notes: { ok: false, text: 'Not available' },
    bankApps: { ok: true, text: 'Bank transactions only' },
  },
  {
    feature: 'Ask questions in plain text',
    clearflow: { ok: true, text: 'Built-in finance Q&A' },
    spreadsheets: { ok: false, text: 'Pivot tables required' },
    notes: { ok: false, text: 'Not available' },
    bankApps: { ok: false, text: 'Keyword search only' },
  },
  {
    feature: 'Installable offline PWA',
    clearflow: { ok: true, text: 'Desktop & mobile' },
    spreadsheets: { ok: false, text: 'Heavy on mobile' },
    notes: { ok: true, text: 'Basic offline text' },
    bankApps: { ok: false, text: 'Requires internet' },
  },
  {
    feature: 'Cash, UPI, card & bank together',
    clearflow: { ok: true, text: 'All methods in one view' },
    spreadsheets: { ok: true, text: 'Manual entry' },
    notes: { ok: true, text: 'No totals' },
    bankApps: { ok: false, text: 'Misses cash spends' },
  },
];
