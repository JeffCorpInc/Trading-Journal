// Analytics calculations supporting multi-unit display: RR, Percentage (%), and Dollars ($)

export const DEFAULT_UNIT_SETTINGS = {
  accountSize: 10000,
  defaultRiskPercent: 1,
  displayUnit: 'rr', // 'rr' | 'pct' | 'usd'
};

export function getUnitMeta(unit = 'rr') {
  if (unit === 'pct') {
    return {
      id: 'pct',
      short: '%',
      netTitle: 'NET RETURN %',
      netSub: 'Total realized %',
      avgTitle: 'EXPECTANCY (AVG %)',
      avgCol: 'Avg %',
      netCol: 'Net %',
      equityTitle: 'EQUITY CURVE (CUMULATIVE %)',
      monthlyTitle: 'Monthly Return %',
      weeklyTitle: 'Weekly Return %',
      weekdayTitle: 'Net Return % by trading day (Mon-Fri)',
      tableCol: 'P&L %',
    };
  }
  if (unit === 'usd') {
    return {
      id: 'usd',
      short: '$',
      netTitle: 'NET PROFIT ($)',
      netSub: 'Total realized profit',
      avgTitle: 'EXPECTANCY (AVG $)',
      avgCol: 'Avg $',
      netCol: 'Net $',
      equityTitle: 'EQUITY CURVE (CUMULATIVE $)',
      monthlyTitle: 'Monthly Profit ($)',
      weeklyTitle: 'Weekly Profit ($)',
      weekdayTitle: 'Net Profit ($) by trading day (Mon-Fri)',
      tableCol: 'Profit $',
    };
  }
  return {
    id: 'rr',
    short: 'R',
    netTitle: 'NET REALIZED RR',
    netSub: 'Total realized R',
    avgTitle: 'EXPECTANCY (AVG R)',
    avgCol: 'Avg R',
    netCol: 'Net RR',
    equityTitle: 'EQUITY CURVE (CUMULATIVE RR)',
    monthlyTitle: 'Monthly Net RR',
    weeklyTitle: 'Weekly Net RR',
    weekdayTitle: 'Net Realized RR by trading day (Mon-Fri)',
    tableCol: 'RR',
  };
}

function toFiniteOrNull(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

/**
 * Resolves a single trade's value in 'rr' | 'pct' | 'usd'.
 * - Respects explicit per-trade overrides (`pnlPercent`, `pnlDollars`, `riskPercent`)
 * - Falls back to automatic conversion via `accountSize` and `defaultRiskPercent`
 */
export function getTradeMetricValue(
  trade,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  if (!trade) return null;
  // Support per-account sizing when viewing "All Accounts" via settings.accountsById
  const tradeAcct =
    trade.accountId && settings?.accountsById?.[trade.accountId]
      ? settings.accountsById[trade.accountId]
      : null;

  const accountSize =
    Number(tradeAcct?.accountSize ?? settings?.accountSize) > 0
      ? Number(tradeAcct?.accountSize ?? settings?.accountSize)
      : DEFAULT_UNIT_SETTINGS.accountSize;
  const defaultRisk =
    Number(tradeAcct?.defaultRiskPercent ?? settings?.defaultRiskPercent) > 0
      ? Number(tradeAcct?.defaultRiskPercent ?? settings?.defaultRiskPercent)
      : DEFAULT_UNIT_SETTINGS.defaultRiskPercent;

  const rr = toFiniteOrNull(trade.rrAchieved);
  const riskPct = toFiniteOrNull(trade.riskPercent) ?? defaultRisk;
  const explicitPct = toFiniteOrNull(trade.pnlPercent);
  const explicitUsd = toFiniteOrNull(trade.pnlDollars);

  if (unit === 'rr') {
    if (rr !== null) return rr;
    if (explicitPct !== null && riskPct > 0) return explicitPct / riskPct;
    if (explicitUsd !== null && accountSize > 0 && riskPct > 0) {
      return ((explicitUsd / accountSize) * 100) / riskPct;
    }
    return null;
  }

  if (unit === 'pct') {
    if (explicitPct !== null) return explicitPct;
    if (rr !== null) return rr * riskPct;
    if (explicitUsd !== null && accountSize > 0) {
      return (explicitUsd / accountSize) * 100;
    }
    return null;
  }

  // unit === 'usd'
  if (explicitUsd !== null) return explicitUsd;
  const effectivePct =
    explicitPct !== null ? explicitPct : rr !== null ? rr * riskPct : null;
  if (effectivePct !== null) return accountSize * (effectivePct / 100);
  return null;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatDisplayDate(iso) {
  if (!iso || typeof iso !== 'string') return '-';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return iso;
  const [, y, m, d] = match;
  const mon = SHORT_MONTHS[Number(m) - 1];
  if (!mon) return iso;
  return `${d}-${mon}-${y}`;
}

export function formatDisplayDateWithWeekday(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return iso;
  const [, y, m, d] = match;
  const dt = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  const weekday = dt.toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  });
  return `${weekday}, ${formatDisplayDate(iso)}`;
}

