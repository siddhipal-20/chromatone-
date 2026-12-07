import { ArrowRight, Download, Image as ImageIcon, Trash2 } from 'lucide-react';
import { CURATED_MOVEMENTS, type CuratedMovement } from '../data/movements';
import type { CapturedFrame } from '../types/synesthesia';

interface ExhibitionPageProps {
  frames: CapturedFrame[];
  onDeleteFrame: (id: string) => void;
  onLaunchMovement: (movement: CuratedMovement) => void;
  onEnterBlankCanvas: () => void;
}

export function ExhibitionPage({
  frames,
  onDeleteFrame,
  onLaunchMovement,
  onEnterBlankCanvas,
}: ExhibitionPageProps) {
  const handleDownload = (frame: CapturedFrame) => {
    const link = document.createElement('a');
    link.href = frame.dataUrl;
    const slug = frame.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    link.download = `chromatone-${slug || 'frame'}.png`;
    link.click();
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#101210] text-[#EFECE6]">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-10 lg:py-14 space-y-14">
        {/* Page Title */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#2A2F2A]">
          <div>
            <div className="text-xs font-mono text-[#D6B88D]">Soundscape Archive</div>
            <h1 className="mt-2 font-display text-3xl lg:text-4xl font-semibold tracking-tight text-[#EFECE6]">
              Exhibition Archive &amp; Captured Plates
            </h1>
            <p className="mt-2 text-sm text-[#A6A39B] max-w-2xl leading-relaxed">
              Browse serene soundscape studies or revisit frames you captured from live voice and music sessions.
            </p>
          </div>
          <button
            type="button"
            onClick={onEnterBlankCanvas}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Blank Canvas</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Section 1: User-Captured Studio Frames */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#EFECE6]">
              Captured Session Frames ({frames.length})
            </h2>
          </div>

          {frames.length === 0 ? (
            <div className="py-14 px-6 border border-[#2A2F2A] bg-[#171A17]/70 rounded-lg text-center">
              <ImageIcon className="w-7 h-7 text-[#76746D] mx-auto mb-3" />
              <h3 className="text-sm font-medium text-[#EFECE6]">No personal snapshots captured yet</h3>
              <p className="mt-1 text-xs text-[#A6A39B] max-w-md mx-auto">
                Open the Studio, connect your microphone or sound bath, and press Capture Frame to archive a snapshot
                here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {frames.map((frame) => (
                <article
                  key={frame.id}
                  className="bg-[#171A17] border border-[#2A2F2A] rounded-lg overflow-hidden flex flex-col"
                >
                  <div className="aspect-video bg-[#101210] overflow-hidden border-b border-[#2A2F2A]">
                    <img
                      src={frame.dataUrl}
                      alt={frame.title}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#EFECE6] truncate">{frame.title}</h3>
                      <div className="mt-1 flex items-center gap-2 text-xs font-mono tabular-nums text-[#A6A39B]">
                        <span>{frame.dominantFreqHz > 0 ? `${frame.dominantFreqHz.toFixed(1)} Hz` : 'Ambient'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{frame.musicalNote}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{frame.visualMode}</span>
                      </div>
                      {frame.reflectionNote && (
                        <p className="mt-2 text-xs text-[#C8C4BC] leading-relaxed line-clamp-2">
                          {frame.reflectionNote}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#2A2F2A]">
                      <div className="flex items-center gap-1.5">
                        {[frame.palette.primary, frame.palette.secondary, frame.palette.accent].map((hex, i) => (
                          <span
                            key={`${frame.id}-${i}`}
                            className="w-4 h-4 rounded-full border border-[#EFECE6]/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownload(frame)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#EFECE6] bg-[#232823] border border-[#343B34] rounded hover:border-[#A7C9A2]/60 transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Save PNG</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFrame(frame.id)}
                          className="p-1.5 text-[#A6A39B] hover:text-[#D98E82] transition-colors cursor-pointer"
                          aria-label={`Delete ${frame.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Curated Exhibition Studies */}
        <section className="space-y-6 pt-6 border-t border-[#2A2F2A]">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#EFECE6]">Curated Soundscape Plates</h2>
            <p className="mt-1 text-xs text-[#A6A39B]">
              Select any curated atmosphere to open it directly in the Live Studio.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {CURATED_MOVEMENTS.map((movement) => (
              <article
                key={movement.id}
                className="bg-[#171A17] border border-[#2A2F2A] rounded-lg overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#101210] overflow-hidden border-b border-[#2A2F2A]">
                  <img
                    src={movement.imagePath}
                    alt={movement.direction.title}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <div>
                    <div className="text-xs font-mono text-[#A6A39B]">
                      {movement.accession} · <span className="capitalize">{movement.direction.visualMode}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-xl font-semibold text-[#EFECE6]">
                      {movement.direction.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#A6A39B] leading-relaxed">
                      {movement.direction.interpretation}
                    </p>

                    <dl className="mt-4 pt-4 border-t border-[#2A2F2A] grid grid-cols-3 gap-3 text-xs">
                      <div>
                        <dt className="text-[#76746D]">Frequency Focus</dt>
                        <dd className="mt-0.5 font-mono tabular-nums text-[#EFECE6]">{movement.frequencyRange}</dd>
                      </div>
                      <div>
                        <dt className="text-[#76746D]">Symmetry Fold</dt>
                        <dd className="mt-0.5 font-mono tabular-nums text-[#EFECE6]">
                          {movement.direction.physics.symmetry}-fold
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#76746D]">Synth Patch</dt>
                        <dd className="mt-0.5 font-mono capitalize text-[#A7C9A2]">{movement.recommendedPatch}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-[#2A2F2A]">
                    <div className="flex items-center gap-1.5">
                      {[
                        movement.direction.palette.primary,
                        movement.direction.palette.secondary,
                        movement.direction.palette.accent,
                      ].map((hex, i) => (
                        <span
                          key={`${movement.id}-swatch-${i}`}
                          className="w-4 h-4 rounded-full border border-[#EFECE6]/20"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => onLaunchMovement(movement)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] transition-colors cursor-pointer"
                    >
                      <span>Open in Live Studio</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
