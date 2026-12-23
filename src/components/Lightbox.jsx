import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import { Button } from './ui/Primitives';

export default function Lightbox({ state, onClose, onChangeIndex }) {
  useEffect(() => {
    if (!state) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && state.images.length > 1) {
        onChangeIndex((state.index + 1) % state.images.length);
      }
      if (e.key === 'ArrowLeft' && state.images.length > 1) {
        onChangeIndex((state.index - 1 + state.images.length) % state.images.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, onClose, onChangeIndex]);

  if (!state || !state.images?.length) return null;
  const current = state.images[state.index] || state.images[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${state.title} screenshot viewer`}
      onClick={onClose}
      className="fixed inset-0 z-[var(--z-lightbox)] bg-black/92 backdrop-blur-xs flex flex-col items-center justify-center p-4 font-mono"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl flex items-center justify-between mb-3 px-3.5 py-2 rounded-[6px] bg-[#171717] border border-[#282828] text-xs"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-[#F5F5F5]">{state.title}</span>
          <span className="text-[#5C5C5C]">/</span>
          <span className="text-[#A1A1AA] truncate">
            {current.name || current.filename}
          </span>
          <span className="text-[#696969] shrink-0">
            ({state.index + 1} of {state.images.length})
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={current.url}
            target="_blank"
            rel="noreferrer"
            className="h-8 px-3 rounded-[6px] bg-[#222222] hover:bg-[#2C2C2C] border border-[#303030] text-[#F5F5F5] inline-flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Original</span>
          </a>
          <Button
            variant="secondary"
            size="iconMd"
            aria-label="Close image preview"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex items-center justify-center max-w-6xl max-h-[82dvh] w-full"
      >
        {state.images.length > 1 && (
          <button
            type="button"
            aria-label="Previous screenshot"
            onClick={() =>
              onChangeIndex(
                (state.index - 1 + state.images.length) % state.images.length
              )
            }
            className="absolute left-3 p-2.5 rounded-full bg-[#171717] border border-[#333333] hover:bg-[#E5E5E5] hover:text-[#0A0A0A] text-[#F5F5F5] cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <img
          src={current.url}
          alt={current.name || `${state.title} chart screenshot`}
          className="max-h-[82dvh] max-w-full rounded-[8px] border border-[#282828] shadow-2xl object-contain"
        />

        {state.images.length > 1 && (
          <button
            type="button"
            aria-label="Next screenshot"
            onClick={() => onChangeIndex((state.index + 1) % state.images.length)}
            className="absolute right-3 p-2.5 rounded-full bg-[#171717] border border-[#333333] hover:bg-[#E5E5E5] hover:text-[#0A0A0A] text-[#F5F5F5] cursor-pointer transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}
