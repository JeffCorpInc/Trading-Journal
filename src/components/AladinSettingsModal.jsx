import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Eye,
  KeyRound,
  Loader2,
  RefreshCw,
  Server,
  Sparkles,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import { Button, Input } from './ui/Primitives';

const PROVIDERS = [
  {
    id: 'gemini',
    name: 'Google Gemini API',
    badge: 'Free Tier · Vision',
    icon: Sparkles,
    desc: 'Fastest & smartest. Free key from Google AI Studio + reads your chart screenshots.',
  },
  {
    id: 'ollama',
    name: 'Ollama (100% Offline)',
    badge: 'Local · Private',
    icon: Server,
    desc: 'Runs completely offline on your PC (127.0.0.1:11434). Zero data leaves localhost.',
  },
  {
    id: 'openai_compat',
    name: 'Groq / OpenAI / LM Studio',
    badge: 'Compatible API',
    icon: KeyRound,
    desc: 'Works with free Groq Llama 3.3 70B, OpenRouter, LM Studio, or OpenAI keys.',
  },
  {
    id: 'quant',
    name: 'ALADIN Built-In Quant',
    badge: 'Zero Setup · Offline',
    icon: WifiOff,
    desc: 'Deterministic SQLite math engine. Works offline immediately with no key or model.',
  },
];

