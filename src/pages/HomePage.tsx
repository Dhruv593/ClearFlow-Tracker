import { ArrowRight, PieChart, PiggyBank, PlusCircle, Wallet } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { BudgetProgressRow } from '../components/BudgetProgressRow';
import { DailySpendingChart } from '../components/DailySpendingChart';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useFinance } from '../context/FinanceContext';
import { PUBLIC_HOME_PREVIEW } from '../data/seedData';
import { RoutePath } from '../types/finance';
import { formatCurrency } from '../utils/format';

interface HomePageProps {
  onNavigate: (route: RoutePath) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { user } = useFinance();

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 w-full bg-surface-container-lowest border-b border-outline-variant px-gutter-md sm:px-gutter-lg lg:px-page-margin py-3 sm:py-gutter-md">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-8">
          <BrandMark onClick={() => onNavigate('home')} />

          <nav aria-label="Home navigation" className="hidden md:flex items-center gap-gutter-lg">
            <a
              href="#preview"
              className="font-body text-body-md text-on-surface-variant hover:text-primary transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#capabilities"
              className="font-body text-body-md text-on-surface-variant hover:text-primary transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Features
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onNavigate(user ? 'overview' : 'login')}
            className="inline-flex items-center justify-center px-gutter-md py-2 rounded bg-primary text-on-primary font-body text-label-lg transition-colors duration-150 hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? 'Open app' : 'Log in'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {/* Centered Hero */}
        <section className="w-full bg-surface-container-lowest border-b border-outline-variant px-gutter-md sm:px-gutter-lg lg:px-page-margin py-gutter-lg sm:py-section">
          <div className="max-w-[1200px] mx-auto flex flex-col items-center text-center gap-gutter-lg">
            <div className="flex flex-col items-center gap-gutter-md max-w-2xl">
              <h1 className="font-headline text-display-lg-mobile sm:text-display-lg text-on-surface text-balance">
                Track daily expenses, budgets, and savings in one clean workspace.
              </h1>
              <p className="font-body text-body-md text-on-surface-variant max-w-prose text-pretty">
                Built for personal spending clarity—log transactions in seconds, monitor category
                limits, and see your monthly net savings at a glance.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row w-full sm:w-auto items-stretch sm:items-center justify-center gap-gutter-sm sm:gap-gutter-md">
              <button
                type="button"
                onClick={() => onNavigate(user ? 'overview' : 'login')}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded bg-primary text-on-primary font-body text-label-lg transition-colors duration-150 hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{user ? 'Open workspace' : 'Log in'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <a
                href="#preview"
                className="inline-flex items-center justify-center px-gutter-lg py-3 rounded bg-surface-container-lowest text-primary border border-outline-variant font-body text-label-lg transition-colors duration-150 hover:bg-primary-95 whitespace-nowrap shrink-0"
              >
                See workspace
              </a>
              <PWAInstallButton variant="compact" />
            </div>

            {/* App Preview Frame */}
            <div
              id="preview"
              className="w-full mt-gutter-sm sm:mt-gutter-md bg-surface border border-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg text-left scroll-mt-24"
            >
              <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-gutter-sm sm:pb-gutter-md mb-gutter-md sm:mb-gutter-lg">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-primary text-on-primary shrink-0">
                    <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2 min-w-0">
                    <span className="font-body text-label-lg text-on-surface truncate">
                      Spending overview
                    </span>
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                      December 2026
                    </span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-primary-95 text-primary font-body text-label-sm tabular-nums whitespace-nowrap shrink-0">
                  {PUBLIC_HOME_PREVIEW.savedPct}% saved
                </span>
              </div>

              {/* Preview Metrics */}
              <div className="grid grid-cols-3 gap-gutter-sm sm:gap-gutter-md mb-gutter-md sm:mb-gutter-lg">
                <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-3 sm:p-gutter-md flex flex-col gap-1 min-w-0">
                  <span className="font-body text-label-sm text-on-surface-variant truncate">
                    <span className="sm:hidden">Income</span>
                    <span className="hidden sm:inline">Monthly income</span>
                  </span>
                  <span className="font-headline text-title-md sm:text-headline-lg text-on-surface tabular-nums truncate">
                    <span className="sm:hidden">{formatCurrency(PUBLIC_HOME_PREVIEW.income, false)}</span>
                    <span className="hidden sm:inline">{formatCurrency(PUBLIC_HOME_PREVIEW.income)}</span>
                  </span>
                </div>
                <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-3 sm:p-gutter-md flex flex-col gap-1 min-w-0">
                  <span className="font-body text-label-sm text-on-surface-variant truncate">
                    <span className="sm:hidden">Expenses</span>
                    <span className="hidden sm:inline">Monthly expenses</span>
                  </span>
                  <span className="font-headline text-title-md sm:text-headline-lg text-on-surface tabular-nums truncate">
                    <span className="sm:hidden">{formatCurrency(PUBLIC_HOME_PREVIEW.expenses, false)}</span>
                    <span className="hidden sm:inline">{formatCurrency(PUBLIC_HOME_PREVIEW.expenses)}</span>
                  </span>
                </div>
                <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-3 sm:p-gutter-md flex flex-col gap-1 min-w-0">
                  <span className="font-body text-label-sm text-on-surface-variant truncate">
                    <span className="sm:hidden">Savings</span>
                    <span className="hidden sm:inline">Net savings</span>
                  </span>
                  <span className="font-headline text-title-md sm:text-headline-lg text-primary tabular-nums truncate">
                    <span className="sm:hidden">{formatCurrency(PUBLIC_HOME_PREVIEW.savings, false)}</span>
                    <span className="hidden sm:inline">{formatCurrency(PUBLIC_HOME_PREVIEW.savings)}</span>
                  </span>
                </div>
              </div>

              {/* Preview Chart + Category Limits */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
                <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md">
                  <DailySpendingChart points={PUBLIC_HOME_PREVIEW.dailySeries} compact />
                </div>

                <div className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md">
                  <span className="font-body text-title-md text-on-surface">Budget limits</span>
                  <div className="flex flex-col gap-gutter-sm">
                    {PUBLIC_HOME_PREVIEW.limits.map((cat) => (
                      <BudgetProgressRow
                        key={cat.id}
                        name={cat.name}
                        spent={cat.spent}
                        limit={cat.limit}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section
          id="capabilities"
          className="w-full px-gutter-md sm:px-gutter-lg lg:px-page-margin py-gutter-lg sm:py-section scroll-mt-20"
        >
          <div className="max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-3 gap-gutter-sm sm:gap-gutter-lg items-stretch">
            <article className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-row md:flex-col items-start gap-3 md:gap-gutter-sm h-full">
              <span className="inline-flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded bg-primary-95 text-primary shrink-0">
                <PlusCircle className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-body text-title-md text-on-surface">Quick expense entry</h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Log an expense or income deposit with category, date, and note—even while offline.
                </p>
              </div>
            </article>

            <article className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-row md:flex-col items-start gap-3 md:gap-gutter-sm h-full">
              <span className="inline-flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded bg-primary-95 text-primary shrink-0">
                <PieChart className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-body text-title-md text-on-surface">Category budgets</h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Set monthly spending caps per category and spot limits approaching 100% early.
                </p>
              </div>
            </article>

            <article className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-row md:flex-col items-start gap-3 md:gap-gutter-sm h-full">
              <span className="inline-flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded bg-primary-95 text-primary shrink-0">
                <PiggyBank className="w-5 h-5" aria-hidden="true" strokeWidth={1.8} />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-body text-title-md text-on-surface">Net savings clarity</h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Compare monthly income against total spending with automatic cloud sync across devices.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* Bottom Sign-In Band */}
        <section className="w-full px-gutter-md sm:px-gutter-lg lg:px-page-margin pb-gutter-lg sm:pb-section">
          <div className="max-w-[1200px] mx-auto bg-primary-95 border border-primary-90 rounded-md p-gutter-lg sm:p-gutter-xl flex flex-wrap items-center justify-between gap-gutter-md sm:gap-gutter-lg">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-md text-primary-10">
                Start tracking your month
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Sign in with Google to open your Clearflow workspace.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(user ? 'overview' : 'login')}
              className="inline-flex items-center justify-center px-gutter-lg py-3 rounded bg-primary text-on-primary font-body text-label-lg transition-colors duration-150 hover:bg-primary-container cursor-pointer"
            >
              {user ? 'Open app' : 'Log in'}
            </button>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="w-full bg-surface-container-lowest border-t border-outline-variant px-gutter-md sm:px-gutter-lg lg:px-page-margin py-gutter-md sm:py-gutter-lg">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-gutter-md">
          <span className="font-body text-label-sm text-on-surface-variant">Clearflow</span>
          <span className="font-body text-body-sm text-on-surface-variant">
            Personal expense tracker
          </span>
        </div>
      </footer>
    </div>
  );
}
