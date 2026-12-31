import { useMemo, useState } from 'react';
import { Calendar, Lock, SlidersHorizontal } from 'lucide-react';
import { formatCurrency } from '../../utils/format';
import { HERO_BAR_SERIES, HERO_CATEGORIES, HERO_RECENT_ENTRIES } from './homeData';

type CategoryTab = 'top' | 'over' | 'all';
type EntryTab = 'all' | 'expense' | 'income';
type MobilePanelTab = 'categories' | 'entries';

export function HeroDashboardMock() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [categoryTab, setCategoryTab] = useState<CategoryTab>('top');
  const [entryTab, setEntryTab] = useState<EntryTab>('all');
  const [mobilePanel, setMobilePanel] = useState<MobilePanelTab>('categories');

  const maxExpense = useMemo(
    () => Math.max(1, ...HERO_BAR_SERIES.map((p) => p.expense)),
    []
  );
  const minSaved = useMemo(
    () => Math.min(...HERO_BAR_SERIES.map((p) => p.savedCumulative)) - 3000,
    []
  );
  const maxSaved = useMemo(
    () => Math.max(...HERO_BAR_SERIES.map((p) => p.savedCumulative)) + 2000,
    []
  );

  const visibleCategories = useMemo(() => {
    if (categoryTab === 'over') {
      return HERO_CATEGORIES.filter((c) => c.spent >= c.limit * 0.89);
    }
    if (categoryTab === 'all') {
      return HERO_CATEGORIES;
    }
    return HERO_CATEGORIES.slice(0, 4);
  }, [categoryTab]);

  const visibleEntries = useMemo(
    () => HERO_RECENT_ENTRIES.filter((row) => entryTab === 'all' || row.type === entryTab).slice(0, 4),
    [entryTab]
  );

  const svgW = 860;
  const svgH = 190;
  const padX = 18;
  const padTop = 14;
  const padBot = 24;
  const chartH = svgH - padTop - padBot;
  const stepX = (svgW - padX * 2) / Math.max(1, HERO_BAR_SERIES.length - 1);

  const linePoints = HERO_BAR_SERIES.map((pt, i) => {
    const x = padX + i * stepX;
    const norm = (pt.savedCumulative - minSaved) / Math.max(1, maxSaved - minSaved);
    const y = padTop + (1 - norm) * (chartH * 0.78);
    return { x, y, pt };
  });

  const linePath = linePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${linePoints[linePoints.length - 1].x.toFixed(1)} ${(
    padTop + chartH
  ).toFixed(1)} L ${linePoints[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;

  const hovered = hoveredIdx !== null ? HERO_BAR_SERIES[hoveredIdx] : null;

  const kpis = [
    { label: 'Income', value: formatCurrency(100000, false, 'INR'), delta: '+8%', mobileShow: true },
    { label: 'Expenses', value: formatCurrency(24805, false, 'INR'), delta: '-8%', mobileShow: true },
    { label: 'Reserve', value: formatCurrency(30000, false, 'INR'), delta: '30%', mobileShow: true },
    { label: 'Saved', value: formatCurrency(75195, false, 'INR'), delta: 'Net', mobileShow: true },
    { label: 'Spendable', value: formatCurrency(45195, false, 'INR'), delta: '64%', mobileShow: false },
    { label: 'Save rate', value: '75.2%', delta: '+4.1%', mobileShow: false },
  ];

  return (
    <div className="relative z-10 w-full max-w-[1040px] mx-auto p-1.5 sm:p-2 rounded-lg bg-white/35 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 shadow-[0_28px_80px_-20px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_36px_96px_-24px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-xl">
      <div className="w-full bg-white/82 dark:bg-slate-950/78 backdrop-blur-xl rounded-md border border-white/70 dark:border-white/12 overflow-hidden text-left">
      {/* Compact Browser Chrome */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-white/50 dark:bg-white/[0.04] border-b border-outline-variant/60">
        <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
          <span className="w-2.5 h-2.5 rounded-full bg-outline-variant/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-outline-variant/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-outline-variant/80" />
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-surface-container-lowest border border-outline-variant/70 font-mono text-[10px] sm:text-[11px] text-on-surface-variant">
          <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" aria-hidden="true" />
          <span>clearflow.app</span>
        </div>
        <span className="w-8 hidden sm:block" aria-hidden="true" />
      </div>

      {/* Toolbar — streamlined on mobile */}
      <div className="hidden sm:flex items-center justify-between gap-2 px-5 py-2.5 border-b border-outline-variant/70">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-outline-variant bg-surface-container-lowest font-body text-[12px] text-on-surface-variant">
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>All accounts</span>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-outline-variant bg-surface-container-lowest font-body text-[12px] text-on-surface tabular-nums">
          <Calendar className="w-3.5 h-3.5 shrink-0 text-on-surface-variant" aria-hidden="true" />
          <span>Dec 2026</span>
        </div>
      </div>

      {/* KPI Strip: 2×2 compact on mobile, 6-col on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-6 border-b border-outline-variant/70">
        {kpis.map((kpi, idx) => (
          <div
            key={kpi.label}
            className={`${
              kpi.mobileShow ? 'flex' : 'hidden lg:flex'
            } px-3 sm:px-3.5 py-2.5 sm:py-3 flex-col gap-0.5 border-outline-variant/60 ${
              idx % 2 === 1 ? 'border-l' : ''
            } ${idx >= 2 ? 'border-t lg:border-t-0' : ''} lg:border-l lg:first:border-l-0`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-body text-[10px] sm:text-[11px] text-on-surface-variant truncate">
                {kpi.label}
              </span>
              <span className="font-mono text-[10px] text-success tabular-nums shrink-0">
                {kpi.delta}
              </span>
            </div>
            <span className="font-headline text-[15px] sm:text-[18px] text-on-surface tabular-nums font-semibold tracking-tight">
              {kpi.value}
            </span>
          </div>
        ))}
      </div>

      {/* Chart — compact height on mobile */}
      <div className="relative px-2 sm:px-5 pt-2.5 sm:pt-3 pb-1.5 border-b border-outline-variant/70 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-primary/55 to-transparent motion-scan-x"
        />
        {hovered && (
          <div className="hidden sm:flex items-center gap-3 px-2.5 py-1 rounded-sm bg-surface-container-low border border-outline-variant/80 font-body text-[11px] text-on-surface tabular-nums mb-1 w-fit">
            <span className="font-medium">{hovered.day}</span>
            <span className="text-on-surface-variant">
              Spent <strong className="text-on-surface">{formatCurrency(hovered.expense, false, 'INR')}</strong>
            </span>
            <span className="text-on-surface-variant">
              Left <strong className="text-primary">{formatCurrency(hovered.savedCumulative, false, 'INR')}</strong>
            </span>
          </div>
        )}

        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-[108px] sm:h-[190px] overflow-visible"
          role="img"
          aria-label="Daily spending bars and cumulative savings trend for December 2026"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="cf-hero-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[0, 0.33, 0.66, 1].map((t) => {
            const y = padTop + t * chartH;
            return (
              <line
                key={t}
                x1={padX}
                x2={svgW - padX}
                y1={y}
                y2={y}
                stroke="var(--color-outline-variant)"
                strokeOpacity="0.45"
                strokeDasharray={t === 1 ? undefined : '3 3'}
              />
            );
          })}

          <path d={areaPath} fill="url(#cf-hero-area)" />
          <path
            d={linePath}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="2.2"
            strokeLinejoin="round"
            className="motion-line-draw"
          />

          {linePoints.map(({ x, pt }, idx) => {
            const barH = Math.max(8, (pt.expense / maxExpense) * (chartH * 0.42));
            const barW = 16;
            const isActive = hoveredIdx === idx;
            return (
              <g
                key={pt.day}
                onMouseEnter={() => setHoveredIdx(idx)}
                className="cursor-pointer"
              >
                <rect
                  x={x - stepX / 2}
                  y={padTop}
                  width={stepX}
                  height={chartH + padBot}
                  fill="transparent"
                />
                <rect
                  x={x - barW / 2}
                  y={padTop + chartH - barH}
                  width={barW}
                  height={barH}
                  rx="3"
                  fill={isActive ? 'var(--color-primary)' : 'var(--color-success)'}
                  fillOpacity={isActive ? '0.95' : '0.84'}
                  className="motion-bar"
                  style={{ animationDelay: `${180 + idx * 32}ms` }}
                />
                {isActive && (
                  <circle
                    cx={x}
                    cy={linePoints[idx].y}
                    r="4"
                    fill="var(--color-surface-container-lowest)"
                    stroke="var(--color-primary)"
                    strokeWidth="2"
                  />
                )}
                {(idx % 4 === 0 || idx === linePoints.length - 1) && (
                  <text
                    x={x}
                    y={svgH - 6}
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--color-on-surface-variant)"
                    className="font-mono"
                  >
                    {pt.day}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Mobile Tab Switcher so mobile shows only 1 compact table */}
      <div className="lg:hidden flex items-center gap-1 px-3 pt-2.5">
        {(['categories', 'entries'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setMobilePanel(tab)}
            className={`flex-1 py-1.5 rounded-sm font-body text-[12px] capitalize transition-colors cursor-pointer ${
              mobilePanel === tab
                ? 'bg-primary-95 text-primary font-medium'
                : 'text-on-surface-variant'
            }`}
          >
            {tab === 'entries' ? 'Recent entries' : 'Categories'}
          </button>
        ))}
      </div>

      {/* Bottom Tables: 1 compact tabbed view on mobile, 2 side-by-side on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 lg:divide-x divide-outline-variant/70">
        {/* Categories */}
        <div
          className={`${
            mobilePanel === 'categories' ? 'flex' : 'hidden lg:flex'
          } p-3 sm:p-4 flex-col gap-2`}
        >
          <div className="hidden lg:flex items-center justify-between gap-2">
            <h3 className="font-headline text-label-lg text-on-surface">Categories</h3>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-sm bg-surface-container-low border border-outline-variant/70">
              {(['top', 'over', 'all'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setCategoryTab(tab)}
                  className={`px-2 py-0.5 rounded-xs font-body text-[11px] capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    categoryTab === tab
                      ? 'bg-surface-container-lowest text-on-surface font-medium'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tab === 'over' ? 'Near' : tab}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col divide-y divide-outline-variant/50">
            {visibleCategories.slice(0, 4).map((cat) => {
              const ratio = Math.min(100, Math.round((cat.spent / cat.limit) * 100));
              const over = cat.spent > cat.limit;
              return (
                <div key={cat.name} className="relative py-1.5 flex items-center justify-between gap-2">
                  <div
                    aria-hidden="true"
                    className={`absolute inset-y-0.5 left-0 rounded-xs ${
                      over ? 'bg-error-container/55' : 'bg-primary-95/75'
                    }`}
                    style={{ width: `${Math.max(8, ratio * 0.65)}%` }}
                  />
                  <span className="relative z-10 px-1.5 font-body text-[12px] sm:text-[13px] text-on-surface truncate">
                    {cat.name}
                  </span>
                  <span className={`relative z-10 font-mono text-[11px] sm:text-[12px] tabular-nums shrink-0 ${over ? 'text-error' : 'text-on-surface'}`}>
                    {formatCurrency(cat.spent, false, 'INR')}
                    <span className="text-on-surface-variant"> / {formatCurrency(cat.limit, false, 'INR')}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Entries */}
        <div
          className={`${
            mobilePanel === 'entries' ? 'flex' : 'hidden lg:flex'
          } p-3 sm:p-4 flex-col gap-2`}
        >
          <div className="hidden lg:flex items-center justify-between gap-2">
            <h3 className="font-headline text-label-lg text-on-surface">Recent entries</h3>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-sm bg-surface-container-low border border-outline-variant/70">
              {(['all', 'expense', 'income'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setEntryTab(tab)}
                  className={`px-2 py-0.5 rounded-xs font-body text-[11px] capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    entryTab === tab
                      ? 'bg-surface-container-lowest text-on-surface font-medium'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col divide-y divide-outline-variant/50">
            {visibleEntries.map((row) => (
              <div key={row.id} className="py-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-body text-[12px] sm:text-[13px] text-on-surface truncate">
                    {row.merchant}
                  </div>
                  <div className="font-body text-[10px] sm:text-[11px] text-on-surface-variant">
                    {row.category} · {row.method}
                  </div>
                </div>
                <span
                  className={`font-mono text-[11px] sm:text-[12px] tabular-nums shrink-0 ${
                    row.type === 'income' ? 'text-success' : 'text-on-surface'
                  }`}
                >
                  {row.type === 'income' ? '+' : '-'}
                  {formatCurrency(row.amount, false, 'INR')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
