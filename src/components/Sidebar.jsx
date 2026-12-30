import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronsUpDown,
  Database,
  Layers,
  LayoutGrid,
  Plug,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';

export function splitBrandName(rawName = 'medhi_jaff') {
  const clean = String(rawName || 'medhi_jaff').trim() || 'medhi_jaff';
  const idx = clean.indexOf('_');
  if (idx === -1) return { prefix: clean, suffix: '' };
  return { prefix: clean.slice(0, idx), suffix: clean.slice(idx) };
}

export function BrandNameText({ name = 'medhi_jaff', className = '' }) {
  const { prefix, suffix } = splitBrandName(name);
  return (
    <span className={`font-bold tracking-tight ${className}`}>
      <span className="text-[#F5F5F5]">{prefix}</span>
      {suffix && <span className="text-[#5BB2C9]">{suffix}</span>}
    </span>
  );
}

export function BrandLogoMark({ size = 'md' }) {
  const dim = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  return (
    <svg viewBox="0 0 24 24" className={`${dim} shrink-0`} aria-hidden="true">
      <rect
        x="3.5"
        y="3.5"
        width="10"
        height="10"
        rx="2.6"
        fill="none"
        stroke="#5BB2C9"
        strokeWidth="2.1"
      />
      <rect
        x="10.5"
        y="10.5"
        width="10"
        height="10"
        rx="2.6"
        fill="none"
        stroke="#9897F3"
        strokeWidth="2.1"
      />
    </svg>
  );
}

import { formatAccountSize } from '../utils/analytics';

function formatCompactMoney(val) {
  return formatAccountSize(val);
}

