import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  Query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../config/firebase';
import { INITIAL_CATEGORIES } from '../../data/seedData';
import {
  CategoryRepository,
  RecurringBillRepository,
  TransactionRepository,
  Unsubscribe,
  UserProfileRepository,
} from '../../domain/repositories';
import {
  assertValidAmount,
  assertValidDate,
  assertValidDueDay,
  assertValidInstallments,
  generateSafeId,
  normalizeBudgetIcon,
  normalizeCurrency,
  normalizePaymentMethod,
  normalizeSafeId,
  sanitizeHttpsUrl,
  sanitizeSafeText,
  sanitizeString,
  validatePhone,
  VALIDATION_LIMITS,
} from '../../domain/validation';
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
} from '../../types/finance';
import { handleFirestoreError, OperationType } from '../firestoreErrors';

const USERS_COL = 'users';
const CATEGORIES_SUBCOL = 'categories';
const TRANSACTIONS_SUBCOL = 'transactions';
const RECURRING_BILLS_SUBCOL = 'recurringBills';

function toIsoString(val: unknown): string | undefined {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return undefined;
}

function mapProfileDoc(data: Record<string, unknown>, uid: string): UserProfile {
  return {
    uid,
    displayName: typeof data.displayName === 'string' ? data.displayName : 'Clearflow User',
    email: typeof data.email === 'string' ? data.email : '',
    photoURL: typeof data.photoURL === 'string' ? sanitizeHttpsUrl(data.photoURL) : undefined,
    currency: normalizeCurrency(data.currency),
    phone: typeof data.phone === 'string' && data.phone ? data.phone : undefined,
    country: typeof data.country === 'string' && data.country ? data.country : undefined,
    occupation: typeof data.occupation === 'string' && data.occupation ? data.occupation : undefined,
    bio: typeof data.bio === 'string' && data.bio ? data.bio : undefined,
    monthlyIncomeGoal:
      typeof data.monthlyIncomeGoal === 'number' && Number.isFinite(data.monthlyIncomeGoal)
        ? data.monthlyIncomeGoal
        : undefined,
    monthlyInitialSaving:
      typeof data.monthlyInitialSaving === 'number' && Number.isFinite(data.monthlyInitialSaving)
        ? data.monthlyInitialSaving
        : undefined,
    seededSampleData: Boolean(data.seededSampleData),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapCategoryDoc(data: Record<string, unknown>, fallbackId: string): BudgetCategory {
  return {
    id: typeof data.id === 'string' ? data.id : fallbackId,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    name: typeof data.name === 'string' ? data.name : 'Category',
    icon: normalizeBudgetIcon(typeof data.icon === 'string' ? data.icon : 'category'),
    limit: typeof data.limit === 'number' ? data.limit : 0,
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
  };
}

function toMillis(val: unknown): number | undefined {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function sortTransactionsLatestFirst(a: Transaction, b: Transaction): number {
  const dateDiff = b.date.localeCompare(a.date);
  if (dateDiff !== 0) return dateDiff;
  const aTime = a.createdAtMs ?? Number.MAX_SAFE_INTEGER;
  const bTime = b.createdAtMs ?? Number.MAX_SAFE_INTEGER;
  if (bTime !== aTime) return bTime - aTime;
  return b.id.localeCompare(a.id);
}

function mapTransactionDoc(data: Record<string, unknown>, fallbackId: string): Transaction {
  return {
    id: typeof data.id === 'string' ? data.id : fallbackId,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    type: data.type === 'income' ? 'income' : 'expense',
    merchant: typeof data.merchant === 'string' ? data.merchant : 'Entry',
    categoryId: typeof data.categoryId === 'string' ? data.categoryId : 'other',
    categoryLabel: typeof data.categoryLabel === 'string' ? data.categoryLabel : 'Other',
    amount: typeof data.amount === 'number' ? data.amount : 0,
    date: typeof data.date === 'string' ? data.date : '2026-12-01',
    month: typeof data.month === 'string' ? data.month : '2026-12',
    note: typeof data.note === 'string' ? data.note : undefined,
    paymentMethod: normalizePaymentMethod(data.paymentMethod),
    createdAtMs: toMillis(data.createdAt),
  };
}

function mapRecurringBillDoc(data: Record<string, unknown>, fallbackId: string): RecurringBill {
  return {
    id: typeof data.id === 'string' ? data.id : fallbackId,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    type: data.type === 'income' ? 'income' : 'expense',
    name: typeof data.name === 'string' ? data.name : 'Monthly bill',
    categoryId: typeof data.categoryId === 'string' ? data.categoryId : 'other',
    categoryLabel: typeof data.categoryLabel === 'string' ? data.categoryLabel : 'Other',
    amount: typeof data.amount === 'number' ? data.amount : 0,
    dueDay:
      typeof data.dueDay === 'number' && Number.isFinite(data.dueDay)
        ? Math.min(31, Math.max(1, Math.round(data.dueDay)))
        : 1,
    paymentMethod: normalizePaymentMethod(data.paymentMethod),
    lastLoggedMonth:
      typeof data.lastLoggedMonth === 'string' && VALIDATION_LIMITS.MONTH_PATTERN.test(data.lastLoggedMonth)
        ? data.lastLoggedMonth
        : undefined,
    isEmi: data.isEmi === true && data.type !== 'income' ? true : undefined,
    totalInstallments:
      data.isEmi === true &&
      typeof data.totalInstallments === 'number' &&
      Number.isInteger(data.totalInstallments) &&
      data.totalInstallments >= 1
        ? data.totalInstallments
        : undefined,
    paidInstallments:
      data.isEmi === true &&
      typeof data.paidInstallments === 'number' &&
      Number.isInteger(data.paidInstallments) &&
      data.paidInstallments >= 0
        ? data.paidInstallments
        : undefined,
  };
}

export class FirebaseUserProfileRepository implements UserProfileRepository {
  async ensureProfile(user: AuthUser): Promise<UserProfile> {
    const path = `${USERS_COL}/${user.uid}`;
    const ref = doc(db, USERS_COL, user.uid);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return mapProfileDoc(snap.data(), user.uid);
      }

      const rawName = sanitizeString(user.displayName, VALIDATION_LIMITS.DISPLAY_NAME_MAX).replace(
        /[<>]/g,
        ''
      );
      const displayName = rawName.length >= VALIDATION_LIMITS.DISPLAY_NAME_MIN ? rawName : 'Clearflow User';
      const email = sanitizeString(user.email, VALIDATION_LIMITS.EMAIL_MAX);
      const safePhoto = sanitizeHttpsUrl(user.photoURL);
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        email,
        currency: 'INR',
        seededSampleData: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safePhoto) {
        payload.photoURL = safePhoto;
      }

      await setDoc(ref, payload);
      return {
        uid: user.uid,
        displayName,
        email,
        photoURL: safePhoto,
        currency: 'INR',
        seededSampleData: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async getProfile(userId: string): Promise<UserProfile | null> {
    const path = `${USERS_COL}/${userId}`;
    try {
      const snap = await getDoc(doc(db, USERS_COL, userId));
      return snap.exists() ? mapProfileDoc(snap.data(), userId) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  async updateProfile(userId: string, input: UpdateUserProfileInput): Promise<UserProfile> {
    const displayName = sanitizeSafeText(input.displayName, 'Full name', {
      required: true,
      minLen: VALIDATION_LIMITS.DISPLAY_NAME_MIN,
      maxLen: VALIDATION_LIMITS.DISPLAY_NAME_MAX,
    });
    const currency = normalizeCurrency(input.currency);
    const phone = input.phone ? validatePhone(input.phone) : '';
    const country = input.country
      ? sanitizeSafeText(input.country, 'Country', { maxLen: VALIDATION_LIMITS.COUNTRY_MAX })
      : '';
    const occupation = input.occupation
      ? sanitizeSafeText(input.occupation, 'Occupation', { maxLen: VALIDATION_LIMITS.OCCUPATION_MAX })
      : '';
    const bio = input.bio
      ? sanitizeSafeText(input.bio, 'Bio', { maxLen: VALIDATION_LIMITS.BIO_MAX })
      : '';

    let monthlyIncomeGoal: number | null = null;
    if (input.monthlyIncomeGoal !== undefined && input.monthlyIncomeGoal !== null) {
      monthlyIncomeGoal = assertValidAmount(input.monthlyIncomeGoal, true, 'Monthly income goal');
    }

    const path = `${USERS_COL}/${userId}`;
    const ref = doc(db, USERS_COL, userId);

    const updatePayload: Record<string, unknown> = {
      displayName,
      currency,
      phone: phone ? phone : deleteField(),
      country: country ? country : deleteField(),
      occupation: occupation ? occupation : deleteField(),
      bio: bio ? bio : deleteField(),
      monthlyIncomeGoal: monthlyIncomeGoal !== null ? monthlyIncomeGoal : deleteField(),
      updatedAt: serverTimestamp(),
    };

    if (input.monthlyInitialSaving !== undefined) {
      const parsedInitial =
        input.monthlyInitialSaving !== null
          ? assertValidAmount(input.monthlyInitialSaving, true, 'Initial monthly saving')
          : null;
      updatePayload.monthlyInitialSaving =
        parsedInitial !== null ? parsedInitial : deleteField();
    }

    try {
      await updateDoc(ref, updatePayload);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return mapProfileDoc(snap.data(), userId);
      }
      return {
        uid: userId,
        displayName,
        email: '',
        currency,
        phone: phone || undefined,
        country: country || undefined,
        occupation: occupation || undefined,
        bio: bio || undefined,
        monthlyIncomeGoal: monthlyIncomeGoal ?? undefined,
        monthlyInitialSaving:
          typeof updatePayload.monthlyInitialSaving === 'number'
            ? updatePayload.monthlyInitialSaving
            : undefined,
        seededSampleData: false,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async updateMonthlyInitialSaving(userId: string, amount: number | null): Promise<void> {
    const cleanAmount =
      amount !== null ? assertValidAmount(amount, true, 'Initial monthly saving') : null;
    const path = `${USERS_COL}/${userId}`;
    try {
      await updateDoc(doc(db, USERS_COL, userId), {
        monthlyInitialSaving:
          cleanAmount !== null && cleanAmount > 0 ? cleanAmount : deleteField(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async markSampleDataSeeded(userId: string): Promise<void> {
    const path = `${USERS_COL}/${userId}`;
    try {
      await updateDoc(doc(db, USERS_COL, userId), {
        seededSampleData: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export class FirebaseCategoryRepository implements CategoryRepository {
  subscribeAll(
    userId: string,
    onData: (categories: BudgetCategory[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    const path = `${USERS_COL}/${userId}/${CATEGORIES_SUBCOL}`;
    const q = query(
      collection(db, USERS_COL, userId, CATEGORIES_SUBCOL),
      where('ownerId', '==', userId),
      limit(50)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs
          .map((d) => mapCategoryDoc(d.data(), d.id))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        onData(rows);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError) onError(wrapped as Error);
        }
      }
    );
  }

  async listAll(userId: string): Promise<BudgetCategory[]> {
    const path = `${USERS_COL}/${userId}/${CATEGORIES_SUBCOL}`;
    try {
      const q = query(
        collection(db, USERS_COL, userId, CATEGORIES_SUBCOL),
        where('ownerId', '==', userId),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapCategoryDoc(d.data(), d.id))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async create(
    userId: string,
    input: NewCategoryInput,
    sortOrder: number
  ): Promise<BudgetCategory> {
    const name = sanitizeSafeText(input.name, 'Category name', {
      required: true,
      maxLen: VALIDATION_LIMITS.CATEGORY_NAME_MAX,
    });
    const cleanLimit = assertValidAmount(input.limit, true, 'Category limit');
    const icon = normalizeBudgetIcon(input.icon);
    const id = `${normalizeSafeId(name, 'cat')}-${Date.now().toString(36).slice(-4)}`.slice(
      0,
      VALIDATION_LIMITS.ID_MAX
    );
    const safeOrder = Math.min(Math.max(0, Math.round(sortOrder)), VALIDATION_LIMITS.MAX_SORT_ORDER);
    const path = `${USERS_COL}/${userId}/${CATEGORIES_SUBCOL}/${id}`;

    try {
      await setDoc(doc(db, USERS_COL, userId, CATEGORIES_SUBCOL, id), {
        id,
        ownerId: userId,
        name,
        icon,
        limit: cleanLimit,
        sortOrder: safeOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { id, ownerId: userId, name, icon, limit: cleanLimit, sortOrder: safeOrder };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async updateLimit(userId: string, categoryId: string, newLimit: number): Promise<void> {
    const cleanLimit = assertValidAmount(newLimit, true);
    const path = `${USERS_COL}/${userId}/${CATEGORIES_SUBCOL}/${categoryId}`;
    try {
      await updateDoc(doc(db, USERS_COL, userId, CATEGORIES_SUBCOL, categoryId), {
        limit: cleanLimit,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async remove(userId: string, categoryId: string): Promise<void> {
    const path = `${USERS_COL}/${userId}/${CATEGORIES_SUBCOL}/${categoryId}`;
    try {
      await deleteDoc(doc(db, USERS_COL, userId, CATEGORIES_SUBCOL, categoryId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export class FirebaseTransactionRepository implements TransactionRepository {
  subscribeByMonth(
    userId: string,
    month: MonthKey,
    onData: (transactions: Transaction[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    const path = `${USERS_COL}/${userId}/${TRANSACTIONS_SUBCOL}`;
    const q = query(
      collection(db, USERS_COL, userId, TRANSACTIONS_SUBCOL),
      where('ownerId', '==', userId),
      where('month', '==', month),
      limit(200)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs
          .map((d) => mapTransactionDoc(d.data(), d.id))
          .sort(sortTransactionsLatestFirst);
        onData(rows);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError) onError(wrapped as Error);
        }
      }
    );
  }

  async listByMonth(userId: string, month: MonthKey): Promise<Transaction[]> {
    const path = `${USERS_COL}/${userId}/${TRANSACTIONS_SUBCOL}`;
    try {
      const q = query(
        collection(db, USERS_COL, userId, TRANSACTIONS_SUBCOL),
        where('ownerId', '==', userId),
        where('month', '==', month),
        limit(200)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapTransactionDoc(d.data(), d.id))
        .sort(sortTransactionsLatestFirst);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async listAll(userId: string): Promise<Transaction[]> {
    const path = `${USERS_COL}/${userId}/${TRANSACTIONS_SUBCOL}`;
    try {
      const results: Transaction[] = [];
      let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
      const pageSize = 400;
      const maxPages = 25;

      for (let page = 0; page < maxPages; page++) {
        const q: Query<DocumentData> = cursor
          ? query(
              collection(db, USERS_COL, userId, TRANSACTIONS_SUBCOL),
              where('ownerId', '==', userId),
              startAfter(cursor),
              limit(pageSize)
            )
          : query(
              collection(db, USERS_COL, userId, TRANSACTIONS_SUBCOL),
              where('ownerId', '==', userId),
              limit(pageSize)
            );
        const snap = await getDocs(q);
        snap.docs.forEach((d) => results.push(mapTransactionDoc(d.data(), d.id)));
        if (snap.docs.length < pageSize) break;
        cursor = snap.docs[snap.docs.length - 1];
      }

      return results.sort(sortTransactionsLatestFirst);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async create(userId: string, input: NewTransactionInput): Promise<Transaction> {
    const merchant = sanitizeSafeText(input.merchant, 'Merchant or note', {
      required: true,
      maxLen: VALIDATION_LIMITS.MERCHANT_MAX,
    });
    const amount = assertValidAmount(input.amount, false, 'Amount');
    const { date, month } = assertValidDate(input.date);
    const categoryId = normalizeSafeId(input.categoryId, 'cat');
    const categoryLabel =
      sanitizeSafeText(input.categoryLabel, 'Category label', {
        maxLen: VALIDATION_LIMITS.CATEGORY_NAME_MAX,
      }) || 'Other';
    const id = generateSafeId('tx');

    const payload: Record<string, unknown> = {
      id,
      ownerId: userId,
      type: input.type,
      merchant,
      categoryId,
      categoryLabel,
      amount,
      date,
      month,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const trimmedNote = input.note
      ? sanitizeSafeText(input.note, 'Note', { maxLen: VALIDATION_LIMITS.NOTE_MAX })
      : '';
    if (trimmedNote) {
      payload.note = trimmedNote;
    }

    const paymentMethod = normalizePaymentMethod(input.paymentMethod);
    if (paymentMethod) {
      payload.paymentMethod = paymentMethod;
    }

    const path = `${USERS_COL}/${userId}/${TRANSACTIONS_SUBCOL}/${id}`;
    try {
      await setDoc(doc(db, USERS_COL, userId, TRANSACTIONS_SUBCOL, id), payload);
      return {
        id,
        ownerId: userId,
        type: input.type,
        merchant,
        categoryId,
        categoryLabel,
        amount,
        date,
        month,
        note: trimmedNote || undefined,
        paymentMethod,
        createdAtMs: Date.now(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async update(
    userId: string,
    transactionId: string,
    input: NewTransactionInput
  ): Promise<Transaction> {
    const merchant = sanitizeSafeText(input.merchant, 'Merchant or note', {
      required: true,
      maxLen: VALIDATION_LIMITS.MERCHANT_MAX,
    });
    const amount = assertValidAmount(input.amount, false, 'Amount');
    const { date, month } = assertValidDate(input.date);
    const categoryId = normalizeSafeId(input.categoryId, 'cat');
    const categoryLabel =
      sanitizeSafeText(input.categoryLabel, 'Category label', {
        maxLen: VALIDATION_LIMITS.CATEGORY_NAME_MAX,
      }) || 'Other';

    const trimmedNote = input.note
      ? sanitizeSafeText(input.note, 'Note', { maxLen: VALIDATION_LIMITS.NOTE_MAX })
      : '';
    const paymentMethod = normalizePaymentMethod(input.paymentMethod);

    const payload: Record<string, unknown> = {
      type: input.type,
      merchant,
      categoryId,
      categoryLabel,
      amount,
      date,
      month,
      note: trimmedNote ? trimmedNote : deleteField(),
      paymentMethod: paymentMethod ? paymentMethod : deleteField(),
      updatedAt: serverTimestamp(),
    };

    const path = `${USERS_COL}/${userId}/${TRANSACTIONS_SUBCOL}/${transactionId}`;
    try {
      await updateDoc(doc(db, USERS_COL, userId, TRANSACTIONS_SUBCOL, transactionId), payload);
      return {
        id: transactionId,
        ownerId: userId,
        type: input.type,
        merchant,
        categoryId,
        categoryLabel,
        amount,
        date,
        month,
        note: trimmedNote || undefined,
        paymentMethod,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async remove(userId: string, transactionId: string): Promise<void> {
    const path = `${USERS_COL}/${userId}/${TRANSACTIONS_SUBCOL}/${transactionId}`;
    try {
      await deleteDoc(doc(db, USERS_COL, userId, TRANSACTIONS_SUBCOL, transactionId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export class FirebaseRecurringBillRepository implements RecurringBillRepository {
  subscribeAll(
    userId: string,
    onData: (bills: RecurringBill[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    const path = `${USERS_COL}/${userId}/${RECURRING_BILLS_SUBCOL}`;
    const q = query(
      collection(db, USERS_COL, userId, RECURRING_BILLS_SUBCOL),
      where('ownerId', '==', userId),
      limit(50)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const rows = snapshot.docs
          .map((d) => mapRecurringBillDoc(d.data(), d.id))
          .sort((a, b) => a.dueDay - b.dueDay || a.name.localeCompare(b.name));
        onData(rows);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError) onError(wrapped as Error);
        }
      }
    );
  }

  async listAll(userId: string): Promise<RecurringBill[]> {
    const path = `${USERS_COL}/${userId}/${RECURRING_BILLS_SUBCOL}`;
    try {
      const q = query(
        collection(db, USERS_COL, userId, RECURRING_BILLS_SUBCOL),
        where('ownerId', '==', userId),
        limit(100)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapRecurringBillDoc(d.data(), d.id))
        .sort((a, b) => a.dueDay - b.dueDay || a.name.localeCompare(b.name));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async create(userId: string, input: NewRecurringBillInput): Promise<RecurringBill> {
    const name = sanitizeSafeText(input.name, 'Bill name', {
      required: true,
      maxLen: VALIDATION_LIMITS.BILL_NAME_MAX,
    });
    const amount = assertValidAmount(input.amount, false, 'Amount');
    const dueDay = assertValidDueDay(input.dueDay);
    const categoryId = normalizeSafeId(input.categoryId, 'cat');
    const categoryLabel =
      sanitizeSafeText(input.categoryLabel, 'Category label', {
        maxLen: VALIDATION_LIMITS.CATEGORY_NAME_MAX,
      }) || 'Other';
    const paymentMethod = normalizePaymentMethod(input.paymentMethod);
    const isEmi = input.type === 'expense' && input.isEmi === true;
    const totalInstallments =
      isEmi && input.totalInstallments !== undefined
        ? assertValidInstallments(input.totalInstallments, { allowZero: false, label: 'Total EMIs' })
        : undefined;
    const paidInstallments =
      isEmi && input.paidInstallments !== undefined
        ? assertValidInstallments(input.paidInstallments, { allowZero: true, label: 'Already paid' })
        : isEmi && totalInstallments !== undefined
        ? 0
        : undefined;
    if (
      totalInstallments !== undefined &&
      paidInstallments !== undefined &&
      paidInstallments > totalInstallments
    ) {
      throw new Error('Already paid EMIs cannot exceed total EMIs.');
    }
    const lastLoggedMonth =
      typeof input.lastLoggedMonth === 'string' &&
      VALIDATION_LIMITS.MONTH_PATTERN.test(input.lastLoggedMonth)
        ? input.lastLoggedMonth
        : undefined;
    const id = generateSafeId('bill');

    const payload: Record<string, unknown> = {
      id,
      ownerId: userId,
      type: input.type,
      name,
      categoryId,
      categoryLabel,
      amount,
      dueDay,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (paymentMethod) {
      payload.paymentMethod = paymentMethod;
    }
    if (lastLoggedMonth) {
      payload.lastLoggedMonth = lastLoggedMonth;
    }
    if (isEmi) {
      payload.isEmi = true;
      if (totalInstallments !== undefined) {
        payload.totalInstallments = totalInstallments;
      }
      if (paidInstallments !== undefined) {
        payload.paidInstallments = paidInstallments;
      }
    }

    const path = `${USERS_COL}/${userId}/${RECURRING_BILLS_SUBCOL}/${id}`;
    try {
      await setDoc(doc(db, USERS_COL, userId, RECURRING_BILLS_SUBCOL, id), payload);
      return {
        id,
        ownerId: userId,
        type: input.type,
        name,
        categoryId,
        categoryLabel,
        amount,
        dueDay,
        paymentMethod,
        lastLoggedMonth,
        isEmi: isEmi ? true : undefined,
        totalInstallments,
        paidInstallments,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  async update(
    userId: string,
    billId: string,
    input: NewRecurringBillInput
  ): Promise<RecurringBill> {
    const name = sanitizeSafeText(input.name, 'Bill name', {
      required: true,
      maxLen: VALIDATION_LIMITS.BILL_NAME_MAX,
    });
    const amount = assertValidAmount(input.amount, false, 'Amount');
    const dueDay = assertValidDueDay(input.dueDay);
    const categoryId = normalizeSafeId(input.categoryId, 'cat');
    const categoryLabel =
      sanitizeSafeText(input.categoryLabel, 'Category label', {
        maxLen: VALIDATION_LIMITS.CATEGORY_NAME_MAX,
      }) || 'Other';
    const paymentMethod = normalizePaymentMethod(input.paymentMethod);
    const isEmi = input.type === 'expense' && input.isEmi === true;
    const totalInstallments =
      isEmi && input.totalInstallments !== undefined
        ? assertValidInstallments(input.totalInstallments, { allowZero: false, label: 'Total EMIs' })
        : undefined;
    const paidInstallments =
      isEmi && input.paidInstallments !== undefined
        ? assertValidInstallments(input.paidInstallments, { allowZero: true, label: 'Already paid' })
        : isEmi && totalInstallments !== undefined
        ? 0
        : undefined;
    if (
      totalInstallments !== undefined &&
      paidInstallments !== undefined &&
      paidInstallments > totalInstallments
    ) {
      throw new Error('Already paid EMIs cannot exceed total EMIs.');
    }

    const payload: Record<string, unknown> = {
      type: input.type,
      name,
      categoryId,
      categoryLabel,
      amount,
      dueDay,
      paymentMethod: paymentMethod ? paymentMethod : deleteField(),
      isEmi: isEmi ? true : deleteField(),
      totalInstallments:
        isEmi && totalInstallments !== undefined ? totalInstallments : deleteField(),
      paidInstallments:
        isEmi && paidInstallments !== undefined ? paidInstallments : deleteField(),
      updatedAt: serverTimestamp(),
    };

    let resolvedLastLoggedMonth: MonthKey | undefined;
    if (input.lastLoggedMonth === null) {
      payload.lastLoggedMonth = deleteField();
      resolvedLastLoggedMonth = undefined;
    } else if (typeof input.lastLoggedMonth === 'string') {
      if (!VALIDATION_LIMITS.MONTH_PATTERN.test(input.lastLoggedMonth)) {
        throw new Error('Invalid month format.');
      }
      payload.lastLoggedMonth = input.lastLoggedMonth;
      resolvedLastLoggedMonth = input.lastLoggedMonth;
    }

    const path = `${USERS_COL}/${userId}/${RECURRING_BILLS_SUBCOL}/${billId}`;
    try {
      await updateDoc(doc(db, USERS_COL, userId, RECURRING_BILLS_SUBCOL, billId), payload);
      return {
        id: billId,
        ownerId: userId,
        type: input.type,
        name,
        categoryId,
        categoryLabel,
        amount,
        dueDay,
        paymentMethod,
        lastLoggedMonth: resolvedLastLoggedMonth,
        isEmi: isEmi ? true : undefined,
        totalInstallments,
        paidInstallments,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async markLoggedForMonth(
    userId: string,
    billId: string,
    month: MonthKey,
    paidInstallments?: number
  ): Promise<void> {
    if (!VALIDATION_LIMITS.MONTH_PATTERN.test(month)) {
      throw new Error('Invalid month format.');
    }
    const payload: Record<string, unknown> = {
      lastLoggedMonth: month,
      updatedAt: serverTimestamp(),
    };
    if (paidInstallments !== undefined) {
      payload.paidInstallments = assertValidInstallments(paidInstallments, {
        allowZero: true,
        label: 'Paid EMIs',
      });
    }
    const path = `${USERS_COL}/${userId}/${RECURRING_BILLS_SUBCOL}/${billId}`;
    try {
      await updateDoc(doc(db, USERS_COL, userId, RECURRING_BILLS_SUBCOL, billId), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async remove(userId: string, billId: string): Promise<void> {
    const path = `${USERS_COL}/${userId}/${RECURRING_BILLS_SUBCOL}/${billId}`;
    try {
      await deleteDoc(doc(db, USERS_COL, userId, RECURRING_BILLS_SUBCOL, billId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

/**
 * Explicitly triggered one-time starter seeding (capped at exactly 10 documents:
 * 6 categories + 4 sample transactions) so the user can explore immediately without
 * ever triggering automatic mount-time writes.
 */
export async function seedStarterWorkspaceInFirestore(
  userId: string,
  targetMonth: MonthKey
): Promise<void> {
  const path = `${USERS_COL}/${userId}`;
  try {
    const batch = writeBatch(db);

    INITIAL_CATEGORIES.forEach((cat, idx) => {
      const catRef = doc(db, USERS_COL, userId, CATEGORIES_SUBCOL, cat.id);
      batch.set(catRef, {
        id: cat.id,
        ownerId: userId,
        name: cat.name,
        icon: cat.icon,
        limit: cat.limit,
        sortOrder: idx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const sampleTxs: Array<{
      id: string;
      type: 'expense' | 'income';
      merchant: string;
      categoryId: string;
      categoryLabel: string;
      amount: number;
      day: string;
    }> = [
      {
        id: 'starter-salary',
        type: 'income',
        merchant: 'Monthly Salary',
        categoryId: 'salary',
        categoryLabel: 'Salary',
        amount: 5420,
        day: '01',
      },
      {
        id: 'starter-rent',
        type: 'expense',
        merchant: 'House Rent',
        categoryId: 'housing',
        categoryLabel: 'Housing',
        amount: 1450,
        day: '02',
      },
      {
        id: 'starter-groceries',
        type: 'expense',
        merchant: 'Fresh Mart Groceries',
        categoryId: 'groceries',
        categoryLabel: 'Groceries',
        amount: 184.5,
        day: '18',
      },
      {
        id: 'starter-dining',
        type: 'expense',
        merchant: 'City Cafe',
        categoryId: 'dining',
        categoryLabel: 'Dining',
        amount: 46,
        day: '24',
      },
    ];

    sampleTxs.forEach((tx) => {
      const date = `${targetMonth}-${tx.day}`;
      const txRef = doc(db, USERS_COL, userId, TRANSACTIONS_SUBCOL, tx.id);
      batch.set(txRef, {
        id: tx.id,
        ownerId: userId,
        type: tx.type,
        merchant: tx.merchant,
        categoryId: tx.categoryId,
        categoryLabel: tx.categoryLabel,
        amount: tx.amount,
        date,
        month: targetMonth,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const userRef = doc(db, USERS_COL, userId);
    batch.update(userRef, {
      seededSampleData: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function deleteSubcollectionInBatches(userId: string, subcol: string): Promise<void> {
  const path = `${USERS_COL}/${userId}/${subcol}`;
  const batchLimit = 400;
  const maxIterations = 30;

  try {
    for (let i = 0; i < maxIterations; i++) {
      const q = query(
        collection(db, USERS_COL, userId, subcol),
        where('ownerId', '==', userId),
        limit(batchLimit)
      );
      const snap = await getDocs(q);
      if (snap.empty) break;

      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();

      if (snap.docs.length < batchLimit) break;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Deletes all user-owned subcollections BEFORE optionally deleting the parent profile doc,
 * satisfying Firestore's parentUserExists(userId) rule on subcollection deletes.
 */
export async function deleteAllUserDataInFirestore(
  userId: string,
  deleteProfileDoc: boolean
): Promise<void> {
  await deleteSubcollectionInBatches(userId, TRANSACTIONS_SUBCOL);
  await deleteSubcollectionInBatches(userId, CATEGORIES_SUBCOL);
  await deleteSubcollectionInBatches(userId, RECURRING_BILLS_SUBCOL);

  if (deleteProfileDoc) {
    const path = `${USERS_COL}/${userId}`;
    try {
      await deleteDoc(doc(db, USERS_COL, userId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}
