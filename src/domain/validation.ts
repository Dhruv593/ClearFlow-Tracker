import { BudgetIconName, CurrencyCode, PaymentMethod } from '../types/finance';

/**
 * Validation constants synchronized verbatim with `firebase-blueprint.json`
 * and `firestore.rules` to guarantee strict payload compliance before any DB write.
 */
export const VALIDATION_LIMITS = {
  UID_MAX: 128,
  ID_MAX: 64,
  DISPLAY_NAME_MIN: 2,
  DISPLAY_NAME_MAX: 120,
  EMAIL_MIN: 3,
  EMAIL_MAX: 254,
  PHOTO_URL_MAX: 512,
  PHONE_MAX: 20,
  COUNTRY_MAX: 64,
  OCCUPATION_MAX: 80,
  BIO_MAX: 200,
  CATEGORY_NAME_MAX: 48,
  BILL_NAME_MAX: 80,
  MERCHANT_MAX: 120,
  NOTE_MAX: 240,
  MAX_AMOUNT: 100_000_000,
  MAX_INCOME_GOAL: 100_000_000,
  MAX_SORT_ORDER: 1000,
  MIN_DUE_DAY: 1,
  MAX_DUE_DAY: 31,
  MIN_YEAR: 2000,
  MAX_YEAR: 2100,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  EMAIL_PATTERN: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  PHONE_PATTERN: /^\+?[0-9\s\-().]{7,20}$/,
  HTTPS_URL_PATTERN: /^https:\/\/[^\s<>"]+$/i,
  DATE_PATTERN: /^(20\d{2}|2100)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
  MONTH_PATTERN: /^(20\d{2}|2100)-(0[1-9]|1[0-2])$/,
  UNSAFE_CHARS_PATTERN: /[<>]/,
  CONTROL_CHARS_PATTERN: /[\u0000-\u001F\u007F]/g,
} as const;

export const ALLOWED_BUDGET_ICONS: readonly BudgetIconName[] = [
  'home',
  'shopping_cart',
  'restaurant',
  'directions_car',
  'bolt',
  'subscriptions',
  'flight',
  'favorite',
  'school',
  'local_cafe',
  'fitness_center',
  'category',
] as const;

export const ALLOWED_CURRENCIES: readonly CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP'] as const;

export const ALLOWED_PAYMENT_METHODS: readonly PaymentMethod[] = [
  'upi',
  'cash',
  'card',
  'bank',
] as const;

export const PAYMENT_METHOD_META: Record<PaymentMethod, { label: string }> = {
  upi: { label: 'UPI' },
  cash: { label: 'Cash' },
  card: { label: 'Card' },
  bank: { label: 'Bank' },
};

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string; locale: string }> = {
  INR: { symbol: '₹', label: 'INR — Indian Rupee', locale: 'en-IN' },
  USD: { symbol: '$', label: 'USD — US Dollar', locale: 'en-US' },
  EUR: { symbol: '€', label: 'EUR — Euro', locale: 'de-DE' },
  GBP: { symbol: '£', label: 'GBP — British Pound', locale: 'en-GB' },
};

