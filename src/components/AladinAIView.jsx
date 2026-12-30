import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Brain,
  Check,
  ChevronDown,
  Copy,
  Flame,
  History,
  Image as ImageIcon,
  MessageSquarePlus,
  Music,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Plus,
  Send,
  Settings,
  Shield,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import AladinSettingsModal from './AladinSettingsModal';
import { Button, SegmentedTabs } from './ui/Primitives';
import { ALADIN_SOUNDSCAPES, aladinAudio } from '../utils/aladinAudio';
import { formatDisplayDate, formatMetric, getTradeMetricValue } from '../utils/analytics';

const ALADIN_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'chat', label: 'AI Chat' },
  { id: 'presets', label: 'Presets' },
  { id: 'rules', label: 'My Rules' },
];

const TOPIC_TAGS = [
  { id: 'all', label: 'All Data' },
  { id: 'edge', label: 'Edge & Strategy' },
  { id: 'psychology', label: 'Psychology' },
  { id: 'losses', label: 'Losses & Leaks' },
  { id: 'wins', label: 'Wins & Scaling' },
  { id: 'risk', label: 'Risk & Prop' },
  { id: 'review', label: 'Trade Review' },
  { id: 'journaling', label: 'Journaling' },
];

const MOOD_CHIPS = [
  { id: 'calm', label: 'Calm', dot: '#5BB2C9' },
  { id: 'focused', label: 'Focused', dot: '#12B67F' },
  { id: 'tired', label: 'Tired', dot: '#9897F3' },
  { id: 'tilted', label: 'Tilted', dot: '#EC9B20' },
  { id: 'confident', label: 'Confident', dot: '#5BB2C9' },
];

const PERSONAS = [
  { id: 'mentor', label: 'Calm Mentor' },
  { id: 'strict', label: 'Risk Desk' },
  { id: 'ict', label: 'ICT Coach' },
];

const TOPIC_STARTERS = {
  all: [
    'What is my single clearest statistical edge right now?',
    'Where am I leaking the most profit or R?',
    'Give me 3 calm rules to protect my equity this week',
  ],
  edge: [
    'Which exact Session + Pair + Entry Model prints the best expectancy?',
    'Am I stronger Long or Short, and why?',
    'Which setups should I stop taking immediately?',
  ],
  psychology: [
    'Which logged emotions cost me the most money?',
    'Do I revenge trade or lose focus right after a red trade?',
    'Compare my calm executions vs. rushed or bored entries',
  ],
  losses: [
    'Find the common pattern behind my last 10 losing trades',
    'How much profit would I recover by cutting my worst killzone?',
    'Are my losses normal -1R business expenses or discipline slips?',
  ],
  wins: [
    'Am I cutting my best winners early before Target RR?',
    'What do my highest-RR trades have in common?',
    'How can I scale size safely on my A+ setups?',
  ],
  risk: [
    'Would this account pass an FTMO / FundedSquad consistency check?',
    'How much are commissions and swaps eating into my gross profit?',
    'Audit my drawdown and worst single day risk',
  ],
  review: [
    'Debrief my most recent 5 trades objectively',
    'Show my top 3 textbook executions to study again',
    'Which trade had the biggest gap between Target RR and Achieved RR?',
  ],
  journaling: [
    'What blind spots am I missing in my trade notes?',
    'Build a 60-second post-trade review checklist tailored to my leaks',
    'Create a calm pre-London & pre-NY mental checklist',
  ],
};

function getCalmGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning — clear mind, patient hands.';
  if (hr < 17) return 'Good afternoon — step away from the noise and review calmly.';
  return 'Good evening — unwind and let the numbers speak calmly.';
}

function getScoreColor(score) {
  if (score >= 80) return '#12B67F';
  if (score >= 65) return '#5BB2C9';
  if (score >= 50) return '#EC9B20';
  return '#E86D69';
}

function getProviderPill(settings) {
  if (!settings) return { label: 'Quant Offline', connected: true };
  if (settings.provider === 'gemini') {
    return settings.hasGeminiKey
      ? { label: settings.geminiModel || 'gemini-3-flash-preview', connected: true }
      : { label: 'Quant Mode · Add Key', connected: false };
  }
  if (settings.provider === 'ollama') {
    return { label: `Ollama · ${settings.ollamaModel || 'Local'}`, connected: true };
  }
  if (settings.provider === 'openai_compat') {
    return settings.hasCompatKey || String(settings.compatBaseUrl || '').includes('127.0.0.1')
      ? { label: settings.compatModel || 'Custom API', connected: true }
      : { label: 'Quant Mode · Add Key', connected: false };
  }
  return { label: 'Quant (Offline)', connected: true };
}

