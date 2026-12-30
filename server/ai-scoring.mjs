// ALADIN AI — Pure Deterministic Quant Scoring, Archetype Classifier & Trading Dossier Builder
// Zero external dependencies; runs 100% locally on SQLite trade records.

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const DEFAULT_AI_PRESETS = [
  {
    id: 'preset-aplus-playbook',
    title: 'A+ Playbook Extractor',
    category: 'strategy',
    description: 'Isolate your highest-expectancy pair, killzone, narrative & model combo.',
    topicTag: 'edge',
    promptTemplate:
      'Analyze my verified trading dossier and extract my exact A+ Playbook. Identify my highest-expectancy combination of Asset, Session/Killzone, Narrative, Entry Model, and Day of Week. Cite specific real trades, flag any small sample sizes, and give me a crisp 5-rule "Only Take These Setups" checklist.',
    isDefault: 1,
  },
  {
    id: 'preset-leak-audit',
    title: 'Leak & Bleeding Audit',
    category: 'strategy',
    description: 'Find hidden losing killzones, tilt clusters & fee-heavy leaks.',
    topicTag: 'losses',
    promptTemplate:
      'Perform a ruthless but calm Leak & Bleeding Audit on my journal. Identify my worst sessions, worst days of week, worst assets/models, post-loss tilt behavior, and broker commission/swap drag. Calculate how much net profit or R I would recover by eliminating my bottom 20% setups, and give 3 immediate guardrails.',
    isDefault: 1,
  },
  {
    id: 'preset-rr-lab',
    title: 'Target vs. Execution Lab',
    category: 'strategy',
    description: 'Compare Planned Target RR against Achieved RR for early exits.',
    topicTag: 'edge',
    promptTemplate:
      'Audit my trade management by comparing Planned Target RR vs. Achieved RR across my wins and losses. Am I cutting winners early out of fear, letting losers exceed -1R, or moving to break-even too soon? Cite real trades and prescribe an exact scaling/management protocol.',
    isDefault: 1,
  },
  {
    id: 'preset-prop-roast',
    title: 'Prop-Firm Risk Roast',
    category: 'strategy',
    description: 'FTMO / Topstep style consistency, drawdown & fee stress test.',
    topicTag: 'risk',
    promptTemplate:
      'Evaluate this account like a strict institutional Prop-Firm Risk Manager (FTMO / FundedSquad / Topstep standards). Check my Best Day % of Total Profit (<=35% rule), worst single day, max drawdown, risk sizing stability, and commission/swap drag. Give a clear PASS / CAUTION / FAIL verdict with concrete risk adjustments.',
    isDefault: 1,
  },
  {
    id: 'preset-psych-tilt',
    title: 'Psychology & Tilt Decoder',
    category: 'psychology',
    description: 'Link your logged Emotions & Take-Aways directly to Win/Loss P&L.',
    topicTag: 'psychology',
    promptTemplate:
      'Decode my trading psychology using my logged Emotions, Key Take-Aways, Remarks, and post-loss streaks. Compare my results when I trade calm/patient vs. rushed/bored/hesitant. Highlight emotional triggers that precede losses and build a simple 3-step pre-trade mental reset ritual.',
    isDefault: 1,
  },
  {
    id: 'preset-weekly-debrief',
    title: 'Weekly / Monthly Debrief',
    category: 'psychology',
    description: 'Executive recap: Top 3 wins, Top 3 mistakes & next-week rules.',
    topicTag: 'review',
    promptTemplate:
      'Write a calm, structured Coach Debrief of my recent trading performance. Include: (1) Overall trajectory & key numbers, (2) Top 3 best executions worth repeating (cite exact trades), (3) Top 3 mistakes or leaks, (4) Psychological themes, and (5) Exactly 3 actionable rules for my next trading week.',
    isDefault: 1,
  },
  {
    id: 'preset-pre-session',
    title: 'Pre-Session Game Plan',
    category: 'psychology',
    description: 'Today-tailored battle card based on weekday stats & active streak.',
    topicTag: 'journaling',
    promptTemplate:
      'Create a concise, calm Pre-Session Game Plan for my next session. Factor in my active win/loss streak, my strongest vs. weakest killzones, my highest-probability pairs, and my #1 protective risk rule to obey today so I stay composed and selective.',
    isDefault: 1,
  },
  {
    id: 'preset-chart-vision',
    title: 'Chart Vision Critique',
    category: 'strategy',
    description: 'Critique an attached trade chart screenshot + execution thesis.',
    topicTag: 'review',
    promptTemplate:
      'Critique my attached trade execution in detail. Review the chart screenshot (if attached), Entry/SL/TP alignment, Narrative, Entry Model, Session timing, Emotions, and Key Take-Away. Tell me what I executed well, what I missed in price action or risk management, and how to refine this exact setup next time.',
    isDefault: 1,
  },
];

