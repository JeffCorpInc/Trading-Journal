import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, PanelLeft, Plus, SlidersHorizontal } from 'lucide-react';
import Sidebar from './components/Sidebar';
import JournalTableView from './components/JournalTableView';
import { AnalyticsHubView, CockpitView } from './components/AnalyticsViews';
import TradeDrawer from './components/TradeDrawer';
import Lightbox from './components/Lightbox';
import BackupModal from './components/BackupModal';
import AccountsModal from './components/AccountsModal';
import BrokerSyncModal from './components/BrokerSyncModal';
import AladinAIView from './components/AladinAIView';
import {
  Button,
  EmptyState,
  Input,
  SegmentedTabs,
  SkeletonDashboard,
} from './components/ui/Primitives';
import { useToast } from './components/ui/Toast';
import {
  DEFAULT_UNIT_SETTINGS,
  computeAccountEquity,
  computePortfolioEquity,
  formatAccountSize,
  formatDisplayDate,
  formatMetric,
} from './utils/analytics';

const VIEW_TITLES = {
  cockpit: 'Dashboard',
  journal: 'Trades',
  analytics: 'Analytics',
  aladin: 'ALADIN AI',
};

const VIEW_SHORTCUTS = {
  '1': 'cockpit',
  '2': 'journal',
  '3': 'analytics',
  '4': 'aladin',
};

function getNYSessionInfo(now) {
  try {
    const ny24 = now.toLocaleTimeString('en-US', {
      timeZone: 'America/New_York',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });
    const nyTimeStr = now.toLocaleTimeString('en-US', {
      timeZone: 'America/New_York',
      hour12: true,
      hour: 'numeric',
      minute: '2-digit',
    });
    const [h, m] = ny24.split(':').map(Number);
    const mins = (h % 24) * 60 + m;

    let session = 'Market Open';
    let killzone = '';
    let active = true;
    const dayOfWeek = Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        weekday: 'short',
      })
        .format(now)
        .replace('Sat', '6')
        .replace('Sun', '0')
    );

    if (dayOfWeek === 6) {
      session = 'Weekend Closed';
      active = false;
    } else if (mins >= 20 * 60) {
      session = 'Asia Open';
      killzone = 'Asia';
    } else if (mins >= 2 * 60 && mins < 5 * 60) {
      session = 'London Open';
      killzone = 'London';
    } else if (mins >= 5 * 60 && mins < 8 * 60 + 30) {
      session = 'London Lunch';
      killzone = 'London Lunch';
    } else if (mins >= 8 * 60 + 30 && mins < 12 * 60) {
      session = 'NY AM Open';
      killzone = 'New York AM';
    } else if (mins >= 13 * 60 && mins < 16 * 60) {
      session = 'NY PM Open';
      killzone = 'New York PM';
    }

    return { nyTimeStr, session, killzone, active };
  } catch {
    return { nyTimeStr: '--:--', session: 'Market Open', killzone: '', active: true };
  }
}

function formatCompactAccount(size) {
  return formatAccountSize(size);
}

