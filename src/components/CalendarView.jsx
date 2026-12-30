import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
} from 'lucide-react';
import { PositionBadge, ResultBadge, SymbolChip } from './Badge';
import { BrandLogoMark, BrandNameText } from './Sidebar';
import CalendarDayModal from './CalendarDayModal';
import FlexCardModal from './FlexCardModal';
import { Button, EmptyState } from './ui/Primitives';
import TableTabFilter, { filterTradesByTabs } from './ui/TableTabFilter';
import {
  DEFAULT_UNIT_SETTINGS,
  formatDisplayDate,
  formatMetric,
  getTradeMetricValue,
} from '../utils/analytics';

const COLUMNS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Weekly'];

export default function CalendarView({
  trades,
  onEditTrade,
  onNewTrade,
  onAskAladin,
  embedded = false,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS,
  brandName = 'medhi_jaff',
  accountName = 'Main Account',
}) {
  const [selectedPairs, setSelectedPairs] = useState([]);
  const [selectedResult, setSelectedResult] = useState('');

  const scopedTrades = useMemo(
    () =>
      embedded ? trades : filterTradesByTabs(trades, selectedPairs, selectedResult),
    [trades, selectedPairs, selectedResult, embedded]
  );

  const initialDate = useMemo(() => {
    if (trades.length > 0 && trades[0]?.dateStart) {
      const [y, m] = trades[0].dateStart.split('-').map(Number);
      if (y && m) return new Date(y, m - 1, 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, [trades.length === 0]);

  const [cursor, setCursor] = useState(initialDate);
  const [selectedIso, setSelectedIso] = useState(() => trades[0]?.dateStart || '');
  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [flexModalOpen, setFlexModalOpen] = useState(false);
  const [flexInitialMode, setFlexInitialMode] = useState('day');

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  const tradesByDate = useMemo(() => {
    const map = new Map();
    for (const t of scopedTrades) {
      if (!t.dateStart) continue;
      const d = t.dateStart.slice(0, 10);
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(t);
    }
    return map;
  }, [scopedTrades]);

  const monthTrades = useMemo(
    () => scopedTrades.filter((t) => (t.dateStart || '').startsWith(monthPrefix)),
    [scopedTrades, monthPrefix]
  );

  // Build rows of 7 day cells + 1 Weekly summary cell (8 columns total, matching Slide 1)
  const weekRows = useMemo(() => {
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ empty: true, key: `empty-start-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${monthPrefix}-${String(day).padStart(2, '0')}`;
      const dayTrades = tradesByDate.get(iso) || [];
      const dayRR = dayTrades.reduce(
        (s, t) => s + (getTradeMetricValue(t, unit, settings) ?? 0),
        0
      );
      cells.push({
        empty: false,
        key: iso,
        iso,
        day,
        trades: dayTrades,
        dayRR: Number(dayRR.toFixed(2)),
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ empty: true, key: `empty-end-${cells.length}` });
    }

    const rows = [];
    for (let r = 0; r < cells.length; r += 7) {
      const slice = cells.slice(r, r + 7);
      let weekRR = 0;
      let weekTradesCount = 0;
      for (const c of slice) {
        if (!c.empty) {
          weekRR += c.dayRR;
          weekTradesCount += c.trades.length;
        }
      }
      rows.push({
        weekKey: `week-${r}`,
        days: slice,
        weekRR: Number(weekRR.toFixed(2)),
        weekTradesCount,
      });
    }
    return rows;
  }, [year, month, monthPrefix, tradesByDate, unit, settings]);

  const monthTitle = cursor.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const selectedDayTrades = selectedIso ? tradesByDate.get(selectedIso) || [] : [];

  return (
    <div className="flex flex-col gap-3.5">
      {/* Standalone Filter Bar */}
      {!embedded && (
        <div className="bg-[#171717] border border-[#242424] rounded-[8px] px-4 py-2.5">
          <TableTabFilter
            trades={trades}
            selectedPairs={selectedPairs}
            onChangePairs={setSelectedPairs}
            selectedResult={selectedResult}
            onChangeResult={setSelectedResult}
            showResultTabs={true}
            showPairTelemetry={true}
            compact
          />
        </div>
      )}

      {/* Main 8-Column TradeSync Calendar Container */}
      <section
        aria-label="Trading performance calendar"
        className="bg-[#171717] border border-[#242424] rounded-[8px] overflow-hidden"
      >
        {/* Top Calendar Header Bar */}
        <div className="min-h-[52px] px-4 py-2.5 border-b border-[#222222] flex flex-wrap items-center justify-between gap-3">
          {/* Left: Brand + Title */}
          <div className="flex items-center gap-2">
            <BrandLogoMark size="sm" />
            <BrandNameText name={brandName} className="text-xs" />
            <span className="text-xs text-[#CFCFCF]">Tradesyncer Calendar</span>
          </div>

          {/* Center: < Month YYYY > */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              className="p-1 rounded text-[#7A7A7A] hover:text-[#F5F5F5] hover:bg-[#222222] cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-medium text-[#F5F5F5] min-w-[120px] text-center">
              {monthTitle}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              className="p-1 rounded text-[#7A7A7A] hover:text-[#F5F5F5] hover:bg-[#222222] cursor-pointer transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Right: Solid White "Journal Card" Primary Action */}
          <div className="flex items-center gap-2">
            {scopedTrades.length > 0 &&
              scopedTrades[0]?.dateStart &&
              !scopedTrades[0].dateStart.startsWith(monthPrefix) && (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    const [y, m] = scopedTrades[0].dateStart.split('-').map(Number);
                    if (y && m) {
                      setCursor(new Date(y, m - 1, 1));
                      setSelectedIso(scopedTrades[0].dateStart);
                    }
                  }}
                >
                  Latest Month
                </Button>
              )}

            <Button
              variant="primary"
              size="xs"
              icon={Sparkles}
              onClick={() => {
                setFlexInitialMode(selectedDayTrades.length > 0 ? 'day' : 'month');
                setFlexModalOpen(true);
              }}
              title="Generate a shareable profit Flex Card (PNG)"
            >
              Flex Card
            </Button>
          </div>
        </div>

        {/* Mobile Agenda View (< 640px) */}
        <div className="sm:hidden">
          {monthTrades.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarIcon}
              title={`No trades in ${monthTitle}`}
              description="Navigate months or log an execution for this month."
              actionLabel="Log Execution"
              onAction={() => onNewTrade({ dateStart: `${monthPrefix}-01` })}
            />
          ) : (
            <div className="divide-y divide-[#202020]">
              {monthTrades.map((t) => {
                const metricVal = getTradeMetricValue(t, unit, settings);
                return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onEditTrade(t)}
                  className="w-full text-left px-4 py-3 flex items-center justify-between gap-2 hover:bg-[#1E1E1E] cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#7A7A7A]">
                      {formatDisplayDate(t.dateStart)}
                    </span>
                    <SymbolChip symbol={t.asset} />
                    <PositionBadge value={t.position} size="xs" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold ${
                        metricVal > 0
                          ? 'text-[#12B67F]'
                          : metricVal < 0
                          ? 'text-[#E86D69]'
                          : 'text-[#8A8A8A]'
                      }`}
                    >
                      {formatMetric(metricVal, unit, 2)}
                    </span>
                    <ResultBadge value={t.result} size="xs" />
                  </div>
                </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop & Tablet 8-Column Grid (Sun..Sat + Weekly) */}
        <div className="hidden sm:block overflow-x-auto">
          <div className="min-w-[740px]">
            {/* Header Row */}
            <div className="grid grid-cols-8 border-b border-[#222222] bg-[#171717]">
              {COLUMNS.map((col) => (
                <div
                  key={col}
                  className={`h-[34px] flex items-center justify-center text-[11px] text-[#7A7A7A] border-r last:border-r-0 border-[#202020] ${
                    col === 'Weekly' ? 'bg-[#171918]' : ''
                  }`}
                >
                  {col}
                </div>
              ))}
            </div>

            {/* Week Rows */}
            {weekRows.map((row) => (
              <div
                key={row.weekKey}
                className="grid grid-cols-8 border-b last:border-b-0 border-[#202020]"
              >
                {row.days.map((cell) => {
                  if (cell.empty) {
                    return (
                      <div
                        key={cell.key}
                        className="h-[74px] bg-[#151515] border-r border-[#202020]"
                      />
                    );
                  }

                  const hasTrades = cell.trades.length > 0;
                  const isSelected = selectedIso === cell.iso;

                  return (
                    <div
                      key={cell.key}
                      title="Click to select day · Double-click to inspect trades"
                      onClick={() => setSelectedIso(cell.iso)}
                      onDoubleClick={() => {
                        setSelectedIso(cell.iso);
                        setDayModalOpen(true);
                      }}
                      className={`relative h-[74px] p-2 border-r border-[#202020] flex flex-col justify-between group cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#161F1B]/60'
                          : 'bg-[#171717] hover:bg-[#1D1D1D]'
                      }`}
                    >
                      {/* Crisp 1.5px white inset border on active/selected day (matching Thu 19 in Slide 1) */}
                      {isSelected && (
                        <span
                          className="pointer-events-none absolute inset-[1px] border-[1.5px] border-[#D4D4D4] rounded-[2px]"
                          aria-hidden="true"
                        />
                      )}

                      {/* Top Row: Quick Add (+) on hover left, Day Number top-right */}
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          aria-label={`Log trade on ${cell.iso}`}
                          title={`Log execution on ${cell.iso}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onNewTrade({
                              dateStart: cell.iso,
                              ...(selectedPairs.length === 1
                                ? { asset: selectedPairs[0] }
                                : {}),
                            });
                          }}
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded text-[#6E6E6E] hover:text-[#F5F5F5] hover:bg-[#262626] transition-opacity cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <span className="text-[11px] text-[#CFCFCF] leading-none">
                          {cell.day}
                        </span>
                      </div>

                      {/* Centered Trade PnL / R-Multiple + Trade Count */}
                      {hasTrades ? (
                        <div className="flex flex-col items-center justify-center pb-1">
                          <span
                            className={`text-xs font-medium leading-tight ${
                              cell.dayRR > 0
                                ? 'text-[#12B67F]'
                                : cell.dayRR < 0
                                ? 'text-[#E86D69]'
                                : 'text-[#A1A1AA]'
                            }`}
                          >
                            {formatMetric(cell.dayRR, unit, 2, {
                              compact: unit === 'usd',
                            })}
                          </span>
                          <span className="text-[10px] text-[#696969] mt-0.5 leading-none">
                            {cell.trades.length}{' '}
                            {cell.trades.length === 1 ? 'trade' : 'trades'}
                          </span>
                        </div>
                      ) : (
                        <div />
                      )}
                    </div>
                  );
                })}

                {/* 8th Column: Weekly Summary (#171918 subtle emerald-tinted dark surface) */}
                <div className="h-[74px] p-2 bg-[#171918] flex flex-col items-center justify-center text-center">
                  {row.weekTradesCount > 0 ? (
                    <>
                      <span
                        className={`text-xs font-medium leading-tight ${
                          row.weekRR > 0
                            ? 'text-[#12B67F]'
                            : row.weekRR < 0
                            ? 'text-[#E86D69]'
                            : 'text-[#A1A1AA]'
                        }`}
                      >
                        {formatMetric(row.weekRR, unit, 2, {
                          compact: unit === 'usd',
                        })}
                      </span>
                      <span className="text-[10px] text-[#696969] mt-0.5 leading-none">
                        {row.weekTradesCount}{' '}
                        {row.weekTradesCount === 1 ? 'trade' : 'trades'}
                      </span>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>

      </section>

      {/* TradeZella-style Quick Day Detail Modal (opens on double-click) */}
      <CalendarDayModal
        open={dayModalOpen}
        isoDate={selectedIso}
        trades={selectedDayTrades}
        unit={unit}
        settings={settings}
        onClose={() => setDayModalOpen(false)}
        onEditTrade={onEditTrade}
        onAskAladin={onAskAladin}
        onOpenFlexCard={(m) => {
          setFlexInitialMode(m || 'day');
          setFlexModalOpen(true);
        }}
        onNewTrade={(defaults) =>
          onNewTrade({
            ...defaults,
            ...(selectedPairs.length === 1 ? { asset: selectedPairs[0] } : {}),
          })
        }
      />

      {/* Interactive Profit Flex Card Studio */}
      <FlexCardModal
        open={flexModalOpen}
        initialMode={flexInitialMode}
        selectedIso={selectedIso}
        monthTitle={monthTitle}
        monthTrades={monthTrades}
        dayTrades={selectedDayTrades}
        allTrades={scopedTrades}
        brandName={brandName}
        accountName={accountName}
        unit={unit}
        settings={settings}
        onClose={() => setFlexModalOpen(false)}
      />
    </div>
  );
}
