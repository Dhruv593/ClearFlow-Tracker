import {
  AuthUser,
  BudgetCategory,
  MonthKey,
  NewCategoryInput,
  NewRecurringBillInput,
  NewTransactionInput,
  RecurringBill,
  Transaction,
  UpdateUserProfileInput,
  UserProfile,
} from '../types/finance';

export type Unsubscribe = () => void;

/**
 * Provider-agnostic Authentication contract.
 * Swap Firebase Auth for any OAuth/JWT provider by implementing this interface.
 */
export interface AuthRepository {
  subscribe(listener: (user: AuthUser | null) => void): Unsubscribe;
  signInWithGoogle(): Promise<AuthUser>;
  reauthenticateWithGoogle(): Promise<void>;
  deleteCurrentUser(): Promise<void>;
  signOut(): Promise<void>;
  getCurrentUser(): AuthUser | null;
}

/**
 * Provider-agnostic User Profile contract.
 */
export interface UserProfileRepository {
  ensureProfile(user: AuthUser): Promise<UserProfile>;
  getProfile(userId: string): Promise<UserProfile | null>;
  updateProfile(userId: string, input: UpdateUserProfileInput): Promise<UserProfile>;
  updateMonthlyInitialSaving(userId: string, amount: number | null): Promise<void>;
  markSampleDataSeeded(userId: string): Promise<void>;
}

/**
 * Provider-agnostic Budget Category contract.
 */
export interface CategoryRepository {
  subscribeAll(
    userId: string,
    onData: (categories: BudgetCategory[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe;
  listAll(userId: string): Promise<BudgetCategory[]>;
  create(userId: string, input: NewCategoryInput, sortOrder: number): Promise<BudgetCategory>;
  updateLimit(userId: string, categoryId: string, newLimit: number): Promise<void>;
  remove(userId: string, categoryId: string): Promise<void>;
}

/**
 * Provider-agnostic Transaction contract.
 */
export interface TransactionRepository {
  subscribeByMonth(
    userId: string,
    month: MonthKey,
    onData: (transactions: Transaction[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe;
  listByMonth(userId: string, month: MonthKey): Promise<Transaction[]>;
  listAll(userId: string): Promise<Transaction[]>;
  create(userId: string, input: NewTransactionInput): Promise<Transaction>;
  update(userId: string, transactionId: string, input: NewTransactionInput): Promise<Transaction>;
  remove(userId: string, transactionId: string): Promise<void>;
}

/**
 * Provider-agnostic Recurring Bill contract.
 */
export interface RecurringBillRepository {
  subscribeAll(
    userId: string,
    onData: (bills: RecurringBill[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe;
  listAll(userId: string): Promise<RecurringBill[]>;
  create(userId: string, input: NewRecurringBillInput): Promise<RecurringBill>;
  update(userId: string, billId: string, input: NewRecurringBillInput): Promise<RecurringBill>;
  markLoggedForMonth(
    userId: string,
    billId: string,
    month: MonthKey,
    paidInstallments?: number
  ): Promise<void>;
  remove(userId: string, billId: string): Promise<void>;
}

/**
 * Composite backend contract consumed by application state.
 * Decouples all UI components and React contexts from specific SDKs/databases.
 */
export interface FinanceBackend {
  auth: AuthRepository;
  profiles: UserProfileRepository;
  categories: CategoryRepository;
  transactions: TransactionRepository;
  recurringBills: RecurringBillRepository;
  seedStarterWorkspace(userId: string, targetMonth: MonthKey): Promise<void>;
  deleteAllUserData(userId: string, deleteProfileDoc: boolean): Promise<void>;
}