function toNum(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function formatShortDate(iso) {
  if (!iso || typeof iso !== 'string') return '-';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return iso;
  const mon = SHORT_MONTHS[Number(m[2]) - 1];
  return mon ? `${m[3]}-${mon}-${m[1]}` : iso;
}

function getWeekdayName(iso) {
  if (!iso || typeof iso !== 'string') return 'Unknown';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return 'Unknown';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return WEEKDAYS[dt.getUTCDay()] || 'Unknown';
}

export function getTradeVal(trade, unit = 'rr', accountsById = {}, fallbackSettings = {}) {
  const acct = (trade.accountId && accountsById[trade.accountId]) || null;
  const accountSize =
    Number(acct?.accountSize ?? fallbackSettings.accountSize) > 0
      ? Number(acct?.accountSize ?? fallbackSettings.accountSize)
      : 10000;
  const defaultRisk =
    Number(acct?.defaultRiskPercent ?? fallbackSettings.defaultRiskPercent) > 0
      ? Number(acct?.defaultRiskPercent ?? fallbackSettings.defaultRiskPercent)
      : 1;

  const rr = toNum(trade.rrAchieved);
  const riskPct = toNum(trade.riskPercent) ?? defaultRisk;
  const explicitPct = toNum(trade.pnlPercent);
  const explicitUsd = toNum(trade.pnlDollars);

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
    if (explicitUsd !== null && accountSize > 0) return (explicitUsd / accountSize) * 100;
    return null;
  }
  // usd
  if (explicitUsd !== null) return explicitUsd;
  const pct = explicitPct !== null ? explicitPct : rr !== null ? rr * riskPct : null;
  if (pct !== null) return accountSize * (pct / 100);
  return null;
}

