import React, { useMemo, useState } from 'react';
import { Check, Layers } from 'lucide-react';
import {
  DEFAULT_UNIT_SETTINGS,
  formatMetric,
  getTradeMetricValue,
} from '../../utils/analytics';

export function useAssetSummaries(
  trades,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  return useMemo(() => {
    const map = new Map();
    for (const t of trades) {
      const sym = (t.asset || 'UNTITLED').trim();
      const prev = map.get(sym) || { asset: sym, count: 0, netRR: 0, wins: 0, losses: 0 };
      prev.count += 1;
      prev.netRR += getTradeMetricValue(t, unit, settings) ?? 0;
      if (t.result === 'W') prev.wins += 1;
      else if (t.result === 'L') prev.losses += 1;
      map.set(sym, prev);
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        netRR: Number(item.netRR.toFixed(2)),
      }))
      .sort((a, b) => b.count - a.count || b.netRR - a.netRR || a.asset.localeCompare(b.asset));
  }, [trades, unit, settings]);
}

export function filterTradesByTabs(trades, selectedPairs = [], selectedResult = '') {
  return trades.filter((t) => {
    if (selectedPairs.length > 0 && !selectedPairs.includes(t.asset)) {
      return false;
    }
    if (selectedResult && t.result !== selectedResult) {
      return false;
    }
    return true;
  });
}

/**
 * TradeSync-Styled Pair Watchlist & Outcome Filter Bar:
 * - Active pair pill uses solid off-white #E5E5E5 fill + #0A0A0A dark bold text (matching "All Journals" in Dribbble Slide 1)
 * - Inactive pair pills use #141414 surface + 1px #242424 border + emerald/coral net R
 * - Right-side outcome tabs use #141414 track + #262626 elevated active segment
 */
export default function TableTabFilter({
  trades = [],
  selectedPairs = [],
  onChangePairs,
  selectedResult = '',
  onChangeResult,
  showResultTabs = true,
  showPairTelemetry = true,
  compact = false,
  className = '',
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS,
}) {
  const [multiMode, setMultiMode] = useState(false);
  const assetSummaries = useAssetSummaries(trades, unit, settings);

  const handlePairTap = (asset, event) => {
    if (!onChangePairs) return;
    const isMultiClick = multiMode || event?.shiftKey || event?.ctrlKey || event?.metaKey;

    if (isMultiClick) {
      if (selectedPairs.includes(asset)) {
        onChangePairs(selectedPairs.filter((p) => p !== asset));
      } else {
        onChangePairs([...selectedPairs, asset]);
      }
      return;
    }

    if (selectedPairs.length === 1 && selectedPairs[0] === asset) {
      onChangePairs([]);
    } else {
      onChangePairs([asset]);
    }
  };

  const allActive = selectedPairs.length === 0;
  const pillHeight = compact ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-3 text-xs';

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2.5 font-mono ${className}`}
      role="toolbar"
      aria-label="Pair and outcome filters"
    >
      {/* Left: Pair Watchlist Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
        <button
          type="button"
          aria-pressed={allActive}
          onClick={() => onChangePairs?.([])}
          className={`${pillHeight} rounded-[6px] border inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
            allActive
              ? 'bg-[#E5E5E5] border-[#E5E5E5] text-[#0A0A0A] font-semibold'
              : 'bg-[#141414] border-[#242424] text-[#8E8E8E] hover:text-[#F5F5F5] hover:border-[#333333]'
          }`}
        >
          <span>All Pairs</span>
          <span
            className={`text-[10.5px] px-1.5 py-0.5 rounded-[4px] leading-none ${
              allActive
                ? 'bg-[#0A0A0A]/12 text-[#0A0A0A]'
                : 'bg-[#222222] text-[#8E8E8E]'
            }`}
          >
            {trades.length}
          </span>
        </button>

        {assetSummaries.map((item) => {
          const active = selectedPairs.includes(item.asset);
          const rrTone = active
            ? item.netRR >= 0
              ? 'text-[#065F46]'
              : 'text-[#991B1B]'
            : item.netRR > 0
            ? 'text-[#12B67F]'
            : item.netRR < 0
            ? 'text-[#E86D69]'
            : 'text-[#7A7A7A]';

          return (
            <button
              key={item.asset}
              type="button"
              aria-pressed={active}
              title={`${item.asset}: ${item.count} trade(s), Net ${formatMetric(
                item.netRR,
                unit,
                1
              )}. Tap to isolate, Shift/Ctrl+Click for multi-pair.`}
              onClick={(e) => handlePairTap(item.asset, e)}
              className={`${pillHeight} rounded-[6px] border inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
                active
                  ? 'bg-[#E5E5E5] border-[#E5E5E5] text-[#0A0A0A] font-semibold'
                  : 'bg-[#141414] border-[#242424] text-[#CFCFCF] hover:text-[#FFFFFF] hover:border-[#333333]'
              }`}
            >
              {active && multiMode && <Check className="w-3 h-3 shrink-0" />}
              <span>{item.asset}</span>
              {showPairTelemetry ? (
                <span className={`text-[11px] ${rrTone}`}>
                  {formatMetric(item.netRR, unit, 1, { compact: unit === 'usd' })}
                </span>
              ) : (
                <span className="text-[11px] opacity-65">{item.count}</span>
              )}
            </button>
          );
        })}

        {assetSummaries.length > 2 && (
          <button
            type="button"
            aria-pressed={multiMode}
            onClick={() => setMultiMode((m) => !m)}
            title="Toggle multi-pair selection mode"
            className={`${pillHeight} rounded-[6px] border inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
              multiMode
                ? 'bg-[#262626] border-[#404040] text-[#F5F5F5] font-medium'
                : 'bg-transparent border-dashed border-[#262626] text-[#6E6E6E] hover:text-[#B4B4B8]'
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>Multi</span>
          </button>
        )}
      </div>

      {/* Right: Tier-2 Outcome Segmented Tabs (All | Wins | Losses | BE) */}
      {showResultTabs && onChangeResult && (
        <div
          className="inline-flex items-center rounded-[6px] bg-[#141414] border border-[#242424] p-[3px] gap-0.5 shrink-0"
          role="group"
          aria-label="Filter by trade outcome"
        >
          {[
            { id: '', label: 'All' },
            { id: 'W', label: 'Wins', dot: 'bg-[#12B67F]' },
            { id: 'L', label: 'Losses', dot: 'bg-[#E86D69]' },
            { id: 'BE', label: 'BE', dot: 'bg-[#7BAEB8]' },
          ].map((tab) => {
            const active = selectedResult === tab.id;
            return (
              <button
                key={tab.id || 'all'}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onChangeResult(active && tab.id !== '' ? '' : tab.id)
                }
                className={`px-2.5 ${
                  compact ? 'h-6 text-[11px]' : 'h-6.5 text-xs'
                } rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#262626] text-[#F5F5F5] font-medium border border-[#333333]'
                    : 'text-[#7A7A7A] hover:text-[#D4D4D4] border border-transparent'
                }`}
              >
                {tab.dot && <span className={`w-1.5 h-1.5 rounded-full ${tab.dot}`} />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
