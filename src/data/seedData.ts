import {
  BudgetCategory,
  BudgetIconName,
  DailyBarPoint,
  IncomeSourceOption,
} from '../types/finance';

export const INITIAL_CATEGORIES: BudgetCategory[] = [
  { id: 'housing', name: 'Housing', icon: 'home', limit: 1450, sortOrder: 0 },
  { id: 'groceries', name: 'Groceries', icon: 'shopping_cart', limit: 600, sortOrder: 1 },
  { id: 'dining', name: 'Dining', icon: 'restaurant', limit: 300, sortOrder: 2 },
  { id: 'transport', name: 'Transport', icon: 'directions_car', limit: 250, sortOrder: 3 },
  { id: 'utilities', name: 'Utilities', icon: 'bolt', limit: 220, sortOrder: 4 },
  { id: 'subscriptions', name: 'Subscriptions', icon: 'subscriptions', limit: 80, sortOrder: 5 },
];

export const INCOME_SOURCES: IncomeSourceOption[] = [
  { id: 'salary', label: 'Salary', icon: 'work' },
  { id: 'freelance', label: 'Freelance', icon: 'laptop_mac' },
  { id: 'refund', label: 'Refund', icon: 'assignment_return' },
  { id: 'investments', label: 'Investments', icon: 'trending_up' },
  { id: 'gift', label: 'Gift', icon: 'redeem' },
  { id: 'other', label: 'Other', icon: 'category' },
];

export const CUSTOM_CATEGORY_ICONS: { name: BudgetIconName; label: string }[] = [
  { name: 'flight', label: 'Travel' },
  { name: 'favorite', label: 'Health' },
  { name: 'school', label: 'Education' },
  { name: 'local_cafe', label: 'Cafe' },
  { name: 'fitness_center', label: 'Fitness' },
  { name: 'category', label: 'General' },
];

/**
 * Static marketing preview data strictly for the public logged-out HomePage frame.
 * Authenticated views always read live records from Firestore via `financeBackend`.
 */
export const PUBLIC_HOME_PREVIEW: {
  income: number;
  expenses: number;
  savings: number;
  savedPct: string;
  dailySeries: DailyBarPoint[];
  limits: { id: string; name: string; spent: number; limit: number }[];
} = {
  income: 54200,
  expenses: 24805,
  savings: 29395,
  savedPct: '54.2',
  dailySeries: [
    { date: '2026-12-18', shortLabel: 'Dec 18', mobileLabel: '18', amount: 1180 },
    { date: '2026-12-19', shortLabel: 'Dec 19', mobileLabel: '19', amount: 460 },
    { date: '2026-12-20', shortLabel: 'Dec 20', mobileLabel: '20', amount: 950 },
    { date: '2026-12-21', shortLabel: 'Dec 21', mobileLabel: '21', amount: 860 },
    { date: '2026-12-22', shortLabel: 'Dec 22', mobileLabel: '22', amount: 380 },
    { date: '2026-12-23', shortLabel: 'Dec 23', mobileLabel: '23', amount: 240 },
    { date: '2026-12-24', shortLabel: 'Today', mobileLabel: '24', amount: 1840, isToday: true },
  ],
  limits: [
    { id: 'housing', name: 'Housing', spent: 12000, limit: 12000 },
    { id: 'groceries', name: 'Groceries', spent: 4120, limit: 6000 },
    { id: 'dining', name: 'Dining', spent: 2680, limit: 3000 },
  ],
};