const COMPAT_PRESETS = [
  {
    label: 'Groq (Free)',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
  },
  {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'google/gemini-2.0-flash-001',
  },
  {
    label: 'LM Studio',
    baseUrl: 'http://127.0.0.1:1234/v1',
    model: 'local-model',
  },
  {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
];

export default function AladinSettingsModal({
  open,
  settings,
  onClose,
  onSaved,
}) {
  const [provider, setProvider] = useState('gemini');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [geminiModel, setGeminiModel] = useState('gemini-3-flash-preview');
  const [ollamaUrl, setOllamaUrl] = useState('http://127.0.0.1:11434');
  const [ollamaModel, setOllamaModel] = useState('qwen2.5:7b');
  const [ollamaModels, setOllamaModels] = useState([]);
  const [detectingOllama, setDetectingOllama] = useState(false);
  const [compatBaseUrl, setCompatBaseUrl] = useState('https://api.groq.com/openai/v1');
  const [compatApiKey, setCompatApiKey] = useState('');
  const [compatModel, setCompatModel] = useState('llama-3.3-70b-versatile');
  const [enableVision, setEnableVision] = useState(true);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !settings) return;
    setProvider(settings.provider || 'gemini');
    setGeminiApiKey('');
    setGeminiModel(settings.geminiModel || 'gemini-3-flash-preview');
    setOllamaUrl(settings.ollamaUrl || 'http://127.0.0.1:11434');
    setOllamaModel(settings.ollamaModel || 'qwen2.5:7b');
    setCompatBaseUrl(settings.compatBaseUrl || 'https://api.groq.com/openai/v1');
    setCompatApiKey('');
    setCompatModel(settings.compatModel || 'llama-3.3-70b-versatile');
    setEnableVision(settings.enableVision !== false);
    setTestResult(null);
  }, [open, settings]);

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

  if (!open) return null;

  const detectOllama = async () => {
    setDetectingOllama(true);
    setTestResult(null);
    try {
      const res = await fetch(
        `/api/ai/ollama-models?url=${encodeURIComponent(ollamaUrl)}`
      );
      const data = await res.json();
      if (data.ok) {
        setOllamaModels(data.models || []);
        if (data.models?.length > 0 && !data.models.includes(ollamaModel)) {
          setOllamaModel(data.models[0]);
        }
        setTestResult({
          ok: true,
          message:
            data.models?.length > 0
              ? `Detected ${data.models.length} local Ollama model(s).`
              : 'Ollama is running, but no models are pulled yet (run: ollama pull qwen2.5:7b).',
        });
      } else {
        setTestResult({ ok: false, message: data.error || 'Ollama not reachable.' });
      }
    } catch (err) {
      setTestResult({ ok: false, message: err.message });
    } finally {
      setDetectingOllama(false);
    }
  };

  const buildPayload = () => {
    const payload = {
      provider,
      geminiModel,
      ollamaUrl,
      ollamaModel,
      compatBaseUrl,
      compatModel,
      enableVision,
    };
    if (geminiApiKey.trim()) payload.geminiApiKey = geminiApiKey.trim();
    if (compatApiKey.trim()) payload.compatApiKey = compatApiKey.trim();
    return payload;
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/ai/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      setTestResult(data);
    } catch (err) {
      setTestResult({ ok: false, message: err.message });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/ai/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings');
      onSaved?.(data.settings);
      onClose();
    } catch (err) {
      setTestResult({ ok: false, message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aladin-settings-title"
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] bg-[#171717] border border-[#2C2C2C] rounded-[10px] shadow-[var(--shadow-modal)] flex flex-col overflow-hidden animate-modal-enter"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#222222] bg-[#131313] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[7px] bg-[#171717] border border-[#2A2A2A] flex items-center justify-center text-[#5BB2C9]">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="aladin-settings-title"
                className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]"
              >
                ALADIN AI Engine Settings
              </h2>
              <p className="text-[11px] text-[#7A7A7A] mt-0.5">
                Keys stay strictly inside your local SQLite DB — never pushed to Git or JSON backups.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI settings"
            className="p-1.5 rounded-[6px] text-[#7A7A7A] hover:text-[#F5F5F5] hover:bg-[#1F1F1F] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-5">
          {/* 4 Provider Cards */}
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#7A7A7A] mb-2.5">
              Select Localhost AI Mode
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PROVIDERS.map((p) => {
                const Icon = p.icon;
                const active = provider === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setProvider(p.id);
                      setTestResult(null);
                    }}
                    className={`p-3 rounded-[8px] border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1D1D1D] border-[#5BB2C9]/70'
                        : 'bg-[#131313] border-[#242424] hover:border-[#333333] hover:bg-[#1A1A1A]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5F5F5]">
                        <Icon
                          className={`w-3.5 h-3.5 ${
                            active ? 'text-[#5BB2C9]' : 'text-[#7A7A7A]'
                          }`}
                        />
                        {p.name}
                      </span>
                      <span
                        className={`text-[9.5px] px-1.5 py-0.5 rounded-[4px] font-mono ${
                          active
                            ? 'bg-[#242424] text-[#5BB2C9]'
                            : 'bg-[#1C1C1C] text-[#7A7A7A]'
                        }`}
                      >
                        {p.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8A8A8A] mt-1.5 leading-relaxed">
                      {p.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode-Specific Configuration */}
          {provider === 'gemini' && (
            <div className="p-4 rounded-[8px] bg-[#131313] border border-[#242424] flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#F5F5F5]">
                  Google Gemini Configuration
                </div>
                {settings?.hasGeminiKey && (
                  <span className="text-[10.5px] font-mono text-[#12B67F] bg-[#061E16] border border-[#183028] px-2 py-0.5 rounded-[4px]">
                    Key saved: {settings.geminiKeyPreview}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                    Gemini API Key
                  </label>
                  <Input
                    type="password"
                    value={geminiApiKey}
                    onChange={(e) => setGeminiApiKey(e.target.value)}
                    placeholder={
                      settings?.hasGeminiKey
                        ? 'Leave blank to keep saved key'
                        : 'AIzaSy...'
                    }
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                    Model
                  </label>
                  <select
                    value={geminiModel}
                    onChange={(e) => setGeminiModel(e.target.value)}
                    className="h-9 rounded-[6px] bg-[#141414] border border-[#262626] px-2.5 text-xs font-mono text-[#F5F5F5] focus:outline-none focus:border-[#5BB2C9]"
                  >
                    <option value="gemini-3-flash-preview">gemini-3-flash-preview (Latest Smart + Vision)</option>
                    <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Latest 3.5 · High Free Quota)</option>
                    <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Ultra-Fast ~0.7s)</option>
                    <option value="gemini-3.8-flash">gemini-3.8-flash (Newest · Auto-Fallback)</option>
                    <option value="gemini-3.5-flash">gemini-3.5-flash (3.5 Flash · Auto-Fallback)</option>
                    <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview (Pro · Paid Tier)</option>
                  </select>
                </div>
              </div>

              <p className="text-[11px] text-[#7A7A7A] leading-relaxed">
                Get a free API key in 30 seconds at{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#5BB2C9] hover:underline"
                >
                  aistudio.google.com/apikey
                </a>
                . Without a key, ALADIN automatically uses the built-in offline Quant Engine.
              </p>
            </div>
          )}

          {provider === 'ollama' && (
            <div className="p-4 rounded-[8px] bg-[#131313] border border-[#242424] flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#F5F5F5]">
                  Ollama Local Server (100% Offline)
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  icon={RefreshCw}
                  loading={detectingOllama}
                  onClick={detectOllama}
                >
                  Auto-Detect Models
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                    Local Ollama URL
                  </label>
                  <Input
                    value={ollamaUrl}
                    onChange={(e) => setOllamaUrl(e.target.value)}
                    placeholder="http://127.0.0.1:11434"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                    Model Name
                  </label>
                  {ollamaModels.length > 0 ? (
                    <select
                      value={ollamaModel}
                      onChange={(e) => setOllamaModel(e.target.value)}
                      className="h-9 rounded-[6px] bg-[#141414] border border-[#262626] px-2.5 text-xs font-mono text-[#F5F5F5] focus:outline-none focus:border-[#5BB2C9]"
                    >
                      {ollamaModels.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      value={ollamaModel}
                      onChange={(e) => setOllamaModel(e.target.value)}
                      placeholder="qwen2.5:7b"
                    />
                  )}
                </div>
              </div>

              <p className="text-[11px] text-[#7A7A7A] leading-relaxed">
                Install Ollama from <span className="font-mono text-[#CFCFCF]">ollama.com</span> and run{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#1D1D1D] text-[#5BB2C9]">
                  ollama pull qwen2.5:7b
                </code>{' '}
                (or <code className="px-1.5 py-0.5 rounded bg-[#1D1D1D] text-[#5BB2C9]">gemma3:4b</code> for chart vision).
              </p>
            </div>
          )}

          {provider === 'openai_compat' && (
            <div className="p-4 rounded-[8px] bg-[#131313] border border-[#242424] flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#F5F5F5]">
                  OpenAI-Compatible Endpoint
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {COMPAT_PRESETS.map((cp) => (
                    <button
                      key={cp.label}
                      type="button"
                      onClick={() => {
                        setCompatBaseUrl(cp.baseUrl);
                        setCompatModel(cp.model);
                      }}
                      className="text-[10px] px-2 py-0.5 rounded-[5px] bg-[#1D1D1D] hover:bg-[#262626] border border-[#2C2C2C] text-[#CFCFCF] cursor-pointer transition-colors"
                    >
                      {cp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1 sm:col-span-2">
                  <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                    Base URL
                  </label>
                  <Input
                    value={compatBaseUrl}
                    onChange={(e) => setCompatBaseUrl(e.target.value)}
                    placeholder="https://api.groq.com/openai/v1"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                    API Key {settings?.hasCompatKey ? `(Saved: ${settings.compatKeyPreview})` : ''}
                  </label>
                  <Input
                    type="password"
                    value={compatApiKey}
                    onChange={(e) => setCompatApiKey(e.target.value)}
                    placeholder={
                      settings?.hasCompatKey
                        ? 'Leave blank to keep saved key'
                        : 'gsk_... / sk-...'
                    }
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                    Model ID
                  </label>
                  <Input
                    value={compatModel}
                    onChange={(e) => setCompatModel(e.target.value)}
                    placeholder="llama-3.3-70b-versatile"
                  />
                </div>
              </div>
            </div>
          )}

          {provider === 'quant' && (
            <div className="p-4 rounded-[8px] bg-[#131313] border border-[#242424] text-xs text-[#A1A1AA] leading-relaxed">
              <strong className="text-[#F5F5F5]">Built-In Offline Quant Mode</strong> runs 100%
              deterministically on your local SQLite ledger — zero API key, zero internet, instant
              response. Switch back to Gemini, Ollama, or Groq anytime for open-ended conversation
              and chart vision.
            </div>
          )}

          {/* Chart Screenshot Vision Toggle */}
          {provider !== 'quant' && (
            <label className="flex items-center justify-between gap-3 p-3.5 rounded-[8px] bg-[#131313] border border-[#242424] cursor-pointer">
              <div className="flex items-center gap-2.5">
                <Eye className="w-4 h-4 text-[#5BB2C9] shrink-0" />
                <div>
                  <div className="text-xs font-medium text-[#F5F5F5]">
                    Enable Chart Screenshot Vision
                  </div>
                  <div className="text-[11px] text-[#7A7A7A]">
                    When you attach a trade with chart screenshots, send them to Gemini / Vision models for price-action critique.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={enableVision}
                onChange={(e) => setEnableVision(e.target.checked)}
                className="w-4 h-4 accent-[#5BB2C9] cursor-pointer"
              />
            </label>
          )}

          {/* Connection Test Feedback */}
          {testResult && (
            <div
              className={`p-3 rounded-[8px] border text-xs flex items-start gap-2.5 ${
                testResult.ok
                  ? 'bg-[#061E16] border-[#183028] text-[#12B67F]'
                  : 'bg-[#281414] border-[#3D1F1F] text-[#E86D69]'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{testResult.message}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#222222] bg-[#131313] flex items-center justify-between gap-3 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={testing}
            onClick={handleTest}
          >
            {testing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              'Test Connection'
            )}
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Save Settings
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