// Inline Markdown & Clickable [ASSET · DD-Mon-YYYY] Trade Citation Renderer
function renderInlineNodes(text, onClickCitation, onOpenImage) {
  const tokenRegex =
    /(!\[[^\]]*\]\(\/uploads\/[^)\s]+\)|\[[^\]\n]+ · \d{2}-[A-Za-z]{3}-\d{4}\]|\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*)/g;
  const parts = String(text || '').split(tokenRegex);
  return parts.map((part, idx) => {
    if (!part) return null;
    const inlineShot = /^!\[([^\]]*)\]\((\/uploads\/[^)\s]+)\)$/.exec(part);
    if (inlineShot) {
      const cap = inlineShot[1] || 'Trade Chart Screenshot';
      const url = inlineShot[2];
      return (
        <span key={idx} className="block my-2 max-w-xl">
          <button
            type="button"
            onClick={() =>
              onOpenImage?.([{ url, name: cap, filename: url.split('/').pop() }], 0, cap)
            }
            className="block w-full rounded-[8px] overflow-hidden border border-[#2C2C2C] hover:border-[#5BB2C9]/70 bg-[#171717] cursor-zoom-in transition-colors text-left"
          >
            <img
              src={url}
              alt={cap}
              className="w-full max-h-[320px] object-contain bg-[#0E0E0E] mx-auto"
            />
            <span className="px-3 py-1.5 border-t border-[#222222] flex items-center justify-between gap-2 text-[11px] font-mono text-[#CFCFCF]">
              <span className="truncate">{cap}</span>
              <span className="text-[#5BB2C9] shrink-0">Zoom</span>
            </span>
          </button>
        </span>
      );
    }
    if (/^\[[^\]\n]+ · \d{2}-[A-Za-z]{3}-\d{4}\]$/.test(part)) {
      const inner = part.slice(1, -1);
      const [assetPart, datePart] = inner.split(' · ');
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onClickCitation?.(assetPart?.trim(), datePart?.trim())}
          title="Click to inspect this trade"
          className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded-[5px] bg-[#1A1A1A] hover:bg-[#242424] border border-[#2E2E2E] hover:border-[#5BB2C9]/60 text-[#5BB2C9] font-mono text-[11px] align-baseline cursor-pointer transition-colors"
        >
          <span>{assetPart}</span>
          <span className="text-[#5C5C5C]">·</span>
          <span className="text-[#CFCFCF]">{datePart}</span>
        </button>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#F5F5F5]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-[4px] bg-[#1D1D1D] border border-[#2A2A2A] font-mono text-[11.5px] text-[#5BB2C9]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[#A1A1AA]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function AladinMarkdown({ content, onClickCitation, onOpenImage }) {
  const lines = String(content || '').split(/\r?\n/);
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // Standalone Inline Chart Screenshot Card: ![Caption](/uploads/filename.png)
    const imgMatch = /^!\[([^\]]*)\]\((\/uploads\/[^)\s]+)\)$/.exec(trimmed);
    if (imgMatch) {
      const caption = imgMatch[1] || 'Trade Chart Screenshot';
      const imgUrl = imgMatch[2];
      // Collect consecutive image lines into a clean responsive grid
      const imgGroup = [{ caption, url: imgUrl }];
      i++;
      while (i < lines.length) {
        const nextTrim = lines[i].trim();
        const nextMatch = /^!\[([^\]]*)\]\((\/uploads\/[^)\s]+)\)$/.exec(nextTrim);
        if (!nextMatch) break;
        imgGroup.push({
          caption: nextMatch[1] || 'Trade Chart Screenshot',
          url: nextMatch[2],
        });
        i++;
      }
      blocks.push(
        <div
          key={`img-${i}`}
          className={`my-3 grid gap-3 ${
            imgGroup.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 max-w-xl'
          }`}
        >
          {imgGroup.map((item, idx) => (
            <div
              key={`${item.url}-${idx}`}
              className="group rounded-[8px] overflow-hidden border border-[#2C2C2C] hover:border-[#5BB2C9]/70 bg-[#171717] transition-colors"
            >
              <button
                type="button"
                onClick={() =>
                  onOpenImage?.(
                    imgGroup.map((g) => ({
                      url: g.url,
                      name: g.caption,
                      filename: g.url.split('/').pop(),
                    })),
                    idx,
                    item.caption
                  )
                }
                title="Click to inspect full-size chart screenshot"
                className="block w-full bg-[#0E0E0E] cursor-zoom-in overflow-hidden"
              >
                <img
                  src={item.url}
                  alt={item.caption}
                  className="w-full max-h-[340px] object-contain mx-auto group-hover:opacity-95 transition-opacity"
                />
              </button>
              <div className="px-3 py-2 border-t border-[#222222] flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-[#CFCFCF] font-mono truncate">
                  <ImageIcon className="w-3.5 h-3.5 text-[#5BB2C9] shrink-0" />
                  <span className="truncate">{item.caption}</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onOpenImage?.(
                      imgGroup.map((g) => ({
                        url: g.url,
                        name: g.caption,
                        filename: g.url.split('/').pop(),
                      })),
                      idx,
                      item.caption
                    )
                  }
                  className="text-[10.5px] text-[#5BB2C9] hover:underline shrink-0 cursor-pointer"
                >
                  Zoom
                </button>
              </div>
            </div>
          ))}
        </div>
      );
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="border-[#242424] my-3" />);
      i++;
      continue;
    }

    const headingMatch = /^(#{1,4})\s+(.*)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      blocks.push(
        <h4
          key={`h-${i}`}
          className={`${
            level <= 2
              ? 'text-[14px] text-[#F5F5F5] mt-3.5 mb-1.5'
              : 'text-[12px] text-[#5BB2C9] mt-3 mb-1 uppercase tracking-wider'
          } font-semibold`}
        >
          {renderInlineNodes(headingMatch[2], onClickCitation)}
        </h4>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <div
          key={`q-${i}`}
          className="my-2.5 pl-3.5 pr-3 py-2.5 rounded-r-[6px] border-l-2 border-[#5BB2C9] bg-[#181818] text-[12.5px] text-[#D4D4D8] leading-relaxed"
        >
          {renderInlineNodes(quoteLines.join(' '), onClickCitation)}
        </div>
      );
      continue;
    }

    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:|-]+\|?$/.test(lines[i + 1].trim())
    ) {
      const parseRow = (r) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(lines[i]);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-2.5 overflow-x-auto rounded-[6px] border border-[#242424] bg-[#141414]"
        >
          <table className="w-full text-left border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-[#242424] bg-[#1A1A1A]">
                {headers.map((h, hi) => (
                  <th
                    key={hi}
                    className="px-3 py-2 text-[10.5px] font-semibold uppercase tracking-wider text-[#7A7A7A]"
                  >
                    {renderInlineNodes(h, onClickCitation)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr
                  key={ri}
                  className="border-b last:border-b-0 border-[#202020] hover:bg-[#191919]"
                >
                  {r.map((cell, ci) => (
                    <td key={ci} className="px-3 py-2 text-[#D4D4D8] align-top">
                      {renderInlineNodes(cell, onClickCitation)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-2 space-y-1.5 pl-4 list-disc marker:text-[#5BB2C9]">
          {items.map((it, ii) => (
            <li key={ii} className="text-[13px] text-[#D4D4D8] leading-[1.68]">
              {renderInlineNodes(it, onClickCitation, onOpenImage)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="my-2 space-y-1.5 pl-4 list-decimal marker:text-[#5BB2C9] marker:font-mono marker:text-xs"
        >
          {items.map((it, ii) => (
            <li key={ii} className="text-[13px] text-[#D4D4D8] leading-[1.68]">
              {renderInlineNodes(it, onClickCitation, onOpenImage)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    const para = [trimmed];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s+|[-*]\s+|\d+\.\s+|>|\||---+$|!\[[^\]]*\]\(\/uploads\/)/.test(lines[i].trim())
    ) {
      para.push(lines[i].trim());
      i++;
    }
    const paraText = para.join(' ');
    // Handle inline image embedded mid-paragraph gracefully
    const inlineImgMatch = /!\[([^\]]*)\]\((\/uploads\/[^)\s]+)\)/.exec(paraText);
    if (inlineImgMatch) {
      const beforeText = paraText.slice(0, inlineImgMatch.index).trim();
      const afterText = paraText
        .slice(inlineImgMatch.index + inlineImgMatch[0].length)
        .trim();
      const caption = inlineImgMatch[1] || 'Trade Chart Screenshot';
      const imgUrl = inlineImgMatch[2];
      if (beforeText) {
        blocks.push(
          <p key={`pb-${i}`} className="my-1.5 text-[13px] text-[#D4D4D8] leading-[1.68]">
            {renderInlineNodes(beforeText, onClickCitation)}
          </p>
        );
      }
      blocks.push(
        <div
          key={`pi-${i}`}
          className="my-3 max-w-xl rounded-[8px] overflow-hidden border border-[#2C2C2C] hover:border-[#5BB2C9]/70 bg-[#171717] transition-colors"
        >
          <button
            type="button"
            onClick={() =>
              onOpenImage?.([{ url: imgUrl, name: caption, filename: imgUrl.split('/').pop() }], 0, caption)
            }
            className="block w-full bg-[#0E0E0E] cursor-zoom-in"
          >
            <img
              src={imgUrl}
              alt={caption}
              className="w-full max-h-[340px] object-contain mx-auto"
            />
          </button>
          <div className="px-3 py-2 border-t border-[#222222] flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-[#CFCFCF] font-mono truncate">
              <ImageIcon className="w-3.5 h-3.5 text-[#5BB2C9] shrink-0" />
              <span className="truncate">{caption}</span>
            </span>
            <button
              type="button"
              onClick={() =>
                onOpenImage?.([{ url: imgUrl, name: caption, filename: imgUrl.split('/').pop() }], 0, caption)
              }
              className="text-[10.5px] text-[#5BB2C9] hover:underline shrink-0 cursor-pointer"
            >
              Zoom
            </button>
          </div>
        </div>
      );
      if (afterText) {
        blocks.push(
          <p key={`pa-${i}`} className="my-1.5 text-[13px] text-[#D4D4D8] leading-[1.68]">
            {renderInlineNodes(afterText, onClickCitation)}
          </p>
        );
      }
    } else {
      blocks.push(
        <p key={`p-${i}`} className="my-1.5 text-[13px] text-[#D4D4D8] leading-[1.68]">
          {renderInlineNodes(paraText, onClickCitation)}
        </p>
      );
    }
  }

  return <div className="space-y-0.5">{blocks}</div>;
}

// 60-Second Guided Breathing Reset Overlay (Pure Obsidian + #5BB2C9 Blue Halo)
function BreathingResetOverlay({ onClose }) {
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setElapsed((e) => e + 1);
      setSecondsLeft((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const cycleSec = elapsed % 12;
  const phase =
    cycleSec < 4 ? 'Inhale slowly' : cycleSec < 8 ? 'Hold gently' : 'Exhale completely';
  const phaseScale = cycleSec < 4 ? 'scale-115' : cycleSec < 8 ? 'scale-115' : 'scale-90';
  const ringStyle =
    cycleSec < 4
      ? 'border-[#5BB2C9]/70 bg-[#5BB2C9]/10'
      : cycleSec < 8
      ? 'border-[#9897F3]/70 bg-[#9897F3]/10'
      : 'border-[#12B67F]/60 bg-[#12B67F]/10';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="60-second mind reset breathing exercise"
      className="fixed inset-0 z-[75] bg-[#0A0A0A]/94 backdrop-blur-md flex flex-col items-center justify-center p-6 animate-modal-enter"
    >
      <div className="max-w-md w-full flex flex-col items-center text-center">
        <div className="text-[11px] uppercase tracking-[0.22em] text-[#5BB2C9] mb-6">
          ALADIN AI · 60-SECOND MIND RESET
        </div>

        <div className="relative w-52 h-52 flex items-center justify-center my-4">
          <div
            className={`absolute inset-0 rounded-full border transition-transform duration-[3800ms] ease-in-out ${ringStyle} ${phaseScale}`}
          />
          <div className="relative z-10 flex flex-col items-center">
            <span className="text-lg font-medium text-[#F5F5F5]">{phase}</span>
            <span className="text-xs font-mono text-[#7A7A7A] mt-1">
              {secondsLeft > 0 ? `${secondsLeft}s remaining` : 'Mind refreshed'}
            </span>
          </div>
        </div>

        <p className="text-xs text-[#8A8A8A] max-w-xs mt-6 leading-relaxed">
          Release the last candle. Protect your capital, trust your playbook, and review the
          numbers calmly.
        </p>

        <Button variant="primary" size="sm" onClick={onClose} className="mt-7">
          Return to ALADIN AI
        </Button>
      </div>
    </div>
  );
}

export default function AladinAIView({
  trades = [],
  activeAccountId = 'all',
  accountName = 'All Accounts',
  unit = 'rr',
  settings: unitSettings,
  pendingPrompt = null,
  onClearPendingPrompt,
  onOpenTrade,
  onOpenLightbox,
  onToast,
}) {
  // Sub-tab navigation matching AnalyticsHubView (Default: Overview)
  const [subTab, setSubTab] = useState('overview'); // 'overview' | 'chat' | 'presets' | 'rules'

  // Core Data State
  const [scoreData, setScoreData] = useState(null);
  const [aiSettings, setAiSettings] = useState(null);
  const [presets, setPresets] = useState([]);
  const [threads, setThreads] = useState([]);
  const [rules, setRules] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState('');
  const [messages, setMessages] = useState([]);

  // UI Control State
  const [historyOpen, setHistoryOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [breathingOpen, setBreathingOpen] = useState(false);

  // Audio State (synced with tab-isolated aladinAudio singleton)
  const [audioState, setAudioState] = useState(() => aladinAudio.getState());
  const [soundMenuOpen, setSoundMenuOpen] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const soundMenuRef = useRef(null);
  const audioFileRef = useRef(null);

  // Chat Controls State
  const [activeTopic, setActiveTopic] = useState('all');
  const [scope, setScope] = useState('all');
  const [persona, setPersona] = useState('mentor');
  const [mood, setMood] = useState('');
  const [inputText, setInputText] = useState('');
  const [quickAskText, setQuickAskText] = useState('');
  const [attachedTrade, setAttachedTrade] = useState(null);
  const [attachedShots, setAttachedShots] = useState([]);
  const [tradePickerOpen, setTradePickerOpen] = useState(false);
  const [tradePickerQuery, setTradePickerQuery] = useState('');
  const [tradePickerChartsOnly, setTradePickerChartsOnly] = useState(false);
  const [shotPickerOpen, setShotPickerOpen] = useState(false);
  const [shotPickerQuery, setShotPickerQuery] = useState('');
  const [uploadingChatShot, setUploadingChatShot] = useState(false);
  const tradePickerRef = useRef(null);
  const shotPickerRef = useRef(null);
  const chatShotInputRef = useRef(null);

  // Streaming State
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const abortRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Custom Preset & Rule Forms
  const [presetForm, setPresetForm] = useState({
    title: '',
    category: 'strategy',
    description: '',
    topicTag: 'edge',
    promptTemplate: '',
  });
  const [newRuleText, setNewRuleText] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState('');
  const [pinDraft, setPinDraft] = useState(null);

  // Subscribe to tab-isolated calming soundscape engine
  useEffect(() => {
    const unsub = aladinAudio.subscribe(setAudioState);
    return () => unsub();
  }, []);

  // Load initial AI data & smoothly fade in calming soundscape ONLY on ALADIN AI tab
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const [setRes, preRes, thrRes, rulRes] = await Promise.all([
          fetch('/api/ai/settings'),
          fetch('/api/ai/presets'),
          fetch('/api/ai/threads'),
          fetch('/api/ai/rules'),
        ]);
        if (!active) return;
        const [setJson, preJson, thrJson, rulJson] = await Promise.all([
          setRes.json(),
          preRes.json(),
          thrRes.json(),
          rulRes.json(),
        ]);
        if (!active) return;
        const loadedSettings = setJson.settings || null;
        setAiSettings(loadedSettings);
        setPresets(preJson.presets || []);
        setThreads(thrJson.threads || []);
        setRules(rulJson.rules || []);

        aladinAudio.enterTab({
          enabled: loadedSettings?.soundEnabled !== false,
          track: loadedSettings?.soundTrack || 'midnight-piano',
          volume: loadedSettings?.soundVolume ?? 0.28,
          customUrl: loadedSettings?.customAudioFile || '',
        });
      } catch {
        aladinAudio.enterTab({ enabled: true, track: 'midnight-piano', volume: 0.28 });
      }
    };
    bootstrap();

    return () => {
      active = false;
      aladinAudio.leaveTab();
    };
  }, []);

  // Refresh 0-100 Edge Score whenever account, unit, or trade count changes
  useEffect(() => {
    let alive = true;
    const fetchScore = async () => {
      try {
        const res = await fetch(
          `/api/ai/score?accountId=${encodeURIComponent(activeAccountId)}&unit=${encodeURIComponent(
            unit
          )}`
        );
        const data = await res.json();
        if (alive && data.ok) setScoreData(data.score);
      } catch {
        // ignore
      }
    };
    fetchScore();
    return () => {
      alive = false;
    };
  }, [activeAccountId, unit, trades.length]);

  useEffect(() => {
    const onOutside = (e) => {
      if (soundMenuOpen && soundMenuRef.current && !soundMenuRef.current.contains(e.target)) {
        setSoundMenuOpen(false);
      }
      if (tradePickerOpen && tradePickerRef.current && !tradePickerRef.current.contains(e.target)) {
        setTradePickerOpen(false);
      }
      if (shotPickerOpen && shotPickerRef.current && !shotPickerRef.current.contains(e.target)) {
        setShotPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [soundMenuOpen, tradePickerOpen, shotPickerOpen]);

  useEffect(() => {
    if (subTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, streamingText, subTab]);

  const uniquePairs = useMemo(
    () => Array.from(new Set(trades.map((t) => t.asset).filter(Boolean))).sort(),
    [trades]
  );

  const pickerTrades = useMemo(() => {
    const q = tradePickerQuery.trim().toLowerCase();
    return [...trades]
      .sort((a, b) => (b.dateStart || '').localeCompare(a.dateStart || ''))
      .filter((t) => {
        if (tradePickerChartsOnly && !(Array.isArray(t.screenshots) && t.screenshots.length > 0)) {
          return false;
        }
        if (!q) return true;
        return `${t.asset} ${formatDisplayDate(t.dateStart)} ${t.session} ${t.entryModel} ${t.result}`
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 35);
  }, [trades, tradePickerQuery, tradePickerChartsOnly]);

  // All chart screenshots uploaded across journaled trades
  const journalScreenshots = useMemo(() => {
    const q = shotPickerQuery.trim().toLowerCase();
    const list = [];
    const sorted = [...trades].sort((a, b) => (b.dateStart || '').localeCompare(a.dateStart || ''));
    for (const t of sorted) {
      if (!Array.isArray(t.screenshots) || t.screenshots.length === 0) continue;
      for (const s of t.screenshots) {
        const url = typeof s === 'string' ? s : s?.url || (s?.filename ? `/uploads/${s.filename}` : '');
        if (!url) continue;
        const filename = (typeof s === 'object' && s?.filename) || url.split('/').pop() || '';
        const name = (typeof s === 'object' && s?.name) || filename;
        const item = {
          id: (typeof s === 'object' && s?.id) || `${t.id}-${filename}`,
          filename,
          name,
          url,
          trade: t,
          tradeId: t.id,
          asset: t.asset || 'TRADE',
          dateStart: t.dateStart || '',
          result: t.result || '',
          session: t.session || '',
        };
        if (
          !q ||
          `${item.asset} ${formatDisplayDate(item.dateStart)} ${item.name} ${item.session} ${item.result}`
            .toLowerCase()
            .includes(q)
        ) {
          list.push(item);
        }
      }
    }
    return list;
  }, [trades, shotPickerQuery]);

  const toNormalizedTradeShots = useCallback((trade) => {
    if (!trade || !Array.isArray(trade.screenshots)) return [];
    return trade.screenshots
      .map((s) => {
        const url = typeof s === 'string' ? s : s?.url || (s?.filename ? `/uploads/${s.filename}` : '');
        if (!url) return null;
        const filename = (typeof s === 'object' && s?.filename) || url.split('/').pop() || '';
        return {
          id: (typeof s === 'object' && s?.id) || `${trade.id}-${filename}`,
          filename,
          name: (typeof s === 'object' && s?.name) || filename,
          url,
          tradeId: trade.id,
          asset: trade.asset || '',
          dateStart: trade.dateStart || '',
        };
      })
      .filter(Boolean)
      .slice(0, 4);
  }, []);

  const attachTradeWithCharts = useCallback(
    (trade) => {
      setAttachedTrade(trade || null);
      if (trade) {
        const tradeShots = toNormalizedTradeShots(trade);
        if (tradeShots.length > 0) {
          setAttachedShots((prev) => {
            const seen = new Set(prev.map((x) => x.url));
            const merged = [...prev];
            for (const sh of tradeShots) {
              if (!seen.has(sh.url) && merged.length < 4) {
                merged.push(sh);
                seen.add(sh.url);
              }
            }
            return merged;
          });
        }
      }
    },
    [toNormalizedTradeShots]
  );

  const toggleAttachedShot = useCallback((shot) => {
    setAttachedShots((prev) => {
      const exists = prev.some((x) => x.url === shot.url);
      if (exists) return prev.filter((x) => x.url !== shot.url);
      if (prev.length >= 4) {
        onToast?.({
          title: 'Maximum 4 charts per message',
          description: 'Remove one thumbnail before attaching another chart.',
          variant: 'info',
        });
        return prev;
      }
      return [...prev, shot];
    });
    if (shot.trade && !attachedTrade) {
      setAttachedTrade(shot.trade);
    }
  }, [attachedTrade, onToast]);

  const uploadChatChartFiles = useCallback(
    async (fileList) => {
      if (!fileList || fileList.length === 0) return;
      setUploadingChatShot(true);
      try {
        const fd = new FormData();
        for (const f of fileList) fd.append('files', f);
        const res = await fetch('/api/screenshots', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Screenshot upload failed');
        const added = (data.screenshots || []).map((s) => ({
          id: s.id,
          filename: s.filename,
          name: s.name || s.filename,
          url: s.url,
          asset: attachedTrade?.asset || 'Chart',
          dateStart: attachedTrade?.dateStart || '',
        }));
        setAttachedShots((prev) => {
          const seen = new Set(prev.map((x) => x.url));
          const merged = [...prev];
          for (const sh of added) {
            if (!seen.has(sh.url) && merged.length < 4) {
              merged.push(sh);
              seen.add(sh.url);
            }
          }
          return merged;
        });
      } catch (err) {
        onToast?.({ title: 'Image upload failed', description: err.message, variant: 'error' });
      } finally {
        setUploadingChatShot(false);
      }
    },
    [attachedTrade, onToast]
  );

  const persistAudioSetting = useCallback(async (patch) => {
    setAiSettings((prev) => (prev ? { ...prev, ...patch } : prev));
    try {
      await fetch('/api/ai/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
    } catch {
      // ignore
    }
  }, []);

  const handleToggleSound = () => {
    const next = !audioState.enabled;
    aladinAudio.setEnabled(next);
    persistAudioSetting({ soundEnabled: next });
  };

  const handleSelectTrack = (trackId) => {
    const customUrl = trackId === 'custom' ? aiSettings?.customAudioFile || '' : '';
    aladinAudio.setTrack(trackId, customUrl);
    if (!audioState.enabled) aladinAudio.setEnabled(true);
    persistAudioSetting({ soundTrack: trackId, soundEnabled: true });
  };

  const handleUploadCustomSong = async (file) => {
    if (!file) return;
    setUploadingAudio(true);
    try {
      const fd = new FormData();
      fd.append('audio', file);
      const res = await fetch('/api/ai/audio', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setAiSettings(data.settings);
      aladinAudio.setTrack('custom', data.audioUrl);
      aladinAudio.setEnabled(true);
      onToast?.({
        title: 'Calming track loaded',
        description: `${file.name} will fade in & out smoothly on the ALADIN AI tab.`,
      });
    } catch (err) {
      onToast?.({ title: 'Audio upload failed', description: err.message, variant: 'error' });
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleRemoveCustomSong = async () => {
    try {
      const res = await fetch('/api/ai/audio', { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        setAiSettings(data.settings);
        aladinAudio.setTrack('midnight-piano');
      }
    } catch {
      // ignore
    }
  };

  const openThread = async (thread) => {
    if (streaming) return;
    setActiveThreadId(thread.id);
    if (thread.persona) setPersona(thread.persona);
    setSubTab('chat');
    try {
      const res = await fetch(`/api/ai/threads/${thread.id}/messages`);
      const data = await res.json();
      setMessages(data.messages || []);
    } catch {
      setMessages([]);
    }
  };

  const startNewChat = () => {
    if (streaming) {
      abortRef.current?.abort();
      setStreaming(false);
      setStreamingText('');
    }
    setActiveThreadId('');
    setMessages([]);
    setAttachedTrade(null);
    setAttachedShots([]);
    setSubTab('chat');
    setTimeout(() => inputRef.current?.focus(), 40);
  };

  const deleteThread = async (id, e) => {
    e?.stopPropagation();
    try {
      const res = await fetch(`/api/ai/threads/${id}`, { method: 'DELETE' });
      const data = await res.json();
      setThreads(data.threads || []);
      if (activeThreadId === id) {
        setActiveThreadId('');
        setMessages([]);
      }
    } catch {
      // ignore
    }
  };

  const sendMessage = useCallback(
    async ({
      promptText,
      displayLabel = '',
      overrideTopic = null,
      overrideTrade = undefined,
      overrideShots = undefined,
      switchToChat = true,
    }) => {
      const clean = String(promptText || '').trim();
      if (!clean || streaming) return;

      if (switchToChat) setSubTab('chat');
      const useTopic = overrideTopic || activeTopic;
      const useTrade = overrideTrade !== undefined ? overrideTrade : attachedTrade;
      const useShots = overrideShots !== undefined ? overrideShots : attachedShots;

      const tempUserMsg = {
        id: `temp-u-${Date.now()}`,
        role: 'user',
        content: displayLabel || clean,
        topicTags: useTopic && useTopic !== 'all' ? [useTopic] : [],
        attachedTradeId: useTrade?.id || null,
        attachedScreenshots: useShots,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, tempUserMsg]);
      setInputText('');
      setAttachedShots([]);
      setStreaming(true);
      setStreamingText('');

      const controller = new AbortController();
      abortRef.current = controller;

      let resolvedThreadId = activeThreadId;
      let accText = '';

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            threadId: activeThreadId,
            message: clean,
            displayLabel: displayLabel || clean,
            accountId: activeAccountId,
            unit,
            scope,
            persona,
            topicTags: useTopic ? [useTopic] : ['all'],
            mood,
            attachedTradeId: useTrade?.id || null,
            attachedScreenshots: useShots,
          }),
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || `HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';
        let currentEvent = 'message';
        let finalModel = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split(/\r?\n/);
          buf = lines.pop() || '';
          for (const rawLine of lines) {
            if (rawLine.startsWith('event:')) {
              currentEvent = rawLine.slice(6).trim();
            } else if (rawLine.startsWith('data:')) {
              const jsonStr = rawLine.slice(5).trim();
              if (!jsonStr) continue;
              try {
                const payload = JSON.parse(jsonStr);
                if (currentEvent === 'meta' && payload.threadId) {
                  resolvedThreadId = payload.threadId;
                  setActiveThreadId(payload.threadId);
                } else if (currentEvent === 'chunk' && payload.delta) {
                  accText += payload.delta;
                  setStreamingText(accText);
                } else if (currentEvent === 'done') {
                  finalModel = payload.modelUsed || '';
                  if (Array.isArray(payload.threads)) setThreads(payload.threads);
                } else if (currentEvent === 'error') {
                  throw new Error(payload.error || 'Stream error');
                }
              } catch (parseErr) {
                if (currentEvent === 'error') throw parseErr;
              }
            }
          }
        }

        if (accText) {
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-a-${Date.now()}`,
              threadId: resolvedThreadId,
              role: 'assistant',
              content: accText,
              modelUsed: finalModel,
              createdAt: new Date().toISOString(),
            },
          ]);
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-err-${Date.now()}`,
              role: 'assistant',
              content: `> **Connection paused:** ${err.message}\n\nOpen **ALADIN Settings** (top right) to verify your API key / Ollama URL, or switch to **Built-In Quant Mode** for instant offline analysis.`,
              modelUsed: 'System',
              createdAt: new Date().toISOString(),
            },
          ]);
        } else if (accText) {
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-stop-${Date.now()}`,
              role: 'assistant',
              content: accText,
              modelUsed: 'Stopped',
              createdAt: new Date().toISOString(),
            },
          ]);
        }
      } finally {
        setStreaming(false);
        setStreamingText('');
        abortRef.current = null;
      }
    },
    [
      activeAccountId,
      activeThreadId,
      activeTopic,
      attachedShots,
      attachedTrade,
      mood,
      persona,
      scope,
      streaming,
      unit,
    ]
  );

  // Handle cross-journal "Ask ALADIN" handoff (from TradeDrawer or CalendarDayModal)
  useEffect(() => {
    if (!pendingPrompt) return;
    const { trade, prompt, label, topic } = pendingPrompt;
    onClearPendingPrompt?.();
    setActiveThreadId('');
    setMessages([]);
    setSubTab('chat');
    if (topic) setActiveTopic(topic);
    const tradeShots = trade ? toNormalizedTradeShots(trade) : [];
    if (trade) setAttachedTrade(trade);
    if (tradeShots.length > 0) setAttachedShots(tradeShots);
    if (prompt) {
      setTimeout(() => {
        sendMessage({
          promptText: prompt,
          displayLabel: label || prompt,
          overrideTopic: topic || 'review',
          overrideTrade: trade || null,
          overrideShots: tradeShots,
          switchToChat: true,
        });
      }, 100);
    }
  }, [pendingPrompt, onClearPendingPrompt, sendMessage, toNormalizedTradeShots]);

  const handleRunPreset = (preset) => {
    if (streaming) return;
    if (preset.topicTag) setActiveTopic(preset.topicTag);
    let targetTrade = attachedTrade;
    let targetShots = attachedShots;
    if (preset.id === 'preset-chart-vision') {
      if (!targetTrade) {
        const withImg = trades.find((t) => Array.isArray(t.screenshots) && t.screenshots.length > 0);
        if (withImg) {
          targetTrade = withImg;
          setAttachedTrade(withImg);
        }
      }
      if (targetShots.length === 0 && targetTrade) {
        targetShots = toNormalizedTradeShots(targetTrade);
      }
    }
    sendMessage({
      promptText: preset.promptTemplate,
      displayLabel: `${preset.title}${targetTrade ? ` · ${targetTrade.asset}` : ''}`,
      overrideTopic: preset.topicTag || 'all',
      overrideTrade: targetTrade,
      overrideShots: targetShots,
      switchToChat: true,
    });
  };

  const handleCreatePreset = async (e) => {
    e.preventDefault();
    if (!presetForm.title.trim() || !presetForm.promptTemplate.trim()) return;
    try {
      const res = await fetch('/api/ai/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(presetForm),
      });
      const data = await res.json();
      if (res.ok) {
        setPresets(data.presets || []);
        setPresetForm({
          title: '',
          category: 'strategy',
          description: '',
          topicTag: 'edge',
          promptTemplate: '',
        });
        onToast?.({ title: 'Custom preset saved', description: 'Ready for 1-click analysis anytime.' });
      }
    } catch {
      // ignore
    }
  };

  const handleDeletePreset = async (id, e) => {
    e?.stopPropagation();
    const res = await fetch(`/api/ai/presets/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) setPresets(data.presets || []);
  };

  const handleAddRule = async (text, category = 'Rule') => {
    const clean = String(text || '').trim();
    if (!clean) return;
    const res = await fetch('/api/ai/rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: clean, category, sourceThreadId: activeThreadId || null }),
    });
    const data = await res.json();
    if (res.ok) {
      setRules(data.rules || []);
      setNewRuleText('');
      setPinDraft(null);
      onToast?.({ title: 'Pinned to My Rules', description: clean.slice(0, 80) });
    }
  };

  const handleDeleteRule = async (id) => {
    const res = await fetch(`/api/ai/rules/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) setRules(data.rules || []);
  };

  const handleClickCitation = useCallback(
    (asset, shortDate) => {
      const match = trades.find(
        (t) =>
          String(t.asset || '').toUpperCase() === String(asset || '').toUpperCase() &&
          formatDisplayDate(t.dateStart) === shortDate
      );
      if (match) {
        onOpenTrade?.(match);
      } else {
        const assetFallback = trades.find(
          (t) => String(t.asset || '').toUpperCase() === String(asset || '').toUpperCase()
        );
        if (assetFallback) onOpenTrade?.(assetFallback);
      }
    },
    [trades, onOpenTrade]
  );

  const handleCopyMessage = async (msg) => {
    try {
      await navigator.clipboard.writeText(msg.content || '');
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(''), 1600);
    } catch {
      // ignore
    }
  };

  const extractBestRuleSuggestion = (content) => {
    const lines = String(content || '')
      .split(/\r?\n/)
      .map((l) => l.trim());
    const numbered = lines.find((l) => /^1\.\s+/.test(l));
    if (numbered) return numbered.replace(/^1\.\s+/, '').replace(/\*\*/g, '');
    const bullet = lines.find((l) => /^[-*]\s+/.test(l));
    if (bullet) return bullet.replace(/^[-*]\s+/, '').replace(/\*\*/g, '');
    return String(content || '').slice(0, 160).replace(/\*\*/g, '');
  };

  const providerPill = getProviderPill(aiSettings);
  const overallScore = scoreData?.overallScore ?? 0;
  const scoreColor = getScoreColor(overallScore);
  const starters = TOPIC_STARTERS[activeTopic] || TOPIC_STARTERS.all;
  const defaultStrategyPresets = presets.filter((p) => p.isDefault && p.category !== 'psychology');
  const defaultPsychPresets = presets.filter((p) => p.isDefault && p.category === 'psychology');
  const customPresets = presets.filter((p) => !p.isDefault);
  const emotionInsights = scoreData?.breakdowns?.emotionInsights || [];

  const sigKillzone = scoreData?.signatures?.find((s) => s.id === 'killzone');
  const sigAsset = scoreData?.signatures?.find((s) => s.id === 'asset');
  const sigLeak = scoreData?.signatures?.find((s) => s.id === 'leak');
  const sigFees = scoreData?.signatures?.find((s) => s.id === 'fees');

  return (
    <div className="flex flex-col gap-4">
      {/* === ROW 1: ANALYTICS-STYLE SUB-TAB BAR + CALM AUDIO, 60S RESET & ENGINE PILLS === */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <SegmentedTabs
          tier="scope"
          ariaLabel="ALADIN AI sections"
          value={subTab}
          onChange={setSubTab}
          items={ALADIN_TABS}
        />

        <div className="flex flex-wrap items-center gap-2">
          {/* Calming Ambient Soundscape Pill (Tab-Isolated) */}
          <div ref={soundMenuRef} className="relative">
            <div className="inline-flex items-center h-8 rounded-[6px] bg-[#141414] border border-[#262626] overflow-hidden">
              <button
                type="button"
                onClick={handleToggleSound}
                title={
                  audioState.enabled
                    ? 'Mute calming ambience (runs only on ALADIN AI tab)'
                    : 'Play calming ambience (fades in smoothly)'
                }
                className="h-full px-2.5 inline-flex items-center gap-1.5 text-[11px] text-[#CFCFCF] hover:text-[#F5F5F5] hover:bg-[#1E1E1E] cursor-pointer transition-colors"
              >
                {audioState.isPlaying ? (
                  <span className="inline-flex items-end gap-[2px] h-3 w-3" aria-hidden="true">
                    <span
                      className="w-[2px] h-full rounded-full bg-[#5BB2C9] aladin-eq-bar"
                      style={{ animationDelay: '0ms' }}
                    />
                    <span
                      className="w-[2px] h-full rounded-full bg-[#5BB2C9]/75 aladin-eq-bar"
                      style={{ animationDelay: '220ms' }}
                    />
                    <span
                      className="w-[2px] h-full rounded-full bg-[#9897F3] aladin-eq-bar"
                      style={{ animationDelay: '440ms' }}
                    />
                  </span>
                ) : audioState.awaitingGesture ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#EC9B20]" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-[#696969]" />
                )}
                <span className="hidden sm:inline">
                  {audioState.isPlaying
                    ? 'Calm Audio'
                    : audioState.awaitingGesture
                    ? 'Resume Audio'
                    : 'Audio Off'}
                </span>
              </button>
              <button
                type="button"
                aria-label="Soundscape options"
                onClick={() => setSoundMenuOpen((o) => !o)}
                className="h-full px-1.5 border-l border-[#242424] text-[#7A7A7A] hover:text-[#F5F5F5] hover:bg-[#1E1E1E] cursor-pointer transition-colors"
              >
                <ChevronDown className="w-3 h-3" />
              </button>
            </div>

            {soundMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-72 z-[65] rounded-[8px] bg-[#171717] border border-[#2C2C2C] shadow-[var(--shadow-popover)] p-3.5 flex flex-col gap-3 animate-modal-enter">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5F5F5]">
                    <Music className="w-3.5 h-3.5 text-[#5BB2C9]" />
                    Calming Soundscape
                  </span>
                  <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-[#242424] text-[#5BB2C9]">
                    ALADIN Only
                  </span>
                </div>

                {/* Volume Slider */}
                <div className="flex items-center gap-2.5">
                  <Volume2 className="w-3.5 h-3.5 text-[#7A7A7A] shrink-0" />
                  <input
                    type="range"
                    min="0.04"
                    max="0.85"
                    step="0.02"
                    value={audioState.volume}
                    onChange={(e) => aladinAudio.setVolume(Number(e.target.value))}
                    onMouseUp={(e) => persistAudioSetting({ soundVolume: Number(e.target.value) })}
                    onTouchEnd={(e) => persistAudioSetting({ soundVolume: Number(e.target.value) })}
                    aria-label="Ambient volume"
                    className="flex-1 accent-[#5BB2C9] cursor-pointer"
                  />
                  <span className="text-[10.5px] font-mono text-[#A1A1AA] w-8 text-right">
                    {Math.round(audioState.volume * 100)}%
                  </span>
                </div>

                {/* Built-in Soundscape Options */}
                <div className="flex flex-col gap-1">
                  {ALADIN_SOUNDSCAPES.map((sc) => {
                    const selected = audioState.track === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => handleSelectTrack(sc.id)}
                        className={`px-2.5 py-2 rounded-[6px] text-left border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#1F1F1F] border-[#5BB2C9]/65 text-[#F5F5F5]'
                            : 'bg-[#131313] border-transparent hover:border-[#2C2C2C] text-[#A1A1AA]'
                        }`}
                      >
                        <div className="text-[11.5px] font-medium flex items-center justify-between">
                          <span>{sc.name}</span>
                          {selected && <Check className="w-3 h-3 text-[#5BB2C9]" />}
                        </div>
                        <div className="text-[10px] text-[#7A7A7A] mt-0.5 leading-snug">
                          {sc.desc}
                        </div>
                      </button>
                    );
                  })}

                  {aiSettings?.customAudioFile && (
                    <div
                      className={`px-2.5 py-2 rounded-[6px] border flex items-center justify-between gap-2 ${
                        audioState.track === 'custom'
                          ? 'bg-[#1F1F1F] border-[#5BB2C9]/65 text-[#F5F5F5]'
                          : 'bg-[#131313] border-[#242424] text-[#A1A1AA]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectTrack('custom')}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="text-[11.5px] font-medium truncate">
                          {aiSettings.customAudioName || 'Custom Calming Song'}
                        </div>
                        <div className="text-[10px] text-[#5BB2C9]">Custom local track</div>
                      </button>
                      <button
                        type="button"
                        title="Remove custom song"
                        onClick={handleRemoveCustomSong}
                        className="p-1 rounded text-[#7A7A7A] hover:text-[#E86D69] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                <input
                  ref={audioFileRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadCustomSong(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingAudio}
                  onClick={() => audioFileRef.current?.click()}
                  className="w-full h-8 rounded-[6px] bg-[#141414] hover:bg-[#1F1F1F] border border-[#2C2C2C] text-[11px] text-[#CFCFCF] hover:text-[#F5F5F5] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3 h-3 text-[#5BB2C9]" />
                  {uploadingAudio ? 'Uploading...' : 'Upload Own Calming Song (.mp3/.wav)'}
                </button>

                <div className="text-[10px] text-[#696969] leading-snug">
                  Fades in smoothly (1.8s) on ALADIN AI and fades out (1.2s) when switching tabs.
                </div>
              </div>
            )}
          </div>

          {/* 60-Second Breathing Reset Trigger */}
          <button
            type="button"
            onClick={() => setBreathingOpen(true)}
            title="Take a 60-second calming breathing reset"
            className="h-8 px-2.5 rounded-[6px] bg-[#141414] hover:bg-[#1E1E1E] border border-[#262626] hover:border-[#363636] text-[11px] text-[#CFCFCF] hover:text-[#F5F5F5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Wind className="w-3.5 h-3.5 text-[#5BB2C9]" />
            <span className="hidden md:inline">60s Reset</span>
          </button>

          {/* Engine Status + Settings Trigger */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Configure Gemini / Ollama / Groq / Vision"
            className="h-8 px-2.5 rounded-[6px] bg-[#141414] hover:bg-[#1E1E1E] border border-[#262626] hover:border-[#363636] text-[11px] font-mono text-[#CFCFCF] hover:text-[#F5F5F5] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                providerPill.connected ? 'bg-[#12B67F]' : 'bg-[#EC9B20]'
              }`}
            />
            <span className="hidden sm:inline">{providerPill.label}</span>
            <Settings className="w-3.5 h-3.5 text-[#7A7A7A]" />
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* TAB 1: OVERVIEW (4 Separate #171717 Obsidian Modules on #0A0A0A)     */}
      {/* ==================================================================== */}
      {subTab === 'overview' && (
        <div className="flex flex-col gap-4 animate-view-enter">
          {/* CARD 1: 4-Column Edge & Style Strip (Exact Analytics 4-Column Pattern) */}
          <section
            aria-label="ALADIN Edge Score and style summary"
            className="bg-[#171717] border border-[#242424] rounded-[8px] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#202020]"
          >
            {/* Col 1: Composite Edge Score */}
            <div className="p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] uppercase tracking-wider text-[#696969]">
                  ALADIN EDGE SCORE
                </span>
                <span
                  className="px-1.5 py-0.5 rounded-[4px] font-mono text-[10.5px] font-bold border"
                  style={{
                    color: scoreColor,
                    borderColor: `${scoreColor}44`,
                    backgroundColor: `${scoreColor}14`,
                  }}
                >
                  {scoreData?.grade || '—'}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span
                  className="text-2xl font-bold font-mono leading-none"
                  style={{ color: scoreColor }}
                >
                  {scoreData ? overallScore : '--'}
                </span>
                <span className="text-xs font-mono text-[#696969]">/ 100</span>
              </div>
              <div className="h-[4px] w-full rounded-full bg-[#242424] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.max(overallScore, 2)}%`,
                    background: `linear-gradient(90deg, #5BB2C9 0%, ${scoreColor} 100%)`,
                  }}
                />
              </div>
            </div>

            {/* Col 2: Trading Style Archetype */}
            <div className="p-4 flex flex-col justify-between gap-2">
              <span className="text-[10.5px] uppercase tracking-wider text-[#696969]">
                TRADING STYLE PROFILE
              </span>
              <div className="text-base font-semibold text-[#F5F5F5] leading-snug">
                {scoreData?.archetype?.name || 'Analyzing Style...'}
              </div>
              <div className="text-[11px] text-[#7A7A7A] leading-snug">
                {scoreData?.archetype?.tagline || `${accountName} statistical signature`}
              </div>
            </div>

            {/* Col 3: Best Edge (Killzone & Asset) */}
            <div className="p-4 flex flex-col justify-between gap-2">
              <span className="text-[10.5px] uppercase tracking-wider text-[#696969]">
                STRONGEST EDGE
              </span>
              <div>
                <div className="text-base font-semibold text-[#12B67F] truncate">
                  {sigKillzone?.value || '—'}
                </div>
                <div className="text-[11px] font-mono text-[#A1A1AA] mt-0.5">
                  {sigKillzone?.sub || 'No sessions yet'}
                </div>
              </div>
              <div className="text-[11px] text-[#7A7A7A] flex items-center justify-between">
                <span>Top Asset:</span>
                <span className="font-mono text-[#CFCFCF]">
                  {sigAsset?.value || '—'} ({sigAsset?.sub || '-'})
                </span>
              </div>
            </div>

            {/* Col 4: Primary Leak & Fee Drag */}
            <div className="p-4 flex flex-col justify-between gap-2">
              <span className="text-[10.5px] uppercase tracking-wider text-[#696969]">
                PRIMARY LEAK &amp; FEES
              </span>
              <div>
                <div
                  className={`text-base font-semibold truncate ${
                    sigLeak?.tone === 'caution' ? 'text-[#E86D69]' : 'text-[#12B67F]'
                  }`}
                >
                  {sigLeak?.value || 'None Detected'}
                </div>
                <div className="text-[11px] font-mono text-[#A1A1AA] mt-0.5">
                  {sigLeak?.sub || 'All segments green'}
                </div>
              </div>
              <div className="text-[11px] text-[#7A7A7A] flex items-center justify-between">
                <span>Fee Drag:</span>
                <span className="font-mono text-[#CFCFCF]">
                  {sigFees?.value || '$0.00'}
                </span>
              </div>
            </div>
          </section>

          {/* CARD 2: Separate 5-Pillar Edge Breakdown Module */}
          <section className="bg-[#171717] border border-[#242424] rounded-[8px] p-4 flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]">
                  5-Pillar Edge &amp; Discipline Breakdown
                </h3>
                <p className="text-[11px] text-[#696969] mt-0.5">
                  Live composite rating for {accountName} — click any pillar for targeted ALADIN coaching
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#7A7A7A]">
                {scoreData?.kpis?.totalTrades ?? trades.length} trades analyzed
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
              {(scoreData?.pillars || []).map((p) => {
                const barClr = getScoreColor(p.pct);
                return (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-[6px] bg-[#131313] border border-[#222222] flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-medium text-[#F5F5F5]">{p.label}</span>
                        <span
                          className="text-xs font-mono font-bold"
                          style={{ color: barClr }}
                        >
                          {p.score}/{p.maxScore}
                        </span>
                      </div>
                      <div className="h-[4px] w-full rounded-full bg-[#242424] mt-2 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${p.pct}%`, backgroundColor: barClr }}
                        />
                      </div>
                      <div className="text-[11px] font-mono text-[#CFCFCF] mt-2.5">
                        {p.summary}
                      </div>
                      <div className="text-[10.5px] text-[#7A7A7A] mt-1 leading-relaxed">
                        {p.detail}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={streaming}
                      onClick={() =>
                        sendMessage({
                          promptText: p.coachPrompt,
                          displayLabel: `Coach Me: ${p.label} (${p.score}/${p.maxScore})`,
                          overrideTopic:
                            p.id === 'journal'
                              ? 'journaling'
                              : p.id === 'risk'
                              ? 'risk'
                              : 'edge',
                          switchToChat: true,
                        })
                      }
                      className="w-full h-7 rounded-[5px] bg-[#171717] hover:bg-[#1F1F1F] border border-[#262626] hover:border-[#5BB2C9]/60 text-[11px] text-[#CFCFCF] hover:text-[#5BB2C9] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <span>Coach Me</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ROW 3: Two Separate Equal-Height Modules (Presets Card Left + Quick Ask & Rules Card Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left Card: Quick Analysis Presets */}
            <section className="lg:col-span-7 bg-[#171717] border border-[#242424] rounded-[8px] p-4 flex flex-col justify-between gap-3.5 h-full">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]">
                    1-Click Analysis Presets
                  </h3>
                  <p className="text-[11px] text-[#696969] mt-0.5">
                    Launch a structured strategy, prop-risk, or psychology audit in AI Chat
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('presets')}
                  className="text-[11px] text-[#5BB2C9] hover:underline cursor-pointer shrink-0"
                >
                  All &amp; Custom →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {presets.slice(0, 8).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={streaming}
                    onClick={() => handleRunPreset(p)}
                    className="group p-3 rounded-[6px] bg-[#131313] hover:bg-[#1B1B1B] border border-[#222222] hover:border-[#5BB2C9]/55 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              p.category === 'psychology' ? '#9897F3' : '#5BB2C9',
                          }}
                        />
                        <span className="text-xs font-medium text-[#F5F5F5] truncate">
                          {p.title}
                        </span>
                      </span>
                      <ArrowRight className="w-3 h-3 text-[#5C5C5C] group-hover:text-[#5BB2C9] shrink-0 transition-colors" />
                    </div>
                    {p.description && (
                      <p className="text-[10.5px] text-[#7A7A7A] mt-1 pl-3.5 line-clamp-2 leading-snug">
                        {p.description}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            </section>

            {/* Right Card: Quick Ask ALADIN + Pinned Rules Preview */}
            <section className="lg:col-span-5 bg-[#171717] border border-[#242424] rounded-[8px] p-4 flex flex-col justify-between gap-4 h-full">
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-full bg-[#131313] border border-[#5BB2C9]/50 flex items-center justify-center shrink-0 ${
                      streaming ? 'aladin-orb-active' : 'aladin-orb-idle'
                    }`}
                  >
                    <Sparkles className="w-4 h-4 text-[#5BB2C9]" />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]">
                      Quick Ask ALADIN
                    </h3>
                    <p className="text-[11px] text-[#7A7A7A]">{getCalmGreeting()}</p>
                  </div>
                </div>

                {/* Mood Check-In Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] text-[#696969] mr-0.5">Mood:</span>
                  {MOOD_CHIPS.map((m) => {
                    const active = mood === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMood((cur) => (cur === m.id ? '' : m.id))}
                        className={`h-6 px-2 rounded-[5px] text-[10.5px] border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#242424] border-[#5BB2C9]/70 text-[#F5F5F5]'
                            : 'bg-[#131313] border-[#222222] text-[#8A8A8A] hover:text-[#F5F5F5]'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: m.dot }}
                        />
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Ask Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!quickAskText.trim()) return;
                    const q = quickAskText.trim();
                    setQuickAskText('');
                    sendMessage({ promptText: q, switchToChat: true });
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={quickAskText}
                    onChange={(e) => setQuickAskText(e.target.value)}
                    placeholder="Ask anything about trades, emotions, wins, losses..."
                    className="flex-1 min-w-0 h-9 px-3 rounded-[6px] bg-[#131313] border border-[#262626] focus:border-[#5BB2C9] text-xs text-[#F5F5F5] placeholder:text-[#5C5C5C] focus:outline-none"
                  />
                  <Button type="submit" variant="primary" size="sm" icon={Send}>
                    Ask
                  </Button>
                </form>

                {/* Quick Topic Shortcuts */}
                <div className="flex flex-wrap gap-1.5">
                  {TOPIC_STARTERS.all.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage({ promptText: q, switchToChat: true })}
                      className="text-[10.5px] px-2.5 py-1 rounded-[5px] bg-[#131313] hover:bg-[#1E1E1E] border border-[#222222] hover:border-[#333333] text-[#A1A1AA] hover:text-[#F5F5F5] text-left cursor-pointer transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bottom Divider: Pinned Rules Preview */}
              <div className="pt-3.5 border-t border-[#202020] flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#7A7A7A]">
                    Pinned Trading Rules ({rules.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubTab('rules')}
                    className="text-[11px] text-[#5BB2C9] hover:underline cursor-pointer"
                  >
                    Open Rulebook →
                  </button>
                </div>

                {rules.length === 0 ? (
                  <div className="p-2.5 rounded-[6px] bg-[#131313] border border-[#222222] text-[11px] text-[#696969]">
                    Pin your strongest takeaways from ALADIN coaching to build your daily rulebook.
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {rules.slice(0, 3).map((r) => (
                      <div
                        key={r.id}
                        className="px-2.5 py-2 rounded-[6px] bg-[#131313] border border-[#222222] flex items-start gap-2"
                      >
                        <Shield className="w-3.5 h-3.5 text-[#12B67F] shrink-0 mt-0.5" />
                        <span className="text-[11.5px] text-[#D4D4D8] line-clamp-2 leading-snug">
                          {r.text}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: AI CHAT (Dedicated Separate-Card Modular Chat Workspace)      */}
      {/* ==================================================================== */}
      {subTab === 'chat' && (
        <div className="flex flex-col gap-3 animate-view-enter">
          {/* CARD 1: Topic Tags, Scope Filter & Coach Persona Control Module */}
          <section className="bg-[#171717] border border-[#242424] rounded-[8px] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setHistoryOpen((o) => !o)}
                title={historyOpen ? 'Hide chat history panel' : 'Show chat history panel'}
                className="hidden md:inline-flex h-7 w-7 rounded-[6px] bg-[#131313] hover:bg-[#1F1F1F] border border-[#262626] text-[#8A8A8A] hover:text-[#F5F5F5] items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                {historyOpen ? (
                  <PanelLeftClose className="w-3.5 h-3.5" />
                ) : (
                  <PanelLeftOpen className="w-3.5 h-3.5" />
                )}
              </button>

              {TOPIC_TAGS.map((tag) => {
                const active = activeTopic === tag.id;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => setActiveTopic(tag.id)}
                    className={`h-7 px-2.5 rounded-[6px] text-[11px] font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#222222] border-[#5BB2C9]/70 text-[#F5F5F5]'
                        : 'bg-[#131313] border-[#222222] text-[#8A8A8A] hover:text-[#F5F5F5] hover:border-[#333333]'
                    }`}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                aria-label="Analysis data scope"
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="h-7 px-2.5 rounded-[6px] bg-[#141414] border border-[#262626] text-[11px] text-[#CFCFCF] focus:outline-none focus:border-[#5BB2C9] cursor-pointer"
              >
                <option value="all">Scope: All Time</option>
                <option value="30d">Last 30 Days</option>
                <option value="7d">Last 7 Days</option>
                <option value="losses">Losses Only</option>
                <option value="wins">Wins Only</option>
                {uniquePairs.map((pair) => (
                  <option key={pair} value={`pair:${pair}`}>
                    Pair: {pair}
                  </option>
                ))}
              </select>

              <SegmentedTabs
                tier="view"
                ariaLabel="Coach persona"
                value={persona}
                onChange={setPersona}
                items={PERSONAS}
              />

              <Button variant="secondary" size="xs" icon={MessageSquarePlus} onClick={startNewChat}>
                New Chat
              </Button>
            </div>
          </section>

          {/* ROW 2: Separate History Card (Left) + Separate Chat Stream Card (Right) */}
          <div className="h-[calc(100dvh-236px)] min-h-[460px] flex gap-4">
            {/* Left Separate Card: Saved Sessions */}
            {historyOpen && (
              <aside className="hidden md:flex w-[264px] shrink-0 min-h-0 flex-col bg-[#171717] border border-[#242424] rounded-[8px] overflow-hidden">
                <div className="px-3.5 py-2.5 border-b border-[#202020] flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#7A7A7A]">
                    <History className="w-3.5 h-3.5 text-[#5BB2C9]" />
                    Saved Chats ({threads.length})
                  </span>
                  <button
                    type="button"
                    onClick={startNewChat}
                    title="Start new chat"
                    className="p-1 rounded text-[#7A7A7A] hover:text-[#F5F5F5] hover:bg-[#222222] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
                  {threads.length === 0 ? (
                    <div className="text-[11px] text-[#696969] text-center py-8 px-3 leading-relaxed">
                      Your ALADIN coaching conversations are automatically saved locally here.
                    </div>
                  ) : (
                    threads.map((th) => {
                      const selected = th.id === activeThreadId;
                      return (
                        <div
                          key={th.id}
                          onClick={() => openThread(th)}
                          className={`group px-2.5 py-2 rounded-[6px] border cursor-pointer transition-colors flex items-start justify-between gap-2 ${
                            selected
                              ? 'bg-[#222222] border-[#5BB2C9]/55 text-[#F5F5F5]'
                              : 'bg-transparent border-transparent hover:bg-[#1D1D1D] text-[#A1A1AA]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-medium truncate">{th.title}</div>
                            <div className="text-[10px] font-mono text-[#696969] mt-0.5">
                              {th.messageCount} msgs · {formatDisplayDate(th.updatedAt)}
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label="Delete chat thread"
                            onClick={(e) => deleteThread(th.id, e)}
                            className="p-1 rounded text-[#696969] hover:text-[#E86D69] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </aside>
            )}

            {/* Right Separate Card: Conversation Stream + Pinned Smart Composer */}
            <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#171717] border border-[#242424] rounded-[8px]">
              {/* Internally Scrollable Messages */}
              <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5">
                {messages.length === 0 && !streaming ? (
                  <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center max-w-2xl mx-auto py-4">
                    <div className="w-12 h-12 rounded-full bg-[#131313] border border-[#5BB2C9]/55 flex items-center justify-center aladin-orb-idle mb-4">
                      <Sparkles className="w-5 h-5 text-[#5BB2C9]" />
                    </div>
                    <h3 className="text-base font-semibold text-[#F5F5F5]">
                      {getCalmGreeting()}
                    </h3>
                    <p className="text-xs text-[#7A7A7A] mt-1.5 max-w-lg leading-relaxed">
                      Ask <strong className="text-[#CFCFCF]">ALADIN AI</strong> anything about your
                      trades, edge, emotions, drawdown, wins, losses, or prop rules — grounded
                      strictly in your SQLite journal.
                    </p>

                    {/* Optional Mood Check-In */}
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                      <span className="text-[10.5px] text-[#696969] mr-1">Current mood:</span>
                      {MOOD_CHIPS.map((m) => {
                        const active = mood === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setMood((cur) => (cur === m.id ? '' : m.id))}
                            className={`h-6 px-2.5 rounded-[5px] text-[11px] border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#242424] border-[#5BB2C9]/70 text-[#F5F5F5]'
                                : 'bg-[#131313] border-[#222222] text-[#8A8A8A] hover:text-[#F5F5F5]'
                            }`}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: m.dot }}
                            />
                            {m.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Topic Starter Cards */}
                    <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full">
                      {starters.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => sendMessage({ promptText: q })}
                          className="p-3 rounded-[6px] bg-[#131313] hover:bg-[#1B1B1B] border border-[#222222] hover:border-[#5BB2C9]/50 text-left text-[12px] text-[#CFCFCF] leading-relaxed transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <Flame className="w-3.5 h-3.5 text-[#5BB2C9]" />
                            <span className="text-[10px] text-[#696969] group-hover:text-[#5BB2C9]">
                              Ask →
                            </span>
                          </div>
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="max-w-3xl mx-auto flex flex-col gap-4 pb-2">
                    {messages.map((msg) => {
                      const isUser = msg.role === 'user';
                      const citedTrade = msg.attachedTradeId
                        ? trades.find((t) => t.id === msg.attachedTradeId)
                        : null;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                        >
                          {isUser ? (
                            <div className="max-w-[85%] rounded-[8px] rounded-br-[3px] bg-[#222222] border border-[#303030] px-4 py-2.5 text-[13px] text-[#F5F5F5] leading-relaxed">
                              {citedTrade && (
                                <div className="mb-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] bg-[#171717] border border-[#2E2E2E] text-[10.5px] font-mono text-[#5BB2C9]">
                                  <Paperclip className="w-3 h-3" />
                                  {citedTrade.asset} · {formatDisplayDate(citedTrade.dateStart)}
                                </div>
                              )}
                              {Array.isArray(msg.attachedScreenshots) &&
                                msg.attachedScreenshots.length > 0 && (
                                  <div className="mb-2 flex flex-wrap gap-2">
                                    {msg.attachedScreenshots.map((sh, sIdx) => (
                                      <button
                                        key={sh.url || sIdx}
                                        type="button"
                                        onClick={() =>
                                          onOpenLightbox?.(
                                            msg.attachedScreenshots,
                                            sIdx,
                                            sh.asset || citedTrade?.asset || 'Chart Screenshot'
                                          )
                                        }
                                        title={`Inspect ${sh.name || 'chart screenshot'}`}
                                        className="group relative rounded-[6px] overflow-hidden border border-[#333333] hover:border-[#5BB2C9] bg-[#131313] cursor-zoom-in transition-colors"
                                      >
                                        <img
                                          src={sh.url}
                                          alt={sh.name || 'Attached chart'}
                                          className="h-20 w-32 object-cover group-hover:opacity-90 transition-opacity"
                                        />
                                        <span className="absolute bottom-0 inset-x-0 px-1.5 py-0.5 bg-black/75 text-[9.5px] font-mono text-[#CFCFCF] truncate text-left">
                                          {sh.asset ? `${sh.asset} · ` : ''}
                                          {sh.dateStart ? formatDisplayDate(sh.dateStart) : sh.name}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              <div>{msg.content}</div>
                            </div>
                          ) : (
                            <div className="w-full rounded-[8px] bg-[#131313] border border-[#242424] px-4 sm:px-5 py-3.5">
                              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#202020]">
                                <div className="inline-flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full bg-[#1C1C1C] border border-[#5BB2C9]/50 inline-flex items-center justify-center">
                                    <Sparkles className="w-3 h-3 text-[#5BB2C9]" />
                                  </span>
                                  <span className="text-[11.5px] font-semibold text-[#F5F5F5]">
                                    ALADIN <span className="text-[#5BB2C9]">AI</span>
                                  </span>
                                  {msg.modelUsed && (
                                    <span className="text-[10px] font-mono text-[#696969]">
                                      · {msg.modelUsed}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyMessage(msg)}
                                    className="h-6 px-2 rounded-[5px] text-[10.5px] text-[#8A8A8A] hover:text-[#F5F5F5] hover:bg-[#1E1E1E] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                  >
                                    {copiedMsgId === msg.id ? (
                                      <>
                                        <Check className="w-3 h-3 text-[#12B67F]" />
                                        Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        Copy
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPinDraft({
                                        msgId: msg.id,
                                        text: extractBestRuleSuggestion(msg.content),
                                      })
                                    }
                                    className="h-6 px-2 rounded-[5px] text-[10.5px] text-[#8A8A8A] hover:text-[#5BB2C9] hover:bg-[#1E1E1E] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                  >
                                    <BookmarkCheck className="w-3 h-3" />
                                    Pin Rule
                                  </button>
                                </div>
                              </div>

                              <AladinMarkdown
                                content={msg.content}
                                onClickCitation={handleClickCitation}
                                onOpenImage={onOpenLightbox}
                              />

                              {pinDraft?.msgId === msg.id && (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    handleAddRule(pinDraft.text, 'ALADIN Insight');
                                  }}
                                  className="mt-3 p-2.5 rounded-[6px] bg-[#171717] border border-[#2C2C2C] flex items-center gap-2"
                                >
                                  <input
                                    type="text"
                                    value={pinDraft.text}
                                    onChange={(e) =>
                                      setPinDraft((d) => ({ ...d, text: e.target.value }))
                                    }
                                    className="flex-1 min-w-0 h-7 px-2.5 rounded bg-[#131313] border border-[#262626] text-xs text-[#F5F5F5] focus:outline-none focus:border-[#5BB2C9]"
                                  />
                                  <Button type="submit" variant="primary" size="xs">
                                    Save Rule
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="xs"
                                    onClick={() => setPinDraft(null)}
                                  >
                                    Cancel
                                  </Button>
                                </form>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {streaming && (
                      <div className="w-full rounded-[8px] bg-[#131313] border border-[#5BB2C9]/45 px-4 sm:px-5 py-3.5">
                        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#202020]">
                          <div className="inline-flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-[#1C1C1C] border border-[#5BB2C9] inline-flex items-center justify-center aladin-orb-active">
                              <Sparkles className="w-3 h-3 text-[#5BB2C9]" />
                            </span>
                            <span className="text-[11.5px] font-semibold text-[#5BB2C9]">
                              ALADIN AI is analyzing your trades...
                            </span>
                          </div>
                          <Button
                            variant="secondary"
                            size="xs"
                            icon={Square}
                            onClick={() => abortRef.current?.abort()}
                          >
                            Stop
                          </Button>
                        </div>
                        {streamingText ? (
                          <AladinMarkdown
                            content={streamingText}
                            onClickCitation={handleClickCitation}
                            onOpenImage={onOpenLightbox}
                          />
                        ) : (
                          <div className="flex items-center gap-2 py-2 text-xs text-[#7A7A7A]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#5BB2C9] animate-pulse" />
                            Reading verified dossier, psychology notes &amp; risk metrics...
                          </div>
                        )}
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Pinned Smart Composer */}
              <div className="shrink-0 px-3.5 sm:px-5 py-3 border-t border-[#222222] bg-[#131313] rounded-b-[8px] flex flex-col gap-2">
                {/* Visual Attached Chart Screenshots Thumbnail Tray */}
                {attachedShots.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {attachedShots.map((sh, sIdx) => (
                      <div
                        key={sh.url}
                        className="relative group shrink-0 w-28 rounded-[6px] overflow-hidden border border-[#5BB2C9]/60 bg-[#171717]"
                      >
                        <img
                          src={sh.url}
                          alt={sh.name || 'Attached chart'}
                          onClick={() =>
                            onOpenLightbox?.(
                              attachedShots,
                              sIdx,
                              sh.asset || attachedTrade?.asset || 'Attached Chart'
                            )
                          }
                          className="w-full h-14 object-cover cursor-zoom-in hover:opacity-90 transition-opacity"
                        />
                        <button
                          type="button"
                          aria-label="Remove attached chart"
                          onClick={() =>
                            setAttachedShots((prev) => prev.filter((x) => x.url !== sh.url))
                          }
                          className="absolute top-1 right-1 p-0.5 rounded bg-black/80 text-[#CFCFCF] hover:text-[#E86D69] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <div className="px-1.5 py-0.5 text-[9.5px] font-mono text-[#CFCFCF] truncate bg-[#171717]">
                          {sh.asset ? `${sh.asset}` : sh.name}
                          {sh.dateStart ? ` · ${formatDisplayDate(sh.dateStart)}` : ''}
                        </div>
                      </div>
                    ))}
                    <span className="text-[10px] font-mono text-[#5BB2C9] shrink-0 px-1">
                      Vision ready ({attachedShots.length}/4)
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {attachedTrade && (
                    <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-[5px] bg-[#1D1D1D] border border-[#5BB2C9]/65 text-[11px] font-mono text-[#5BB2C9] shrink-0">
                      <Paperclip className="w-3 h-3" />
                      {attachedTrade.asset} · {formatDisplayDate(attachedTrade.dateStart)}
                      {attachedTrade.screenshots?.length > 0 && (
                        <ImageIcon className="w-3 h-3 text-[#9897F3]" title="Trade has chart screenshot" />
                      )}
                      <button
                        type="button"
                        onClick={() => setAttachedTrade(null)}
                        aria-label="Detach trade"
                        className="ml-0.5 text-[#A1A1AA] hover:text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}

                  {mood && (
                    <span className="inline-flex items-center gap-1 h-6 px-2 rounded-[5px] bg-[#1D1D1D] border border-[#303030] text-[10.5px] text-[#CFCFCF] shrink-0">
                      Mood: {mood}
                      <button
                        type="button"
                        onClick={() => setMood('')}
                        className="hover:text-white cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  )}

                  {messages.length > 0 &&
                    starters.map((q) => (
                      <button
                        key={q}
                        type="button"
                        disabled={streaming}
                        onClick={() => sendMessage({ promptText: q })}
                        className="h-6 px-2.5 rounded-[5px] bg-[#171717] hover:bg-[#222222] border border-[#242424] text-[10.5px] text-[#8A8A8A] hover:text-[#F5F5F5] whitespace-nowrap cursor-pointer transition-colors shrink-0"
                      >
                        {q}
                      </button>
                    ))}
                </div>

                <div className="relative flex items-end gap-2">
                  {/* Attach Trade Picker (auto-loads that trade's uploaded screenshots too!) */}
                  <div ref={tradePickerRef} className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setShotPickerOpen(false);
                        setTradePickerOpen((o) => !o);
                      }}
                      title="Attach a trade (auto-loads its journaled chart screenshots)"
                      className={`h-10 px-2.5 rounded-[6px] border inline-flex items-center gap-1.5 text-xs cursor-pointer transition-colors ${
                        attachedTrade
                          ? 'bg-[#1F1F1F] border-[#5BB2C9]/65 text-[#5BB2C9]'
                          : 'bg-[#171717] hover:bg-[#222222] border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F5]'
                      }`}
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Trade</span>
                    </button>

                    {tradePickerOpen && (
                      <div className="absolute left-0 bottom-12 w-84 z-[65] rounded-[8px] bg-[#171717] border border-[#2C2C2C] shadow-[var(--shadow-popover)] p-2.5 flex flex-col gap-2 animate-modal-enter">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[11px] font-semibold text-[#F5F5F5]">
                            Attach Trade + Its Charts
                          </span>
                          <button
                            type="button"
                            onClick={() => setTradePickerChartsOnly((v) => !v)}
                            className={`text-[10px] px-2 py-0.5 rounded-[4px] border cursor-pointer transition-colors ${
                              tradePickerChartsOnly
                                ? 'bg-[#222222] border-[#5BB2C9]/70 text-[#5BB2C9]'
                                : 'bg-[#131313] border-[#262626] text-[#8A8A8A] hover:text-[#F5F5F5]'
                            }`}
                          >
                            With Charts Only
                          </button>
                        </div>
                        <input
                          type="text"
                          autoFocus
                          value={tradePickerQuery}
                          onChange={(e) => setTradePickerQuery(e.target.value)}
                          placeholder="Search pair, date, session..."
                          className="h-8 px-2.5 rounded-[6px] bg-[#131313] border border-[#262626] text-xs text-[#F5F5F5] focus:outline-none focus:border-[#5BB2C9]"
                        />
                        <div className="max-h-60 overflow-y-auto flex flex-col gap-1">
                          {pickerTrades.map((t) => {
                            const val = getTradeMetricValue(t, unit, unitSettings);
                            const shots = toNormalizedTradeShots(t);
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => {
                                  attachTradeWithCharts(t);
                                  setTradePickerOpen(false);
                                  inputRef.current?.focus();
                                }}
                                className="px-2 py-1.5 rounded-[6px] hover:bg-[#222222] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {shots[0] && (
                                    <img
                                      src={shots[0].url}
                                      alt=""
                                      className="w-10 h-7 rounded-[4px] object-cover border border-[#303030] shrink-0"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 text-[11.5px] font-mono text-[#F5F5F5]">
                                      <span className="font-semibold">{t.asset}</span>
                                      <span className="text-[#696969]">
                                        {formatDisplayDate(t.dateStart)}
                                      </span>
                                      {shots.length > 0 && (
                                        <span className="text-[9.5px] text-[#5BB2C9]">
                                          ({shots.length} img)
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-[#7A7A7A] truncate">
                                      {t.session || 'No session'} ·{' '}
                                      {t.entryModel || t.narrative || 'Logged trade'}
                                    </div>
                                  </div>
                                </div>
                                <span
                                  className={`text-[11px] font-mono font-semibold shrink-0 ${
                                    (val ?? 0) > 0
                                      ? 'text-[#12B67F]'
                                      : (val ?? 0) < 0
                                      ? 'text-[#E86D69]'
                                      : 'text-[#8A8A8A]'
                                  }`}
                                >
                                  {formatMetric(val, unit)}
                                </span>
                              </button>
                            );
                          })}
                          {pickerTrades.length === 0 && (
                            <div className="text-[11px] text-[#696969] text-center py-4">
                              No matching trades found.
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Attach Journal Chart Screenshot Gallery Picker + Upload */}
                  <div ref={shotPickerRef} className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setTradePickerOpen(false);
                        setShotPickerOpen((o) => !o);
                      }}
                      title="Attach chart screenshots uploaded during journalling (or upload/paste)"
                      className={`h-10 px-2.5 rounded-[6px] border inline-flex items-center gap-1.5 text-xs cursor-pointer transition-colors ${
                        attachedShots.length > 0
                          ? 'bg-[#1F1F1F] border-[#5BB2C9]/65 text-[#5BB2C9]'
                          : 'bg-[#171717] hover:bg-[#222222] border-[#262626] text-[#A1A1AA] hover:text-[#F5F5F5]'
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">
                        Chart{attachedShots.length > 0 ? ` (${attachedShots.length})` : ''}
                      </span>
                    </button>

                    <input
                      ref={chatShotInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.length) uploadChatChartFiles(e.target.files);
                        e.target.value = '';
                        setShotPickerOpen(false);
                      }}
                    />

                    {shotPickerOpen && (
                      <div className="absolute left-0 bottom-12 w-88 sm:w-96 z-[65] rounded-[8px] bg-[#171717] border border-[#2C2C2C] shadow-[var(--shadow-popover)] p-3 flex flex-col gap-2.5 animate-modal-enter">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#F5F5F5]">
                            Journal Chart Screenshots ({journalScreenshots.length})
                          </span>
                          <button
                            type="button"
                            disabled={uploadingChatShot}
                            onClick={() => chatShotInputRef.current?.click()}
                            className="h-6 px-2 rounded-[5px] bg-[#222222] hover:bg-[#2C2C2C] border border-[#333333] text-[10.5px] text-[#F5F5F5] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Upload className="w-3 h-3 text-[#5BB2C9]" />
                            {uploadingChatShot ? 'Uploading...' : 'Upload New'}
                          </button>
                        </div>

                        <input
                          type="text"
                          autoFocus
                          value={shotPickerQuery}
                          onChange={(e) => setShotPickerQuery(e.target.value)}
                          placeholder="Filter by pair, date, session..."
                          className="h-8 px-2.5 rounded-[6px] bg-[#131313] border border-[#262626] text-xs text-[#F5F5F5] focus:outline-none focus:border-[#5BB2C9]"
                        />

                        {journalScreenshots.length === 0 ? (
                          <div className="p-5 rounded-[6px] bg-[#131313] border border-[#222222] text-center text-[11px] text-[#7A7A7A] leading-relaxed">
                            No chart screenshots found on trades in this account yet. Upload a chart
                            above, paste directly (<code className="text-[#5BB2C9]">Ctrl+V</code>), or
                            add screenshots when logging a trade.
                          </div>
                        ) : (
                          <div className="max-h-64 overflow-y-auto grid grid-cols-2 gap-2">
                            {journalScreenshots.map((sh) => {
                              const selected = attachedShots.some((x) => x.url === sh.url);
                              return (
                                <button
                                  key={sh.id}
                                  type="button"
                                  onClick={() => toggleAttachedShot(sh)}
                                  className={`relative rounded-[6px] overflow-hidden border text-left transition-all cursor-pointer ${
                                    selected
                                      ? 'border-[#5BB2C9] ring-1 ring-[#5BB2C9]/40 bg-[#1D1D1D]'
                                      : 'border-[#262626] hover:border-[#3A3A3A] bg-[#131313]'
                                  }`}
                                >
                                  <img
                                    src={sh.url}
                                    alt={sh.name}
                                    className="w-full h-20 object-cover"
                                  />
                                  {selected && (
                                    <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#5BB2C9] text-[#0A0A0A] flex items-center justify-center">
                                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                                    </span>
                                  )}
                                  <div className="p-1.5">
                                    <div className="flex items-center justify-between gap-1 text-[10.5px] font-mono text-[#F5F5F5]">
                                      <span className="font-semibold truncate">{sh.asset}</span>
                                      <span className="text-[#7A7A7A] shrink-0">
                                        {formatDisplayDate(sh.dateStart)}
                                      </span>
                                    </div>
                                    <div className="text-[9.5px] text-[#7A7A7A] truncate mt-0.5">
                                      {sh.name}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div className="text-[10px] text-[#696969]">
                          Select up to 4 charts (or press <span className="font-mono text-[#A1A1AA]">Ctrl+V</span> in the chat box to paste a screenshot).
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Main Prompt Input (Supports Ctrl+V Chart Image Paste!) */}
                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onPaste={(e) => {
                      const items = e.clipboardData?.items;
                      if (!items) return;
                      const files = [];
                      for (const item of items) {
                        if (item.type.startsWith('image/')) {
                          const f = item.getAsFile();
                          if (f) files.push(f);
                        }
                      }
                      if (files.length > 0) {
                        e.preventDefault();
                        uploadChatChartFiles(files);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage({ promptText: inputText });
                      }
                    }}
                    placeholder="Ask ALADIN about trades, emotions, or attach/paste a chart screenshot (Ctrl+V)..."
                    className="flex-1 min-w-0 min-h-[40px] max-h-28 px-3.5 py-2.5 rounded-[6px] bg-[#171717] border border-[#262626] focus:border-[#5BB2C9] text-[13px] text-[#F5F5F5] placeholder:text-[#5C5C5C] focus:outline-none resize-none leading-snug"
                  />

                  {streaming ? (
                    <Button
                      variant="secondary"
                      size="md"
                      icon={Square}
                      onClick={() => abortRef.current?.abort()}
                      className="h-10 shrink-0"
                    >
                      Stop
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="md"
                      icon={Send}
                      disabled={!inputText.trim()}
                      onClick={() => sendMessage({ promptText: inputText })}
                      className="h-10 shrink-0"
                    >
                      <span className="hidden sm:inline">Ask ALADIN</span>
                    </Button>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: PRESETS (Dedicated Separate-Card Analysis Studio)             */}
      {/* ==================================================================== */}
      {subTab === 'presets' && (
        <div className="flex flex-col gap-4 animate-view-enter">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Strategy & Edge Audits Card */}
            <section className="bg-[#171717] border border-[#242424] rounded-[8px] p-4 flex flex-col gap-3 h-full">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#5BB2C9]" />
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]">
                    Strategy &amp; Edge Audits
                  </h3>
                  <p className="text-[11px] text-[#696969]">
                    Statistical playbook extraction, leak detection &amp; prop-firm stress tests
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                {defaultStrategyPresets.map((p) => (
                  <PresetDetailRow
                    key={p.id}
                    preset={p}
                    dot="#5BB2C9"
                    disabled={streaming}
                    onRun={() => handleRunPreset(p)}
                  />
                ))}
              </div>
            </section>

            {/* Psychology & Routine Audits Card */}
            <section className="bg-[#171717] border border-[#242424] rounded-[8px] p-4 flex flex-col gap-3 h-full">
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-[#9897F3]" />
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]">
                    Psychology &amp; Routine Coaching
                  </h3>
                  <p className="text-[11px] text-[#696969]">
                    Emotion mining, tilt prevention, weekly debriefs &amp; pre-session plans
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                {defaultPsychPresets.map((p) => (
                  <PresetDetailRow
                    key={p.id}
                    preset={p}
                    dot="#9897F3"
                    disabled={streaming}
                    onRun={() => handleRunPreset(p)}
                  />
                ))}
              </div>
            </section>
          </div>

          {/* Separate Card: Custom User Presets Builder */}
          <section className="bg-[#171717] border border-[#242424] rounded-[8px] p-4 flex flex-col gap-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]">
                Custom Analysis Presets ({customPresets.length})
              </h3>
              <p className="text-[11px] text-[#696969] mt-0.5">
                Create your own 1-click ALADIN audit templates saved permanently in your local SQLite database
              </p>
            </div>

            {customPresets.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {customPresets.map((p) => (
                  <PresetDetailRow
                    key={p.id}
                    preset={p}
                    dot={p.category === 'psychology' ? '#9897F3' : '#5BB2C9'}
                    disabled={streaming}
                    onRun={() => handleRunPreset(p)}
                    onDelete={(e) => handleDeletePreset(p.id, e)}
                  />
                ))}
              </div>
            )}

            <form
              onSubmit={handleCreatePreset}
              className="p-4 rounded-[6px] bg-[#131313] border border-[#222222] grid grid-cols-1 md:grid-cols-12 gap-3"
            >
              <div className="md:col-span-4 flex flex-col gap-1">
                <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                  Preset Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Gold NY PM FVG Audit"
                  value={presetForm.title}
                  onChange={(e) => setPresetForm((f) => ({ ...f, title: e.target.value }))}
                  className="h-9 px-3 rounded-[6px] bg-[#171717] border border-[#262626] focus:border-[#5BB2C9] text-xs text-[#F5F5F5] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2 flex flex-col gap-1">
                <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                  Category
                </label>
                <select
                  value={presetForm.category}
                  onChange={(e) => setPresetForm((f) => ({ ...f, category: e.target.value }))}
                  className="h-9 px-2.5 rounded-[6px] bg-[#171717] border border-[#262626] text-xs text-[#F5F5F5] focus:outline-none focus:border-[#5BB2C9]"
                >
                  <option value="strategy">Strategy</option>
                  <option value="psychology">Psychology</option>
                </select>
              </div>

              <div className="md:col-span-2 flex flex-col gap-1">
                <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                  Focus Topic
                </label>
                <select
                  value={presetForm.topicTag}
                  onChange={(e) => setPresetForm((f) => ({ ...f, topicTag: e.target.value }))}
                  className="h-9 px-2.5 rounded-[6px] bg-[#171717] border border-[#262626] text-xs text-[#F5F5F5] focus:outline-none focus:border-[#5BB2C9]"
                >
                  {TOPIC_TAGS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-4 flex flex-col gap-1">
                <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                  Short Description
                </label>
                <input
                  type="text"
                  placeholder="Optional 1-line summary"
                  value={presetForm.description}
                  onChange={(e) => setPresetForm((f) => ({ ...f, description: e.target.value }))}
                  className="h-9 px-3 rounded-[6px] bg-[#171717] border border-[#262626] focus:border-[#5BB2C9] text-xs text-[#F5F5F5] focus:outline-none"
                />
              </div>

              <div className="md:col-span-10 flex flex-col gap-1">
                <label className="text-[10.5px] uppercase tracking-wider text-[#7A7A7A]">
                  Prompt Instructions *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Tell ALADIN exactly what to inspect, calculate, and recommend when you click this preset..."
                  value={presetForm.promptTemplate}
                  onChange={(e) =>
                    setPresetForm((f) => ({ ...f, promptTemplate: e.target.value }))
                  }
                  className="h-9 px-3 rounded-[6px] bg-[#171717] border border-[#262626] focus:border-[#5BB2C9] text-xs text-[#F5F5F5] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2 flex items-end">
                <Button type="submit" variant="primary" size="md" icon={Plus} className="w-full h-9">
                  Save Preset
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 4: MY RULES (Rulebook + Emotion Patterns + Mind Reset)           */}
      {/* ==================================================================== */}
      {subTab === 'rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch animate-view-enter">
          {/* Left Separate Card: Personal Trading Rulebook */}
          <section className="lg:col-span-7 bg-[#171717] border border-[#242424] rounded-[8px] p-4 flex flex-col gap-4 h-full">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]">
                Personal Trading Rulebook ({rules.length})
              </h3>
              <p className="text-[11px] text-[#696969] mt-0.5">
                Rules pinned from ALADIN coaching sessions or written manually to keep you disciplined
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddRule(newRuleText, 'My Rule');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newRuleText}
                onChange={(e) => setNewRuleText(e.target.value)}
                placeholder="Write a clear, non-negotiable trading rule..."
                className="flex-1 min-w-0 h-9 px-3 rounded-[6px] bg-[#131313] border border-[#262626] focus:border-[#5BB2C9] text-xs text-[#F5F5F5] placeholder:text-[#5C5C5C] focus:outline-none"
              />
              <Button type="submit" variant="primary" size="sm" icon={Plus}>
                Add Rule
              </Button>
            </form>

            {rules.length === 0 ? (
              <div className="p-8 rounded-[6px] bg-[#131313] border border-[#222222] text-center flex flex-col items-center gap-2">
                <Bookmark className="w-5 h-5 text-[#5BB2C9]" />
                <div className="text-xs font-medium text-[#F5F5F5]">No pinned rules yet</div>
                <p className="text-[11px] text-[#7A7A7A] max-w-sm">
                  Add a rule above or click <strong>Pin Rule</strong> on any ALADIN AI reply in{' '}
                  <strong>AI Chat</strong>.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {rules.map((r, idx) => (
                  <div
                    key={r.id}
                    className="group p-3 rounded-[6px] bg-[#131313] border border-[#222222] flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="text-[11px] font-mono text-[#5BB2C9] mt-0.5 shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs text-[#F5F5F5] leading-relaxed">{r.text}</p>
                        <div className="text-[10px] font-mono text-[#696969] mt-1">
                          {r.category} · {formatDisplayDate(r.createdAt)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Delete rule"
                      onClick={() => handleDeleteRule(r.id)}
                      className="p-1.5 rounded text-[#696969] hover:text-[#E86D69] hover:bg-[#281414] opacity-70 group-hover:opacity-100 transition-all cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Right Column: 2 Stacked Separate Cards (Emotion Impact + 60s Reset) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Emotion Impact Card */}
            <section className="bg-[#171717] border border-[#242424] rounded-[8px] p-4 flex flex-col gap-3 flex-1">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]">
                  Logged Emotion Impact
                </h3>
                <p className="text-[11px] text-[#696969] mt-0.5">
                  How your recorded mindset keywords correlate with actual outcomes
                </p>
              </div>

              {emotionInsights.length === 0 ? (
                <div className="p-5 rounded-[6px] bg-[#131313] border border-[#222222] text-xs text-[#7A7A7A] leading-relaxed">
                  Log words like <code className="text-[#5BB2C9]">Calm</code>,{' '}
                  <code className="text-[#5BB2C9]">Focused</code>,{' '}
                  <code className="text-[#5BB2C9]">Hesitant</code>, or{' '}
                  <code className="text-[#5BB2C9]">Bored</code> in the <strong>Emotions</strong>{' '}
                  field of your trades to unlock mindset analytics here.
                </div>
              ) : (
                <div className="rounded-[6px] border border-[#222222] bg-[#131313] overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#202020] text-[10px] uppercase tracking-wider text-[#696969]">
                        <th className="px-3 py-2">Mindset</th>
                        <th className="px-3 py-2 text-right">Trades</th>
                        <th className="px-3 py-2 text-right">Win %</th>
                        <th className="px-3 py-2 text-right">Net</th>
                      </tr>
                    </thead>
                    <tbody>
                      {emotionInsights.map((e) => (
                        <tr
                          key={e.keyword}
                          className="border-b last:border-b-0 border-[#1E1E1E]"
                        >
                          <td className="px-3 py-2 font-medium text-[#F5F5F5] capitalize">
                            {e.keyword}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-[#A1A1AA]">
                            {e.count}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-[#CFCFCF]">
                            {e.winRate}%
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-mono font-semibold ${
                              e.net > 0
                                ? 'text-[#12B67F]'
                                : e.net < 0
                                ? 'text-[#E86D69]'
                                : 'text-[#8A8A8A]'
                            }`}
                          >
                            {formatMetric(e.net, unit)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Mind Decompression Card */}
            <section className="bg-[#171717] border border-[#242424] rounded-[8px] p-4 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-[6px] bg-[#131313] border border-[#262626] flex items-center justify-center text-[#5BB2C9] shrink-0">
                  <Wind className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]">
                    60-Second Mind Reset
                  </h3>
                  <p className="text-[11px] text-[#7A7A7A] mt-0.5 leading-relaxed">
                    Feeling fatigued or tilted? Run a guided 4-4-4 breathing pause before placing another trade.
                  </p>
                </div>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setBreathingOpen(true)}>
                Start
              </Button>
            </section>
          </div>
        </div>
      )}

      {/* Modals & Overlays */}
      <AladinSettingsModal
        open={settingsOpen}
        settings={aiSettings}
        onClose={() => setSettingsOpen(false)}
        onSaved={(next) => {
          setAiSettings(next);
          onToast?.({
            title: 'ALADIN AI settings saved',
            description: `Active engine: ${getProviderPill(next).label}`,
          });
        }}
      />

      {breathingOpen && <BreathingResetOverlay onClose={() => setBreathingOpen(false)} />}
    </div>
  );
}

function PresetDetailRow({ preset, dot = '#5BB2C9', disabled, onRun, onDelete }) {
  return (
    <div className="group p-3 rounded-[6px] bg-[#131313] border border-[#222222] hover:border-[#333333] flex items-center justify-between gap-3 transition-colors">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: dot }} />
          <span className="text-xs font-semibold text-[#F5F5F5] truncate">{preset.title}</span>
        </div>
        {preset.description && (
          <p className="text-[11px] text-[#7A7A7A] mt-1 pl-3.5 leading-snug">
            {preset.description}
          </p>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {onDelete && (
          <button
            type="button"
            aria-label="Delete custom preset"
            onClick={onDelete}
            className="p-1.5 rounded text-[#696969] hover:text-[#E86D69] hover:bg-[#281414] cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={onRun}
          className="h-7 px-2.5 rounded-[5px] bg-[#171717] hover:bg-[#222222] border border-[#2A2A2A] hover:border-[#5BB2C9]/65 text-[11px] font-medium text-[#CFCFCF] hover:text-[#5BB2C9] inline-flex items-center gap-1 cursor-pointer transition-colors"
        >
          <span>Run</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
