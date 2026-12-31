import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  FolderPlus,
  Loader2,
  Mic,
  RotateCcw,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import { auth } from '../config/firebase';
import { useFinance } from '../context/FinanceContext';
import { useNotchAlert } from '../context/NotificationContext';
import { INCOME_SOURCES } from '../data/seedData';
import {
  ALLOWED_BUDGET_ICONS,
  ALLOWED_PAYMENT_METHODS,
  assertValidDate,
  filterNumericDraft,
  isAllowedNumericKey,
  parseStrictAmount,
  parseStrictDueDay,
  PAYMENT_METHOD_META,
  sanitizeSafeText,
  VALIDATION_LIMITS,
} from '../domain/validation';
import { useLiveVoice, VOICE_LANGUAGE_OPTIONS, VoiceLanguage } from '../hooks/useLiveVoice';
import {
  BudgetIconName,
  PaymentMethod,
  RoutePath,
  TransactionType,
} from '../types/finance';
import { formatCurrency, getCurrencySymbol, getTodayIso } from '../utils/format';
import { getLastNMonthKeys, retrieveFinancialContext } from '../utils/financeRag';
import { CategoryIcon } from './CategoryIcon';

interface OverviewVoiceHubProps {
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
  hideMobileFab?: boolean;
}

interface DraftEntry {
  type: TransactionType;
  amount: string;
  merchant: string;
  categoryId: string;
  paymentMethod: PaymentMethod | '';
  date: string;
  note: string;
  unmatched: boolean;
  suggestedCategoryName: string;
  suggestedCategoryIcon: BudgetIconName;
  createSuggestedCategory: boolean;
}

interface DraftCategory {
  name: string;
  limit: string;
  icon: BudgetIconName;
}

interface DraftBudgetUpdate {
  categoryId: string;
  categoryName: string;
  currentLimit: number;
  newLimit: string;
}

interface DraftRecurringBill {
  type: TransactionType;
  name: string;
  amount: string;
  dueDay: string;
  categoryId: string;
  paymentMethod: PaymentMethod | '';
  unmatched: boolean;
  suggestedCategoryName: string;
  suggestedCategoryIcon: BudgetIconName;
  createSuggestedCategory: boolean;
}

type HubResult =
  | { kind: 'none' }
  | { kind: 'confirm_entry'; draft: DraftEntry }
  | { kind: 'confirm_category'; draft: DraftCategory }
  | { kind: 'confirm_budget_update'; draft: DraftBudgetUpdate }
  | { kind: 'confirm_bill'; draft: DraftRecurringBill }
  | { kind: 'ai_answer'; question: string; answer: string; streaming: boolean };

const ROUTE_LABELS: Record<string, string> = {
  overview: 'Overview',
  transactions: 'Transactions',
  budgets: 'Budgets & bills',
  statement: 'Statement',
  profile: 'Profile',
  assistant: 'Chat',
};

const GENERAL_FALLBACK_ID = 'general';

const FIELD_LABEL_CLS = 'font-body text-[12px] text-on-surface-variant';
const INPUT_CLS =
  'w-full px-3 py-2.5 rounded-lg bg-surface-container-low/60 border border-outline-variant text-body-sm text-on-surface focus:bg-surface-container-lowest focus:border-primary focus:outline-none transition-colors disabled:opacity-50';
const SECONDARY_BTN_CLS =
  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-body text-label-sm transition-colors cursor-pointer disabled:opacity-50';

function getExamplesForLanguage(lang: VoiceLanguage): string[] {
  if (lang === 'gu-IN') {
    return [
      'પેટ્રોલ 500 રૂપિયા UPI થી',
      'નવી કેટેગરી મુસાફરી 5000',
      'પેટ્રોલ બજેટ 3000 કરો',
      'આ મહિને કેટલો ખર્ચ થયો?',
    ];
  }
  if (lang === 'hi-IN') {
    return [
      'पेट्रोल के 500 रुपये UPI से',
      'नई कैटेगरी सफर 5000',
      'ग्रोसरी बजट 8000 करो',
      'इस महीने कितना खर्च हुआ?',
    ];
  }
  return [
    'Fuel 500 via UPI',
    'New category Travel 5000',
    'Rent 12000 due on 5th',
    'How much did I spend?',
  ];
}

function renderFormattedInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={idx} className="font-semibold text-on-surface tabular-nums">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    )
  );
}

