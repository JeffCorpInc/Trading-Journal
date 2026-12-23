import React from 'react';
import { ArrowDownRight, ArrowUpRight, Check, Minus, X } from 'lucide-react';

const COLOR_DOT_STYLES = {
  green: 'bg-[#12B67F]',
  red: 'bg-[#E86D69]',
  blue: 'bg-[#5BB2C9]',
  purple: 'bg-[#9897F3]',
  yellow: 'bg-[#EC9B20]',
  orange: 'bg-[#EC9B20]',
  pink: 'bg-[#D884B8]',
  brown: 'bg-[#B5895A]',
  gray: 'bg-[#7A7A7A]',
  default: 'bg-[#8A8A8A]',
};

export function getOptionColor(selectOptions, field, value) {
  if (!value) return 'default';
  const list = selectOptions?.[field] || [];
  const found = list.find((o) => o.name === value);
  return found?.color || 'default';
}

export function getColorDotClass(color = 'default') {
  return COLOR_DOT_STYLES[color] || COLOR_DOT_STYLES.default;
}

export function EmptyCellPlaceholder() {
  return (
    <span className="text-[#4A4A4A] font-mono text-xs select-none" aria-label="Not set">
      -
    </span>
  );
}

/**
 * Rectangular Monospace Instrument Chip (#242424 fill, 4px radius) matching Slide 3 Strategy Cards
 */
export function SymbolChip({ symbol, active = false }) {
  if (!symbol) return <EmptyCellPlaceholder />;
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded-[4px] font-mono text-[11px] font-medium uppercase tracking-tight border ${
        active
          ? 'bg-[#E5E5E5] text-[#0A0A0A] border-[#E5E5E5] font-semibold'
          : 'bg-[#242424] text-[#CFCFCF] border-[#2E2E2E]'
      }`}
    >
      {symbol}
    </span>
  );
}

/**
 * Semantic Result Badge (W / L / BE) in TradeSync Emerald, Coral-Rose, and Neutral
 */
export function ResultBadge({ value, size = 'sm', verbose = false }) {
  if (!value) return <EmptyCellPlaceholder />;

  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10.5px] gap-1'
      : 'px-2 py-0.5 text-[11px] gap-1';

  if (value === 'W') {
    return (
      <span
        className={`inline-flex items-center rounded-[4px] border font-mono font-semibold bg-[#061E16] text-[#12B67F] border-[#183028] ${sizeClass}`}
        title="Winning Trade"
      >
        <Check className="w-3 h-3 stroke-[2.4] shrink-0" aria-hidden="true" />
        <span>{verbose ? 'Win' : 'W'}</span>
      </span>
    );
  }

  if (value === 'L') {
    return (
      <span
        className={`inline-flex items-center rounded-[4px] border font-mono font-semibold bg-[#281414] text-[#E86D69] border-[#3D1F1F] ${sizeClass}`}
        title="Losing Trade"
      >
        <X className="w-3 h-3 stroke-[2.4] shrink-0" aria-hidden="true" />
        <span>{verbose ? 'Loss' : 'L'}</span>
      </span>
    );
  }

  if (value === 'BE') {
    return (
      <span
        className={`inline-flex items-center rounded-[4px] border font-mono font-semibold bg-[#222222] text-[#A1A1AA] border-[#303030] ${sizeClass}`}
        title="Break-Even Trade"
      >
        <Minus className="w-3 h-3 stroke-[2.4] shrink-0" aria-hidden="true" />
        <span>{verbose ? 'Break-even' : 'BE'}</span>
      </span>
    );
  }

  return <Badge value={value} size={size} />;
}

/**
 * Semantic Position Indicator (LONG / SHORT)
 */
export function PositionBadge({ value, size = 'sm' }) {
  if (!value) return <EmptyCellPlaceholder />;

  const sizeClass =
    size === 'xs' ? 'text-[10.5px] gap-0.5' : 'text-[11px] gap-1';

  if (value === 'Long') {
    return (
      <span
        className={`inline-flex items-center font-mono font-semibold uppercase text-[#12B67F] ${sizeClass}`}
      >
        <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.1] shrink-0" aria-hidden="true" />
        <span>LONG</span>
      </span>
    );
  }

  if (value === 'Short') {
    return (
      <span
        className={`inline-flex items-center font-mono font-semibold uppercase text-[#E86D69] ${sizeClass}`}
      >
        <ArrowDownRight className="w-3.5 h-3.5 stroke-[2.1] shrink-0" aria-hidden="true" />
        <span>SHORT</span>
      </span>
    );
  }

  return <Badge value={value} size={size} />;
}

/**
 * Matte Monochromatic Tag Chip (#222222 surface, #2D2D2D border, subtle category dot)
 */
export default function Badge({
  value,
  color = 'default',
  size = 'sm',
  dot = true,
}) {
  if (!value) return <EmptyCellPlaceholder />;

  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10.5px]'
      : 'px-2 py-0.5 text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[4px] border bg-[#202020] border-[#2C2C2C] text-[#D4D4D4] font-mono whitespace-nowrap leading-snug ${sizeClass}`}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${getColorDotClass(color)}`}
          aria-hidden="true"
        />
      )}
      <span>{value}</span>
    </span>
  );
}