export function sanitizeString(value: string, maxLen: number): string {
  return value
    .replace(VALIDATION_LIMITS.CONTROL_CHARS_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeSafeText(
  value: string,
  fieldLabel: string,
  options: { minLen?: number; maxLen: number; required?: boolean }
): string {
  const cleaned = sanitizeString(value, options.maxLen + 10);

  if (!cleaned) {
    if (options.required) {
      throw new Error(`${fieldLabel} is required.`);
    }
    return '';
  }

  if (VALIDATION_LIMITS.UNSAFE_CHARS_PATTERN.test(cleaned)) {
    throw new Error(`${fieldLabel} cannot contain "<" or ">" characters.`);
  }

  if (options.minLen && cleaned.length < options.minLen) {
    throw new Error(`${fieldLabel} must be at least ${options.minLen} characters.`);
  }

  if (cleaned.length > options.maxLen) {
    throw new Error(`${fieldLabel} cannot exceed ${options.maxLen} characters.`);
  }

  return cleaned;
}

export function sanitizeHttpsUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.replace(VALIDATION_LIMITS.CONTROL_CHARS_PATTERN, '').trim();
  if (!trimmed) return undefined;
  if (trimmed.length > VALIDATION_LIMITS.PHOTO_URL_MAX) return undefined;
  if (!VALIDATION_LIMITS.HTTPS_URL_PATTERN.test(trimmed)) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function validatePhone(raw: string): string {
  const cleaned = sanitizeString(raw, VALIDATION_LIMITS.PHONE_MAX + 5);
  if (!cleaned) return '';
  if (cleaned.length > VALIDATION_LIMITS.PHONE_MAX || !VALIDATION_LIMITS.PHONE_PATTERN.test(cleaned)) {
    throw new Error('Enter a valid phone number (7–20 digits, optional + prefix).');
  }
  return cleaned;
}

export function normalizeSafeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, VALIDATION_LIMITS.ID_MAX);

  if (cleaned.length >= 1 && VALIDATION_LIMITS.ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now().toString(36)}`.slice(0, VALIDATION_LIMITS.ID_MAX);
}

export function assertValidAmount(amount: number, allowZero = false, label = 'Amount'): number {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    throw new Error(`${label} must be a valid number.`);
  }
  const rounded = Math.round(amount * 100) / 100;
  if (!Number.isFinite(rounded)) {
    throw new Error(`${label} must be a valid number.`);
  }
  if (allowZero ? rounded < 0 : rounded <= 0) {
    throw new Error(allowZero ? `${label} cannot be negative.` : `${label} must be greater than zero.`);
  }
  if (rounded > VALIDATION_LIMITS.MAX_AMOUNT) {
    throw new Error(`${label} cannot exceed ${VALIDATION_LIMITS.MAX_AMOUNT.toLocaleString()}.`);
  }
  return rounded;
}

export function assertValidDate(isoDate: string): { date: string; month: string } {
  const trimmed = isoDate.trim();
  if (!VALIDATION_LIMITS.DATE_PATTERN.test(trimmed)) {
    throw new Error('Enter a valid date between 2000 and 2100 (YYYY-MM-DD).');
  }

  const [yStr, mStr, dStr] = trimmed.split('-');
  const year = Number(yStr);
  const monthNum = Number(mStr);
  const day = Number(dStr);
  const parsed = new Date(year, monthNum - 1, day);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== monthNum - 1 ||
    parsed.getDate() !== day
  ) {
    throw new Error('Selected calendar date does not exist.');
  }

  const month = trimmed.slice(0, 7);
  if (!VALIDATION_LIMITS.MONTH_PATTERN.test(month)) {
    throw new Error('Month must use YYYY-MM format.');
  }
  return { date: trimmed, month };
}

export function normalizeBudgetIcon(icon: string): BudgetIconName {
  if ((ALLOWED_BUDGET_ICONS as readonly string[]).includes(icon)) {
    return icon as BudgetIconName;
  }
  return 'category';
}

export function normalizeCurrency(value: unknown): CurrencyCode {
  if (typeof value === 'string' && (ALLOWED_CURRENCIES as readonly string[]).includes(value)) {
    return value as CurrencyCode;
  }
  return 'INR';
}

export function normalizePaymentMethod(value: unknown): PaymentMethod | undefined {
  if (typeof value === 'string' && (ALLOWED_PAYMENT_METHODS as readonly string[]).includes(value)) {
    return value as PaymentMethod;
  }
  return undefined;
}

export function assertValidDueDay(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('Due day must be a number between 1 and 31.');
  }
  const rounded = Math.round(value);
  if (rounded < VALIDATION_LIMITS.MIN_DUE_DAY || rounded > VALIDATION_LIMITS.MAX_DUE_DAY) {
    throw new Error('Due day must be between 1 and 31.');
  }
  return rounded;
}

