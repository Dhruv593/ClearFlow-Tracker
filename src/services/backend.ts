import { FinanceBackend } from '../domain/repositories';
import { FirebaseAuthAdapter } from './firebase/firebaseAuthAdapter';
import {
  deleteAllUserDataInFirestore,
  FirebaseCategoryRepository,
  FirebaseRecurringBillRepository,
  FirebaseTransactionRepository,
  FirebaseUserProfileRepository,
  seedStarterWorkspaceInFirestore,
} from './firebase/firebaseFinanceAdapters';

/**
 * Composition root for Clearflow's backend services.
 * To swap databases (e.g., PostgreSQL/REST), implement `FinanceBackend` and change this factory only.
 */
export function createFinanceBackend(): FinanceBackend {
  return {
    auth: new FirebaseAuthAdapter(),
    profiles: new FirebaseUserProfileRepository(),
    categories: new FirebaseCategoryRepository(),
    transactions: new FirebaseTransactionRepository(),
    recurringBills: new FirebaseRecurringBillRepository(),
    seedStarterWorkspace: seedStarterWorkspaceInFirestore,
    deleteAllUserData: deleteAllUserDataInFirestore,
  };
}

export const financeBackend: FinanceBackend = createFinanceBackend();
