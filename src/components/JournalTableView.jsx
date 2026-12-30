import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Copy,
  Edit3,
  Image as ImageIcon,
  Search,
  SearchX,
  Trash2,
  X,
} from 'lucide-react';
import Badge, {
  EmptyCellPlaceholder,
  PositionBadge,
  ResultBadge,
  SymbolChip,
  getOptionColor,
} from './Badge';
import { EmptyState, Input, SegmentedTabs } from './ui/Primitives';
import SelectMenu from './ui/Select';
import TableTabFilter from './ui/TableTabFilter';
import {
  DEFAULT_UNIT_SETTINGS,
  computeSummaryKPIs,
  formatDisplayDate,
  formatMetric,
  formatNumber,
  getTradeMetricValue,
  getUnitMeta,
} from '../utils/analytics';

const CORE_COLUMNS = [
  { id: 'dateStart', label: 'Date', sortable: true, minW: 'min-w-[104px]' },
  { id: 'asset', label: 'Asset', sortable: true, minW: 'min-w-[96px]' },
  { id: 'result', label: 'Result', sortable: true, minW: 'min-w-[74px]' },
  { id: 'position', label: 'Side', sortable: true, minW: 'min-w-[84px]' },
  { id: 'rrAchieved', label: 'RR', sortable: true, align: 'right', minW: 'min-w-[96px]' },
  { id: 'narrative', label: 'Narrative', sortable: true, minW: 'min-w-[126px]' },
  { id: 'session', label: 'Session', sortable: true, minW: 'min-w-[120px]' },
  { id: 'entryModel', label: 'Entry Model', sortable: true, minW: 'min-w-[144px]' },
  { id: 'screenshots', label: 'Chart', sortable: false, minW: 'min-w-[76px]' },
  { id: 'keyTakeAway', label: 'Take-Away & Emotions', sortable: false, minW: 'min-w-[210px]' },
];

const INITIAL_TAG_FILTERS = {
  result: '',
  position: '',
  session: '',
  entryModel: '',
  narrative: '',
};

const TAG_FILTER_LABELS = {
  result: 'Result',
  position: 'Side',
  session: 'Session',
  entryModel: 'Model',
  narrative: 'Narrative',
};

