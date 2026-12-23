import React from 'react';
import { Loader2 } from 'lucide-react';

const BUTTON_VARIANTS = {
  primary:
    'bg-[#E5E5E5] hover:bg-[#FFFFFF] active:bg-[#D4D4D4] text-[#0A0A0A] font-semibold border border-[#E5E5E5]',
  secondary:
    'bg-[#141414] hover:bg-[#1D1D1D] text-[#D4D4D4] hover:text-[#F5F5F5] border border-[#262626] hover:border-[#363636]',
  subtle:
    'bg-[#222222] hover:bg-[#2B2B2B] text-[#F5F5F5] border border-[#303030]',
  ghost:
    'bg-transparent hover:bg-[#1A1A1A] text-[#8A8A8A] hover:text-[#F5F5F5] border border-transparent',
  danger:
    'bg-[#E86D69] hover:bg-[#F07D79] active:bg-[#D65B57] text-[#0A0A0A] font-semibold border border-[#E86D69]',
  dangerGhost:
    'bg-transparent hover:bg-[#E86D69]/14 text-[#8A8A8A] hover:text-[#E86D69] border border-transparent hover:border-[#E86D69]/30',
};

const BUTTON_SIZES = {
  xs: 'h-7 px-2.5 text-[11px] gap-1.5 rounded-[5px]',
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-[6px]',
  md: 'h-8.5 px-3.5 text-xs gap-2 rounded-[6px]',
  lg: 'h-9.5 px-4 text-xs gap-2 rounded-[6px]',
  iconSm: 'h-7 w-7 justify-center rounded-[5px]',
  iconMd: 'h-8 w-8 justify-center rounded-[6px]',
};

export function Button({
  variant = 'secondary',
  size = 'sm',
  loading = false,
  disabled = false,
  icon: Icon,
  rightIcon: RightIcon,
  badge,
  children,
  className = '',
  type = 'button',
  ...props
}) {
  const isDisabled = disabled || loading;
  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center font-mono whitespace-nowrap select-none transition-colors duration-150 cursor-pointer active:scale-[0.99] disabled:opacity-45 disabled:pointer-events-none ${
        BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.secondary
      } ${BUTTON_SIZES[size] || BUTTON_SIZES.sm} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        Icon && <Icon className="w-3.5 h-3.5 shrink-0 stroke-[1.75]" aria-hidden="true" />
      )}
      {children && <span>{children}</span>}
      {badge && (
        <span className="ml-0.5 px-1.5 py-0.5 rounded-[4px] bg-[#262626] text-[#A3A3A3] text-[10px] leading-none font-normal">
          {badge}
        </span>
      )}
      {!loading && RightIcon && (
        <RightIcon className="w-3.5 h-3.5 shrink-0 stroke-[1.75]" aria-hidden="true" />
      )}
    </button>
  );
}

/**
 * 3-Tier TradeSync Segmented Control:
 * - tier="scope" -> Active item gets solid off-white #E5E5E5 pill + #0A0A0A dark bold text
 * - tier="view"  -> Active item gets elevated #262626 dark-gray fill + #F5F5F5 text
 * - tier="icon"  -> Compact 28x28 square icon switcher (#262626 active fill)
 */
