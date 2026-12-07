import { useState } from 'react';
import { ArrowRight, Loader2, Mic, Play, Sparkles, Square, Volume2 } from 'lucide-react';
import { SynestheticCanvas } from '../canvas/SynestheticCanvas';
import { SpectrumAnalyzer } from '../components/SpectrumAnalyzer';
import { CHROMESTHESIA_NOTES, type ChromesthesiaNote } from '../data/movements';
import type { AudioSourceMode, DspSnapshot, SynestheticDirection } from '../types/synesthesia';

interface ChromesthesiaPageProps {
  dspRef: React.MutableRefObject<DspSnapshot>;
  direction: SynestheticDirection;
  sourceMode: AudioSourceMode;
  telemetry: {
    rmsDb: number;
    subBass: number;
    lowMid: number;
    highMid: number;
    brilliance: number;
    spectralCentroidHz: number;
    spectralFlux: number;
    dominantFreqHz: number;
    musicalNote: string;
    harmonicity: number;
    chromesthesiaHue: number;
  };
  onPlayPitch: (note: ChromesthesiaNote) => void;
  onToggleSynth: () => void;
  onConnectMic: () => Promise<void>;
  onRequestAi: (intent: string) => Promise<void>;
  isInterpreting: boolean;
  aiError: string | null;
  onApplyToBlankCanvas: () => void;
}

const SENSORY_LEXICON = [
  'Gentle moss mist rising over quiet stone',
  'Warm sandstone twilight drifting in slow breath',
  'Mellow cello resonance in hearthlight',
  'Dusk plum blossoms swaying in evening breeze',
];

