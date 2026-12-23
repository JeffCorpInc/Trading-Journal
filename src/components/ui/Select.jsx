import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { getColorDotClass } from '../Badge';

export default function SelectMenu({
  id,
  value,
  options = [],
  onChange,
  placeholder = 'All',
  allowClear = true,
  searchable = 'auto',
  size = 'sm',
  prefixLabel,
  onCreateOption,
  createLabel = 'Add custom tag',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [customText, setCustomText] = useState('');
  const containerRef = useRef(null);
  const searchRef = useRef(null);

  const normalizedOptions = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string'
          ? { value: opt, label: opt, color: null }
          : {
              value: opt.value ?? opt.name,
              label: opt.label ?? opt.name,
              color: opt.color ?? null,
            }
      ),
    [options]
  );

  const selectedOption = useMemo(
    () => normalizedOptions.find((o) => o.value === value) || null,
    [normalizedOptions, value]
  );

  const showSearch =
    searchable === true || (searchable === 'auto' && normalizedOptions.length >= 6);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter((o) => o.label.toLowerCase().includes(q));
  }, [normalizedOptions, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setCreating(false);
      setCustomText('');
      return;
    }
    if (showSearch) {
      const t = setTimeout(() => searchRef.current?.focus(), 20);
      return () => clearTimeout(t);
    }
  }, [open, showSearch]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape, true);
    };
  }, [open]);

  const handleSelect = (nextVal) => {
    onChange(nextVal);
    setOpen(false);
  };

  const handleCreate = async (e) => {
    e?.preventDefault();
    const trimmed = customText.trim();
    if (!trimmed || !onCreateOption) return;
    await onCreateOption(trimmed);
    onChange(trimmed);
    setOpen(false);
  };

  const heightClass = size === 'sm' ? 'h-8 text-xs px-2.5' : 'h-8.5 text-xs px-3';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`w-full ${heightClass} bg-[#141414] hover:bg-[#1B1B1B] text-left rounded-[6px] border font-mono transition-colors duration-150 flex items-center justify-between gap-2 cursor-pointer ${
          open
            ? 'border-[#484848] bg-[#181818]'
            : 'border-[#242424] hover:border-[#333333]'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 truncate">
          {prefixLabel && !selectedOption && !value ? (
            <span className="text-[#A1A1AA] truncate">
              {placeholder === 'All' ? `All ${prefixLabel}` : placeholder}
            </span>
          ) : (
            <>
              {prefixLabel && (
                <span className="text-[#666666] shrink-0">{prefixLabel}:</span>
              )}
              {selectedOption ? (
                <span className="inline-flex items-center gap-1.5 text-[#F5F5F5] truncate">
                  {selectedOption.color && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${getColorDotClass(
                        selectedOption.color
                      )}`}
                    />
                  )}
                  <span className="truncate">{selectedOption.label}</span>
                </span>
              ) : value ? (
                <span className="text-[#F5F5F5] truncate">{value}</span>
              ) : (
                <span className="text-[#7A7A7A] truncate">{placeholder}</span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {allowClear && value && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear selection"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onChange('');
                }
              }}
              className="p-0.5 rounded hover:bg-[#2A2A2A] text-[#6E6E6E] hover:text-[#F5F5F5]"
            >
              <X className="w-3 h-3" />
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#6E6E6E] transition-transform duration-150 ${
              open ? 'rotate-180 text-[#CFCFCF]' : ''
            }`}
          />
        </div>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 min-w-[210px] mt-1.5 z-[var(--z-dropdown)] bg-[#171717] border border-[#2C2C2C] rounded-[8px] shadow-[var(--shadow-popover)] overflow-hidden animate-modal-enter font-mono"
        >
          {showSearch && (
            <div className="p-2 border-b border-[#222222] bg-[#131313]">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#666666] absolute left-2.5 pointer-events-none" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter options..."
                  className="w-full h-7 bg-[#0E0E0E] border border-[#262626] focus:border-[#484848] rounded-[5px] pl-8 pr-2.5 text-xs text-[#F5F5F5] placeholder:text-[#5C5C5C] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="max-h-60 overflow-y-auto p-1 flex flex-col gap-0.5">
            {allowClear && (
              <button
                type="button"
                role="option"
                aria-selected={!value}
                onClick={() => handleSelect('')}
                className={`w-full px-2.5 py-1.5 rounded-[5px] text-xs text-left flex items-center justify-between cursor-pointer transition-colors ${
                  !value
                    ? 'bg-[#262626] text-[#F5F5F5] font-medium'
                    : 'text-[#8A8A8A] hover:bg-[#202020] hover:text-[#F5F5F5]'
                }`}
              >
                <span>{prefixLabel ? `All ${prefixLabel}` : 'None / All'}</span>
                {!value && <Check className="w-3.5 h-3.5 text-[#E5E5E5]" />}
              </button>
            )}

            {filteredOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-[#666666]">
                No matching options
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full px-2.5 py-1.5 rounded-[5px] text-xs text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#262626] text-[#F5F5F5] font-medium'
                        : 'text-[#B4B4B8] hover:bg-[#202020] hover:text-[#F5F5F5]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0 truncate">
                      {opt.color && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${getColorDotClass(
                            opt.color
                          )}`}
                        />
                      )}
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-[#E5E5E5] shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {onCreateOption && (
            <div className="border-t border-[#222222] p-1.5 bg-[#131313]">
              {creating ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCreate();
                      }
                    }}
                    placeholder="New tag..."
                    className="flex-1 h-7 bg-[#0E0E0E] border border-[#484848] rounded-[5px] px-2 text-xs text-[#F5F5F5] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCreate}
                    className="h-7 px-2.5 rounded-[5px] bg-[#E5E5E5] hover:bg-[#FFFFFF] text-[#0A0A0A] text-xs font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setCreating(true);
                    setCustomText(query);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[5px] text-xs text-[#CFCFCF] hover:bg-[#222222] flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{createLabel}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
