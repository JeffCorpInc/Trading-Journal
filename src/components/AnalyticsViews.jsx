import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Badge, { SymbolChip, getOptionColor } from './Badge';
import CalendarView from './CalendarView';
import { ChartCard, EmptyState, SegmentedTabs } from './ui/Primitives';
import SelectMenu from './ui/Select';
import {
  DEFAULT_UNIT_SETTINGS,
  computeCategoryBreakdown,
  computeDirectionBreakdown,
  computeEdgeAndLeak,
  computeFeeSummary,
  computeMonthlyRRSeries,
  computePropFirmRiskMetrics,
  computeRRDistributionSeries,
  computeRealizedGainSeries,
  computeSessionWeekdayHeatmap,
  computeSummaryKPIs,
  computeTargetCaptureStats,
  computeTargetVsAchievedSeries,
  computeTradeByTradeSeries,
  computeWeeklyRRSeries,
  formatAccountSize,
  formatAxisMetric,
  formatMetric,
  formatNumber,
  getUnitMeta,
} from '../utils/analytics';

const AXIS_TICK_STYLE = {
  fill: '#696969',
  fontSize: 10,
  fontFamily: '"IBM Plex Mono", monospace',
};

function FinancialTooltip({ active, payload, label, valueFormatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#141414] border border-[#2C2C2C] rounded-[6px] px-3 py-2 shadow-[var(--shadow-popover)] text-xs">
      {label && (
        <div className="text-[11px] text-[#8A8A8A] mb-1 pb-1 border-b border-[#222222]">
          {label}
        </div>
      )}
      <div className="flex flex-col gap-1">
        {payload.map((entry, idx) => {
          const [valStr, nameStr] = valueFormatter
            ? valueFormatter(entry.value, entry.name, entry.payload)
            : [String(entry.value), entry.name];
          return (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-[#A1A1AA]">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: entry.color || '#12B67F' }}
                />
                <span>{nameStr}</span>
              </span>
              <span className="font-semibold font-mono text-[#F5F5F5]">{valStr}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 1. DASHBOARD (4 Core KPIs + 2 Core Curves + Embedded Monthly Calendar)
// ============================================================================
export function CockpitView({
  trades,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS,
  portfolioEquity = null,
  brandName = 'medhi_jaff',
  accountName = 'Main Account',
  onEditTrade,
  onNewTrade,
  onAskAladin,
}) {
  const [pairFilter, setPairFilter] = useState('');
  const [timeFilter, setTimeFilter] = useState('all'); // 'all' | '30d' | '90d'
  const unitMeta = getUnitMeta(unit);

  const pairOptions = useMemo(() => {
    const syms = Array.from(new Set(trades.map((t) => t.asset).filter(Boolean))).sort();
    return syms.map((s) => ({ value: s, label: s }));
  }, [trades]);

  const scopedTrades = useMemo(() => {
    const now = new Date();
    return trades.filter((t) => {
      if (pairFilter && t.asset !== pairFilter) return false;
      if (timeFilter !== 'all' && t.dateStart) {
        const days = timeFilter === '30d' ? 30 : 90;
        const cutoff = new Date(now.getTime() - days * 86400000)
          .toISOString()
          .slice(0, 10);
        if (t.dateStart < cutoff) return false;
      }
      return true;
    });
  }, [trades, pairFilter, timeFilter]);

  const kpis = useMemo(
    () => computeSummaryKPIs(scopedTrades, unit, settings),
    [scopedTrades, unit, settings]
  );
  const feeSummary = useMemo(
    () => computeFeeSummary(scopedTrades, settings),
    [scopedTrades, settings]
  );
  const equitySeries = useMemo(
    () => computeRealizedGainSeries(scopedTrades, unit, settings),
    [scopedTrades, unit, settings]
  );

  const totalWL = kpis.wins + kpis.losses;
  const winBarPct = totalWL > 0 ? (kpis.wins / totalWL) * 100 : 50;

  const maxAvgWL = Math.max(kpis.avgWinRR, kpis.avgLossRR, 0.01);
  const avgWinBarPct = Math.min(100, (kpis.avgWinRR / maxAvgWL) * 100);
  const avgLossBarPct = Math.min(100, (kpis.avgLossRR / maxAvgWL) * 100);

  const maxLongShort = Math.max(
    Math.abs(kpis.longNetRR),
    Math.abs(kpis.shortNetRR),
    0.01
  );
  const longBarPct = Math.min(100, (Math.max(0, kpis.longNetRR) / maxLongShort) * 100);
  const shortBarPct = Math.min(100, (Math.max(0, kpis.shortNetRR) / maxLongShort) * 100);

  const currentDrawdown =
    equitySeries.length > 0
      ? equitySeries[equitySeries.length - 1].drawdownRR
      : 0;
  const maxDrawdown =
    equitySeries.length > 0
      ? Math.min(...equitySeries.map((d) => d.drawdownRR))
      : 0;
  const displayedDrawdown = currentDrawdown < 0 ? currentDrawdown : maxDrawdown;

  const isFiltered = Boolean(pairFilter || timeFilter !== 'all');

  return (
    <div className="flex flex-col gap-4">
      {/* Minimal Filter Bar: Pair + Timeframe */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <SelectMenu
              size="sm"
              prefixLabel="Pair"
              placeholder="All Pairs"
              value={pairFilter}
              options={pairOptions}
              onChange={setPairFilter}
            />
          </div>

          <SegmentedTabs
            tier="view"
            ariaLabel="Dashboard timeframe"
            value={timeFilter}
            onChange={setTimeFilter}
            items={[
              { id: 'all', label: 'All Time' },
              { id: '30d', label: '30D' },
              { id: '90d', label: '90D' },
            ]}
          />

          {isFiltered && (
            <button
              type="button"
              onClick={() => {
                setPairFilter('');
                setTimeFilter('all');
              }}
              className="text-xs text-[#8A8A8A] hover:text-[#F5F5F5] px-2 py-1 cursor-pointer"
            >
              Reset ({scopedTrades.length}/{trades.length})
            </button>
          )}
        </div>

        <span className="text-xs text-[#696969]">
          {scopedTrades.length} {scopedTrades.length === 1 ? 'trade' : 'trades'}
        </span>
      </div>

      {/* 5 Essential KPIs Strip (Dedicated Updated Equity + 4 Performance Metrics) */}
      <section
        aria-label="Key trading performance metrics"
        className="bg-[#171717] border border-[#242424] rounded-[8px] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#202020]"
      >
        {/* KPI 1: UPDATED / CURRENT EQUITY (Dedicated Separate Parameter) */}
        <div className="p-4 flex flex-col justify-between gap-3">
          <div className="text-[10.5px] uppercase tracking-wider text-[#696969]">
            UPDATED EQUITY
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-[#F5F5F5] leading-none">
              {formatAccountSize(
                portfolioEquity?.currentEquity ?? settings.accountSize
              )}
            </div>
            <div className="text-xs text-[#7A7A7A] mt-1.5">
              Start {formatAccountSize(portfolioEquity?.startBalance ?? settings.accountSize)}
            </div>
          </div>
          <div className="flex flex-col gap-1 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-[#7A7A7A]">Net P&amp;L</span>
              <span
                className={`font-medium ${
                  (portfolioEquity?.netDollars ?? 0) > 0
                    ? 'text-[#12B67F]'
                    : (portfolioEquity?.netDollars ?? 0) < 0
                    ? 'text-[#E86D69]'
                    : 'text-[#A1A1AA]'
                }`}
              >
                {formatMetric(portfolioEquity?.netDollars ?? 0, 'usd', 2)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#7A7A7A]">Growth</span>
              <span
                className={`font-medium ${
                  (portfolioEquity?.growthPct ?? 0) > 0
                    ? 'text-[#12B67F]'
                    : (portfolioEquity?.growthPct ?? 0) < 0
                    ? 'text-[#E86D69]'
                    : 'text-[#A1A1AA]'
                }`}
              >
                {formatMetric(portfolioEquity?.growthPct ?? 0, 'pct', 1)}
              </span>
            </div>
            <div
              title={`Commissions: ${formatMetric(
                feeSummary.totalCommission,
                'usd',
                2
              )} · Swaps: ${formatMetric(feeSummary.totalSwap, 'usd', 2)}`}
              className="flex items-center justify-between"
            >
              <span className="text-[#7A7A7A]">Comm &amp; Swap</span>
              <span
                className={
                  feeSummary.totalFees < 0
                    ? 'text-[#E86D69]'
                    : feeSummary.totalFees > 0
                    ? 'text-[#12B67F]'
                    : 'text-[#696969]'
                }
              >
                {formatMetric(feeSummary.totalFees, 'usd', 2)}
              </span>
            </div>
          </div>
        </div>

        {/* KPI 2: NET P&L + Long vs Short */}
        <div className="p-4 flex flex-col justify-between gap-3">
          <div className="text-[10.5px] uppercase tracking-wider text-[#696969]">
            {unitMeta.netTitle}
          </div>
          <div>
            <div
              className={`text-2xl font-bold font-mono leading-none ${
                kpis.netRR >= 0 ? 'text-[#12B67F]' : 'text-[#E86D69]'
              }`}
            >
              {formatMetric(kpis.netRR, unit, 2)}
            </div>
            <div className="text-xs text-[#7A7A7A] mt-1.5">{unitMeta.netSub}</div>
          </div>
          <div className="flex flex-col gap-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#7A7A7A] w-3">L</span>
              <div className="flex-1 h-[4px] rounded-full bg-[#242424] overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    kpis.longNetRR >= 0 ? 'bg-[#12B67F]' : 'bg-[#E86D69]'
                  }`}
                  style={{ width: `${longBarPct}%` }}
                />
              </div>
              <span
                className={`shrink-0 ${
                  kpis.longNetRR >= 0 ? 'text-[#12B67F]' : 'text-[#E86D69]'
                }`}
              >
                {formatMetric(kpis.longNetRR, unit, 1, { compact: unit === 'usd' })}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#7A7A7A] w-3">S</span>
              <div className="flex-1 h-[4px] rounded-full bg-[#242424] overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    kpis.shortNetRR >= 0 ? 'bg-[#12B67F]' : 'bg-[#E86D69]'
                  }`}
                  style={{ width: `${shortBarPct}%` }}
                />
              </div>
              <span
                className={`shrink-0 ${
                  kpis.shortNetRR >= 0 ? 'text-[#12B67F]' : 'text-[#E86D69]'
                }`}
              >
                {formatMetric(kpis.shortNetRR, unit, 1, { compact: unit === 'usd' })}
              </span>
            </div>
          </div>
        </div>

        {/* KPI 2: WIN RATE */}
        <div className="p-4 flex flex-col justify-between gap-3">
          <div className="text-[10.5px] uppercase tracking-wider text-[#696969]">
            WIN RATE
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-[#F5F5F5] leading-none">
              {formatNumber(kpis.winRateExBE, 1)}%
            </div>
            <div className="text-xs text-[#7A7A7A] mt-1.5">
              {kpis.wins}W - {kpis.losses}L{kpis.be > 0 ? ` - ${kpis.be}BE` : ''}
            </div>
          </div>
          <div>
            <div className="w-full h-[4px] flex items-center gap-1">
              <div
                className="h-full rounded-full bg-[#12B67F] transition-all"
                style={{ width: `${totalWL > 0 ? winBarPct : 0}%` }}
              />
              <div
                className="h-full rounded-full bg-[#E86D69] transition-all"
                style={{ width: `${totalWL > 0 ? 100 - winBarPct : 0}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] mt-1.5">
              <span className="text-[#12B67F]">{kpis.wins} wins</span>
              <span className="text-[#E86D69]">{kpis.losses} losses</span>
            </div>
          </div>
        </div>

        {/* KPI 3: PROFIT FACTOR (Unitless ratio) */}
        <div className="p-4 flex flex-col justify-between gap-3">
          <div className="text-[10.5px] uppercase tracking-wider text-[#696969]">
            PROFIT FACTOR
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-[#F5F5F5] leading-none">
              {kpis.profitFactor === Infinity
                ? 'Inf'
                : kpis.totalTrades === 0
                ? '0.00'
                : formatNumber(kpis.profitFactor, 2)}
            </div>
            <div className="text-xs text-[#7A7A7A] mt-1.5">Gross Wins / Losses</div>
          </div>
          <div className="flex flex-col gap-1 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-[#7A7A7A]">Best trade</span>
              <span className="text-[#12B67F] font-medium">
                {formatMetric(kpis.bestTradeRR, unit, 1, { compact: unit === 'usd' })}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#7A7A7A]">Worst trade</span>
              <span className="text-[#E86D69] font-medium">
                {formatMetric(kpis.worstTradeRR, unit, 1, { compact: unit === 'usd' })}
              </span>
            </div>
          </div>
        </div>

        {/* KPI 4: EXPECTANCY */}
        <div className="p-4 flex flex-col justify-between gap-3">
          <div className="text-[10.5px] uppercase tracking-wider text-[#696969]">
            {unitMeta.avgTitle}
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-[#F5F5F5] leading-none">
              {formatMetric(kpis.avgRR, unit, 2)}
            </div>
            <div className="text-xs text-[#7A7A7A] mt-1.5">Per trade average</div>
          </div>
          <div className="flex flex-col gap-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex-1 h-[4px] rounded-full bg-[#242424] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#12B67F]"
                  style={{ width: `${avgWinBarPct}%` }}
                />
              </div>
              <span className="text-[#12B67F] shrink-0">
                {formatMetric(kpis.avgWinRR, unit, 2)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex-1 h-[4px] rounded-full bg-[#242424] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#E86D69]"
                  style={{ width: `${avgLossBarPct}%` }}
                />
              </div>
              <span className="text-[#E86D69] shrink-0">
                {formatMetric(-kpis.avgLossRR, unit, 2)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2 Essential Charts: Equity Curve + Drawdown */}
      <section
        aria-label="Equity curve and drawdown"
        className="bg-[#171717] border border-[#242424] rounded-[8px] grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#202020]"
      >
        {/* Equity Curve */}
        <div className="p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10.5px] uppercase tracking-wider text-[#696969]">
                {unitMeta.equityTitle}
              </div>
              <div className="flex flex-wrap items-baseline gap-2.5 mt-1">
                <span
                  className={`text-lg font-bold ${
                    kpis.netRR >= 0 ? 'text-[#12B67F]' : 'text-[#E86D69]'
                  }`}
                >
                  {formatMetric(kpis.netRR, unit, 2)}
                </span>
                {portfolioEquity && (
                  <span className="text-[11px] text-[#7A7A7A]">
                    Equity{' '}
                    <strong className="text-[#CFCFCF]">
                      {formatAccountSize(portfolioEquity.currentEquity)}
                    </strong>
                  </span>
                )}
              </div>
            </div>
            <TrendingUp
              className={`w-4 h-4 ${
                kpis.netRR >= 0 ? 'text-[#12B67F]' : 'text-[#E86D69]'
              }`}
            />
          </div>

          <div className="h-[150px] mt-3">
            {equitySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#575757]">
                Log trades with outcomes to plot equity curve
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={equitySeries}
                  margin={{ top: 6, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="tsCumGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor={kpis.netRR >= 0 ? '#12B67F' : '#E86D69'}
                        stopOpacity={0.22}
                      />
                      <stop
                        offset="95%"
                        stopColor={kpis.netRR >= 0 ? '#12B67F' : '#E86D69'}
                        stopOpacity={0.0}
                      />
                    </linearGradient>
                  </defs>
                  <ReferenceLine y={0} stroke="#262626" />
                  <XAxis
                    dataKey="shortDate"
                    tick={AXIS_TICK_STYLE}
                    axisLine={{ stroke: '#262626' }}
                    tickLine={false}
                    minTickGap={24}
                    padding={{ left: 8, right: 10 }}
                  />
                  <YAxis
                    tick={AXIS_TICK_STYLE}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={(v) => formatAxisMetric(v, unit)}
                  />
                  <Tooltip
                    content={
                      <FinancialTooltip
                        valueFormatter={(v) => [
                          formatMetric(v, unit, 2),
                          'Cumulative',
                        ]}
                      />
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulativeRR"
                    stroke={kpis.netRR >= 0 ? '#12B67F' : '#E86D69'}
                    strokeWidth={1.8}
                    fill="url(#tsCumGrad)"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Drawdown Curve */}
        <div className="p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10.5px] uppercase tracking-wider text-[#696969]">
                DRAWDOWN
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-lg font-bold text-[#E86D69]">
                  {displayedDrawdown < 0
                    ? formatMetric(displayedDrawdown, unit, 2)
                    : formatMetric(0, unit, 2, { signed: false })}
                </span>
                <span className="text-[11px] text-[#696969]">
                  {currentDrawdown < 0 ? 'current' : 'max'}
                </span>
              </div>
            </div>
            <Activity className="w-4 h-4 text-[#7A7A7A]" />
          </div>

          <div className="h-[150px] mt-3">
            {equitySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#575757]">
                No drawdown data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={equitySeries}
                  margin={{ top: 6, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="tsDdGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E86D69" stopOpacity={0.04} />
                      <stop offset="95%" stopColor="#E86D69" stopOpacity={0.24} />
                    </linearGradient>
                  </defs>
                  <ReferenceLine y={0} stroke="#3A2828" strokeWidth={1} />
                  <XAxis
                    dataKey="shortDate"
                    tick={AXIS_TICK_STYLE}
                    axisLine={{ stroke: '#262626' }}
                    tickLine={false}
                    minTickGap={24}
                    padding={{ left: 8, right: 10 }}
                  />
                  <YAxis
                    tick={AXIS_TICK_STYLE}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={(v) => formatAxisMetric(v, unit)}
                  />
                  <Tooltip
                    content={
                      <FinancialTooltip
                        valueFormatter={(v) => [
                          formatMetric(v, unit, 2),
                          'Drawdown',
                        ]}
                      />
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="drawdownRR"
                    stroke="#E86D69"
                    strokeWidth={1.8}
                    fill="url(#tsDdGrad)"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      {/* Embedded Monthly Calendar with Weekly Summary */}
      <CalendarView
        trades={scopedTrades}
        unit={unit}
        settings={settings}
        brandName={brandName}
        accountName={accountName}
        onEditTrade={onEditTrade}
        onNewTrade={onNewTrade}
        onAskAladin={onAskAladin}
        embedded
      />
    </div>
  );
}

// ============================================================================
// 2. UPGRADED 6-TAB ANALYTICS HUB
// ============================================================================
const ANALYTICS_TABS = [
  { id: 'overview', label: 'Overview', schemaField: null, singular: 'Overview' },
  {
    id: 'entryModel',
    label: 'Entry Models',
    schemaField: 'Entry Model',
    singular: 'Entry Model',
  },
  {
    id: 'narrative',
    label: 'Narratives',
    schemaField: 'Narrative',
    singular: 'Narrative',
  },
  {
    id: 'session',
    label: 'Sessions',
    schemaField: 'Session',
    singular: 'Session',
  },
  { id: 'asset', label: 'Pairs', schemaField: null, singular: 'Pair' },
  {
    id: 'periodic',
    label: 'Monthly / Weekly',
    schemaField: null,
    singular: 'Period',
  },
];

export function AnalyticsHubView({
  trades,
  selectOptions,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS,
  onNewTrade,
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const [pairFilter, setPairFilter] = useState('');
  const [timeFilter, setTimeFilter] = useState('all');
  const [periodicMode, setPeriodicMode] = useState('monthly');
  const unitMeta = getUnitMeta(unit);

  const pairOptions = useMemo(() => {
    const syms = Array.from(new Set(trades.map((t) => t.asset).filter(Boolean))).sort();
    return syms.map((s) => ({ value: s, label: s }));
  }, [trades]);

  const scopedTrades = useMemo(() => {
    const now = new Date();
    return trades.filter((t) => {
      if (pairFilter && activeTab !== 'asset' && t.asset !== pairFilter) return false;
      if (timeFilter !== 'all' && t.dateStart) {
        const days = timeFilter === '30d' ? 30 : 90;
        const cutoff = new Date(now.getTime() - days * 86400000)
          .toISOString()
          .slice(0, 10);
        if (t.dateStart < cutoff) return false;
      }
      return true;
    });
  }, [trades, pairFilter, timeFilter, activeTab]);

  const kpis = useMemo(
    () => computeSummaryKPIs(scopedTrades, unit, settings),
    [scopedTrades, unit, settings]
  );
  const targetCapture = useMemo(
    () => computeTargetCaptureStats(scopedTrades),
    [scopedTrades]
  );
  const directionRows = useMemo(
    () => computeDirectionBreakdown(scopedTrades, unit, settings),
    [scopedTrades, unit, settings]
  );
  const { bestEdge, biggestLeak } = useMemo(
    () => computeEdgeAndLeak(scopedTrades, unit, settings),
    [scopedTrades, unit, settings]
  );
  const feeSummary = useMemo(
    () => computeFeeSummary(scopedTrades, settings),
    [scopedTrades, settings]
  );

  const tradeSeries = useMemo(
    () =>
      activeTab === 'overview'
        ? computeTradeByTradeSeries(scopedTrades, unit, settings)
        : [],
    [scopedTrades, activeTab, unit, settings]
  );
  const heatmapData = useMemo(
    () =>
      activeTab === 'overview'
        ? computeSessionWeekdayHeatmap(scopedTrades, unit, settings)
        : null,
    [scopedTrades, activeTab, unit, settings]
  );
  const propRisk = useMemo(
    () =>
      activeTab === 'overview'
        ? computePropFirmRiskMetrics(scopedTrades, unit, settings)
        : null,
    [scopedTrades, activeTab, unit, settings]
  );
  const targetVsAchieved = useMemo(
    () =>
      activeTab === 'overview' ? computeTargetVsAchievedSeries(scopedTrades) : [],
    [scopedTrades, activeTab]
  );
  const rBuckets = useMemo(
    () => (activeTab === 'overview' ? computeRRDistributionSeries(scopedTrades) : []),
    [scopedTrades, activeTab]
  );

  const currentTabConfig =
    ANALYTICS_TABS.find((t) => t.id === activeTab) || ANALYTICS_TABS[0];

  const breakdownRows = useMemo(() => {
    if (activeTab === 'overview' || activeTab === 'periodic') return [];
    return computeCategoryBreakdown(scopedTrades, activeTab, 'rr-desc', unit, settings);
  }, [scopedTrades, activeTab, unit, settings]);

  const monthlyRows = useMemo(
    () =>
      activeTab === 'periodic'
        ? computeMonthlyRRSeries(scopedTrades, unit, settings)
        : [],
    [scopedTrades, activeTab, unit, settings]
  );
  const weeklyRows = useMemo(
    () =>
      activeTab === 'periodic'
        ? computeWeeklyRRSeries(scopedTrades, false, unit, settings)
        : [],
    [scopedTrades, activeTab, unit, settings]
  );

  const longRow = directionRows[0];
  const shortRow = directionRows[1];

  return (
    <div className="flex flex-col gap-4">
      {/* Row 1: 6-Tab Scope Bar + Pair & Timeframe Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <SegmentedTabs
          tier="scope"
          ariaLabel="Analytics section"
          value={activeTab}
          onChange={setActiveTab}
          items={ANALYTICS_TABS.map((t) => ({ id: t.id, label: t.label }))}
        />

        <div className="flex flex-wrap items-center gap-2">
          {activeTab !== 'asset' && (
            <div className="w-36">
              <SelectMenu
                size="sm"
                prefixLabel="Pair"
                placeholder="All"
                value={pairFilter}
                options={pairOptions}
                onChange={setPairFilter}
              />
            </div>
          )}

          <SegmentedTabs
            tier="view"
            ariaLabel="Analytics timeframe"
            value={timeFilter}
            onChange={setTimeFilter}
            items={[
              { id: 'all', label: 'All' },
              { id: '30d', label: '30D' },
              { id: '90d', label: '90D' },
            ]}
          />
        </div>
      </div>

      {/* Always-On 4-Column Edge Metrics Strip */}
      <section
        aria-label="Core trading edge parameters"
        className="bg-[#171717] border border-[#242424] rounded-[8px] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#202020]"
      >
        {/* 1. Target Capture % */}
        <div className="p-4 flex flex-col justify-between gap-1.5">
          <span className="text-[10.5px] uppercase tracking-wider text-[#696969]">
            TARGET CAPTURE %
          </span>
          <div className="flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold leading-none ${
                targetCapture.capturePct === null
                  ? 'text-[#7A7A7A]'
                  : targetCapture.capturePct >= 90
                  ? 'text-[#12B67F]'
                  : targetCapture.capturePct >= 70
                  ? 'text-[#EC9B20]'
                  : 'text-[#E86D69]'
              }`}
            >
              {targetCapture.capturePct !== null ? `${targetCapture.capturePct}%` : '-'}
            </span>
          </div>
          <span className="text-[11px] text-[#7A7A7A]">
            {targetCapture.sampleCount > 0
              ? `Avg ${targetCapture.avgAchieved}R / ${targetCapture.avgTarget}R target`
              : 'Add Target & Achieved RR on wins'}
          </span>
        </div>

        {/* 2. Long vs Short Edge */}
        <div className="p-4 flex flex-col justify-between gap-2">
          <span className="text-[10.5px] uppercase tracking-wider text-[#696969]">
            LONG VS SHORT EDGE
          </span>
          <div className="flex flex-col gap-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[#A1A1AA]">
                <ArrowUpRight className="w-3.5 h-3.5 text-[#12B67F]" />
                <span>Long ({longRow.winRateExBE}%)</span>
              </span>
              <span
                className={`font-semibold ${
                  longRow.netRR >= 0 ? 'text-[#12B67F]' : 'text-[#E86D69]'
                }`}
              >
                {formatMetric(longRow.netRR, unit, 2)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[#A1A1AA]">
                <ArrowDownRight className="w-3.5 h-3.5 text-[#E86D69]" />
                <span>Short ({shortRow.winRateExBE}%)</span>
              </span>
              <span
                className={`font-semibold ${
                  shortRow.netRR >= 0 ? 'text-[#12B67F]' : 'text-[#E86D69]'
                }`}
              >
                {formatMetric(shortRow.netRR, unit, 2)}
              </span>
            </div>
          </div>
        </div>

        {/* 3. Max Streaks */}
        <div className="p-4 flex flex-col justify-between gap-1.5">
          <span className="text-[10.5px] uppercase tracking-wider text-[#696969]">
            MAX STREAKS
          </span>
          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-bold text-[#12B67F] leading-none">
              {kpis.maxWinStreak}W
            </span>
            <span className="text-lg font-bold text-[#E86D69] leading-none">
              {kpis.maxLossStreak}L
            </span>
          </div>
          <span className="text-[11px] text-[#7A7A7A]">
            Expectancy {formatMetric(kpis.avgRR, unit, 2)} / trade
          </span>
        </div>

        {/* 4. Best Edge vs Biggest Leak */}
        <div className="p-4 flex flex-col justify-between gap-2">
          <span className="text-[10.5px] uppercase tracking-wider text-[#696969]">
            TOP EDGE VS LEAK
          </span>
          <div className="flex flex-col gap-1 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#7A7A7A] shrink-0">Scale</span>
              <span className="text-[#12B67F] font-semibold truncate">
                {bestEdge
                  ? `${bestEdge.name} (${formatMetric(bestEdge.netRR, unit, 1, {
                      compact: unit === 'usd',
                    })})`
                  : '-'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#7A7A7A] shrink-0">Fix</span>
              <span className="text-[#E86D69] font-semibold truncate">
                {biggestLeak
                  ? `${biggestLeak.name} (${formatMetric(biggestLeak.netRR, unit, 1, {
                      compact: unit === 'usd',
                    })})`
                  : 'No losing tags'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* TAB CONTENT */}
      {activeTab === 'overview' ? (
        <OverviewAnalyticsPanel
          tradeSeries={tradeSeries}
          heatmapData={heatmapData}
          propRisk={propRisk}
          feeSummary={feeSummary}
          targetVsAchieved={targetVsAchieved}
          directionRows={directionRows}
          rBuckets={rBuckets}
          kpis={kpis}
          tradesCount={scopedTrades.length}
          unit={unit}
          onNewTrade={onNewTrade}
        />
      ) : activeTab === 'periodic' ? (
        <PeriodicBreakdownPanel
          mode={periodicMode}
          onChangeMode={setPeriodicMode}
          monthlyRows={monthlyRows}
          weeklyRows={weeklyRows}
          unit={unit}
          onNewTrade={onNewTrade}
        />
      ) : breakdownRows.length === 0 ? (
        <div className="bg-[#171717] border border-[#242424] rounded-[8px]">
          <EmptyState
            icon={BarChart3}
            title={`No ${currentTabConfig.label.toLowerCase()} data yet`}
            description={`Tag your trades with a ${currentTabConfig.singular.toLowerCase()} to see which setups print and which ones leak.`}
            actionLabel="Log Trade"
            onAction={() => onNewTrade?.()}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* 2-Chart Visual Header above every Breakdown Table */}
          <BreakdownVisualCharts
            label={currentTabConfig.label}
            rows={breakdownRows}
            unit={unit}
          />

          <ChartCard
            title={`${currentTabConfig.label} Performance Table`}
            subtitle={`${breakdownRows.length} ${currentTabConfig.label.toLowerCase()} ranked by ${unitMeta.netCol}`}
            bodyClassName="p-0"
          >
            <ExpectancyTableRows
              fieldLabel={currentTabConfig.singular}
              schemaField={currentTabConfig.schemaField}
              rows={breakdownRows}
              selectOptions={selectOptions}
              unit={unit}
            />
          </ChartCard>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// BREAKDOWN VISUAL CHARTS (Horizontal Net P&L + Win Rate % with 50% line)
// ============================================================================
function BreakdownVisualCharts({ label, rows, unit = 'rr' }) {
  const unitMeta = getUnitMeta(unit);
  const chartRows = rows.slice(0, 10).map((r) => ({
    ...r,
    shortName: r.name.length > 16 ? `${r.name.slice(0, 15)}…` : r.name,
  }));
  const chartHeight = Math.max(190, Math.min(320, chartRows.length * 32 + 34));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Left: Horizontal Net P&L Comparison */}
      <ChartCard
        title={`${label} — ${unitMeta.netCol}`}
        subtitle="Visual ranking of top earners vs. leaks"
      >
        <div style={{ height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartRows}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
            >
              <ReferenceLine x={0} stroke="#2E2E2E" />
              <XAxis
                type="number"
                tick={AXIS_TICK_STYLE}
                axisLine={{ stroke: '#262626' }}
                tickLine={false}
                tickFormatter={(v) => formatAxisMetric(v, unit)}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                tick={AXIS_TICK_STYLE}
                axisLine={false}
                tickLine={false}
                width={106}
              />
              <Tooltip
                cursor={{ fill: '#1F1F1F' }}
                content={
                  <FinancialTooltip
                    valueFormatter={(v, _, p) => [
                      `${formatMetric(v, unit, 2)} (${p.count}t · ${p.winRateExBE}% WR)`,
                      p.name,
                    ]}
                  />
                }
              />
              <Bar dataKey="netRR" radius={[0, 4, 4, 0]} maxBarSize={20}>
                {chartRows.map((entry, idx) => (
                  <Cell
                    key={`bn-${idx}`}
                    fill={entry.netRR >= 0 ? '#12B67F' : '#E86D69'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Right: Win Rate % Comparison with 50% Reference */}
      <ChartCard
        title={`${label} — Win Rate %`}
        subtitle="Strike rate with 50% reference line"
      >
        <div style={{ height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartRows}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
            >
              <ReferenceLine x={50} stroke="#525252" strokeDasharray="3 3" />
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={AXIS_TICK_STYLE}
                axisLine={{ stroke: '#262626' }}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                tick={AXIS_TICK_STYLE}
                axisLine={false}
                tickLine={false}
                width={106}
              />
              <Tooltip
                cursor={{ fill: '#1F1F1F' }}
                content={
                  <FinancialTooltip
                    valueFormatter={(v, _, p) => [
                      `${v}% (${p.wins}W / ${p.losses}L)`,
                      p.name,
                    ]}
                  />
                }
              />
              <Bar dataKey="winRateExBE" radius={[0, 4, 4, 0]} maxBarSize={20}>
                {chartRows.map((entry, idx) => (
                  <Cell
                    key={`bw-${idx}`}
                    fill={
                      entry.winRateExBE >= 55
                        ? '#12B67F'
                        : entry.winRateExBE >= 40
                        ? '#EC9B20'
                        : '#E86D69'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
}

// ============================================================================
// OVERVIEW TAB: Prop-Firm & Institutional Visual Analytics Cockpit
// ============================================================================
function OverviewAnalyticsPanel({
  tradeSeries,
  heatmapData,
  propRisk,
  feeSummary,
  targetVsAchieved,
  directionRows,
  rBuckets,
  kpis,
  tradesCount,
  unit = 'rr',
  onNewTrade,
}) {
  const unitMeta = getUnitMeta(unit);

  if (tradesCount === 0) {
    return (
      <div className="bg-[#171717] border border-[#242424] rounded-[8px]">
        <EmptyState
          icon={BarChart3}
          title="No trades in this filter window"
          description="Log trades or widen the Pair / Timeframe filter to view institutional charts and prop-firm risk metrics."
          actionLabel="Log Trade"
          onAction={() => onNewTrade?.()}
        />
      </div>
    );
  }

  const consistencyPct = propRisk?.consistencyPct ?? 0;
  const consistencyTone =
    consistencyPct <= 35
      ? 'bg-[#12B67F]'
      : consistencyPct <= 50
      ? 'bg-[#EC9B20]'
      : 'bg-[#E86D69]';

  return (
    <div className="flex flex-col gap-4">
      {/* Row 1: Trade-by-Trade Equity + High-Water Mark | Trade Outcome Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Trade-by-Trade Equity & Peak"
          subtitle="Cumulative curve vs. dashed High-Water Mark"
        >
          <div className="h-[220px]">
            {tradeSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#575757]">
                No trade sequence data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={tradeSeries}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="anEqGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor={kpis.netRR >= 0 ? '#12B67F' : '#E86D69'}
                        stopOpacity={0.22}
                      />
                      <stop
                        offset="95%"
                        stopColor={kpis.netRR >= 0 ? '#12B67F' : '#E86D69'}
                        stopOpacity={0.0}
                      />
                    </linearGradient>
                  </defs>
                  <ReferenceLine y={0} stroke="#262626" />
                  <XAxis
                    dataKey="tradeNum"
                    tick={AXIS_TICK_STYLE}
                    axisLine={{ stroke: '#262626' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={AXIS_TICK_STYLE}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={(v) => formatAxisMetric(v, unit)}
                  />
                  <Tooltip
                    content={
                      <FinancialTooltip
                        valueFormatter={(v, name, p) => [
                          formatMetric(v, unit, 2),
                          name === 'peak'
                            ? 'Peak Equity'
                            : `${p.asset} (${p.date})`,
                        ]}
                      />
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulative"
                    stroke={kpis.netRR >= 0 ? '#12B67F' : '#E86D69'}
                    strokeWidth={1.8}
                    fill="url(#anEqGrad)"
                    dot={false}
                  />
                  <Line
                    type="stepAfter"
                    dataKey="peak"
                    stroke="#5BB2C9"
                    strokeWidth={1.2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </ChartCard>

        <ChartCard
          title="Trade-by-Trade Outcome Bars"
          subtitle="Chronological wins & losses with Avg Win / Loss lines"
        >
          <div className="h-[220px]">
            {tradeSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#575757]">
                No closed trades yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={tradeSeries}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <ReferenceLine y={0} stroke="#2E2E2E" />
                  {kpis.avgWinRR > 0 && (
                    <ReferenceLine
                      y={kpis.avgWinRR}
                      stroke="#12B67F"
                      strokeDasharray="3 3"
                      strokeOpacity={0.55}
                    />
                  )}
                  {kpis.avgLossRR > 0 && (
                    <ReferenceLine
                      y={-kpis.avgLossRR}
                      stroke="#E86D69"
                      strokeDasharray="3 3"
                      strokeOpacity={0.55}
                    />
                  )}
                  <XAxis
                    dataKey="tradeNum"
                    tick={AXIS_TICK_STYLE}
                    axisLine={{ stroke: '#262626' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={AXIS_TICK_STYLE}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={(v) => formatAxisMetric(v, unit)}
                  />
                  <Tooltip
                    cursor={{ fill: '#1F1F1F' }}
                    content={
                      <FinancialTooltip
                        valueFormatter={(v, _, p) => [
                          formatMetric(v, unit, 2),
                          `${p.asset} · ${p.date}`,
                        ]}
                      />
                    }
                  />
                  <Bar dataKey="pnl" radius={[3, 3, 0, 0]} maxBarSize={28}>
                    {tradeSeries.map((entry, idx) => (
                      <Cell
                        key={`tb-${idx}`}
                        fill={
                          entry.pnl > 0
                            ? '#12B67F'
                            : entry.pnl < 0
                            ? '#E86D69'
                            : '#525252'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </ChartCard>
      </div>

      {/* Row 2: Session × Day-of-Week Heatmap | Prop-Firm Risk & Consistency */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 flex flex-col">
          <ChartCard
            title="Session × Day-of-Week Heatmap"
            subtitle="Spot your strongest killzone + weekday combinations"
            className="h-full"
            bodyClassName="p-4 flex flex-col justify-center"
          >
            {heatmapData && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="text-[#696969] uppercase text-[10px]">
                      <th className="py-1.5 px-2 text-left w-28">Session</th>
                      {heatmapData.days.map((d) => (
                        <th key={d} className="py-1.5 px-1.5 text-center">
                          {d}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {heatmapData.rows.map((row) => (
                      <tr key={row.session}>
                        <td className="py-1.5 px-2 text-[#A1A1AA] whitespace-nowrap">
                          {row.session}
                        </td>
                        {row.cells.map((cell) => {
                          const intensity =
                            cell.count > 0
                              ? Math.max(
                                  0.16,
                                  Math.min(0.65, Math.abs(cell.net) / heatmapData.maxAbs)
                                )
                              : 0;
                          const bgStyle =
                            cell.count === 0
                              ? { backgroundColor: '#131313' }
                              : cell.net > 0
                              ? { backgroundColor: `rgba(18, 182, 127, ${intensity})` }
                              : cell.net < 0
                              ? { backgroundColor: `rgba(232, 109, 105, ${intensity})` }
                              : { backgroundColor: '#222222' };

                          return (
                            <td key={cell.day} className="p-1">
                              <div
                                style={bgStyle}
                                title={
                                  cell.count > 0
                                    ? `${row.session} · ${cell.day}: ${formatMetric(
                                        cell.net,
                                        unit,
                                        2
                                      )} (${cell.count}t · ${cell.winRate}% WR)`
                                    : `${row.session} · ${cell.day}: No trades`
                                }
                                className="h-[52px] rounded-[5px] border border-[#222222] flex flex-col items-center justify-center leading-tight"
                              >
                                {cell.count > 0 ? (
                                  <>
                                    <span className="font-semibold text-[#F5F5F5]">
                                      {formatMetric(cell.net, unit, 1, {
                                        compact: unit === 'usd',
                                      })}
                                    </span>
                                    <span className="text-[9.5px] text-[#CFCFCF]/80 mt-0.5">
                                      {cell.count}t · {cell.winRate}%
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[#3A3A3A]">-</span>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ChartCard>
        </div>

        {/* Prop-Firm Risk & Consistency Panel */}
        <div className="lg:col-span-5 flex flex-col">
          <ChartCard
            title="Prop-Firm Risk & Consistency"
            subtitle="FTMO / Topstep style drawdown & consistency checks"
            className="h-full"
            bodyClassName="p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex flex-col justify-between gap-3 h-full">
              {/* Consistency Rule Bar */}
              <div className="bg-[#131313] border border-[#222222] rounded-[6px] p-3">
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span className="text-[#A1A1AA]">
                    Best Day % of Total Profit
                  </span>
                  <span
                    className={`font-semibold ${
                      consistencyPct <= 35
                        ? 'text-[#12B67F]'
                        : consistencyPct <= 50
                        ? 'text-[#EC9B20]'
                        : 'text-[#E86D69]'
                    }`}
                  >
                    {consistencyPct}%
                  </span>
                </div>
                <div className="relative w-full h-2 rounded-full bg-[#242424] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${consistencyTone}`}
                    style={{ width: `${Math.min(100, consistencyPct)}%` }}
                  />
                  <span
                    title="35% Prop-Firm Consistency Guideline"
                    className="absolute top-0 bottom-0 left-[35%] w-[1.5px] bg-[#E5E5E5]/70"
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#696969] mt-1.5">
                  <span>Target &le; 35%</span>
                  <span>
                    Best day: {formatMetric(propRisk?.bestDay ?? 0, unit, 2)}
                  </span>
                </div>
              </div>

              {/* Key Prop Risk Figures */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#131313] border border-[#222222] rounded-[6px] p-2.5">
                  <div className="text-[10px] uppercase text-[#696969]">
                    Worst Day
                  </div>
                  <div className="text-xs font-bold text-[#E86D69] mt-1">
                    {formatMetric(propRisk?.worstDay ?? 0, unit, 1, {
                      compact: unit === 'usd',
                    })}
                  </div>
                </div>
                <div className="bg-[#131313] border border-[#222222] rounded-[6px] p-2.5">
                  <div className="text-[10px] uppercase text-[#696969]">
                    Max DD
                  </div>
                  <div className="text-xs font-bold text-[#E86D69] mt-1">
                    {formatMetric(propRisk?.maxDrawdown ?? 0, unit, 1, {
                      compact: unit === 'usd',
                    })}
                  </div>
                </div>
                <div className="bg-[#131313] border border-[#222222] rounded-[6px] p-2.5">
                  <div className="text-[10px] uppercase text-[#696969]">
                    Green Days
                  </div>
                  <div className="text-xs font-bold text-[#12B67F] mt-1">
                    {propRisk?.profitableDaysPct ?? 0}%
                  </div>
                </div>
              </div>

              {/* Gross vs Net & Broker Fees (Commissions + Swaps) */}
              {feeSummary && (
                <div className="bg-[#131313] border border-[#222222] rounded-[6px] p-2.5">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#696969] mb-2">
                    <span>Gross vs. Net &amp; Broker Fees</span>
                    {feeSummary.feeDragPct > 0 && (
                      <span className="text-[#EC9B20]">
                        {feeSummary.feeDragPct}% fee drag
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-[10px] text-[#7A7A7A]">Gross P&amp;L</div>
                      <div
                        className={`text-xs font-semibold mt-0.5 ${
                          feeSummary.grossDollars > 0
                            ? 'text-[#12B67F]'
                            : feeSummary.grossDollars < 0
                            ? 'text-[#E86D69]'
                            : 'text-[#CFCFCF]'
                        }`}
                      >
                        {formatMetric(feeSummary.grossDollars, 'usd', 2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#7A7A7A]">Commissions</div>
                      <div
                        className={`text-xs font-semibold mt-0.5 ${
                          feeSummary.totalCommission < 0
                            ? 'text-[#E86D69]'
                            : 'text-[#8A8A8A]'
                        }`}
                      >
                        {formatMetric(feeSummary.totalCommission, 'usd', 2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#7A7A7A]">Swaps</div>
                      <div
                        className={`text-xs font-semibold mt-0.5 ${
                          feeSummary.totalSwap < 0
                            ? 'text-[#E86D69]'
                            : feeSummary.totalSwap > 0
                            ? 'text-[#12B67F]'
                            : 'text-[#8A8A8A]'
                        }`}
                      >
                        {formatMetric(feeSummary.totalSwap, 'usd', 2)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Long vs Short Visual Bar Comparison */}
              <div className="h-[92px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={directionRows}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                  >
                    <ReferenceLine x={0} stroke="#2E2E2E" />
                    <XAxis
                      type="number"
                      tick={AXIS_TICK_STYLE}
                      axisLine={{ stroke: '#262626' }}
                      tickLine={false}
                      tickFormatter={(v) => formatAxisMetric(v, unit)}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tick={AXIS_TICK_STYLE}
                      axisLine={false}
                      tickLine={false}
                      width={46}
                    />
                    <Tooltip
                      cursor={{ fill: '#1F1F1F' }}
                      content={
                        <FinancialTooltip
                          valueFormatter={(v, _, p) => [
                            `${formatMetric(v, unit, 2)} (${p.winRateExBE}% WR · PF ${p.profitFactor})`,
                            p.name,
                          ]}
                        />
                      }
                    />
                    <Bar dataKey="netRR" radius={[0, 4, 4, 0]} maxBarSize={20}>
                      {directionRows.map((entry, idx) => (
                        <Cell
                          key={`dr-${idx}`}
                          fill={entry.netRR >= 0 ? '#12B67F' : '#E86D69'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </ChartCard>
        </div>
      </div>

      {/* Row 3: Edgewonk Target vs Achieved RR | R-Multiple Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Planned Target RR vs. Achieved RR"
          subtitle="Edgewonk trade management — see if you hold to TP or exit early"
        >
          <div className="h-[205px]">
            {targetVsAchieved.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#575757]">
                Log Target RR &amp; Achieved RR on trades to track TP discipline
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={targetVsAchieved}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <ReferenceLine y={0} stroke="#2E2E2E" />
                  <XAxis
                    dataKey="shortLabel"
                    tick={AXIS_TICK_STYLE}
                    axisLine={{ stroke: '#262626' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={AXIS_TICK_STYLE}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                    tickFormatter={(v) => `${v}R`}
                  />
                  <Tooltip
                    cursor={{ fill: '#1F1F1F' }}
                    content={
                      <FinancialTooltip
                        valueFormatter={(v, name, p) => [
                          `${Number(v) > 0 ? '+' : ''}${v}R`,
                          name === 'targetRR'
                            ? `Planned Target (${p.asset})`
                            : `Achieved (${p.date})`,
                        ]}
                      />
                    }
                  />
                  <Bar
                    dataKey="targetRR"
                    fill="#3F3F46"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={16}
                  />
                  <Bar dataKey="achievedRR" radius={[3, 3, 0, 0]} maxBarSize={16}>
                    {targetVsAchieved.map((entry, idx) => (
                      <Cell
                        key={`ta-${idx}`}
                        fill={entry.achievedRR >= 0 ? '#12B67F' : '#E86D69'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </ChartCard>

        {/* R-Multiple Distribution */}
        <ChartCard
          title="R-Multiple Distribution"
          subtitle="How your realized trade R-multiples cluster"
        >
          <div className="h-[205px]">
            {rBuckets.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#575757]">
                Log realized RR values to see distribution
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={rBuckets}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <XAxis
                    dataKey="label"
                    tick={AXIS_TICK_STYLE}
                    axisLine={{ stroke: '#262626' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={AXIS_TICK_STYLE}
                    axisLine={false}
                    tickLine={false}
                    width={28}
                  />
                  <Tooltip
                    cursor={{ fill: '#1F1F1F' }}
                    content={
                      <FinancialTooltip
                        valueFormatter={(v) => [`${v} trades`, 'Count']}
                      />
                    }
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={38}>
                    {rBuckets.map((entry, idx) => (
                      <Cell
                        key={`rb-${idx}`}
                        fill={
                          entry.tone === 'loss'
                            ? '#E86D69'
                            : entry.tone === 'profit'
                            ? '#12B67F'
                            : entry.tone === 'highlight'
                            ? '#5BB2C9'
                            : '#525252'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </ChartCard>
      </div>
    </div>
  );
}

// ============================================================================
// MONTHLY / WEEKLY TOGGLE PANEL (Composed Bar + Cumulative Growth Line)
// ============================================================================
function PeriodicBreakdownPanel({
  mode,
  onChangeMode,
  monthlyRows,
  weeklyRows,
  unit = 'rr',
  onNewTrade,
}) {
  const unitMeta = getUnitMeta(unit);
  const rawRows =
    mode === 'monthly'
      ? monthlyRows.map((m) => ({
          period: m.label || m.month,
          trades: m.trades,
          winRate: m.winRate,
          rr: m.rr,
        }))
      : weeklyRows.map((w) => ({
          period: w.label,
          trades: w.trades,
          winRate: w.winRate,
          rr: w.rr,
        }));

  let running = 0;
  const rows = rawRows.map((r) => {
    running += r.rr;
    return { ...r, cumulative: Number(running.toFixed(2)) };
  });

  if (!rows.length) {
    return (
      <div className="bg-[#171717] border border-[#242424] rounded-[8px]">
        <EmptyState
          icon={BarChart3}
          title="No periodic data yet"
          description="Log trades with dates and outcomes to track monthly and weekly consistency."
          actionLabel="Log Trade"
          onAction={() => onNewTrade?.()}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ChartCard
        title={mode === 'monthly' ? unitMeta.monthlyTitle : unitMeta.weeklyTitle}
        subtitle="Period bars with cumulative growth line overlay"
        action={
          <SegmentedTabs
            tier="view"
            ariaLabel="Periodic granularity"
            value={mode}
            onChange={onChangeMode}
            items={[
              { id: 'monthly', label: 'Monthly' },
              { id: 'weekly', label: 'Weekly' },
            ]}
          />
        }
      >
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <ReferenceLine y={0} stroke="#262626" />
              <XAxis
                dataKey="period"
                tick={AXIS_TICK_STYLE}
                axisLine={{ stroke: '#262626' }}
                tickLine={false}
              />
              <YAxis
                tick={AXIS_TICK_STYLE}
                axisLine={false}
                tickLine={false}
                width={46}
                tickFormatter={(v) => formatAxisMetric(v, unit)}
              />
              <Tooltip
                cursor={{ fill: '#1F1F1F' }}
                content={
                  <FinancialTooltip
                    valueFormatter={(v, name, p) => [
                      formatMetric(v, unit, 2),
                      name === 'cumulative'
                        ? 'Cumulative Total'
                        : `${mode === 'monthly' ? 'Month' : 'Week'} (${p.winRate}% WR · ${p.trades}t)`,
                    ]}
                  />
                }
              />
              <Bar dataKey="rr" radius={[4, 4, 0, 0]} maxBarSize={42}>
                {rows.map((entry, idx) => (
                  <Cell
                    key={`p-${idx}`}
                    fill={entry.rr >= 0 ? '#12B67F' : '#E86D69'}
                  />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="cumulative"
                stroke="#5BB2C9"
                strokeWidth={2}
                dot={{ r: 3, fill: '#5BB2C9', strokeWidth: 0 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <ChartCard
        title={mode === 'monthly' ? 'Monthly Breakdown' : 'Weekly Breakdown'}
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#141414] border-b border-[#222222] text-[#696969] uppercase text-[10.5px]">
              <tr>
                <th className="py-2.5 px-4">
                  {mode === 'monthly' ? 'Month' : 'Week'}
                </th>
                <th className="py-2.5 px-4">Trades</th>
                <th className="py-2.5 px-4">Win Rate</th>
                <th className="py-2.5 px-4 text-right">{unitMeta.netCol}</th>
                <th className="py-2.5 px-4 text-right">Cumulative</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]">
              {rows.map((r) => (
                <tr key={r.period} className="hover:bg-[#1D1D1D]">
                  <td className="py-2.5 px-4 text-[#F5F5F5]">{r.period}</td>
                  <td className="py-2.5 px-4 text-[#8A8A8A]">{r.trades}</td>
                  <td className="py-2.5 px-4 text-[#CFCFCF]">{r.winRate}%</td>
                  <td
                    className={`py-2.5 px-4 text-right font-semibold ${
                      r.rr > 0
                        ? 'text-[#12B67F]'
                        : r.rr < 0
                        ? 'text-[#E86D69]'
                        : 'text-[#8A8A8A]'
                    }`}
                  >
                    {formatMetric(r.rr, unit, 2)}
                  </td>
                  <td className="py-2.5 px-4 text-right text-[#5BB2C9]">
                    {formatMetric(r.cumulative, unit, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}

// ============================================================================
// Shared Ranked Performance Table (with Avg + Win Rate + PF + Net)
// ============================================================================
function ExpectancyTableRows({
  fieldLabel,
  schemaField,
  rows,
  selectOptions,
  unit = 'rr',
}) {
  const unitMeta = getUnitMeta(unit);
  const maxAbsRR = useMemo(
    () => Math.max(...rows.map((r) => Math.abs(r.netRR)), 0.01),
    [rows]
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-[#141414] border-b border-[#222222] text-[#696969] uppercase text-[10.5px]">
          <tr>
            <th className="py-2.5 px-4">{fieldLabel}</th>
            <th className="py-2.5 px-4">Trades</th>
            <th className="py-2.5 px-4">W / L / BE</th>
            <th className="py-2.5 px-4 min-w-[140px]">Win Rate</th>
            <th className="py-2.5 px-4 text-right">{unitMeta.avgCol}</th>
            <th className="py-2.5 px-4 text-right">PF</th>
            <th className="py-2.5 px-4 text-right min-w-[155px]">
              {unitMeta.netCol}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#202020]">
          {rows.map((r) => {
            const barWidth = Math.min(100, (Math.abs(r.netRR) / maxAbsRR) * 100);
            return (
              <tr key={r.name} className="hover:bg-[#1D1D1D]">
                <td className="py-2.5 px-4">
                  {schemaField ? (
                    <Badge
                      value={r.name}
                      color={getOptionColor(selectOptions, schemaField, r.name)}
                    />
                  ) : (
                    <SymbolChip symbol={r.name} />
                  )}
                </td>
                <td className="py-2.5 px-4 text-[#A1A1AA]">{r.count}</td>
                <td className="py-2.5 px-4 text-[#7A7A7A]">
                  <span className="text-[#12B67F]">{r.wins}W</span> /{' '}
                  <span className="text-[#E86D69]">{r.losses}L</span> /{' '}
                  <span className="text-[#8A8A8A]">{r.be}BE</span>
                </td>
                <td className="py-2.5 px-4">
                  <div className="flex items-center gap-2">
                    <div className="w-20 h-[3px] rounded-full bg-[#262626] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#12B67F]"
                        style={{
                          width: `${Math.min(100, Math.max(0, r.winRateExBE))}%`,
                        }}
                      />
                    </div>
                    <span className="text-[#F5F5F5]">{r.winRateExBE}%</span>
                  </div>
                </td>
                <td
                  className={`py-2.5 px-4 text-right ${
                    r.avgRR > 0
                      ? 'text-[#12B67F]'
                      : r.avgRR < 0
                      ? 'text-[#E86D69]'
                      : 'text-[#8A8A8A]'
                  }`}
                >
                  {formatMetric(r.avgRR, unit, 2)}
                </td>
                <td className="py-2.5 px-4 text-right text-[#CFCFCF]">
                  {r.profitFactor !== undefined ? r.profitFactor.toFixed(2) : '-'}
                </td>
                <td className="py-2.5 px-4 text-right">
                  <div className="inline-flex items-center justify-end gap-2.5 w-full">
                    <div className="hidden sm:block w-16 h-[4px] rounded-full bg-[#242424] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          r.netRR >= 0 ? 'bg-[#12B67F]' : 'bg-[#E86D69]'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <span
                      className={`font-semibold min-w-[68px] ${
                        r.netRR > 0
                          ? 'text-[#12B67F]'
                          : r.netRR < 0
                          ? 'text-[#E86D69]'
                          : 'text-[#8A8A8A]'
                      }`}
                    >
                      {formatMetric(r.netRR, unit, 2)}
                    </span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
