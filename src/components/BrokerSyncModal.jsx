import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Plug,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { Button, FieldGroup, SegmentedTabs } from './ui/Primitives';
import SelectMenu from './ui/Select';

const WEBHOOK_URL = 'http://127.0.0.1:3456/api/sync/webhook';

export default function BrokerSyncModal({
  open,
  accounts = [],
  activeAccountId,
  onClose,
  onSynced,
}) {
  const [tab, setTab] = useState('mt5'); // 'mt5' | 'ctrader' | 'statement'
  const [targetAccountId, setTargetAccountId] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [importing, setImporting] = useState(false);
  const [resultMsg, setResultMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setResultMsg(null);
    setTargetAccountId(tab === 'statement' ? (activeAccountId && activeAccountId !== 'all' ? activeAccountId : accounts[0]?.id || 'acct-main') : 'auto');
  }, [open, activeAccountId, accounts]);

  if (!open) return null;

  const isAutoMode = targetAccountId === 'auto';
  const selectedAccount = isAutoMode
    ? null
    : accounts.find((a) => a.id === targetAccountId) || accounts[0] || null;

  const targetOptions =
    tab === 'statement'
      ? accounts.map((a) => ({ value: a.id, label: a.name }))
      : [
          { value: 'auto', label: 'Auto Detect' },
          ...accounts.map((a) => ({
            value: a.id,
            label: a.accountNumber ? `${a.name} (#${a.accountNumber})` : a.name,
          })),
        ];

  const copyText = (key, text) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const handleStatementFile = async (file) => {
    if (!file) return;
    setImporting(true);
    setErrorMsg('');
    setResultMsg(null);
    try {
      const content = await file.text();
      const res = await fetch('/api/sync/statement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: targetAccountId,
          filename: file.name,
          content,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not parse statement.');
      setResultMsg(
        `Imported ${data.imported} new trade(s)` +
          (data.skipped > 0 ? ` (${data.skipped} duplicate(s) skipped)` : '') +
          ` into ${selectedAccount?.name || 'Account'}.`
      );
      if (data.trades) onSynced?.(data.trades, data.imported);
    } catch (err) {
      setErrorMsg(err.message || 'Statement import failed.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="broker-sync-title"
      onClick={onClose}
      className="fixed inset-0 z-[var(--z-modal)] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 font-mono"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90dvh] bg-[#171717] border border-[#2C2C2C] rounded-[10px] flex flex-col overflow-hidden shadow-[var(--shadow-modal)] animate-modal-enter"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#222222] bg-[#131313] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <Plug className="w-4 h-4 text-[#12B67F]" />
            <div>
              <h2
                id="broker-sync-title"
                className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]"
              >
                Broker Auto-Sync (100% Free &amp; Local)
              </h2>
              <p className="text-[11px] text-[#696969] mt-0.5">
                Auto-sync MT5 &amp; cTrader directly to your PC, or import Exness statements — manual entry stays available anytime
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="iconMd"
            aria-label="Close broker sync modal"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {/* Target Account + Platform Switcher */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SegmentedTabs
              tier="scope"
              ariaLabel="Sync platform"
              value={tab}
              onChange={(next) => {
                setTab(next);
                setErrorMsg('');
                setResultMsg(null);
                if (next === 'statement' && targetAccountId === 'auto') {
                  setTargetAccountId(
                    activeAccountId && activeAccountId !== 'all'
                      ? activeAccountId
                      : accounts[0]?.id || 'acct-main'
                  );
                } else if (next !== 'statement' && !targetAccountId) {
                  setTargetAccountId('auto');
                }
              }}
              items={[
                { id: 'mt5', label: 'MT5 Auto-Sync' },
                { id: 'ctrader', label: 'cTrader Auto-Sync' },
                { id: 'statement', label: 'Exness / Statement' },
              ]}
            />

            <div className="w-60">
              <FieldGroup label="Target Account" htmlFor="sync-target-acct">
                <SelectMenu
                  id="sync-target-acct"
                  size="sm"
                  allowClear={false}
                  searchable={false}
                  value={targetAccountId}
                  options={targetOptions}
                  onChange={setTargetAccountId}
                />
              </FieldGroup>
            </div>
          </div>

          {tab === 'mt5' && (
            <div className="bg-[#131313] border border-[#222222] rounded-[8px] p-4 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-[#F5F5F5]">
                    MetaTrader 5 Native Expert Advisor (Works with Exness MT5 &amp; Prop Firms)
                  </h3>
                  <p className="text-[11px] text-[#7A7A7A] mt-0.5">
                    Auto-syncs every closed trade in real time + backfills last 30 days with zero duplicates.
                  </p>
                </div>

                <a
                  href={`/api/sync/download/mt5?accountId=${encodeURIComponent(
                    targetAccountId
                  )}`}
                  download
                  className="h-8 px-3 rounded-[6px] bg-[#E5E5E5] hover:bg-[#FFFFFF] text-[#0A0A0A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <Download className="w-3.5 h-3.5 stroke-[2]" />
                  <span>Download TradeJournalSync.mq5</span>
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                <CopyBox
                  label="Local Webhook URL (Allow in MT5)"
                  value="http://127.0.0.1:3456"
                  copied={copiedKey === 'mt5-url'}
                  onCopy={() => copyText('mt5-url', 'http://127.0.0.1:3456')}
                />
                <CopyBox
                  label={isAutoMode ? 'Account Routing Mode' : 'Baked-in Account ID'}
                  value={isAutoMode ? 'auto (creates per MT5 Login #)' : targetAccountId}
                  copied={copiedKey === 'mt5-acct'}
                  onCopy={() => copyText('mt5-acct', targetAccountId)}
                />
              </div>

              <ol className="text-xs text-[#CFCFCF] flex flex-col gap-2 list-decimal list-inside bg-[#171717] border border-[#222222] rounded-[6px] p-3.5 leading-relaxed">
                <li>
                  In MT5, go to <strong className="text-[#F5F5F5]">Tools &rarr; Options &rarr; Expert Advisors</strong>, check{' '}
                  <strong className="text-[#F5F5F5]">Allow WebRequest for listed URL</strong>, and add{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#222222] text-[#5BB2C9]">
                    http://127.0.0.1:3456
                  </code>.
                </li>
                <li>
                  Click <strong className="text-[#F5F5F5]">File &rarr; Open Data Folder</strong>, paste{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#222222]">TradeJournalSync.mq5</code> into{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#222222]">MQL5/Experts/</code>, and double-click it to compile (F7).
                </li>
                <li>
                  Drag <strong className="text-[#F5F5F5]">TradeJournalSync</strong> onto any 1 chart with Algo Trading ON. Every closed trade will appear here automatically!
                </li>
              </ol>
            </div>
          )}

          {tab === 'ctrader' && (
            <div className="bg-[#131313] border border-[#222222] rounded-[8px] p-4 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-[#F5F5F5]">
                    cTrader Desktop Native cBot (C#)
                  </h3>
                  <p className="text-[11px] text-[#7A7A7A] mt-0.5">
                    Listens to <code className="text-[#CFCFCF]">Positions.Closed</code> and syncs directly to your local SQLite journal.
                  </p>
                </div>

                <a
                  href={`/api/sync/download/ctrader?accountId=${encodeURIComponent(
                    targetAccountId
                  )}`}
                  download
                  className="h-8 px-3 rounded-[6px] bg-[#E5E5E5] hover:bg-[#FFFFFF] text-[#0A0A0A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <Download className="w-3.5 h-3.5 stroke-[2]" />
                  <span>Download TradeJournalSync.cs</span>
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                <CopyBox
                  label="Local Webhook URL"
                  value={WEBHOOK_URL}
                  copied={copiedKey === 'ct-url'}
                  onCopy={() => copyText('ct-url', WEBHOOK_URL)}
                />
                <CopyBox
                  label={isAutoMode ? 'Account Routing Mode' : 'Baked-in Account ID'}
                  value={isAutoMode ? 'auto (creates per Login #)' : targetAccountId}
                  copied={copiedKey === 'ct-acct'}
                  onCopy={() => copyText('ct-acct', targetAccountId)}
                />
              </div>

              <ol className="text-xs text-[#CFCFCF] flex flex-col gap-2 list-decimal list-inside bg-[#171717] border border-[#222222] rounded-[6px] p-3.5 leading-relaxed">
                <li>
                  Open <strong className="text-[#F5F5F5]">cTrader Desktop &rarr; Automate &rarr; New cBot</strong> and name it{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#222222]">TradeJournalSync</code>.
                </li>
                <li>
                  Paste the contents of the downloaded <code className="px-1.5 py-0.5 rounded bg-[#222222]">TradeJournalSync.cs</code> file and click <strong className="text-[#F5F5F5]">Build</strong>.
                </li>
                <li>
                  Add one instance to any symbol chart and press <strong className="text-[#F5F5F5]">Play</strong> — past 30 days + all future closes sync automatically.
                </li>
              </ol>
            </div>
          )}

          {tab === 'statement' && (
            <div className="bg-[#131313] border border-[#222222] rounded-[8px] p-4 flex flex-col gap-3.5">
              <div>
                <h3 className="text-xs font-semibold text-[#F5F5F5]">
                  Exness Terminal, MT5/MT4 &amp; cTrader Statement Importer
                </h3>
                <p className="text-[11px] text-[#7A7A7A] mt-0.5">
                  Export your Trade History (<code className="text-[#CFCFCF]">.csv</code> or <code className="text-[#CFCFCF]">.html</code>) from Exness Personal Area, MT5, or cTrader and drop it below. Duplicate ticket IDs are automatically skipped.
                </p>
              </div>

              {errorMsg && (
                <div className="px-3 py-2 rounded-[5px] bg-[#281414] border border-[#3D1F1F] text-[#E86D69] text-xs">
                  {errorMsg}
                </div>
              )}

              {resultMsg && (
                <div className="px-3 py-2 rounded-[5px] bg-[#061E16] border border-[#183028] text-[#12B67F] text-xs flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{resultMsg}</span>
                </div>
              )}

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files?.[0]) {
                    handleStatementFile(e.dataTransfer.files[0]);
                  }
                }}
                onClick={() => fileRef.current?.click()}
                className={`border border-dashed rounded-[8px] p-7 text-center cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-[#E5E5E5] bg-[#1E1E1E]'
                    : 'border-[#2E2E2E] hover:border-[#4A4A4A] bg-[#171717]'
                }`}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.html,.htm,.txt"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleStatementFile(e.target.files[0]);
                    e.target.value = '';
                  }}
                />
                {importing ? (
                  <RefreshCw className="w-5 h-5 text-[#5BB2C9] mx-auto mb-2 animate-spin" />
                ) : (
                  <Upload className="w-5 h-5 text-[#8A8A8A] mx-auto mb-2" />
                )}
                <p className="text-xs text-[#F5F5F5]">
                  {importing
                    ? 'Parsing broker statement...'
                    : 'Drop Exness CSV, cTrader CSV, or MT5 HTML/CSV statement here'}
                </p>
                <p className="text-[11px] text-[#696969] mt-1">
                  Auto-detects Symbol, Side, Net $, P&amp;L %, RR &amp; ICT Session
                </p>
              </div>

              <div className="flex items-start gap-2 text-[11px] text-[#7A7A7A] bg-[#171717] border border-[#222222] rounded-[6px] p-3">
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#5BB2C9] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#CFCFCF]">Pro Tip for Exness Web Terminal:</strong> Your Exness Web Terminal account is backed by MT5 — if you keep MT5 Desktop open in the background with our MT5 EA attached, even trades placed on Exness Web or Mobile sync automatically in real time!
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#222222] bg-[#131313] flex items-center justify-between gap-2 text-[11px] text-[#696969] shrink-0">
          <span>Auto-synced trades are flagged "Needs Review" so you can add ICT tags &amp; charts</span>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}

function CopyBox({ label, value, copied, onCopy }) {
  return (
    <div className="bg-[#171717] border border-[#242424] rounded-[6px] px-3 py-2 flex items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="text-[10px] uppercase tracking-wider text-[#696969]">{label}</div>
        <div className="text-xs text-[#E5E5E5] truncate mt-0.5">{value}</div>
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="p-1.5 rounded-[4px] bg-[#222222] hover:bg-[#2E2E2E] text-[#CFCFCF] cursor-pointer shrink-0"
        title="Copy"
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-[#12B67F]" />
        ) : (
          <Copy className="w-3.5 h-3.5" />
        )}
      </button>
    </div>
  );
}
