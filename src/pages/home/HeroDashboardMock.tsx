import { useMemo, useState } from 'react';
import { Calendar, Lock, SlidersHorizontal } from 'lucide-react';
import { formatCurrency } from '../../utils/format';
import { HERO_BAR_SERIES, HERO_CATEGORIES, HERO_RECENT_ENTRIES } from './homeData';

type CategoryTab = 'top' | 'over' | 'all';
type EntryTab = 'all' | 'expense' | 'income';

export function HeroDashboardMock() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [categoryTab, setCategoryTab] = useState<CategoryTab>('top');
  const [entryTab, setEntryTab] = useState<EntryTab>('all');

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
    return HERO_CATEGORIES.slice(0, 5);
  }, [categoryTab]);

  const visibleEntries = useMemo(
    () => HERO_RECENT_ENTRIES.filter((row) => entryTab === 'all' || row.type === entryTab).slice(0, 5),
    [entryTab]
  );

  // Build smooth SVG polyline & area for cumulative savings
  const svgW = 860;
  const svgH = 210;
  const padX = 18;
  const padTop = 18;
  const padBot = 28;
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

  return (
    <div className="relative z-10 w-full max-w-[1060px] mx-auto bg-surface-container-lowest rounded border border-outline-variant shadow-[0_24px_64px_rgba(16,24,40,0.14)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.45)] overflow-hidden text-left">
        {/* Browser Chrome */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-surface-container-low/70 border-b border-outline-variant/80">
          <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-outline-variant" />
            <span className="w-2.5 h-2.5 rounded-full bg-outline-variant" />
            <span className="w-2.5 h-2.5 rounded-full bg-outline-variant" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-sm bg-surface-container-lowest border border-outline-variant/70 font-mono text-[11px] text-on-surface-variant">
            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>clearflow.app/overview</span>
          </div>
          <span className="w-10 hidden sm:block" aria-hidden="true" />
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-outline-variant/70">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border border-outline-variant bg-surface-container-lowest font-body text-[12px] text-on-surface-variant">
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>All accounts</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border border-outline-variant bg-surface-container-lowest font-body text-[12px] text-on-surface tabular-nums">
              <Calendar className="w-3.5 h-3.5 shrink-0 text-on-surface-variant" aria-hidden="true" />
              <span>December 2026</span>
            </div>
            <span className="hidden sm:inline font-body text-[12px] text-on-surface-variant">
              vs November
            </span>
          </div>
        </div>

        {/* 6-Column KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant/60 border-b border-outline-variant/70">
          {[
            { label: 'Income', value: formatCurrency(100000, false, 'INR'), delta: '+8%', positive: true },
            { label: 'Expenses', value: formatCurrency(24805, false, 'INR'), delta: '-8%', positive: true },
            { label: 'Initial reserve', value: formatCurrency(30000, false, 'INR'), delta: '30%', positive: true },
            { label: 'Spendable left', value: formatCurrency(45195, false, 'INR'), delta: '64%', positive: true },
            { label: 'Savings rate', value: '75.2%', delta: '+4.1%', positive: true },
            { label: 'Total saved', value: formatCurrency(75195, false, 'INR'), delta: 'Net', positive: true },
          ].map((kpi) => (
            <div key={kpi.label} className="px-3.5 py-3.5 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-[11px] text-on-surface-variant truncate">
                  {kpi.label}
                </span>
                <span
                  className={`font-mono text-[10px] tabular-nums shrink-0 ${
                    kpi.positive ? 'text-success' : 'text-error'
                  }`}
                >
                  {kpi.delta}
                </span>
              </div>
              <span className="font-headline text-[17px] sm:text-[18px] text-on-surface tabular-nums font-semibold tracking-tight">
                {kpi.value}
              </span>
            </div>
          ))}
        </div>

        {/* Dual-Layer Savings Area + Daily Spending Bars */}
        <div className="relative px-3 sm:px-5 pt-4 pb-2 border-b border-outline-variant/70">
          {hovered && (
            <div className="hidden sm:flex items-center gap-4 px-3 py-1.5 rounded-sm bg-surface-container-low border border-outline-variant/80 font-body text-[12px] text-on-surface tabular-nums mb-1 w-fit">
              <span className="font-medium">{hovered.day}</span>
              <span className="text-on-surface-variant">
                Spent <strong className="text-on-surface font-semibold">{formatCurrency(hovered.expense, false, 'INR')}</strong>
              </span>
              <span className="text-on-surface-variant">
                Leftover <strong className="text-primary font-semibold">{formatCurrency(hovered.savedCumulative, false, 'INR')}</strong>
              </span>
            </div>
          )}

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-[170px] sm:h-[210px] overflow-visible"
            role="img"
            aria-label="Daily spending bars and cumulative savings line for December 2026"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="cf-hero-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.16" />
                <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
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

            {/* Area + Line */}
            <path d={areaPath} fill="url(#cf-hero-area)" />
            <path
              d={linePath}
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {/* Daily spending bars */}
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
                    fillOpacity={isActive ? '0.95' : '0.82'}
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
                  {(idx % 3 === 0 || idx === linePoints.length - 1) && (
                    <text
                      x={x}
                      y={svgH - 8}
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

        {/* Bottom 2-Column Interactive Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant/70">
          {/* Categories Table */}
          <div className="p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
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
                    {tab === 'over' ? 'Near limit' : tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col divide-y divide-outline-variant/50">
              {visibleCategories.map((cat) => {
                const ratio = Math.min(100, Math.round((cat.spent / cat.limit) * 100));
                const over = cat.spent > cat.limit;
                return (
                  <div key={cat.name} className="relative py-2 flex items-center justify-between gap-3">
                    <div
                      aria-hidden="true"
                      className={`absolute inset-y-1 left-0 rounded-xs -z-0 ${
                        over ? 'bg-error-container/55' : 'bg-primary-95/75'
                      }`}
                      style={{ width: `${Math.max(8, ratio * 0.72)}%` }}
                    />
                    <span className="relative z-10 px-2 font-body text-[13px] text-on-surface truncate">
                      {cat.name}
                    </span>
                    <div className="relative z-10 flex items-center gap-4 tabular-nums shrink-0 pr-1">
                      <span className={`font-mono text-[12px] ${over ? 'text-error' : 'text-on-surface'}`}>
                        {formatCurrency(cat.spent, false, 'INR')}
                      </span>
                      <span className="font-mono text-[12px] text-on-surface-variant w-14 text-right">
                        / {formatCurrency(cat.limit, false, 'INR')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Entries Table */}
          <div className="p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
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
                <div key={row.id} className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-body text-[13px] text-on-surface truncate">
                      {row.merchant}
                    </div>
                    <div className="font-body text-[11px] text-on-surface-variant">
                      {row.category} · {row.method} · {row.date}
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[12px] tabular-nums shrink-0 ${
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
  );
}