export function formatAccountSize(val) {
  const n = Number(val || 0);
  if (!Number.isFinite(n)) return '$0';
  return `$${n.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatRR(val, decimals = 2) {
  if (val === null || val === undefined || val === '' || Number.isNaN(Number(val))) {
    return '-';
  }
  const num = Number(val);
  const abs = Math.abs(num);
  const sign = num > 0 ? '+' : num < 0 ? '-' : '';
  const str = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals === 2 ? 2 : 0,
    maximumFractionDigits: decimals,
  });
  return `${sign}${str}R`;
}

export function formatMetric(
  val,
  unit = 'rr',
  decimals = 2,
  { signed = true, compact = false } = {}
) {
  if (val === null || val === undefined || val === '' || Number.isNaN(Number(val))) {
    return '-';
  }
  const num = Number(val);
  const abs = Math.abs(num);
  const sign = signed ? (num > 0 ? '+' : num < 0 ? '-' : '') : num < 0 ? '-' : '';

  if (unit === 'pct') {
    const str = abs.toLocaleString('en-US', {
      minimumFractionDigits: decimals === 2 ? 2 : 0,
      maximumFractionDigits: decimals,
    });
    return `${sign}${str}%`;
  }

  if (unit === 'usd') {
    const maxFrac = compact || abs >= 1000 ? 0 : decimals;
    const minFrac = compact || abs >= 1000 ? 0 : decimals;
    const formatted = abs.toLocaleString('en-US', {
      minimumFractionDigits: minFrac,
      maximumFractionDigits: maxFrac,
    });
    return `${sign}$${formatted}`;
  }

  // unit === 'rr'
  const str = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals === 2 ? 2 : 0,
    maximumFractionDigits: decimals,
  });
  return `${sign}${str}R`;
}

export function formatAxisMetric(val, unit = 'rr') {
  const num = Number(val || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  const formatted = abs.toLocaleString('en-US', { maximumFractionDigits: 1 });
  if (unit === 'pct') return `${sign}${formatted}%`;
  if (unit === 'usd') return `${sign}$${formatted}`;
  return `${sign}${formatted}R`;
}

export function formatNumber(val, decimals = 1) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '0.0';
  return Number(val).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function computeSummaryKPIs(
  trades,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  const totalTrades = trades.length;
  const wins = trades.filter((t) => t.result === 'W');
  const losses = trades.filter((t) => t.result === 'L');
  const breakevens = trades.filter((t) => t.result === 'BE');

  const decidedCount = wins.length + losses.length;
  const winRateAll = totalTrades > 0 ? (wins.length / totalTrades) * 100 : 0;
  const winRateExBE = decidedCount > 0 ? (wins.length / decidedCount) * 100 : 0;

  const valued = trades
    .map((t) => ({ trade: t, val: getTradeMetricValue(t, unit, settings) }))
    .filter((x) => x.val !== null);

  const netRR = valued.reduce((acc, x) => acc + x.val, 0);
  const avgRR = valued.length > 0 ? netRR / valued.length : 0;

  const positiveVals = valued.filter((x) => x.val > 0);
  const negativeVals = valued.filter((x) => x.val < 0);

  const grossGain = positiveVals.reduce((s, x) => s + x.val, 0);
  const grossLoss = Math.abs(negativeVals.reduce((s, x) => s + x.val, 0));

  const avgWinRR = positiveVals.length > 0 ? grossGain / positiveVals.length : 0;
  const avgLossRR = negativeVals.length > 0 ? grossLoss / negativeVals.length : 0;

  const profitFactor =
    grossLoss > 0 ? grossGain / grossLoss : grossGain > 0 ? Infinity : 0;

  const bestTradeRR =
    valued.length > 0 ? Math.max(...valued.map((x) => x.val)) : 0;
  const worstTradeRR =
    valued.length > 0 ? Math.min(...valued.map((x) => x.val)) : 0;

  const withTarget = trades.filter(
    (t) => t.targetRR !== null && t.targetRR !== undefined && Number(t.targetRR) > 0
  );
  const avgTargetRR =
    withTarget.length > 0
      ? withTarget.reduce((s, t) => s + Number(t.targetRR), 0) / withTarget.length
      : 0;

  const uniqueAssets = new Set(trades.map((t) => t.asset).filter(Boolean)).size;

  const longTrades = trades.filter((t) => t.position === 'Long');
  const shortTrades = trades.filter((t) => t.position === 'Short');
  const longNetRR = longTrades.reduce(
    (s, t) => s + (getTradeMetricValue(t, unit, settings) ?? 0),
    0
  );
  const shortNetRR = shortTrades.reduce(
    (s, t) => s + (getTradeMetricValue(t, unit, settings) ?? 0),
    0
  );

  // Day Win % breakdown
  const dayMap = new Map();
  for (const t of trades) {
    if (!t.dateStart) continue;
    const d = t.dateStart.slice(0, 10);
    dayMap.set(d, (dayMap.get(d) || 0) + (getTradeMetricValue(t, unit, settings) ?? 0));
  }
  let winningDays = 0;
  let losingDays = 0;
  for (const dayVal of dayMap.values()) {
    if (dayVal > 0) winningDays++;
    else if (dayVal < 0) losingDays++;
  }
  const decidedDays = winningDays + losingDays;
  const dayWinRate = decidedDays > 0 ? (winningDays / decidedDays) * 100 : 0;

  const chronological = [...trades].sort(
    (a, b) =>
      (a.dateStart || '').localeCompare(b.dateStart || '') ||
      (a.createdAt || '').localeCompare(b.createdAt || '')
  );

  let maxWinStreak = 0;
  let maxLossStreak = 0;
  let curW = 0;
  let curL = 0;
  for (const t of chronological) {
    if (t.result === 'W') {
      curW++;
      curL = 0;
      if (curW > maxWinStreak) maxWinStreak = curW;
    } else if (t.result === 'L') {
      curL++;
      curW = 0;
      if (curL > maxLossStreak) maxLossStreak = curL;
    }
  }

  let streakCount = 0;
  let streakType = '';
  for (let i = chronological.length - 1; i >= 0; i--) {
    const r = chronological[i].result;
    if (!r || r === 'BE') continue;
    if (!streakType) {
      streakType = r;
      streakCount = 1;
    } else if (r === streakType) {
      streakCount++;
    } else {
      break;
    }
  }

  return {
    totalTrades,
    uniqueAssets,
    wins: wins.length,
    losses: losses.length,
    be: breakevens.length,
    breakevens: breakevens.length,
    winRateAll,
    winRateExBE,
    winningDays,
    losingDays,
    dayWinRate,
    netRR,
    grossGain,
    grossLoss,
    avgRR,
    avgWinRR,
    avgLossRR,
    avgTargetRR,
    profitFactor,
    bestTradeRR,
    worstTradeRR,
    longCount: longTrades.length,
    shortCount: shortTrades.length,
    longNetRR,
    shortNetRR,
    maxWinStreak,
    maxLossStreak,
    streak: streakCount > 0 ? `${streakCount}${streakType}` : 'None',
    streakType,
  };
}

export function computeRealizedGainSeries(
  trades,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  const byDay = new Map();
  for (const t of trades) {
    if (!t.dateStart) continue;
    const day = t.dateStart.slice(0, 10);
    const val = getTradeMetricValue(t, unit, settings) ?? 0;
    const prev = byDay.get(day) || { date: day, dailyRR: 0, trades: 0, wins: 0 };
    prev.dailyRR += val;
    prev.trades += 1;
    if (t.result === 'W') prev.wins += 1;
    byDay.set(day, prev);
  }
  const sortedDays = Array.from(byDay.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  let cumulative = 0;
  let peak = 0;
  return sortedDays.map((d) => {
    cumulative += d.dailyRR;
    if (cumulative > peak) peak = cumulative;
    const drawdown = cumulative - peak;
    const [, mm, dd] = d.date.split('-');
    const mon = SHORT_MONTHS[Number(mm) - 1];
    const shortLabel = mon && dd ? `${dd}-${mon}` : d.date;
    return {
      date: formatDisplayDate(d.date),
      isoDate: d.date,
      shortDate: shortLabel,
      dailyRR: Number(d.dailyRR.toFixed(2)),
      cumulativeRR: Number(cumulative.toFixed(2)),
      drawdownRR: Number(drawdown.toFixed(2)),
      trades: d.trades,
      wins: d.wins,
    };
  });
}

export function computeRRDistributionSeries(trades) {
  const withRR = trades.filter(
    (t) => t.rrAchieved !== null && t.rrAchieved !== undefined && t.rrAchieved !== ''
  );
  if (withRR.length === 0) return [];

  const buckets = [
    { key: 'le_neg2', label: '<= -2R', count: 0, tone: 'loss' },
    { key: 'neg2_neg1', label: '-2R..-0.5R', count: 0, tone: 'loss' },
    { key: 'neg05_0', label: '-0.5R..0R', count: 0, tone: 'neutral' },
    { key: 'pos0_2', label: '0R..+2R', count: 0, tone: 'profit' },
    { key: 'pos2_5', label: '+2R..+5R', count: 0, tone: 'profit' },
    { key: 'gt_5', label: '+5R+', count: 0, tone: 'highlight' },
  ];

  for (const t of withRR) {
    const val = Number(t.rrAchieved);
    if (val <= -2) buckets[0].count++;
    else if (val < -0.5) buckets[1].count++;
    else if (val <= 0) buckets[2].count++;
    else if (val <= 2) buckets[3].count++;
    else if (val <= 5) buckets[4].count++;
    else buckets[5].count++;
  }

  return buckets;
}

function getWeekStartISO(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return 'Unknown';
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return dt.toISOString().slice(0, 10);
}

export function computeWeeklyRRSeries(
  trades,
  descending = true,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  const byWeek = new Map();
  for (const t of trades) {
    if (!t.dateStart) continue;
    const weekStart = getWeekStartISO(t.dateStart);
    const val = getTradeMetricValue(t, unit, settings) ?? 0;
    const prev = byWeek.get(weekStart) || {
      week: weekStart,
      label: `Wk ${formatDisplayDate(weekStart)}`,
      rr: 0,
      trades: 0,
      wins: 0,
    };
    prev.rr += val;
    prev.trades += 1;
    if (t.result === 'W') prev.wins += 1;
    byWeek.set(weekStart, prev);
  }
  const arr = Array.from(byWeek.values()).map((item) => ({
    ...item,
    rr: Number(item.rr.toFixed(2)),
    winRate: item.trades > 0 ? Number(((item.wins / item.trades) * 100).toFixed(1)) : 0,
  }));
  return arr.sort((a, b) =>
    descending ? b.week.localeCompare(a.week) : a.week.localeCompare(b.week)
  );
}

export function computeMonthlyRRSeries(
  trades,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  const byMonth = new Map();
  for (const t of trades) {
    if (!t.dateStart) continue;
    const monthKey = t.dateStart.slice(0, 7);
    const val = getTradeMetricValue(t, unit, settings) ?? 0;
    const prev = byMonth.get(monthKey) || {
      month: monthKey,
      label: `${SHORT_MONTHS[Number(monthKey.slice(5, 7)) - 1] || monthKey}-${monthKey.slice(0, 4)}`,
      rr: 0,
      trades: 0,
      wins: 0,
    };
    prev.rr += val;
    prev.trades += 1;
    if (t.result === 'W') prev.wins += 1;
    byMonth.set(monthKey, prev);
  }
  return Array.from(byMonth.values())
    .map((m) => ({
      ...m,
      rr: Number(m.rr.toFixed(2)),
      winRate: m.trades > 0 ? Number(((m.wins / m.trades) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export function computeCategoryBreakdown(
  trades,
  fieldKey,
  sortMode = 'count-desc',
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  const map = new Map();
  for (const t of trades) {
    const raw = t[fieldKey];
    if (!raw || !String(raw).trim()) continue;
    const val = String(raw).trim();
    const prev = map.get(val) || {
      name: val,
      count: 0,
      wins: 0,
      losses: 0,
      be: 0,
      netRR: 0,
      grossWin: 0,
      grossLoss: 0,
    };
    prev.count += 1;
    if (t.result === 'W') prev.wins += 1;
    else if (t.result === 'L') prev.losses += 1;
    else if (t.result === 'BE') prev.be += 1;

    const metric = getTradeMetricValue(t, unit, settings) ?? 0;
    prev.netRR += metric;
    if (metric > 0) prev.grossWin += metric;
    else if (metric < 0) prev.grossLoss += Math.abs(metric);

    map.set(val, prev);
  }

  const list = Array.from(map.values()).map((item) => {
    const decided = item.wins + item.losses;
    const winRateExBE =
      decided > 0 ? Number(((item.wins / decided) * 100).toFixed(1)) : 0;
    const pf =
      item.grossLoss > 0
        ? Number((item.grossWin / item.grossLoss).toFixed(2))
        : item.grossWin > 0
        ? Number(item.grossWin.toFixed(2))
        : 0;

    return {
      name: item.name,
      count: item.count,
      wins: item.wins,
      losses: item.losses,
      be: item.be,
      netRR: Number(item.netRR.toFixed(2)),
      avgRR: item.count > 0 ? Number((item.netRR / item.count).toFixed(2)) : 0,
      winRate: item.count > 0 ? Number(((item.wins / item.count) * 100).toFixed(1)) : 0,
      winRateExBE,
      profitFactor: pf,
    };
  });

  if (sortMode === 'alpha') {
    list.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortMode === 'rr-desc') {
    list.sort((a, b) => b.netRR - a.netRR || b.count - a.count);
  } else if (sortMode === 'wr-desc') {
    list.sort((a, b) => b.winRateExBE - a.winRateExBE || b.netRR - a.netRR);
  } else if (sortMode === 'pf-desc') {
    list.sort((a, b) => b.profitFactor - a.profitFactor || b.netRR - a.netRR);
  } else {
    list.sort((a, b) => b.count - a.count || b.netRR - a.netRR);
  }
  return list;
}

export function computeWeekdayBreakdown(
  trades,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const map = new Map(
    DAYS.map((d) => [d, { day: d, count: 0, wins: 0, losses: 0, netRR: 0 }])
  );

  for (const t of trades) {
    if (!t.dateStart || !/^\d{4}-\d{2}-\d{2}/.test(t.dateStart)) continue;
    const [y, m, d] = t.dateStart.slice(0, 10).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const idx = dt.getUTCDay();
    const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][idx];
    if (!map.has(dayName)) {
      map.set(dayName, { day: dayName, count: 0, wins: 0, losses: 0, netRR: 0 });
    }
    const row = map.get(dayName);
    row.count += 1;
    if (t.result === 'W') row.wins += 1;
    else if (t.result === 'L') row.losses += 1;
    row.netRR += getTradeMetricValue(t, unit, settings) ?? 0;
  }

  return Array.from(map.values()).map((r) => {
    const decided = r.wins + r.losses;
    return {
      ...r,
      netRR: Number(r.netRR.toFixed(2)),
      avgRR: r.count > 0 ? Number((r.netRR / r.count).toFixed(2)) : 0,
      winRate: decided > 0 ? Number(((r.wins / decided) * 100).toFixed(1)) : 0,
    };
  });
}

export function computeDirectionBreakdown(
  trades,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  return ['Long', 'Short'].map((dir) => {
    const sub = trades.filter((t) => t.position === dir);
    const wins = sub.filter((t) => t.result === 'W').length;
    const losses = sub.filter((t) => t.result === 'L').length;
    const be = sub.filter((t) => t.result === 'BE').length;
    const decided = wins + losses;
    let netRR = 0;
    let grossWin = 0;
    let grossLoss = 0;
    for (const t of sub) {
      const val = getTradeMetricValue(t, unit, settings) ?? 0;
      netRR += val;
      if (val > 0) grossWin += val;
      else if (val < 0) grossLoss += Math.abs(val);
    }
    const pf =
      grossLoss > 0
        ? Number((grossWin / grossLoss).toFixed(2))
        : grossWin > 0
        ? Number(grossWin.toFixed(2))
        : 0;
    return {
      name: dir,
      count: sub.length,
      wins,
      losses,
      be,
      winRateExBE: decided > 0 ? Number(((wins / decided) * 100).toFixed(1)) : 0,
      avgRR: sub.length > 0 ? Number((netRR / sub.length).toFixed(2)) : 0,
      profitFactor: pf,
      netRR: Number(netRR.toFixed(2)),
    };
  });
}

export function computeTargetCaptureStats(trades) {
  const qualified = trades.filter(
    (t) =>
      t.result === 'W' &&
      t.targetRR !== null &&
      t.targetRR !== undefined &&
      t.targetRR !== '' &&
      Number(t.targetRR) > 0 &&
      t.rrAchieved !== null &&
      t.rrAchieved !== undefined &&
      t.rrAchieved !== ''
  );
  if (qualified.length === 0) {
    return { capturePct: null, avgTarget: 0, avgAchieved: 0, sampleCount: 0 };
  }
  const sumTarget = qualified.reduce((s, t) => s + Number(t.targetRR), 0);
  const sumAchieved = qualified.reduce((s, t) => s + Number(t.rrAchieved), 0);
  const avgTarget = sumTarget / qualified.length;
  const avgAchieved = sumAchieved / qualified.length;
  return {
    capturePct: Number(((sumAchieved / sumTarget) * 100).toFixed(0)),
    avgTarget: Number(avgTarget.toFixed(2)),
    avgAchieved: Number(avgAchieved.toFixed(2)),
    sampleCount: qualified.length,
  };
}

export function computeEdgeAndLeak(
  trades,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  const models = computeCategoryBreakdown(
    trades,
    'entryModel',
    'rr-desc',
    unit,
    settings
  ).map((m) => ({ ...m, category: 'Model' }));
  const sessions = computeCategoryBreakdown(
    trades,
    'session',
    'rr-desc',
    unit,
    settings
  ).map((s) => ({ ...s, category: 'Session' }));
  const combined = [...models, ...sessions];
  if (combined.length === 0) return { bestEdge: null, biggestLeak: null };

  const sortedBest = [...combined].sort((a, b) => b.netRR - a.netRR);
  const sortedWorst = [...combined].sort((a, b) => a.netRR - b.netRR);
  const bestEdge = sortedBest[0] && sortedBest[0].netRR > 0 ? sortedBest[0] : null;
  const biggestLeak =
    sortedWorst[0] && sortedWorst[0].netRR < 0 ? sortedWorst[0] : null;
  return { bestEdge, biggestLeak };
}

export function computeTradeByTradeSeries(
  trades,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  const chrono = [...trades]
    .filter((t) => getTradeMetricValue(t, unit, settings) !== null)
    .sort(
      (a, b) =>
        (a.dateStart || '').localeCompare(b.dateStart || '') ||
        (a.createdAt || '').localeCompare(b.createdAt || '')
    );

  let cumulative = 0;
  let peak = 0;
  return chrono.map((t, i) => {
    const pnl = getTradeMetricValue(t, unit, settings) ?? 0;
    cumulative += pnl;
    if (cumulative > peak) peak = cumulative;
    const drawdown = cumulative - peak;
    return {
      tradeNum: `#${i + 1}`,
      index: i + 1,
      asset: t.asset || 'TRADE',
      date: formatDisplayDate(t.dateStart || ''),
      result: t.result || '',
      pnl: Number(pnl.toFixed(2)),
      cumulative: Number(cumulative.toFixed(2)),
      peak: Number(peak.toFixed(2)),
      drawdown: Number(drawdown.toFixed(2)),
    };
  });
}

