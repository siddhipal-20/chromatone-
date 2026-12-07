import { useRef, useState } from 'react';
import {
  CloudRain,
  Eye,
  EyeOff,
  FileAudio,
  Maximize,
  Mic,
  Sparkles,
  Square,
  Waves,
  Wind,
} from 'lucide-react';
import { BreathPacerOverlay } from '../components/BreathPacerOverlay';
import { SynestheticCanvas, type SynestheticCanvasHandle } from '../canvas/SynestheticCanvas';
import { RELAXATION_PALETTES, type RelaxationPalettePreset } from '../data/movements';
import type { AudioSourceMode, BreathPatternId, DspSnapshot, SynestheticDirection } from '../types/synesthesia';

interface SanctuaryCanvasPageProps {
  canvasHandleRef: React.RefObject<SynestheticCanvasHandle | null>;
  dspRef: React.MutableRefObject<DspSnapshot>;
  breathPhaseRef: React.MutableRefObject<number>;
  direction: SynestheticDirection;
  sourceMode: AudioSourceMode;
  rainEnabled: boolean;
  breathPattern: BreathPatternId;
  audioError: string | null;
  telemetry: {
    dominantFreqHz: number;
    musicalNote: string;
    rmsDb: number;
  };
  isInterpreting: boolean;
  onStartMic: () => Promise<void>;
  onStartSoundBath: () => void;
  onStartBinaural: () => void;
  onToggleRain: () => void;
  onChangeBreathPattern: (pattern: BreathPatternId) => void;
  onBreathCycleComplete: () => void;
  onUploadMusic: (file: File) => Promise<void>;
  onStopAudio: () => void;
  onSelectPalette: (preset: RelaxationPalettePreset) => void;
  onAiSync: () => Promise<void>;
  onCanvasInteract: (nx: number, ny: number, isClick: boolean) => void;
}

const BREATH_OPTIONS: { id: BreathPatternId; label: string }[] = [
  { id: 'off', label: 'No Breath' },
  { id: 'coherent', label: 'Coherent' },
  { id: 'calm478', label: '4-7-8' },
  { id: 'box', label: 'Box 4s' },
];

