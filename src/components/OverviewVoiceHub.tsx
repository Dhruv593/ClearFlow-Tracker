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
  assertValidAmount,
  assertValidDate,
  assertValidDueDay,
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
  budgets: 'Budgets',
  statement: 'Statement',
  profile: 'Profile',
  assistant: 'Ask AI',
};

const GENERAL_FALLBACK_ID = 'general';

function getExamplesForLanguage(lang: VoiceLanguage): Array<{ label: string; sample: string }> {
  if (lang === 'gu-IN') {
    return [
      { label: 'Add entry', sample: 'ચા ના 50 રૂપિયા UPI થી' },
      { label: 'New category', sample: 'નવી કેટેગરી બનાવો ચા માટે 500' },
      { label: 'Update budget', sample: 'પેટ્રોલ નું બજેટ 3000 કરો' },
      { label: 'Ask AI', sample: 'આ મહિને કેટલો ખર્ચ થયો?' },
    ];
  }
  if (lang === 'hi-IN') {
    return [
      { label: 'Add entry', sample: 'चाय के 50 रुपये UPI से' },
      { label: 'New category', sample: 'चाय की नई कैटेगरी बनाओ 500 बजट' },
      { label: 'Update budget', sample: 'ग्रोसरी बजट 8000 करो' },
      { label: 'Ask AI', sample: 'इस महीने कितना खर्च हुआ?' },
    ];
  }
  return [
    { label: 'Add entry', sample: 'Tea 50 rupees via UPI' },
    { label: 'New category', sample: 'Create a Travel category with 5000 budget' },
    { label: 'Monthly bill', sample: 'Add monthly rent 12000 due on 5th' },
    { label: 'Ask AI', sample: 'How much did I spend this month?' },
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

export function OverviewVoiceHub({ onNavigate }: OverviewVoiceHubProps) {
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
              const snapshot = accumulated;
              setResult({ kind: 'ai_answer', question, answer: snapshot, streaming: true });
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

        // add_transaction — NEVER blindly fall back to categories[0] (e.g. Petrol)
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
          err instanceof Error ? err.message : 'Something went wrong. Please try speaking again.'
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
      if (!draft.amount.trim()) throw new Error('Enter an amount greater than zero.');
      parsedAmount = assertValidAmount(Number(draft.amount.trim()), false, 'Amount');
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
      let finalCategoryId = draft.categoryId;
      let finalCategoryLabel = 'General';

      if (draft.type === 'income') {
        const chosen =
          INCOME_SOURCES.find((s) => s.id === draft.categoryId) ?? INCOME_SOURCES[0];
        finalCategoryId = chosen.id;
        finalCategoryLabel = chosen.label;
      } else if (draft.createSuggestedCategory && draft.suggestedCategoryName) {
        const created = await addCategory(
          draft.suggestedCategoryName,
          0,
          draft.suggestedCategoryIcon
        );
        finalCategoryId = created.id;
        finalCategoryLabel = created.name;
      } else {
        const chosen = expenseSelectOptions.find((o) => o.id === draft.categoryId);
        finalCategoryId = chosen?.id ?? GENERAL_FALLBACK_ID;
        finalCategoryLabel = chosen?.label ?? 'General';
      }

      await addTransaction({
        type: draft.type,
        merchant: cleanMerchant,
        categoryId: finalCategoryId,
        categoryLabel: finalCategoryLabel,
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
      const rawLimit = result.draft.limit.trim() ? Number(result.draft.limit.trim()) : 0;
      parsedLimit = assertValidAmount(rawLimit, true, 'Monthly limit');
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
      if (!result.draft.newLimit.trim()) throw new Error('Enter a budget limit.');
      parsedLimit = assertValidAmount(Number(result.draft.newLimit.trim()), true, 'Budget limit');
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
      if (!draft.amount.trim()) throw new Error('Enter an amount greater than zero.');
      parsedAmount = assertValidAmount(Number(draft.amount.trim()), false, 'Amount');
      validDueDay = assertValidDueDay(Number(draft.dueDay));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Please check the bill details.');
      return;
    }

    setSaving(true);
    try {
      let finalCategoryId = draft.categoryId;
      let finalCategoryLabel = 'General';
      if (draft.type === 'income') {
        const chosen =
          INCOME_SOURCES.find((s) => s.id === draft.categoryId) ?? INCOME_SOURCES[0];
        finalCategoryId = chosen.id;
        finalCategoryLabel = chosen.label;
      } else if (draft.createSuggestedCategory && draft.suggestedCategoryName) {
        const created = await addCategory(
          draft.suggestedCategoryName,
          0,
          draft.suggestedCategoryIcon
        );
        finalCategoryId = created.id;
        finalCategoryLabel = created.name;
      } else {
        const chosen = expenseSelectOptions.find((o) => o.id === draft.categoryId);
        finalCategoryId = chosen?.id ?? GENERAL_FALLBACK_ID;
        finalCategoryLabel = chosen?.label ?? 'General';
      }

      await addRecurringBill({
        type: draft.type,
        name: cleanName,
        categoryId: finalCategoryId,
        categoryLabel: finalCategoryLabel,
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

  const activeLangMeta =
    VOICE_LANGUAGE_OPTIONS.find((o) => o.code === liveVoice.language) ?? VOICE_LANGUAGE_OPTIONS[0];
  const hasSpokenWords = Boolean(liveVoice.transcript.trim() || liveVoice.interimTranscript.trim());

  const orbScaleOuter = liveVoice.isListening ? 1 + liveVoice.audioLevel * 0.42 : 1;
  const orbScaleMid = liveVoice.isListening ? 1 + liveVoice.audioLevel * 0.22 : 1;

  return (
    <>
      {/* Single Floating Voice Agent Button on Overview */}
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          startFreshListening();
        }}
        aria-label="Open live voice agent"
        className="fixed right-4 bottom-20 lg:right-7 lg:bottom-7 z-40 inline-flex items-center justify-center gap-2 h-12 w-12 lg:h-12 lg:w-auto lg:px-5 rounded-full bg-primary text-on-primary shadow-[0_8px_24px_rgba(0,55,176,0.28)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] hover:bg-primary-container transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 cursor-pointer"
      >
        <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span className="hidden lg:inline font-body text-label-lg whitespace-nowrap">Voice</span>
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

          <div className="relative w-full lg:max-w-[460px] max-h-[90dvh] overflow-y-auto rounded-t-3xl lg:rounded-2xl bg-surface-container-lowest border border-outline-variant shadow-2xl p-5 sm:p-6 flex flex-col gap-5">
            {/* Mobile drag handle indicator */}
            <div className="lg:hidden w-10 h-1 rounded-full bg-outline-variant/80 mx-auto -mt-2 mb-1" aria-hidden="true" />

            {/* Top Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <h2 className="font-headline text-title-lg text-on-surface leading-tight">
                  Voice agent
                </h2>
                <span className="font-body text-[12px] text-on-surface-variant">
                  {activeLangMeta.label} · Auto-closes after 5s quiet
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div
                  className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-surface-container-low border border-outline-variant"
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
                        className={`px-2 py-1 rounded-md font-body text-[11px] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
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

                <button
                  type="button"
                  onClick={closeHub}
                  aria-label="Close voice agent"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Modern Listening Stage */}
            {result.kind === 'none' && (
              <div className="flex flex-col items-center text-center gap-4 py-2">
                {/* Audio-Reactive Voice Orb */}
                <div className="relative flex items-center justify-center w-32 h-32">
                  <div
                    className={`absolute inset-0 rounded-full transition-transform duration-100 ease-out ${
                      liveVoice.isListening
                        ? 'bg-primary/12 dark:bg-primary/20'
                        : 'bg-surface-container-low'
                    }`}
                    style={{ transform: `scale(${orbScaleOuter})` }}
                    aria-hidden="true"
                  />
                  <div
                    className={`absolute inset-3.5 rounded-full transition-transform duration-100 ease-out ${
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
                    className={`relative z-10 inline-flex items-center justify-center w-16 h-16 rounded-full shadow-lg transition-colors duration-150 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                      liveVoice.isListening
                        ? 'bg-error text-on-primary hover:opacity-90'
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

                {/* Live Status & Silence Countdown */}
                <div className="flex flex-col items-center gap-1 min-h-[42px]">
                  <p aria-live="polite" className="font-body text-label-lg text-on-surface">
                    {processing
                      ? 'Understanding…'
                      : liveVoice.isConnecting
                      ? 'Connecting microphone…'
                      : liveVoice.isListening
                      ? hasSpokenWords
                        ? liveVoice.silenceRemainingSec
                          ? `Finishing in ${liveVoice.silenceRemainingSec}s…`
                          : 'Listening… tap stop when done'
                        : liveVoice.silenceRemainingSec
                        ? `Closing in ${liveVoice.silenceRemainingSec}s if quiet…`
                        : 'Go ahead, I’m listening'
                      : 'Tap the mic to speak'}
                  </p>
                  {liveVoice.isListening && liveVoice.silenceRemainingSec !== null && (
                    <div className="w-32 h-1 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-200"
                        style={{
                          width: `${Math.min(100, (liveVoice.silenceRemainingSec / 5) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Live Transcript Surface */}
                {(hasSpokenWords || lastSpoken) && (
                  <div className="w-full rounded-xl bg-surface-container-low/80 border border-outline-variant/60 px-4 py-3 font-body text-body-md text-on-surface leading-relaxed">
                    {hasSpokenWords ? (
                      <>
                        {liveVoice.transcript && <span>{liveVoice.transcript} </span>}
                        {liveVoice.interimTranscript && (
                          <span className="text-on-surface-variant italic">
                            {liveVoice.interimTranscript}
                          </span>
                        )}
                      </>
                    ) : (
                      <span>{lastSpoken}</span>
                    )}
                  </div>
                )}

                {/* Quiet Interactive Capability Hints */}
                {!hasSpokenWords && !processing && !actionError && !liveVoice.error && (
                  <div className="w-full border-t border-outline-variant/60 pt-3 flex flex-col divide-y divide-outline-variant/40 text-left">
                    {getExamplesForLanguage(liveVoice.language).map((item) => (
                      <button
                        key={item.sample}
                        type="button"
                        disabled={processing}
                        onClick={() => {
                          liveVoice.reset();
                          void handleVoiceComplete(item.sample);
                        }}
                        className="flex items-center justify-between gap-3 py-2.5 px-1 hover:bg-surface-container-low/60 rounded-md transition-colors cursor-pointer text-left"
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="font-body text-[11px] text-on-surface-variant">
                            {item.label}
                          </span>
                          <span className="font-body text-body-sm text-on-surface truncate">
                            “{item.sample}”
                          </span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-outline shrink-0" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Confirm Transaction (with Smart Category Fallback) */}
            {result.kind === 'confirm_entry' && (
              <form onSubmit={handleSaveEntry} className="flex flex-col gap-3.5">
                {lastSpoken && (
                  <p className="font-body text-[12px] text-on-surface-variant">
                    Heard: “{lastSpoken}”
                  </p>
                )}

                <div className="inline-flex self-start p-0.5 rounded-lg bg-surface-container-low border border-outline-variant">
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
                        className={`px-3 py-1 rounded-md font-body text-label-sm cursor-pointer transition-colors ${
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
                  <div className="rounded-lg bg-surface-container-low border border-outline-variant px-3 py-2.5 flex flex-col gap-2">
                    <span className="font-body text-[12px] text-on-surface-variant">
                      No matching category found — saved under <strong>General</strong> instead of guessing.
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
                        className={`inline-flex items-center gap-2 self-start px-2.5 py-1.5 rounded-md border font-body text-[12px] transition-colors cursor-pointer ${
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
                        <span>
                          Create “{result.draft.suggestedCategoryName}” category
                        </span>
                      </button>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-body text-[12px] text-on-surface-variant">
                      Amount ({symbol})
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={result.draft.amount}
                      onChange={(e) =>
                        setResult({
                          kind: 'confirm_entry',
                          draft: { ...result.draft, amount: e.target.value },
                        })
                      }
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-body text-[12px] text-on-surface-variant">Date</span>
                    <input
                      type="date"
                      value={result.draft.date}
                      onChange={(e) =>
                        setResult({
                          kind: 'confirm_entry',
                          draft: { ...result.draft, date: e.target.value },
                        })
                      }
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface tabular-nums focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-body text-[12px] text-on-surface-variant">
                    {result.draft.type === 'income' ? 'Source' : 'Merchant'}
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
                    className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-body text-[12px] text-on-surface-variant">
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
                      className="px-2.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none disabled:opacity-50"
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
                    <span className="font-body text-[12px] text-on-surface-variant">Payment</span>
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
                      className="px-2.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none"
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
                  <span className="font-body text-[12px] text-on-surface-variant">
                    Note (optional)
                  </span>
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
                    className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={startFreshListening}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-primary font-body text-label-sm cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Speak again</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className={`px-4 py-2 rounded-lg font-body text-label-lg text-on-primary cursor-pointer disabled:opacity-60 ${
                      result.draft.type === 'income'
                        ? 'bg-success hover:opacity-90'
                        : 'bg-primary hover:bg-primary-container'
                    }`}
                  >
                    {saving
                      ? 'Saving…'
                      : result.draft.createSuggestedCategory
                      ? 'Create & save'
                      : result.draft.type === 'income'
                      ? 'Save income'
                      : 'Save expense'}
                  </button>
                </div>
              </form>
            )}

            {/* Confirm New Category */}
            {result.kind === 'confirm_category' && (
              <form onSubmit={handleSaveCategory} className="flex flex-col gap-3.5">
                <div className="flex items-center gap-2 text-primary">
                  <FolderPlus className="w-4 h-4" aria-hidden="true" />
                  <span className="font-body text-label-lg">Create new category</span>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-body text-[12px] text-on-surface-variant">
                    Category name
                  </span>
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
                    className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-body text-[12px] text-on-surface-variant">
                    Monthly budget limit ({symbol})
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={result.draft.limit}
                    onChange={(e) =>
                      setResult({
                        kind: 'confirm_category',
                        draft: { ...result.draft, limit: e.target.value },
                      })
                    }
                    className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <span className="font-body text-[12px] text-on-surface-variant">Icon</span>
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
                          className={`inline-flex items-center justify-center h-10 rounded-lg border transition-colors cursor-pointer ${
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

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={startFreshListening}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant text-on-surface-variant hover:text-primary font-body text-label-sm cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Speak again</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Creating…' : 'Create category'}
                  </button>
                </div>
              </form>
            )}

            {/* Confirm Budget Limit Update */}
            {result.kind === 'confirm_budget_update' && (
              <form onSubmit={handleSaveBudgetUpdate} className="flex flex-col gap-3.5">
                <div className="flex items-center gap-2 text-primary">
                  <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                  <span className="font-body text-label-lg">
                    Update {result.draft.categoryName} budget
                  </span>
                </div>

                <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  Current limit: {formatCurrency(result.draft.currentLimit, true, currency)}
                </p>

                <label className="flex flex-col gap-1">
                  <span className="font-body text-[12px] text-on-surface-variant">
                    New monthly limit ({symbol})
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={result.draft.newLimit}
                    onChange={(e) =>
                      setResult({
                        kind: 'confirm_budget_update',
                        draft: { ...result.draft, newLimit: e.target.value },
                      })
                    }
                    className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none"
                  />
                </label>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={startFreshListening}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant text-on-surface-variant hover:text-primary font-body text-label-sm cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Speak again</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Updating…' : 'Update budget'}
                  </button>
                </div>
              </form>
            )}

            {/* Confirm Recurring Monthly Bill */}
            {result.kind === 'confirm_bill' && (
              <form onSubmit={handleSaveBill} className="flex flex-col gap-3.5">
                <div className="flex items-center gap-2 text-primary">
                  <CalendarClock className="w-4 h-4" aria-hidden="true" />
                  <span className="font-body text-label-lg">Add recurring monthly entry</span>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-body text-[12px] text-on-surface-variant">Name</span>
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
                    className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-body text-[12px] text-on-surface-variant">
                      Amount ({symbol})
                    </span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={result.draft.amount}
                      onChange={(e) =>
                        setResult({
                          kind: 'confirm_bill',
                          draft: { ...result.draft, amount: e.target.value },
                        })
                      }
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-body text-[12px] text-on-surface-variant">
                      Due day (1–31)
                    </span>
                    <input
                      type="number"
                      min="1"
                      max="31"
                      value={result.draft.dueDay}
                      onChange={(e) =>
                        setResult({
                          kind: 'confirm_bill',
                          draft: { ...result.draft, dueDay: e.target.value },
                        })
                      }
                      className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-body text-[12px] text-on-surface-variant">Category</span>
                    <select
                      value={result.draft.categoryId}
                      onChange={(e) =>
                        setResult({
                          kind: 'confirm_bill',
                          draft: { ...result.draft, categoryId: e.target.value },
                        })
                      }
                      className="px-2.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none"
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
                    <span className="font-body text-[12px] text-on-surface-variant">Payment</span>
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
                      className="px-2.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none"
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

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={startFreshListening}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant text-on-surface-variant hover:text-primary font-body text-label-sm cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Speak again</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container cursor-pointer disabled:opacity-60"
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
                  Asked: “{result.question}”
                </p>
                <div className="rounded-xl bg-surface-container-low border border-outline-variant/60 p-4 font-body text-body-sm text-on-surface whitespace-pre-wrap leading-relaxed tabular-nums">
                  {result.answer ? renderFormattedInline(result.answer) : 'Thinking…'}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={startFreshListening}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-primary font-body text-label-sm cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Speak again</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeHub();
                      onNavigate('assistant');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container cursor-pointer"
                  >
                    <span>Open Ask AI</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {(actionError || liveVoice.error) && (
              <p role="alert" className="font-body text-[12px] text-error">
                {actionError || liveVoice.error}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
