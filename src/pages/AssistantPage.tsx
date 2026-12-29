import {
  FormEvent,
  Fragment,
  KeyboardEvent,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Check,
  Copy,
  Loader2,
  Mic,
  RefreshCw,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MonthPicker } from '../components/MonthPicker';
import { auth } from '../config/firebase';
import { useFinance } from '../context/FinanceContext';
import { useLiveVoice } from '../hooks/useLiveVoice';
import { financeBackend } from '../services/backend';
import { RoutePath, Transaction, TransactionType } from '../types/finance';
import { getMonthMeta } from '../utils/format';
import { getLastNMonthKeys, retrieveFinancialContext } from '../utils/financeRag';

interface AssistantPageProps {
  onNavigate: (route: RoutePath, txType?: TransactionType) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  error?: boolean;
  streaming?: boolean;
}

interface QuickPrompt {
  label: string;
  query: string;
}

type AnswerBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; lines: string[] }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'hr' };

function renderInlineFormatting(text: string, keyPrefix: string): ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-on-surface tabular-nums">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="px-1.5 py-0.5 rounded bg-surface-container text-on-surface font-mono text-[13px] tabular-nums"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={key} className="italic text-on-surface">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

function isTableRowLine(line: string): boolean {
  const t = line.trim();
  return t.startsWith('|') && t.endsWith('|') && t.includes('|');
}

function isTableSeparatorLine(line: string): boolean {
  const t = line.trim();
  return /^\|?[\s:|\-]+\|?$/.test(t) && t.includes('-');
}

function splitTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function looksNumericCell(value: string): boolean {
  const cleaned = value.replace(/[*`_,\s₹$€£INRUSDGBPEUR+\-()%]/gi, '');
  return cleaned.length > 0 && /^\d+(\.\d+)?$/.test(cleaned);
}

function parseMarkdownBlocks(raw: string): AnswerBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: AnswerBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (/^([-*_])\1{2,}$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    const headingMatch = /^#{1,4}\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push({ type: 'heading', text: headingMatch[1].trim() });
      i += 1;
      continue;
    }

    if (
      isTableRowLine(trimmed) &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableCells(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableRowLine(lines[i])) {
        rows.push(splitTableCells(lines[i]));
        i += 1;
      }
      if (headers.length > 0 && rows.length > 0) {
        blocks.push({ type: 'table', headers, rows });
        continue;
      }
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        /^#{1,4}\s+/.test(cur) ||
        /^[-*•]\s+/.test(cur) ||
        /^\d+[.)]\s+/.test(cur) ||
        /^([-*_])\1{2,}$/.test(cur) ||
        (isTableRowLine(cur) && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', lines: paraLines });
    }
  }

  return blocks;
}

function FormattedAnswer({ text }: { text: string }) {
  const blocks = useMemo(() => parseMarkdownBlocks(text), [text]);

  return (
    <div className="flex flex-col gap-3 font-body text-body-md text-on-surface leading-relaxed tabular-nums">
      {blocks.map((block, bIdx) => {
        if (block.type === 'hr') {
          return <hr key={`hr-${bIdx}`} className="border-outline-variant/60 my-0.5" />;
        }

        if (block.type === 'heading') {
          return (
            <h3
              key={`hd-${bIdx}`}
              className="font-headline text-label-lg font-semibold text-on-surface pt-1"
            >
              {renderInlineFormatting(block.text, `hd-${bIdx}`)}
            </h3>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul key={`ul-${bIdx}`} className="flex flex-col gap-1.5 pl-4 list-disc marker:text-primary/70">
              {block.items.map((item, idx) => (
                <li key={`uli-${bIdx}-${idx}`} className="pl-1">
                  {renderInlineFormatting(item, `ul-${bIdx}-${idx}`)}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol key={`ol-${bIdx}`} className="flex flex-col gap-1.5 pl-5 list-decimal marker:text-primary/80 marker:font-medium">
              {block.items.map((item, idx) => (
                <li key={`oli-${bIdx}-${idx}`} className="pl-1">
                  {renderInlineFormatting(item, `ol-${bIdx}-${idx}`)}
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === 'table') {
          const rightAlignCols = block.headers.map((_, colIdx) => {
            const sample = block.rows.map((r) => r[colIdx] ?? '').filter(Boolean);
            return sample.length > 0 && sample.every(looksNumericCell);
          });

          return (
            <div
              key={`tbl-${bIdx}`}
              className="overflow-x-auto rounded-md border border-outline-variant/70 bg-surface-container-lowest"
            >
              <table className="w-full text-left border-collapse text-body-sm">
                <thead>
                  <tr className="bg-surface-container-low/80 border-b border-outline-variant/70 text-on-surface-variant">
                    {block.headers.map((header, colIdx) => (
                      <th
                        key={`th-${bIdx}-${colIdx}`}
                        className={`px-3 py-2 font-semibold whitespace-nowrap ${
                          rightAlignCols[colIdx] ? 'text-right' : 'text-left'
                        }`}
                      >
                        {renderInlineFormatting(header, `th-${bIdx}-${colIdx}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/50">
                  {block.rows.map((row, rowIdx) => (
                    <tr key={`tr-${bIdx}-${rowIdx}`}>
                      {block.headers.map((_, colIdx) => (
                        <td
                          key={`td-${bIdx}-${rowIdx}-${colIdx}`}
                          className={`px-3 py-2 whitespace-nowrap ${
                            rightAlignCols[colIdx]
                              ? 'text-right font-mono text-[13px] tabular-nums text-on-surface'
                              : 'text-left text-on-surface'
                          }`}
                        >
                          {renderInlineFormatting(row[colIdx] ?? '', `td-${bIdx}-${rowIdx}-${colIdx}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <p key={`p-${bIdx}`} className="text-on-surface">
            {block.lines.map((line, idx) => (
              <Fragment key={`pl-${bIdx}-${idx}`}>
                {idx > 0 && <br />}
                {renderInlineFormatting(line, `p-${bIdx}-${idx}`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

const HISTORY_MONTHS_COUNT = 6;
const MAX_SAVED_MESSAGES = 30;

function getChatStorageKey(uid?: string): string | null {
  return uid ? `clearflow_ai_chat_${uid}` : null;
}

function loadSavedChat(uid?: string): ChatMessage[] {
  const key = getChatStorageKey(uid);
  if (!key) return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is ChatMessage =>
          Boolean(m) &&
          typeof m === 'object' &&
          typeof (m as ChatMessage).id === 'string' &&
          ((m as ChatMessage).role === 'user' || (m as ChatMessage).role === 'assistant') &&
          typeof (m as ChatMessage).text === 'string' &&
          !(m as ChatMessage).error
      )
      .slice(-MAX_SAVED_MESSAGES)
      .map((m) => ({ id: m.id, role: m.role, text: m.text }));
  } catch {
    return [];
  }
}

export function AssistantPage({ onNavigate }: AssistantPageProps) {
  const {
    user,
    profile,
    selectedMonth,
    setSelectedMonth,
    stepMonth,
    transactions,
    categories,
    currency,
  } = useFinance();

  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSavedChat(user?.uid));
  const [input, setInput] = useState('');

  const liveVoice = useLiveVoice({
    silenceTimeoutMs: 4000,
    onTranscriptChange: (combined) => {
      if (combined) setInput(combined);
    },
    onSessionComplete: (finalText) => {
      const cleaned = finalText.trim();
      if (cleaned) setInput(cleaned);
    },
  });
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [historyMap, setHistoryMap] = useState<Record<string, Transaction[]>>({});
  const [loadingHistory, setLoadingHistory] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const hydratedUidRef = useRef<string | undefined>(user?.uid);

  useEffect(() => {
    if (hydratedUidRef.current === user?.uid) return;
    hydratedUidRef.current = user?.uid;
    setMessages(loadSavedChat(user?.uid));
  }, [user?.uid]);

  useEffect(() => {
    const key = getChatStorageKey(user?.uid);
    if (!key) return;
    try {
      const persistable = messages
        .filter((m) => !m.streaming && !m.error && m.text.trim().length > 0)
        .slice(-MAX_SAVED_MESSAGES)
        .map(({ id, role, text }) => ({ id, role, text }));
      if (persistable.length === 0) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, JSON.stringify(persistable));
      }
    } catch {
      // Ignore storage quota or private mode failures
    }
  }, [messages, user?.uid]);

  const handleCopy = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API unavailable
    }
  }, []);
  const loadedMonths = useMemo(
    () => getLastNMonthKeys(selectedMonth, HISTORY_MONTHS_COUNT),
    [selectedMonth]
  );

  const firstName = useMemo(() => {
    const raw = (profile?.displayName || user?.displayName || '').trim();
    if (!raw) return '';
    return raw.split(/\s+/)[0];
  }, [profile?.displayName, user?.displayName]);

  const fetchMultiMonthHistory = useCallback(async () => {
    if (!user?.uid) return;
    setLoadingHistory(true);
    try {
      const priorMonths = loadedMonths.filter((m) => m !== selectedMonth);
      const results = await Promise.allSettled(
        priorMonths.map(async (monthKey) => {
          const rows = await financeBackend.transactions.listByMonth(user.uid, monthKey);
          return { monthKey, rows };
        })
      );

      const nextMap: Record<string, Transaction[]> = {};
      for (const r of results) {
        if (r.status === 'fulfilled') {
          nextMap[r.value.monthKey] = r.value.rows;
        }
      }
      setHistoryMap(nextMap);
    } finally {
      setLoadingHistory(false);
    }
  }, [user?.uid, loadedMonths, selectedMonth]);

  useEffect(() => {
    void fetchMultiMonthHistory();
  }, [fetchMultiMonthHistory]);

  const allTransactions = useMemo(() => {
    const byId = new Map<string, Transaction>();
    for (const rows of Object.values(historyMap)) {
      for (const tx of rows) byId.set(tx.id, tx);
    }
    for (const tx of transactions) {
      byId.set(tx.id, tx);
    }
    return Array.from(byId.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [historyMap, transactions]);

  const monthShort = getMonthMeta(selectedMonth).shortLabel;

  const quickPrompts = useMemo<QuickPrompt[]>(() => {
    if (allTransactions.length === 0) {
      return [
        { label: 'Budget tips', query: 'How should I organize my monthly budget?' },
        { label: 'My categories', query: 'Which budget categories do I have set up?' },
        { label: 'Income goal', query: 'What is my monthly income goal?' },
      ];
    }

    const list: QuickPrompt[] = [
      { label: `${monthShort} summary`, query: `Summarize my spending in ${monthShort}` },
      { label: 'Over budget', query: 'Which categories are over or near budget?' },
      { label: 'Vs last month', query: 'Compare this month to last month' },
      { label: 'Top expenses', query: 'What were my top 5 biggest expenses?' },
    ];

    if (categories.length > 0 && categories[0].name.length <= 16) {
      list[3] = {
        label: categories[0].name,
        query: `How much did I spend on ${categories[0].name}?`,
      };
    }

    return list;
  }, [allTransactions.length, monthShort, categories]);

  const followUpPrompts = useMemo<QuickPrompt[]>(() => {
    const asked = new Set(
      messages
        .filter((m) => m.role === 'user')
        .map((m) => m.text.trim().toLowerCase())
    );
    const candidates: QuickPrompt[] = [
      ...quickPrompts,
      { label: 'Savings tips', query: 'Where can I reduce spending next month?' },
      { label: 'Top merchants', query: 'Which merchants did I spend the most at?' },
    ];
    return candidates
      .filter((item) => !asked.has(item.query.trim().toLowerCase()))
      .slice(0, 3);
  }, [messages, quickPrompts]);

  const lastAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return messages[i].id;
    }
    return null;
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const submitQuestion = useCallback(
    async (rawQuestion: string) => {
      const trimmed = rawQuestion.trim();
      if (!trimmed || sending) return;

      setInput('');
      const userMsgId = `u-${Date.now()}`;
      const assistantMsgId = `a-${Date.now() + 1}`;

      const priorHistory = messages
        .filter((m) => !m.error && m.text.trim().length > 0)
        .slice(-4)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: 'user', text: trimmed },
        { id: assistantMsgId, role: 'assistant', text: '', streaming: true },
      ]);
      setSending(true);

      try {
        const currentUser = auth.currentUser;
        if (!currentUser) {
          throw new Error('Please sign in again.');
        }
        const idToken = await currentUser.getIdToken();

        const retrieval = retrieveFinancialContext({
          question: trimmed,
          transactions: allTransactions,
          categories,
          currency,
          selectedMonth,
          loadedMonths,
          monthlyIncomeGoal: profile?.monthlyIncomeGoal,
        });

        // Strip internal IDs to keep the request lean and fast
        const compactContext = {
          ...retrieval.context,
          matchedTransactions: retrieval.context.matchedTransactions.map(
            ({ id: _id, ...rest }) => rest
          ),
        };

        const response = await fetch('/api/finance-chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            question: trimmed,
            history: priorHistory,
            context: compactContext,
          }),
        });

        const contentType = response.headers.get('content-type') || '';

        if (!response.ok || contentType.includes('application/json')) {
          const data = (await response.json().catch(() => ({}))) as {
            answer?: string;
            error?: string;
          };

          if (!response.ok || !data.answer) {
            throw new Error(data.error || 'Could not answer right now. Please try again.');
          }

          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, text: data.answer!, streaming: false } : m
            )
          );
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error('Could not read the assistant reply. Please try again.');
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
              const event = JSON.parse(cleaned) as {
                type?: string;
                text?: string;
                error?: string;
              };
              if (event.type === 'delta' && event.text) {
                accumulated += event.text;
                const snapshot = accumulated;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId ? { ...m, text: snapshot, streaming: true } : m
                  )
                );
              } else if (event.type === 'error' && event.error) {
                streamError = event.error;
              }
            } catch {
              // Ignore incomplete JSON line fragments
            }
          }
        }

        if (streamError) {
          throw new Error(streamError);
        }

        if (!accumulated.trim()) {
          throw new Error('The assistant returned an empty reply. Please try again.');
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, text: accumulated.trim(), streaming: false } : m
          )
        );
      } catch (err) {
        const errorText =
          err instanceof Error ? err.message : 'Something went wrong. Please try again.';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, text: errorText, error: true, streaming: false }
              : m
          )
        );
      } finally {
        setSending(false);
      }
    },
    [
      sending,
      messages,
      allTransactions,
      categories,
      currency,
      selectedMonth,
      loadedMonths,
      profile?.monthlyIncomeGoal,
    ]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitQuestion(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitQuestion(input);
    }
  };

  return (
    <AppShell activeRoute="assistant" onNavigate={onNavigate}>
      {/* Full-Height Chat Workspace */}
      <div className="flex flex-col gap-3 h-[calc(100dvh-176px)] lg:h-[calc(100dvh-64px)] min-h-[460px]">
        {/* Minimal Header */}
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
          <div className="flex flex-wrap items-center gap-gutter-sm sm:gap-gutter-md min-w-0">
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">
              Ask AI
            </h1>
            <MonthPicker
              value={selectedMonth}
              onChange={setSelectedMonth}
              onStep={stepMonth}
              compact
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loadingHistory}
              onClick={() => {
                void fetchMultiMonthHistory();
              }}
              aria-label="Refresh"
              title="Refresh"
              className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-primary hover:bg-primary-95 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${loadingHistory ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                disabled={sending}
                onClick={() => setMessages([])}
                aria-label="Clear chat"
                title="Clear chat"
                className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-error hover:border-error/40 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        {/* Main Chat Surface */}
        <section className="flex-1 min-h-0 bg-surface-container-lowest border border-outline-variant rounded-lg flex flex-col overflow-hidden">
          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto px-gutter-md py-gutter-lg sm:px-gutter-xl">
            <div className="max-w-[860px] w-full mx-auto min-h-full flex flex-col gap-5">
              {messages.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 px-2 py-8">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary-95 text-primary">
                    <Sparkles className="w-5 h-5" aria-hidden="true" />
                  </div>

                  <h2 className="font-headline text-headline-md sm:text-headline-lg text-on-surface">
                    {firstName ? `Hi ${firstName}, how can I help?` : 'How can I help?'}
                  </h2>

                  <div className="flex flex-wrap items-center justify-center gap-2 max-w-lg">
                    {quickPrompts.map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        disabled={sending}
                        onClick={() => {
                          void submitQuestion(chip.query);
                        }}
                        className="px-4 py-2 rounded-full border border-outline-variant bg-surface-container-lowest hover:bg-primary-95 hover:border-primary/30 hover:text-primary text-on-surface font-body text-label-sm transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) =>
                  msg.role === 'user' ? (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[84%] sm:max-w-[72%] rounded-2xl rounded-br-sm bg-primary text-on-primary px-4 py-2.5 font-body text-body-md whitespace-pre-wrap">
                        {msg.text}
                      </div>
                    </div>
                  ) : (
                    <div key={msg.id} className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 inline-flex items-center justify-center w-7 h-7 rounded-full shrink-0 ${
                          msg.error
                            ? 'bg-error-container text-on-error-container'
                            : 'bg-primary-95 text-primary'
                        }`}
                      >
                        {msg.error ? (
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Sparkles
                            className={`w-3.5 h-3.5 ${msg.streaming && !msg.text ? 'animate-pulse' : ''}`}
                            aria-hidden="true"
                          />
                        )}
                      </span>

                      <div className="min-w-0 max-w-[90%] sm:max-w-[82%] flex flex-col gap-2">
                        <div
                          className={`rounded-2xl rounded-tl-sm px-4 py-3 ${
                            msg.error
                              ? 'bg-error-container/50 text-on-error-container'
                              : 'bg-surface-container-low/75 text-on-surface'
                          }`}
                        >
                          {msg.error ? (
                            <p className="font-body text-body-sm">{msg.text}</p>
                          ) : msg.streaming && !msg.text ? (
                            <div className="py-1 inline-flex items-center gap-1.5" aria-label="Thinking">
                              <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-bounce [animation-delay:-0.2s]" />
                              <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-bounce [animation-delay:-0.1s]" />
                              <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-bounce" />
                            </div>
                          ) : (
                            <FormattedAnswer text={msg.text} />
                          )}
                        </div>

                        {!msg.error && !msg.streaming && msg.text.trim().length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 pl-1">
                            <button
                              type="button"
                              onClick={() => {
                                void handleCopy(msg.id, msg.text);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded font-body text-[12px] text-on-surface-variant hover:text-primary hover:bg-primary-95 transition-colors cursor-pointer"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                                  <span className="text-success">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>

                            {msg.id === lastAssistantId &&
                              !sending &&
                              followUpPrompts.map((chip) => (
                                <button
                                  key={chip.label}
                                  type="button"
                                  onClick={() => {
                                    void submitQuestion(chip.query);
                                  }}
                                  className="px-2.5 py-1 rounded-full border border-outline-variant bg-surface-container-lowest hover:bg-primary-95 hover:border-primary/30 hover:text-primary text-on-surface-variant font-body text-[12px] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  {chip.label}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                )
              )}

              <div ref={endRef} />
            </div>
          </div>

          {/* Pinned Bottom Composer */}
          <form
            onSubmit={handleSubmit}
            className="shrink-0 px-gutter-md py-3 sm:px-gutter-xl sm:py-4 border-t border-outline-variant/60 bg-surface-container-lowest"
          >
            <div className="max-w-[860px] w-full mx-auto flex flex-col gap-1.5">
              {liveVoice.error && (
                <p role="alert" className="font-body text-[12px] text-error px-1">
                  {liveVoice.error}
                </p>
              )}
              <div className="flex items-end gap-2 rounded-2xl border border-outline-variant bg-surface-container-low/30 px-3.5 py-2 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-90 transition-colors">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  maxLength={600}
                  disabled={sending}
                  placeholder={liveVoice.isListening ? 'Listening…' : 'Ask a question…'}
                  aria-label="Ask a question"
                  className="flex-1 resize-none max-h-32 py-1 px-1 bg-transparent font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => {
                    if (liveVoice.isListening || liveVoice.isConnecting) {
                      liveVoice.stop();
                    } else {
                      liveVoice.reset();
                      void liveVoice.start();
                    }
                  }}
                  aria-label={liveVoice.isListening ? 'Stop voice input' : 'Speak your question'}
                  title={liveVoice.isListening ? 'Stop listening' : 'Voice input'}
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-colors cursor-pointer shrink-0 disabled:opacity-40 ${
                    liveVoice.isListening
                      ? 'bg-error text-on-primary'
                      : 'bg-surface-container text-on-surface-variant hover:text-primary hover:bg-primary-95'
                  }`}
                >
                  {liveVoice.isConnecting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : liveVoice.isListening ? (
                    <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  ) : (
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="submit"
                  disabled={sending || input.trim().length === 0}
                  aria-label="Send"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary text-on-primary hover:bg-primary-container transition-colors cursor-pointer disabled:opacity-35 shrink-0"
                >
                  <ArrowUp className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </div>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
