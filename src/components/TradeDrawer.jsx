import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Image as ImageIcon,
  Minus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Button, FieldGroup, Input, Textarea } from './ui/Primitives';
import SelectMenu from './ui/Select';
import { DEFAULT_UNIT_SETTINGS } from '../utils/analytics';

const QUICK_TICKERS = ['XAUUSD', 'NQ1!', 'ES1!', 'EURUSD', 'GBPUSD', 'BTCUSD'];

function emptyDraft(defaults = {}) {
  return {
    accountId: defaults.accountId ?? 'acct-main',
    asset: defaults.asset ?? 'XAUUSD',
    dateStart: defaults.dateStart ?? new Date().toISOString().slice(0, 10),
    dateEnd: defaults.dateEnd ?? '',
    result: defaults.result ?? '',
    position: defaults.position ?? '',
    targetRR: defaults.targetRR ?? '',
    rrAchieved: defaults.rrAchieved ?? '',
    riskPercent: defaults.riskPercent ?? '',
    pnlPercent: defaults.pnlPercent ?? '',
    pnlDollars: defaults.pnlDollars ?? '',
    narrative: defaults.narrative ?? '',
    session: defaults.session ?? '',
    sessionProfile: defaults.sessionProfile ?? '',
    entryModel: defaults.entryModel ?? '',
    tradeType: defaults.tradeType ?? '',
    news: defaults.news ?? '',
    weeklyProfile: defaults.weeklyProfile ?? '',
    emotions: defaults.emotions ?? '',
    screenshots: Array.isArray(defaults.screenshots) ? defaults.screenshots : [],
    remarks: defaults.remarks ?? '',
    location: defaults.location ?? '',
    keyTakeAway: defaults.keyTakeAway ?? '',
    notes: defaults.notes ?? '',
  };
}

