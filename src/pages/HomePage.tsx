import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Download,
  FileText,
  Menu,
  PiggyBank,
  Sparkles,
  TrendingUp,
  WalletCards,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useFinance } from '../context/FinanceContext';
import { PUBLIC_HOME_PREVIEW } from '../data/seedData';
import { useInView } from '../hooks/useInView';
import { RoutePath } from '../types/finance';
import { formatCurrency } from '../utils/format';

interface HomePageProps {
  onNavigate: (route: RoutePath) => void;
}

type ChapterId = 'intro' | 'tracking' | 'budgets' | 'reports' | 'ask-ai' | 'start';
type DemoFilter = 'all' | 'expense' | 'income';

const CHAPTERS: ReadonlyArray<{ id: ChapterId; label: string }> = [
  { id: 'intro', label: 'Intro' },
  { id: 'tracking', label: 'Tracking' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'reports', label: 'Reports' },
  { id: 'ask-ai', label: 'Ask AI' },
  { id: 'start', label: 'Start' },
];

const DEMO_TRANSACTIONS: ReadonlyArray<{
  id: string;
  merchant: string;
  category: string;
  date: string;
  type: 'expense' | 'income';
  amount: number;
}> = [
  {
    id: 'demo-1',
    merchant: 'Fresh Market',
    category: 'Groceries',
    date: '24/12',
    type: 'expense',
    amount: 1840,
  },
  {
    id: 'demo-2',
    merchant: 'Acme Payroll',
    category: 'Salary',
    date: '20/12',
    type: 'income',
    amount: 54200,
  },
  {
    id: 'demo-3',
    merchant: 'Roast & Co.',
    category: 'Dining',
    date: '19/12',
    type: 'expense',
    amount: 460,
  },
  {
    id: 'demo-4',
    merchant: 'City Metro',
    category: 'Transport',
    date: '16/12',
    type: 'expense',
    amount: 950,
  },
];

const REPORT_ROWS: ReadonlyArray<{
  date: string;
  merchant: string;
  category: string;
  type: 'in' | 'out';
  amount: string;
}> = [
  { date: '24 Dec', merchant: 'Fresh Market', category: 'Groceries', type: 'out', amount: '1,840.00' },
  { date: '20 Dec', merchant: 'Acme Payroll', category: 'Salary', type: 'in', amount: '54,200.00' },
  { date: '19 Dec', merchant: 'Roast & Co.', category: 'Dining', type: 'out', amount: '460.00' },
  { date: '16 Dec', merchant: 'City Metro', category: 'Transport', type: 'out', amount: '950.00' },
];

const AI_DEMO_PROMPTS: ReadonlyArray<{
  id: string;
  question: string;
  answer: string;
  highlight: string;
  followUp: string;
  sources: ReadonlyArray<{ label: string; meta: string; amount: string }>;
}> = [
  {
    id: 'compare',
    question: 'December vs November?',
    answer: 'Spending dropped ',
    highlight: '8.4%',
    followUp: ' this month.',
    sources: [
      { label: 'Fresh Market', meta: 'Groceries · 24 Dec', amount: '-1,840' },
      { label: 'Roast & Co.', meta: 'Dining · 19 Dec', amount: '-460' },
      { label: 'City Metro', meta: 'Transport · 16 Dec', amount: '-950' },
    ],
  },
  {
    id: 'top-category',
    question: 'Top spending category?',
    answer: 'Groceries leads at ',
    highlight: '31%',
    followUp: ' of expenses.',
    sources: [
      { label: 'Fresh Market', meta: 'Groceries · 24 Dec', amount: '-1,840' },
      { label: 'Daily Basket', meta: 'Groceries · 12 Dec', amount: '-1,420' },
    ],
  },
  {
    id: 'savings',
    question: 'Total saved in December?',
    answer: 'You saved ',
    highlight: '29,395 INR',
    followUp: ' net this month.',
    sources: [
      { label: 'Acme Payroll', meta: 'Salary · 20 Dec', amount: '+54,200' },
      { label: 'Expenses', meta: '18 entries · Dec', amount: '-24,805' },
    ],
  },
];

