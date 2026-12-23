import React, { useEffect, useState } from 'react';
import { Check, Edit3, Plus, Trash2, Wallet, X } from 'lucide-react';
import { Button, FieldGroup, Input } from './ui/Primitives';
import { formatAccountSize } from '../utils/analytics';

const ACCOUNT_TYPES = ['Personal', 'Funded', 'Evaluation', 'Demo'];
const ACCOUNT_COLORS = [
  '#5BB2C9',
  '#12B67F',
  '#EC9B20',
  '#9897F3',
  '#E86D69',
  '#E5E5E5',
];

function formatCompactMoney(val) {
  return formatAccountSize(val);
}

export default function AccountsModal({
  open,
  accounts = [],
  trades = [],
  activeAccountId,
  onClose,
  onSelectAccount,
  onCreateAccount,
  onUpdateAccount,
  onDeleteAccount,
}) {
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [type, setType] = useState('Funded');
  const [accountSize, setAccountSize] = useState('100000');
  const [defaultRiskPercent, setDefaultRiskPercent] = useState('1');
  const [color, setColor] = useState('#12B67F');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  useEffect(() => {
    if (!open) return;
    resetForm();
    setConfirmDeleteId(null);
  }, [open]);

  if (!open) return null;

  function resetForm() {
    setEditingId(null);
    setName('');
    setAccountNumber('');
    setType('Funded');
    setAccountSize('100000');
    setDefaultRiskPercent('1');
    setColor(ACCOUNT_COLORS[accounts.length % ACCOUNT_COLORS.length]);
    setError('');
  }

  function startEdit(acct) {
    setEditingId(acct.id);
    setName(acct.name);
    setAccountNumber(acct.accountNumber || '');
    setType(acct.type || 'Personal');
    setAccountSize(String(acct.accountSize));
    setDefaultRiskPercent(String(acct.defaultRiskPercent));
    setColor(acct.color || '#5BB2C9');
    setError('');
    setConfirmDeleteId(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const cleanName = name.trim();
    const size = Number(accountSize);
    const risk = Number(defaultRiskPercent);
    if (!cleanName) {
      setError('Account name is required.');
      return;
    }
    if (!Number.isFinite(size) || size <= 0) {
      setError('Account size must be greater than 0.');
      return;
    }
    if (!Number.isFinite(risk) || risk <= 0) {
      setError('Default risk % must be greater than 0.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        name: cleanName,
        accountNumber: accountNumber.trim(),
        type,
        accountSize: size,
        defaultRiskPercent: risk,
        color,
      };
      if (editingId) {
        await onUpdateAccount(editingId, payload);
      } else {
        await onCreateAccount(payload);
      }
      resetForm();
    } catch (err) {
      setError(err.message || 'Could not save account.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete(id, mode) {
    setSaving(true);
    setError('');
    try {
      await onDeleteAccount(id, mode);
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
    } catch (err) {
      setError(err.message || 'Could not delete account.');
    } finally {
      setSaving(false);
    }
  }

  const countTradesFor = (acctId) =>
    trades.filter((t) => t.accountId === acctId).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="accounts-modal-title"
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
            <Wallet className="w-4 h-4 text-[#5BB2C9]" />
            <div>
              <h2
                id="accounts-modal-title"
                className="text-xs font-semibold uppercase tracking-wider text-[#F5F5F5]"
              >
                Manage Trading Accounts
              </h2>
              <p className="text-[11px] text-[#696969] mt-0.5">
                Each account gets its own Dashboard, Trades, Analytics, Balance &amp; Risk %
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="iconMd"
            aria-label="Close accounts modal"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Left: Existing Accounts List */}
          <div className="md:col-span-7 flex flex-col gap-2">
            <div className="text-[10.5px] uppercase tracking-wider text-[#696969] px-1">
              Your Accounts ({accounts.length})
            </div>

            {accounts.map((acct) => {
              const count = countTradesFor(acct.id);
              const isActive = activeAccountId === acct.id;
              const isDeleting = confirmDeleteId === acct.id;

              return (
                <div
                  key={acct.id}
                  className={`rounded-[8px] border p-3 transition-colors ${
                    isActive
                      ? 'bg-[#1D1D1D] border-[#3A3A3A]'
                      : 'bg-[#131313] border-[#222222] hover:border-[#303030]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAccount(acct.id);
                        onClose();
                      }}
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer flex-1"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: acct.color || '#5BB2C9' }}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#F5F5F5] truncate">
                            {acct.name}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-[4px] bg-[#222222] text-[#A1A1AA]">
                            {acct.type}
                          </span>
                          {acct.accountNumber && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-[4px] bg-[#1A2428] border border-[#283C44] text-[#5BB2C9]">
                              #{acct.accountNumber}
                            </span>
                          )}
                          {isActive && (
                            <span className="text-[10px] text-[#12B67F]">Active</span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#7A7A7A] mt-0.5">
                          {formatCompactMoney(acct.accountSize)} · {acct.defaultRiskPercent}% risk ·{' '}
                          {count} {count === 1 ? 'trade' : 'trades'}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title="Edit account"
                        onClick={() => startEdit(acct)}
                        className="p-1.5 rounded-[5px] text-[#8A8A8A] hover:text-[#F5F5F5] hover:bg-[#262626] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {accounts.length > 1 && (
                        <button
                          type="button"
                          title="Delete account"
                          onClick={() =>
                            setConfirmDeleteId(isDeleting ? null : acct.id)
                          }
                          className="p-1.5 rounded-[5px] text-[#8A8A8A] hover:text-[#E86D69] hover:bg-[#281414] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isDeleting && (
                    <div className="mt-2.5 pt-2.5 border-t border-[#242424] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#E86D69]">
                        {count > 0
                          ? `Delete "${acct.name}" (${count} trades)?`
                          : `Delete "${acct.name}"?`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {count > 0 ? (
                          <>
                            <Button
                              variant="secondary"
                              size="xs"
                              disabled={saving}
                              onClick={() => handleConfirmDelete(acct.id, 'reassign')}
                            >
                              Move Trades
                            </Button>
                            <Button
                              variant="danger"
                              size="xs"
                              disabled={saving}
                              onClick={() =>
                                handleConfirmDelete(acct.id, 'delete-trades')
                              }
                            >
                              Delete All
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="danger"
                            size="xs"
                            disabled={saving}
                            onClick={() => handleConfirmDelete(acct.id, 'reassign')}
                          >
                            Confirm Delete
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right: Create / Edit Account Form */}
          <form
            onSubmit={handleSubmit}
            className="md:col-span-5 bg-[#131313] border border-[#222222] rounded-[8px] p-4 flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] uppercase tracking-wider text-[#F5F5F5] font-semibold">
                {editingId ? 'Edit Account' : 'Add New Account'}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] text-[#7A7A7A] hover:text-[#F5F5F5] cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            {error && (
              <div className="px-3 py-2 rounded-[5px] bg-[#281414] border border-[#3D1F1F] text-[#E86D69] text-[11px]">
                {error}
              </div>
            )}

            <FieldGroup label="Account Name" htmlFor="acct-form-name" required>
              <Input
                id="acct-form-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. FTMO 100K"
              />
            </FieldGroup>

            <FieldGroup
              label="Account Number"
              htmlFor="acct-form-number"
              optional
            >
              <Input
                id="acct-form-number"
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="e.g. 8492014"
              />
            </FieldGroup>

            <FieldGroup label="Account Type">
              <div className="grid grid-cols-2 gap-1.5">
                {ACCOUNT_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`h-8 rounded-[5px] border text-[11px] cursor-pointer transition-colors ${
                      type === t
                        ? 'bg-[#E5E5E5] border-[#E5E5E5] text-[#0A0A0A] font-semibold'
                        : 'bg-[#171717] border-[#262626] text-[#8A8A8A] hover:text-[#F5F5F5]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </FieldGroup>

            <div className="grid grid-cols-2 gap-2.5">
              <FieldGroup label="Size ($)" htmlFor="acct-form-size" required>
                <Input
                  id="acct-form-size"
                  type="number"
                  step="any"
                  min="1"
                  value={accountSize}
                  onChange={(e) => setAccountSize(e.target.value)}
                  placeholder="100000"
                />
              </FieldGroup>

              <FieldGroup label="Risk (%)" htmlFor="acct-form-risk" required>
                <Input
                  id="acct-form-risk"
                  type="number"
                  step="any"
                  min="0.01"
                  value={defaultRiskPercent}
                  onChange={(e) => setDefaultRiskPercent(e.target.value)}
                  placeholder="1"
                />
              </FieldGroup>
            </div>

            <FieldGroup label="Color Dot">
              <div className="flex items-center gap-2">
                {ACCOUNT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-label={`Select color ${c}`}
                    className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                      color === c ? 'ring-2 ring-[#E5E5E5] ring-offset-2 ring-offset-[#131313] scale-105' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  >
                    {color === c && <Check className="w-3 h-3 text-[#0A0A0A] stroke-[3]" />}
                  </button>
                ))}
              </div>
            </FieldGroup>

            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={editingId ? Check : Plus}
              loading={saving}
              className="w-full mt-1"
            >
              {editingId ? 'Save Account' : 'Create Account'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