export default function TradeDrawer({
  open,
  trade,
  defaults,
  existingAssets,
  selectOptions,
  accounts = [],
  settings = DEFAULT_UNIT_SETTINGS,
  onClose,
  onSave,
  onDelete,
  onAddCustomOption,
  onDeleteCustomOption,
  onOpenLightbox,
  onAskAladin,
}) {
  const [form, setForm] = useState(() => emptyDraft());
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [showOptional, setShowOptional] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setSubmitError('');
    setFieldErrors({});
    setShowOptional(false);
    if (trade) {
      setForm({
        accountId: trade.accountId ?? accounts[0]?.id ?? 'acct-main',
        asset: trade.asset ?? '',
        dateStart: trade.dateStart ?? new Date().toISOString().slice(0, 10),
        dateEnd: trade.dateEnd ?? '',
        result: trade.result ?? '',
        position: trade.position ?? '',
        targetRR: trade.targetRR ?? '',
        rrAchieved: trade.rrAchieved ?? '',
        riskPercent: trade.riskPercent ?? '',
        pnlPercent: trade.pnlPercent ?? '',
        pnlDollars: trade.pnlDollars ?? '',
        narrative: trade.narrative ?? '',
        session: trade.session ?? '',
        sessionProfile: trade.sessionProfile ?? '',
        entryModel: trade.entryModel ?? '',
        tradeType: trade.tradeType ?? '',
        news: trade.news ?? '',
        weeklyProfile: trade.weeklyProfile ?? '',
        emotions: trade.emotions ?? '',
        screenshots: Array.isArray(trade.screenshots) ? trade.screenshots : [],
        remarks: trade.remarks ?? '',
        location: trade.location ?? '',
        keyTakeAway: trade.keyTakeAway ?? '',
        notes: trade.notes ?? '',
      });
    } else {
      setForm(emptyDraft(defaults));
    }
  }, [open, trade, defaults]);

  useEffect(() => {
    if (!open) return;
    const handlePaste = async (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) await uploadFiles([file]);
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [open]);

  if (!open) return null;

  const setField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const validateForm = () => {
    const errs = {};
    if (!form.asset || !form.asset.trim()) {
      errs.asset = 'Instrument symbol is required.';
    }
    if (!form.dateStart) {
      errs.dateStart = 'Execution date is required.';
    }
    if (form.dateStart && form.dateEnd && form.dateEnd < form.dateStart) {
      errs.dateEnd = 'Exit date cannot precede entry date.';
    }
    if (
      form.targetRR !== '' &&
      form.targetRR !== null &&
      Number.isNaN(Number(form.targetRR))
    ) {
      errs.targetRR = 'Enter a valid numeric R-multiple.';
    }
    if (
      form.rrAchieved !== '' &&
      form.rrAchieved !== null &&
      Number.isNaN(Number(form.rrAchieved))
    ) {
      errs.rrAchieved = 'Enter a valid numeric R-multiple.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const uploadFiles = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setSubmitError('');
    try {
      const fd = new FormData();
      for (const f of fileList) fd.append('files', f);
      const res = await fetch('/api/screenshots', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Screenshot upload failed');
      setForm((prev) => ({
        ...prev,
        screenshots: [...prev.screenshots, ...(data.screenshots || [])],
      }));
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const removeScreenshot = (id) => {
    setForm((prev) => ({
      ...prev,
      screenshots: prev.screenshots.filter((s) => s.id !== id),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setSaving(true);
    setSubmitError('');
    try {
      await onSave({
        ...(trade || {}),
        ...form,
        asset: form.asset.trim().toUpperCase(),
        needsReview: false,
      });
      onClose();
    } catch (err) {
      setSubmitError(err.message || 'Unable to save trade execution.');
    } finally {
      setSaving(false);
    }
  };

  const quickAssetChips = Array.from(
    new Set([...(existingAssets || []), ...QUICK_TICKERS])
  ).slice(0, 7);

  const optionalFilledCount = [
    form.dateEnd,
    form.sessionProfile,
    form.tradeType,
    form.weeklyProfile,
    form.news,
    form.location,
    form.remarks,
    form.notes,
  ].filter(Boolean).length;

  // Live auto-calc previews using the selected account's size & default risk
  const selectedAcct =
    accounts.find((a) => a.id === form.accountId) ||
    (form.accountId && settings?.accountsById?.[form.accountId]) ||
    null;
  const effRisk =
    form.riskPercent !== '' && Number.isFinite(Number(form.riskPercent))
      ? Number(form.riskPercent)
      : Number(selectedAcct?.defaultRiskPercent ?? settings?.defaultRiskPercent ?? 1);
  const acctSize = Number(selectedAcct?.accountSize ?? settings?.accountSize ?? 10000);
  const rrNum =
    form.rrAchieved !== '' && Number.isFinite(Number(form.rrAchieved))
      ? Number(form.rrAchieved)
      : null;
  const autoPct = rrNum !== null ? rrNum * effRisk : null;
  const effPct =
    form.pnlPercent !== '' && Number.isFinite(Number(form.pnlPercent))
      ? Number(form.pnlPercent)
      : autoPct;
  const autoUsd = effPct !== null ? acctSize * (effPct / 100) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trade-drawer-title"
      onClick={onClose}
      className="fixed inset-0 z-[var(--z-drawer)] flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[90dvh] bg-[#171717] border border-[#2C2C2C] rounded-[10px] flex flex-col overflow-hidden shadow-[var(--shadow-modal)] animate-modal-enter"
      >
        {/* Top Floating Modal Header */}
        <div className="px-5 py-3.5 border-b border-[#222222] bg-[#131313] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2
              id="trade-drawer-title"
              className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]"
            >
              {trade ? `Edit Trade · ${trade.asset}` : 'Log New Trade'}
            </h2>
            <p className="text-[11px] text-[#696969] mt-0.5">
              Core ICT execution parameters, chart paste &amp; post-trade review
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {trade && onAskAladin && (
              <button
                type="button"
                onClick={() => {
                  onAskAladin({
                    trade,
                    topic: 'review',
                    label: `Review Trade · ${trade.asset}`,
                    prompt: `Critique my attached trade execution (${trade.asset}) in detail. Review the chart screenshot (if attached), Target RR vs Achieved RR, Narrative, Entry Model, Session, Emotions, and Key Take-Away. Give me clear strengths, mistakes, and 2 actionable refinements.`,
                  });
                }}
                title="Inspect this trade & screenshot with ALADIN AI"
                className="h-8 px-2.5 rounded-[6px] bg-[#14232C] hover:bg-[#1B303C] border border-[#2A4B5E] text-[11px] font-medium text-[#8FE0F4] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#5BB2C9]" />
                <span>Ask ALADIN</span>
              </button>
            )}
            {trade && (
              <Button
                variant="dangerGhost"
                size="iconMd"
                aria-label="Delete trade"
                title="Delete trade"
                onClick={() => {
                  onDelete(trade);
                  onClose();
                }}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="iconMd"
              aria-label="Close modal"
              title="Close (Esc)"
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Wide 2-Column Scrollable Body */}
        <form
          id="trade-execution-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 flex flex-col gap-4"
        >
          {submitError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-[6px] bg-[#281414] border border-[#3D1F1F] text-[#E86D69] text-xs"
            >
              {submitError}
            </div>
          )}

          {/* Read-only Broker Telemetry Bar (only shown for auto-synced broker trades) */}
          {trade?.brokerTicketId && (
            <div className="px-3.5 py-2 rounded-[6px] bg-[#131313] border border-[#262626] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8A8A8A]">
              <span className="inline-flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#12B67F]" />
                <span className="text-[#CFCFCF] font-medium">
                  Synced · {trade.brokerTicketId}
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {trade.openTime && trade.closeTime && (() => {
                  const s = new Date(trade.openTime);
                  const e = new Date(trade.closeTime);
                  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) return null;
                  const mins = Math.round((e - s) / 60000);
                  const dur =
                    mins < 60
                      ? `${mins}m`
                      : `${Math.floor(mins / 60)}h ${mins % 60}m`;
                  return <span>Hold: {dur}</span>;
                })()}
                {trade.volume !== null && <span>Lots: {trade.volume}</span>}
                {trade.entryPrice !== null && trade.exitPrice !== null && (
                  <span>
                    {trade.entryPrice} &rarr; {trade.exitPrice}
                  </span>
                )}
                {trade.slPrice !== null && trade.slPrice > 0 && (
                  <span>Init SL: {trade.slPrice}</span>
                )}
                {trade.commission !== null &&
                  trade.commission !== undefined &&
                  Math.abs(Number(trade.commission)) > 0.001 && (
                    <span className="text-[#E86D69]">
                      Comm: {Number(trade.commission) > 0 ? '+' : ''}$
                      {Number(trade.commission).toFixed(2)}
                    </span>
                  )}
                {trade.swap !== null &&
                  trade.swap !== undefined &&
                  Math.abs(Number(trade.swap)) > 0.001 && (
                    <span
                      className={
                        Number(trade.swap) < 0 ? 'text-[#E86D69]' : 'text-[#12B67F]'
                      }
                    >
                      Swap: {Number(trade.swap) > 0 ? '+' : ''}$
                      {Number(trade.swap).toFixed(2)}
                    </span>
                  )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* LEFT COLUMN (7/12): Execution, Risk & ICT Setup */}
            <section className="lg:col-span-7 bg-[#131313] border border-[#222222] rounded-[8px] p-4 flex flex-col gap-3.5">
              <div className="text-[10.5px] uppercase tracking-wider text-[#696969]">
                Execution, Risk &amp; Setup
              </div>

              <div
                className={`grid grid-cols-1 ${
                  accounts.length > 1 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                } gap-3.5`}
              >
                {accounts.length > 1 && (
                  <FieldGroup label="Account" htmlFor="sel-account">
                    <SelectMenu
                      id="sel-account"
                      size="md"
                      allowClear={false}
                      searchable={false}
                      value={form.accountId}
                      options={accounts.map((a) => ({
                        value: a.id,
                        label: a.name,
                      }))}
                      onChange={(v) => setField('accountId', v)}
                    />
                  </FieldGroup>
                )}

                <FieldGroup
                  label="Asset"
                  htmlFor="field-asset"
                  required
                  error={fieldErrors.asset}
                >
                  <Input
                    id="field-asset"
                    type="text"
                    value={form.asset}
                    error={Boolean(fieldErrors.asset)}
                    onChange={(e) => setField('asset', e.target.value.toUpperCase())}
                    placeholder="e.g. XAUUSD, NQ1!"
                    className="font-semibold uppercase"
                  />
                </FieldGroup>

                <FieldGroup
                  label="Date"
                  htmlFor="field-date-start"
                  required
                  error={fieldErrors.dateStart}
                >
                  <Input
                    id="field-date-start"
                    type="date"
                    value={form.dateStart}
                    error={Boolean(fieldErrors.dateStart)}
                    onChange={(e) => setField('dateStart', e.target.value)}
                  />
                </FieldGroup>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 -mt-1">
                {quickAssetChips.map((sym) => {
                  const active = form.asset.trim().toUpperCase() === sym;
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setField('asset', sym)}
                      className={`px-2 py-0.5 rounded-[4px] text-[10.5px] border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E5E5E5] border-[#E5E5E5] text-[#0A0A0A] font-semibold'
                          : 'bg-[#202020] border-[#2C2C2C] text-[#A1A1AA] hover:text-[#F5F5F5]'
                      }`}
                    >
                      {sym}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <FieldGroup label="Side">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={form.position === 'Long'}
                      onClick={() =>
                        setField('position', form.position === 'Long' ? '' : 'Long')
                      }
                      className={`h-8.5 rounded-[6px] border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        form.position === 'Long'
                          ? 'bg-[#061E16] border-[#12B67F]/60 text-[#12B67F]'
                          : 'bg-[#171717] border-[#262626] text-[#7A7A7A] hover:text-[#F5F5F5]'
                      }`}
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      <span>LONG</span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={form.position === 'Short'}
                      onClick={() =>
                        setField('position', form.position === 'Short' ? '' : 'Short')
                      }
                      className={`h-8.5 rounded-[6px] border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        form.position === 'Short'
                          ? 'bg-[#281414] border-[#E86D69]/60 text-[#E86D69]'
                          : 'bg-[#171717] border-[#262626] text-[#7A7A7A] hover:text-[#F5F5F5]'
                      }`}
                    >
                      <ArrowDownRight className="w-3.5 h-3.5" />
                      <span>SHORT</span>
                    </button>
                  </div>
                </FieldGroup>

                <FieldGroup label="Result">
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      {
                        name: 'W',
                        label: 'Win',
                        icon: Check,
                        activeClass: 'bg-[#061E16] border-[#12B67F]/60 text-[#12B67F]',
                      },
                      {
                        name: 'L',
                        label: 'Loss',
                        icon: X,
                        activeClass: 'bg-[#281414] border-[#E86D69]/60 text-[#E86D69]',
                      },
                      {
                        name: 'BE',
                        label: 'BE',
                        icon: Minus,
                        activeClass: 'bg-[#262626] border-[#525252] text-[#F5F5F5]',
                      },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const active = form.result === opt.name;
                      return (
                        <button
                          key={opt.name}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setField('result', active ? '' : opt.name)}
                          className={`h-8.5 rounded-[6px] border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                            active
                              ? opt.activeClass
                              : 'bg-[#171717] border-[#262626] text-[#7A7A7A] hover:text-[#F5F5F5]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 stroke-[2.3]" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </FieldGroup>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <FieldGroup
                  label="Target RR"
                  htmlFor="field-target-rr"
                  error={fieldErrors.targetRR}
                >
                  <Input
                    id="field-target-rr"
                    type="number"
                    step="any"
                    value={form.targetRR}
                    error={Boolean(fieldErrors.targetRR)}
                    onChange={(e) => setField('targetRR', e.target.value)}
                    placeholder="Planned (e.g. 3.0)"
                  />
                </FieldGroup>

                <FieldGroup
                  label="RR Achieved"
                  htmlFor="field-rr-achieved"
                  error={fieldErrors.rrAchieved}
                >
                  <Input
                    id="field-rr-achieved"
                    type="number"
                    step="any"
                    value={form.rrAchieved}
                    error={Boolean(fieldErrors.rrAchieved)}
                    onChange={(e) => setField('rrAchieved', e.target.value)}
                    placeholder="Realized (e.g. 4.5 or -1)"
                  />
                </FieldGroup>
              </div>

              {/* Flexible Risk %, P&L %, and Profit ($) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FieldGroup label="Risk %" htmlFor="field-risk-pct" optional>
                  <Input
                    id="field-risk-pct"
                    type="number"
                    step="any"
                    value={form.riskPercent}
                    onChange={(e) => setField('riskPercent', e.target.value)}
                    placeholder={`Auto (${effRisk}%)`}
                  />
                </FieldGroup>

                <FieldGroup label="P&L %" htmlFor="field-pnl-pct" optional>
                  <Input
                    id="field-pnl-pct"
                    type="number"
                    step="any"
                    value={form.pnlPercent}
                    onChange={(e) => setField('pnlPercent', e.target.value)}
                    placeholder={
                      autoPct !== null
                        ? `Auto (${autoPct > 0 ? '+' : ''}${autoPct.toFixed(2)}%)`
                        : 'Manual %'
                    }
                  />
                </FieldGroup>

                <FieldGroup label="Profit ($)" htmlFor="field-pnl-usd" optional>
                  <Input
                    id="field-pnl-usd"
                    type="number"
                    step="any"
                    value={form.pnlDollars}
                    onChange={(e) => setField('pnlDollars', e.target.value)}
                    placeholder={
                      autoUsd !== null
                        ? `Auto (${autoUsd > 0 ? '+' : autoUsd < 0 ? '-' : ''}$${Math.abs(
                            autoUsd
                          ).toLocaleString('en-US', { maximumFractionDigits: 0 })})`
                        : 'Manual $'
                    }
                  />
                </FieldGroup>
              </div>

              {/* Core ICT Tags: Narrative, Entry Model, Session */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <FieldGroup label="Narrative" htmlFor="sel-narrative">
                  <SelectMenu
                    id="sel-narrative"
                    size="md"
                    value={form.narrative}
                    options={selectOptions?.Narrative || []}
                    placeholder="Type or select..."
                    onChange={(v) => setField('narrative', v)}
                    onCreateOption={(name) => onAddCustomOption('Narrative', name)}
                    onDeleteOption={(name) => onDeleteCustomOption?.('Narrative', name)}
                  />
                </FieldGroup>

                <FieldGroup label="Entry Model" htmlFor="sel-entry-model">
                  <SelectMenu
                    id="sel-entry-model"
                    size="md"
                    value={form.entryModel}
                    options={selectOptions?.['Entry Model'] || []}
                    placeholder="Type or select..."
                    onChange={(v) => setField('entryModel', v)}
                    onCreateOption={(name) => onAddCustomOption('Entry Model', name)}
                    onDeleteOption={(name) =>
                      onDeleteCustomOption?.('Entry Model', name)
                    }
                  />
                </FieldGroup>

                <FieldGroup label="Session" htmlFor="sel-session">
                  <SelectMenu
                    id="sel-session"
                    size="md"
                    value={form.session}
                    options={selectOptions?.Session || []}
                    placeholder="Select..."
                    onChange={(v) => setField('session', v)}
                    onCreateOption={(name) => onAddCustomOption('Session', name)}
                    onDeleteOption={(name) => onDeleteCustomOption?.('Session', name)}
                  />
                </FieldGroup>
              </div>
            </section>

            {/* RIGHT COLUMN (5/12): Charts, Emotions & Key Take-Away */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              {/* Chart Screenshots */}
              <section className="bg-[#131313] border border-[#222222] rounded-[8px] p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] uppercase tracking-wider text-[#696969]">
                    Chart Screenshots
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] text-[#CFCFCF] bg-[#222222] border border-[#303030] px-2 py-0.5 rounded-[4px]">
                    <ClipboardPaste className="w-3 h-3" />
                    <span>Ctrl+V Paste</span>
                  </span>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    if (e.dataTransfer.files?.length) uploadFiles(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border border-dashed rounded-[6px] p-4 text-center cursor-pointer transition-colors ${
                    dragActive
                      ? 'border-[#E5E5E5] bg-[#1E1E1E]'
                      : 'border-[#2E2E2E] hover:border-[#484848] bg-[#171717]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) uploadFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <Upload className="w-4 h-4 text-[#8A8A8A] mx-auto mb-1.5" />
                  <p className="text-xs text-[#E5E5E5]">
                    {uploading
                      ? 'Saving chart image(s)...'
                      : 'Upload, drag & drop, or press Ctrl+V'}
                  </p>
                </div>

                {form.screenshots.length > 0 && (
                  <div className="grid grid-cols-2 gap-2.5">
                    {form.screenshots.map((shot, idx) => (
                      <div
                        key={shot.id || shot.url}
                        className="relative group rounded-[6px] border border-[#282828] overflow-hidden bg-[#171717]"
                      >
                        <img
                          src={shot.url}
                          alt={shot.name || `${form.asset || 'Trade'} chart ${idx + 1}`}
                          onClick={() =>
                            onOpenLightbox(form.screenshots, idx, form.asset || 'Trade')
                          }
                          className="w-full h-22 object-cover cursor-zoom-in hover:opacity-90 transition-opacity"
                        />
                        <button
                          type="button"
                          aria-label="Remove screenshot"
                          onClick={() => removeScreenshot(shot.id)}
                          className="absolute top-1.5 right-1.5 p-1 rounded-[4px] bg-black/80 text-[#D4D4D4] hover:text-[#E86D69] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <div className="px-2 py-1 text-[10px] text-[#8A8A8A] truncate flex items-center gap-1">
                          <ImageIcon className="w-3 h-3 shrink-0" />
                          <span className="truncate">{shot.name || shot.filename}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Psychology & Key Take-Away */}
              <section className="bg-[#131313] border border-[#222222] rounded-[8px] p-4 flex flex-col gap-3.5">
                <div className="text-[10.5px] uppercase tracking-wider text-[#696969]">
                  Psychology &amp; Review
                </div>

                <FieldGroup label="Emotions" htmlFor="field-emotions">
                  <Input
                    id="field-emotions"
                    type="text"
                    value={form.emotions}
                    onChange={(e) => setField('emotions', e.target.value)}
                    placeholder="Calm execution, waited for sweep, FOMO..."
                  />
                </FieldGroup>

                <FieldGroup label="Key Take-Away" htmlFor="field-takeaway">
                  <Textarea
                    id="field-takeaway"
                    rows={4}
                    value={form.keyTakeAway}
                    onChange={(e) => setField('keyTakeAway', e.target.value)}
                    placeholder="Main repeatable lesson from this trade..."
                  />
                </FieldGroup>
              </section>
            </div>
          </div>

          {/* Full-Width Collapsible Optional Details (Closed by default, opens on trigger) */}
          <section className="bg-[#131313] border border-[#222222] rounded-[8px] overflow-hidden">
            <button
              type="button"
              aria-expanded={showOptional}
              onClick={() => setShowOptional((s) => !s)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs text-[#8A8A8A] hover:text-[#F5F5F5] hover:bg-[#191919] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                {showOptional ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
                <span>More Details (Optional)</span>
              </span>
              {optionalFilledCount > 0 && (
                <span className="text-[10.5px] px-1.5 py-0.5 rounded-[4px] bg-[#222222] text-[#CFCFCF]">
                  {optionalFilledCount} filled
                </span>
              )}
            </button>

            {showOptional && (
              <div className="p-4 pt-3 border-t border-[#202020] flex flex-col gap-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <FieldGroup
                    label="Exit Date"
                    htmlFor="field-date-end"
                    error={fieldErrors.dateEnd}
                  >
                    <Input
                      id="field-date-end"
                      type="date"
                      value={form.dateEnd || ''}
                      error={Boolean(fieldErrors.dateEnd)}
                      onChange={(e) => setField('dateEnd', e.target.value)}
                    />
                  </FieldGroup>

                  <FieldGroup label="Session Profile" htmlFor="sel-session-profile">
                    <SelectMenu
                      id="sel-session-profile"
                      size="md"
                      value={form.sessionProfile}
                      options={selectOptions?.['Session Profile'] || []}
                      placeholder="Select..."
                      onChange={(v) => setField('sessionProfile', v)}
                      onCreateOption={(name) =>
                        onAddCustomOption('Session Profile', name)
                      }
                      onDeleteOption={(name) =>
                        onDeleteCustomOption?.('Session Profile', name)
                      }
                    />
                  </FieldGroup>

                  <FieldGroup label="Trade Type" htmlFor="sel-trade-type">
                    <SelectMenu
                      id="sel-trade-type"
                      size="md"
                      value={form.tradeType}
                      options={selectOptions?.['Trade Type'] || []}
                      placeholder="Select..."
                      onChange={(v) => setField('tradeType', v)}
                      onCreateOption={(name) => onAddCustomOption('Trade Type', name)}
                      onDeleteOption={(name) =>
                        onDeleteCustomOption?.('Trade Type', name)
                      }
                    />
                  </FieldGroup>

                  <FieldGroup label="Weekly Profile" htmlFor="sel-weekly-profile">
                    <SelectMenu
                      id="sel-weekly-profile"
                      size="md"
                      value={form.weeklyProfile}
                      options={selectOptions?.['Weekly Profile'] || []}
                      placeholder="Type or select..."
                      onChange={(v) => setField('weeklyProfile', v)}
                      onCreateOption={(name) =>
                        onAddCustomOption('Weekly Profile', name)
                      }
                      onDeleteOption={(name) =>
                        onDeleteCustomOption?.('Weekly Profile', name)
                      }
                    />
                  </FieldGroup>

                  <FieldGroup label="News Catalyst" htmlFor="sel-news">
                    <SelectMenu
                      id="sel-news"
                      size="md"
                      value={form.news}
                      options={selectOptions?.News || []}
                      placeholder="Type or select..."
                      onChange={(v) => setField('news', v)}
                      onCreateOption={(name) => onAddCustomOption('News', name)}
                      onDeleteOption={(name) => onDeleteCustomOption?.('News', name)}
                    />
                  </FieldGroup>

                  <FieldGroup label="Location" htmlFor="sel-location">
                    <SelectMenu
                      id="sel-location"
                      size="md"
                      value={form.location}
                      options={selectOptions?.Location || []}
                      placeholder="Type or select..."
                      onChange={(v) => setField('location', v)}
                      onCreateOption={(name) => onAddCustomOption('Location', name)}
                      onDeleteOption={(name) =>
                        onDeleteCustomOption?.('Location', name)
                      }
                    />
                  </FieldGroup>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  <FieldGroup label="Remarks" htmlFor="field-remarks">
                    <Textarea
                      id="field-remarks"
                      rows={2}
                      value={form.remarks}
                      onChange={(e) => setField('remarks', e.target.value)}
                      placeholder="Partials, stop management, liquidity draw..."
                    />
                  </FieldGroup>

                  <FieldGroup label="Detailed Notes" htmlFor="field-notes">
                    <Textarea
                      id="field-notes"
                      rows={2}
                      value={form.notes}
                      onChange={(e) => setField('notes', e.target.value)}
                      placeholder="HTF -> LTF thesis, SMT notes, TradingView links..."
                    />
                  </FieldGroup>
                </div>
              </div>
            )}
          </section>
        </form>

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 border-t border-[#222222] bg-[#131313] flex items-center justify-end gap-2 shrink-0">
          <Button variant="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="trade-execution-form"
            variant="primary"
            size="md"
            icon={Save}
            loading={saving}
          >
            {trade ? 'Save Changes' : 'Log Trade'}
          </Button>
        </div>
      </div>
    </div>
  );
}