export default function Sidebar({
  activeView,
  onSelectView,
  tradesCount = 0,
  brandName = 'medhi_jaff',
  onRenameBrand,
  accounts = [],
  accountEquities = {},
  portfolioEquity = null,
  activeAccountId = 'all',
  onSelectAccount,
  onOpenAccounts,
  onRequestDeleteAccount,
  onOpenSync,
  collapsed = false,
  mobileOpen = false,
  onCloseMobile,
  onOpenBackup,
}) {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState(false);
  const [brandDraft, setBrandDraft] = useState(brandName);
  const switcherRef = useRef(null);
  const brandInputRef = useRef(null);

  useEffect(() => {
    setBrandDraft(brandName);
  }, [brandName]);

  useEffect(() => {
    if (editingBrand) {
      brandInputRef.current?.focus();
      brandInputRef.current?.select();
    }
  }, [editingBrand]);

  const commitBrandEdit = () => {
    const clean = brandDraft.trim().slice(0, 32);
    setEditingBrand(false);
    if (clean && clean !== brandName) {
      onRenameBrand?.(clean);
    } else {
      setBrandDraft(brandName);
    }
  };

  useEffect(() => {
    if (!switcherOpen) return;
    const onOutside = (e) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target)) {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [switcherOpen]);

  const handleNav = (viewId) => {
    onSelectView(viewId);
    onCloseMobile?.();
  };

  const activeAccount =
    activeAccountId === 'all'
      ? null
      : accounts.find((a) => a.id === activeAccountId) || accounts[0] || null;

  const navItems = [
    { id: 'cockpit', label: 'Dashboard', icon: LayoutGrid, shortcut: '1' },
    {
      id: 'journal',
      label: 'Trades',
      icon: TrendingUp,
      shortcut: '2',
      badge: tradesCount > 0 ? String(tradesCount) : undefined,
    },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, shortcut: '3' },
    { id: 'aladin', label: 'ALADIN AI', icon: Sparkles, shortcut: '4', accent: true },
  ];

  const sidebarContent = (
    <div className="w-[236px] h-full bg-[#171717] border-r border-[#222222] flex flex-col justify-between select-none text-xs">
      {/* Top Brand + Account Switcher + 3 Core Nav Links */}
      <div className="flex-1 overflow-y-auto">
        <div className="h-12 px-5 flex items-center justify-between border-b border-[#202020]">
          {editingBrand ? (
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <BrandLogoMark />
              <input
                ref={brandInputRef}
                type="text"
                maxLength={32}
                value={brandDraft}
                onChange={(e) => setBrandDraft(e.target.value)}
                onBlur={commitBrandEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitBrandEdit();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setBrandDraft(brandName);
                    setEditingBrand(false);
                  }
                }}
                aria-label="Edit brand name"
                className="w-full min-w-0 bg-[#0F0F0F] border border-[#5BB2C9]/70 rounded-[5px] px-2 py-1 text-[13px] font-bold text-[#F5F5F5] focus:outline-none"
              />
            </div>
          ) : (
            <button
              type="button"
              title="Click for Dashboard · Triple-click to rename"
              onClick={(e) => {
                if (e.detail === 3) {
                  e.preventDefault();
                  setBrandDraft(brandName);
                  setEditingBrand(true);
                  return;
                }
                if (e.detail === 1) handleNav('cockpit');
              }}
              className="inline-flex items-center gap-2.5 text-left cursor-pointer group min-w-0"
            >
              <BrandLogoMark />
              <BrandNameText name={brandName} className="text-[14px] truncate" />
            </button>
          )}

          {mobileOpen && (
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={onCloseMobile}
              className="lg:hidden p-1 rounded text-[#7A7A7A] hover:text-[#F5F5F5] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Account Switcher Dropdown */}
        <div ref={switcherRef} className="px-2.5 pt-3 pb-2 relative border-b border-[#202020]">
          <button
            type="button"
            aria-expanded={switcherOpen}
            onClick={() => setSwitcherOpen((o) => !o)}
            className="w-full px-2.5 py-2 rounded-[6px] bg-[#131313] hover:bg-[#1E1E1E] border border-[#242424] hover:border-[#333333] flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              {activeAccount ? (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: activeAccount.color || '#5BB2C9' }}
                />
              ) : (
                <Layers className="w-3.5 h-3.5 text-[#5BB2C9] shrink-0" />
              )}
              <div className="min-w-0 text-left">
                <div className="text-[11.5px] font-semibold text-[#F5F5F5] truncate leading-tight">
                  {activeAccount ? activeAccount.name : 'All Accounts'}
                </div>
                <div className="text-[10px] text-[#7A7A7A] truncate mt-0.5 leading-tight">
                  {activeAccount ? (
                    (() => {
                      const eq = accountEquities[activeAccount.id];
                      const bal = eq ? eq.currentEquity : activeAccount.accountSize;
                      const pct = eq ? eq.growthPct : 0;
                      const brokerBal = activeAccount.brokerBalance;
                      const diff =
                        brokerBal && brokerBal > 0
                          ? Number((brokerBal - bal).toFixed(2))
                          : 0;
                      const hasDrift = brokerBal > 0 && Math.abs(diff) >= 0.5;
                      return (
                        <span
                          title={
                            brokerBal > 0
                              ? `Journal: ${formatCompactMoney(bal)} | Live Broker: ${formatCompactMoney(brokerBal)}${hasDrift ? ` (Δ ${diff > 0 ? '+' : ''}$${diff.toFixed(2)})` : ''}`
                              : undefined
                          }
                        >
                          {formatCompactMoney(bal)}{' '}
                          <span
                            className={
                              pct > 0
                                ? 'text-[#12B67F]'
                                : pct < 0
                                ? 'text-[#E86D69]'
                                : 'text-[#696969]'
                            }
                          >
                            ({pct > 0 ? '+' : ''}
                            {pct.toFixed(1)}%)
                          </span>
                          {hasDrift && (
                            <span className="text-[#EC9B20] ml-1">
                              · Broker {formatCompactMoney(brokerBal)}
                            </span>
                          )}
                        </span>
                      );
                    })()
                  ) : portfolioEquity ? (
                    <span>
                      {formatCompactMoney(portfolioEquity.currentEquity)} · {accounts.length} accts
                    </span>
                  ) : (
                    `${accounts.length} accounts combined`
                  )}
                </div>
              </div>
            </div>
            <ChevronsUpDown className="w-3.5 h-3.5 text-[#696969] shrink-0" />
          </button>

          {switcherOpen && (
            <div className="absolute left-2.5 right-2.5 mt-1.5 z-[var(--z-dropdown)] bg-[#141414] border border-[#2C2C2C] rounded-[8px] shadow-[var(--shadow-popover)] p-1.5 flex flex-col gap-0.5 animate-modal-enter">
              {/* All Accounts Combined Option */}
              <button
                type="button"
                onClick={() => {
                  onSelectAccount?.('all');
                  setSwitcherOpen(false);
                }}
                className={`w-full px-2.5 py-2 rounded-[5px] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                  activeAccountId === 'all'
                    ? 'bg-[#242424] text-[#F5F5F5]'
                    : 'text-[#A1A1AA] hover:bg-[#1E1E1E] hover:text-[#F5F5F5]'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Layers className="w-3.5 h-3.5 text-[#5BB2C9] shrink-0" />
                  <span className="truncate font-medium">All Accounts</span>
                </span>
                {activeAccountId === 'all' && (
                  <Check className="w-3.5 h-3.5 text-[#5BB2C9] shrink-0" />
                )}
              </button>

              <div className="my-1 border-t border-[#222222]" />

              {/* Individual Accounts with Updated Equity + Delete Icon */}
              {accounts.map((acct) => {
                const selected = activeAccountId === acct.id;
                const eq = accountEquities[acct.id];
                const eqVal = eq ? eq.currentEquity : acct.accountSize;
                const growth = eq ? eq.growthPct : 0;
                return (
                  <div
                    key={acct.id}
                    className={`group w-full rounded-[5px] flex items-center justify-between gap-1 transition-colors ${
                      selected
                        ? 'bg-[#242424] text-[#F5F5F5]'
                        : 'text-[#A1A1AA] hover:bg-[#1E1E1E] hover:text-[#F5F5F5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAccount?.(acct.id);
                        setSwitcherOpen(false);
                      }}
                      className="flex-1 min-w-0 px-2.5 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: acct.color || '#5BB2C9' }}
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-medium leading-tight">
                            {acct.name}
                          </span>
                          <span className="block text-[10px] text-[#696969] leading-tight mt-0.5">
                            {formatCompactMoney(eqVal)}{' '}
                            <span
                              className={
                                growth > 0
                                  ? 'text-[#12B67F]'
                                  : growth < 0
                                  ? 'text-[#E86D69]'
                                  : ''
                              }
                            >
                              ({growth > 0 ? '+' : ''}
                              {growth.toFixed(1)}%)
                            </span>
                          </span>
                        </span>
                      </span>
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-[#5BB2C9] shrink-0" />
                      )}
                    </button>

                    {onRequestDeleteAccount && (
                      <button
                        type="button"
                        title={`Delete portfolio "${acct.name}"`}
                        aria-label={`Delete portfolio ${acct.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSwitcherOpen(false);
                          onRequestDeleteAccount(acct);
                        }}
                        className="p-1.5 mr-1 rounded-[4px] text-[#666666] hover:text-[#E86D69] hover:bg-[#281414] opacity-70 group-hover:opacity-100 transition-all cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}

              <div className="my-1 border-t border-[#222222]" />

              <button
                type="button"
                onClick={() => {
                  setSwitcherOpen(false);
                  onCloseMobile?.();
                  onOpenAccounts?.();
                }}
                className="w-full px-2.5 py-1.5 rounded-[5px] text-[#CFCFCF] hover:text-[#FFFFFF] hover:bg-[#1E1E1E] flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[#5BB2C9]" />
                <span>Add / Manage Accounts</span>
              </button>
            </div>
          )}
        </div>

        <nav aria-label="Primary navigation" className="px-2.5 py-3 flex flex-col gap-1">
          {navItems.map((item) => (
            <NavRow
              key={item.id}
              icon={item.icon}
              label={item.label}
              shortcut={item.shortcut}
              badge={item.badge}
              accent={item.accent}
              active={activeView === item.id}
              onClick={() => handleNav(item.id)}
            />
          ))}
        </nav>
      </div>

      {/* Bottom Data & Sync Utilities */}
      <div className="p-2.5 border-t border-[#202020] bg-[#171717] flex flex-col gap-0.5">
        <button
          type="button"
          onClick={() => {
            onCloseMobile?.();
            onOpenSync?.();
          }}
          className="w-full h-[34px] px-2.5 rounded-[6px] text-[#848484] hover:text-[#F5F5F5] hover:bg-[#1F1F1F] flex items-center gap-2.5 transition-colors cursor-pointer"
        >
          <Plug className="w-3.5 h-3.5 stroke-[1.65] text-[#12B67F]" />
          <span>Broker Sync</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onCloseMobile?.();
            onOpenBackup();
          }}
          className="w-full h-[34px] px-2.5 rounded-[6px] text-[#848484] hover:text-[#F5F5F5] hover:bg-[#1F1F1F] flex items-center gap-2.5 transition-colors cursor-pointer"
        >
          <Database className="w-3.5 h-3.5 stroke-[1.65]" />
          <span>Backup / CSV</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Static Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className={`hidden lg:block h-full shrink-0 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[60px]' : 'w-[236px]'
        }`}
      >
        {collapsed ? (
          <div className="w-[60px] h-full bg-[#171717] border-r border-[#222222] flex flex-col items-center justify-between py-3">
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                title={brandName}
                onClick={() => handleNav('cockpit')}
                className="w-9 h-9 rounded-[6px] flex items-center justify-center hover:bg-[#222222] cursor-pointer mb-1"
              >
                <BrandLogoMark />
              </button>
              <button
                type="button"
                title={
                  activeAccount
                    ? `Account: ${activeAccount.name} (Click to manage)`
                    : 'All Accounts (Click to manage)'
                }
                onClick={onOpenAccounts}
                className="w-9 h-9 rounded-[6px] bg-[#131313] border border-[#242424] hover:border-[#3A3A3A] flex items-center justify-center cursor-pointer mb-2"
              >
                {activeAccount ? (
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: activeAccount.color || '#5BB2C9' }}
                  />
                ) : (
                  <Layers className="w-3.5 h-3.5 text-[#5BB2C9]" />
                )}
              </button>

              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={`${item.label} (${item.shortcut})`}
                    aria-label={item.label}
                    onClick={() => handleNav(item.id)}
                    className={`relative w-9 h-9 rounded-[6px] flex items-center justify-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#262626] text-[#F5F5F5]'
                        : 'text-[#848484] hover:text-[#F5F5F5] hover:bg-[#1F1F1F]'
                    }`}
                  >
                    {active && (
                      <span
                        className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-full bg-[#7BAEB8]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className={`w-4 h-4 stroke-[1.7] ${
                        item.accent ? 'text-[#5BB2C9]' : ''
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                title="Broker Sync (MT5 / cTrader / Exness)"
                aria-label="Broker auto-sync"
                onClick={onOpenSync}
                className="w-9 h-9 rounded-[6px] text-[#12B67F] hover:bg-[#1F1F1F] flex items-center justify-center cursor-pointer"
              >
                <Plug className="w-4 h-4 stroke-[1.7]" />
              </button>
              <button
                type="button"
                title="Backup / CSV"
                aria-label="Backup and CSV export"
                onClick={onOpenBackup}
                className="w-9 h-9 rounded-[6px] text-[#848484] hover:text-[#F5F5F5] hover:bg-[#1F1F1F] flex items-center justify-center cursor-pointer"
              >
                <Database className="w-4 h-4 stroke-[1.7]" />
              </button>
            </div>
          </div>
        ) : (
          <div className="h-full">{sidebarContent}</div>
        )}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[var(--z-drawer)] lg:hidden flex bg-black/75 backdrop-blur-xs"
          onClick={onCloseMobile}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-full shadow-[var(--shadow-modal)]"
          >
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}

