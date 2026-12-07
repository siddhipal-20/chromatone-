import { ArrowRight, CloudRain, Mic, Play, Square, Waves, Wind } from 'lucide-react';
import { SynestheticCanvas } from '../canvas/SynestheticCanvas';
import { CURATED_MOVEMENTS, type CuratedMovement } from '../data/movements';
import type { AudioSourceMode, DspSnapshot, SynestheticDirection, SynthPatchId } from '../types/synesthesia';

interface CoverPageProps {
  dspRef: React.MutableRefObject<DspSnapshot>;
  direction: SynestheticDirection;
  sourceMode: AudioSourceMode;
  rainEnabled: boolean;
  onEnterBlankCanvas: () => void;
  onConnectMicToBlankCanvas: () => Promise<void>;
  onEnterStudio: () => void;
  onLaunchMovement: (movement: CuratedMovement) => void;
  onStartCoverPatch: (patch: SynthPatchId, withRain: boolean) => void;
  onStopCoverAudio: () => void;
  onNavigateAtlas: () => void;
  onNavigateExhibition: () => void;
  onCanvasInteract: (nx: number, ny: number, isClick: boolean) => void;
}

export function CoverPage({
  dspRef,
  direction,
  sourceMode,
  rainEnabled,
  onEnterBlankCanvas,
  onConnectMicToBlankCanvas,
  onEnterStudio,
  onLaunchMovement,
  onStartCoverPatch,
  onStopCoverAudio,
  onNavigateAtlas,
  onNavigateExhibition,
  onCanvasInteract,
}: CoverPageProps) {
  const isPlayingCover = sourceMode !== 'idle' || rainEnabled;

  return (
    <div className="flex-1 overflow-y-auto bg-[#101210] text-[#EFECE6]">
      {/* Full-Bleed Interactive Relaxation Hero Frame */}
      <section className="relative min-h-[78vh] lg:min-h-[82vh] flex flex-col justify-between overflow-hidden border-b border-[#2A2F2A]">
        <div className="absolute inset-0">
          <SynestheticCanvas
            direction={direction}
            activeMode={direction.visualMode}
            dspRef={dspRef}
            onInteract={onCanvasInteract}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101210] via-[#101210]/55 to-[#101210]/35"
            aria-hidden="true"
          />
        </div>

        {/* Top Editorial Meta Strip & Live Cover Soundscape Preview Controls */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-6 lg:px-10 pt-8 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs font-mono tracking-wider text-[#C8C4BC]">
            SYNESTHETIC RELAXATION SANCTUARY · LIVE DSP &amp; GENERATIVE AI
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isPlayingCover ? (
              <button
                type="button"
                onClick={onStopCoverAudio}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded border bg-[#A7C9A2]/15 border-[#A7C9A2]/60 text-[#A7C9A2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop Cover Audio</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onStartCoverPatch('drone', true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EFECE6] bg-[#171A17]/85 backdrop-blur-md border border-[#2A2F2A] rounded hover:border-[#A7C9A2]/60 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <CloudRain className="w-3.5 h-3.5 text-[#A7C9A2]" />
                  <span>Ocean Rain + Drone</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartCoverPatch('binaural', false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EFECE6] bg-[#171A17]/85 backdrop-blur-md border border-[#2A2F2A] rounded hover:border-[#C2A8C4]/60 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Wind className="w-3.5 h-3.5 text-[#C2A8C4]" />
                  <span>6 Hz Theta Binaural</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartCoverPatch('chords', false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#EFECE6] bg-[#171A17]/85 backdrop-blur-md border border-[#2A2F2A] rounded hover:border-[#D6B88D]/60 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current text-[#D6B88D]" />
                  <span>Lydian Chimes</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Main Hero Typography & Direct Mic + Blank Canvas CTAs */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-6 lg:px-10 py-14 lg:py-20">
          <div className="max-w-3xl">
            <h1 className="font-display text-[clamp(2.5rem,5.2vw,4.5rem)] font-bold leading-[1.03] tracking-tight text-[#EFECE6] text-balance">
              Breathe, Listen, and Watch Sound Dance in Calm Light.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#C8C4BC] leading-relaxed max-w-2xl">
              An interactive creative-computing sanctuary combining 2048-point Web Audio DSP, guided breathwork,
              procedural binaural soundscapes, and Gemini AI visual direction.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => void onConnectMicToBlankCanvas()}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-[#101210] bg-[#A7C9A2] rounded-lg hover:bg-[#B9D7B5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>Connect Mic on Blank Canvas</span>
              </button>

              <button
                type="button"
                onClick={onEnterBlankCanvas}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#EFECE6] bg-[#171A17]/90 backdrop-blur-md border border-[#2A2F2A] rounded-lg hover:border-[#A7C9A2]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Blank Canvas</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onEnterStudio}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-[#C8C4BC] hover:text-[#A7C9A2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Full Studio Controls</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Calm Architecture Strip */}
      <section className="border-b border-[#2A2F2A] bg-[#171A17]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#2A2F2A]">
          {[
            { metric: 'Live Mic Sync', label: 'Colors glide smoothly with speaking voice, humming, or room music' },
            { metric: 'Breath Coupling', label: 'Coherent 5.5s, 4-7-8, and Box breathing rings phased with ambient light' },
            { metric: 'Theta + Rain', label: 'Procedural 6 Hz binaural oscillators and LFO-modulated pink noise wash' },
            { metric: 'Gemini AI', label: 'Real-time acoustic telemetry direction and mindful session reflections' },
          ].map((item) => (
            <div key={item.metric} className="py-5 px-4 first:pl-0 last:pr-0">
              <div className="font-mono tabular-nums text-lg font-semibold text-[#A7C9A2]">{item.metric}</div>
              <div className="mt-1 text-xs text-[#A6A39B] leading-relaxed">{item.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Curated Relaxation Movements Showcase */}
      <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#2A2F2A]">
          <div>
            <div className="text-xs font-mono text-[#D6B88D]">Guided Atmospheres</div>
            <h2 className="mt-2 font-display text-2xl lg:text-4xl font-semibold tracking-tight text-[#EFECE6] text-balance">
              Five Generative Visual Engines for Sound Meditation
            </h2>
          </div>
          <button
            type="button"
            onClick={onNavigateExhibition}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#C8C4BC] hover:text-[#A7C9A2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Exhibition Archive</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {CURATED_MOVEMENTS.map((movement, idx) => {
            const isLead = idx === 0 || idx === 3;
            return (
              <article
                key={movement.id}
                className={`group bg-[#171A17] border border-[#2A2F2A] rounded-lg overflow-hidden flex flex-col ${
                  isLead ? 'lg:col-span-2' : 'lg:col-span-1'
                }`}
              >
                <div className="relative aspect-[16/10] bg-[#101210] overflow-hidden border-b border-[#2A2F2A]">
                  <img
                    src={movement.imagePath}
                    alt={movement.direction.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101210]/75 via-transparent to-transparent" />
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#A6A39B]">
                      <span>{movement.index}.</span>
                      <span className="capitalize">{movement.direction.visualMode} Mode</span>
                      <span aria-hidden="true">·</span>
                      <span>{movement.frequencyRange}</span>
                    </div>
                    <h3 className="mt-2 font-display text-xl font-semibold text-[#EFECE6]">
                      {movement.direction.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#A6A39B] leading-relaxed">{movement.subtitle}</p>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-[#2A2F2A]">
                    <div className="flex items-center gap-1.5" aria-label="Movement palette">
                      {[
                        movement.direction.palette.primary,
                        movement.direction.palette.secondary,
                        movement.direction.palette.accent,
                      ].map((hex, i) => (
                        <span
                          key={`${movement.id}-col-${i}`}
                          className="w-4 h-4 rounded-full border border-[#EFECE6]/20"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => onLaunchMovement(movement)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Experience in Studio</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Signal-to-Sanctuary Engineering Pipeline */}
      <section className="border-t border-[#2A2F2A] bg-[#121512]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="text-xs font-mono text-[#D6B88D]">Zero-Static-Dataset Architecture</div>
              <h2 className="mt-2 font-display text-2xl lg:text-3xl font-semibold tracking-tight text-[#EFECE6]">
                Real-Time Signal Processing Pipeline
              </h2>
            </div>
            <button
              type="button"
              onClick={onNavigateAtlas}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#C8C4BC] hover:text-[#A7C9A2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Inspect Chromesthesia Wheel</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              {
                step: '01. Audio Capture',
                detail: 'Web Audio API routes isolated microphone streams, local tracks, or procedural binaural & rain synthesis.',
              },
              {
                step: '02. Spectral DSP',
                detail: '2048-point FFT computes 4-band energy, spectral centroid brightness, flux transients, and parabolic fundamental pitch.',
              },
              {
                step: '03. Bio-Rhythm Sync',
                detail: 'Physiological breath pacers modulate center field luminance and sound warmth at 60 frames per second.',
              },
              {
                step: '04. Gemini AI Direction',
                detail: 'Server-side Gemini models translate acoustic fingerprints into color harmony, fluid physics, and mindful reflections.',
              },
            ].map((node) => (
              <div key={node.step} className="p-5 bg-[#171A17] border border-[#2A2F2A] rounded-lg">
                <div className="font-mono text-xs text-[#A7C9A2]">{node.step}</div>
                <p className="mt-2.5 text-xs text-[#C8C4BC] leading-relaxed">{node.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#2A2F2A] bg-[#101210] py-8 px-6 lg:px-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#76746D]">
          <div className="flex items-center gap-2 text-[#C8C4BC] font-medium">
            <Waves className="w-4 h-4 text-[#A7C9A2]" />
            <span>Chromatone · AI-Augmented Synesthetic Relaxation Sanctuary</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={onEnterBlankCanvas} className="hover:text-[#EFECE6] cursor-pointer">
              Blank Canvas
            </button>
            <button type="button" onClick={onEnterStudio} className="hover:text-[#EFECE6] cursor-pointer">
              Live Studio
            </button>
            <button type="button" onClick={onNavigateAtlas} className="hover:text-[#EFECE6] cursor-pointer">
              Chromesthesia
            </button>
            <button type="button" onClick={onNavigateExhibition} className="hover:text-[#EFECE6] cursor-pointer">
              Exhibition
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