export function HomePage({ onNavigate }: HomePageProps) {
  const { user } = useFinance();
  const [activeChapter, setActiveChapter] = useState<ChapterId>('intro');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoFilter, setDemoFilter] = useState<DemoFilter>('all');
  const [diningLimit, setDiningLimit] = useState(300);
  const [activePromptId, setActivePromptId] = useState<string>(AI_DEMO_PROMPTS[0].id);

  const trackingReveal = useInView<HTMLElement>(0.2);
  const budgetsReveal = useInView<HTMLElement>(0.2);
  const reportsReveal = useInView<HTMLElement>(0.2);
  const askAiReveal = useInView<HTMLElement>(0.2);
  const startReveal = useInView<HTMLElement>(0.2);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = CHAPTERS.map((c) => document.getElementById(c.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) {
          setActiveChapter(visible.target.id as ChapterId);
        }
      },
      { threshold: [0.3, 0.5, 0.7] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const filteredDemo = useMemo(
    () => DEMO_TRANSACTIONS.filter((tx) => demoFilter === 'all' || tx.type === demoFilter),
    [demoFilter]
  );

  const maxDailyAmount = useMemo(
    () => Math.max(1, ...PUBLIC_HOME_PREVIEW.dailySeries.map((pt) => pt.amount)),
    []
  );

  const activePrompt = useMemo(
    () => AI_DEMO_PROMPTS.find((item) => item.id === activePromptId) ?? AI_DEMO_PROMPTS[0],
    [activePromptId]
  );

  const diningSpent = 268;
  const diningRatio = diningLimit > 0 ? diningSpent / diningLimit : 1;
  const diningPct = Math.min(100, Math.round(diningRatio * 100));
  const diningStatus =
    diningSpent > diningLimit
      ? { label: 'Over budget', tone: 'text-error' }
      : diningRatio >= 0.85
      ? { label: 'Near limit', tone: 'text-warning' }
      : { label: 'On track', tone: 'text-success' };

  const scrollToSection = (id: ChapterId) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen w-full bg-surface text-on-surface flex flex-col">
      {/* Solid 3-Zone Top Bar with Mobile Hamburger */}
      <header className="fixed top-0 inset-x-0 z-40 h-16 bg-surface-container-lowest border-b border-outline-variant/80 px-gutter-md sm:px-gutter-lg lg:px-page-margin">
        <div className="max-w-[1200px] h-full mx-auto flex items-center justify-between gap-8">
          <BrandMark onClick={() => scrollToSection('intro')} />

          <nav aria-label="Home sections" className="hidden md:flex items-center gap-7">
            {CHAPTERS.slice(1).map((chapter) => {
              const active = activeChapter === chapter.id;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => scrollToSection(chapter.id)}
                  className={`font-body text-body-md whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer pb-0.5 border-b ${
                    active
                      ? 'text-primary border-primary'
                      : 'text-on-surface-variant border-transparent hover:text-on-surface'
                  }`}
                >
                  {chapter.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(user ? 'overview' : 'login')}
              className="hidden md:inline-flex items-center justify-center px-5 py-2 rounded bg-primary text-on-primary font-body text-label-lg transition-colors duration-150 hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Open app' : 'Log in'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Down Menu Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden absolute top-16 inset-x-0 bg-surface-container-lowest border-b border-outline-variant px-gutter-md py-4 flex flex-col gap-1 motion-hero-in">
            {CHAPTERS.slice(1).map((chapter) => {
              const active = activeChapter === chapter.id;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => scrollToSection(chapter.id)}
                  className={`w-full text-left px-3 py-3 rounded font-body text-title-md transition-colors cursor-pointer ${
                    active
                      ? 'bg-primary-95 text-primary'
                      : 'text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  {chapter.label}
                </button>
              );
            })}
            <div className="pt-3 mt-2 border-t border-outline-variant/80">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate(user ? 'overview' : 'login');
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer"
              >
                <span>{user ? 'Open app' : 'Log in'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Subtle Desktop Chapter Rail */}
      <nav
        aria-label="Section progress"
        className="hidden xl:flex fixed right-6 top-1/2 -translate-y-1/2 z-20 flex-col items-end gap-3.5"
      >
        {CHAPTERS.map((chapter) => {
          const active = activeChapter === chapter.id;
          const onDark = activeChapter === 'ask-ai';
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => scrollToSection(chapter.id)}
              aria-label={`Go to ${chapter.label}`}
              aria-current={active ? 'location' : undefined}
              className="group flex items-center gap-2 cursor-pointer py-0.5"
            >
              <span
                className={`block h-0.5 rounded-full transition-all duration-200 ${
                  active
                    ? onDark
                      ? 'w-7 bg-on-primary'
                      : 'w-7 bg-primary'
                    : onDark
                    ? 'w-3 bg-on-primary/40 group-hover:w-5'
                    : 'w-3 bg-outline-variant group-hover:w-5'
                }`}
              />
            </button>
          );
        })}
      </nav>

      <main className="flex-1 flex flex-col">
        {/* =================================================================
            CHAPTER 1: HERO (Full Screen — Flat Solid Surface, Infinite Bars + Line)
            ================================================================= */}
        <section
          id="intro"
          className="relative min-h-[100dvh] w-full flex flex-col justify-between bg-surface-container-lowest border-b border-outline-variant/70 pt-24 pb-8 px-gutter-md sm:px-gutter-lg lg:px-page-margin overflow-x-clip"
        >
          <div className="max-w-[1200px] w-full mx-auto my-auto flex flex-col items-center text-center gap-8">
            <div className="motion-hero-in flex flex-col items-center gap-3.5 max-w-2xl">
              <h1
                className="font-headline font-semibold text-on-surface text-balance tracking-tight"
                style={{ fontSize: 'clamp(2.4rem, 5vw, 4rem)', lineHeight: 1.06 }}
              >
                Money tracked clearly.
              </h1>
              <p className="font-body text-title-md font-normal text-on-surface-variant">
                Expenses, budgets, PDF reports, and Ask AI.
              </p>
            </div>

            <div className="motion-hero-in flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onNavigate(user ? 'overview' : 'login')}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded bg-primary text-on-primary font-body text-label-lg transition-colors duration-150 hover:bg-primary-container whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{user ? 'Open app' : 'Log in'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <PWAInstallButton variant="compact" />
            </div>

            {/* Minimal Live Animated Snapshot (KPI cards: title + icon + value only) */}
            <div className="w-full max-w-[920px] rounded-lg bg-surface border border-outline-variant p-4 sm:p-6 text-left">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-5">
                <div className="bg-surface-container-lowest border border-outline-variant/80 rounded-md p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-body text-label-sm text-on-surface-variant">Income</span>
                    <TrendingUp className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                  </div>
                  <span className="font-headline text-headline-md text-on-surface tabular-nums">
                    {formatCurrency(PUBLIC_HOME_PREVIEW.income, true)}
                  </span>
                </div>

                <div className="bg-surface-container-lowest border border-outline-variant/80 rounded-md p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-body text-label-sm text-on-surface-variant">
                      Expenses
                    </span>
                    <WalletCards className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  </div>
                  <span className="font-headline text-headline-md text-on-surface tabular-nums">
                    {formatCurrency(PUBLIC_HOME_PREVIEW.expenses, true)}
                  </span>
                </div>

                <div className="bg-surface-container-lowest border border-outline-variant/80 rounded-md p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-body text-label-sm text-on-surface-variant">Savings</span>
                    <PiggyBank className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  </div>
                  <span className="font-headline text-headline-md text-primary tabular-nums">
                    {formatCurrency(PUBLIC_HOME_PREVIEW.savings, true)}
                  </span>
                </div>
              </div>

              <div className="relative bg-surface-container-lowest border border-outline-variant/80 rounded-md p-4 sm:p-5 overflow-hidden">
                <div className="relative h-28 sm:h-32 grid grid-cols-7 items-end gap-2 sm:gap-4">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 360 100"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 w-full h-full"
                  >
                    <path
                      d="M 12 30 C 60 76, 100 66, 138 56 C 176 46, 208 26, 246 64 C 282 88, 316 54, 348 40"
                      fill="none"
                      stroke="#0037B0"
                      strokeOpacity="0.32"
                      strokeWidth="2"
                      className="motion-dash-live"
                    />
                  </svg>

                  {PUBLIC_HOME_PREVIEW.dailySeries.map((pt, idx) => {
                    const heightPct = Math.max(18, Math.round((pt.amount / maxDailyAmount) * 100));
                    return (
                      <div
                        key={pt.date}
                        className="relative z-10 h-full flex flex-col justify-end items-center gap-2"
                      >
                        <div className="w-full max-w-[36px] flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t motion-bar-live ${
                              pt.isToday ? 'bg-primary' : 'bg-primary-90'
                            }`}
                            style={{
                              height: `${heightPct}%`,
                              animationDelay: `${idx * 0.32}s`,
                            }}
                          />
                        </div>
                        <span className="font-body text-label-sm text-on-surface-variant whitespace-nowrap tabular-nums">
                          <span className="sm:hidden">{pt.mobileLabel}</span>
                          <span className="hidden sm:inline">{pt.shortLabel}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => scrollToSection('tracking')}
            aria-label="Scroll down"
            className="self-center mt-4 inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant/80 text-on-surface-variant hover:text-primary hover:border-primary/40 transition-colors cursor-pointer motion-float"
          >
            <ArrowDown className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>

        {/* =================================================================
            CHAPTER 2: DAILY TRACKING (Full Screen — Infinite Live Row Sweep)
            ================================================================= */}
        <section
          id="tracking"
          ref={trackingReveal.ref}
          className="min-h-[100dvh] w-full flex items-center bg-surface-container-low border-b border-outline-variant/70 pt-24 pb-16 px-gutter-md sm:px-gutter-lg lg:px-page-margin"
        >
          <div className="max-w-[1200px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div
              className={`lg:col-span-5 flex flex-col gap-3 motion-reveal ${
                trackingReveal.inView ? 'motion-reveal-in' : ''
              }`}
            >
              <h2
                className="font-headline font-semibold text-on-surface text-balance tracking-tight"
                style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', lineHeight: 1.1 }}
              >
                Track every entry.
              </h2>
              <p className="font-body text-title-md font-normal text-on-surface-variant">
                Expenses and income with quick filters.
              </p>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-outline-variant/80">
                  <span className="font-body text-title-md text-on-surface">Ledger</span>
                  <div
                    role="group"
                    aria-label="Filter transactions"
                    className="inline-flex p-0.5 rounded bg-surface-container-low border border-outline-variant/70"
                  >
                    {(['all', 'expense', 'income'] as DemoFilter[]).map((f) => {
                      const active = demoFilter === f;
                      const label = f === 'all' ? 'All' : f === 'expense' ? 'Out' : 'In';
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setDemoFilter(f)}
                          aria-pressed={active}
                          className={`px-3 py-1 rounded-sm font-body text-label-sm transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-primary text-on-primary'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="relative overflow-hidden">
                  {demoFilter === 'all' && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 inset-x-0 h-[72px] bg-primary-95/70 motion-row-sweep"
                    />
                  )}

                  <div className="relative z-10 divide-y divide-outline-variant/60">
                    {filteredDemo.map((tx) => (
                      <div
                        key={`${demoFilter}-${tx.id}`}
                        className="h-[72px] px-5 flex items-center justify-between gap-4 motion-hero-in"
                      >
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-body text-body-md font-medium text-on-surface truncate">
                            {tx.merchant}
                          </span>
                          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                            {tx.category} · {tx.date}
                          </span>
                        </div>
                        <span
                          className={`font-mono text-mono-md tabular-nums whitespace-nowrap ${
                            tx.type === 'income' ? 'text-success' : 'text-on-surface'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatCurrency(tx.amount, true)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================
            CHAPTER 3: BUDGETS (Full Screen — Rotating Minimal Ring + Live Slider)
            ================================================================= */}
        <section
          id="budgets"
          ref={budgetsReveal.ref}
          className="relative min-h-[100dvh] w-full flex items-center bg-surface-container-lowest border-b border-outline-variant/70 pt-24 pb-16 px-gutter-md sm:px-gutter-lg lg:px-page-margin overflow-hidden"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 420 420"
            className="pointer-events-none hidden lg:block absolute -left-24 top-1/2 -translate-y-1/2 w-[420px] h-[420px]"
          >
            <circle
              cx="210"
              cy="210"
              r="188"
              fill="none"
              stroke="#DCE1FF"
              strokeWidth="1.5"
              strokeDasharray="14 14"
              className="motion-spin-slow"
            />
            <circle
              cx="210"
              cy="210"
              r="142"
              fill="none"
              stroke="#C4C5D7"
              strokeWidth="1"
              strokeDasharray="6 18"
              className="motion-spin-reverse"
            />
          </svg>

          <div className="relative z-10 max-w-[1200px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="order-2 lg:order-1 lg:col-span-7">
              <div className="bg-surface border border-outline-variant rounded-lg p-6 sm:p-8 flex flex-col gap-6">
                {PUBLIC_HOME_PREVIEW.limits.slice(0, 2).map((cat, idx) => {
                  const pct = Math.min(100, Math.round((cat.spent / cat.limit) * 100));
                  return (
                    <div key={cat.id} className="flex flex-col gap-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-body text-title-md text-on-surface">{cat.name}</span>
                        <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                          {formatCurrency(cat.spent, false)} / {formatCurrency(cat.limit, false)}
                        </span>
                      </div>
                      <div className="relative w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
                        <div
                          className={`relative h-full rounded-full overflow-hidden motion-fill ${
                            budgetsReveal.inView ? 'motion-fill-in' : ''
                          } ${pct >= 100 ? 'bg-warning' : 'bg-primary'}`}
                          style={{
                            width: `${pct}%`,
                            transitionDelay: `${140 + idx * 100}ms`,
                          }}
                        >
                          <div className="absolute inset-0 bg-on-primary/25 motion-scan-x" />
                        </div>
                      </div>
                    </div>
                  );
                })}

                <div className="pt-5 border-t border-outline-variant/80 flex flex-col gap-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-body text-title-md text-on-surface">Dining</span>
                    <span className="font-mono text-mono-md text-on-surface tabular-nums">
                      {formatCurrency(diningSpent, false)} / {formatCurrency(diningLimit, false)}
                    </span>
                  </div>

                  <div className="relative w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className={`relative h-full rounded-full overflow-hidden transition-all duration-200 ${
                        diningSpent > diningLimit
                          ? 'bg-error'
                          : diningRatio >= 0.85
                          ? 'bg-warning'
                          : 'bg-success'
                      }`}
                      style={{ width: `${diningPct}%` }}
                    >
                      <div className="absolute inset-0 bg-on-primary/25 motion-scan-x" />
                    </div>
                  </div>

                  <span className={`font-body text-label-sm font-semibold ${diningStatus.tone}`}>
                    {diningStatus.label}
                  </span>

                  <input
                    type="range"
                    min={200}
                    max={500}
                    step={10}
                    value={diningLimit}
                    onChange={(e) => setDiningLimit(Number(e.target.value))}
                    aria-label="Dining budget limit"
                    className="w-full accent-[#0037B0] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div
              className={`order-1 lg:order-2 lg:col-span-5 flex flex-col gap-3 motion-reveal ${
                budgetsReveal.inView ? 'motion-reveal-in' : ''
              }`}
            >
              <h2
                className="font-headline font-semibold text-on-surface text-balance tracking-tight"
                style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', lineHeight: 1.1 }}
              >
                Set clear limits.
              </h2>
              <p className="font-body text-title-md font-normal text-on-surface-variant">
                Adjust monthly caps and track status live.
              </p>
            </div>
          </div>
        </section>

        {/* =================================================================
            CHAPTER 4: REPORTS (Full Screen — Dedicated Bank-Style PDF & CSV)
            ================================================================= */}
        <section
          id="reports"
          ref={reportsReveal.ref}
          className="relative min-h-[100dvh] w-full flex items-center bg-surface-container-low border-b border-outline-variant/70 pt-24 pb-16 px-gutter-md sm:px-gutter-lg lg:px-page-margin overflow-hidden"
        >
          <div className="max-w-[1200px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div
              className={`lg:col-span-5 flex flex-col gap-3 motion-reveal ${
                reportsReveal.inView ? 'motion-reveal-in' : ''
              }`}
            >
              <h2
                className="font-headline font-semibold text-on-surface text-balance tracking-tight"
                style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', lineHeight: 1.1 }}
              >
                Clean PDF reports.
              </h2>
              <p className="font-body text-title-md font-normal text-on-surface-variant">
                Monthly statements and CSV exports.
              </p>

              <div className="pt-3">
                <button
                  type="button"
                  onClick={() => onNavigate(user ? 'statement' : 'login')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-body text-label-lg hover:border-primary/40 hover:text-primary transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>View statements</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 sm:p-8 flex flex-col gap-6">
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-on-surface">
                  <div className="flex flex-col gap-1">
                    <span className="font-body text-label-sm text-on-surface-variant">
                      Statement of Account · INR
                    </span>
                    <span className="font-headline text-headline-lg text-on-surface">
                      December 2026
                    </span>
                  </div>
                  <FileText className="w-5 h-5 text-primary shrink-0 mt-1" aria-hidden="true" />
                </div>

                {/* Flat tint scan line across totals strip (zero gradients) */}
                <div className="relative grid grid-cols-3 gap-4 py-4 px-5 rounded bg-surface-container-low overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-primary-90/60 motion-scan-x"
                  />
                  <div className="relative z-10 flex flex-col gap-0.5 min-w-0">
                    <span className="font-body text-label-sm text-on-surface-variant">
                      Money in
                    </span>
                    <span className="font-headline text-title-md sm:text-headline-md text-success tabular-nums truncate">
                      54,200
                    </span>
                  </div>
                  <div className="relative z-10 flex flex-col gap-0.5 min-w-0">
                    <span className="font-body text-label-sm text-on-surface-variant">
                      Money out
                    </span>
                    <span className="font-headline text-title-md sm:text-headline-md text-on-surface tabular-nums truncate">
                      24,805
                    </span>
                  </div>
                  <div className="relative z-10 flex flex-col gap-0.5 min-w-0">
                    <span className="font-body text-label-sm text-on-surface-variant">
                      Net balance
                    </span>
                    <span className="font-headline text-title-md sm:text-headline-md text-primary tabular-nums truncate">
                      29,395
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant text-label-sm text-on-surface-variant font-body">
                        <th className="py-2 pr-3 font-medium">Date</th>
                        <th className="py-2 px-3 font-medium">Description</th>
                        <th className="py-2 px-3 font-medium text-right whitespace-nowrap">
                          Out (INR)
                        </th>
                        <th className="py-2 pl-3 font-medium text-right whitespace-nowrap">
                          In (INR)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/60 font-body text-body-sm">
                      {REPORT_ROWS.map((row) => (
                        <tr key={`${row.date}-${row.merchant}`}>
                          <td className="py-3 pr-3 text-on-surface-variant whitespace-nowrap tabular-nums">
                            {row.date}
                          </td>
                          <td className="py-3 px-3">
                            <div className="text-on-surface font-medium">{row.merchant}</div>
                            <div className="text-label-sm text-on-surface-variant">
                              {row.category}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-on-surface whitespace-nowrap">
                            {row.type === 'out' ? row.amount : '—'}
                          </td>
                          <td className="py-3 pl-3 text-right font-mono tabular-nums text-success whitespace-nowrap">
                            {row.type === 'in' ? row.amount : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================
            CHAPTER 5: ASK AI HIGHLIGHT (Full Screen — Flat Solid Cobalt Spotlight)
            ================================================================= */}
        <section
          id="ask-ai"
          ref={askAiReveal.ref}
          className="relative min-h-[100dvh] w-full flex items-center bg-primary text-on-primary pt-24 pb-16 px-gutter-md sm:px-gutter-lg lg:px-page-margin overflow-hidden"
        >
          {/* Minimal infinite orbital rings (solid white hairline strokes, zero gradients) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 680 680"
            className="pointer-events-none hidden lg:block absolute -right-40 top-1/2 -translate-y-1/2 w-[680px] h-[680px]"
          >
            <circle
              cx="340"
              cy="340"
              r="300"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.14"
              strokeWidth="1"
              strokeDasharray="12 14"
              className="motion-spin-slow"
            />
            <circle
              cx="340"
              cy="340"
              r="225"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.16"
              strokeWidth="1"
              className="motion-ring-breathe"
            />
            <circle
              cx="340"
              cy="340"
              r="150"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.12"
              strokeWidth="1"
              strokeDasharray="5 12"
              className="motion-spin-reverse"
            />
          </svg>

          <div className="relative z-10 max-w-[1200px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div
              className={`lg:col-span-5 flex flex-col gap-5 motion-reveal ${
                askAiReveal.inView ? 'motion-reveal-in' : ''
              }`}
            >
              <div className="flex flex-col gap-3">
                <h2
                  className="font-headline font-semibold text-on-primary text-balance tracking-tight"
                  style={{ fontSize: 'clamp(2.15rem, 4vw, 3.25rem)', lineHeight: 1.08 }}
                >
                  Ask AI anything.
                </h2>
                <p className="font-body text-title-md font-normal text-on-primary-container">
                  Plain answers from your own entries.
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {AI_DEMO_PROMPTS.map((item) => {
                  const selected = item.id === activePrompt.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActivePromptId(item.id)}
                      aria-pressed={selected}
                      className={`w-full text-left px-4 py-3 rounded-md font-body text-body-md transition-colors duration-150 cursor-pointer flex items-center justify-between gap-3 border ${
                        selected
                          ? 'bg-on-primary text-primary border-on-primary font-medium'
                          : 'bg-primary-10/20 text-on-primary border-on-primary/25 hover:bg-on-primary/15'
                      }`}
                    >
                      <span>{item.question}</span>
                      <ArrowRight
                        className={`w-4 h-4 shrink-0 ${
                          selected ? 'text-primary' : 'text-on-primary/70'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate(user ? 'assistant' : 'login')}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded bg-on-primary text-primary font-body text-label-lg transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>{user ? 'Open Ask AI' : 'Try Ask AI'}</span>
                </button>
              </div>
            </div>

            {/* Highlighted Live Chat Card */}
            <div className="lg:col-span-7">
              <div className="relative bg-surface-container-lowest text-on-surface rounded-lg overflow-hidden border border-on-primary/20">
                <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-outline-variant/80">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary-95 text-primary shrink-0 motion-float">
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="font-body text-title-md text-on-surface">Ask AI</span>
                  </div>
                  <span className="font-body text-label-sm text-on-surface-variant whitespace-nowrap">
                    December 2026
                  </span>
                </div>

                <div className="relative h-0.5 bg-surface-container overflow-hidden" aria-hidden="true">
                  <div className="absolute inset-y-0 left-0 w-1/3 bg-primary motion-scan-x" />
                </div>

                <div
                  key={activePrompt.id}
                  className="p-6 sm:p-8 flex flex-col gap-5 motion-hero-in"
                >
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary text-on-primary px-4 py-2.5 font-body text-body-md">
                      {activePrompt.question}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary-95 text-primary shrink-0">
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="flex-1 flex flex-col gap-3">
                      <div className="rounded-2xl rounded-tl-sm bg-surface-container-low px-5 py-3.5 font-body text-body-md text-on-surface leading-relaxed">
                        {activePrompt.answer}
                        <strong className="font-semibold text-primary">
                          {activePrompt.highlight}
                        </strong>
                        {activePrompt.followUp}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-3 border-t border-outline-variant/70">
                    <span className="font-body text-body-sm text-on-surface-variant">
                      Ask a question…
                    </span>
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-bounce [animation-delay:-0.2s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-bounce [animation-delay:-0.1s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-bounce" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================
            CHAPTER 6: CLOSING CTA (Full Screen — Clean White + Subtle Orbital Rings)
            ================================================================= */}
        <section
          id="start"
          ref={startReveal.ref}
          className="relative min-h-[100dvh] w-full flex flex-col justify-between bg-surface-container-lowest text-on-surface pt-28 pb-8 px-gutter-md sm:px-gutter-lg lg:px-page-margin overflow-hidden"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 640 640"
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] sm:w-[680px] sm:h-[680px]"
          >
            <circle
              cx="320"
              cy="320"
              r="290"
              fill="none"
              stroke="#DCE1FF"
              strokeWidth="1.5"
              strokeDasharray="10 14"
              className="motion-spin-slow"
            />
            <circle
              cx="320"
              cy="320"
              r="210"
              fill="none"
              stroke="#C4C5D7"
              strokeWidth="1"
              className="motion-ring-breathe"
            />
            <circle
              cx="320"
              cy="320"
              r="140"
              fill="none"
              stroke="#DCE1FF"
              strokeWidth="1"
              strokeDasharray="4 10"
              className="motion-spin-reverse"
            />
          </svg>

          <div
            className={`relative z-10 max-w-[720px] w-full mx-auto my-auto flex flex-col items-center text-center gap-5 motion-reveal ${
              startReveal.inView ? 'motion-reveal-in' : ''
            }`}
          >
            <h2
              className="font-headline font-semibold text-on-surface text-balance tracking-tight"
              style={{ fontSize: 'clamp(2.4rem, 5vw, 4rem)', lineHeight: 1.06 }}
            >
              Start clear today.
            </h2>
            <p className="font-body text-title-md font-normal text-on-surface-variant">
              Track, budget, report, and ask in one place.
            </p>

            <button
              type="button"
              onClick={() => onNavigate(user ? 'overview' : 'login')}
              className="mt-2 inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded bg-primary text-on-primary font-body text-label-lg transition-colors duration-150 hover:bg-primary-container whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{user ? 'Open app' : 'Log in'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <footer className="relative z-10 max-w-[1200px] w-full mx-auto pt-6 border-t border-outline-variant/70 flex items-center justify-between gap-4 font-body text-body-sm text-on-surface-variant">
            <span className="font-medium text-on-surface">Clearflow</span>
            <span>Expense tracker</span>
          </footer>
        </section>
      </main>
    </div>
  );
}
