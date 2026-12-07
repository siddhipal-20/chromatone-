import { useEffect, useState } from 'react';
import type { BreathPatternId } from '../types/synesthesia';

interface BreathPacerOverlayProps {
  pattern: BreathPatternId;
  breathPhaseRef: React.MutableRefObject<number>;
  accentColor: string;
  onCycleComplete: () => void;
}

interface PhaseSpec {
  label: 'Inhale' | 'Hold' | 'Exhale' | 'Rest';
  durationSec: number;
  startVal: number;
  endVal: number;
}

const BREATH_PATTERNS: Record<Exclude<BreathPatternId, 'off'>, PhaseSpec[]> = {
  coherent: [
    { label: 'Inhale', durationSec: 5.5, startVal: 0, endVal: 1 },
    { label: 'Exhale', durationSec: 5.5, startVal: 1, endVal: 0 },
  ],
  calm478: [
    { label: 'Inhale', durationSec: 4, startVal: 0, endVal: 1 },
    { label: 'Hold', durationSec: 7, startVal: 1, endVal: 1 },
    { label: 'Exhale', durationSec: 8, startVal: 1, endVal: 0 },
  ],
  box: [
    { label: 'Inhale', durationSec: 4, startVal: 0, endVal: 1 },
    { label: 'Hold', durationSec: 4, startVal: 1, endVal: 1 },
    { label: 'Exhale', durationSec: 4, startVal: 1, endVal: 0 },
    { label: 'Rest', durationSec: 4, startVal: 0, endVal: 0 },
  ],
};

function easeInOutSine(x: number): number {
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

export function BreathPacerOverlay({
  pattern,
  breathPhaseRef,
  accentColor,
  onCycleComplete,
}: BreathPacerOverlayProps) {
  const [display, setDisplay] = useState({ label: 'Inhale', remainingSec: 4, progress: 0.2 });

  useEffect(() => {
    if (pattern === 'off') {
      breathPhaseRef.current = 0.35;
      return;
    }

    const phases = BREATH_PATTERNS[pattern];
    const totalCycleSec = phases.reduce((acc, p) => acc + p.durationSec, 0);
    const startMs = performance.now();
    let lastCycleCount = 0;
    let lastUiUpdate = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsedSec = (now - startMs) / 1000;
      const completedCycles = Math.floor(elapsedSec / totalCycleSec);
      if (completedCycles > lastCycleCount) {
        lastCycleCount = completedCycles;
        onCycleComplete();
      }

      let cyclePos = elapsedSec % totalCycleSec;
      let activePhase = phases[0];
      for (let i = 0; i < phases.length; i++) {
        if (cyclePos <= phases[i].durationSec || i === phases.length - 1) {
          activePhase = phases[i];
          break;
        }
        cyclePos -= phases[i].durationSec;
      }

      const ratio = Math.max(0, Math.min(1, cyclePos / activePhase.durationSec));
      const eased = easeInOutSine(ratio);
      const breathVal =
        activePhase.startVal + (activePhase.endVal - activePhase.startVal) * eased;

      breathPhaseRef.current = breathVal;

      if (now - lastUiUpdate > 60) {
        lastUiUpdate = now;
        const remainingSec = Math.max(1, Math.ceil(activePhase.durationSec - cyclePos));
        setDisplay({
          label: activePhase.label,
          remainingSec,
          progress: breathVal,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [breathPhaseRef, onCycleComplete, pattern]);

  if (pattern === 'off') return null;

  const scale = 0.72 + display.progress * 0.4;

  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
      aria-live="polite"
    >
      <div className="relative w-44 h-44 flex items-center justify-center">
        <div
          className="absolute inset-0 rounded-full border transition-transform duration-75"
          style={{
            transform: `scale(${scale.toFixed(3)})`,
            borderColor: accentColor,
            opacity: 0.45 + display.progress * 0.35,
            boxShadow: `0 0 40px -10px ${accentColor}`,
          }}
        />
        <div
          className="absolute inset-5 rounded-full bg-[#101210]/40 backdrop-blur-[2px] border border-white/10"
          style={{
            transform: `scale(${(0.85 + display.progress * 0.25).toFixed(3)})`,
          }}
        />
        <div className="relative z-10 text-center">
          <div className="font-display text-lg font-medium text-[#EFECE6] tracking-wide">
            {display.label}
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-xs text-[#A6A39B]">
            {display.remainingSec}s
          </div>
        </div>
      </div>
    </div>
  );
}
