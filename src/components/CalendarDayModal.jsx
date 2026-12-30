import React, { useEffect, useMemo } from 'react';
import { Calendar as CalendarIcon, Edit3, Plus, Sparkles, X } from 'lucide-react';
import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PositionBadge, ResultBadge, SymbolChip } from './Badge';
import { Button, EmptyState } from './ui/Primitives';
import {
  DEFAULT_UNIT_SETTINGS,
  computeFeeSummary,
  computeSummaryKPIs,
  formatAxisMetric,
  formatDisplayDateWithWeekday,
  formatMetric,
  formatNumber,
  getTradeMetricValue,
} from '../utils/analytics';

const AXIS_TICK = {
  fill: '#696969',
  fontSize: 10,
  fontFamily: '"IBM Plex Mono", monospace',
};

function formatReadableDate(iso) {
  return formatDisplayDateWithWeekday(iso);
}

function formatOpenTimeAndDuration(openIso, closeIso) {
  if (!openIso) return 'Closed';
  const start = new Date(openIso);
  if (Number.isNaN(start.getTime())) return 'Closed';
  const hhmm = start.toLocaleTimeString('en-US', {
    hour12: true,
    hour: 'numeric',
    minute: '2-digit',
  });
  if (!closeIso) return hhmm;
  const end = new Date(closeIso);
  if (Number.isNaN(end.getTime()) || end <= start) return hhmm;
  const mins = Math.round((end - start) / 60000);
  if (mins < 60) return `${hhmm} · ${mins}m`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hhmm} · ${h}h ${rem}m` : `${hhmm} · ${h}h`;
}

export default function CalendarDayModal({
  open,
  isoDate,
  trades = [],
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS,
  onClose,
  onEditTrade,
  onNewTrade,
  onOpenFlexCard,
  onAskAladin,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const kpis = useMemo(
    () => computeSummaryKPIs(trades, unit, settings),
    [trades, unit, settings]
  );

  const intradaySeries = useMemo(() => {
    if (trades.length === 0) return [];
    const sorted = [...trades].sort((a, b) =>
      (a.createdAt || '').localeCompare(b.createdAt || '')
    );
    let running = 0;
    const points = [{ step: '0', label: 'Start', equity: 0, delta: 0, asset: '' }];
    sorted.forEach((t, idx) => {
      const val = getTradeMetricValue(t, unit, settings) ?? 0;
      running += val;
      points.push({
        step: `#${idx + 1}`,
        label: `#${idx + 1} ${t.asset || ''}`.trim(),
        equity: Number(running.toFixed(2)),
        delta: Number(val.toFixed(2)),
        asset: t.asset || '',
      });
    });
    return points;
  }, [trades, unit, settings]);

  const feeSummary = useMemo(
    () => computeFeeSummary(trades, settings),
    [trades, settings]
  );

  if (!open || !isoDate) return null;

  const isPositiveDay = kpis.netRR > 0;
  const isNegativeDay = kpis.netRR < 0;
  const curveColor = isNegativeDay ? '#E86D69' : '#12B67F';
  const grossPnl =
    unit === 'usd' ? feeSummary.grossDollars : kpis.grossGain - kpis.grossLoss;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-[var(--z-modal)] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88dvh] bg-[#171717] border border-[#2C2C2C] rounded-[10px] flex flex-col overflow-hidden shadow-[var(--shadow-modal)] animate-modal-enter"
      >
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-[#222222] bg-[#131313] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <h2
              id="day-modal-title"
              className="text-sm font-semibold text-[#F5F5F5]"
            >
              {formatReadableDate(isoDate)}
            </h2>
            {trades.length > 0 && (
              <>
                <span className="text-[#525252]">·</span>
                <span
                  className={`text-sm font-bold ${
                    isPositiveDay
                      ? 'text-[#12B67F]'
                      : isNegativeDay
                      ? 'text-[#E86D69]'
                      : 'text-[#A1A1AA]'
                  }`}
                >
                  Net P&amp;L {formatMetric(kpis.netRR, unit, 2)}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {trades.length > 0 && onAskAladin && (
              <button
                type="button"
                onClick={() => {
                  const dateLabel = formatReadableDate(isoDate);
                  const summaryLines = trades
                    .map(
                      (t) =>
                        `${t.asset} (${t.position || '-'}, ${t.result || '-'}, ${formatMetric(
                          getTradeMetricValue(t, unit, settings),
                          unit
                        )}, ${t.session || 'No session'}, emotions: ${t.emotions || 'none'})`
                    )
                    .join('; ');
                  onClose();
                  onAskAladin({
                    trade: trades[0] || null,
                    topic: 'review',
                    label: `Debrief Day · ${dateLabel}`,
                    prompt: `Debrief my entire trading day on ${dateLabel} (${trades.length} trade(s), Net ${formatMetric(
                      kpis.netRR,
                      unit,
                      2
                    )}): ${summaryLines}. Evaluate my sequence of executions, emotional control, risk management, and what I should carry into my next session.`,
                  });
                }}
                className="h-7 px-2.5 rounded-[6px] bg-[#14232C] hover:bg-[#1B303C] border border-[#2A4B5E] text-[11px] font-medium text-[#8FE0F4] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#5BB2C9]" />
                <span>Debrief with ALADIN</span>
              </button>
            )}
            <Button
              variant="secondary"
              size="xs"
              icon={Plus}
              onClick={() => {
                onClose();
                onNewTrade({ dateStart: isoDate });
              }}
            >
              Add Trade
            </Button>
            <Button
              variant="ghost"
              size="iconSm"
              aria-label="Close day details"
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
          {trades.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarIcon}
              title={`No trades logged on ${formatReadableDate(isoDate)}`}
              description="Click below to record an execution for this date."
              actionLabel="Log Trade on This Day"
              onAction={() => {
                onClose();
                onNewTrade({ dateStart: isoDate });
              }}
            />
          ) : (
            <>
              {/* Middle Split: Left Intraday Curve + Right 2x4 Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                {/* Left: Intraday Equity Curve */}
                <div className="md:col-span-5 h-[132px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={intradaySeries}
                      margin={{ top: 6, right: 10, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="dayModalGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop
                            offset="5%"
                            stopColor={curveColor}
                            stopOpacity={0.38}
                          />
                          <stop
                            offset="95%"
                            stopColor={curveColor}
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                      </defs>
                      <ReferenceLine y={0} stroke="#2A2A2A" />
                      <XAxis dataKey="step" hide />
                      <YAxis
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        width={46}
                        tickFormatter={(v) => formatAxisMetric(v, unit)}
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const pt = payload[0].payload;
                          return (
                            <div className="bg-[#141414] border border-[#2C2C2C] rounded-[6px] px-2.5 py-1.5 text-[11px] font-mono">
                              <div className="text-[#8A8A8A]">{pt.label}</div>
                              <div className="text-[#F5F5F5] font-semibold mt-0.5">
                                {formatMetric(pt.equity, unit, 2)}
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Area
                        type="linear"
                        dataKey="equity"
                        stroke={curveColor}
                        strokeWidth={1.8}
                        fill="url(#dayModalGrad)"
                        dot={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                {/* Right: 4-Column x 2-Row Quick Stats with Vertical Hairline Dividers */}
                <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#242424]">
                  {/* Col 1 */}
                  <div className="px-3 py-1 flex flex-col gap-4">
                    <div>
                      <div className="text-[10.5px] text-[#7A7A7A]">Total trades</div>
                      <div className="text-sm font-bold text-[#F5F5F5] mt-1">
                        {kpis.totalTrades}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-[#7A7A7A]">Winrate</div>
                      <div className="text-sm font-bold text-[#F5F5F5] mt-1">
                        {formatNumber(kpis.winRateExBE, 0)}%
                      </div>
                    </div>
                  </div>

                  {/* Col 2 */}
                  <div className="px-3 py-1 flex flex-col gap-4">
                    <div>
                      <div className="text-[10.5px] text-[#7A7A7A]">Winners</div>
                      <div className="text-sm font-bold text-[#12B67F] mt-1">
                        {kpis.wins}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-[#7A7A7A]">Losers</div>
                      <div className="text-sm font-bold text-[#E86D69] mt-1">
                        {kpis.losses}
                      </div>
                    </div>
                  </div>

                  {/* Col 3 */}
                  <div className="px-3 py-1 flex flex-col gap-4">
                    <div>
                      <div className="text-[10.5px] text-[#7A7A7A]">Gross P&amp;L</div>
                      <div
                        className={`text-sm font-bold mt-1 ${
                          grossPnl > 0
                            ? 'text-[#12B67F]'
                            : grossPnl < 0
                            ? 'text-[#E86D69]'
                            : 'text-[#F5F5F5]'
                        }`}
                      >
                        {formatMetric(grossPnl, unit, 2, {
                          compact: unit === 'usd',
                        })}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-[#7A7A7A]">Best trade</div>
                      <div className="text-sm font-bold text-[#F5F5F5] mt-1">
                        {formatMetric(kpis.bestTradeRR, unit, 1, {
                          compact: unit === 'usd',
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Col 4 */}
                  <div className="px-3 py-1 flex flex-col gap-4">
                    <div
                      title={`Commissions: ${formatMetric(
                        feeSummary.totalCommission,
                        'usd',
                        2
                      )} · Swaps: ${formatMetric(feeSummary.totalSwap, 'usd', 2)}`}
                    >
                      <div className="text-[10.5px] text-[#7A7A7A]">
                        Comm &amp; Swap
                      </div>
                      <div
                        className={`text-sm font-bold mt-1 ${
                          feeSummary.totalFees < 0
                            ? 'text-[#E86D69]'
                            : feeSummary.totalFees > 0
                            ? 'text-[#12B67F]'
                            : 'text-[#8A8A8A]'
                        }`}
                      >
                        {formatMetric(feeSummary.totalFees, 'usd', 2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-[#7A7A7A]">Profit factor</div>
                      <div className="text-sm font-bold text-[#F5F5F5] mt-1">
                        {kpis.profitFactor === Infinity
                          ? 'Inf'
                          : formatNumber(kpis.profitFactor, 2)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Compact Day Trades Table */}
              <div className="bg-[#131313] border border-[#222222] rounded-[8px] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#161616] border-b border-[#222222] text-[10.5px] uppercase tracking-wider text-[#696969]">
                      <tr>
                        <th className="py-2.5 px-3.5">Open time</th>
                        <th className="py-2.5 px-3">Ticker</th>
                        <th className="py-2.5 px-3">Side</th>
                        <th className="py-2.5 px-3">Session</th>
                        <th className="py-2.5 px-3">Entry Model</th>
                        <th className="py-2.5 px-3 text-right">Net P&amp;L</th>
                        <th className="py-2.5 px-3 text-right">Net ROI</th>
                        <th className="py-2.5 px-3 text-right">Realized R</th>
                        <th className="py-2.5 px-3.5 text-right">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202020]">
                      {trades.map((t) => {
                        const activeVal = getTradeMetricValue(t, unit, settings);
                        const pctVal = getTradeMetricValue(t, 'pct', settings);
                        const rrVal = getTradeMetricValue(t, 'rr', settings);
                        return (
                          <tr
                            key={t.id}
                            onClick={() => {
                              onClose();
                              onEditTrade(t);
                            }}
                            className="hover:bg-[#1E1E1E] cursor-pointer transition-colors"
                          >
                            <td className="py-2.5 px-3.5 text-[#8A8A8A] whitespace-nowrap">
                              {formatOpenTimeAndDuration(t.openTime, t.closeTime)}
                            </td>
                            <td className="py-2.5 px-3">
                              <SymbolChip symbol={t.asset} />
                            </td>
                            <td className="py-2.5 px-3">
                              {t.position ? (
                                <PositionBadge value={t.position} size="xs" />
                              ) : (
                                <span className="text-[#525252]">-</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-[#A1A1AA]">
                              {t.session || <span className="text-[#525252]">-</span>}
                            </td>
                            <td className="py-2.5 px-3 text-[#CFCFCF]">
                              {t.entryModel || (
                                <span className="text-[#525252]">-</span>
                              )}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-semibold ${
                                activeVal > 0
                                  ? 'text-[#12B67F]'
                                  : activeVal < 0
                                  ? 'text-[#E86D69]'
                                  : 'text-[#8A8A8A]'
                              }`}
                            >
                              {formatMetric(activeVal, unit, 2)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#A1A1AA]">
                              {pctVal !== null ? formatMetric(pctVal, 'pct', 2) : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#CFCFCF]">
                              {rrVal !== null ? formatMetric(rrVal, 'rr', 2) : '-'}
                            </td>
                            <td className="py-2.5 px-3.5 text-right">
                              {t.result ? (
                                <ResultBadge value={t.result} size="xs" />
                              ) : (
                                <span className="text-[#525252]">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#222222] bg-[#131313] flex items-center justify-between gap-2 shrink-0">
          <div>
            {trades.length > 0 && onOpenFlexCard && (
              <Button
                variant="secondary"
                size="sm"
                icon={Sparkles}
                onClick={() => {
                  onClose();
                  onOpenFlexCard('day');
                }}
              >
                Flex Card
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
            {trades.length > 0 && (
              <Button
                variant="primary"
                size="sm"
                icon={Edit3}
                onClick={() => {
                  onClose();
                  onEditTrade(trades[0]);
                }}
              >
                Edit
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
