import { BookmarkCheck, Loader2, Sparkles, X } from 'lucide-react';
import type { SessionReflection } from '../types/synesthesia';

interface ReflectionModalProps {
  isOpen: boolean;
  isLoading: boolean;
  errorMsg: string | null;
  reflection: SessionReflection | null;
  stats: {
    durationSec: number;
    avgFreqHz: number;
    dominantNote: string;
    breathCycles: number;
  };
  onClose: () => void;
  onSaveKeepsake: () => void;
  savedNotice: boolean;
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function ReflectionModal({
  isOpen,
  isLoading,
  errorMsg,
  reflection,
  stats,
  onClose,
  onSaveKeepsake,
  savedNotice,
}: ReflectionModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B0C0B]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reflection-title"
    >
      <div className="w-full max-w-lg bg-[#171A17] border border-[#2A2F2A] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#2A2F2A] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-mono text-[#A7C9A2]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Acoustic Session Reflection</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#A6A39B] hover:text-[#EFECE6] transition-colors cursor-pointer"
            aria-label="Close session reflection"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Real Session Metrics Strip */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 bg-[#101210] border border-[#2A2F2A] rounded-lg">
              <div className="text-[11px] text-[#A6A39B]">Session Time</div>
              <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-[#EFECE6]">
                {formatSec(stats.durationSec)}
              </div>
            </div>
            <div className="p-3 bg-[#101210] border border-[#2A2F2A] rounded-lg">
              <div className="text-[11px] text-[#A6A39B]">Mean Resonance</div>
              <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-[#A7C9A2]">
                {stats.avgFreqHz > 0 ? `${stats.avgFreqHz.toFixed(0)} Hz · ${stats.dominantNote}` : 'Quiet'}
              </div>
            </div>
            <div className="p-3 bg-[#101210] border border-[#2A2F2A] rounded-lg">
              <div className="text-[11px] text-[#A6A39B]">Breath Cycles</div>
              <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-[#EFECE6]">
                {stats.breathCycles}
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-[#C8C4BC]">
              <Loader2 className="w-6 h-6 animate-spin text-[#A7C9A2]" />
              <span className="text-xs">Interpreting your acoustic session with Gemini...</span>
            </div>
          ) : errorMsg ? (
            <div className="px-4 py-3 text-xs text-rose-200 bg-rose-950/50 border border-rose-500/40 rounded-lg">
              {errorMsg}
            </div>
          ) : reflection ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span
                  className="w-5 h-5 rounded-full border border-white/20 shrink-0"
                  style={{ backgroundColor: reflection.auraColorHex }}
                />
                <h2 id="reflection-title" className="font-display text-2xl font-semibold text-[#EFECE6]">
                  {reflection.auraTitle}
                </h2>
              </div>

              <p className="text-sm text-[#DDD9D0] leading-relaxed">{reflection.acousticSummary}</p>

              <div className="p-4 bg-[#101210] border border-[#2A2F2A] rounded-lg">
                <div className="text-[11px] font-mono text-[#D6B88D] mb-1">Mindful Takeaway</div>
                <p className="text-xs text-[#C8C4BC] leading-relaxed">{reflection.mindfulNote}</p>
              </div>
            </div>
          ) : null}
        </div>

        <div className="px-6 py-4 border-t border-[#2A2F2A] bg-[#121512] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#A6A39B] hover:text-[#EFECE6] transition-colors cursor-pointer"
          >
            Continue Session
          </button>

          {reflection && !isLoading && (
            <button
              type="button"
              onClick={onSaveKeepsake}
              disabled={savedNotice}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] disabled:opacity-75 transition-colors cursor-pointer"
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              <span>{savedNotice ? 'Saved to Exhibition' : 'Save Keepsake Artwork'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
