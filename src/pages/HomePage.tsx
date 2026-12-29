import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Check,
  FileSpreadsheet,
  Menu,
  Mic,
  Minus,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useFinance } from '../context/FinanceContext';
import { RoutePath } from '../types/finance';
import { formatCurrency } from '../utils/format';
import { HeroDashboardMock } from './home/HeroDashboardMock';
import {
  AI_PROMPTS_PREVIEW,
  COMPARE_ROWS,
  LANDING_NAV,
  LandingSectionId,
  MONTHLY_HISTORY_BARS,
  RECURRING_BILLS_PREVIEW,
  VOICE_DEMO_ITEMS,
} from './home/homeData';

interface HomePageProps {
  onNavigate: (route: RoutePath) => void;
}

const HERO_BACKDROP_URL = '/src/assets/images/clearflow_hero_landscape_1798476551918.jpg';
const CTA_BACKDROP_URL = '/src/assets/images/clearflow_cta_landscape_1798476552243.jpg';

export function HomePage({ onNavigate }: HomePageProps) {
  const { user } = useFinance();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const [savingsTab, setSavingsTab] = useState<'overview' | 'budget'>('overview');
  const [activeVoiceLang, setActiveVoiceLang] = useState<'gu' | 'hi' | 'en'>('gu');
  const [diningLimit, setDiningLimit] = useState(3000);
  const [activeAiPromptId, setActiveAiPromptId] = useState(AI_PROMPTS_PREVIEW[0].id);

  const [calcIncome, setCalcIncome] = useState(100000);
  const [calcReservePct, setCalcReservePct] = useState(30);
  const [calcCycle, setCalcCycle] = useState<'monthly' | 'yearly'>('monthly');

  const activeVoice = useMemo(
    () => VOICE_DEMO_ITEMS.find((v) => v.id === activeVoiceLang) ?? VOICE_DEMO_ITEMS[0],
    [activeVoiceLang]
  );

  const activeAiPrompt = useMemo(
    () => AI_PROMPTS_PREVIEW.find((p) => p.id === activeAiPromptId) ?? AI_PROMPTS_PREVIEW[0],
    [activeAiPromptId]
  );

  const diningSpent = 2680;
  const diningRatio = diningLimit > 0 ? diningSpent / diningLimit : 1;
  const diningPct = Math.min(100, Math.round(diningRatio * 100));
  const diningStatus =
    diningSpent > diningLimit
      ? { label: 'Over', cls: 'text-error' }
      : diningRatio >= 0.85
      ? { label: 'Near limit', cls: 'text-warning' }
      : { label: 'On track', cls: 'text-success' };

  const monthlyReserve = Math.round((calcIncome * calcReservePct) / 100);
  const monthlySpendable = Math.max(0, calcIncome - monthlyReserve);
  const displayedSaving = calcCycle === 'yearly' ? monthlyReserve * 12 : monthlyReserve;

  const scrollToSection = (id: LandingSectionId) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const primaryCtaAction = () => onNavigate(user ? 'overview' : 'login');

  return (
    <div className="min-h-screen w-full bg-surface text-on-surface flex flex-col">
      {/* Sticky 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-surface-container-lowest/95 backdrop-blur-md border-b border-outline-variant/80 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1200px] h-full mx-auto flex items-center justify-between gap-8">
          <BrandMark onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
            {LANDING_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="font-body text-[14px] text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={primaryCtaAction}
              className="hidden md:inline-flex items-center justify-center px-4 py-2 rounded bg-primary text-on-primary font-body text-label-sm hover:bg-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Open app' : 'Get started'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded text-on-surface hover:bg-surface-container-low cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden absolute inset-x-0 top-16 bg-surface-container-lowest border-b border-outline-variant p-4 flex flex-col gap-1 shadow-lg"
          >
            {LANDING_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="text-left px-3 py-2.5 rounded font-body text-body-md text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                primaryCtaAction();
              }}
              className="mt-2 px-4 py-2.5 rounded bg-primary text-on-primary font-body text-label-lg cursor-pointer"
            >
              {user ? 'Open app' : 'Get started'}
            </button>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* 1. Hero with Clearly Visible Full-Bleed Misty Forest Backdrop */}
        <section
          id="overview"
          className="relative overflow-hidden px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 lg:pt-16 pb-12 sm:pb-20"
        >
          <div className="absolute inset-0 pointer-events-none select-none" aria-hidden="true">
            <img
              src={HERO_BACKDROP_URL}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center opacity-100 dark:opacity-50"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-surface/90 via-surface/35 via-[28%] to-surface/5 dark:from-surface/92 dark:via-surface/55 dark:to-surface/35" />
            <div className="absolute inset-x-0 bottom-0 h-20 sm:h-28 bg-gradient-to-t from-surface to-transparent" />
          </div>

          <div className="relative z-10 max-w-[1200px] mx-auto flex flex-col items-center text-center">
            <button
              type="button"
              onClick={() => scrollToSection('voice')}
              className="inline-flex items-center gap-1.5 font-body text-[12px] sm:text-[13px] font-medium text-primary hover:underline mb-4 cursor-pointer"
            >
              <span>English · Hindi · Gujarati voice entry</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <h1
              className="font-headline font-semibold text-on-surface tracking-tight text-balance max-w-[720px]"
              style={{ fontSize: 'clamp(2.15rem, 5vw, 4rem)', lineHeight: 1.06 }}
            >
              See where every rupee goes.
            </h1>

            <p className="mt-4 font-body text-[15px] sm:text-[17px] text-on-surface-variant max-w-[520px] leading-relaxed">
              Monthly saving reserves, category budgets, and voice logging—private and offline-ready.
            </p>

            <div className="mt-6 flex items-center justify-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={primaryCtaAction}
                className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{user ? 'Open app' : 'Start free'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('savings')}
                className="inline-flex items-center justify-center px-5 sm:px-6 py-2.5 sm:py-3 rounded border border-outline-variant bg-surface-container-lowest/95 text-on-surface font-body text-label-lg hover:border-primary/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore
              </button>
            </div>

            <div className="w-full mt-8 sm:mt-14">
              <HeroDashboardMock />
            </div>
          </div>
        </section>

        {/* 2. Monthly Savings Split */}
        <section id="savings" className="px-4 sm:px-6 lg:px-8 py-14 sm:py-20 border-t border-outline-variant/50">
          <div className="max-w-[1080px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5 flex flex-col gap-3">
              <span className="font-body text-[13px] font-medium text-success">Savings</span>
              <h2
                className="font-headline font-semibold text-on-surface tracking-tight text-balance"
                style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)', lineHeight: 1.12 }}
              >
                Save first. Spend what is left.
              </h2>
              <p className="font-body text-[15px] text-on-surface-variant leading-relaxed">
                Lock aside an initial monthly reserve from your income. Every unspent rupee rolls directly into total saved.
              </p>
            </div>

            <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded p-5 sm:p-6 flex flex-col gap-5">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-sm bg-surface-container-low border border-outline-variant/70">
                  {(['overview', 'budget'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setSavingsTab(tab)}
                      className={`px-3 py-1 rounded-xs font-body text-[12px] capitalize transition-colors cursor-pointer ${
                        savingsTab === tab
                          ? 'bg-surface-container-lowest text-on-surface font-medium'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                  Dec 2026
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                <div>
                  <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant">
                    {savingsTab === 'budget' ? 'Income' : 'Reserve'}
                  </span>
                  <div className="font-headline text-[18px] sm:text-[24px] font-semibold text-on-surface tabular-nums mt-0.5">
                    {savingsTab === 'budget' ? '₹1,00,000' : '₹30,000'}
                  </div>
                </div>
                <div>
                  <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant">Spent</span>
                  <div className="font-headline text-[18px] sm:text-[24px] font-semibold text-error tabular-nums mt-0.5">
                    −₹24,805
                  </div>
                </div>
                <div>
                  <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant">
                    {savingsTab === 'budget' ? 'Left' : 'Total saved'}
                  </span>
                  <div className="font-headline text-[18px] sm:text-[24px] font-semibold text-success tabular-nums mt-0.5">
                    {savingsTab === 'budget' ? '₹45,195' : '₹75,195'}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="w-full h-3 rounded-full overflow-hidden flex bg-surface-container">
                  <div className="h-full bg-success" style={{ width: '30%' }} />
                  <div className="h-full bg-primary" style={{ width: '25%' }} />
                  <div className="h-full bg-success/35" style={{ width: '45%' }} />
                </div>
                <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                  30% reserved · 25% spent · 45% unspent budget
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Voice Entry Split */}
        <section id="voice" className="px-4 sm:px-6 lg:px-8 py-14 sm:py-20 border-t border-outline-variant/50">
          <div className="max-w-[1080px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="order-2 lg:order-1 lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded p-5 sm:p-6 flex flex-col gap-4">
              <div className="inline-flex self-start items-center gap-0.5 p-0.5 rounded-sm bg-surface-container-low border border-outline-variant/70">
                {VOICE_DEMO_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveVoiceLang(item.id)}
                    className={`px-3 py-1 rounded-xs font-body text-[12px] transition-colors cursor-pointer whitespace-nowrap ${
                      activeVoiceLang === item.id
                        ? 'bg-surface-container-lowest text-primary font-medium'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="rounded bg-surface-container-low border border-outline-variant/70 px-4 py-3 flex items-center gap-3">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary text-on-primary shrink-0">
                  <Mic className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="font-headline text-[15px] sm:text-[16px] font-medium text-on-surface">
                  “{activeVoice.spoken}”
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                {activeVoice.breakdown.map((row) => (
                  <div
                    key={row.field}
                    className="rounded-sm bg-surface-container-low/60 px-3 py-2 flex flex-col gap-0.5"
                  >
                    <span className="font-body text-[11px] text-on-surface-variant">
                      {row.field}
                    </span>
                    <span className="font-headline text-[14px] font-semibold text-on-surface tabular-nums">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="order-1 lg:order-2 lg:col-span-5 flex flex-col gap-3">
              <span className="font-body text-[13px] font-medium text-primary">Voice entry</span>
              <h2
                className="font-headline font-semibold text-on-surface tracking-tight text-balance"
                style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)', lineHeight: 1.12 }}
              >
                Speak naturally. Confirm and save.
              </h2>
              <p className="font-body text-[15px] text-on-surface-variant leading-relaxed">
                Log expenses in English, Hindi, or Gujarati directly from Overview with an editable draft preview.
              </p>
            </div>
          </div>
        </section>

        {/* 4. Budgets & Recurring Bills */}
        <section id="budgets" className="px-4 sm:px-6 lg:px-8 py-14 sm:py-20 border-t border-outline-variant/50">
          <div className="max-w-[1080px] mx-auto flex flex-col items-center gap-8">
            <div className="text-center flex flex-col items-center gap-2.5">
              <span className="font-body text-[13px] font-medium text-primary">Budgets & bills</span>
              <h2
                className="font-headline font-semibold text-on-surface tracking-tight text-balance"
                style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)', lineHeight: 1.12 }}
              >
                Clear limits for every category.
              </h2>
            </div>

            <div className="w-full bg-surface-container-lowest border border-outline-variant rounded overflow-hidden grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant">
              <div className="p-5 sm:p-7 flex flex-col justify-center gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline text-[15px] font-semibold text-on-surface">
                    Dining budget
                  </span>
                  <span className={`font-body text-[12px] font-medium ${diningStatus.cls}`}>
                    {diningStatus.label}
                  </span>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="font-body text-[13px] text-on-surface-variant tabular-nums">
                    Spent ₹2,680
                  </span>
                  <span className="font-headline text-[24px] font-semibold text-on-surface tabular-nums">
                    {formatCurrency(diningLimit, false, 'INR')}
                  </span>
                </div>

                <input
                  type="range"
                  aria-label="Dining monthly limit"
                  min={1500}
                  max={6000}
                  step={250}
                  value={diningLimit}
                  onChange={(e) => setDiningLimit(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />

                <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      diningSpent > diningLimit
                        ? 'bg-error'
                        : diningRatio >= 0.85
                        ? 'bg-warning'
                        : 'bg-success'
                    }`}
                    style={{ width: `${diningPct}%` }}
                  />
                </div>
              </div>

              <div className="p-5 sm:p-7 bg-surface-container-low/30 flex flex-col divide-y divide-outline-variant/60">
                {RECURRING_BILLS_PREVIEW.map((bill) => (
                  <div key={bill.name} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-body text-[14px] font-medium text-on-surface">
                        {bill.name}
                      </span>
                      <span className="font-body text-[12px] text-on-surface-variant">
                        · {bill.due} · {bill.status}
                      </span>
                    </div>
                    <span className="font-mono text-[13px] text-on-surface tabular-nums shrink-0">
                      {formatCurrency(bill.amount, false, 'INR')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Compact 3-card highlights row */}
            <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-4">
              <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col gap-3">
                <div className="flex items-center gap-1">
                  {AI_PROMPTS_PREVIEW.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActiveAiPromptId(p.id)}
                      className={`px-2 py-0.5 rounded-xs font-body text-[11px] cursor-pointer transition-colors ${
                        activeAiPromptId === p.id
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="font-body text-[13px] text-on-surface">
                  {activeAiPrompt.answer}
                  <strong className="text-primary font-semibold">{activeAiPrompt.metric}</strong>
                </div>
                <div className="flex items-center gap-1.5 font-headline text-[13px] font-semibold text-on-surface pt-1">
                  <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>Ask your finances</span>
                </div>
              </article>

              <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-3">
                <div className="flex flex-col gap-1.5 font-mono text-[12px] text-on-surface-variant">
                  <div className="flex items-center justify-between bg-surface-container-low rounded-sm px-2.5 py-1.5">
                    <span>statement-2026-12.pdf</span>
                    <FileSpreadsheet className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  </div>
                  <div className="flex items-center justify-between bg-surface-container-low rounded-sm px-2.5 py-1.5">
                    <span>backup-2026-12.csv</span>
                    <FileSpreadsheet className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  </div>
                </div>
                <div className="font-headline text-[13px] font-semibold text-on-surface">
                  One-click PDF & CSV exports
                </div>
              </article>

              <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col justify-between gap-3">
                <div className="h-[58px] flex items-end gap-1">
                  {MONTHLY_HISTORY_BARS.map((bar, idx) => (
                    <div
                      key={bar.month}
                      className={`flex-1 rounded-t-xs ${
                        idx === MONTHLY_HISTORY_BARS.length - 1
                          ? 'bg-primary'
                          : 'bg-primary-90 dark:bg-primary/45'
                      }`}
                      style={{ height: `${bar.savedPct}%` }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1.5 font-headline text-[13px] font-semibold text-on-surface">
                  <WifiOff className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>Offline-ready PWA</span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 5. Scenic Framed Interactive Savings Planner */}
        <section id="planner" className="px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="relative max-w-[1080px] mx-auto rounded overflow-hidden border border-outline-variant/80 px-4 py-12 sm:px-8 sm:py-16 bg-surface-container">
            <img
              src={CTA_BACKDROP_URL}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-100 dark:opacity-50 select-none pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-surface/20 dark:bg-surface/45 pointer-events-none"
            />

            <div className="relative z-10 max-w-[860px] mx-auto bg-surface-container-lowest/95 backdrop-blur-sm border border-outline-variant rounded overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant shadow-[0_20px_50px_rgba(16,24,40,0.16)]">
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
                <div>
                  <span className="font-body text-[12px] font-medium text-primary">
                    Savings planner
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2 mt-1">
                    <span className="font-headline text-[32px] sm:text-[38px] font-semibold text-on-surface tabular-nums tracking-tight">
                      {formatCurrency(calcIncome, false, 'INR')}
                    </span>
                    <span className="font-body text-[13px] text-on-surface-variant">/ month</span>
                  </div>
                  <p className="font-body text-[13px] text-on-surface-variant mt-1">
                    Spendable budget: {formatCurrency(monthlySpendable, false, 'INR')}
                  </p>
                </div>

                <input
                  type="range"
                  aria-label="Monthly income"
                  min={20000}
                  max={300000}
                  step={5000}
                  value={calcIncome}
                  onChange={(e) => setCalcIncome(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />

                <div className="flex flex-wrap items-center gap-2">
                  {[10, 20, 30, 40].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setCalcReservePct(pct)}
                      className={`px-3 py-1 rounded-sm font-mono text-[12px] border transition-colors cursor-pointer ${
                        calcReservePct === pct
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container-low text-on-surface-variant border-outline-variant hover:text-on-surface'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4 bg-surface-container-low/40">
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-sm bg-surface-container border border-outline-variant/70">
                  {(['monthly', 'yearly'] as const).map((cycle) => (
                    <button
                      key={cycle}
                      type="button"
                      onClick={() => setCalcCycle(cycle)}
                      className={`px-3 py-1 rounded-xs font-body text-[12px] capitalize transition-colors cursor-pointer ${
                        calcCycle === cycle
                          ? 'bg-surface-container-lowest text-on-surface font-medium'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {cycle}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="font-headline text-[32px] sm:text-[36px] font-semibold text-on-surface tabular-nums leading-none">
                    {formatCurrency(displayedSaving, false, 'INR')}
                  </div>
                  <div className="font-body text-[12px] text-on-surface-variant mt-1.5">
                    saved {calcCycle === 'yearly' ? 'per year' : 'per month'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={primaryCtaAction}
                  className="w-full py-2.5 px-5 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer"
                >
                  {user ? 'Open app' : 'Start free'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Compact Comparison Table */}
        <section id="compare" className="px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="max-w-[1000px] mx-auto flex flex-col items-center gap-8">
            <h2
              className="font-headline font-semibold text-on-surface tracking-tight text-center text-balance"
              style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)', lineHeight: 1.12 }}
            >
              How Clearflow compares.
            </h2>

            <div className="w-full bg-surface-container-lowest border border-outline-variant rounded overflow-x-auto">
              <table className="w-full min-w-[580px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-outline-variant">
                    <th className="py-3.5 px-4 font-headline text-[13px] font-medium text-on-surface-variant w-[32%]">
                      Feature
                    </th>
                    <th className="py-3.5 px-3 font-headline text-[13px] font-semibold text-primary bg-primary-95/70 text-center">
                      Clearflow
                    </th>
                    <th className="py-3.5 px-3 font-headline text-[13px] font-medium text-on-surface text-center">
                      Sheets
                    </th>
                    <th className="py-3.5 px-3 font-headline text-[13px] font-medium text-on-surface text-center">
                      Notes
                    </th>
                    <th className="py-3.5 px-3 font-headline text-[13px] font-medium text-on-surface text-center">
                      Banks
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60 font-body text-[12px]">
                  {COMPARE_ROWS.map((row) => (
                    <tr key={row.feature}>
                      <td className="py-3 px-4 font-medium text-on-surface">{row.feature}</td>
                      {[
                        { col: row.clearflow, isPrimary: true },
                        { col: row.spreadsheets, isPrimary: false },
                        { col: row.notes, isPrimary: false },
                        { col: row.bankApps, isPrimary: false },
                      ].map(({ col, isPrimary }, idx) => (
                        <td
                          key={idx}
                          className={`py-3 px-2 text-center ${isPrimary ? 'bg-primary-95/45' : ''}`}
                        >
                          <div className="inline-flex items-center justify-center gap-1">
                            {col.ok ? (
                              <Check
                                className={`w-3.5 h-3.5 shrink-0 ${isPrimary ? 'text-primary' : 'text-success'}`}
                                aria-hidden="true"
                              />
                            ) : (
                              <Minus className="w-3.5 h-3.5 shrink-0 text-on-surface-variant/50" aria-hidden="true" />
                            )}
                            <span className={isPrimary ? 'text-on-surface font-medium' : 'text-on-surface-variant'}>
                              {col.text}
                            </span>
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 7. Scenic Final CTA */}
        <section id="start" className="px-4 sm:px-6 lg:px-8 pt-2 pb-16 sm:pb-20">
          <div className="relative max-w-[1080px] mx-auto rounded overflow-hidden border border-outline-variant/80 px-4 py-12 sm:py-16 bg-surface-container">
            <img
              src={HERO_BACKDROP_URL}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-bottom opacity-100 dark:opacity-50 select-none pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-surface/15 dark:bg-surface/45 pointer-events-none"
            />

            <div className="relative z-10 max-w-[440px] mx-auto bg-surface-container-lowest/95 backdrop-blur-sm border border-outline-variant rounded p-6 sm:p-8 text-center flex flex-col items-center gap-4 shadow-[0_20px_50px_rgba(16,24,40,0.16)]">
              <h2
                className="font-headline font-semibold text-on-surface tracking-tight text-balance"
                style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)', lineHeight: 1.15 }}
              >
                Start clear today.
              </h2>
              <p className="font-body text-[14px] text-on-surface-variant">
                Sign in with Google and track your first month in seconds.
              </p>
              <button
                type="button"
                onClick={primaryCtaAction}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{user ? 'Open app' : 'Start free'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Clean 4-Column Footer with Oversized Cropped Brand Wordmark */}
      <footer className="relative overflow-hidden border-t border-outline-variant/70 bg-surface-container-lowest px-4 sm:px-6 lg:px-8 pt-12 pb-0">
        <div className="max-w-[1080px] mx-auto flex flex-col gap-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 flex flex-col gap-2.5">
              <BrandMark onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
              <p className="font-body text-[13px] text-on-surface-variant max-w-[240px]">
                Personal budgets, saving reserves, and voice tracking.
              </p>
            </div>

            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6 font-body text-[13px]">
              <div className="flex flex-col gap-2">
                <h3 className="font-headline font-semibold text-on-surface">Product</h3>
                <button type="button" onClick={() => scrollToSection('savings')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Savings</button>
                <button type="button" onClick={() => scrollToSection('voice')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Voice</button>
                <button type="button" onClick={() => scrollToSection('budgets')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Budgets</button>
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="font-headline font-semibold text-on-surface">Tools</h3>
                <button type="button" onClick={() => scrollToSection('planner')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Planner</button>
                <button type="button" onClick={() => scrollToSection('compare')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Compare</button>
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="font-headline font-semibold text-on-surface">App</h3>
                <button type="button" onClick={() => onNavigate('overview')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Overview</button>
                <button type="button" onClick={() => onNavigate('transactions')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Transactions</button>
                <button type="button" onClick={() => onNavigate('statement')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Statements</button>
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="font-headline font-semibold text-on-surface">Account</h3>
                <button type="button" onClick={primaryCtaAction} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  {user ? 'Open app' : 'Sign in'}
                </button>
                <button type="button" onClick={() => onNavigate('profile')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Preferences</button>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-outline-variant/60 flex flex-col sm:flex-row items-center justify-between gap-2 font-body text-[12px] text-on-surface-variant">
            <span>© 2026 Clearflow</span>
            <span>Private · Offline-ready</span>
          </div>

          <div
            aria-hidden="true"
            className="select-none pointer-events-none flex justify-center overflow-hidden leading-none -mt-3 sm:-mt-5"
          >
            <span
              className="font-headline font-semibold tracking-[-0.045em] text-on-surface/[0.08] dark:text-on-surface/[0.09] whitespace-nowrap translate-y-[22%]"
              style={{ fontSize: 'clamp(4.2rem, 18vw, 15.5rem)', lineHeight: 0.85 }}
            >
              Clearflow
            </span>
          </div>
        </div>
      </footer>

      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Back to top"
        title="Back to top"
        tabIndex={showBackToTop ? 0 : -1}
        className={`fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-30 inline-flex items-center justify-center w-10 h-10 rounded border border-outline-variant bg-surface-container-lowest/95 backdrop-blur-sm text-on-surface shadow-md hover:border-primary hover:bg-primary-95 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all duration-200 cursor-pointer ${
          showBackToTop
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-2 pointer-events-none'
        }`}
      >
        <ArrowUp className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
