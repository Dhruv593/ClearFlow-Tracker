export type TransactionType = 'expense' | 'income';

export type MonthKey = string; // YYYY-MM format

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'DD MMM YYYY';

export type PaymentMethod = 'upi' | 'cash' | 'card' | 'bank';

export type RoutePath =
  | 'home'
  | 'login'
  | 'overview'
  | 'transactions'
  | 'budgets'
  | 'add'
  | 'profile'
  | 'statement'
  | 'assistant';

export type BudgetIconName =
  | 'home'
  | 'shopping_cart'
  | 'restaurant'
  | 'directions_car'
  | 'bolt'
  | 'subscriptions'
  | 'flight'
  | 'favorite'
  | 'school'
  | 'local_cafe'
  | 'fitness_center'
  | 'category';

export type CategoryIconName =
  | BudgetIconName
  | 'work'
  | 'laptop_mac'
  | 'assignment_return'
  | 'trending_up'
  | 'redeem';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  emailVerified: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  currency: CurrencyCode;
  phone?: string;
  country?: string;
  occupation?: string;
  bio?: string;
  monthlyIncomeGoal?: number;
  monthlyInitialSaving?: number;
  seededSampleData: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateUserProfileInput {
  displayName: string;
  currency: CurrencyCode;
  phone?: string;
  country?: string;
  occupation?: string;
  bio?: string;
  monthlyIncomeGoal?: number | null;
  monthlyInitialSaving?: number | null;
}

export interface Transaction {
  id: string;
  ownerId?: string;
  type: TransactionType;
  merchant: string;
  categoryId: string;
  categoryLabel: string;
  amount: number;
  date: string; // YYYY-MM-DD
  month: MonthKey; // YYYY-MM
  note?: string;
  paymentMethod?: PaymentMethod;
  createdAtMs?: number;
}

export interface NewTransactionInput {
  type: TransactionType;
  merchant: string;
  categoryId: string;
  categoryLabel: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
  paymentMethod?: PaymentMethod;
}

export interface RecurringBill {
  id: string;
  ownerId?: string;
  type: TransactionType;
  name: string;
  categoryId: string;
  categoryLabel: string;
  amount: number;
  dueDay: number; // 1..31
  paymentMethod?: PaymentMethod;
  lastLoggedMonth?: MonthKey;
  isEmi?: boolean;
  totalInstallments?: number; // 1..600 optional tenure
  paidInstallments?: number; // 0..totalInstallments
}

export interface NewRecurringBillInput {
  type: TransactionType;
  name: string;
  categoryId: string;
  categoryLabel: string;
  amount: number;
  dueDay: number; // 1..31
  paymentMethod?: PaymentMethod;
  lastLoggedMonth?: MonthKey | null;
  isEmi?: boolean;
  totalInstallments?: number;
  paidInstallments?: number;
}

export interface BudgetCategory {
  id: string;
  ownerId?: string;
  name: string;
  icon: BudgetIconName;
  limit: number;
  sortOrder?: number;
}

export interface NewCategoryInput {
  name: string;
  icon: BudgetIconName;
  limit: number;
}

export interface IncomeSourceOption {
  id: string;
  label: string;
  icon: CategoryIconName;
}

export interface DailyBarPoint {
  date: string; // YYYY-MM-DD
  shortLabel: string;
  mobileLabel: string;
  amount: number;
  isToday?: boolean;
}