function NavRow({ icon: Icon, label, active, badge, shortcut, accent = false, onClick }) {
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
      className={`relative w-full h-[36px] px-2.5 rounded-[6px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
        active
          ? 'bg-[#262626] text-[#F5F5F5] font-medium'
          : 'text-[#848484] hover:text-[#E5E5E5] hover:bg-[#1F1F1F]'
      }`}
    >
      {active && (
        <span
          className={`absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full ${
            accent ? 'bg-[#5BB2C9]' : 'bg-[#7BAEB8]'
          }`}
          aria-hidden="true"
        />
      )}
      <span className="inline-flex items-center gap-2.5 min-w-0">
        <Icon
          className={`w-3.5 h-3.5 stroke-[1.7] shrink-0 ${
            accent ? 'text-[#5BB2C9]' : ''
          }`}
        />
        <span className="truncate">{label}</span>
      </span>

      <span className="inline-flex items-center gap-1.5 shrink-0">
        {badge && (
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-[4px] leading-none ${
              active
                ? 'bg-[#171717] text-[#CFCFCF]'
                : 'bg-[#202020] text-[#7A7A7A]'
            }`}
          >
            {badge}
          </span>
        )}
        {shortcut && !badge && (
          <kbd className="text-[10px] text-[#525252]">{shortcut}</kbd>
        )}
      </span>
    </button>
  );
}
