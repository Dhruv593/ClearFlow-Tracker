import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Check,
  FileSpreadsheet,
  Menu,
  MessageSquareText,
  Mic,
  Minus,
  RefreshCw,
  Send,
  WifiOff,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useFinance } from '../context/FinanceContext';
import { RoutePath } from '../types/finance';
import { formatCurrency } from '../utils/format';
import { HeroDashboardMock } from './home/HeroDashboardMock';
import { MotionReveal } from './home/MotionReveal';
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

/* Landing-page-only frosted glass surface styles */
const GLASS_OVER_SCENE =
  'bg-white/62 dark:bg-slate-900/58 backdrop-blur-xl border border-white/70 dark:border-white/15 shadow-[0_20px_54px_-16px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.14)]';

const GLASS_ON_CANVAS =
  'bg-white/72 dark:bg-surface-container-lowest/62 backdrop-blur-lg border border-white/80 dark:border-white/12 shadow-[0_14px_40px_-16px_rgba(15,23,42,0.1),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_18px_48px_-16px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]';

const GLASS_INNER_TILE =
  'bg-white/55 dark:bg-white/[0.06] backdrop-blur-md border border-white/60 dark:border-white/12';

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
  const openAssistantAction = () => onNavigate(user ? 'assistant' : 'login');

  return (
    <div className="min-h-screen w-full bg-surface text-on-surface flex flex-col">
      {/* Click-Away Backdrop for Mobile Menu */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 md:hidden bg-black/15 backdrop-blur-[2px]"
        />
      )}

      {/* Floating Frosted Glass Navbar */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-2.5 sm:pt-3 pointer-events-none">
        <div className="pointer-events-auto max-w-[1160px] mx-auto h-14 px-4 sm:px-5 rounded-lg bg-white/60 dark:bg-slate-900/55 backdrop-blur-xl border border-white/70 dark:border-white/15 shadow-[0_10px_32px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] flex items-center justify-between gap-6">
          <BrandMark onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
            {LANDING_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="font-body text-[14px] font-medium text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={primaryCtaAction}
              className="hidden md:inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-body text-[13px] font-medium hover:bg-primary-container shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{user ? 'Open app' : 'Get started'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded text-on-surface hover:bg-white/50 dark:hover:bg-white/10 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="pointer-events-auto md:hidden absolute inset-x-3 sm:inset-x-6 top-full mt-2 max-w-[1160px] mx-auto rounded-lg bg-white/75 dark:bg-slate-900/75 backdrop-blur-2xl border border-white/75 dark:border-white/15 p-3 flex flex-col gap-1 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)]"
          >
            {LANDING_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="text-left px-3 py-2.5 rounded font-body text-body-md text-on-surface hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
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
              className="mt-1.5 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded bg-primary text-on-primary font-body text-label-lg cursor-pointer"
            >
              <span>{user ? 'Open app' : 'Get started'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </nav>
        )}
      </header>

      <main className="flex-1 -mt-[68px]">
        {/* 1. HERO — Scene + Glass Frame */}
        <section
          id="overview"
          className="relative overflow-hidden px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 lg:pt-32 pb-14 sm:pb-24"
        >
          <div className="absolute inset-0 pointer-events-none select-none" aria-hidden="true">
            <img
              src={HERO_BACKDROP_URL}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center opacity-100 dark:opacity-50"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-surface/92 via-surface/52 via-[36%] to-surface/5 dark:from-surface/92 dark:via-surface/60 dark:to-surface/35" />
            <div className="absolute inset-x-0 bottom-0 h-28 sm:h-36 bg-gradient-to-t from-surface via-surface/65 to-transparent" />

            {/* Subtle architectural flow arcs */}
            <svg
              viewBox="0 0 1440 760"
              className="hidden sm:block absolute inset-x-0 top-6 w-full max-w-[1440px] mx-auto opacity-60 dark:opacity-40"
              fill="none"
            >
              <circle
                cx="720"
                cy="340"
                r="290"
                stroke="var(--color-primary)"
                strokeOpacity="0.16"
                strokeWidth="1"
                strokeDasharray="6 10"
                className="motion-spin-slow"
              />
              <circle
                cx="720"
                cy="340"
                r="380"
                stroke="var(--color-success)"
                strokeOpacity="0.12"
                strokeWidth="1"
                strokeDasharray="4 14"
                className="motion-spin-reverse"
              />
              <path
                d="M -40 420 C 260 280, 480 480, 720 330 C 960 180, 1180 390, 1480 250"
                stroke="var(--color-primary)"
                strokeOpacity="0.22"
                strokeWidth="1.25"
                className="motion-dash-live"
              />
            </svg>
          </div>

          <div className="relative z-10 max-w-[1200px] mx-auto flex flex-col items-center text-center">
            <h1
              className="motion-hero-in font-headline font-semibold text-on-surface tracking-[-0.04em] text-balance max-w-[780px]"
              style={{ fontSize: 'clamp(2.35rem, 5.6vw, 4.5rem)', lineHeight: 1.03, animationDelay: '70ms' }}
            >
              See where every rupee goes
            </h1>

            <p
              className="motion-hero-in mt-4 sm:mt-5 font-body text-[15px] sm:text-[18px] text-on-surface-variant max-w-[540px] leading-relaxed"
              style={{ animationDelay: '140ms' }}
            >
              Monthly saving reserves, category budgets, and auto-resetting EMIs — private and offline ready
            </p>

            <div
              className="motion-hero-in mt-7 flex items-center justify-center gap-3"
              style={{ animationDelay: '210ms' }}
            >
              <button
                type="button"
                onClick={primaryCtaAction}
                className="group inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3 rounded bg-primary text-on-primary font-body text-[14px] font-medium hover:bg-primary-container shadow-[0_12px_30px_-8px_rgba(37,99,235,0.5)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{user ? 'Open app' : 'Start free'}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('savings')}
                className={`inline-flex items-center justify-center px-6 sm:px-7 py-3 rounded font-body text-[14px] font-medium text-on-surface hover:border-primary/50 transition-all whitespace-nowrap shrink-0 cursor-pointer ${GLASS_OVER_SCENE}`}
              >
                Explore
              </button>
            </div>

            <div className="relative w-full mt-10 sm:mt-16 motion-hero-in" style={{ animationDelay: '280ms' }}>
              {/* Delicate floating glass callouts on wide desktop */}
              <div
                aria-hidden="true"
                className={`hidden xl:flex flex-col items-start gap-0.5 px-3.5 py-2.5 rounded-md absolute -left-8 top-14 z-20 motion-float ${GLASS_OVER_SCENE}`}
              >
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-success">
                  Reserve locked
                </span>
                <span className="font-headline text-[15px] font-semibold text-on-surface tabular-nums">
                  ₹30,000 / mo
                </span>
              </div>

              <div
                aria-hidden="true"
                className={`hidden xl:flex flex-col items-start gap-0.5 px-3.5 py-2.5 rounded-md absolute -right-8 bottom-20 z-20 motion-float ${GLASS_OVER_SCENE}`}
                style={{ animationDelay: '1.8s' }}
              >
                <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.06em] text-primary">
                  <RefreshCw className="w-2.5 h-2.5 motion-spin-slow" />
                  EMI resets monthly
                </span>
                <span className="font-headline text-[14px] font-semibold text-on-surface tabular-nums">
                  15th · 6/24 paid
                </span>
              </div>

              <HeroDashboardMock />
            </div>
          </div>
        </section>

        {/* 2. SAVINGS — Clean Canvas + Frosted Glass Card */}
        <section id="savings" className="relative px-4 sm:px-6 lg:px-8 py-16 sm:py-24 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-[8%] -translate-y-1/2 w-[380px] h-[280px] rounded-full bg-emerald-400/14 dark:bg-emerald-500/12 blur-[90px] motion-ring-breathe"
          />
          <MotionReveal className="relative z-10 max-w-[1120px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
            <div className="lg:col-span-5 flex flex-col gap-3.5">
              <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-success">
                Savings
              </span>
              <h2
                className="font-headline font-semibold text-on-surface tracking-[-0.03em] text-balance"
                style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.75rem)', lineHeight: 1.08 }}
              >
                Save first, spend what is left
              </h2>
              <p className="font-body text-[15px] text-on-surface-variant leading-relaxed">
                Lock aside an initial monthly reserve from your income and every unspent rupee rolls directly into total saved
              </p>
            </div>

            <div className={`relative overflow-hidden lg:col-span-7 rounded-lg p-5 sm:p-7 flex flex-col gap-5 ${GLASS_ON_CANVAS}`}>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-success/45 to-transparent motion-scan-x"
              />
              <div className="flex items-center justify-between gap-2">
                <div className={`inline-flex items-center gap-0.5 p-0.5 rounded ${GLASS_INNER_TILE}`}>
                  {(['overview', 'budget'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setSavingsTab(tab)}
                      className={`px-3 py-1 rounded-sm font-body text-[12px] capitalize transition-colors cursor-pointer ${
                        savingsTab === tab
                          ? 'bg-white/90 dark:bg-slate-800 text-on-surface font-medium shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                  Dec 2026
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-5">
                <div>
                  <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant">
                    {savingsTab === 'budget' ? 'Income' : 'Reserve'}
                  </span>
                  <div className="font-headline text-[18px] sm:text-[26px] font-semibold text-on-surface tabular-nums tracking-tight mt-0.5">
                    {savingsTab === 'budget' ? '₹1,00,000' : '₹30,000'}
                  </div>
                </div>
                <div>
                  <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant">Spent</span>
                  <div className="font-headline text-[18px] sm:text-[26px] font-semibold text-error tabular-nums tracking-tight mt-0.5">
                    −₹24,805
                  </div>
                </div>
                <div>
                  <span className="font-body text-[11px] sm:text-[12px] text-on-surface-variant">
                    {savingsTab === 'budget' ? 'Left' : 'Total saved'}
                  </span>
                  <div className="font-headline text-[18px] sm:text-[26px] font-semibold text-success tabular-nums tracking-tight mt-0.5">
                    {savingsTab === 'budget' ? '₹45,195' : '₹75,195'}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-surface-container/80">
                  <div className="h-full bg-success transition-all duration-500" style={{ width: '30%' }} />
                  <div className="h-full bg-primary transition-all duration-500" style={{ width: '25%' }} />
                  <div className="h-full bg-success/35 transition-all duration-500" style={{ width: '45%' }} />
                </div>

                {/* Animated money-flow connectors */}
                <svg
                  viewBox="0 0 600 32"
                  className="w-full h-6 opacity-75"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M 90 2 C 90 22, 180 14, 180 28"
                    stroke="var(--color-success)"
                    strokeOpacity="0.65"
                    strokeWidth="1.4"
                    className="motion-dash-live"
                  />
                  <path
                    d="M 255 2 C 255 20, 315 16, 315 28"
                    stroke="var(--color-primary)"
                    strokeOpacity="0.65"
                    strokeWidth="1.4"
                    className="motion-dash-live"
                  />
                  <path
                    d="M 465 2 C 465 22, 390 14, 390 28"
                    stroke="var(--color-success)"
                    strokeOpacity="0.45"
                    strokeWidth="1.4"
                    className="motion-dash-live"
                  />
                </svg>

                <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                  30% reserved · 25% spent · 45% unspent budget
                </span>
              </div>
            </div>
          </MotionReveal>
        </section>

        {/* 3. VOICE ENTRY — Scenic Band + True Glassmorphism */}
        <section id="voice" className="px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
          <div className="relative max-w-[1160px] mx-auto rounded-lg overflow-hidden border border-white/60 dark:border-white/12 px-5 py-12 sm:px-10 sm:py-16 shadow-[0_22px_60px_-24px_rgba(15,23,42,0.2)]">
            <img
              src={CTA_BACKDROP_URL}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-right opacity-100 dark:opacity-55 select-none pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-white/55 via-white/25 to-white/10 dark:from-slate-950/65 dark:via-slate-950/40 dark:to-slate-950/35 pointer-events-none"
            />

            <MotionReveal className="relative z-10 max-w-[1040px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className={`order-2 lg:order-1 lg:col-span-7 rounded-lg p-5 sm:p-7 flex flex-col gap-4 ${GLASS_OVER_SCENE}`}>
                <div className={`inline-flex self-start items-center gap-0.5 p-0.5 rounded ${GLASS_INNER_TILE}`}>
                  {VOICE_DEMO_ITEMS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveVoiceLang(item.id)}
                      className={`px-3 py-1 rounded-sm font-body text-[12px] transition-colors cursor-pointer whitespace-nowrap ${
                        activeVoiceLang === item.id
                          ? 'bg-white/90 dark:bg-slate-800 text-primary font-medium shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className={`rounded-md px-4 py-3.5 flex items-center gap-3 ${GLASS_INNER_TILE}`}>
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary text-on-primary shadow-[0_6px_16px_-4px_rgba(37,99,235,0.5)] shrink-0">
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="font-headline text-[15px] sm:text-[17px] font-medium text-on-surface tracking-tight truncate">
                      “{activeVoice.spoken}”
                    </span>
                  </div>
                  {/* Live waveform equalizer bars */}
                  <div className="hidden sm:flex items-end gap-0.5 h-5 shrink-0" aria-hidden="true">
                    {[12, 18, 10, 20, 14].map((h, idx) => (
                      <span
                        key={idx}
                        className="w-1 rounded-full bg-primary/70 motion-bar-live"
                        style={{
                          height: `${h}px`,
                          animationDelay: `${idx * 180}ms`,
                          animationDuration: `${1.4 + (idx % 3) * 0.35}s`,
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-white/50 dark:divide-white/10 rounded-md border border-white/60 dark:border-white/12 overflow-hidden bg-white/40 dark:bg-white/[0.04]">
                  {activeVoice.breakdown.map((row) => (
                    <div key={row.field} className="px-3 py-2.5 flex flex-col gap-0.5">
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

              <div className={`order-1 lg:order-2 lg:col-span-5 rounded-lg p-6 sm:p-7 flex flex-col gap-3.5 ${GLASS_OVER_SCENE}`}>
                <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-primary">
                  Voice entry
                </span>
                <h2
                  className="font-headline font-semibold text-on-surface tracking-[-0.03em] text-balance"
                  style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.75rem)', lineHeight: 1.08 }}
                >
                  Speak naturally, confirm and save
                </h2>
                <p className="font-body text-[15px] text-on-surface/90 leading-relaxed">
                  Log expenses in English, Hindi, or Gujarati directly from Overview with an editable draft preview
                </p>
              </div>
            </MotionReveal>
          </div>
        </section>

        {/* 4. ASK AI — Dedicated Interactive Showcase (Clean Canvas + Frosted Glass) */}
        <section id="ask-ai" className="relative px-4 sm:px-6 lg:px-8 py-16 sm:py-24 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-[10%] -translate-y-1/2 w-[380px] h-[280px] rounded-full bg-blue-400/14 dark:bg-blue-500/14 blur-[90px] motion-ring-breathe"
          />
          <MotionReveal className="relative z-10 max-w-[1120px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
            <div className="lg:col-span-5 flex flex-col gap-3.5">
              <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-primary inline-flex items-center gap-1.5">
                <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Chat</span>
              </span>
              <h2
                className="font-headline font-semibold text-on-surface tracking-[-0.03em] text-balance"
                style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.75rem)', lineHeight: 1.08 }}
              >
                Ask anything about your money
              </h2>
              <p className="font-body text-[15px] text-on-surface-variant leading-relaxed">
                Get instant answers on your monthly savings, category limits, and spending trends by typing or voice
              </p>
              <button
                type="button"
                onClick={openAssistantAction}
                className="group self-start mt-1 inline-flex items-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary font-body text-[14px] font-medium hover:bg-primary-container shadow-[0_8px_22px_-6px_rgba(37,99,235,0.45)] transition-all cursor-pointer"
              >
                <span>{user ? 'Open Chat' : 'Try Chat'}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
            </div>

            <div className={`lg:col-span-7 rounded-lg p-5 sm:p-6 flex flex-col gap-4 ${GLASS_ON_CANVAS}`}>
              {/* Prompt Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {AI_PROMPTS_PREVIEW.map((prompt) => {
                  const active = prompt.id === activeAiPromptId;
                  return (
                    <button
                      key={prompt.id}
                      type="button"
                      onClick={() => setActiveAiPromptId(prompt.id)}
                      className={`px-3 py-1.5 rounded font-body text-[12px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-primary text-on-primary border-primary shadow-[0_4px_12px_-2px_rgba(37,99,235,0.35)]'
                          : 'bg-white/60 dark:bg-white/[0.06] text-on-surface-variant border-outline-variant/70 hover:text-on-surface'
                      }`}
                    >
                      {prompt.label}
                    </button>
                  );
                })}
              </div>

              {/* Simulated Chat Thread */}
              <div className="flex flex-col gap-3">
                <div className="self-end max-w-[85%] rounded-lg bg-primary text-on-primary px-4 py-2.5 font-body text-[13px] sm:text-[14px]">
                  {activeAiPrompt.question}
                </div>

                <div className={`self-start max-w-[92%] rounded-lg px-4 py-3 flex items-start gap-2.5 ${GLASS_INNER_TILE}`}>
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded bg-primary-95 text-primary shrink-0 mt-0.5">
                    <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-1 min-w-0">
                    <p className="font-body text-[13px] sm:text-[14px] text-on-surface leading-snug">
                      {activeAiPrompt.answer}
                      <strong className="font-semibold text-primary tabular-nums">
                        {activeAiPrompt.metric}
                      </strong>
                    </p>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      {activeAiPrompt.detail}
                    </p>
                  </div>
                </div>
              </div>

              {/* Compact Frosted Input CTA */}
              <button
                type="button"
                onClick={openAssistantAction}
                className="mt-1 w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-md bg-white/65 dark:bg-white/[0.05] border border-outline-variant/70 text-left font-body text-[13px] text-on-surface-variant hover:border-primary/50 hover:text-on-surface transition-colors cursor-pointer"
              >
                <span className="truncate">Ask about a category, bill, or month…</span>
                <span className="inline-flex items-center justify-center w-7 h-7 rounded bg-primary text-on-primary shrink-0">
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            </div>
          </MotionReveal>
        </section>

        {/* 5. BUDGETS & BILLS — Clean Canvas + Glass Bento */}
        <section id="budgets" className="px-4 sm:px-6 lg:px-8 py-16 sm:py-24 border-t border-outline-variant/50">
          <MotionReveal className="max-w-[1120px] mx-auto flex flex-col items-center gap-10">
            <div className="text-center flex flex-col items-center gap-2.5">
              <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-primary">
                Budgets &amp; bills
              </span>
              <h2
                className="font-headline font-semibold text-on-surface tracking-[-0.03em] text-balance"
                style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.75rem)', lineHeight: 1.08 }}
              >
                Clear limits for every category
              </h2>
            </div>

            <div className={`w-full rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant/60 ${GLASS_ON_CANVAS}`}>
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
                  <span className="font-headline text-[26px] font-semibold text-on-surface tabular-nums tracking-tight">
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

                <div className="w-full h-2 rounded-full bg-surface-container/80 overflow-hidden">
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

              <div className="relative p-5 sm:p-7 bg-white/30 dark:bg-white/[0.02] flex flex-col divide-y divide-outline-variant/50 overflow-hidden">
                {RECURRING_BILLS_PREVIEW.map((bill) => (
                  <div key={bill.name} className="relative py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      {bill.isEmi && (
                        <RefreshCw
                          className="w-3.5 h-3.5 text-primary shrink-0 motion-spin-slow"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-body text-[14px] font-medium text-on-surface truncate">
                        {bill.name}
                      </span>
                      <span
                        className={`font-body text-[12px] shrink-0 ${
                          bill.isEmi ? 'text-primary font-medium' : 'text-on-surface-variant'
                        }`}
                      >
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

            {/* Compact 2-card Export & Offline Glass Row */}
            <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4">
              <article className={`relative overflow-hidden rounded-lg p-5 flex flex-col justify-between gap-3 ${GLASS_ON_CANVAS}`}>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent motion-scan-x"
                />
                <div className="flex flex-col gap-1.5 font-mono text-[12px] text-on-surface-variant">
                  <div className={`flex items-center justify-between rounded-sm px-3 py-1.5 ${GLASS_INNER_TILE}`}>
                    <span>statement-2026-12.pdf</span>
                    <FileSpreadsheet className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  </div>
                  <div className={`flex items-center justify-between rounded-sm px-3 py-1.5 ${GLASS_INNER_TILE}`}>
                    <span>backup-2026-12.csv</span>
                    <FileSpreadsheet className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  </div>
                </div>
                <div className="font-headline text-[14px] font-semibold text-on-surface">
                  One-click PDF &amp; CSV exports
                </div>
              </article>

              <article className={`rounded-lg p-5 flex flex-col justify-between gap-3 ${GLASS_ON_CANVAS}`}>
                <div className="h-[58px] flex items-end gap-1">
                  {MONTHLY_HISTORY_BARS.map((bar, idx) => (
                    <div
                      key={bar.month}
                      className={`flex-1 rounded-t-xs motion-bar-live ${
                        idx === MONTHLY_HISTORY_BARS.length - 1
                          ? 'bg-primary'
                          : 'bg-primary-90 dark:bg-primary/45'
                      }`}
                      style={{
                        height: `${bar.savedPct}%`,
                        animationDelay: `${idx * 140}ms`,
                        animationDuration: `${3.2 + (idx % 4) * 0.45}s`,
                      }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1.5 font-headline text-[14px] font-semibold text-on-surface">
                  <WifiOff className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>Offline-ready PWA</span>
                </div>
              </article>
            </div>
          </MotionReveal>
        </section>

        {/* 6. SAVINGS PLANNER — Scenic Band + True Glassmorphism */}
        <section id="planner" className="px-4 sm:px-6 lg:px-8 py-6 sm:py-12">
          <div className="relative max-w-[1160px] mx-auto rounded-lg overflow-hidden border border-white/60 dark:border-white/12 px-4 py-12 sm:px-8 sm:py-16 shadow-[0_24px_64px_-24px_rgba(15,23,42,0.22)]">
            <img
              src={CTA_BACKDROP_URL}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-100 dark:opacity-55 select-none pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-white/8 dark:bg-slate-950/35 pointer-events-none"
            />
            <svg
              viewBox="0 0 1160 360"
              className="pointer-events-none hidden sm:block absolute inset-0 w-full h-full opacity-45"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M -20 260 C 260 120, 480 340, 760 160 C 980 20, 1080 180, 1180 90"
                stroke="#ffffff"
                strokeOpacity="0.65"
                strokeWidth="1.5"
                className="motion-dash-live"
              />
            </svg>

            <MotionReveal className={`relative z-10 max-w-[880px] mx-auto rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/55 dark:divide-white/12 ${GLASS_OVER_SCENE}`}>
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
                <div>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-primary">
                    Savings planner
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2 mt-1.5">
                    <span className="font-headline text-[34px] sm:text-[42px] font-semibold text-on-surface tabular-nums tracking-[-0.03em]">
                      {formatCurrency(calcIncome, false, 'INR')}
                    </span>
                    <span className="font-body text-[13px] text-on-surface/75">/ month</span>
                  </div>
                  <p className="font-body text-[13px] text-on-surface/80 mt-1 tabular-nums">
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
                      className={`px-3 py-1.5 rounded-sm font-mono text-[12px] border transition-colors cursor-pointer ${
                        calcReservePct === pct
                          ? 'bg-primary text-on-primary border-primary shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)]'
                          : 'bg-white/55 dark:bg-white/[0.08] text-on-surface border-white/70 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/15'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4 bg-white/25 dark:bg-white/[0.03]">
                <div className={`inline-flex items-center gap-0.5 p-0.5 rounded ${GLASS_INNER_TILE}`}>
                  {(['monthly', 'yearly'] as const).map((cycle) => (
                    <button
                      key={cycle}
                      type="button"
                      onClick={() => setCalcCycle(cycle)}
                      className={`px-3 py-1 rounded-sm font-body text-[12px] capitalize transition-colors cursor-pointer ${
                        calcCycle === cycle
                          ? 'bg-white/90 dark:bg-slate-800 text-on-surface font-medium shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {cycle}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="font-headline text-[34px] sm:text-[40px] font-semibold text-success tabular-nums leading-none tracking-[-0.03em]">
                    {formatCurrency(displayedSaving, false, 'INR')}
                  </div>
                  <div className="font-body text-[12px] text-on-surface/75 mt-1.5">
                    saved {calcCycle === 'yearly' ? 'per year' : 'per month'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={primaryCtaAction}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-5 rounded bg-primary text-on-primary font-body text-[14px] font-medium hover:bg-primary-container shadow-[0_8px_22px_-6px_rgba(37,99,235,0.45)] transition-all cursor-pointer"
                >
                  <span>{user ? 'Open app' : 'Start free'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </MotionReveal>
          </div>
        </section>

        {/* 7. COMPARISON — Clean Canvas + Frosted Glass Table */}
        <section id="compare" className="px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <MotionReveal className="max-w-[1000px] mx-auto flex flex-col items-center gap-9">
            <h2
              className="font-headline font-semibold text-on-surface tracking-[-0.03em] text-center text-balance"
              style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.75rem)', lineHeight: 1.08 }}
            >
              How Clearflow compares
            </h2>

            <div className={`w-full rounded-lg overflow-x-auto ${GLASS_ON_CANVAS}`}>
              <table className="w-full min-w-[580px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-outline-variant/60">
                    <th className="py-3.5 px-4 font-headline text-[13px] font-medium text-on-surface-variant w-[32%]">
                      Feature
                    </th>
                    <th className="py-3.5 px-3 font-headline text-[13px] font-semibold text-primary bg-primary-95/65 border-t-2 border-t-primary text-center">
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
                <tbody className="divide-y divide-outline-variant/50 font-body text-[12px]">
                  {COMPARE_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-white/40 dark:hover:bg-white/[0.03] transition-colors">
                      <td className="py-3 px-4 font-medium text-on-surface">{row.feature}</td>
                      {[
                        { col: row.clearflow, isPrimary: true },
                        { col: row.spreadsheets, isPrimary: false },
                        { col: row.notes, isPrimary: false },
                        { col: row.bankApps, isPrimary: false },
                      ].map(({ col, isPrimary }, idx) => (
                        <td
                          key={idx}
                          className={`py-3 px-2 text-center ${isPrimary ? 'bg-primary-95/40' : ''}`}
                        >
                          <div className="inline-flex items-center justify-center gap-1">
                            {col.ok ? (
                              <Check
                                className={`w-3.5 h-3.5 shrink-0 ${isPrimary ? 'text-primary' : 'text-success'}`}
                                aria-hidden="true"
                              />
                            ) : (
                              <Minus className="w-3.5 h-3.5 shrink-0 text-on-surface-variant/45" aria-hidden="true" />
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
          </MotionReveal>
        </section>

        {/* 8. FINAL CTA — Scenic Band + True Glassmorphism */}
        <section id="start" className="px-4 sm:px-6 lg:px-8 pt-2 pb-16 sm:pb-24">
          <div className="relative max-w-[1160px] mx-auto rounded-lg overflow-hidden border border-white/60 dark:border-white/12 px-4 py-14 sm:py-20 shadow-[0_24px_64px_-24px_rgba(15,23,42,0.22)]">
            <img
              src={HERO_BACKDROP_URL}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-bottom opacity-100 dark:opacity-55 select-none pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-white/8 dark:bg-slate-950/35 pointer-events-none"
            />
            <svg
              viewBox="0 0 1160 320"
              className="pointer-events-none hidden sm:block absolute inset-0 w-full h-full opacity-55"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="580"
                cy="160"
                r="240"
                stroke="#ffffff"
                strokeOpacity="0.45"
                strokeWidth="1"
                strokeDasharray="6 12"
                className="motion-spin-slow"
              />
            </svg>

            <MotionReveal className={`relative z-10 max-w-[460px] mx-auto rounded-lg p-7 sm:p-9 text-center flex flex-col items-center gap-4 ${GLASS_OVER_SCENE}`}>
              <h2
                className="font-headline font-semibold text-on-surface tracking-[-0.035em] text-balance"
                style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.35rem)', lineHeight: 1.1 }}
              >
                Start clear today
              </h2>
              <p className="font-body text-[15px] text-on-surface/85">
                Sign in with Google and track your first month in seconds
              </p>
              <button
                type="button"
                onClick={primaryCtaAction}
                className="mt-1 group inline-flex items-center justify-center gap-2 px-7 py-3 rounded bg-primary text-on-primary font-body text-[14px] font-medium hover:bg-primary-container shadow-[0_10px_28px_-6px_rgba(37,99,235,0.45)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{user ? 'Open app' : 'Start free'}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
            </MotionReveal>
          </div>
        </section>
      </main>

      {/* Clean 4-Column Footer with Oversized Cropped Brand Wordmark */}
      <footer className="relative overflow-hidden border-t border-outline-variant/70 bg-surface-container-lowest px-4 sm:px-6 lg:px-8 pt-12 pb-0">
        <div className="max-w-[1120px] mx-auto flex flex-col gap-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 flex flex-col gap-2.5">
              <BrandMark onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
              <p className="font-body text-[13px] text-on-surface-variant max-w-[240px]">
                Personal budgets, saving reserves, and voice tracking
              </p>
            </div>

            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-6 font-body text-[13px]">
              <div className="flex flex-col gap-2">
                <h3 className="font-headline font-semibold text-on-surface">Product</h3>
                <button type="button" onClick={() => scrollToSection('savings')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Savings</button>
                <button type="button" onClick={() => scrollToSection('voice')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Voice</button>
                <button type="button" onClick={() => scrollToSection('ask-ai')} className="text-left text-on-surface-variant hover:text-on-surface cursor-pointer">Chat</button>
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
        className={`fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-30 inline-flex items-center justify-center w-10 h-10 rounded border border-white/70 dark:border-white/15 bg-white/70 dark:bg-slate-900/65 backdrop-blur-xl text-on-surface shadow-md hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all duration-200 cursor-pointer ${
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