export function ChromesthesiaPage({
  dspRef,
  direction,
  sourceMode,
  telemetry,
  onPlayPitch,
  onToggleSynth,
  onConnectMic,
  onRequestAi,
  isInterpreting,
  aiError,
  onApplyToBlankCanvas,
}: ChromesthesiaPageProps) {
  const [selectedNote, setSelectedNote] = useState<ChromesthesiaNote>(CHROMESTHESIA_NOTES[4]);
  const [lexiconInput, setLexiconInput] = useState('');

  const handleSelectNote = (item: ChromesthesiaNote) => {
    setSelectedNote(item);
    onPlayPitch(item);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#101210] text-[#EFECE6]">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-10 lg:py-14 space-y-12">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#2A2F2A]">
          <div className="max-w-2xl">
            <div className="text-xs font-mono text-[#D6B88D]">Pitch-Color Relaxation Map</div>
            <h1 className="mt-2 font-display text-3xl lg:text-4xl font-semibold tracking-tight text-[#EFECE6]">
              12-Tone Chromesthesia Atlas
            </h1>
            <p className="mt-2 text-sm text-[#A6A39B] leading-relaxed">
              Tap any tone on the radial wheel to sound a calming harmonic chime, or connect your microphone to see
              which color your voice naturally resonates with.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void onConnectMic()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Connect Mic</span>
            </button>
            <button
              type="button"
              onClick={onToggleSynth}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#EFECE6] bg-[#171A17] border border-[#2A2F2A] rounded hover:border-[#A7C9A2]/60 transition-colors whitespace-nowrap cursor-pointer"
            >
              {sourceMode === 'idle' ? (
                <>
                  <Play className="w-3.5 h-3.5 text-[#A7C9A2]" />
                  <span>Sound Bath Synth</span>
                </>
              ) : (
                <>
                  <Square className="w-3.5 h-3.5 text-[#D98E82]" />
                  <span>Stop Audio</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onApplyToBlankCanvas}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#EFECE6] bg-[#171A17] border border-[#2A2F2A] rounded hover:border-[#4A524A] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Open Blank Canvas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Chromesthesia Wheel + Live Resonance Canvas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Interactive 12-Tone SVG Wheel */}
          <div className="lg:col-span-6 bg-[#171A17] border border-[#2A2F2A] rounded-lg p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#EFECE6]">Interactive Pitch Wheel</h2>
                <p className="text-xs text-[#A6A39B]">Circle-of-fifths arrangement · click a note to chime</p>
              </div>
              <Volume2 className="w-4 h-4 text-[#A7C9A2] shrink-0" />
            </div>

            <div className="relative w-full max-w-[380px] aspect-square mx-auto my-2">
              <svg viewBox="-160 -160 320 320" className="w-full h-full">
                {CHROMESTHESIA_NOTES.map((item, idx) => {
                  const total = CHROMESTHESIA_NOTES.length;
                  const angleStart = ((idx - 0.5) / total) * Math.PI * 2 - Math.PI / 2;
                  const angleEnd = ((idx + 0.5) / total) * Math.PI * 2 - Math.PI / 2;
                  const angleMid = (angleStart + angleEnd) / 2;
                  const rOuter = 144;
                  const rInner = 64;

                  const x1 = Math.cos(angleStart) * rOuter;
                  const y1 = Math.sin(angleStart) * rOuter;
                  const x2 = Math.cos(angleEnd) * rOuter;
                  const y2 = Math.sin(angleEnd) * rOuter;
                  const x3 = Math.cos(angleEnd) * rInner;
                  const y3 = Math.sin(angleEnd) * rInner;
                  const x4 = Math.cos(angleStart) * rInner;
                  const y4 = Math.sin(angleStart) * rInner;

                  const d = [
                    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
                    `A ${rOuter} ${rOuter} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
                    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
                    `A ${rInner} ${rInner} 0 0 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
                    'Z',
                  ].join(' ');

                  const labelR = 106;
                  const lx = Math.cos(angleMid) * labelR;
                  const ly = Math.sin(angleMid) * labelR;
                  const isSelected = selectedNote.note === item.note;

                  return (
                    <g
                      key={item.note}
                      onClick={() => handleSelectNote(item)}
                      className="cursor-pointer group"
                      role="button"
                      tabIndex={0}
                      aria-label={`Play note ${item.note} at ${item.freqHz} Hz`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectNote(item);
                        }
                      }}
                    >
                      <path
                        d={d}
                        fill={item.hex}
                        fillOpacity={isSelected ? 0.92 : 0.38}
                        stroke={isSelected ? '#EFECE6' : '#101210'}
                        strokeWidth={isSelected ? 2.5 : 2}
                        className="transition-all duration-150 hover:fill-opacity-75"
                      />
                      <text
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={isSelected ? '#101210' : '#EFECE6'}
                        className="text-xs font-mono font-semibold pointer-events-none select-none"
                      >
                        {item.note}
                      </text>
                    </g>
                  );
                })}

                <circle cx="0" cy="0" r="54" fill="#101210" stroke="#2A2F2A" strokeWidth="1.5" />
                <text
                  x="0"
                  y="-8"
                  textAnchor="middle"
                  fill={selectedNote.hex}
                  className="text-xl font-display font-bold"
                >
                  {selectedNote.note}
                </text>
                <text
                  x="0"
                  y="14"
                  textAnchor="middle"
                  fill="#A6A39B"
                  className="text-[11px] font-mono tabular-nums"
                >
                  {selectedNote.freqHz.toFixed(1)} Hz
                </text>
              </svg>
            </div>

            <div className="mt-4 pt-4 border-t border-[#2A2F2A] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-5 h-5 rounded-full border border-[#EFECE6]/20 shrink-0"
                  style={{ backgroundColor: selectedNote.hex }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#EFECE6] truncate">
                    {selectedNote.scriabinImpression}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#A6A39B]">
                    Fundamental {selectedNote.freqHz.toFixed(2)} Hz · Hex {selectedNote.hex}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectNote(selectedNote)}
                className="px-3.5 py-1.5 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sound Tone
              </button>
            </div>
          </div>

          {/* Right: Live Synesthetic Preview & Real-Time DSP Scope */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="relative flex-1 min-h-[280px] rounded-lg overflow-hidden border border-[#2A2F2A] bg-[#101210]">
              <SynestheticCanvas
                direction={direction}
                activeMode={direction.visualMode}
                dspRef={dspRef}
              />
              <div className="pointer-events-none absolute top-4 left-4 bg-[#101210]/80 backdrop-blur-md border border-[#2A2F2A] rounded px-3.5 py-2">
                <div className="text-xs font-display font-semibold text-[#EFECE6]">
                  {direction.title} · <span className="capitalize text-[#A7C9A2]">{direction.visualMode}</span>
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[#A6A39B]">
                  Live Pitch {telemetry.dominantFreqHz > 0 ? `${telemetry.dominantFreqHz.toFixed(1)} Hz` : '--'} ·{' '}
                  {telemetry.musicalNote}
                </div>
              </div>
            </div>

            <div className="bg-[#171A17] border border-[#2A2F2A] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#EFECE6]">Live Harmonic Spectrum</span>
                <span className="font-mono tabular-nums text-[#A6A39B]">
                  Centroid {Math.round(telemetry.spectralCentroidHz)} Hz · Harmonicity{' '}
                  {Math.round(telemetry.harmonicity * 100)}%
                </span>
              </div>
              <SpectrumAnalyzer dspRef={dspRef} palette={direction.palette} />
            </div>
          </div>
        </div>

        {/* AI Sensory Lexicon Composer */}
        <section className="bg-[#171A17] border border-[#2A2F2A] rounded-lg p-6 lg:p-8 space-y-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#EFECE6]">AI Relaxation Mood Composer</h2>
            <p className="mt-1 text-xs text-[#A6A39B]">
              Choose a tranquil atmosphere or describe your own to synthesize a calming palette and motion profile.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {SENSORY_LEXICON.map((phrase) => {
              const isSelected = lexiconInput === phrase;
              return (
                <button
                  key={phrase}
                  type="button"
                  disabled={isInterpreting}
                  onClick={() => {
                    setLexiconInput(phrase);
                    void onRequestAi(phrase);
                  }}
                  className={`px-3 py-1.5 text-xs border rounded transition-colors cursor-pointer disabled:opacity-60 ${
                    isSelected
                      ? 'bg-[#232823] border-[#A7C9A2]/70 text-[#A7C9A2]'
                      : 'text-[#C8C4BC] bg-[#101210] border-[#2A2F2A] hover:border-[#A7C9A2]/60 hover:text-[#EFECE6]'
                  }`}
                >
                  {phrase}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={lexiconInput}
              onChange={(e) => setLexiconInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && lexiconInput.trim() && !isInterpreting) {
                  void onRequestAi(lexiconInput.trim());
                }
              }}
              placeholder="Enter a calming atmosphere or sensory metaphor..."
              className="flex-1 h-10 px-3.5 text-sm text-[#EFECE6] placeholder:text-[#76746D] bg-[#101210] border border-[#2A2F2A] rounded focus:outline-none focus:border-[#A7C9A2]/70"
            />
            <button
              type="button"
              disabled={isInterpreting || !lexiconInput.trim()}
              onClick={() => void onRequestAi(lexiconInput.trim())}
              className="h-10 px-5 inline-flex items-center justify-center gap-2 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isInterpreting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Synthesizing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Compose Mood</span>
                </>
              )}
            </button>
          </div>

          {aiError && (
            <div role="alert" className="px-3 py-2 text-xs text-[#E5A99F] bg-[#291A18] border border-[#5E3832] rounded">
              {aiError}
            </div>
          )}

          {/* Active Synthesized Mood Result */}
          <div className="p-4 bg-[#101210] border border-[#2A2F2A] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono text-[#A6A39B]">
                <span>Active Mood</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize text-[#A7C9A2]">{direction.visualMode} engine</span>
              </div>
              <div className="mt-1 font-display text-base font-semibold text-[#EFECE6]">{direction.title}</div>
              <p className="mt-0.5 text-xs text-[#C8C4BC] leading-relaxed">{direction.interpretation}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-1.5" aria-label="Active mood palette">
                {[
                  direction.palette.primary,
                  direction.palette.secondary,
                  direction.palette.accent,
                  direction.palette.voidTint,
                ].map((hex, i) => (
                  <span
                    key={`composer-swatch-${i}`}
                    title={hex}
                    className="w-5 h-5 rounded-full border border-[#EFECE6]/20"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={onApplyToBlankCanvas}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EFECE6] bg-[#171A17] border border-[#2A2F2A] rounded hover:border-[#A7C9A2]/60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Blank Canvas</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
