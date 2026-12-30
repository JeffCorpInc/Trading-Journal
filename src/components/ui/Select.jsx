import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Plus, Search, Trash2, X } from 'lucide-react';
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
  onDeleteOption,
  createLabel = 'Add custom tag',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchRef = useRef(null);

  const normalizedOptions = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string'
          ? { value: opt, label: opt, color: null, custom: false }
          : {
              value: opt.value ?? opt.name,
              label: opt.label ?? opt.name,
              color: opt.color ?? null,
              custom: Boolean(opt.custom),
            }
      ),
    [options]
  );

  const selectedOption = useMemo(
    () => normalizedOptions.find((o) => o.value === value) || null,
    [normalizedOptions, value]
  );

  // Show input box whenever searchable, >= 6 items, OR when user can create custom tags!
  const showSearch =
    searchable === true ||
    Boolean(onCreateOption) ||
    (searchable === 'auto' && normalizedOptions.length >= 6);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter((o) => o.label.toLowerCase().includes(q));
  }, [normalizedOptions, query]);

  const exactMatchExists = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return false;
    return normalizedOptions.some((o) => o.label.toLowerCase() === q);
  }, [normalizedOptions, query]);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 215);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const estimatedHeight = 290;
    const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const maxListHeight = Math.max(
      120,
      Math.min(240, (openUp ? spaceAbove : spaceBelow) - (showSearch ? 52 : 16))
    );

    let left = rect.left;
    if (left + menuWidth > window.innerWidth - 10) {
      left = Math.max(10, window.innerWidth - menuWidth - 10);
    }

    setCoords({
      left,
      width: menuWidth,
      top: openUp ? undefined : rect.bottom + 5,
      bottom: openUp ? window.innerHeight - rect.top + 5 : undefined,
      maxListHeight,
    });
  }, [showSearch]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setCoords(null);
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
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };

    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape, true);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape, true);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  const handleSelect = (nextVal) => {
    onChange(nextVal);
    setOpen(false);
  };

  const handleQuickCreate = async (rawText) => {
    const trimmed = String(rawText ?? query).trim();
    if (!trimmed || !onCreateOption) return;
    await onCreateOption(trimmed);
    onChange(trimmed);
    setQuery('');
    setOpen(false);
  };

  const heightClass = size === 'sm' ? 'h-8 text-xs px-2.5' : 'h-8.5 text-xs px-3';

  const portalMenu =
    open && coords
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              zIndex: 95,
            }}
            className="bg-[#171717] border border-[#303030] rounded-[8px] shadow-[var(--shadow-popover)] overflow-hidden animate-modal-enter"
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
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && query.trim()) {
                        e.preventDefault();
                        if (onCreateOption && !exactMatchExists) {
                          handleQuickCreate(query);
                        } else if (filteredOptions.length === 1) {
                          handleSelect(filteredOptions[0].value);
                        }
                      }
                    }}
                    placeholder={
                      onCreateOption
                        ? normalizedOptions.length === 0
                          ? 'Type new tag & press Enter...'
                          : 'Search or type new tag...'
                        : 'Filter options...'
                    }
                    className="w-full h-7 bg-[#0E0E0E] border border-[#262626] focus:border-[#525252] rounded-[5px] pl-8 pr-2.5 text-xs text-[#F5F5F5] placeholder:text-[#5C5C5C] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div
              style={{ maxHeight: `${coords.maxListHeight}px` }}
              className="overflow-y-auto p-1 flex flex-col gap-0.5"
            >
              {/* 1-click Create directly from search input */}
              {onCreateOption && query.trim() && !exactMatchExists && (
                <button
                  type="button"
                  onClick={() => handleQuickCreate(query)}
                  className="w-full px-2.5 py-1.5 rounded-[5px] bg-[#1D282C] hover:bg-[#24343A] border border-[#2E464F] text-xs text-[#7DD3E8] text-left flex items-center gap-1.5 cursor-pointer transition-colors mb-0.5"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Add &ldquo;{query.trim()}&rdquo;</span>
                </button>
              )}

              {allowClear && normalizedOptions.length > 0 && (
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
                  <span>{prefixLabel ? `All ${prefixLabel}` : 'None'}</span>
                  {!value && <Check className="w-3.5 h-3.5 text-[#E5E5E5]" />}
                </button>
              )}

              {filteredOptions.length === 0 ? (
                <div className="px-3 py-3 text-center text-[11px] text-[#666666]">
                  {onCreateOption
                    ? query.trim()
                      ? 'Press Enter to add this tag'
                      : 'No saved tags yet — type above to create'
                    : 'No matching options'}
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <div
                      key={opt.value}
                      className={`group flex items-center rounded-[5px] transition-colors ${
                        isSelected
                          ? 'bg-[#262626] text-[#F5F5F5] font-medium'
                          : 'text-[#B4B4B8] hover:bg-[#202020] hover:text-[#F5F5F5]'
                      }`}
                    >
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelect(opt.value)}
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs text-left flex items-center justify-between gap-2 cursor-pointer"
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

                      {opt.custom && onDeleteOption && (
                        <button
                          type="button"
                          title={`Delete "${opt.label}"`}
                          aria-label={`Delete ${opt.label}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteOption(opt.value);
                            if (value === opt.value) onChange('');
                          }}
                          className="p-1.5 mr-0.5 rounded text-[#666666] hover:text-[#E86D69] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={triggerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`w-full ${heightClass} bg-[#141414] hover:bg-[#1B1B1B] text-left rounded-[6px] border transition-colors duration-150 flex items-center justify-between gap-2 cursor-pointer ${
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

      {portalMenu}
    </div>
  );
}