export default function App() {
  const pushToast = useToast();

  const [schema, setSchema] = useState(null);
  const [trades, setTrades] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [activeAccountId, setActiveAccountId] = useState('all');
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_UNIT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [activeView, setActiveView] = useState('cockpit');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Account Size / Default Risk % Popover
  const [acctMenuOpen, setAcctMenuOpen] = useState(false);
  const [acctSizeDraft, setAcctSizeDraft] = useState('10000');
  const [riskPctDraft, setRiskPctDraft] = useState('1');
  const acctMenuRef = useRef(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTrade, setEditingTrade] = useState(null);
  const [drawerDefaults, setDrawerDefaults] = useState({});

  const [lightbox, setLightbox] = useState(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingAladinPrompt, setPendingAladinPrompt] = useState(null);

  const [clock, setClock] = useState(() => new Date());
  const searchInputRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!acctMenuOpen) return;
    const onOutside = (e) => {
      if (acctMenuRef.current && !acctMenuRef.current.contains(e.target)) {
        setAcctMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [acctMenuOpen]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [schemaRes, tradesRes] = await Promise.all([
        fetch('/api/schema'),
        fetch('/api/trades'),
      ]);
      if (!schemaRes.ok || !tradesRes.ok) {
        throw new Error('Could not reach the local SQLite server.');
      }
      const schemaJson = await schemaRes.json();
      const tradesJson = await tradesRes.json();
      setSchema(schemaJson);
      setTrades(tradesJson.trades || []);
      const loadedAccounts = schemaJson.accounts || [];
      setAccounts(loadedAccounts);
      if (schemaJson.settings) {
        setSettings(schemaJson.settings);
        const savedAcctId = schemaJson.settings.activeAccountId;
        if (
          savedAcctId === 'all' ||
          loadedAccounts.some((a) => a.id === savedAcctId)
        ) {
          setActiveAccountId(savedAcctId);
        } else {
          setActiveAccountId(loadedAccounts[0]?.id || 'all');
        }
        setAcctSizeDraft(String(schemaJson.settings.accountSize));
        setRiskPctDraft(String(schemaJson.settings.defaultRiskPercent));
      }
    } catch (err) {
      setLoadError(err.message || 'Unable to load local trading database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Silent background refresh when returning to the browser tab from MT5 / cTrader
  useEffect(() => {
    const syncOnFocus = async () => {
      try {
        const [acctRes, tradesRes] = await Promise.all([
          fetch('/api/accounts'),
          fetch('/api/trades'),
        ]);
        if (acctRes.ok) {
          const aJson = await acctRes.json();
          if (Array.isArray(aJson.accounts)) setAccounts(aJson.accounts);
        }
        if (tradesRes.ok) {
          const tJson = await tradesRes.json();
          if (Array.isArray(tJson.trades)) setTrades(tJson.trades);
        }
      } catch {
        // Ignore transient focus fetch errors
      }
    };
    window.addEventListener('focus', syncOnFocus);
    return () => window.removeEventListener('focus', syncOnFocus);
  }, []);

  const updateSettings = useCallback(
    async (patch, notify = false) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      try {
        const res = await fetch('/api/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (res.ok && data.settings) {
          setSettings(data.settings);
          setAcctSizeDraft(String(data.settings.accountSize));
          setRiskPctDraft(String(data.settings.defaultRiskPercent));
          if (notify) {
            pushToast({
              title: 'Account parameters updated',
              description: `Account ${formatCompactAccount(
                data.settings.accountSize
              )} · Default Risk ${data.settings.defaultRiskPercent}%`,
            });
          }
        }
      } catch (err) {
        if (notify) {
          pushToast({
            title: 'Could not save settings',
            description: err.message,
            variant: 'error',
          });
        }
      }
    },
    [pushToast]
  );

  const activeAccount = useMemo(
    () =>
      activeAccountId === 'all'
        ? null
        : accounts.find((a) => a.id === activeAccountId) || accounts[0] || null,
    [accounts, activeAccountId]
  );

  const accountsById = useMemo(() => {
    const obj = {};
    for (const a of accounts) obj[a.id] = a;
    return obj;
  }, [accounts]);

  const accountEquities = useMemo(() => {
    const map = {};
    for (const a of accounts) {
      map[a.id] = computeAccountEquity(a, trades);
    }
    return map;
  }, [accounts, trades]);

  const portfolioEquity = useMemo(
    () => computePortfolioEquity(accounts, trades, activeAccountId),
    [accounts, trades, activeAccountId]
  );

  const effectiveSettings = useMemo(
    () => ({
      ...settings,
      accountSize: activeAccount
        ? activeAccount.accountSize
        : settings.accountSize,
      defaultRiskPercent: activeAccount
        ? activeAccount.defaultRiskPercent
        : settings.defaultRiskPercent,
      accountsById,
    }),
    [settings, activeAccount, accountsById]
  );

  const visibleTrades = useMemo(() => {
    if (activeAccountId === 'all' || !activeAccount) return trades;
    return trades.filter((t) => t.accountId === activeAccount.id);
  }, [trades, activeAccountId, activeAccount]);

  const handleSelectAccount = useCallback(
    (nextAcctId) => {
      setActiveAccountId(nextAcctId);
      updateSettings({ activeAccountId: nextAcctId });
    },
    [updateSettings]
  );

  const handleCreateAccount = async (payload) => {
    const res = await fetch('/api/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to create account');
    setAccounts(data.accounts || []);
    if (data.account?.id) {
      handleSelectAccount(data.account.id);
    }
    pushToast({
      title: `Created "${data.account.name}"`,
      description: `${formatCompactAccount(data.account.accountSize)} · ${data.account.defaultRiskPercent}% risk`,
    });
  };

  const handleUpdateAccount = async (id, payload) => {
    const res = await fetch(`/api/accounts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update account');
    setAccounts(data.accounts || []);
    pushToast({
      title: `Updated "${data.account.name}"`,
      description: `${formatCompactAccount(data.account.accountSize)} · ${data.account.defaultRiskPercent}% risk`,
    });
  };

  const handleDeleteAccount = async (id, mode = 'reassign') => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/accounts/${id}?mode=${mode}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete account');
      setAccounts(data.accounts || []);
      setTrades(data.trades || []);
      if (data.settings) {
        setSettings(data.settings);
        setActiveAccountId(
          data.settings.activeAccountId || data.accounts?.[0]?.id || 'all'
        );
      }
      pushToast({
        title: data.resetLast ? 'Portfolio reset' : 'Portfolio deleted',
        description: data.resetLast
          ? 'Cleared portfolio and created a fresh default account.'
          : mode === 'delete-trades'
          ? 'Removed portfolio and all its trades.'
          : 'Removed portfolio and moved its trades.',
        variant: 'info',
      });
    } catch (err) {
      pushToast({
        title: 'Delete failed',
        description: err.message,
        variant: 'error',
      });
    } finally {
      setDeleting(false);
      setConfirmDeleteAccount(null);
    }
  };

  const handleSaveAccountPopover = (e) => {
    e.preventDefault();
    const size = Number(acctSizeDraft);
    const risk = Number(riskPctDraft);
    if (!Number.isFinite(size) || size <= 0 || !Number.isFinite(risk) || risk <= 0) {
      pushToast({
        title: 'Invalid values',
        description: 'Enter positive numbers for Account Size and Risk %.',
        variant: 'error',
      });
      return;
    }
    if (activeAccount) {
      handleUpdateAccount(activeAccount.id, {
        accountSize: size,
        defaultRiskPercent: risk,
      });
    } else {
      updateSettings({ accountSize: size, defaultRiskPercent: risk }, true);
    }
    setAcctMenuOpen(false);
  };

  const openNewTrade = useCallback(
    (defaults = {}) => {
      const ny = getNYSessionInfo(new Date());
      const validSessions = ['Asia', 'London', 'London Lunch', 'New York AM', 'New York PM'];
      setEditingTrade(null);
      setDrawerDefaults({
        accountId: activeAccount?.id || accounts[0]?.id || 'acct-main',
        session: validSessions.includes(ny.killzone) ? ny.killzone : '',
        ...defaults,
      });
      setDrawerOpen(true);
    },
    [activeAccount, accounts]
  );

  const openEditTrade = useCallback((trade) => {
    setEditingTrade(trade);
    setDrawerDefaults({});
    setDrawerOpen(true);
  }, []);

  const focusJournalSearch = useCallback(() => {
    setActiveView('journal');
    setTimeout(() => searchInputRef.current?.focus(), 40);
  }, []);

  const handleAskAladin = useCallback(({ trade = null, prompt = '', label = '', topic = 'review' } = {}) => {
    setDrawerOpen(false);
    setPendingAladinPrompt({ trade, prompt, label, topic });
    setActiveView('aladin');
  }, []);

  // Global keyboard shortcuts (1-3 views, N new trade, / search, [ sidebar)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const isTyping =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        document.activeElement?.isContentEditable;

      if (e.key === 'Escape') {
        if (lightbox) setLightbox(null);
        else if (confirmDelete) setConfirmDelete(null);
        else if (confirmDeleteAccount) setConfirmDeleteAccount(null);
        else if (accountsOpen) setAccountsOpen(false);
        else if (syncOpen) setSyncOpen(false);
        else if (backupOpen) setBackupOpen(false);
        else if (acctMenuOpen) setAcctMenuOpen(false);
        else if (drawerOpen) setDrawerOpen(false);
        else if (mobileNavOpen) setMobileNavOpen(false);
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        openNewTrade();
      } else if (e.key === '/') {
        e.preventDefault();
        focusJournalSearch();
      } else if (e.key === '[') {
        e.preventDefault();
        setSidebarCollapsed((c) => !c);
      } else if (VIEW_SHORTCUTS[e.key]) {
        e.preventDefault();
        setActiveView(VIEW_SHORTCUTS[e.key]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    drawerOpen,
    lightbox,
    backupOpen,
    accountsOpen,
    syncOpen,
    acctMenuOpen,
    confirmDelete,
    confirmDeleteAccount,
    mobileNavOpen,
    openNewTrade,
    focusJournalSearch,
  ]);

  const handleSaveTrade = async (payload) => {
    const isEditing = Boolean(editingTrade);
    const url = isEditing ? `/api/trades/${editingTrade.id}` : '/api/trades';
    const method = isEditing ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to save trade');

    if (isEditing) {
      setTrades((prev) => prev.map((t) => (t.id === data.trade.id ? data.trade : t)));
      pushToast({
        title: `Updated ${data.trade.asset}`,
        description: `Saved changes for ${formatDisplayDate(data.trade.dateStart)}.`,
      });
    } else {
      setTrades((prev) => [data.trade, ...prev]);
      pushToast({
        title: `Logged ${data.trade.asset}`,
        description: `Recorded execution on ${formatDisplayDate(data.trade.dateStart)}.`,
      });
    }
  };

  const handleDuplicateTrade = async (id) => {
    try {
      const res = await fetch(`/api/trades/${id}/duplicate`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not duplicate trade');
      if (data.trade) {
        setTrades((prev) => [data.trade, ...prev]);
        pushToast({
          title: `Duplicated ${data.trade.asset}`,
          description: 'Created a copy in your local SQLite ledger.',
        });
      }
    } catch (err) {
      pushToast({ title: 'Duplicate failed', description: err.message, variant: 'error' });
    }
  };

  const executeDeleteTrade = async (trade) => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/trades/${trade.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete request failed');
      setTrades((prev) => prev.filter((t) => t.id !== trade.id));
      pushToast({
        title: `Deleted ${trade.asset}`,
        description: `Removed ${formatDisplayDate(trade.dateStart)} execution.`,
        variant: 'info',
      });
    } catch (err) {
      pushToast({ title: 'Delete failed', description: err.message, variant: 'error' });
    } finally {
      setDeleting(false);
      setConfirmDelete(null);
    }
  };

  const handleAddCustomOption = async (field, name) => {
    const res = await fetch('/api/options', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ field, name, color: 'blue' }),
    });
    const data = await res.json();
    if (res.ok && data.selectOptions) {
      setSchema((prev) => ({ ...prev, selectOptions: data.selectOptions }));
      pushToast({
        title: `Added "${name}"`,
        description: `Saved custom option under ${field}.`,
      });
    }
  };

  const handleDeleteCustomOption = async (field, name) => {
    const res = await fetch('/api/options', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ field, name }),
    });
    const data = await res.json();
    if (res.ok && data.selectOptions) {
      setSchema((prev) => ({ ...prev, selectOptions: data.selectOptions }));
      pushToast({
        title: `Removed "${name}"`,
        description: `Deleted custom tag from ${field}.`,
        variant: 'info',
      });
    }
  };

  const existingAssets = useMemo(
    () => Array.from(new Set(trades.map((t) => t.asset).filter(Boolean))).sort(),
    [trades]
  );

  const { nyTimeStr, session: marketLabel, active: marketActive } = getNYSessionInfo(clock);
  const selectOptions = schema?.selectOptions || {};
  const pageTitle = VIEW_TITLES[activeView] || 'Dashboard';
  const unit = settings.displayUnit || 'rr';
  const brandName = settings.brandName || 'medhi_jaff';

  useEffect(() => {
    document.title = `${brandName} | ${pageTitle}`;
  }, [brandName, pageTitle]);

  const toggleSidebarButton = () => {
    if (window.innerWidth < 1024) {
      setMobileNavOpen((o) => !o);
    } else {
      setSidebarCollapsed((c) => !c);
    }
  };

  return (
    <div className="h-[100dvh] overflow-hidden flex bg-[#0A0A0A] text-[#F5F5F5] font-sans">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2.5 focus:left-2.5 focus:z-[90] focus:px-3 focus:py-1.5 focus:rounded-[6px] focus:bg-[#E5E5E5] focus:text-[#0A0A0A] focus:text-xs focus:font-semibold"
      >
        Skip to workspace
      </a>

      {/* Left Sidebar (3 focused views + Account Switcher) */}
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        tradesCount={visibleTrades.length}
        brandName={brandName}
        onRenameBrand={(nextName) => {
          updateSettings({ brandName: nextName });
          pushToast({
            title: `Renamed to ${nextName}`,
            description: 'Updated across sidebar, calendar, and Flex Cards.',
          });
        }}
        accounts={accounts}
        accountEquities={accountEquities}
        portfolioEquity={portfolioEquity}
        activeAccountId={activeAccountId}
        onSelectAccount={handleSelectAccount}
        onOpenAccounts={() => setAccountsOpen(true)}
        onRequestDeleteAccount={(acct) => setConfirmDeleteAccount(acct)}
        onOpenSync={() => setSyncOpen(true)}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onOpenBackup={() => setBackupOpen(true)}
      />

      {/* Right Main Column (Header fixed at top, only main workspace scrolls) */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden bg-[#0A0A0A]">
        {/* Top Header: Title + Global [RR | % | $] Switcher + Account Config + Session + New Trade */}
        <header className="shrink-0 z-[var(--z-header)] h-12 bg-[#0A0A0A]/95 backdrop-blur-xs border-b border-[#1E1E1E] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleSidebarButton}
              aria-label="Toggle sidebar navigation"
              title="Toggle sidebar (Shortcut: [)"
              className="p-1.5 -ml-1 rounded-[5px] text-[#8A8A8A] hover:text-[#F5F5F5] hover:bg-[#171717] transition-colors cursor-pointer"
            >
              <PanelLeft className="w-4 h-4 stroke-[1.7]" />
            </button>
            <span className="h-4 w-px bg-[#242424]" aria-hidden="true" />
            <h1 className="text-[13.5px] font-medium text-[#F5F5F5] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Global Display Unit Switcher: RR | % | $ */}
            <SegmentedTabs
              tier="scope"
              ariaLabel="Display unit"
              value={unit}
              onChange={(nextUnit) => updateSettings({ displayUnit: nextUnit })}
              items={[
                { id: 'rr', label: 'RR' },
                { id: 'pct', label: '%' },
                { id: 'usd', label: '$' },
              ]}
            />

            {/* Flexible Account Size & Risk % Popover Trigger */}
            <div ref={acctMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  if (!activeAccount) {
                    setAccountsOpen(true);
                    return;
                  }
                  setAcctSizeDraft(String(activeAccount.accountSize));
                  setRiskPctDraft(String(activeAccount.defaultRiskPercent));
                  setAcctMenuOpen((o) => !o);
                }}
                title={
                  activeAccount
                    ? `${activeAccount.name} · Start: ${formatCompactAccount(
                        portfolioEquity.startBalance
                      )} · Net: ${formatMetric(
                        portfolioEquity.netDollars,
                        'usd',
                        2
                      )} · Updated Equity: ${formatCompactAccount(
                        portfolioEquity.currentEquity
                      )}`
                    : `Total Portfolio Equity: ${formatCompactAccount(
                        portfolioEquity.currentEquity
                      )} (${accounts.length} accounts)`
                }
                className="h-8 px-2.5 rounded-[6px] bg-[#141414] hover:bg-[#1E1E1E] border border-[#262626] hover:border-[#363636] text-[11px] text-[#CFCFCF] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <SlidersHorizontal className="w-3 h-3 text-[#7A7A7A]" />
                <span className="hidden sm:inline">
                  {activeAccount
                    ? `${formatCompactAccount(portfolioEquity.currentEquity)} · ${activeAccount.defaultRiskPercent}%`
                    : `${formatCompactAccount(portfolioEquity.currentEquity)} · ${accounts.length} Accts`}
                </span>
              </button>

              {acctMenuOpen && (
                <form
                  onSubmit={handleSaveAccountPopover}
                  className="absolute right-0 mt-1.5 w-64 z-[var(--z-dropdown)] bg-[#171717] border border-[#2C2C2C] rounded-[8px] p-3.5 shadow-[var(--shadow-popover)] animate-modal-enter flex flex-col gap-3"
                >
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#F5F5F5]">
                      Account Parameters
                    </div>
                    <p className="text-[10.5px] text-[#7A7A7A] mt-0.5 leading-snug">
                      Used to auto-convert RR into % and $ when no per-trade override is set.
                    </p>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="acct-size-input"
                      className="text-[10.5px] uppercase tracking-wider text-[#8A8A8A]"
                    >
                      Account Size ($)
                    </label>
                    <Input
                      id="acct-size-input"
                      type="number"
                      step="any"
                      min="1"
                      value={acctSizeDraft}
                      onChange={(e) => setAcctSizeDraft(e.target.value)}
                      placeholder="10000"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="risk-pct-input"
                      className="text-[10.5px] uppercase tracking-wider text-[#8A8A8A]"
                    >
                      Default Risk / Trade (%)
                    </label>
                    <Input
                      id="risk-pct-input"
                      type="number"
                      step="any"
                      min="0.01"
                      value={riskPctDraft}
                      onChange={(e) => setRiskPctDraft(e.target.value)}
                      placeholder="1"
                    />
                  </div>

                  <div className="text-[10.5px] text-[#7A7A7A] bg-[#131313] border border-[#222222] rounded-[5px] px-2.5 py-1.5">
                    1R = {Number(riskPctDraft) || 0}% = $
                    {(
                      ((Number(acctSizeDraft) || 0) * (Number(riskPctDraft) || 0)) /
                      100
                    ).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-0.5">
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => setAcctMenuOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="xs">
                      Apply
                    </Button>
                  </div>
                </form>
              )}
            </div>

            <div
              title={`New York Time: ${nyTimeStr} EST`}
              className={`hidden md:inline-flex h-8 px-3 rounded-full border items-center gap-2 text-[11px] font-medium ${
                marketActive
                  ? 'bg-[#061E16] border-[#183028] text-[#10B981]'
                  : 'bg-[#171717] border-[#262626] text-[#8A8A8A]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  marketActive ? 'bg-[#10B981]' : 'bg-[#666666]'
                }`}
              />
              <span>{marketLabel}</span>
              <span className="hidden xl:inline text-[#10B981]/70">· {nyTimeStr}</span>
            </div>

            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => openNewTrade()}
              title="Log new trade (Shortcut: N)"
            >
              <span className="hidden sm:inline">New Trade</span>
              <span className="sm:hidden">New</span>
            </Button>
          </div>
        </header>

        {/* Main Workspace Canvas (Locked split for Trades, native scroll for Dashboard, Analytics & ALADIN AI) */}
        <main
          id="main-workspace"
          className={
            activeView === 'journal' && !loading && !loadError
              ? 'flex-1 min-h-0 overflow-hidden flex flex-col'
              : 'flex-1 overflow-y-auto'
          }
        >
          <div
            className={
              activeView === 'journal' && !loading && !loadError
                ? 'w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-4 flex-1 min-h-0 flex flex-col'
                : 'w-full max-w-[1520px] mx-auto px-4 sm:px-6 py-5 flex flex-col gap-4'
            }
          >
          {loading ? (
            <SkeletonDashboard />
          ) : loadError ? (
            <div className="bg-[#171717] border border-[#3D1F1F] rounded-[8px]">
              <EmptyState
                icon={AlertTriangle}
                title="Local SQLite connection unavailable"
                description={loadError}
                actionLabel="Retry Connection"
                onAction={loadData}
              />
            </div>
          ) : (
            <div
              key={
                activeView === 'aladin'
                  ? 'aladin-sanctuary'
                  : `${activeView}-${activeAccountId}`
              }
              className={
                activeView === 'journal'
                  ? 'flex-1 min-h-0 flex flex-col animate-view-enter'
                  : 'animate-view-enter'
              }
            >
              {activeView === 'cockpit' && (
                <CockpitView
                  trades={visibleTrades}
                  unit={unit}
                  settings={effectiveSettings}
                  portfolioEquity={portfolioEquity}
                  brandName={brandName}
                  accountName={activeAccount ? activeAccount.name : 'All Accounts'}
                  onEditTrade={openEditTrade}
                  onNewTrade={openNewTrade}
                  onAskAladin={handleAskAladin}
                />
              )}

              {activeView === 'journal' && (
                <JournalTableView
                  trades={visibleTrades}
                  selectOptions={selectOptions}
                  unit={unit}
                  settings={effectiveSettings}
                  showAccountBadge={activeAccountId === 'all' && accounts.length > 1}
                  accountsById={accountsById}
                  searchInputRef={searchInputRef}
                  onNewTrade={openNewTrade}
                  onEditTrade={openEditTrade}
                  onDuplicateTrade={handleDuplicateTrade}
                  onDeleteTrade={(t) => setConfirmDelete(t)}
                  onOpenLightbox={(images, index, title) =>
                    setLightbox({ images, index, title })
                  }
                />
              )}

              {activeView === 'analytics' && (
                <AnalyticsHubView
                  trades={visibleTrades}
                  selectOptions={selectOptions}
                  unit={unit}
                  settings={effectiveSettings}
                  onNewTrade={openNewTrade}
                />
              )}

              {activeView === 'aladin' && (
                <AladinAIView
                  trades={visibleTrades}
                  activeAccountId={activeAccountId}
                  accountName={activeAccount ? activeAccount.name : 'All Accounts'}
                  unit={unit}
                  settings={effectiveSettings}
                  pendingPrompt={pendingAladinPrompt}
                  onClearPendingPrompt={() => setPendingAladinPrompt(null)}
                  onOpenTrade={openEditTrade}
                  onOpenLightbox={(images, index, title) =>
                    setLightbox({ images, index, title })
                  }
                  onToast={pushToast}
                />
              )}
            </div>
          )}
          </div>
        </main>
      </div>

      {/* Centered Floating Trade Modal */}
      <TradeDrawer
        open={drawerOpen}
        trade={editingTrade}
        defaults={drawerDefaults}
        existingAssets={existingAssets}
        selectOptions={selectOptions}
        accounts={accounts}
        settings={effectiveSettings}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSaveTrade}
        onDelete={(t) => setConfirmDelete(t)}
        onAddCustomOption={handleAddCustomOption}
        onDeleteCustomOption={handleDeleteCustomOption}
        onOpenLightbox={(images, index, title) => setLightbox({ images, index, title })}
        onAskAladin={handleAskAladin}
      />

      {/* Broker Auto-Sync Modal (MT5 / cTrader / Exness) */}
      <BrokerSyncModal
        open={syncOpen}
        accounts={accounts}
        activeAccountId={activeAccountId}
        onClose={() => {
          setSyncOpen(false);
          loadData();
        }}
        onSynced={(updatedTrades, importedCount) => {
          setTrades(updatedTrades);
          pushToast({
            title: 'Broker sync complete',
            description: `Imported ${importedCount} new trade(s).`,
          });
        }}
      />

      {/* Manage Trading Accounts Modal */}
      <AccountsModal
        open={accountsOpen}
        accounts={accounts}
        accountEquities={accountEquities}
        trades={trades}
        activeAccountId={activeAccountId}
        onClose={() => setAccountsOpen(false)}
        onSelectAccount={handleSelectAccount}
        onCreateAccount={handleCreateAccount}
        onUpdateAccount={handleUpdateAccount}
        onRequestDeleteAccount={(acct) => setConfirmDeleteAccount(acct)}
      />

      {/* Delete Portfolio Confirmation Modal */}
      {confirmDeleteAccount && (() => {
        const acctTradesCount = trades.filter(
          (t) => t.accountId === confirmDeleteAccount.id
        ).length;
        const isLastAccount = accounts.length <= 1;
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-dialog-title"
            className="fixed inset-0 z-[75] bg-[var(--bg-overlay)] backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !deleting && setConfirmDeleteAccount(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#171717] border border-[#2C2C2C] rounded-[8px] p-5 shadow-[var(--shadow-modal)] animate-modal-enter"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-[6px] bg-[#281414] border border-[#3D1F1F] flex items-center justify-center text-[#E86D69] shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3
                    id="delete-account-dialog-title"
                    className="text-xs font-semibold text-[#F5F5F5]"
                  >
                    {isLastAccount ? 'Reset portfolio?' : 'Delete portfolio?'}
                  </h3>
                  <p className="text-xs text-[#8A8A8A] mt-1 leading-relaxed">
                    {isLastAccount ? (
                      <>
                        This is your only portfolio. Deleting{' '}
                        <strong className="text-[#F5F5F5]">
                          {confirmDeleteAccount.name}
                        </strong>{' '}
                        will permanently delete its{' '}
                        <strong className="text-[#F5F5F5]">{acctTradesCount}</strong>{' '}
                        trade(s) and reset to a fresh empty account.
                      </>
                    ) : (
                      <>
                        Remove{' '}
                        <strong className="text-[#F5F5F5]">
                          {confirmDeleteAccount.name}
                        </strong>{' '}
                        ({acctTradesCount}{' '}
                        {acctTradesCount === 1 ? 'trade' : 'trades'})? You can move its
                        trades to another portfolio or delete everything permanently.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 mt-5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={deleting}
                  onClick={() => setConfirmDeleteAccount(null)}
                >
                  Cancel
                </Button>
                {!isLastAccount && acctTradesCount > 0 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={deleting}
                    onClick={() =>
                      handleDeleteAccount(confirmDeleteAccount.id, 'reassign')
                    }
                  >
                    Move Trades &amp; Delete
                  </Button>
                )}
                <Button
                  variant="danger"
                  size="sm"
                  loading={deleting}
                  onClick={() =>
                    handleDeleteAccount(confirmDeleteAccount.id, 'delete-trades')
                  }
                >
                  {isLastAccount
                    ? 'Reset & Delete Trades'
                    : acctTradesCount > 0
                    ? 'Delete All'
                    : 'Delete Portfolio'}
                </Button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Fullscreen Chart Screenshot Lightbox */}
      <Lightbox
        state={lightbox}
        onClose={() => setLightbox(null)}
        onChangeIndex={(idx) =>
          setLightbox((prev) => (prev ? { ...prev, index: idx } : null))
        }
      />

      {/* Backup & Import Modal */}
      <BackupModal
        open={backupOpen}
        storage={schema?.storage}
        tradesCount={trades.length}
        onClose={() => setBackupOpen(false)}
        onImported={(updatedTrades, count) => {
          setTrades(updatedTrades);
          pushToast({
            title: 'Import complete',
            description: `Imported ${count} trade record(s) into local SQLite.`,
          });
        }}
      />

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-[var(--z-modal)] bg-[var(--bg-overlay)] backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deleting && setConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#171717] border border-[#2C2C2C] rounded-[8px] p-5 shadow-[var(--shadow-modal)] animate-modal-enter"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-[6px] bg-[#281414] border border-[#3D1F1F] flex items-center justify-center text-[#E86D69] shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 id="delete-dialog-title" className="text-xs font-semibold text-[#F5F5F5]">
                  Delete trade execution?
                </h3>
                <p className="text-xs text-[#8A8A8A] mt-1 leading-relaxed">
                  Permanently remove{' '}
                  <strong className="text-[#F5F5F5]">{confirmDelete.asset}</strong> (
                  {formatDisplayDate(confirmDelete.dateStart)}) from your local SQLite database?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 mt-5">
              <Button
                variant="secondary"
                size="sm"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={deleting}
                onClick={() => executeDeleteTrade(confirmDelete)}
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