export function computeSessionWeekdayHeatmap(
  trades,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const SESSIONS = ['Asia', 'London', 'London Lunch', 'New York AM', 'New York PM'];
  const grid = {};
  for (const s of SESSIONS) {
    grid[s] = {};
    for (const d of DAYS) {
      grid[s][d] = { net: 0, count: 0, wins: 0, losses: 0 };
    }
  }

  for (const t of trades) {
    if (!t.dateStart || !/^\d{4}-\d{2}-\d{2}/.test(t.dateStart)) continue;
    const sess = SESSIONS.includes(t.session) ? t.session : null;
    if (!sess) continue;
    const [y, m, d] = t.dateStart.slice(0, 10).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getUTCDay()];
    if (!DAYS.includes(dayName)) continue;

    const cell = grid[sess][dayName];
    cell.count += 1;
    cell.net += getTradeMetricValue(t, unit, settings) ?? 0;
    if (t.result === 'W') cell.wins += 1;
    else if (t.result === 'L') cell.losses += 1;
  }

  let maxAbs = 0;
  const rows = SESSIONS.map((session) => ({
    session,
    cells: DAYS.map((day) => {
      const c = grid[session][day];
      const net = Number(c.net.toFixed(2));
      if (Math.abs(net) > maxAbs) maxAbs = Math.abs(net);
      const decided = c.wins + c.losses;
      return {
        day,
        net,
        count: c.count,
        winRate: decided > 0 ? Math.round((c.wins / decided) * 100) : 0,
      };
    }),
  }));

  return { days: DAYS, rows, maxAbs: Math.max(maxAbs, 0.01) };
}