export function SegmentedTabs({
  items = [],
  value,
  onChange,
  tier = 'view',
  ariaLabel = 'View options',
  className = '',
}) {
  if (tier === 'icon') {
    return (
      <div
        role="group"
        aria-label={ariaLabel}
        className={`inline-flex items-center rounded-[6px] bg-[#141414] border border-[#242424] p-[2px] gap-0.5 ${className}`}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = value === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              title={item.label}
              onClick={() => onChange(item.id)}
              className={`w-7 h-7 rounded-[4px] inline-flex items-center justify-center cursor-pointer transition-colors ${
                active
                  ? 'bg-[#262626] text-[#F5F5F5]'
                  : 'text-[#6E6E6E] hover:text-[#CFCFCF]'
              }`}
            >
              {Icon && <Icon className="w-3.5 h-3.5 stroke-[1.75]" />}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center rounded-[6px] bg-[#141414] border border-[#242424] p-[3px] gap-0.5 ${className}`}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = value === item.id;
        const activeClass =
          tier === 'scope'
            ? 'bg-[#E5E5E5] text-[#0A0A0A] font-semibold'
            : 'bg-[#262626] text-[#F5F5F5] font-medium border border-[#333333]';

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`h-7 px-2.5 rounded-[4px] text-xs font-mono inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              active
                ? activeClass
                : 'text-[#7A7A7A] hover:text-[#D4D4D4] border border-transparent'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0 stroke-[1.75]" />}
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={`text-[10px] px-1 py-0.5 rounded leading-none ${
                  active && tier === 'scope'
                    ? 'bg-[#0A0A0A]/12 text-[#0A0A0A]'
                    : 'bg-[#222222] text-[#8E8E8E]'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Clean Monochromatic Pill Toggle Switch
 */
export function ToggleSwitch({ checked, onChange, label, id }) {
  return (
    <label
      htmlFor={id}
      className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-[#F5F5F5] cursor-pointer select-none"
    >
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer ${
          checked
            ? 'bg-[#E5E5E5] border-[#E5E5E5]'
            : 'bg-[#1A1A1A] border-[#2E2E2E]'
        }`}
      >
        <span
          className={`inline-block h-3 w-3 rounded-full transition-transform duration-150 ${
            checked
              ? 'translate-x-4 bg-[#0A0A0A]'
              : 'translate-x-0.5 bg-[#7A7A7A]'
          }`}
        />
      </button>
      {label && <span>{label}</span>}
    </label>
  );
}

export function Input({
  className = '',
  error = false,
  icon: Icon,
  rightElement,
  ...props
}) {
  if (Icon || rightElement) {
    return (
      <div className="relative flex items-center w-full">
        {Icon && (
          <Icon
            className="w-3.5 h-3.5 text-[#666666] absolute left-2.5 pointer-events-none stroke-[1.75]"
            aria-hidden="true"
          />
        )}
        <input
          className={`w-full h-8 bg-[#121212] text-[#F5F5F5] placeholder:text-[#5C5C5C] text-xs font-mono rounded-[6px] border transition-colors duration-150 focus:outline-none focus:bg-[#171717] ${
            Icon ? 'pl-8' : 'pl-3'
          } ${rightElement ? 'pr-8' : 'pr-3'} ${
            error
              ? 'border-[#E86D69]/80 focus:border-[#E86D69]'
              : 'border-[#242424] hover:border-[#333333] focus:border-[#525252]'
          } ${className}`}
          {...props}
        />
        {rightElement && (
          <div className="absolute right-2 flex items-center">{rightElement}</div>
        )}
      </div>
    );
  }

  return (
    <input
      className={`w-full h-8.5 bg-[#121212] text-[#F5F5F5] placeholder:text-[#5C5C5C] text-xs font-mono rounded-[6px] border px-3 transition-colors duration-150 focus:outline-none focus:bg-[#171717] ${
        error
          ? 'border-[#E86D69]/80 focus:border-[#E86D69]'
          : 'border-[#242424] hover:border-[#333333] focus:border-[#525252]'
      } ${className}`}
      {...props}
    />
  );
}

export function Textarea({ className = '', error = false, ...props }) {
  return (
    <textarea
      className={`w-full bg-[#121212] text-[#F5F5F5] placeholder:text-[#5C5C5C] text-xs font-mono leading-relaxed rounded-[6px] border px-3 py-2 transition-colors duration-150 focus:outline-none focus:bg-[#171717] resize-y ${
        error
          ? 'border-[#E86D69]/80 focus:border-[#E86D69]'
          : 'border-[#242424] hover:border-[#333333] focus:border-[#525252]'
      } ${className}`}
      {...props}
    />
  );
}

export function FieldGroup({
  label,
  htmlFor,
  required = false,
  optional = false,
  hint,
  error,
  rightSlot,
  children,
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="text-[11px] uppercase tracking-wider text-[#8A8A8A] flex items-center gap-1.5"
        >
          <span>{label}</span>
          {required && (
            <span className="text-[#5BB2C9]" aria-hidden="true">
              *
            </span>
          )}
          {optional && (
            <span className="text-[10px] normal-case tracking-normal text-[#5C5C5C]">
              (optional)
            </span>
          )}
        </label>
        {rightSlot}
      </div>
      {hint && <p className="text-[11px] text-[#666666] -mt-0.5">{hint}</p>}
      {children}
      {error && (
        <p className="text-[11px] text-[#E86D69]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  action,
  badge,
  children,
  className = '',
  bodyClassName = 'p-4',
}) {
  return (
    <section
      aria-label={title}
      className={`bg-[#171717] border border-[#242424] rounded-[8px] overflow-hidden flex flex-col ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#202020]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-medium uppercase tracking-wider text-[#8A8A8A]">
              {title}
            </h2>
            {badge}
          </div>
          {subtitle && (
            <p className="text-[11px] text-[#5C5C5C] mt-0.5">{subtitle}</p>
          )}
        </div>
        {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
      </div>
      <div className={`flex-1 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryAction,
  compact = false,
}) {
  return (
    <div
      className={`w-full flex flex-col items-center justify-center text-center ${
        compact ? 'py-9 px-4' : 'py-14 px-6'
      }`}
    >
      {Icon && (
        <div className="w-10 h-10 rounded-[8px] bg-[#1E1E1E] border border-[#2A2A2A] flex items-center justify-center text-[#7A7A7A] mb-3">
          <Icon className="w-4 h-4 stroke-[1.6]" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-xs font-semibold text-[#E5E5E5]">{title}</h3>
      {description && (
        <p className="text-xs text-[#7A7A7A] mt-1 max-w-md leading-relaxed">
          {description}
        </p>
      )}
      {(actionLabel || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
          {actionLabel && onAction && (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="flex flex-col gap-4 animate-pulse" aria-busy="true" aria-label="Loading dashboard">
      <div className="h-[136px] rounded-[8px] bg-[#171717] border border-[#242424] grid grid-cols-2 lg:grid-cols-5 divide-x divide-[#202020]">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="p-4 flex flex-col justify-between">
            <div className="h-2.5 w-20 rounded bg-[#242424]" />
            <div className="h-6 w-24 rounded bg-[#262626]" />
            <div className="h-2 w-full rounded bg-[#222222]" />
          </div>
        ))}
      </div>
      <div className="h-[175px] rounded-[8px] bg-[#171717] border border-[#242424] grid grid-cols-1 lg:grid-cols-4 divide-x divide-[#202020]">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="p-4 flex flex-col justify-between">
            <div className="h-2.5 w-24 rounded bg-[#242424]" />
            <div className="h-20 w-full rounded bg-[#1F1F1F]" />
          </div>
        ))}
      </div>
      <div className="h-[320px] rounded-[8px] bg-[#171717] border border-[#242424]" />
    </div>
  );
}
