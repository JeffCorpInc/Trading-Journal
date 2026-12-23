import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Sparkles, X } from 'lucide-react';
import { Button, SegmentedTabs, ToggleSwitch } from './ui/Primitives';
import SelectMenu from './ui/Select';
import { splitBrandName } from './Sidebar';
import {
  DEFAULT_UNIT_SETTINGS,
  computeRealizedGainSeries,
  computeSummaryKPIs,
  formatDisplayDate,
  formatMetric,
  formatNumber,
  getTradeMetricValue,
} from '../utils/analytics';

const OBSIDIAN_THEME = {
  bgTop: '#131313',
  bgBottom: '#0B0B0B',
  border: '#2B2B2B',
  grid: 'rgba(255,255,255,0.03)',
  candle: 'rgba(255,255,255,0.045)',
  winGlow: 'rgba(18, 182, 127, 0.24)',
  lossGlow: 'rgba(232, 109, 105, 0.24)',
  winColor: '#2EE5A3',
  lossColor: '#F27470',
  neutralColor: '#D4D4D4',
  subPillBg: 'rgba(255,255,255,0.05)',
  subPillBorder: 'rgba(255,255,255,0.12)',
  labelColor: '#7A7A7A',
  valueColor: '#F5F5F5',
  divider: 'rgba(255,255,255,0.10)',
};

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export default function FlexCardModal({
  open,
  initialMode = 'day', // 'day' | 'trade' | 'month'
  selectedIso = '',
  monthTitle = '',
  monthTrades = [],
  dayTrades = [],
  allTrades = [],
  brandName = 'medhi_jaff',
  accountName = 'Main Account',
  unit = 'rr',
  settings = DEFAULT_UNIT_SETTINGS,
  onClose,
}) {
  const [mode, setMode] = useState(initialMode);
  const [heroUnit, setHeroUnit] = useState(unit);
  const [hideDollars, setHideDollars] = useState(false);
  const [hideAccount, setHideAccount] = useState(false);
  const [pickedTradeId, setPickedTradeId] = useState('');
  const [copied, setCopied] = useState(false);

  const canvasRef = useRef(null);

  const tradePool = useMemo(() => {
    const base = dayTrades.length > 0 ? dayTrades : monthTrades.length > 0 ? monthTrades : allTrades;
    return base.slice(0, 40);
  }, [dayTrades, monthTrades, allTrades]);

  useEffect(() => {
    if (!open) return;
    setHeroUnit(unit);
    setCopied(false);
    if (dayTrades.length > 0) {
      setMode(initialMode === 'trade' ? 'trade' : 'day');
      const best = [...dayTrades].sort(
        (a, b) =>
          (getTradeMetricValue(b, 'rr', settings) ?? -999) -
          (getTradeMetricValue(a, 'rr', settings) ?? -999)
      )[0];
      setPickedTradeId(best?.id || '');
    } else if (monthTrades.length > 0) {
      setMode('month');
      setPickedTradeId(monthTrades[0]?.id || '');
    } else {
      setMode('trade');
      setPickedTradeId(allTrades[0]?.id || '');
    }
  }, [open, initialMode, dayTrades, monthTrades, allTrades, unit, settings]);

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

  const safeBrandSlug =
    String(brandName || 'medhi_jaff')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_') || 'medhi_jaff';

  const cardData = useMemo(() => {
    const effectiveUnit = hideDollars && heroUnit === 'usd' ? 'rr' : heroUnit;

    if (mode === 'trade') {
      const t =
        tradePool.find((x) => x.id === pickedTradeId) ||
        allTrades.find((x) => x.id === pickedTradeId) ||
        tradePool[0] ||
        null;

      if (!t) {
        return {
          empty: true,
          badge: 'NO TRADE SELECTED',
          hero: '0.00R',
          subBadges: [],
          isWin: true,
          isLoss: false,
          sparkPoints: [0, 0.3, 0.2, 0.8, 1],
          stats: [],
          filename: `${safeBrandSlug}_flex_card.png`,
        };
      }

      const rrVal = getTradeMetricValue(t, 'rr', settings);
      const pctVal = getTradeMetricValue(t, 'pct', settings);
      const usdVal = getTradeMetricValue(t, 'usd', settings);
      const mainVal =
        effectiveUnit === 'usd' ? usdVal : effectiveUnit === 'pct' ? pctVal : rrVal;
      const isLoss = (mainVal ?? 0) < 0 || t.result === 'L';
      const isWin = (mainVal ?? 0) > 0 || t.result === 'W';

      const statusLabel = isWin
        ? 'VERIFIED WIN'
        : isLoss
        ? 'CLOSED LOSS'
        : 'BREAKEVEN';
      const sideStr = t.position ? ` ${t.position.toUpperCase()}` : '';

      const subs = [];
      if (!hideDollars && effectiveUnit !== 'usd' && usdVal !== null) {
        subs.push(formatMetric(usdVal, 'usd', 2));
      }
      if (effectiveUnit !== 'pct' && pctVal !== null) {
        subs.push(formatMetric(pctVal, 'pct', 2));
      }
      if (effectiveUnit !== 'rr' && rrVal !== null) {
        subs.push(formatMetric(rrVal, 'rr', 2));
      }

      // Smooth stylized execution trajectory matching win/loss sign
      const sparkPoints = isLoss
        ? [0, 0.15, -0.25, -0.18, -0.65, -0.55, -1.0]
        : isWin
        ? [0, -0.12, 0.25, 0.18, 0.52, 0.44, 1.0]
        : [0, 0.2, -0.15, 0.1, 0];

      return {
        empty: false,
        badge: `${statusLabel} · ${t.asset}${sideStr}`,
        hero: formatMetric(mainVal ?? 0, effectiveUnit, 2),
        subBadges: subs,
        isWin,
        isLoss,
        sparkPoints,
        stats: [
          { label: 'SESSION', value: t.session || 'N/A' },
          { label: 'MODEL', value: t.entryModel || t.narrative || 'ICT Setup' },
          { label: 'ACCOUNT', value: hideAccount ? 'Hidden' : accountName },
          { label: 'DATE', value: formatDisplayDate(t.dateStart) },
        ],
        filename: `${safeBrandSlug}_${t.asset}_${t.dateStart || 'trade'}.png`,
      };
    }

    // 'day' or 'month' mode
    const scoped = mode === 'day' ? dayTrades : monthTrades;
    const kpis = computeSummaryKPIs(scoped, effectiveUnit, settings);
    const kpisRR = computeSummaryKPIs(scoped, 'rr', settings);
    const kpisPct = computeSummaryKPIs(scoped, 'pct', settings);
    const kpisUsd = computeSummaryKPIs(scoped, 'usd', settings);
    const isWin = kpis.netRR > 0;
    const isLoss = kpis.netRR < 0;

    const subs = [];
    if (!hideDollars && effectiveUnit !== 'usd') {
      subs.push(formatMetric(kpisUsd.netRR, 'usd', 2));
    }
    if (effectiveUnit !== 'pct') {
      subs.push(formatMetric(kpisPct.netRR, 'pct', 2));
    }
    if (effectiveUnit !== 'rr') {
      subs.push(formatMetric(kpisRR.netRR, 'rr', 2));
    }

    let sparkPoints = [0, 0];
    if (mode === 'day') {
      const sorted = [...scoped].sort((a, b) =>
        (a.createdAt || '').localeCompare(b.createdAt || '')
      );
      let acc = 0;
      sparkPoints = [0];
      for (const t of sorted) {
        acc += getTradeMetricValue(t, effectiveUnit, settings) ?? 0;
        sparkPoints.push(acc);
      }
      if (sparkPoints.length === 2) {
        // Add subtle midpoint for smoother curve on 1-trade day
        sparkPoints = [0, acc * 0.28, acc * 0.52, acc];
      }
    } else {
      const series = computeRealizedGainSeries(scoped, effectiveUnit, settings);
      sparkPoints = [0, ...series.map((d) => d.cumulativeRR)];
      if (sparkPoints.length < 3 && series.length === 1) {
        const v = series[0].cumulativeRR;
        sparkPoints = [0, v * 0.35, v * 0.7, v];
      }
    }

    const badge =
      mode === 'day'
        ? `DAILY RECAP · ${formatDisplayDate(selectedIso)}`
        : `MONTHLY RECAP · ${monthTitle.toUpperCase()}`;

    const pfStr =
      kpis.profitFactor === Infinity
        ? 'Inf'
        : kpis.totalTrades === 0
        ? '0.00'
        : formatNumber(kpis.profitFactor, 2);

    return {
      empty: scoped.length === 0,
      badge,
      hero: formatMetric(kpis.netRR, effectiveUnit, 2),
      subBadges: subs,
      isWin,
      isLoss,
      sparkPoints,
      stats: [
        { label: 'WIN RATE', value: `${formatNumber(kpis.winRateExBE, 1)}%` },
        { label: 'TRADES', value: `${kpis.wins}W - ${kpis.losses}L` },
        { label: 'PROFIT FACTOR', value: pfStr },
        {
          label: 'ACCOUNT',
          value: hideAccount ? 'Hidden' : accountName,
        },
      ],
      filename:
        mode === 'day'
          ? `${safeBrandSlug}_day_${selectedIso || 'recap'}.png`
          : `${safeBrandSlug}_${monthTitle.replace(/\s+/g, '_')}.png`,
    };
  }, [
    mode,
    heroUnit,
    hideDollars,
    hideAccount,
    pickedTradeId,
    tradePool,
    allTrades,
    dayTrades,
    monthTrades,
    selectedIso,
    monthTitle,
    accountName,
    safeBrandSlug,
    settings,
  ]);

  // High-DPI Canvas Renderer (1600x1000 crisp retina PNG)
  const renderCardToCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1600;
    const H = 1000;
    canvas.width = W;
    canvas.height = H;

    const theme = OBSIDIAN_THEME;
    const accent = cardData.isLoss
      ? theme.lossColor
      : cardData.isWin
      ? theme.winColor
      : theme.neutralColor;
    const glowColor = cardData.isLoss ? theme.lossGlow : theme.winGlow;

    // 1. Base Card Gradient Background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, theme.bgTop);
    bgGrad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = bgGrad;
    drawRoundRect(ctx, 0, 0, W, H, 36);
    ctx.fill();

    // 2. Top-Right Atmospheric Glow
    const rad = ctx.createRadialGradient(W * 0.82, H * 0.16, 40, W * 0.82, H * 0.16, 720);
    rad.addColorStop(0, glowColor);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, W, H);

    // 3. Subtle Grid Lines
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1.5;
    for (let x = 80; x < W; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 80; y < H; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // 4. Subtle Background Candlestick Texture
    ctx.fillStyle = theme.candle;
    ctx.strokeStyle = theme.candle;
    ctx.lineWidth = 3;
    const candleHeights = [75, 110, 60, 140, 95, 165, 130, 190, 145, 220, 170, 260, 210, 290];
    for (let i = 0; i < candleHeights.length; i++) {
      const cx = 340 + i * 74;
      const ch = candleHeights[i];
      const cy = 620 - i * 14 - ch * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 35);
      ctx.lineTo(cx, cy + ch + 35);
      ctx.stroke();
      ctx.fillRect(cx - 10, cy, 20, ch);
    }

    // 5. Outer Metallic Border
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 3;
    drawRoundRect(ctx, 2, 2, W - 4, H - 4, 34);
    ctx.stroke();

    // 6. Top Row: Interlocking Cyan-Indigo Logo + "medhi_jaff"
    const lx = 88;
    const ly = 78;
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = '#5BB2C9';
    drawRoundRect(ctx, lx, ly, 36, 36, 9);
    ctx.stroke();
    ctx.strokeStyle = '#9897F3';
    drawRoundRect(ctx, lx + 20, ly + 20, 36, 36, 9);
    ctx.stroke();

    ctx.font = '700 42px "Geist Mono", "JetBrains Mono", Consolas, monospace';
    ctx.textBaseline = 'middle';
    const { prefix: brandPrefix, suffix: brandSuffix } = splitBrandName(brandName);
    ctx.fillStyle = '#F5F5F5';
    ctx.fillText(brandPrefix, lx + 78, ly + 28);
    if (brandSuffix) {
      const prefixW = ctx.measureText(brandPrefix).width;
      ctx.fillStyle = '#5BB2C9';
      ctx.fillText(brandSuffix, lx + 78 + prefixW, ly + 28);
    }

    // 7. Top-Right Status Pill Badge
    ctx.font = '600 24px "Geist Mono", "JetBrains Mono", Consolas, monospace';
    const badgeText = cardData.badge;
    const badgeW = Math.min(760, ctx.measureText(badgeText).width + 64);
    const bx = W - 88 - badgeW;
    const by = 78;
    const bh = 56;
    ctx.fillStyle = cardData.isLoss
      ? 'rgba(232, 109, 105, 0.14)'
      : 'rgba(18, 182, 127, 0.14)';
    ctx.strokeStyle = cardData.isLoss
      ? 'rgba(232, 109, 105, 0.45)'
      : 'rgba(18, 182, 127, 0.45)';
    ctx.lineWidth = 2;
    drawRoundRect(ctx, bx, by, badgeW, bh, 28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, bx + badgeW / 2, by + bh / 2 + 1);
    ctx.textAlign = 'left';

    // 8. Center-Left Hero Metric + Glow
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 42;
    ctx.font = '700 162px "Geist Mono", "JetBrains Mono", Consolas, monospace';
    ctx.fillStyle = accent;
    ctx.fillText(cardData.hero, 88, 410);
    ctx.restore();

    // 9. Sub-Metric Pill (e.g. +$2,700 · +5.40%)
    if (cardData.subBadges.length > 0) {
      const subText = cardData.subBadges.join('  ·  ');
      ctx.font = '600 32px "Geist Mono", "JetBrains Mono", Consolas, monospace';
      const sw = ctx.measureText(subText).width + 54;
      const sx = 88;
      const sy = 516;
      const sh = 66;
      ctx.fillStyle = theme.subPillBg;
      ctx.strokeStyle = theme.subPillBorder;
      ctx.lineWidth = 2;
      drawRoundRect(ctx, sx, sy, sw, sh, 33);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = theme.valueColor;
      ctx.fillText(subText, sx + 27, sy + sh / 2 + 1);
    }

    // 10. Center-Right Glowing Sparkline Curve
    const pts = cardData.sparkPoints;
    if (pts.length >= 2) {
      const gx = 910;
      const gy = 250;
      const gw = 595;
      const gh = 350;
      const minV = Math.min(...pts);
      const maxV = Math.max(...pts);
      const span = Math.max(maxV - minV, 0.001);

      const coords = pts.map((v, idx) => ({
        x: gx + (idx / (pts.length - 1)) * gw,
        y: gy + gh - ((v - minV) / span) * (gh - 40) - 20,
      }));

      // Area gradient under curve
      const areaGrad = ctx.createLinearGradient(0, gy, 0, gy + gh);
      areaGrad.addColorStop(0, glowColor);
      areaGrad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.beginPath();
      ctx.moveTo(coords[0].x, gy + gh);
      ctx.lineTo(coords[0].x, coords[0].y);
      for (let i = 1; i < coords.length; i++) {
        const prev = coords[i - 1];
        const curr = coords[i];
        const midX = (prev.x + curr.x) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, midX, (prev.y + curr.y) / 2);
        if (i === coords.length - 1) ctx.lineTo(curr.x, curr.y);
      }
      ctx.lineTo(coords[coords.length - 1].x, gy + gh);
      ctx.closePath();
      ctx.fillStyle = areaGrad;
      ctx.fill();

      // Glowing Stroke Line
      ctx.save();
      ctx.shadowColor = accent;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(coords[0].x, coords[0].y);
      for (let i = 1; i < coords.length; i++) {
        const prev = coords[i - 1];
        const curr = coords[i];
        const midX = (prev.x + curr.x) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, midX, (prev.y + curr.y) / 2);
        if (i === coords.length - 1) ctx.lineTo(curr.x, curr.y);
      }
      ctx.stroke();

      // Glowing Endpoint Dot
      const last = coords[coords.length - 1];
      ctx.beginPath();
      ctx.arc(last.x, last.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.restore();
    }

    // 11. Bottom Stats Bar with Hairline Dividers
    const barY = 738;
    ctx.strokeStyle = theme.divider;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(88, barY);
    ctx.lineTo(W - 88, barY);
    ctx.stroke();

    const colW = (W - 176) / 4;
    cardData.stats.forEach((st, idx) => {
      const cx = 88 + idx * colW;
      if (idx > 0) {
        ctx.strokeStyle = theme.divider;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 24, barY + 46);
        ctx.lineTo(cx - 24, barY + 150);
        ctx.stroke();
      }
      ctx.font = '600 22px "Geist Mono", "JetBrains Mono", Consolas, monospace';
      ctx.fillStyle = theme.labelColor;
      ctx.fillText(st.label, cx, barY + 68);

      ctx.font = '600 34px "Geist Mono", "JetBrains Mono", Consolas, monospace';
      ctx.fillStyle = theme.valueColor;
      const valStr =
        String(st.value).length > 15
          ? `${String(st.value).slice(0, 14)}…`
          : String(st.value);
      ctx.fillText(valStr, cx, barY + 126);
    });
  }, [cardData, brandName]);

  useEffect(() => {
    if (!open) return;
    renderCardToCanvas();
  }, [open, renderCardToCanvas]);

  if (!open) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = cardData.filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/png')
      );
      if (blob && navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([
          new window.ClipboardItem({ 'image/png': blob }),
        ]);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else {
        handleDownloadPng();
      }
    } catch {
      handleDownloadPng();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="flex-card-title"
      onClick={onClose}
      className="fixed inset-0 z-[var(--z-modal)] bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 font-mono"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92dvh] bg-[#171717] border border-[#2C2C2C] rounded-[10px] flex flex-col overflow-hidden shadow-[var(--shadow-modal)] animate-modal-enter"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#222222] bg-[#131313] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#12B67F]" />
            <div>
              <h2
                id="flex-card-title"
                className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]"
              >
                Flex Card Studio
              </h2>
              <p className="text-[11px] text-[#696969] mt-0.5">
                Generate a 2&times; Retina PNG profit card to share on Discord, X, or WhatsApp
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="iconMd"
            aria-label="Close Flex Card studio"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {/* Controls Row 1: Mode + Unit */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <SegmentedTabs
              tier="scope"
              ariaLabel="Flex card scope"
              value={mode}
              onChange={setMode}
              items={[
                { id: 'day', label: 'Selected Day' },
                { id: 'trade', label: 'Single Trade' },
                { id: 'month', label: 'Monthly Recap' },
              ]}
            />

            <SegmentedTabs
              tier="view"
              ariaLabel="Hero metric unit"
              value={hideDollars && heroUnit === 'usd' ? 'rr' : heroUnit}
              onChange={setHeroUnit}
              items={[
                { id: 'rr', label: 'RR' },
                { id: 'pct', label: '%' },
                ...(hideDollars ? [] : [{ id: 'usd', label: '$' }]),
              ]}
            />
          </div>

          {/* Single Trade Picker (when in Single Trade mode) */}
          {mode === 'trade' && tradePool.length > 0 && (
            <div className="w-full sm:w-80">
              <SelectMenu
                size="sm"
                prefixLabel="Trade"
                allowClear={false}
                searchable={false}
                value={pickedTradeId}
                options={tradePool.map((t) => ({
                  value: t.id,
                  label: `${t.asset} · ${formatDisplayDate(t.dateStart)} (${formatMetric(
                    getTradeMetricValue(t, 'rr', settings),
                    'rr',
                    2
                  )})`,
                }))}
                onChange={setPickedTradeId}
              />
            </div>
          )}

          {/* Live 16:10 Retina Canvas Preview */}
          <div className="w-full rounded-[10px] bg-[#080808] border border-[#222222] p-3 sm:p-5 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className="w-full max-w-[700px] aspect-[16/10] rounded-[12px] shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
            />
          </div>

          {/* Privacy Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="flex flex-wrap items-center gap-5">
              <ToggleSwitch
                id="flex-hide-usd"
                checked={hideDollars}
                onChange={setHideDollars}
                label="Hide $ Amount (Privacy)"
              />
              <ToggleSwitch
                id="flex-hide-acct"
                checked={hideAccount}
                onChange={setHideAccount}
                label="Hide Account Name"
              />
            </div>

            <span className="text-[11px] text-[#696969]">
              1600 &times; 1000 PNG
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#222222] bg-[#131313] flex flex-wrap items-center justify-end gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={copied ? Check : Copy}
            onClick={handleCopyImage}
          >
            {copied ? 'Copied Image!' : 'Copy Image'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Download}
            onClick={handleDownloadPng}
          >
            Download PNG
          </Button>
        </div>
      </div>
    </div>
  );
}