export function computePropFirmRiskMetrics(
  trades,
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS
) {
  const daySeries = computeRealizedGainSeries(trades, unit, settings);
  if (daySeries.length === 0) {
    return {
      tradingDays: 0,
      bestDay: 0,
      worstDay: 0,
      maxDrawdown: 0,
      totalNet: 0,
      consistencyPct: 0,
      profitableDaysPct: 0,
    };
  }
  const totalNet = daySeries[daySeries.length - 1].cumulativeRR;
  const bestDay = Math.max(...daySeries.map((d) => d.dailyRR), 0);
  const worstDay = Math.min(...daySeries.map((d) => d.dailyRR), 0);
  const maxDrawdown = Math.min(...daySeries.map((d) => d.drawdownRR), 0);
  const greenDays = daySeries.filter((d) => d.dailyRR > 0).length;
  const consistencyPct =
    totalNet > 0 && bestDay > 0
      ? Number(Math.min(100, (bestDay / totalNet) * 100).toFixed(1))
      : 0;
  return {
    tradingDays: daySeries.length,
    bestDay: Number(bestDay.toFixed(2)),
    worstDay: Number(worstDay.toFixed(2)),
    maxDrawdown: Number(maxDrawdown.toFixed(2)),
    totalNet: Number(totalNet.toFixed(2)),
    consistencyPct,
    profitableDaysPct: Number(((greenDays / daySeries.length) * 100).toFixed(1)),
  };
}

