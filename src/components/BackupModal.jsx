import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Upload,
  X,
} from 'lucide-react';
import { Button } from './ui/Primitives';

export default function BackupModal({ open, storage, tradesCount, onClose, onImported }) {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  if (!open) return null;

  const handleImportFile = async (file) => {
    if (!file) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const content = await file.text();
      const isCsv = file.name.toLowerCase().endsWith('.csv');
      const format = isCsv ? 'csv' : 'json';

      const res = await fetch('/api/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format, content }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import failed');
      setStatus(`Imported ${data.importedCount} trade record(s).`);
      onImported(data.trades, data.importedCount);
    } catch (err) {
      setError(err.message || 'Could not parse the selected backup file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-[var(--z-modal)] bg-[var(--bg-overlay)] backdrop-blur-xs flex items-center justify-center p-4 font-mono"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#171717] border border-[#2C2C2C] rounded-[8px] shadow-[var(--shadow-modal)] overflow-hidden animate-modal-enter"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#222222] bg-[#131313]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[6px] bg-[#222222] border border-[#303030] flex items-center justify-center text-[#5BB2C9]">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="backup-modal-title"
                className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]"
              >
                Manage Data · SQLite &amp; CSV
              </h3>
              <p className="text-[11px] text-[#696969]">
                Export snapshots or import Notion CSV &amp; JSON backups
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="iconMd"
            aria-label="Close modal"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-4">
          <div className="bg-[#131313] border border-[#242424] rounded-[6px] p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-[#12B67F] font-semibold">
                <HardDrive className="w-3.5 h-3.5" />
                <span>Local Disk Engine Active</span>
              </span>
              <span className="text-[#8A8A8A]">
                {tradesCount} {tradesCount === 1 ? 'record' : 'records'}
              </span>
            </div>
            <dl className="grid grid-cols-1 gap-1 text-[11px] pt-1.5 border-t border-[#202020]">
              <div className="truncate">
                <dt className="inline text-[#666666]">SQLite DB: </dt>
                <dd className="inline text-[#CFCFCF]">
                  {storage?.dbPath || 'data/journal.db'}
                </dd>
              </div>
              <div className="truncate">
                <dt className="inline text-[#666666]">JSON Mirror: </dt>
                <dd className="inline text-[#CFCFCF]">
                  {storage?.jsonMirrorPath || 'data/journal-backup.json'}
                </dd>
              </div>
              <div className="truncate">
                <dt className="inline text-[#666666]">Media Folder: </dt>
                <dd className="inline text-[#CFCFCF]">
                  {storage?.screenshotsDir || 'data/screenshots/'}
                </dd>
              </div>
            </dl>
          </div>

          {status && (
            <div
              role="status"
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-[6px] bg-[#061E16] border border-[#183028] text-[#12B67F] text-xs"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{status}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-[6px] bg-[#281414] border border-[#3D1F1F] text-[#E86D69] text-xs"
            >
              {error}
            </div>
          )}

          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#8A8A8A] mb-2">
              Export Local Snapshot
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href="/api/export/json"
                download
                className="h-9 px-4 rounded-[6px] bg-[#E5E5E5] hover:bg-[#FFFFFF] text-[#0A0A0A] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Download JSON Backup</span>
              </a>
              <a
                href="/api/export/csv"
                download
                className="h-9 px-4 rounded-[6px] bg-[#141414] hover:bg-[#1E1E1E] border border-[#282828] text-[#E5E5E5] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#12B67F]" />
                <span>Download 18-Col CSV</span>
              </a>
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#8A8A8A] mb-2">
              Manual Import (JSON or Notion CSV)
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.csv"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) handleImportFile(e.target.files[0]);
                e.target.value = '';
              }}
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files?.[0]) handleImportFile(e.dataTransfer.files[0]);
              }}
              onClick={() => !busy && fileRef.current?.click()}
              className={`rounded-[6px] border border-dashed p-5 text-center cursor-pointer transition-colors ${
                dragOver
                  ? 'border-[#E5E5E5] bg-[#1F1F1F]'
                  : 'border-[#2E2E2E] hover:border-[#484848] bg-[#131313]'
              }`}
            >
              <Upload className="w-4 h-4 text-[#8A8A8A] mx-auto mb-1.5" />
              <p className="text-xs text-[#E5E5E5]">
                {busy
                  ? 'Importing records into local SQLite...'
                  : 'Click to select .json or .csv file, or drag & drop'}
              </p>
              <p className="text-[11px] text-[#666666] mt-0.5">
                Merges safely without overwriting existing trades
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