export default function JournalTableView({
  trades,
  selectOptions,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS,
  showAccountBadge = false,
  accountsById = {},
  searchInputRef,
  onNewTrade,
  onEditTrade,
  onDuplicateTrade,
  onDeleteTrade,
  onOpenLightbox,
}) {
  const unitMeta = getUnitMeta(unit);
  const [selectedPairs, setSelectedPairs] = useState([]);
  const [search, setSearch] = useState('');
  const [tagFilters, setTagFilters] = useState(INITIAL_TAG_FILTERS);
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);
  const [sortField, setSortField] = useState('dateStart');
  const [sortDir, setSortDir] = useState('desc');

  const needsReviewCount = useMemo(
    () => trades.filter((t) => t.needsReview).length,
    [trades]
  );

  const setSingleFilter = (key, val) => {
    setTagFilters((prev) => ({ ...prev, [key]: val }));
  };

  const toggleTapFilter = (key, val, event) => {
    if (event) event.stopPropagation();
    if (!val) return;

    if (key === 'asset') {
      if (selectedPairs.length === 1 && selectedPairs[0] === val) {
        setSelectedPairs([]);
      } else {
        setSelectedPairs([val]);
      }
      return;
    }

    setTagFilters((prev) => ({
      ...prev,
      [key]: prev[key] === val ? '' : val,
    }));
  };

  const filteredTrades = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trades
      .filter((t) => {
        if (onlyNeedsReview && !t.needsReview) return false;
        if (selectedPairs.length > 0 && !selectedPairs.includes(t.asset)) {
          return false;
        }
        for (const [k, filterVal] of Object.entries(tagFilters)) {
          if (filterVal && t[k] !== filterVal) return false;
        }
        if (!q) return true;
        const haystack = [
          t.asset,
          t.dateStart,
          t.result,
          t.position,
          t.narrative,
          t.session,
          t.entryModel,
          t.emotions,
          t.keyTakeAway,
          t.notes,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (sortField === 'rrAchieved') {
          const av = getTradeMetricValue(a, unit, settings) ?? -999999;
          const bv = getTradeMetricValue(b, unit, settings) ?? -999999;
          return sortDir === 'asc' ? av - bv : bv - av;
        }
        const av = String(a[sortField] ?? '');
        const bv = String(b[sortField] ?? '');
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      });
  }, [trades, selectedPairs, tagFilters, onlyNeedsReview, search, sortField, sortDir, unit, settings]);

  const sliceKpis = useMemo(
    () => computeSummaryKPIs(filteredTrades, unit, settings),
    [filteredTrades, unit, settings]
  );

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'asset' ? 'asc' : 'desc');
    }
  };

  const resetAllFilters = () => {
    setSelectedPairs([]);
    setSearch('');
    setTagFilters(INITIAL_TAG_FILTERS);
  };

  const activeChips = [
    ...selectedPairs.map((sym) => ({
      key: `pair-${sym}`,
      label: sym,
      clear: () => setSelectedPairs((prev) => prev.filter((p) => p !== sym)),
    })),
    ...(search
      ? [{ key: 'search', label: `"${search}"`, clear: () => setSearch('') }]
      : []),
    ...Object.entries(tagFilters)
      .filter(([, val]) => Boolean(val))
      .map(([k, val]) => ({
        key: `tag-${k}`,
        label: `${TAG_FILTER_LABELS[k] || k}: ${val}`,
        clear: () => setSingleFilter(k, ''),
      })),
  ];

  const isFiltered = activeChips.length > 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      {/* Pinned Top Controls (Never scrolls away) */}
      <div className="shrink-0 flex flex-col gap-3">
        {/* Row 1: Pair Watchlist Pills */}
        <TableTabFilter
          trades={trades}
          selectedPairs={selectedPairs}
          onChangePairs={setSelectedPairs}
          showResultTabs={false}
          showPairTelemetry={true}
          unit={unit}
          settings={settings}
        />

      {/* Row 2: Search + Outcome Tabs + Session Filter + Live Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="w-full sm:w-56">
            <Input
              ref={searchInputRef}
              type="text"
              icon={Search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pair, model, note..."
              aria-label="Search journal trades"
              rightElement={
                search ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch('')}
                    className="p-0.5 text-[#666666] hover:text-[#F5F5F5] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                ) : null
              }
            />
          </div>

          <SegmentedTabs
            tier="view"
            ariaLabel="Filter by trade outcome"
            value={tagFilters.result}
            onChange={(val) =>
              setSingleFilter(
                'result',
                tagFilters.result === val && val !== '' ? '' : val
              )
            }
            items={[
              { id: '', label: 'All' },
              { id: 'W', label: 'Wins' },
              { id: 'L', label: 'Losses' },
              { id: 'BE', label: 'BE' },
            ]}
          />

          <div className="w-36">
            <SelectMenu
              size="sm"
              prefixLabel="Session"
              placeholder="All"
              value={tagFilters.session}
              options={selectOptions?.Session || []}
              onChange={(v) => setSingleFilter('session', v)}
              searchable={false}
            />
          </div>

          {needsReviewCount > 0 && (
            <button
              type="button"
              aria-pressed={onlyNeedsReview}
              onClick={() => setOnlyNeedsReview((v) => !v)}
              className={`h-8 px-2.5 rounded-[6px] border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                onlyNeedsReview
                  ? 'bg-[#2B2212] border-[#EC9B20]/70 text-[#EC9B20] font-semibold'
                  : 'bg-[#141414] border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F5]'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#EC9B20]" />
              <span>Needs Review ({needsReviewCount})</span>
            </button>
          )}
        </div>

        {/* Inline Slice Telemetry */}
        <div className="text-xs text-[#7A7A7A] flex items-center gap-2">
          <span>
            <strong className="text-[#F5F5F5]">{filteredTrades.length}</strong> trades
          </span>
          <span>·</span>
          <span>
            WR{' '}
            <strong className="text-[#F5F5F5]">
              {formatNumber(sliceKpis.winRateExBE, 1)}%
            </strong>
          </span>
          <span>·</span>
          <span
            className={
              sliceKpis.netRR > 0
                ? 'text-[#12B67F] font-semibold'
                : sliceKpis.netRR < 0
                ? 'text-[#E86D69] font-semibold'
                : 'text-[#A1A1AA]'
            }
          >
            Net {formatMetric(sliceKpis.netRR, unit, 2)}
          </span>
        </div>
      </div>

      {/* Active Tap-Filter Chips */}
      {isFiltered && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 rounded-[4px] bg-[#222222] border border-[#333333] text-[#E5E5E5] text-[11px]"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                onClick={chip.clear}
                aria-label={`Remove ${chip.label} filter`}
                className="p-0.5 rounded hover:bg-[#333333] text-[#8A8A8A] hover:text-[#F5F5F5] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-[11px] text-[#8A8A8A] hover:text-[#F5F5F5] px-1.5 py-0.5 cursor-pointer"
          >
            Reset all
          </button>
        </div>
      )}
      </div>

      {/* Full-Height Self-Contained Scrollable Trades Window */}
      <section
        aria-label="Trade execution ledger"
        className="flex-1 min-h-0 bg-[#171717] border border-[#242424] rounded-[8px] flex flex-col overflow-hidden"
      >
        {trades.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Your trading journal is empty"
            description="Record your first trade execution with HTF narrative, entry model, session, RR, emotions, and chart screenshots."
            actionLabel="Log First Trade"
            onAction={() => onNewTrade()}
          />
        ) : filteredTrades.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No matching trades"
            description="No trades match the active pair tab, outcome filter, or search query."
            actionLabel="Show All Trades"
            onAction={resetAllFilters}
          />
        ) : (
          <>
            {/* Mobile Cards (< md) */}
            <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 gap-2.5 p-3 content-start md:hidden">
              {filteredTrades.map((trade) => (
                <TradeMobileCard
                  key={trade.id}
                  trade={trade}
                  selectOptions={selectOptions}
                  unit={unit}
                  settings={settings}
                  onEdit={() => onEditTrade(trade)}
                  onDelete={() => onDeleteTrade(trade)}
                  onOpenLightbox={onOpenLightbox}
                />
              ))}
            </div>

            {/* Clean 10-Column Desktop Table (Independently Scrollable with Sticky Header) */}
            <div className="hidden md:block flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-[#141414]">
                  <tr className="border-b border-[#222222] bg-[#141414] text-[10.5px] font-medium uppercase tracking-wider text-[#696969]">
                    {CORE_COLUMNS.map((col) => (
                      <SortableHeader
                        key={col.id}
                        col={
                          col.id === 'rrAchieved'
                            ? { ...col, label: unitMeta.tableCol }
                            : col
                        }
                        sortField={sortField}
                        sortDir={sortDir}
                        onSort={toggleSort}
                      />
                    ))}
                    <th className="py-2.5 px-3 text-right w-[88px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020] text-xs">
                  {filteredTrades.map((trade) => {
                    const shots = Array.isArray(trade.screenshots)
                      ? trade.screenshots
                      : [];
                    const pairActive =
                      selectedPairs.length === 1 && selectedPairs[0] === trade.asset;

                    return (
                      <tr
                        key={trade.id}
                        onClick={() => onEditTrade(trade)}
                        className="group hover:bg-[#1D1D1D] cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-3 font-mono text-[#A1A1AA] whitespace-nowrap">
                          {trade.dateStart ? (
                            formatDisplayDate(trade.dateStart)
                          ) : (
                            <EmptyCellPlaceholder />
                          )}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => toggleTapFilter('asset', trade.asset, e)}
                              title={`Filter by ${trade.asset}`}
                              className="cursor-pointer"
                            >
                              <SymbolChip symbol={trade.asset} active={pairActive} />
                            </button>
                            {trade.needsReview && (
                              <span
                                title="Auto-synced from broker — click row to add ICT tags & screenshot"
                                className="w-2 h-2 rounded-full bg-[#EC9B20] shrink-0"
                              />
                            )}
                            {showAccountBadge && accountsById[trade.accountId] && (
                              <span
                                title={`Account: ${accountsById[trade.accountId].name}`}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-[#202020] border border-[#2C2C2C] text-[10px] text-[#A1A1AA] max-w-[90px]"
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{
                                    backgroundColor:
                                      accountsById[trade.accountId].color || '#5BB2C9',
                                  }}
                                />
                                <span className="truncate">
                                  {accountsById[trade.accountId].name}
                                </span>
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {trade.result ? (
                            <button
                              type="button"
                              onClick={(e) => toggleTapFilter('result', trade.result, e)}
                              className="cursor-pointer"
                            >
                              <ResultBadge
                                value={trade.result}
                                active={tagFilters.result === trade.result}
                              />
                            </button>
                          ) : (
                            <EmptyCellPlaceholder />
                          )}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {trade.position ? (
                            <button
                              type="button"
                              onClick={(e) =>
                                toggleTapFilter('position', trade.position, e)
                              }
                              className="cursor-pointer"
                            >
                              <PositionBadge
                                value={trade.position}
                                active={tagFilters.position === trade.position}
                              />
                            </button>
                          ) : (
                            <EmptyCellPlaceholder />
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {(() => {
                            const metricVal = getTradeMetricValue(trade, unit, settings);
                            const comm = Number(trade.commission || 0);
                            const swp = Number(trade.swap || 0);
                            const fees = comm + swp;
                            const hasFees = Math.abs(comm) > 0.001 || Math.abs(swp) > 0.001;
                            const feeTooltip = hasFees
                              ? `Comm: ${formatMetric(comm, 'usd', 2)} · Swap: ${formatMetric(swp, 'usd', 2)}`
                              : undefined;
                            return (
                              <div
                                title={feeTooltip}
                                className="flex flex-col items-end leading-tight"
                              >
                                <span
                                  className={`font-semibold font-mono ${
                                    metricVal > 0
                                      ? 'text-[#12B67F]'
                                      : metricVal < 0
                                      ? 'text-[#E86D69]'
                                      : 'text-[#8A8A8A]'
                                  }`}
                                >
                                  {metricVal !== null
                                    ? formatMetric(metricVal, unit, 2)
                                    : '-'}
                                </span>
                                {unit === 'usd' && hasFees ? (
                                  <span className="text-[10px] text-[#7A7A7A]">
                                    fee {formatMetric(fees, 'usd', 2)}
                                  </span>
                                ) : unit === 'rr' &&
                                  trade.targetRR !== null &&
                                  trade.targetRR !== '' &&
                                  trade.targetRR !== undefined ? (
                                  <span className="text-[10px] text-[#5C5C5C]">
                                    tgt {formatNumber(trade.targetRR, 1)}R
                                  </span>
                                ) : unit !== 'rr' &&
                                  trade.rrAchieved !== null &&
                                  trade.rrAchieved !== '' ? (
                                  <span className="text-[10px] text-[#5C5C5C]">
                                    {formatMetric(trade.rrAchieved, 'rr', 1)}
                                  </span>
                                ) : null}
                              </div>
                            );
                          })()}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {trade.narrative ? (
                            <button
                              type="button"
                              onClick={(e) =>
                                toggleTapFilter('narrative', trade.narrative, e)
                              }
                              className="cursor-pointer"
                            >
                              <Badge
                                value={trade.narrative}
                                color={getOptionColor(
                                  selectOptions,
                                  'Narrative',
                                  trade.narrative
                                )}
                                active={tagFilters.narrative === trade.narrative}
                              />
                            </button>
                          ) : (
                            <EmptyCellPlaceholder />
                          )}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {trade.session ? (
                            <button
                              type="button"
                              onClick={(e) =>
                                toggleTapFilter('session', trade.session, e)
                              }
                              className="cursor-pointer"
                            >
                              <Badge
                                value={trade.session}
                                color={getOptionColor(
                                  selectOptions,
                                  'Session',
                                  trade.session
                                )}
                                active={tagFilters.session === trade.session}
                              />
                            </button>
                          ) : (
                            <EmptyCellPlaceholder />
                          )}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {trade.entryModel ? (
                            <button
                              type="button"
                              onClick={(e) =>
                                toggleTapFilter('entryModel', trade.entryModel, e)
                              }
                              className="cursor-pointer"
                            >
                              <Badge
                                value={trade.entryModel}
                                color={getOptionColor(
                                  selectOptions,
                                  'Entry Model',
                                  trade.entryModel
                                )}
                                active={tagFilters.entryModel === trade.entryModel}
                              />
                            </button>
                          ) : (
                            <EmptyCellPlaceholder />
                          )}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {shots.length > 0 ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenLightbox(
                                  shots,
                                  0,
                                  `${trade.asset} · ${formatDisplayDate(trade.dateStart)}`
                                );
                              }}
                              className="inline-flex items-center gap-1.5 group/img cursor-zoom-in"
                            >
                              <img
                                src={shots[0].url}
                                alt={`${trade.asset} chart`}
                                className="w-10 h-6 object-cover rounded-[4px] border border-[#2C2C2C] group-hover/img:border-[#5BB2C9]"
                              />
                              {shots.length > 1 && (
                                <span className="text-[10px] text-[#7A7A7A]">
                                  +{shots.length - 1}
                                </span>
                              )}
                            </button>
                          ) : (
                            <EmptyCellPlaceholder />
                          )}
                        </td>

                        <td className="py-2.5 px-3 max-w-[260px]">
                          {trade.keyTakeAway || trade.emotions ? (
                            <div className="flex flex-col gap-0.5 min-w-0">
                              {trade.keyTakeAway && (
                                <span className="text-[#D4D4D4] truncate">
                                  {trade.keyTakeAway}
                                </span>
                              )}
                              {trade.emotions && (
                                <span className="text-[10.5px] text-[#7A7A7A] truncate">
                                  {trade.emotions}
                                </span>
                              )}
                            </div>
                          ) : (
                            <EmptyCellPlaceholder />
                          )}
                        </td>

                        <td
                          className="py-2.5 px-3 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              title="Edit trade"
                              aria-label={`Edit ${trade.asset}`}
                              onClick={() => onEditTrade(trade)}
                              className="p-1.5 rounded-[5px] text-[#8A8A8A] hover:text-[#F5F5F5] hover:bg-[#262626] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Duplicate trade"
                              aria-label={`Duplicate ${trade.asset}`}
                              onClick={() => onDuplicateTrade(trade.id)}
                              className="p-1.5 rounded-[5px] text-[#8A8A8A] hover:text-[#F5F5F5] hover:bg-[#262626] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete trade"
                              aria-label={`Delete ${trade.asset}`}
                              onClick={() => onDeleteTrade(trade)}
                              className="p-1.5 rounded-[5px] text-[#8A8A8A] hover:text-[#E86D69] hover:bg-[#281414] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function SortableHeader({ col, sortField, sortDir, onSort }) {
  const isSorted = sortField === col.id;
  return (
    <th
      className={`py-2.5 px-3 whitespace-nowrap ${col.minW} ${
        col.align === 'right' ? 'text-right' : 'text-left'
      }`}
    >
      {col.sortable ? (
        <button
          type="button"
          onClick={() => onSort(col.id)}
          className={`inline-flex items-center gap-1 hover:text-[#F5F5F5] cursor-pointer transition-colors ${
            col.align === 'right' ? 'flex-row-reverse' : ''
          } ${isSorted ? 'text-[#E5E5E5]' : ''}`}
        >
          <span>{col.label}</span>
          {isSorted ? (
            sortDir === 'asc' ? (
              <ArrowUp className="w-3 h-3" />
            ) : (
              <ArrowDown className="w-3 h-3" />
            )
          ) : (
            <ArrowUpDown className="w-3 h-3 opacity-35" />
          )}
        </button>
      ) : (
        col.label
      )}
    </th>
  );
}

function TradeMobileCard({
  trade,
  selectOptions,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS,
  onEdit,
  onDelete,
  onOpenLightbox,
}) {
  const shots = Array.isArray(trade.screenshots) ? trade.screenshots : [];
  const metricVal = getTradeMetricValue(trade, unit, settings);
  return (
    <article
      onClick={onEdit}
      className="bg-[#131313] border border-[#242424] rounded-[8px] p-3.5 flex flex-col gap-2.5 cursor-pointer hover:border-[#363636]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SymbolChip symbol={trade.asset} />
          <span className="text-[11px] text-[#7A7A7A]">
            {formatDisplayDate(trade.dateStart)}
          </span>
        </div>
        <span
          className={`text-sm font-bold ${
            metricVal > 0
              ? 'text-[#12B67F]'
              : metricVal < 0
              ? 'text-[#E86D69]'
              : 'text-[#8A8A8A]'
          }`}
        >
          {formatMetric(metricVal, unit, 2)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <ResultBadge value={trade.result} size="xs" />
        <PositionBadge value={trade.position} size="xs" />
        {trade.narrative && (
          <Badge
            value={trade.narrative}
            color={getOptionColor(selectOptions, 'Narrative', trade.narrative)}
            size="xs"
          />
        )}
        {trade.session && (
          <Badge
            value={trade.session}
            color={getOptionColor(selectOptions, 'Session', trade.session)}
            size="xs"
          />
        )}
        {trade.entryModel && (
          <Badge
            value={trade.entryModel}
            color={getOptionColor(selectOptions, 'Entry Model', trade.entryModel)}
            size="xs"
          />
        )}
      </div>

      {trade.keyTakeAway && (
        <p className="text-xs text-[#D4D4D4] line-clamp-2">{trade.keyTakeAway}</p>
      )}
      {trade.emotions && (
        <p className="text-[11px] text-[#7A7A7A] truncate">
          Emotions: {trade.emotions}
        </p>
      )}

      <div className="flex items-center justify-between pt-1 border-t border-[#202020]">
        {shots.length > 0 ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenLightbox(shots, 0, `${trade.asset} · ${trade.dateStart}`);
            }}
            className="inline-flex items-center gap-1.5 text-[11px] text-[#5BB2C9]"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>
              {shots.length} {shots.length === 1 ? 'chart' : 'charts'}
            </span>
          </button>
        ) : (
          <span className="text-[11px] text-[#525252]">No chart</span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="text-[11px] text-[#7A7A7A] hover:text-[#E86D69]"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