export function computeTargetVsAchievedSeries(trades) {
  return [...trades]
    .filter(
      (t) =>
        t.targetRR !== null &&
        t.targetRR !== undefined &&
        t.targetRR !== '' &&
        Number(t.targetRR) > 0 &&
        t.rrAchieved !== null &&
        t.rrAchieved !== undefined &&
        t.rrAchieved !== ''
    )
    .sort((a, b) => (a.dateStart || '').localeCompare(b.dateStart || ''))
    .slice(-14)
    .map((t, idx) => ({
      label: `#${idx + 1} ${t.asset || ''}`.trim(),
      shortLabel: `#${idx + 1}`,
      asset: t.asset || '',
      date: formatDisplayDate(t.dateStart || ''),
      targetRR: Number(Number(t.targetRR).toFixed(2)),
      achievedRR: Number(Number(t.rrAchieved).toFixed(2)),
    }));
}

/**
 * Computes live updated equity for a single account:
 * Current Equity = Starting Account Size + Realized Net Profit ($)
 */
export function computeAccountEquity(account, allTrades = []) {
  const startBalance = Number(account?.accountSize || 0);
  const acctTrades = account?.id
    ? allTrades.filter((t) => t.accountId === account.id)
    : allTrades;
  const acctSettings = {
    accountSize: startBalance > 0 ? startBalance : DEFAULT_UNIT_SETTINGS.accountSize,
    defaultRiskPercent: Number(account?.defaultRiskPercent || 1),
  };
  const netDollars = acctTrades.reduce(
    (sum, t) => sum + (getTradeMetricValue(t, 'usd', acctSettings) ?? 0),
    0
  );
  const currentEquity = startBalance + netDollars;
  const growthPct = startBalance > 0 ? (netDollars / startBalance) * 100 : 0;
  return {
    startBalance: Number(startBalance.toFixed(2)),
    netDollars: Number(netDollars.toFixed(2)),
    currentEquity: Number(currentEquity.toFixed(2)),
    growthPct: Number(growthPct.toFixed(2)),
    tradesCount: acctTrades.length,
  };
}

