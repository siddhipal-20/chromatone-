import { ArrowUpRight, Loader2, Sparkles } from 'lucide-react';
import type { SynestheticDirection } from '../types/synesthesia';

interface AiDirectorBarProps {
  creativeIntent: string;
  onIntentChange: (val: string) => void;
  onInterpret: () => void;
  autoEvolve: boolean;
  onToggleAutoEvolve: () => void;
  isInterpreting: boolean;
  errorMsg: string | null;
  history: SynestheticDirection[];
  onSelectHistory: (dir: SynestheticDirection) => void;
  expanded?: boolean;
}

const INTENT_PRESETS = [
  'Celadon mist over volcanic stone',
  'Warm evening ochre lantern glow',
  'Soft eucalyptus breeze at dusk',
  'Quiet plum twilight stillness',
];

export function AiDirectorPanel({
  creativeIntent,
  onIntentChange,
  onInterpret,
  autoEvolve,
  onToggleAutoEvolve,
  isInterpreting,
  errorMsg,
  history,
  onSelectHistory,
  expanded = false,
}: AiDirectorBarProps) {
  return (
    <div className="bg-[#171A17] border-t border-[#2A2F2A] px-4 py-3.5 lg:px-5">
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex-1 flex items-center gap-2">
          <input
            type="text"
            value={creativeIntent}
            onChange={(e) => onIntentChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !isInterpreting) {
                onInterpret();
              }
            }}
            placeholder="Describe a calming visual mood (e.g. warm ochre dusk, quiet moss rain)..."
            className="w-full h-10 px-3.5 text-sm text-[#EFECE6] placeholder:text-[#76746D] bg-[#101210] border border-[#2A2F2A] rounded focus:outline-none focus:border-[#A7C9A2]/70 transition-colors"
            aria-label="Synesthetic relaxation mood prompt"
          />
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleAutoEvolve}
            className={`h-10 px-3.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoEvolve
                ? 'bg-[#D6B88D]/15 border-[#D6B88D]/60 text-[#D6B88D]'
                : 'bg-[#101210] border-[#2A2F2A] text-[#C8C4BC] hover:border-[#4A524A]'
            }`}
            aria-pressed={autoEvolve}
          >
            {autoEvolve ? 'Auto-Flow: On' : 'Auto-Flow: Off'}
          </button>

          <button
            type="button"
            onClick={onInterpret}
            disabled={isInterpreting}
            className="h-10 px-4 inline-flex items-center gap-2 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isInterpreting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Shifting...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Sync Visual Mood</span>
              </>
            )}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-2.5 px-3 py-2 text-xs text-[#E5A99F] bg-[#291A18] border border-[#5E3832] rounded"
        >
          {errorMsg}
        </div>
      )}

      {expanded && (
        <div className="mt-4 pt-4 border-t border-[#2A2F2A] grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <h3 className="text-xs font-medium text-[#A6A39B] mb-2.5">Relaxation Mood Prompts</h3>
            <div className="flex flex-wrap gap-2">
              {INTENT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onIntentChange(preset)}
                  className="px-3 py-1.5 text-xs text-[#C8C4BC] bg-[#101210] border border-[#2A2F2A] rounded hover:border-[#A7C9A2]/50 hover:text-[#EFECE6] transition-colors cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-medium text-[#A6A39B] mb-2.5">
              Recent Visual Movements ({history.length})
            </h3>
            {history.length === 0 ? (
              <p className="text-xs text-[#76746D]">
                Use Sync Visual Mood to archive calming visual movements here.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {history.map((item, idx) => (
                  <button
                    key={`${item.title}-${idx}`}
                    type="button"
                    onClick={() => onSelectHistory(item)}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2 text-left bg-[#101210] border border-[#2A2F2A] rounded hover:border-[#4A524A] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#EFECE6] truncate">{item.title}</div>
                      <div className="text-[11px] text-[#A6A39B] truncate">{item.interpretation}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="w-3 h-3 rounded-full border border-white/15"
                        style={{ backgroundColor: item.palette.primary }}
                      />
                      <span
                        className="w-3 h-3 rounded-full border border-white/15"
                        style={{ backgroundColor: item.palette.accent }}
                      />
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#76746D]" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