export function SanctuaryCanvasPage({
  canvasHandleRef,
  dspRef,
  breathPhaseRef,
  direction,
  sourceMode,
  rainEnabled,
  breathPattern,
  audioError,
  telemetry,
  isInterpreting,
  onStartMic,
  onStartSoundBath,
  onStartBinaural,
  onToggleRain,
  onChangeBreathPattern,
  onBreathCycleComplete,
  onUploadMusic,
  onStopAudio,
  onSelectPalette,
  onAiSync,
  onCanvasInteract,
}: SanctuaryCanvasPageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [zenHidden, setZenHidden] = useState(false);

  const isListening = sourceMode !== 'idle' || rainEnabled;

  const handleToggleFullscreen = () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      void stageRef.current.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div ref={stageRef} className="relative flex-1 min-h-0 bg-[#101210] overflow-hidden">
      {/* Pure Full-Bleed Blank Sanctuary Canvas */}
      <SynestheticCanvas
        ref={canvasHandleRef}
        direction={direction}
        activeMode="sanctuary"
        dspRef={dspRef}
        breathPhaseRef={breathPhaseRef}
        onInteract={onCanvasInteract}
      />

      {/* Synchronized Breathing Cadence Overlay */}
      <BreathPacerOverlay
        pattern={breathPattern}
        breathPhaseRef={breathPhaseRef}
        accentColor={direction.palette.primary}
        onCycleComplete={onBreathCycleComplete}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void onUploadMusic(file);
          e.target.value = '';
        }}
      />

      {/* Centered Gentle Invitation when Canvas is Waiting for Voice or Music */}
      {!isListening && (
        <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
          <div className="pointer-events-auto max-w-xl w-full bg-[#171A17]/88 backdrop-blur-md border border-[#2A2F2A] rounded-xl p-7 sm:p-8 text-center">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#EFECE6] text-balance">
              Blank Relaxation Canvas
            </h1>
            <p className="mt-2.5 text-sm text-[#C8C4BC] leading-relaxed">
              Connect your microphone, upload a calm track, or start a procedural sound bath. Soothing colors awaken and
              dance across the open canvas with your voice and breath.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => void onStartMic()}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#101210] bg-[#A7C9A2] rounded-lg hover:bg-[#B9D7B5] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>Connect Microphone</span>
              </button>

              <button
                type="button"
                onClick={onStartSoundBath}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-medium text-[#EFECE6] bg-[#101210] border border-[#2A2F2A] rounded-lg hover:border-[#A7C9A2]/60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Waves className="w-4 h-4 text-[#A7C9A2]" />
                <span>Sound Bath</span>
              </button>

              <button
                type="button"
                onClick={onStartBinaural}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-medium text-[#EFECE6] bg-[#101210] border border-[#2A2F2A] rounded-lg hover:border-[#C2A8C4]/60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Wind className="w-4 h-4 text-[#C2A8C4]" />
                <span>6 Hz Binaural</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-medium text-[#EFECE6] bg-[#101210] border border-[#2A2F2A] rounded-lg hover:border-[#D6B88D]/60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileAudio className="w-4 h-4 text-[#D6B88D]" />
                <span>Load Music</span>
              </button>
            </div>

            {audioError && (
              <div
                role="alert"
                className="mt-4 px-3.5 py-2.5 text-xs text-[#E5A99F] bg-[#291A18] border border-[#5E3832] rounded-lg text-left"
              >
                {audioError}
              </div>
            )}

            <div className="mt-6 pt-5 border-t border-[#2A2F2A] flex flex-wrap items-center justify-center gap-2">
              {RELAXATION_PALETTES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPalette(preset)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-[#C8C4BC] bg-[#101210] border border-[#2A2F2A] rounded hover:border-[#A7C9A2]/60 transition-colors cursor-pointer"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: preset.palette.primary }}
                  />
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Minimal Corner Toggle when Zen Hide UI is Active */}
      {isListening && zenHidden && (
        <button
          type="button"
          onClick={() => setZenHidden(false)}
          className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#C8C4BC] bg-[#171A17]/80 backdrop-blur-md border border-[#2A2F2A] rounded hover:border-[#A7C9A2]/60 transition-colors cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Show Controls</span>
        </button>
      )}

      {/* Whisper-Quiet Floating Control Bar when Sound is Flowing */}
      {isListening && !zenHidden && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-5xl bg-[#171A17]/88 backdrop-blur-md border border-[#2A2F2A] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-medium text-[#A7C9A2] whitespace-nowrap">
              {sourceMode === 'mic'
                ? 'Mic Synced'
                : sourceMode === 'file'
                  ? 'Music Synced'
                  : rainEnabled && sourceMode === 'idle'
                    ? 'Ocean Rain'
                    : 'Sound Bath Active'}
            </span>
            <span className="text-xs font-mono tabular-nums text-[#A6A39B] whitespace-nowrap">
              {telemetry.dominantFreqHz > 0
                ? `${telemetry.dominantFreqHz.toFixed(0)} Hz · ${telemetry.musicalNote}`
                : 'Listening gently'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Palette Swatches */}
            <div className="flex items-center gap-1.5 pr-1">
              {RELAXATION_PALETTES.map((preset) => {
                const isSelected = direction.palette.primary.toLowerCase() === preset.palette.primary.toLowerCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPalette(preset)}
                    title={preset.name}
                    aria-label={`Select ${preset.name} palette`}
                    className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                      isSelected ? 'border-[#EFECE6] scale-110' : 'border-[#EFECE6]/25 hover:scale-105'
                    }`}
                    style={{ backgroundColor: preset.palette.primary }}
                  />
                );
              })}
            </div>

            {/* Breath Pacer Switcher */}
            <div className="flex items-center gap-1 p-0.5 bg-[#101210] border border-[#2A2F2A] rounded">
              {BREATH_OPTIONS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onChangeBreathPattern(b.id)}
                  className={`px-2 py-1 text-[11px] rounded transition-colors whitespace-nowrap cursor-pointer ${
                    breathPattern === b.id
                      ? 'bg-[#232823] text-[#A7C9A2] font-medium'
                      : 'text-[#A6A39B] hover:text-[#EFECE6]'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {sourceMode !== 'mic' && (
              <button
                type="button"
                onClick={onToggleRain}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded border transition-colors whitespace-nowrap cursor-pointer ${
                  rainEnabled
                    ? 'bg-[#A7C9A2]/15 border-[#A7C9A2]/60 text-[#A7C9A2]'
                    : 'bg-[#101210] border-[#2A2F2A] text-[#C8C4BC] hover:border-[#4A524A]'
                }`}
              >
                <CloudRain className="w-3.5 h-3.5" />
                <span>Rain</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void onAiSync()}
              disabled={isInterpreting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isInterpreting ? 'Shifting...' : 'AI Hue'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="p-1.5 text-[#A6A39B] hover:text-[#EFECE6] transition-colors cursor-pointer"
              title="Toggle fullscreen"
              aria-label="Toggle fullscreen"
            >
              <Maximize className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setZenHidden(true)}
              className="p-1.5 text-[#A6A39B] hover:text-[#EFECE6] transition-colors cursor-pointer"
              title="Hide controls for pure blank canvas"
              aria-label="Hide controls"
            >
              <EyeOff className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onStopAudio}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#D98E82] bg-[#101210] border border-[#2A2F2A] rounded hover:border-[#D98E82]/60 transition-colors cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
