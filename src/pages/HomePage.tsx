import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  Download,
  FileSpreadsheet,
  Globe,
  Layers,
  Menu,
  Mic,
  Minus,
  PiggyBank,
  ShieldCheck,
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

  // Interactive demo states
  const [savingsTab, setSavingsTab] = useState<'overview' | 'budget' | 'reserve'>('overview');
  const [activeVoiceLang, setActiveVoiceLang] = useState<'gu' | 'hi' | 'en'>('gu');
  const [diningLimit, setDiningLimit] = useState(3000);
  const [activeAiPromptId, setActiveAiPromptId] = useState(AI_PROMPTS_PREVIEW[0].id);

  // Interactive savings calculator state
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
      ? { label: 'Over budget', cls: 'text-error' }
      : diningRatio >= 0.85
      ? { label: 'Near limit', cls: 'text-warning' }
      : { label: 'On track', cls: 'text-success' };

  const monthlyReserve = Math.round((calcIncome * calcReservePct) / 100);
  const monthlySpendable = Math.max(0, calcIncome - monthlyReserve);
  const displayedSaving = calcCycle === 'yearly' ? monthlyReserve * 12 : monthlyReserve;

  const scrollToSection = (id: LandingSectionId) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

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
        {/* 1. Centered Editorial Hero with Full-Bleed Misty Scene Backdrop */}
        <section
          id="overview"
          className="relative overflow-hidden px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 lg:pt-20 pb-16 sm:pb-24"
        >
          {/* Full-bleed edge-to-edge misty landscape fading softly into surface at top and bottom */}
          <div className="absolute inset-0 pointer-events-none select-none" aria-hidden="true">
            <img
              src={HERO_BACKDROP_URL}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center opacity-70 dark:opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-surface via-surface/75 via-[34%] to-surface/10" />
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-surface to-transparent" />
          </div>

          <div className="relative z-10 max-w-[1200px] mx-auto flex flex-col items-center text-center">
            <button
              type="button"
              onClick={() => scrollToSection('voice')}
              className="inline-flex items-center gap-2 font-body text-[13px] text-primary hover:underline mb-5 cursor-pointer"
            >
              <span>Voice entry in English, Hindi, and Gujarati</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <h1
              className="font-headline font-semibold text-on-surface tracking-tight text-balance max-w-[760px]"
              style={{ fontSize: 'clamp(2.4rem, 5.2vw, 4.15rem)', lineHeight: 1.06 }}
            >
              See where every rupee actually goes.
            </h1>

            <p className="mt-5 font-body text-[16px] sm:text-[18px] text-on-surface-variant max-w-[600px] leading-relaxed">
              Personal expense tracking with monthly saving reserves, category budgets, and voice logging. Private to your Google account and ready offline.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={primaryCtaAction}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{user ? 'Open app' : 'Start free'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('savings')}
                className="inline-flex items-center justify-center px-6 py-3 rounded border border-outline-variant bg-surface-container-lowest/90 backdrop-blur-sm text-on-surface font-body text-label-lg hover:border-primary/40 hover:bg-surface-container-lowest transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore features
              </button>
            </div>

            <p className="mt-3.5 font-body text-[12px] text-on-surface-variant">
              Free personal workspace · No credit card · Syncs across devices
            </p>

            <div className="w-full mt-12 sm:mt-16">
              <HeroDashboardMock />
            </div>
          </div>
        </section>

        {/* 2. Split Feature 1 — Monthly Savings Reserve */}
        <section id="savings" className="px-4 sm:px-6 lg:px-8 py-16 sm:py-24 border-t border-outline-variant/50">
          <div className="max-w-[1120px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 flex flex-col gap-5">
              <span className="font-body text-[13px] font-medium text-success">
                Monthly savings
              </span>
              <h2
                className="font-headline font-semibold text-on-surface tracking-tight text-balance"
                style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.65rem)', lineHeight: 1.12 }}
              >
                Save first. Spend what is left.
              </h2>
              <p className="font-body text-[15px] text-on-surface-variant leading-relaxed">
                Enter your salary once and lock aside an initial monthly saving. Clearflow automatically calculates your spendable pool and rolls every unspent rupee straight into your total saved.
              </p>

              <div className="flex flex-col gap-4 pt-2">
                <div className="flex items-start gap-3">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-success-container text-on-success-container shrink-0 mt-0.5">
                    <PiggyBank className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-headline text-[14px] font-semibold text-on-surface">
                      Initial reserve protected first
                    </h3>
                    <p className="font-body text-[13px] text-on-surface-variant mt-0.5">
                      Set ₹30,000 aside from a ₹1,00,000 salary and track your spending strictly against the remaining ₹70,000.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-primary-95 text-primary shrink-0 mt-0.5">
                    <Layers className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-headline text-[14px] font-semibold text-on-surface">
                      Leftover joins total savings
                    </h3>
                    <p className="font-body text-[13px] text-on-surface-variant mt-0.5">
                      Every day you stay under budget increases your real monthly saving total automatically.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-3">
              <div className="bg-surface-container-lowest border border-outline-variant rounded p-5 sm:p-6 flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-0.5 p-0.5 rounded-sm bg-surface-container-low border border-outline-variant/70">
                    {(['overview', 'budget', 'reserve'] as const).map((tab) => (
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
                    December 2026
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      {savingsTab === 'reserve' ? 'Salary' : 'Initial reserve'}
                    </span>
                    <div className="font-headline text-[20px] sm:text-[24px] font-semibold text-on-surface tabular-nums mt-0.5">
                      {savingsTab === 'reserve' ? '₹1,00,000' : '₹30,000'}
                    </div>
                  </div>
                  <div>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      {savingsTab === 'budget' ? 'Spent so far' : 'Expenses'}
                    </span>
                    <div className="font-headline text-[20px] sm:text-[24px] font-semibold text-error tabular-nums mt-0.5">
                      −₹24,805
                    </div>
                  </div>
                  <div>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      {savingsTab === 'budget' ? 'Budget left' : 'Total saved'}
                    </span>
                    <div className="font-headline text-[20px] sm:text-[24px] font-semibold text-success tabular-nums mt-0.5">
                      {savingsTab === 'budget' ? '₹45,195' : '₹75,195'}
                    </div>
                  </div>
                </div>

                {/* Single clean horizontal split bar */}
                <div className="flex flex-col gap-2">
                  <div className="w-full h-3 rounded-full overflow-hidden flex bg-surface-container">
                    <div className="h-full bg-success" style={{ width: '30%' }} />
                    <div className="h-full bg-primary" style={{ width: '25%' }} />
                    <div className="h-full bg-success/35" style={{ width: '45%' }} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 font-body text-[12px] text-on-surface-variant tabular-nums">
                    <span>Reserved 30% · Spent 25% · Unspent budget 45%</span>
                  </div>
                </div>

                <div className="flex flex-col divide-y divide-outline-variant/50 font-body text-[13px] tabular-nums">
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-on-surface-variant">Monthly income</span>
                    <span className="font-mono text-on-surface">₹1,00,000</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-on-surface-variant">Kept aside first</span>
                    <span className="font-mono text-success">₹30,000</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-on-surface-variant">Spending budget remaining</span>
                    <span className="font-mono text-primary">₹45,195</span>
                  </div>
                </div>
              </div>

              <div className="bg-surface-container-lowest border border-outline-variant rounded px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-body text-[13px] font-medium text-on-surface">
                    Reserve updated
                  </div>
                  <div className="font-body text-[12px] text-on-surface-variant truncate">
                    ₹30,000 protected · ₹70,000 spendable budget
                  </div>
                </div>
                <span className="font-mono text-[13px] font-semibold text-success tabular-nums shrink-0">
                  +₹45,195 left
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Split Feature 2 — Voice Logging */}
        <section id="voice" className="px-4 sm:px-6 lg:px-8 py-16 sm:py-24 border-t border-outline-variant/50">
          <div className="max-w-[1120px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="order-2 lg:order-1 lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded p-5 sm:p-6 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-body text-[12px] text-on-surface-variant">
                  Live voice draft preview
                </span>
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-sm bg-surface-container-low border border-outline-variant/70">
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
              </div>

              <div className="rounded bg-surface-container-low border border-outline-variant/70 px-4 py-3.5 flex items-center gap-3">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary text-on-primary shrink-0">
                  <Mic className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="font-body text-[11px] text-on-surface-variant">
                    Spoken phrase ({activeVoice.label})
                  </div>
                  <div className="font-headline text-[16px] font-medium text-on-surface">
                    “{activeVoice.spoken}”
                  </div>
                </div>
              </div>

              <div className="flex flex-col divide-y divide-outline-variant/50">
                {activeVoice.breakdown.map((row) => (
                  <div key={row.field} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="font-body text-[13px] text-on-surface-variant">
                      {row.field}
                    </span>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="font-mono text-[11px] text-on-surface-variant">
                        from “{row.source}”
                      </span>
                      <span className="font-headline text-[13px] font-semibold text-on-surface min-w-[78px] text-right">
                        {row.value}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded bg-surface-container-low/70 px-4 py-2.5 font-body text-[12px] text-on-surface-variant">
                {activeVoice.note}
              </div>
            </div>

            <div className="order-1 lg:order-2 lg:col-span-5 flex flex-col gap-5">
              <span className="font-body text-[13px] font-medium text-primary">
                Multilingual voice entry
              </span>
              <h2
                className="font-headline font-semibold text-on-surface tracking-tight text-balance"
                style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.65rem)', lineHeight: 1.12 }}
              >
                Speak naturally. Logged cleanly.
              </h2>
              <p className="font-body text-[15px] text-on-surface-variant leading-relaxed">
                Tap the mic on Overview and say what you spent in English, Hindi, or Gujarati. Clearflow extracts the item, amount, category, and payment method into an editable draft before saving.
              </p>

              <div className="flex flex-col gap-4 pt-2">
                <div className="flex items-start gap-3">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-primary-95 text-primary shrink-0 mt-0.5">
                    <Globe className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-headline text-[14px] font-semibold text-on-surface">
                      Understands everyday phrasing
                    </h3>
                    <p className="font-body text-[13px] text-on-surface-variant mt-0.5">
                      Handles code-mixed speech like “petrol mate 500 rupee” without forcing English keywords.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-primary-95 text-primary shrink-0 mt-0.5">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-headline text-[14px] font-semibold text-on-surface">
                      Always confirm before saving
                    </h3>
                    <p className="font-body text-[13px] text-on-surface-variant mt-0.5">
                      Review or tweak any amount, date, or category before committing to your ledger.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Centered Feature Panel — Budgets & Recurring Bills */}
        <section id="budgets" className="px-4 sm:px-6 lg:px-8 py-16 sm:py-24 border-t border-outline-variant/50">
          <div className="max-w-[1120px] mx-auto flex flex-col items-center">
            <span className="font-body text-[13px] font-medium text-primary mb-3">
              Budgets & bills
            </span>
            <h2
              className="font-headline font-semibold text-on-surface tracking-tight text-center text-balance max-w-[680px]"
              style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.75rem)', lineHeight: 1.12 }}
            >
              Every category bounded. Kept crystal clear.
            </h2>
            <p className="mt-4 font-body text-[15px] text-on-surface-variant text-center max-w-[560px]">
              Set realistic monthly limits per category and log recurring bills with a single click when they come due.
            </p>

            <div className="w-full mt-10 bg-surface-container-lowest border border-outline-variant rounded overflow-hidden grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant">
              {/* Left: Live Dining Budget Slider */}
              <div className="p-6 sm:p-8 flex flex-col gap-5">
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <div className="font-headline text-[16px] font-semibold text-on-surface">
                      Dining budget simulator
                    </div>
                    <div className="font-body text-[13px] text-on-surface-variant tabular-nums">
                      Spent ₹2,680 so far in December
                    </div>
                  </div>
                  <span className={`font-body text-[13px] font-medium ${diningStatus.cls}`}>
                    {diningStatus.label}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2 pt-2">
                  <label htmlFor="landing-dining-slider" className="font-body text-[13px] text-on-surface-variant">
                    Monthly limit
                  </label>
                  <span className="font-headline text-[26px] font-semibold text-on-surface tabular-nums">
                    {formatCurrency(diningLimit, false, 'INR')}
                  </span>
                </div>

                <input
                  id="landing-dining-slider"
                  type="range"
                  min={1500}
                  max={6000}
                  step={250}
                  value={diningLimit}
                  onChange={(e) => setDiningLimit(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />

                <div className="flex flex-col gap-2">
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
                  <div className="flex items-center justify-between font-body text-[12px] text-on-surface-variant tabular-nums">
                    <span>{diningPct}% used</span>
                    <span>
                      {diningSpent > diningLimit
                        ? `Over by ${formatCurrency(diningSpent - diningLimit, false, 'INR')}`
                        : `${formatCurrency(diningLimit - diningSpent, false, 'INR')} remaining`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Recurring Bills Checklist */}
              <div className="p-6 sm:p-8 flex flex-col gap-4 bg-surface-container-low/30">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline text-[16px] font-semibold text-on-surface">
                    Recurring bills
                  </span>
                  <span className="font-body text-[12px] text-on-surface-variant">
                    December 2026
                  </span>
                </div>
                <div className="flex flex-col divide-y divide-outline-variant/60">
                  {RECURRING_BILLS_PREVIEW.map((bill) => (
                    <div key={bill.name} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-body text-[14px] font-medium text-on-surface">
                          {bill.name}
                        </div>
                        <div className="font-body text-[12px] text-on-surface-variant">
                          {bill.due} · {bill.status}
                        </div>
                      </div>
                      <span className="font-mono text-[13px] text-on-surface tabular-nums shrink-0">
                        {formatCurrency(bill.amount, false, 'INR')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 3-column crisp takeaways */}
            <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-8 pt-10">
              <div>
                <h3 className="font-headline text-[14px] font-semibold text-on-surface">
                  Custom categories & icons
                </h3>
                <p className="font-body text-[13px] text-on-surface-variant mt-1.5 leading-relaxed">
                  Organize spending your way with flexible limits that update live across Overview and Budgets.
                </p>
              </div>
              <div>
                <h3 className="font-headline text-[14px] font-semibold text-on-surface">
                  Safe-to-spend daily pace
                </h3>
                <p className="font-body text-[13px] text-on-surface-variant mt-1.5 leading-relaxed">
                  See exactly how much you can comfortably spend today based on remaining budget and days left.
                </p>
              </div>
              <div>
                <h3 className="font-headline text-[14px] font-semibold text-on-surface">
                  One-tap recurring logs
                </h3>
                <p className="font-body text-[13px] text-on-surface-variant mt-1.5 leading-relaxed">
                  Never miss rent, internet, or subscriptions—log monthly bills without retyping amounts.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Asymmetric Bento Grid (2 + 3 + 2 matching Highseat) */}
        <section id="features" className="px-4 sm:px-6 lg:px-8 py-16 sm:py-24 border-t border-outline-variant/50">
          <div className="max-w-[1120px] mx-auto flex flex-col items-center">
            <span className="font-body text-[13px] font-medium text-primary mb-3">
              Workspace
            </span>
            <h2
              className="font-headline font-semibold text-on-surface tracking-tight text-center text-balance max-w-[680px]"
              style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.75rem)', lineHeight: 1.12 }}
            >
              Budgets, statements, reports. On every account.
            </h2>
            <p className="mt-4 font-body text-[15px] text-on-surface-variant text-center max-w-[560px]">
              Everything you need to track cashflow clearly without clutter or paywalls.
            </p>

            <div className="w-full mt-10 flex flex-col gap-5">
              {/* Row 1: 2 Wide Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <article className="bg-surface-container-lowest border border-outline-variant rounded p-6 flex flex-col gap-5">
                  <div className="grid grid-cols-4 gap-2 items-end h-[120px] pt-4 px-2 rounded bg-surface-container-low/70">
                    {[
                      { label: 'Income', val: '₹100k', pct: 100, cls: 'bg-primary' },
                      { label: 'Reserve', val: '₹30k', pct: 38, cls: 'bg-success' },
                      { label: 'Spent', val: '₹24.8k', pct: 32, cls: 'bg-warning' },
                      { label: 'Saved', val: '₹75.2k', pct: 76, cls: 'bg-primary/80' },
                    ].map((step) => (
                      <div key={step.label} className="flex flex-col items-center justify-end h-full gap-1.5 pb-2">
                        <span className="font-mono text-[10px] text-on-surface tabular-nums">
                          {step.val}
                        </span>
                        <div className={`w-full rounded-t-xs ${step.cls}`} style={{ height: `${step.pct}%` }} />
                        <span className="font-body text-[11px] text-on-surface-variant">
                          {step.label}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <h3 className="font-headline text-[16px] font-semibold text-on-surface">
                      Monthly cashflow breakdown
                    </h3>
                    <p className="font-body text-[13px] text-on-surface-variant mt-1">
                      See income split cleanly across initial reserve, spending, and total saved at a glance.
                    </p>
                  </div>
                </article>

                <article className="bg-surface-container-lowest border border-outline-variant rounded p-6 flex flex-col gap-5">
                  <div className="h-[120px] rounded bg-surface-container-low/70 p-4 flex flex-col justify-center gap-2.5">
                    <div className="flex items-center justify-between font-body text-[13px]">
                      <span className="text-on-surface-variant">Supported currencies</span>
                      <span className="font-mono text-on-surface">₹ · $ · € · £</span>
                    </div>
                    <div className="flex items-center justify-between font-body text-[13px]">
                      <span className="text-on-surface-variant">Date formats</span>
                      <span className="font-mono text-on-surface">DD/MM/YYYY</span>
                    </div>
                    <div className="flex items-center justify-between font-body text-[13px]">
                      <span className="text-on-surface-variant">Appearance</span>
                      <span className="font-mono text-on-surface">Light · Dark · System</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-headline text-[16px] font-semibold text-on-surface">
                      Built for your currency & format
                    </h3>
                    <p className="font-body text-[13px] text-on-surface-variant mt-1">
                      Switch between INR, USD, EUR, or GBP and choose your preferred date style in Profile.
                    </p>
                  </div>
                </article>
              </div>

              {/* Row 2: 3 Compact Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col gap-4">
                  <div className="h-[116px] rounded bg-surface-container-low/70 p-3.5 flex flex-col justify-center gap-2 font-body text-[12px]">
                    <div className="flex items-center justify-between">
                      <span className="text-on-surface">Fresh Market</span>
                      <span className="font-mono text-on-surface-variant">UPI</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-on-surface">City Metro</span>
                      <span className="font-mono text-on-surface-variant">Cash</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-on-surface">Roast & Co.</span>
                      <span className="font-mono text-on-surface-variant">Card</span>
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 font-headline text-[15px] font-semibold text-on-surface">
                      <CalendarClock className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                      <span>Searchable ledger</span>
                    </div>
                    <p className="font-body text-[13px] text-on-surface-variant mt-1">
                      Filter by category, payment method, date, or type in seconds.
                    </p>
                  </div>
                </article>

                <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col gap-4">
                  <div className="h-[116px] rounded bg-surface-container-low/70 p-3.5 flex items-end gap-1.5">
                    {[35, 58, 28, 72, 44, 88, 62].map((h, idx) => (
                      <div
                        key={idx}
                        className={`flex-1 rounded-t-xs ${idx === 5 ? 'bg-primary' : 'bg-primary-90 dark:bg-primary/40'}`}
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 font-headline text-[15px] font-semibold text-on-surface">
                      <Download className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                      <span>Instant month picker</span>
                    </div>
                    <p className="font-body text-[13px] text-on-surface-variant mt-1">
                      Jump straight to any month or year across Overview, Budgets, and Statements.
                    </p>
                  </div>
                </article>

                <article className="bg-surface-container-lowest border border-outline-variant rounded p-5 flex flex-col gap-4">
                  <div className="h-[116px] rounded bg-surface-container-low/70 p-3 flex flex-col justify-between gap-2">
                    <div className="flex items-center gap-1 overflow-x-auto">
                      {AI_PROMPTS_PREVIEW.map((p, idx) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setActiveAiPromptId(p.id)}
                          className={`px-2 py-0.5 rounded-xs font-body text-[11px] whitespace-nowrap cursor-pointer transition-colors ${
                            activeAiPromptId === p.id
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container-lowest text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          Q{idx + 1}
                        </button>
                      ))}
                    </div>
                    <div className="font-body text-[12px] text-on-surface leading-snug">
                      {activeAiPrompt.answer}
                      <strong className="font-semibold text-primary">{activeAiPrompt.metric}</strong>
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 font-headline text-[15px] font-semibold text-on-surface">
                      <Sparkles className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                      <span>Ask your finances</span>
                    </div>
                    <p className="font-body text-[13px] text-on-surface-variant mt-1">
                      Ask plain-language questions about your spending trends and savings.
                    </p>
                  </div>
                </article>
              </div>

              {/* Row 3: 2 Wide Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <article className="bg-surface-container-lowest border border-outline-variant rounded p-6 flex flex-col gap-5">
                  <div className="rounded bg-surface-container-low/70 p-4 flex flex-col gap-2.5">
                    {[
                      { file: 'statement-2026-12.pdf', desc: 'Formatted monthly summary' },
                      { file: 'transactions-2026-12.csv', desc: 'Full spreadsheet export' },
                    ].map((item) => (
                      <div
                        key={item.file}
                        className="flex items-center justify-between gap-3 bg-surface-container-lowest border border-outline-variant/70 rounded-sm px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-[12px] text-on-surface truncate">
                            {item.file}
                          </div>
                          <div className="font-body text-[11px] text-on-surface-variant">
                            {item.desc}
                          </div>
                        </div>
                        <FileSpreadsheet className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                      </div>
                    ))}
                  </div>
                  <div>
                    <h3 className="font-headline text-[16px] font-semibold text-on-surface">
                      PDF & CSV exports anytime
                    </h3>
                    <p className="font-body text-[13px] text-on-surface-variant mt-1">
                      Generate clean monthly statements or download raw CSV backups whenever you need them.
                    </p>
                  </div>
                </article>

                <article className="bg-surface-container-lowest border border-outline-variant rounded p-6 flex flex-col gap-5">
                  <div className="h-[112px] rounded bg-surface-container-low/70 px-3 pt-4 pb-2 flex items-end gap-1.5">
                    {MONTHLY_HISTORY_BARS.map((bar, idx) => (
                      <div key={bar.month} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                        <div
                          className={`w-full rounded-t-xs ${
                            idx === MONTHLY_HISTORY_BARS.length - 1
                              ? 'bg-primary'
                              : 'bg-primary-90 dark:bg-primary/45'
                          }`}
                          style={{ height: `${bar.savedPct}%` }}
                        />
                        <span className="font-mono text-[9px] text-on-surface-variant">
                          {bar.month[0]}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 font-headline text-[16px] font-semibold text-on-surface">
                      <WifiOff className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                      <span>Installable offline PWA</span>
                    </div>
                    <p className="font-body text-[13px] text-on-surface-variant mt-1">
                      Install Clearflow on phone or desktop and keep full history synced smoothly across devices.
                    </p>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Interactive Savings Planner (Highseat Pricing Slider Layout) */}
        <section id="planner" className="px-4 sm:px-6 lg:px-8 py-16 sm:py-24 border-t border-outline-variant/50">
          <div className="max-w-[1000px] mx-auto flex flex-col items-center">
            <span className="font-body text-[13px] font-medium text-primary mb-3">
              Savings planner
            </span>
            <h2
              className="font-headline font-semibold text-on-surface tracking-tight text-center text-balance"
              style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.75rem)', lineHeight: 1.12 }}
            >
              Plan your reserve. Know your real budget.
            </h2>
            <p className="mt-4 font-body text-[15px] text-on-surface-variant text-center max-w-[560px]">
              Slide your monthly income to preview how much stays protected versus available to spend.
            </p>

            <div className="w-full mt-10 bg-surface-container-lowest border border-outline-variant rounded overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant">
              {/* Left: Slider */}
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-headline text-[34px] sm:text-[40px] font-semibold text-on-surface tabular-nums tracking-tight">
                      {formatCurrency(calcIncome, false, 'INR')}
                    </span>
                    <span className="font-body text-[14px] text-on-surface-variant">
                      monthly income
                    </span>
                  </div>
                  <p className="font-body text-[13px] text-on-surface-variant">
                    Spendable budget: {formatCurrency(monthlySpendable, false, 'INR')} / month
                  </p>
                </div>

                <div className="flex flex-col gap-3">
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
                  <div className="flex justify-between font-mono text-[11px] text-on-surface-variant tabular-nums">
                    <span>₹20k</span>
                    <span>₹100k</span>
                    <span>₹200k</span>
                    <span>₹300k</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-body text-[12px] text-on-surface-variant mr-1">
                    Save first:
                  </span>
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

              {/* Right: Summary & CTA */}
              <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-5 bg-surface-container-low/30">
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
                  <div className="font-headline text-[36px] font-semibold text-on-surface tabular-nums leading-none">
                    {formatCurrency(displayedSaving, false, 'INR')}
                  </div>
                  <div className="font-body text-[13px] text-on-surface-variant mt-2">
                    protected {calcCycle === 'yearly' ? 'every year' : 'every month'} ({calcReservePct}% reserve)
                  </div>
                </div>

                <button
                  type="button"
                  onClick={primaryCtaAction}
                  className="w-full py-3 px-5 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer"
                >
                  {user ? 'Open my workspace' : 'Start tracking free'}
                </button>

                <span className="font-body text-[12px] text-on-surface-variant">
                  Free forever · Private Google sign-in
                </span>
              </div>
            </div>

            <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3 pt-8 font-body text-[13px] text-on-surface-variant">
              {[
                'Unlimited categories',
                'Monthly saving reserve',
                'English, Hindi & Gujarati voice',
                'PDF & CSV statements',
                'Recurring bill tracker',
                'Offline-ready PWA',
              ].map((perk) => (
                <div key={perk} className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                  <span>{perk}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Comparison Table (Highseat Highlighted Column Style) */}
        <section id="compare" className="px-4 sm:px-6 lg:px-8 py-16 sm:py-24 border-t border-outline-variant/50">
          <div className="max-w-[1040px] mx-auto flex flex-col items-center">
            <span className="font-body text-[13px] font-medium text-primary mb-3">
              Compare
            </span>
            <h2
              className="font-headline font-semibold text-on-surface tracking-tight text-center text-balance"
              style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.75rem)', lineHeight: 1.12 }}
            >
              How Clearflow compares.
            </h2>
            <p className="mt-4 font-body text-[15px] text-on-surface-variant text-center max-w-[540px]">
              Built specifically for clear personal cashflow—without manual spreadsheets or noisy bank feeds.
            </p>

            <div className="w-full mt-10 bg-surface-container-lowest border border-outline-variant rounded overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-outline-variant">
                    <th className="py-4 px-5 font-headline text-[13px] font-medium text-on-surface-variant w-[28%]">
                      Capability
                    </th>
                    <th className="py-4 px-4 font-headline text-[14px] font-semibold text-primary bg-primary-95/70 text-center w-[18%]">
                      Clearflow
                    </th>
                    <th className="py-4 px-4 font-headline text-[13px] font-medium text-on-surface text-center w-[18%]">
                      Spreadsheets
                    </th>
                    <th className="py-4 px-4 font-headline text-[13px] font-medium text-on-surface text-center w-[18%]">
                      Notes app
                    </th>
                    <th className="py-4 px-4 font-headline text-[13px] font-medium text-on-surface text-center w-[18%]">
                      Bank apps
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60 font-body text-[12px]">
                  {COMPARE_ROWS.map((row) => (
                    <tr key={row.feature}>
                      <td className="py-3.5 px-5 font-medium text-on-surface">
                        {row.feature}
                      </td>
                      {[
                        { col: row.clearflow, isPrimary: true },
                        { col: row.spreadsheets, isPrimary: false },
                        { col: row.notes, isPrimary: false },
                        { col: row.bankApps, isPrimary: false },
                      ].map(({ col, isPrimary }, idx) => (
                        <td
                          key={idx}
                          className={`py-3.5 px-3 text-center align-middle ${
                            isPrimary ? 'bg-primary-95/50' : ''
                          }`}
                        >
                          <div className="flex flex-col items-center gap-1">
                            {col.ok ? (
                              <Check
                                className={`w-4 h-4 ${isPrimary ? 'text-primary' : 'text-success'}`}
                                aria-hidden="true"
                              />
                            ) : (
                              <Minus className="w-4 h-4 text-on-surface-variant/60" aria-hidden="true" />
                            )}
                            <span
                              className={
                                isPrimary ? 'text-on-surface font-medium' : 'text-on-surface-variant'
                              }
                            >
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

        {/* 8. Scenic Framed Final CTA Banner */}
        <section id="start" className="px-4 sm:px-6 lg:px-8 pt-6 pb-16 sm:pb-24">
          <div className="relative max-w-[1120px] mx-auto rounded overflow-hidden border border-outline-variant/80 px-4 py-14 sm:py-20 bg-surface-container">
            <img
              src={CTA_BACKDROP_URL}
              alt="Serene misty highland meadow and mountains"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-white/10 dark:bg-[#0F1117]/55 pointer-events-none"
            />

            <div className="relative z-10 max-w-[520px] mx-auto bg-surface-container-lowest/95 backdrop-blur-sm border border-outline-variant rounded p-7 sm:p-10 text-center flex flex-col items-center gap-4 shadow-[0_20px_50px_rgba(16,24,40,0.16)]">
              <h2
                className="font-headline font-semibold text-on-surface tracking-tight text-balance"
                style={{ fontSize: 'clamp(1.65rem, 3vw, 2.25rem)', lineHeight: 1.15 }}
              >
                Start clear today. Own every month.
              </h2>
              <p className="font-body text-[14px] text-on-surface-variant max-w-[400px] leading-relaxed">
                Sign in with Google, set your monthly saving reserve, and log your first entry in seconds.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={primaryCtaAction}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{user ? 'Open app' : 'Start free'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('overview')}
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-body text-label-lg hover:bg-surface-container-low transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Back to top
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean 4-Column Footer with Oversized Cropped Brand Wordmark */}
      <footer className="relative overflow-hidden border-t border-outline-variant/70 bg-surface-container-lowest px-4 sm:px-6 lg:px-8 pt-14 pb-0">
        <div className="max-w-[1120px] mx-auto flex flex-col gap-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 flex flex-col gap-3">
              <BrandMark onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
              <p className="font-body text-[13px] text-on-surface-variant max-w-[260px] leading-relaxed">
                Personal expense tracking with monthly saving reserves, budgets, and voice logging.
              </p>
            </div>

            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6 font-body text-[13px]">
              <div className="flex flex-col gap-2.5">
                <h3 className="font-headline font-semibold text-on-surface">Product</h3>
                <button type="button" onClick={() => scrollToSection('savings')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  Monthly savings
                </button>
                <button type="button" onClick={() => scrollToSection('voice')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  Voice entry
                </button>
                <button type="button" onClick={() => scrollToSection('budgets')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  Budgets
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                <h3 className="font-headline font-semibold text-on-surface">Explore</h3>
                <button type="button" onClick={() => scrollToSection('features')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  Workspace
                </button>
                <button type="button" onClick={() => scrollToSection('planner')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  Savings planner
                </button>
                <button type="button" onClick={() => scrollToSection('compare')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  Compare
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                <h3 className="font-headline font-semibold text-on-surface">App</h3>
                <button type="button" onClick={() => onNavigate('overview')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  Overview
                </button>
                <button type="button" onClick={() => onNavigate('transactions')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  Transactions
                </button>
                <button type="button" onClick={() => onNavigate('statement')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  Statements
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                <h3 className="font-headline font-semibold text-on-surface">Account</h3>
                <button type="button" onClick={primaryCtaAction} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  {user ? 'Open app' : 'Sign in'}
                </button>
                <button type="button" onClick={() => onNavigate('profile')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">
                  Preferences
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-outline-variant/60 flex flex-col sm:flex-row items-center justify-between gap-2 font-body text-[12px] text-on-surface-variant">
            <span>© 2026 Clearflow. All rights reserved.</span>
            <span>Private · Works offline · Export anytime</span>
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
    </div>
  );
}