export function OverviewVoiceHub({ onNavigate, hideMobileFab = false }: OverviewVoiceHubProps) {
  const {
    categories,
    transactions,
    selectedMonth,
    currency,
    profile,
    addTransaction,
    addCategory,
    updateCategoryLimit,
    addRecurringBill,
  } = useFinance();
  const { showAlert } = useNotchAlert();

  const [open, setOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<HubResult>({ kind: 'none' });
  const [lastSpoken, setLastSpoken] = useState('');

  const symbol = getCurrencySymbol(currency);

  const existingGeneralCategory = useMemo(
    () =>
      categories.find((c) =>
        /^(general|other|others|misc|miscellaneous|uncategorized)$/i.test(c.name.trim())
      ) ?? null,
    [categories]
  );

  const expenseSelectOptions = useMemo(() => {
    const mapped = categories.map((c) => ({ id: c.id, label: c.name }));
    if (!mapped.some((o) => o.id === GENERAL_FALLBACK_ID)) {
      mapped.push({ id: GENERAL_FALLBACK_ID, label: 'General' });
    }
    return mapped;
  }, [categories]);

  const askQuickQuestion = useCallback(
    async (question: string, idToken: string) => {
      setResult({ kind: 'ai_answer', question, answer: '', streaming: true });

      const retrieval = retrieveFinancialContext({
        question,
        transactions,
        categories,
        currency,
        selectedMonth,
        loadedMonths: getLastNMonthKeys(selectedMonth, 1),
        monthlyIncomeGoal: profile?.monthlyIncomeGoal,
      });

      const compactContext = {
        ...retrieval.context,
        matchedTransactions: retrieval.context.matchedTransactions.map(
          ({ id: _id, ...rest }) => rest
        ),
      };

      const res = await fetch('/api/finance-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          question,
          history: [],
          context: compactContext,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || contentType.includes('application/json')) {
        const data = (await res.json().catch(() => ({}))) as { answer?: string; error?: string };
        if (!res.ok || !data.answer) {
          throw new Error(data.error || 'Could not answer right now. Please try again.');
        }
        setResult({ kind: 'ai_answer', question, answer: data.answer, streaming: false });
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error('Could not read the answer. Please try again.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let streamError = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const cleaned = line.trim();
          if (!cleaned) continue;
          try {
            const event = JSON.parse(cleaned) as { type?: string; text?: string; error?: string };
            if (event.type === 'delta' && event.text) {
              accumulated += event.text;
              setResult({ kind: 'ai_answer', question, answer: accumulated, streaming: true });
            } else if (event.type === 'error' && event.error) {
              streamError = event.error;
            }
          } catch {
            // Ignore partial chunk
          }
        }
      }

      if (streamError) throw new Error(streamError);
      if (!accumulated.trim()) throw new Error('No answer was returned. Please try again.');
      setResult({ kind: 'ai_answer', question, answer: accumulated.trim(), streaming: false });
    },
    [categories, currency, profile?.monthlyIncomeGoal, selectedMonth, transactions]
  );

  const handleVoiceComplete = useCallback(
    async (spokenText: string) => {
      const cleaned = spokenText.trim();
      if (!cleaned) return;
      setLastSpoken(cleaned);
      setProcessing(true);
      setActionError(null);
      setResult({ kind: 'none' });

      try {
        const currentUser = auth.currentUser;
        if (!currentUser) {
          throw new Error('Please sign in again to use voice.');
        }
        const idToken = await currentUser.getIdToken();

        const res = await fetch('/api/parse-voice-entry', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            transcript: cleaned,
            currency,
            todayDate: getTodayIso(),
            categories: categories.map((c) => ({ id: c.id, label: c.name })),
            incomeSources: INCOME_SOURCES.map((s) => ({ id: s.id, label: s.label })),
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          action?:
            | { intent: 'navigate'; route: RoutePath }
            | { intent: 'ask_ai'; question: string }
            | {
                intent: 'create_category';
                category: { name: string; limit: number; icon: BudgetIconName };
              }
            | {
                intent: 'update_budget';
                update: { categoryId: string; limit: number };
              }
            | {
                intent: 'add_recurring_bill';
                bill: {
                  type: TransactionType;
                  name: string;
                  amount: number | null;
                  dueDay: number;
                  categoryId: string | null;
                  suggestedCategoryName: string;
                  suggestedCategoryIcon: BudgetIconName;
                  paymentMethod: PaymentMethod | null;
                };
              }
            | {
                intent: 'add_transaction';
                entry: {
                  type?: TransactionType;
                  amount?: number | null;
                  merchant?: string;
                  categoryId?: string | null;
                  suggestedCategoryName?: string;
                  suggestedCategoryIcon?: BudgetIconName;
                  paymentMethod?: PaymentMethod | null;
                  date?: string;
                  note?: string;
                };
              };
          error?: string;
        };

        if (!res.ok || !data.action) {
          throw new Error(data.error || 'Could not understand that command.');
        }

        const action = data.action;

        if (action.intent === 'navigate') {
          setOpen(false);
          setResult({ kind: 'none' });
          onNavigate(action.route);
          showAlert({
            tone: 'info',
            title: `Opened ${ROUTE_LABELS[action.route] ?? 'page'}`,
          });
          return;
        }

        if (action.intent === 'ask_ai') {
          setProcessing(false);
          await askQuickQuestion(action.question, idToken);
          return;
        }

        if (action.intent === 'create_category') {
          setResult({
            kind: 'confirm_category',
            draft: {
              name: action.category.name,
              limit: String(action.category.limit ?? 0),
              icon: action.category.icon || 'category',
            },
          });
          return;
        }

        if (action.intent === 'update_budget') {
          const target = categories.find((c) => c.id === action.update.categoryId);
          if (!target) {
            setProcessing(false);
            await askQuickQuestion(cleaned, idToken);
            return;
          }
          setResult({
            kind: 'confirm_budget_update',
            draft: {
              categoryId: target.id,
              categoryName: target.name,
              currentLimit: target.limit,
              newLimit: String(action.update.limit),
            },
          });
          return;
        }

        if (action.intent === 'add_recurring_bill') {
          const b = action.bill;
          const validIds =
            b.type === 'income'
              ? INCOME_SOURCES.map((s) => s.id)
              : categories.map((c) => c.id);
          const matched = Boolean(b.categoryId && validIds.includes(b.categoryId));
          const fallbackId =
            b.type === 'income'
              ? INCOME_SOURCES[0].id
              : existingGeneralCategory?.id ?? GENERAL_FALLBACK_ID;
          setResult({
            kind: 'confirm_bill',
            draft: {
              type: b.type,
              name: b.name,
              amount: b.amount ? String(b.amount) : '',
              dueDay: String(b.dueDay || 1),
              categoryId: matched ? b.categoryId! : fallbackId,
              paymentMethod: b.paymentMethod ?? '',
              unmatched: b.type === 'expense' && !matched,
              suggestedCategoryName: b.suggestedCategoryName || 'General',
              suggestedCategoryIcon: b.suggestedCategoryIcon || 'category',
              createSuggestedCategory: false,
            },
          });
          return;
        }

        // add_transaction — never blindly fall back to categories[0] (e.g. Petrol)
        const entry = action.entry;
        const type: TransactionType = entry.type === 'income' ? 'income' : 'expense';
        const validIds =
          type === 'income'
            ? INCOME_SOURCES.map((s) => s.id)
            : categories.map((c) => c.id);
        const matched = Boolean(entry.categoryId && validIds.includes(entry.categoryId));
        const fallbackId =
          type === 'income'
            ? INCOME_SOURCES[0].id
            : existingGeneralCategory?.id ?? GENERAL_FALLBACK_ID;

        const suggestedName = (entry.suggestedCategoryName || 'General').trim();
        const isDistinctSuggestion =
          suggestedName.length > 0 &&
          !/^(general|other|others|misc)$/i.test(suggestedName) &&
          !categories.some((c) => c.name.trim().toLowerCase() === suggestedName.toLowerCase());

        setResult({
          kind: 'confirm_entry',
          draft: {
            type,
            amount:
              typeof entry.amount === 'number' && Number.isFinite(entry.amount) && entry.amount > 0
                ? String(entry.amount)
                : '',
            merchant: entry.merchant ?? '',
            categoryId: matched ? entry.categoryId! : fallbackId,
            paymentMethod: entry.paymentMethod ?? '',
            date: entry.date || getTodayIso(),
            note: entry.note ?? '',
            unmatched: type === 'expense' && !matched,
            suggestedCategoryName: isDistinctSuggestion ? suggestedName : '',
            suggestedCategoryIcon: entry.suggestedCategoryIcon ?? 'category',
            createSuggestedCategory: false,
          },
        });
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Something went wrong. Please try again.'
        );
      } finally {
        setProcessing(false);
      }
    },
    [
      askQuickQuestion,
      categories,
      currency,
      existingGeneralCategory?.id,
      onNavigate,
      showAlert,
    ]
  );

  const handleSilenceAutoClose = useCallback(() => {
    setOpen(false);
    setProcessing(false);
    setActionError(null);
    setResult({ kind: 'none' });
    setLastSpoken('');
  }, []);

  const liveVoice = useLiveVoice({
    silenceTimeoutMs: 5000,
    onSessionComplete: (text) => {
      void handleVoiceComplete(text);
    },
    onSilenceTimeout: handleSilenceAutoClose,
  });

  const closeHub = useCallback(() => {
    liveVoice.reset();
    setOpen(false);
    setProcessing(false);
    setActionError(null);
    setResult({ kind: 'none' });
    setLastSpoken('');
  }, [liveVoice]);

  const startFreshListening = useCallback(() => {
    setActionError(null);
    setResult({ kind: 'none' });
    setLastSpoken('');
    void liveVoice.start();
  }, [liveVoice]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeHub();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, closeHub]);

  const resolveExpenseCategory = async (
    categoryId: string,
    createSuggestedCategory: boolean,
    suggestedCategoryName: string,
    suggestedCategoryIcon: BudgetIconName
  ) => {
    if (createSuggestedCategory && suggestedCategoryName) {
      const created = await addCategory(suggestedCategoryName, 0, suggestedCategoryIcon);
      return { id: created.id, label: created.name };
    }
    const chosen = expenseSelectOptions.find((o) => o.id === categoryId);
    return { id: chosen?.id ?? GENERAL_FALLBACK_ID, label: chosen?.label ?? 'General' };
  };

  const handleSaveEntry = async (e: FormEvent) => {
    e.preventDefault();
    if (result.kind !== 'confirm_entry') return;
    const draft = result.draft;
    setActionError(null);

    let parsedAmount: number;
    let cleanMerchant: string;
    let cleanDate: string;
    let cleanNote = '';

    try {
      parsedAmount = parseStrictAmount(draft.amount, { allowZero: false, label: 'Amount' });
      cleanMerchant = sanitizeSafeText(
        draft.merchant,
        draft.type === 'income' ? 'Source name' : 'Merchant name',
        { required: true, minLen: 2, maxLen: VALIDATION_LIMITS.MERCHANT_MAX }
      );
      cleanDate = assertValidDate(draft.date).date;
      if (draft.note.trim()) {
        cleanNote = sanitizeSafeText(draft.note, 'Note', { maxLen: VALIDATION_LIMITS.NOTE_MAX });
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Please check the entry fields.');
      return;
    }

    setSaving(true);
    try {
      const category =
        draft.type === 'income'
          ? (() => {
              const chosen =
                INCOME_SOURCES.find((s) => s.id === draft.categoryId) ?? INCOME_SOURCES[0];
              return { id: chosen.id, label: chosen.label };
            })()
          : await resolveExpenseCategory(
              draft.categoryId,
              draft.createSuggestedCategory,
              draft.suggestedCategoryName,
              draft.suggestedCategoryIcon
            );

      await addTransaction({
        type: draft.type,
        merchant: cleanMerchant,
        categoryId: category.id,
        categoryLabel: category.label,
        amount: parsedAmount,
        date: cleanDate,
        paymentMethod: draft.paymentMethod || undefined,
        note: cleanNote || undefined,
      });
      closeHub();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (result.kind !== 'confirm_category') return;
    setActionError(null);

    let cleanName: string;
    let parsedLimit: number;
    try {
      cleanName = sanitizeSafeText(result.draft.name, 'Category name', {
        required: true,
        minLen: 2,
        maxLen: VALIDATION_LIMITS.CATEGORY_NAME_MAX,
      });
      parsedLimit = result.draft.limit.trim()
        ? parseStrictAmount(result.draft.limit, { allowZero: true, label: 'Monthly limit' })
        : 0;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Please check category details.');
      return;
    }

    setSaving(true);
    try {
      await addCategory(cleanName, parsedLimit, result.draft.icon);
      closeHub();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not create category.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBudgetUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (result.kind !== 'confirm_budget_update') return;
    setActionError(null);

    let parsedLimit: number;
    try {
      parsedLimit = parseStrictAmount(result.draft.newLimit, {
        allowZero: true,
        label: 'Budget limit',
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Enter a valid budget limit.');
      return;
    }

    setSaving(true);
    try {
      await updateCategoryLimit(result.draft.categoryId, parsedLimit);
      closeHub();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update budget.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBill = async (e: FormEvent) => {
    e.preventDefault();
    if (result.kind !== 'confirm_bill') return;
    const draft = result.draft;
    setActionError(null);

    let cleanName: string;
    let parsedAmount: number;
    let validDueDay: number;
    try {
      cleanName = sanitizeSafeText(draft.name, 'Bill name', {
        required: true,
        minLen: 2,
        maxLen: VALIDATION_LIMITS.BILL_NAME_MAX,
      });
      parsedAmount = parseStrictAmount(draft.amount, { allowZero: false, label: 'Amount' });
      validDueDay = parseStrictDueDay(draft.dueDay);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Please check the bill details.');
      return;
    }

    setSaving(true);
    try {
      const category =
        draft.type === 'income'
          ? (() => {
              const chosen =
                INCOME_SOURCES.find((s) => s.id === draft.categoryId) ?? INCOME_SOURCES[0];
              return { id: chosen.id, label: chosen.label };
            })()
          : await resolveExpenseCategory(
              draft.categoryId,
              draft.createSuggestedCategory,
              draft.suggestedCategoryName,
              draft.suggestedCategoryIcon
            );

      await addRecurringBill({
        type: draft.type,
        name: cleanName,
        categoryId: category.id,
        categoryLabel: category.label,
        amount: parsedAmount,
        dueDay: validDueDay,
        paymentMethod: draft.paymentMethod || undefined,
      });
      closeHub();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not add recurring bill.');
    } finally {
      setSaving(false);
    }
  };

  const hasSpokenWords = Boolean(liveVoice.transcript.trim() || liveVoice.interimTranscript.trim());
  const orbScaleOuter = liveVoice.isListening ? 1 + liveVoice.audioLevel * 0.44 : 1;
  const orbScaleMid = liveVoice.isListening ? 1 + liveVoice.audioLevel * 0.24 : 1;

  const statusText = processing
    ? 'Understanding…'
    : liveVoice.isConnecting
    ? 'Starting mic…'
    : liveVoice.isListening
    ? hasSpokenWords
      ? liveVoice.silenceRemainingSec !== null && liveVoice.silenceRemainingSec <= 3
        ? `Done in ${liveVoice.silenceRemainingSec}s`
        : 'Listening…'
      : liveVoice.silenceRemainingSec !== null && liveVoice.silenceRemainingSec <= 3
      ? `Closing in ${liveVoice.silenceRemainingSec}s`
      : 'Speak now'
    : 'Tap mic to speak';

  return (
    <>
      {/* Single Floating Voice Action on Overview */}
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          startFreshListening();
        }}
        aria-label="Open live voice agent"
        className={`${
          hideMobileFab ? 'hidden lg:inline-flex' : 'inline-flex'
        } print-hide fixed right-4 bottom-20 lg:right-6 lg:bottom-6 z-40 items-center justify-center gap-2 h-11 w-11 lg:w-auto lg:px-4 rounded-full bg-primary text-on-primary shadow-[0_8px_24px_rgba(0,55,176,0.26)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.48)] hover:bg-primary-container transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 cursor-pointer`}
      >
        <Mic className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
        <span className="hidden lg:inline font-body text-label-sm whitespace-nowrap">Voice</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end lg:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Live voice agent"
        >
          <div
            className="absolute inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-[2px]"
            onClick={closeHub}
            aria-hidden="true"
          />

          <div className="relative w-full lg:max-w-[400px] max-h-[90dvh] overflow-y-auto rounded-t-2xl lg:rounded-xl bg-surface-container-lowest border border-outline-variant shadow-[0_20px_50px_rgba(0,0,0,0.22)] p-5 flex flex-col gap-4">
            {/* Mobile drag handle */}
            <div
              className="lg:hidden w-9 h-1 rounded-full bg-outline-variant/80 mx-auto -mt-1.5"
              aria-hidden="true"
            />

            {/* Minimal Header */}
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-headline text-[17px] font-semibold tracking-tight text-on-surface">
                Voice
              </h2>
              <button
                type="button"
                onClick={closeHub}
                aria-label="Close"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Clean Listening Stage */}
            {result.kind === 'none' && (
              <div className="flex flex-col items-center text-center gap-5 pt-1 pb-2">
                {/* Audio-Reactive Orb */}
                <div className="relative flex items-center justify-center w-32 h-32">
                  <div
                    className={`absolute inset-0 rounded-full transition-transform duration-100 ease-out ${
                      liveVoice.isListening
                        ? 'bg-primary/10 dark:bg-primary/20'
                        : 'bg-surface-container-low'
                    }`}
                    style={{ transform: `scale(${orbScaleOuter})` }}
                    aria-hidden="true"
                  />
                  <div
                    className={`absolute inset-4 rounded-full transition-transform duration-100 ease-out ${
                      liveVoice.isListening
                        ? 'bg-primary/20 dark:bg-primary/30'
                        : 'bg-surface-container'
                    }`}
                    style={{ transform: `scale(${orbScaleMid})` }}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    disabled={processing || liveVoice.isConnecting}
                    onClick={() => {
                      if (liveVoice.isListening) {
                        liveVoice.stop();
                      } else {
                        startFreshListening();
                      }
                    }}
                    aria-label={liveVoice.isListening ? 'Stop listening' : 'Start live voice'}
                    className={`relative z-10 inline-flex items-center justify-center w-16 h-16 rounded-full shadow-lg transition-all duration-150 cursor-pointer active:scale-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                      liveVoice.isListening
                        ? 'bg-error text-on-primary'
                        : 'bg-primary text-on-primary hover:bg-primary-container'
                    }`}
                  >
                    {liveVoice.isConnecting || processing ? (
                      <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                    ) : liveVoice.isListening ? (
                      <Square className="w-5 h-5 fill-current" aria-hidden="true" />
                    ) : (
                      <Mic className="w-7 h-7" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Single Calm Status Line */}
                <div className="flex flex-col items-center gap-2 min-h-[34px]">
                  <p
                    aria-live="polite"
                    className="font-body text-title-md text-on-surface tracking-tight"
                  >
                    {statusText}
                  </p>
                  {liveVoice.isListening &&
                    liveVoice.silenceRemainingSec !== null &&
                    liveVoice.silenceRemainingSec <= 3 && (
                      <div className="w-24 h-1 rounded-full bg-surface-container overflow-hidden">
                        <div
                          className="h-full bg-primary transition-all duration-200"
                          style={{
                            width: `${Math.min(100, (liveVoice.silenceRemainingSec / 5) * 100)}%`,
                          }}
                        />
                      </div>
                    )}
                </div>

                {/* Live Transcript */}
                {(hasSpokenWords || lastSpoken) && (
                  <p className="w-full px-2 font-body text-body-md text-on-surface leading-relaxed">
                    {hasSpokenWords ? (
                      <>
                        {liveVoice.transcript && <span>{liveVoice.transcript} </span>}
                        {liveVoice.interimTranscript && (
                          <span className="text-on-surface-variant">
                            {liveVoice.interimTranscript}
                          </span>
                        )}
                      </>
                    ) : (
                      lastSpoken
                    )}
                  </p>
                )}

                {/* Compact Language Switcher */}
                <div
                  className="inline-flex items-center gap-0.5 p-1 rounded-full bg-surface-container-low border border-outline-variant/80"
                  role="group"
                  aria-label="Voice language"
                >
                  {VOICE_LANGUAGE_OPTIONS.map((opt) => {
                    const active = liveVoice.language === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        disabled={liveVoice.isListening || liveVoice.isConnecting || processing}
                        onClick={() => liveVoice.setLanguage(opt.code)}
                        aria-pressed={active}
                        title={opt.label}
                        className={`px-3 py-1 rounded-full font-body text-[12px] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                          active
                            ? 'bg-surface-container-lowest text-primary font-semibold shadow-sm'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {/* Light Quick-Try Chips */}
                {!hasSpokenWords && !processing && !actionError && !liveVoice.error && (
                  <div className="w-full pt-2 flex flex-wrap justify-center gap-2">
                    {getExamplesForLanguage(liveVoice.language).map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        disabled={processing}
                        onClick={() => {
                          liveVoice.reset();
                          void handleVoiceComplete(sample);
                        }}
                        className="px-3 py-1.5 rounded-full border border-outline-variant/80 bg-surface-container-lowest text-on-surface-variant hover:text-primary hover:border-primary/40 font-body text-[12px] transition-colors cursor-pointer"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Confirm Transaction */}
            {result.kind === 'confirm_entry' && (
              <form onSubmit={handleSaveEntry} noValidate className="flex flex-col gap-3.5">
                {lastSpoken && (
                  <p className="font-body text-[12px] text-on-surface-variant truncate">
                    “{lastSpoken}”
                  </p>
                )}

                <div className="inline-flex self-start p-0.5 rounded-full bg-surface-container-low border border-outline-variant/80">
                  {(['expense', 'income'] as TransactionType[]).map((t) => {
                    const active = result.draft.type === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          const nextId =
                            t === 'income'
                              ? INCOME_SOURCES[0].id
                              : existingGeneralCategory?.id ?? GENERAL_FALLBACK_ID;
                          setResult({
                            kind: 'confirm_entry',
                            draft: {
                              ...result.draft,
                              type: t,
                              categoryId: nextId,
                              createSuggestedCategory: false,
                            },
                          });
                        }}
                        className={`px-3.5 py-1 rounded-full font-body text-label-sm cursor-pointer transition-colors ${
                          active
                            ? t === 'income'
                              ? 'bg-success text-on-primary'
                              : 'bg-primary text-on-primary'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {t === 'income' ? 'Income' : 'Expense'}
                      </button>
                    );
                  })}
                </div>

                {result.draft.unmatched && (
                  <div className="rounded-xl bg-surface-container-low border border-outline-variant/80 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-body text-[12px] text-on-surface-variant">
                      Assigned to <strong className="text-on-surface">General</strong>
                    </span>
                    {result.draft.suggestedCategoryName && (
                      <button
                        type="button"
                        onClick={() =>
                          setResult({
                            kind: 'confirm_entry',
                            draft: {
                              ...result.draft,
                              createSuggestedCategory: !result.draft.createSuggestedCategory,
                            },
                          })
                        }
                        aria-pressed={result.draft.createSuggestedCategory}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-body text-[12px] transition-colors cursor-pointer ${
                          result.draft.createSuggestedCategory
                            ? 'border-primary bg-primary-95 text-primary font-medium'
                            : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary/40'
                        }`}
                      >
                        {result.draft.createSuggestedCategory ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>Create “{result.draft.suggestedCategoryName}”</span>
                      </button>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className={FIELD_LABEL_CLS}>Amount ({symbol})</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={12}
                      value={result.draft.amount}
                      onKeyDown={(e) => {
                        if (
                          !isAllowedNumericKey(e.key, result.draft.amount, {
                            allowDecimal: true,
                            ctrlOrMeta: e.ctrlKey || e.metaKey || e.altKey,
                          })
                        ) {
                          e.preventDefault();
                          setActionError('Amount accepts numbers only.');
                        }
                      }}
                      onChange={(e) => {
                        const filtered = filterNumericDraft(e.target.value, {
                          allowDecimal: true,
                          maxDecimals: 2,
                          maxIntegerDigits: 9,
                          label: 'Amount',
                        });
                        setActionError(filtered.error ?? null);
                        setResult({
                          kind: 'confirm_entry',
                          draft: { ...result.draft, amount: filtered.value },
                        });
                      }}
                      className={`${INPUT_CLS} tabular-nums font-medium`}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className={FIELD_LABEL_CLS}>Date</span>
                    <input
                      type="date"
                      min="2000-01-01"
                      max="2100-12-31"
                      value={result.draft.date}
                      onChange={(e) =>
                        setResult({
                          kind: 'confirm_entry',
                          draft: { ...result.draft, date: e.target.value },
                        })
                      }
                      className={`${INPUT_CLS} tabular-nums`}
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className={FIELD_LABEL_CLS}>
                    {result.draft.type === 'income' ? 'Source' : 'Item / Merchant'}
                  </span>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.MERCHANT_MAX}
                    value={result.draft.merchant}
                    onChange={(e) =>
                      setResult({
                        kind: 'confirm_entry',
                        draft: { ...result.draft, merchant: e.target.value },
                      })
                    }
                    className={INPUT_CLS}
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className={FIELD_LABEL_CLS}>
                      {result.draft.type === 'income' ? 'Source type' : 'Category'}
                    </span>
                    <select
                      disabled={result.draft.createSuggestedCategory}
                      value={result.draft.categoryId}
                      onChange={(e) =>
                        setResult({
                          kind: 'confirm_entry',
                          draft: { ...result.draft, categoryId: e.target.value },
                        })
                      }
                      className={INPUT_CLS}
                    >
                      {(result.draft.type === 'income'
                        ? INCOME_SOURCES.map((s) => ({ id: s.id, label: s.label }))
                        : expenseSelectOptions
                      ).map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className={FIELD_LABEL_CLS}>Payment</span>
                    <select
                      value={result.draft.paymentMethod}
                      onChange={(e) =>
                        setResult({
                          kind: 'confirm_entry',
                          draft: {
                            ...result.draft,
                            paymentMethod: e.target.value as PaymentMethod | '',
                          },
                        })
                      }
                      className={INPUT_CLS}
                    >
                      <option value="">None</option>
                      {ALLOWED_PAYMENT_METHODS.map((pm) => (
                        <option key={pm} value={pm}>
                          {PAYMENT_METHOD_META[pm].label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className={FIELD_LABEL_CLS}>Note (optional)</span>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.NOTE_MAX}
                    value={result.draft.note}
                    onChange={(e) =>
                      setResult({
                        kind: 'confirm_entry',
                        draft: { ...result.draft, note: e.target.value },
                      })
                    }
                    className={INPUT_CLS}
                  />
                </label>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant/60">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={startFreshListening}
                    className={SECONDARY_BTN_CLS}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className={`px-5 py-2.5 rounded-lg font-body text-label-lg text-on-primary cursor-pointer disabled:opacity-60 transition-colors ${
                      result.draft.type === 'income'
                        ? 'bg-success hover:opacity-90'
                        : 'bg-primary hover:bg-primary-container'
                    }`}
                  >
                    {saving
                      ? 'Saving…'
                      : result.draft.createSuggestedCategory
                      ? 'Create & save'
                      : 'Save'}
                  </button>
                </div>
              </form>
            )}

            {/* Confirm New Category */}
            {result.kind === 'confirm_category' && (
              <form onSubmit={handleSaveCategory} noValidate className="flex flex-col gap-3.5">
                <div className="flex items-center gap-2 text-primary">
                  <FolderPlus className="w-4 h-4" aria-hidden="true" />
                  <span className="font-body text-label-lg">New category</span>
                </div>

                <label className="flex flex-col gap-1">
                  <span className={FIELD_LABEL_CLS}>Name</span>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.CATEGORY_NAME_MAX}
                    value={result.draft.name}
                    onChange={(e) =>
                      setResult({
                        kind: 'confirm_category',
                        draft: { ...result.draft, name: e.target.value },
                      })
                    }
                    className={INPUT_CLS}
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className={FIELD_LABEL_CLS}>Monthly limit ({symbol})</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={12}
                    value={result.draft.limit}
                    onKeyDown={(e) => {
                      if (
                        !isAllowedNumericKey(e.key, result.draft.limit, {
                          allowDecimal: true,
                          ctrlOrMeta: e.ctrlKey || e.metaKey || e.altKey,
                        })
                      ) {
                        e.preventDefault();
                        setActionError('Monthly limit accepts numbers only.');
                      }
                    }}
                    onChange={(e) => {
                      const filtered = filterNumericDraft(e.target.value, {
                        allowDecimal: true,
                        maxDecimals: 2,
                        maxIntegerDigits: 9,
                        label: 'Monthly limit',
                      });
                      setActionError(filtered.error ?? null);
                      setResult({
                        kind: 'confirm_category',
                        draft: { ...result.draft, limit: filtered.value },
                      });
                    }}
                    className={`${INPUT_CLS} tabular-nums`}
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <span className={FIELD_LABEL_CLS}>Icon</span>
                  <div className="grid grid-cols-6 gap-1.5">
                    {ALLOWED_BUDGET_ICONS.map((icon) => {
                      const active = result.draft.icon === icon;
                      return (
                        <button
                          key={icon}
                          type="button"
                          onClick={() =>
                            setResult({
                              kind: 'confirm_category',
                              draft: { ...result.draft, icon },
                            })
                          }
                          aria-pressed={active}
                          className={`inline-flex items-center justify-center h-9 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'border-primary bg-primary-95 text-primary'
                              : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          <CategoryIcon name={icon} className="w-4 h-4" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant/60">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={startFreshListening}
                    className={SECONDARY_BTN_CLS}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-lg bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Creating…' : 'Create'}
                  </button>
                </div>
              </form>
            )}

            {/* Confirm Budget Limit Update */}
            {result.kind === 'confirm_budget_update' && (
              <form onSubmit={handleSaveBudgetUpdate} noValidate className="flex flex-col gap-3.5">
                <div className="flex items-center gap-2 text-primary">
                  <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                  <span className="font-body text-label-lg">
                    {result.draft.categoryName} budget
                  </span>
                </div>

                <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  Current: {formatCurrency(result.draft.currentLimit, true, currency)}
                </p>

                <label className="flex flex-col gap-1">
                  <span className={FIELD_LABEL_CLS}>New limit ({symbol})</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={12}
                    value={result.draft.newLimit}
                    onKeyDown={(e) => {
                      if (
                        !isAllowedNumericKey(e.key, result.draft.newLimit, {
                          allowDecimal: true,
                          ctrlOrMeta: e.ctrlKey || e.metaKey || e.altKey,
                        })
                      ) {
                        e.preventDefault();
                        setActionError('Budget limit accepts numbers only.');
                      }
                    }}
                    onChange={(e) => {
                      const filtered = filterNumericDraft(e.target.value, {
                        allowDecimal: true,
                        maxDecimals: 2,
                        maxIntegerDigits: 9,
                        label: 'Budget limit',
                      });
                      setActionError(filtered.error ?? null);
                      setResult({
                        kind: 'confirm_budget_update',
                        draft: { ...result.draft, newLimit: filtered.value },
                      });
                    }}
                    className={`${INPUT_CLS} tabular-nums font-medium`}
                  />
                </label>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant/60">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={startFreshListening}
                    className={SECONDARY_BTN_CLS}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-lg bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Updating…' : 'Update'}
                  </button>
                </div>
              </form>
            )}

            {/* Confirm Recurring Monthly Bill */}
            {result.kind === 'confirm_bill' && (
              <form onSubmit={handleSaveBill} noValidate className="flex flex-col gap-3.5">
                <div className="flex items-center gap-2 text-primary">
                  <CalendarClock className="w-4 h-4" aria-hidden="true" />
                  <span className="font-body text-label-lg">Monthly recurring</span>
                </div>

                <label className="flex flex-col gap-1">
                  <span className={FIELD_LABEL_CLS}>Name</span>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.BILL_NAME_MAX}
                    value={result.draft.name}
                    onChange={(e) =>
                      setResult({
                        kind: 'confirm_bill',
                        draft: { ...result.draft, name: e.target.value },
                      })
                    }
                    className={INPUT_CLS}
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className={FIELD_LABEL_CLS}>Amount ({symbol})</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={12}
                      value={result.draft.amount}
                      onKeyDown={(e) => {
                        if (
                          !isAllowedNumericKey(e.key, result.draft.amount, {
                            allowDecimal: true,
                            ctrlOrMeta: e.ctrlKey || e.metaKey || e.altKey,
                          })
                        ) {
                          e.preventDefault();
                          setActionError('Amount accepts numbers only.');
                        }
                      }}
                      onChange={(e) => {
                        const filtered = filterNumericDraft(e.target.value, {
                          allowDecimal: true,
                          maxDecimals: 2,
                          maxIntegerDigits: 9,
                          label: 'Amount',
                        });
                        setActionError(filtered.error ?? null);
                        setResult({
                          kind: 'confirm_bill',
                          draft: { ...result.draft, amount: filtered.value },
                        });
                      }}
                      className={`${INPUT_CLS} tabular-nums`}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className={FIELD_LABEL_CLS}>Due day (1–31)</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={2}
                      value={result.draft.dueDay}
                      onKeyDown={(e) => {
                        if (
                          !isAllowedNumericKey(e.key, result.draft.dueDay, {
                            allowDecimal: false,
                            ctrlOrMeta: e.ctrlKey || e.metaKey || e.altKey,
                          })
                        ) {
                          e.preventDefault();
                          setActionError('Due day accepts whole numbers only (1–31).');
                        }
                      }}
                      onChange={(e) => {
                        const filtered = filterNumericDraft(e.target.value, {
                          allowDecimal: false,
                          maxIntegerDigits: 2,
                          label: 'Due day',
                        });
                        setActionError(filtered.error ?? null);
                        setResult({
                          kind: 'confirm_bill',
                          draft: { ...result.draft, dueDay: filtered.value },
                        });
                      }}
                      className={`${INPUT_CLS} tabular-nums`}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className={FIELD_LABEL_CLS}>Category</span>
                    <select
                      value={result.draft.categoryId}
                      onChange={(e) =>
                        setResult({
                          kind: 'confirm_bill',
                          draft: { ...result.draft, categoryId: e.target.value },
                        })
                      }
                      className={INPUT_CLS}
                    >
                      {(result.draft.type === 'income'
                        ? INCOME_SOURCES.map((s) => ({ id: s.id, label: s.label }))
                        : expenseSelectOptions
                      ).map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className={FIELD_LABEL_CLS}>Payment</span>
                    <select
                      value={result.draft.paymentMethod}
                      onChange={(e) =>
                        setResult({
                          kind: 'confirm_bill',
                          draft: {
                            ...result.draft,
                            paymentMethod: e.target.value as PaymentMethod | '',
                          },
                        })
                      }
                      className={INPUT_CLS}
                    >
                      <option value="">None</option>
                      {ALLOWED_PAYMENT_METHODS.map((pm) => (
                        <option key={pm} value={pm}>
                          {PAYMENT_METHOD_META[pm].label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant/60">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={startFreshListening}
                    className={SECONDARY_BTN_CLS}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-lg bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Adding…' : 'Add bill'}
                  </button>
                </div>
              </form>
            )}

            {/* Quick Voice AI Answer */}
            {result.kind === 'ai_answer' && (
              <div className="flex flex-col gap-3">
                <p className="font-body text-[12px] text-on-surface-variant">
                  “{result.question}”
                </p>
                <div className="rounded-xl bg-surface-container-low/70 p-4 font-body text-body-sm text-on-surface whitespace-pre-wrap leading-relaxed tabular-nums">
                  {result.answer ? renderFormattedInline(result.answer) : 'Thinking…'}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={startFreshListening}
                    className={SECONDARY_BTN_CLS}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ask again</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeHub();
                      onNavigate('assistant');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container cursor-pointer"
                  >
                    <span>Open Chat</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {(actionError || liveVoice.error) && (
              <p role="alert" className="font-body text-[12px] text-error text-center">
                {actionError || liveVoice.error}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