/**
 * Computes live updated equity for either the active account or All Accounts combined.
 */
export function computePortfolioEquity(accounts = [], allTrades = [], activeAccountId = 'all') {
  if (activeAccountId && activeAccountId !== 'all') {
    const acct = accounts.find((a) => a.id === activeAccountId) || accounts[0];
    if (acct) return computeAccountEquity(acct, allTrades);
  }
  let startBalance = 0;
  let netDollars = 0;
  let tradesCount = 0;
  for (const acct of accounts) {
    const eq = computeAccountEquity(acct, allTrades);
    startBalance += eq.startBalance;
    netDollars += eq.netDollars;
    tradesCount += eq.tradesCount;
  }
  const currentEquity = startBalance + netDollars;
  const growthPct = startBalance > 0 ? (netDollars / startBalance) * 100 : 0;
  return {
    startBalance: Number(startBalance.toFixed(2)),
    netDollars: Number(netDollars.toFixed(2)),
    currentEquity: Number(currentEquity.toFixed(2)),
    growthPct: Number(growthPct.toFixed(2)),
    tradesCount,
  };
}

/**
 * Computes Gross P&L vs. Net P&L and broker fee totals (Commissions + Swaps).
 * Note: pnlDollars on broker-synced trades is already Net (gross + commission + swap),
 * where commission is negative (cost) and swap is signed (negative debit or positive credit).
 */
export function computeFeeSummary(trades = [], settings = DEFAULT_UNIT_SETTINGS) {
  let totalCommission = 0;
  let totalSwap = 0;
  let netDollars = 0;

  for (const t of trades) {
    const comm = Number(t.commission || 0);
    const swp = Number(t.swap || 0);
    if (Number.isFinite(comm)) totalCommission += comm;
    if (Number.isFinite(swp)) totalSwap += swp;
    netDollars += getTradeMetricValue(t, 'usd', settings) ?? 0;
  }

  const totalFees = totalCommission + totalSwap;
  const grossDollars = netDollars - totalFees;
  const feeDragPct =
    grossDollars > 0 && totalFees < 0
      ? Number(((Math.abs(totalFees) / grossDollars) * 100).toFixed(1))
      : 0;

  return {
    totalCommission: Number(totalCommission.toFixed(2)),
    totalSwap: Number(totalSwap.toFixed(2)),
    totalFees: Number(totalFees.toFixed(2)),
    netDollars: Number(netDollars.toFixed(2)),
    grossDollars: Number(grossDollars.toFixed(2)),
    feeDragPct,
    hasFees: Math.abs(totalCommission) > 0.001 || Math.abs(totalSwap) > 0.001,
  };
}