export function formatVal(value, unit = 'rr') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '-';
  const n = Number(value);
  const sign = n > 0 ? '+' : n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (unit === 'usd') {
    return `${sign}$${abs.toLocaleString('en-US', {
      minimumFractionDigits: abs >= 100 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (unit === 'pct') {
    return `${sign}${abs.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}%`;
  }
  return `${sign}${abs.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}R`;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function gradeFromScore(score, hasTrades) {
  if (!hasTrades) return '—';
  if (score >= 92) return 'S';
  if (score >= 86) return 'A+';
  if (score >= 80) return 'A';
  if (score >= 74) return 'A-';
  if (score >= 68) return 'B+';
  if (score >= 60) return 'B';
  if (score >= 52) return 'C+';
  if (score >= 42) return 'C';
  return 'D';
}

function normalizeResult(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'w' || s === 'win' || s === 'winner') return 'win';
  if (s === 'l' || s === 'loss' || s === 'loser') return 'loss';
  if (s === 'be' || s === 'breakeven' || s === 'break-even') return 'be';
  return '';
}

function groupStats(trades, keyFn, unit, accountsById, settings) {
  const map = new Map();
  for (const t of trades) {
    const k = keyFn(t);
    if (!k) continue;
    if (!map.has(k)) {
      map.set(k, { key: k, count: 0, wins: 0, losses: 0, be: 0, net: 0, netR: 0, netUsd: 0 });
    }
    const bucket = map.get(k);
    bucket.count++;
    const res = normalizeResult(t.result);
    if (res === 'win') bucket.wins++;
    else if (res === 'loss') bucket.losses++;
    else if (res === 'be') bucket.be++;
    const v = getTradeVal(t, unit, accountsById, settings) ?? 0;
    const r = getTradeVal(t, 'rr', accountsById, settings) ?? 0;
    const u = getTradeVal(t, 'usd', accountsById, settings) ?? 0;
    bucket.net += v;
    bucket.netR += r;
    bucket.netUsd += u;
  }
  return Array.from(map.values()).map((b) => {
    const decided = b.wins + b.losses;
    return {
      ...b,
      winRate: decided > 0 ? Number(((b.wins / decided) * 100).toFixed(1)) : 0,
      avg: b.count > 0 ? Number((b.net / b.count).toFixed(2)) : 0,
      net: Number(b.net.toFixed(2)),
      netR: Number(b.netR.toFixed(2)),
      netUsd: Number(b.netUsd.toFixed(2)),
    };
  });
}

const EMOTION_LEXICON = [
  { key: 'calm', group: 'positive', patterns: ['calm', 'composed', 'patient', 'relaxed', 'grounded', 'peaceful'] },
  { key: 'focused', group: 'positive', patterns: ['focused', 'locked in', 'disciplined', 'clean', 'effortless', 'clear', 'confident'] },
  { key: 'hesitant', group: 'caution', patterns: ['hesitat', 'doubt', 'uncertain', 'fear', 'scared', 'nervous', 'anxious'] },
  { key: 'impatient', group: 'negative', patterns: ['eager', 'forced', 'rush', 'impatient', 'fomo', 'chase', 'early'] },
  { key: 'bored', group: 'negative', patterns: ['bored', 'boredom', 'random', 'overtrad', 'low-volume'] },
  { key: 'tilted', group: 'negative', patterns: ['revenge', 'tilt', 'angry', 'frustrat', 'annoyed', 'greedy', 'greed'] },
];

function mineEmotions(trades, unit, accountsById, settings) {
  const buckets = new Map();
  for (const t of trades) {
    const blob = `${t.emotions || ''} ${t.keyTakeAway || ''} ${t.remarks || ''}`.toLowerCase();
    if (!blob.trim()) continue;
    for (const lex of EMOTION_LEXICON) {
      if (lex.patterns.some((p) => blob.includes(p))) {
        if (!buckets.has(lex.key)) {
          buckets.set(lex.key, {
            keyword: lex.key,
            group: lex.group,
            count: 0,
            wins: 0,
            losses: 0,
            net: 0,
          });
        }
        const b = buckets.get(lex.key);
        b.count++;
        const r = normalizeResult(t.result);
        if (r === 'win') b.wins++;
        else if (r === 'loss') b.losses++;
        b.net += getTradeVal(t, unit, accountsById, settings) ?? 0;
      }
    }
  }
  return Array.from(buckets.values())
    .map((b) => ({
      ...b,
      net: Number(b.net.toFixed(2)),
      winRate: b.wins + b.losses > 0 ? Number(((b.wins / (b.wins + b.losses)) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

export function computeAladinScore(allTrades = [], accounts = [], activeAccountId = 'all', unit = 'rr', fallbackSettings = {}) {
  const accountsById = {};
  for (const a of accounts) accountsById[a.id] = a;

  const activeAccount =
    activeAccountId && activeAccountId !== 'all'
      ? accounts.find((a) => a.id === activeAccountId) || null
      : null;

  const trades = activeAccount
    ? allTrades.filter((t) => t.accountId === activeAccount.id)
    : allTrades;

  const sorted = [...trades].sort((a, b) => {
    const d = (a.dateStart || '').localeCompare(b.dateStart || '');
    return d !== 0 ? d : (a.createdAt || '').localeCompare(b.createdAt || '');
  });

  const startBalance = activeAccount
    ? Number(activeAccount.accountSize || 10000)
    : accounts.reduce((sum, a) => sum + Number(a.accountSize || 0), 0) ||
      Number(fallbackSettings.accountSize || 10000);

  let wins = 0;
  let losses = 0;
  let be = 0;
  let grossWinUnit = 0;
  let grossLossUnit = 0;
  let netUnit = 0;
  let netR = 0;
  let netUsd = 0;
  let grossWinR = 0;
  let grossLossR = 0;
  let totalCommission = 0;
  let totalSwap = 0;

  let runningUsd = 0;
  let peakUsd = 0;
  let maxDdUsd = 0;
  let runningUnit = 0;
  let peakUnit = 0;
  let maxDdUnit = 0;

  let curWinStreak = 0;
  let curLossStreak = 0;
  let maxWinStreak = 0;
  let maxLossStreak = 0;
  let lastResult = '';
  let postLossCount = 0;
  let postLossWins = 0;
  let postLossNet = 0;

  let rrCaptureRatios = [];
  let oversizedLosses = 0;
  let journalFilledSum = 0;

  const dayMapUsd = new Map();
  const dayMapUnit = new Map();

  for (let i = 0; i < sorted.length; i++) {
    const t = sorted[i];
    const res = normalizeResult(t.result);
    const valUnit = getTradeVal(t, unit, accountsById, fallbackSettings);
    const valR = getTradeVal(t, 'rr', accountsById, fallbackSettings);
    const valUsd = getTradeVal(t, 'usd', accountsById, fallbackSettings);

    if (res === 'win') {
      wins++;
      curWinStreak++;
      curLossStreak = 0;
      if (curWinStreak > maxWinStreak) maxWinStreak = curWinStreak;
    } else if (res === 'loss') {
      losses++;
      curLossStreak++;
      curWinStreak = 0;
      if (curLossStreak > maxLossStreak) maxLossStreak = curLossStreak;
    } else if (res === 'be') {
      be++;
    }

    if (lastResult === 'loss' && valUnit !== null) {
      postLossCount++;
      if (res === 'win') postLossWins++;
      postLossNet += valUnit;
    }
    if (res === 'win' || res === 'loss') lastResult = res;

    if (valUnit !== null) {
      netUnit += valUnit;
      if (valUnit > 0) grossWinUnit += valUnit;
      else if (valUnit < 0) grossLossUnit += Math.abs(valUnit);
      runningUnit += valUnit;
      if (runningUnit > peakUnit) peakUnit = runningUnit;
      const ddU = peakUnit - runningUnit;
      if (ddU > maxDdUnit) maxDdUnit = ddU;
    }

    if (valR !== null) {
      netR += valR;
      if (valR > 0) grossWinR += valR;
      else if (valR < 0) grossLossR += Math.abs(valR);
      if (res === 'loss' && valR < -1.25) oversizedLosses++;
    }

    if (valUsd !== null) {
      netUsd += valUsd;
      runningUsd += valUsd;
      if (runningUsd > peakUsd) peakUsd = runningUsd;
      const ddUsd = peakUsd - runningUsd;
      if (ddUsd > maxDdUsd) maxDdUsd = ddUsd;
    }

    totalCommission += toNum(t.commission) ?? 0;
    totalSwap += toNum(t.swap) ?? 0;

    const dayKey = (t.dateStart || '').slice(0, 10);
    if (dayKey) {
      dayMapUsd.set(dayKey, (dayMapUsd.get(dayKey) || 0) + (valUsd ?? 0));
      dayMapUnit.set(dayKey, (dayMapUnit.get(dayKey) || 0) + (valUnit ?? 0));
    }

    // Target vs Achieved capture on winners
    const tgt = toNum(t.targetRR);
    if (res === 'win' && tgt !== null && tgt > 0 && valR !== null && valR > 0) {
      rrCaptureRatios.push(Math.min(valR / tgt, 1.4));
    }

    // Journal completeness (5 fields)
    let filled = 0;
    if ((t.narrative || '').trim()) filled++;
    if ((t.entryModel || '').trim()) filled++;
    if ((t.emotions || '').trim()) filled++;
    if ((t.keyTakeAway || '').trim()) filled++;
    if (Array.isArray(t.screenshots) && t.screenshots.length > 0) filled++;
    journalFilledSum += filled / 5;
  }

  const totalTrades = sorted.length;
  const decided = wins + losses;
  const winRate = decided > 0 ? (wins / decided) * 100 : 0;
  const profitFactor =
    grossLossUnit > 0 ? grossWinUnit / grossLossUnit : grossWinUnit > 0 ? 5 : 0;
  const expectancyUnit = totalTrades > 0 ? netUnit / totalTrades : 0;
  const expectancyR = totalTrades > 0 ? netR / totalTrades : 0;
  const avgWinR = wins > 0 ? grossWinR / wins : 0;
  const avgLossR = losses > 0 ? grossLossR / losses : 0;
  const payoffRatio = avgLossR > 0 ? avgWinR / avgLossR : avgWinR > 0 ? avgWinR : 0;

  const totalFees = totalCommission + totalSwap; // typically negative or 0
  const feeAbs = Math.abs(totalFees);
  const grossDollars = netUsd - totalFees;
  const feeDragPct = Math.abs(grossDollars) > 0 ? (feeAbs / Math.abs(grossDollars)) * 100 : 0;

  const dayValsUnit = Array.from(dayMapUnit.values());
  const dayValsUsd = Array.from(dayMapUsd.values());
  const greenDays = dayValsUnit.filter((v) => v > 0).length;
  const greenDaysPct = dayValsUnit.length > 0 ? (greenDays / dayValsUnit.length) * 100 : 0;
  const bestDayUnit = dayValsUnit.length > 0 ? Math.max(...dayValsUnit) : 0;
  const worstDayUnit = dayValsUnit.length > 0 ? Math.min(...dayValsUnit) : 0;
  const worstDayUsd = dayValsUsd.length > 0 ? Math.min(...dayValsUsd) : 0;
  const bestDayPct = netUnit > 0 && bestDayUnit > 0 ? (bestDayUnit / netUnit) * 100 : 0;

  const maxDdPct = startBalance > 0 ? (maxDdUsd / startBalance) * 100 : 0;
  const worstDayPct = startBalance > 0 ? (Math.abs(Math.min(0, worstDayUsd)) / startBalance) * 100 : 0;
  const avgCapture =
    rrCaptureRatios.length > 0
      ? rrCaptureRatios.reduce((a, b) => a + b, 0) / rrCaptureRatios.length
      : null;
  const journalCompletenessPct = totalTrades > 0 ? (journalFilledSum / totalTrades) * 100 : 0;

  // --- 5 Weighted Pillars ---
  let pEdge = 0;
  let pRisk = 0;
  let pExec = 0;
  let pCons = 0;
  let pJournal = 0;

  if (totalTrades > 0) {
    // 1. Edge & Expectancy (25 pts)
    const pfPts = clamp((profitFactor / 2.2) * 12, 0, 12);
    const expPts = clamp(((expectancyR + 0.2) / 1.4) * 8, 0, 8);
    const wrPayPts = clamp(((winRate / 100) * Math.max(payoffRatio, 0.8) / 1.2) * 5, 0, 5);
    pEdge = Math.round(clamp(pfPts + expPts + wrPayPts, 0, 25));

    // 2. Risk & Drawdown Control (25 pts)
    const ddPts = clamp(12 - (maxDdPct / 10) * 10, 2, 12);
    const wdPts = clamp(7 - (worstDayPct / 4) * 6, 1, 7);
    const feePts = clamp(3 - (feeDragPct / 15) * 3, 0, 3);
    const slAdherence = losses > 0 ? clamp(3 - (oversizedLosses / losses) * 3, 0, 3) : 3;
    pRisk = Math.round(clamp(ddPts + wdPts + feePts + slAdherence, 0, 25));

    // 3. Execution Discipline (20 pts)
    const capPts =
      avgCapture !== null
        ? clamp((Math.min(avgCapture, 1.05) / 0.95) * 10, 2, 10)
        : 6;
    const tiltWinRate = postLossCount > 0 ? postLossWins / postLossCount : winRate / 100;
    const tiltPts = clamp(tiltWinRate * 6 + (postLossNet >= 0 ? 4 : 1.5), 1, 10);
    pExec = Math.round(clamp(capPts + tiltPts, 0, 20));

    // 4. Prop Consistency (15 pts)
    const consRulePts =
      netUnit <= 0
        ? 2
        : bestDayPct <= 25
        ? 7
        : bestDayPct <= 35
        ? 5.5
        : clamp(5.5 - ((bestDayPct - 35) / 40) * 4.5, 1, 5.5);
    const greenPts = clamp((greenDaysPct / 65) * 5, 0, 5);
    const streakPts = clamp(3 - Math.max(0, maxLossStreak - 2) * 0.6, 0.5, 3);
    pCons = Math.round(clamp(consRulePts + greenPts + streakPts, 0, 15));

    // 5. Journal & Mind Quality (15 pts)
    pJournal = Math.round(clamp((journalCompletenessPct / 90) * 15, 0, 15));
  }

  const overallScore = totalTrades > 0 ? clamp(pEdge + pRisk + pExec + pCons + pJournal, 0, 100) : 0;
  const grade = gradeFromScore(overallScore, totalTrades > 0);

  // Breakdowns
  const bySession = groupStats(sorted, (t) => (t.session || '').trim(), unit, accountsById, fallbackSettings).sort(
    (a, b) => b.net - a.net
  );
  const byAsset = groupStats(sorted, (t) => (t.asset || '').trim(), unit, accountsById, fallbackSettings).sort(
    (a, b) => b.net - a.net
  );
  const byWeekday = groupStats(sorted, (t) => getWeekdayName(t.dateStart), unit, accountsById, fallbackSettings).sort(
    (a, b) => b.net - a.net
  );
  const byNarrative = groupStats(sorted, (t) => (t.narrative || '').trim(), unit, accountsById, fallbackSettings).sort(
    (a, b) => b.net - a.net
  );
  const byModel = groupStats(sorted, (t) => (t.entryModel || '').trim(), unit, accountsById, fallbackSettings).sort(
    (a, b) => b.net - a.net
  );
  const bySide = groupStats(sorted, (t) => (t.position || '').trim(), unit, accountsById, fallbackSettings);
  const emotionInsights = mineEmotions(sorted, unit, accountsById, fallbackSettings);

  // Trading Style Archetype Classification
  const topSess = bySession[0];
  let archetype = {
    name: 'Awaiting Trade History',
    tagline: 'Log or sync trades to unlock your statistical trading archetype.',
    tone: 'neutral',
  };
  if (totalTrades >= 3) {
    if (expectancyR > 0.6 && payoffRatio >= 2.2) {
      const sessTag = topSess?.key?.includes('New York')
        ? 'NY '
        : topSess?.key === 'London'
        ? 'London '
        : '';
      archetype = {
        name: `Asymmetric ${sessTag}Sniper`,
        tagline: `Strong ${payoffRatio.toFixed(1)}:1 reward-to-risk edge with controlled downside.`,
        tone: 'positive',
      };
    } else if (winRate >= 62 && expectancyR > 0.25) {
      archetype = {
        name: 'Precision High-WR Executor',
        tagline: `Consistent ${winRate.toFixed(0)}% hit rate compounding steadily across sessions.`,
        tone: 'positive',
      };
    } else if (avgCapture !== null && avgCapture < 0.72 && winRate >= 50) {
      archetype = {
        name: 'Early-Exit Profit Cutter',
        tagline: `Good directional read, but averaging ${(avgCapture * 100).toFixed(0)}% of planned Target RR.`,
        tone: 'caution',
      };
    } else if (postLossCount >= 3 && postLossNet < 0 && netUnit > 0) {
      archetype = {
        name: 'Streak-Sensitive Performer',
        tagline: 'Profitable base edge that leaks momentum right after taking a red trade.',
        tone: 'caution',
      };
    } else if (expectancyR > 0) {
      archetype = {
        name: 'Developing Edge Builder',
        tagline: 'Positive expectancy foundation — ready to tighten leaks and scale A+ setups.',
        tone: 'info',
      };
    } else {
      archetype = {
        name: 'Edge Calibration Phase',
        tagline: 'Focus on cutting negative-expectancy sessions and narrowing to 1–2 A+ setups.',
        tone: 'caution',
      };
    }
  }

  // Primary Leak finder (worst negative session, weekday, or asset)
  const leakCandidates = [
    ...bySession.filter((s) => s.net < 0).map((s) => ({ label: s.key, net: s.net, count: s.count, kind: 'Session' })),
    ...byWeekday.filter((w) => w.net < 0).map((w) => ({ label: w.key, net: w.net, count: w.count, kind: 'Weekday' })),
    ...byAsset.filter((a) => a.net < 0).map((a) => ({ label: a.key, net: a.net, count: a.count, kind: 'Pair' })),
  ].sort((a, b) => a.net - b.net);
  const topLeak = leakCandidates[0] || null;

  const signatures = [
    {
      id: 'killzone',
      label: 'Best Killzone',
      value: topSess ? topSess.key : '—',
      sub: topSess ? `${formatVal(topSess.net, unit)} · ${topSess.winRate}% WR` : 'No sessions logged',
      tone: topSess && topSess.net > 0 ? 'positive' : 'neutral',
    },
    {
      id: 'asset',
      label: 'Top Asset',
      value: byAsset[0] ? byAsset[0].key : '—',
      sub: byAsset[0] ? `${formatVal(byAsset[0].net, unit)} · ${byAsset[0].count}t` : 'No pairs logged',
      tone: byAsset[0] && byAsset[0].net > 0 ? 'positive' : 'neutral',
    },
    {
      id: 'leak',
      label: 'Primary Leak',
      value: topLeak ? topLeak.label : 'None Detected',
      sub: topLeak ? `${formatVal(topLeak.net, unit)} (${topLeak.count}t)` : 'All segments green',
      tone: topLeak ? 'caution' : 'positive',
    },
    {
      id: 'fees',
      label: 'Fee Drag',
      value: feeAbs > 0 ? `${feeDragPct.toFixed(1)}%` : '$0.00',
      sub: feeAbs > 0 ? `-$${feeAbs.toFixed(2)} comm + swap` : 'No broker fees logged',
      tone: feeDragPct > 12 ? 'caution' : 'neutral',
    },
  ];

  const pillars = [
    {
      id: 'edge',
      label: 'Edge & Expectancy',
      score: pEdge,
      maxScore: 25,
      pct: Math.round((pEdge / 25) * 100),
      summary: `PF ${profitFactor >= 5 ? '5.0+' : profitFactor.toFixed(2)} · Avg ${formatVal(expectancyUnit, unit)}`,
      detail: `Win rate ${winRate.toFixed(1)}% with ${payoffRatio.toFixed(2)}:1 payoff ratio across ${totalTrades} trades.`,
      coachPrompt: 'Focus on my Edge & Expectancy pillar. How can I increase my Profit Factor and expectancy without adding extra screen time?',
    },
    {
      id: 'risk',
      label: 'Risk & Drawdown',
      score: pRisk,
      maxScore: 25,
      pct: Math.round((pRisk / 25) * 100),
      summary: `Max DD ${maxDdPct.toFixed(1)}% · Worst ${formatVal(worstDayUnit, unit)}`,
      detail: `Worst day ${worstDayPct.toFixed(1)}% of balance · Fee drag ${feeDragPct.toFixed(1)}% · Oversized losses (>1.25R): ${oversizedLosses}.`,
      coachPrompt: 'Audit my Risk & Drawdown Control pillar. Diagnose my drawdown, worst trading day, and any stop-loss slippage or fee drag.',
    },
    {
      id: 'execution',
      label: 'Execution Discipline',
      score: pExec,
      maxScore: 20,
      pct: Math.round((pExec / 20) * 100),
      summary: avgCapture !== null ? `${Math.round(avgCapture * 100)}% Target RR capture` : `Post-loss ${formatVal(postLossNet, unit)}`,
      detail: `Post-loss follow-up trades: ${postLossCount} (${formatVal(postLossNet, unit)} net).`,
      coachPrompt: 'Review my Execution Discipline pillar — specifically Target RR vs. Achieved RR capture and how I trade immediately after taking a loss.',
    },
    {
      id: 'consistency',
      label: 'Prop Consistency',
      score: pCons,
      maxScore: 15,
      pct: Math.round((pCons / 15) * 100),
      summary: `Best day ${bestDayPct.toFixed(1)}% · ${greenDaysPct.toFixed(0)}% green days`,
      detail: `Prop target <= 35% best day share · Max consecutive losses: ${maxLossStreak}.`,
      coachPrompt: 'Check my Prop Consistency pillar against FTMO / Topstep rules. How can I smooth my equity curve and reduce streak variance?',
    },
    {
      id: 'journal',
      label: 'Journal & Mind',
      score: pJournal,
      maxScore: 15,
      pct: Math.round((pJournal / 15) * 100),
      summary: `${Math.round(journalCompletenessPct)}% fields logged`,
      detail: 'Tracks Narrative, Entry Model, Emotions, Key Take-Away & Chart Screenshots.',
      coachPrompt: 'Inspect my Journal & Mind Quality pillar. What blind spots am I leaving out of my trade notes and emotional reviews?',
    },
  ];

  return {
    overallScore,
    grade,
    archetype,
    pillars,
    signatures,
    unit,
    accountName: activeAccount ? activeAccount.name : 'All Accounts',
    accountSize: startBalance,
    currentEquity: Number((startBalance + netUsd).toFixed(2)),
    kpis: {
      totalTrades,
      wins,
      losses,
      breakevens: be,
      winRate: Number(winRate.toFixed(1)),
      profitFactor: Number(Math.min(profitFactor, 99).toFixed(2)),
      netMetric: Number(netUnit.toFixed(2)),
      netFormatted: formatVal(netUnit, unit),
      expectancy: Number(expectancyUnit.toFixed(2)),
      expectancyFormatted: formatVal(expectancyUnit, unit),
      expectancyR: Number(expectancyR.toFixed(2)),
      payoffRatio: Number(payoffRatio.toFixed(2)),
      maxDrawdown: Number(maxDdUnit.toFixed(2)),
      maxDrawdownPct: Number(maxDdPct.toFixed(2)),
      bestDayPct: Number(bestDayPct.toFixed(1)),
      worstDay: Number(worstDayUnit.toFixed(2)),
      greenDaysPct: Number(greenDaysPct.toFixed(1)),
      grossDollars: Number(grossDollars.toFixed(2)),
      netDollars: Number(netUsd.toFixed(2)),
      totalCommission: Number(totalCommission.toFixed(2)),
      totalSwap: Number(totalSwap.toFixed(2)),
      totalFees: Number(totalFees.toFixed(2)),
      maxWinStreak,
      maxLossStreak,
      currentStreak:
        curWinStreak > 0
          ? `+${curWinStreak}W`
          : curLossStreak > 0
          ? `-${curLossStreak}L`
          : 'Neutral',
      postLossCount,
      postLossNet: Number(postLossNet.toFixed(2)),
      avgRrCapturePct: avgCapture !== null ? Math.round(avgCapture * 100) : null,
      journalCompletenessPct: Math.round(journalCompletenessPct),
    },
    breakdowns: {
      bySession: bySession.slice(0, 8),
      byAsset: byAsset.slice(0, 10),
      byWeekday,
      byNarrative: byNarrative.slice(0, 10),
      byModel: byModel.slice(0, 10),
      bySide,
      emotionInsights: emotionInsights.slice(0, 8),
    },
  };
}

export function buildTradingDossier({
  trades = [],
  accounts = [],
  activeAccountId = 'all',
  unit = 'rr',
  scope = 'all',
  attachedTrade = null,
  fallbackSettings = {},
  includeScreenshotUrls = false,
}) {
  const accountsById = {};
  for (const a of accounts) accountsById[a.id] = a;

  const activeAccount =
    activeAccountId && activeAccountId !== 'all'
      ? accounts.find((a) => a.id === activeAccountId) || null
      : null;

  let scoped = activeAccount
    ? trades.filter((t) => t.accountId === activeAccount.id)
    : [...trades];

  // Apply scope filter
  const now = Date.now();
  if (scope === '7d') {
    const cutoff = now - 7 * 86400000;
    scoped = scoped.filter((t) => new Date(t.dateStart || 0).getTime() >= cutoff);
  } else if (scope === '30d') {
    const cutoff = now - 30 * 86400000;
    scoped = scoped.filter((t) => new Date(t.dateStart || 0).getTime() >= cutoff);
  } else if (scope === 'losses') {
    scoped = scoped.filter((t) => normalizeResult(t.result) === 'loss');
  } else if (scope === 'wins') {
    scoped = scoped.filter((t) => normalizeResult(t.result) === 'win');
  } else if (scope.startsWith('pair:')) {
    const pair = scope.slice(5).trim().toUpperCase();
    scoped = scoped.filter((t) => String(t.asset || '').toUpperCase() === pair);
  }

  const scoreData = computeAladinScore(
    scoped,
    accounts,
    activeAccountId,
    unit,
    fallbackSettings
  );

  const mapShotUrls = (t) =>
    (Array.isArray(t.screenshots) ? t.screenshots : [])
      .map((s) => {
        const url =
          typeof s === 'string'
            ? s
            : s?.url || (s?.filename ? `/uploads/${s.filename}` : '');
        if (!url || !url.startsWith('/uploads/')) return null;
        return {
          url,
          name: (typeof s === 'object' && s?.name) || url.split('/').pop() || 'chart',
        };
      })
      .filter(Boolean);

  // Recent compact trades list (newest first, up to 45 for compact token efficiency)
  const recentTrades = [...scoped]
    .sort((a, b) => (b.dateStart || '').localeCompare(a.dateStart || ''))
    .slice(0, 45)
    .map((t) => {
      const shots = mapShotUrls(t);
      return {
        cite: `[${t.asset} · ${formatShortDate(t.dateStart)}]`,
        asset: t.asset,
        date: formatShortDate(t.dateStart),
        result: t.result || '-',
        side: t.position || '-',
        targetRR: t.targetRR,
        rr: t.rrAchieved,
        val: formatVal(getTradeVal(t, unit, accountsById, fallbackSettings), unit),
        comm: t.commission ?? 0,
        swap: t.swap ?? 0,
        session: t.session || '',
        narrative: t.narrative || '',
        model: t.entryModel || '',
        emotions: (t.emotions || '').slice(0, 90),
        takeAway: (t.keyTakeAway || '').slice(0, 120),
        ...(includeScreenshotUrls && shots.length > 0
          ? { screenshots: shots }
          : shots.length > 0
          ? { hasScreenshot: true }
          : {}),
      };
    });

  // Only expose /uploads/... URLs when the trader actually asked for a screenshot/chart/image
  const tradesWithScreenshots = includeScreenshotUrls
    ? [...scoped]
        .filter((t) => Array.isArray(t.screenshots) && t.screenshots.length > 0)
        .sort((a, b) => (b.dateStart || '').localeCompare(a.dateStart || ''))
        .map((t) => ({
          cite: `[${t.asset} · ${formatShortDate(t.dateStart)}]`,
          asset: t.asset,
          date: formatShortDate(t.dateStart),
          result: t.result || '-',
          side: t.position || '-',
          val: formatVal(getTradeVal(t, unit, accountsById, fallbackSettings), unit),
          session: t.session || '',
          narrative: t.narrative || '',
          model: t.entryModel || '',
          screenshots: mapShotUrls(t),
        }))
        .filter((t) => t.screenshots.length > 0)
    : [];

  const attachedDetail = attachedTrade
    ? {
        cite: `[${attachedTrade.asset} · ${formatShortDate(attachedTrade.dateStart)}]`,
        asset: attachedTrade.asset,
        date: formatShortDate(attachedTrade.dateStart),
        result: attachedTrade.result,
        side: attachedTrade.position,
        targetRR: attachedTrade.targetRR,
        rrAchieved: attachedTrade.rrAchieved,
        pnlFormatted: formatVal(
          getTradeVal(attachedTrade, unit, accountsById, fallbackSettings),
          unit
        ),
        entryPrice: attachedTrade.entryPrice,
        exitPrice: attachedTrade.exitPrice,
        slPrice: attachedTrade.slPrice,
        tpPrice: attachedTrade.tpPrice,
        volume: attachedTrade.volume,
        commission: attachedTrade.commission,
        swap: attachedTrade.swap,
        session: attachedTrade.session,
        sessionProfile: attachedTrade.sessionProfile,
        narrative: attachedTrade.narrative,
        entryModel: attachedTrade.entryModel,
        tradeType: attachedTrade.tradeType,
        emotions: attachedTrade.emotions,
        keyTakeAway: attachedTrade.keyTakeAway,
        remarks: attachedTrade.remarks,
        notes: attachedTrade.notes,
        screenshotsCount: Array.isArray(attachedTrade.screenshots)
          ? attachedTrade.screenshots.length
          : 0,
      }
    : null;

  return {
    scope,
    unit,
    accountName: scoreData.accountName,
    accountSize: scoreData.accountSize,
    currentEquity: scoreData.currentEquity,
    overallScore: scoreData.overallScore,
    grade: scoreData.grade,
    archetype: scoreData.archetype,
    pillars: scoreData.pillars.map((p) => ({
      label: p.label,
      score: `${p.score}/${p.maxScore}`,
      summary: p.summary,
    })),
    kpis: scoreData.kpis,
    breakdowns: scoreData.breakdowns,
    recentTrades,
    ...(includeScreenshotUrls ? { tradesWithScreenshots } : {}),
    attachedTrade: attachedDetail,
  };
}

export function buildSystemPrompt({
  persona = 'mentor',
  topicTags = [],
  mood = '',
  unit = 'rr',
  brandName = 'Trader',
  accountName = 'All Accounts',
  includeScreenshotUrls = false,
}) {
  const personaStyle =
    persona === 'strict'
      ? 'PERSONA: Strict Prop-Firm Risk Manager. Be direct, crisp, unsentimental, and focused on capital preservation, drawdown control, and cutting leaks immediately — still constructive and respectful, never abusive.'
      : persona === 'ict'
      ? 'PERSONA: Senior ICT / Price Action Coach. Speak fluently in institutional order flow concepts (HTF/LTF Narrative, FVG, iFVG, CISD, Killzones, Liquidity Sweeps, Draw on Liquidity, Turtle Soup, SMT) while tying every technical insight to the trader’s real journal data.'
      : 'PERSONA: Calm, Restorative Trading Mentor. Your tone is warm, grounded, clear, and mind-refreshing — helping a potentially tired trader step back from emotional noise, see their real statistical edge with clarity, and leave with 2–3 calm, executable next steps.';

  const moodDirective =
    mood === 'tilted' || mood === 'tired'
      ? `TRADER CURRENT STATE: The trader indicated they feel "${mood.toUpperCase()}". Begin with 1–2 genuinely calming, grounding sentences to help them decompress and step back from emotional pressure before reviewing numbers. Emphasize capital protection and avoid harsh language.`
      : mood
      ? `TRADER CURRENT STATE: "${mood}". Match their energy calmly and helpfully.`
      : '';

  const topicDirective =
    Array.isArray(topicTags) && topicTags.length > 0 && !topicTags.includes('all')
      ? `ACTIVE FOCUS TOPICS: ${topicTags.join(', ')}. Prioritize insights, metrics, and actionable guidance in these areas.`
      : '';

  const unitLabel = unit === 'usd' ? 'Dollars ($)' : unit === 'pct' ? 'Percentage (%)' : 'R-Multiples (R)';

  return [
    `You are ALADIN AI, the private institutional trading coach and diagnostic intelligence built directly into ${brandName}'s local Trading Journal.`,
    `Active Portfolio: ${accountName} | Active Display Unit: ${unitLabel}.`,
    personaStyle,
    moodDirective,
    topicDirective,
    `STRICT DATA INTEGRITY RULES:
1. ONLY cite figures, win rates, P&L values, dates, pairs, sessions, emotions, and trades that appear in the verified VERIFIED_TRADING_DOSSIER provided below. Never invent or guess trade records.
2. When referencing any specific trade, ALWAYS format it exactly as [ASSET · DD-Mon-YYYY] (for example: [XAUUSD · 02-Dec-2026]) so the trader can click it directly in the UI to inspect that trade.
3. Explicitly note when a subgroup has a small sample size (n < 10) so the trader does not overfit noisy data.
4. Structure answers cleanly with short scannable headings, compact Markdown tables or bullet lists, and end with 2–3 crisp, memorable **Actionable Rules** the trader can pin to their rulebook (unless the trader asked only for a quick lookup or screenshot).
5. ${
      includeScreenshotUrls
        ? `DISPLAYING REQUESTED TRADE SCREENSHOTS: The trader explicitly asked about screenshots/charts. Check "tradesWithScreenshots" in the dossier and embed ONLY the specific requested trade screenshot(s) using standard Markdown image syntax on its own line:
   ![ASSET · DD-Mon-YYYY · Session](/uploads/EXACT_FILENAME)
   using ONLY exact "/uploads/..." URLs present in the dossier. Never invent a filename. If the exact trade requested has no uploaded screenshot, say so clearly.`
        : `NO UNREQUESTED IMAGES: The trader did NOT ask to view a screenshot in this message. DO NOT output any Markdown image tags (![...](...)) or repeat screenshots from earlier messages in the thread.`
    }`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
