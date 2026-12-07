import { useEffect, useRef } from 'react';
import type { DspSnapshot, SynestheticPalette } from '../types/synesthesia';

interface SpectrumAnalyzerProps {
  dspRef: React.MutableRefObject<DspSnapshot>;
  palette: SynestheticPalette;
}

function safeHexColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const clean = value.trim().replace(/^#+/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`;
  }
  return fallback;
}

export function SpectrumAnalyzer({ dspRef, palette }: SpectrumAnalyzerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paletteRef = useRef(palette);

  useEffect(() => {
    paletteRef.current = palette;
  }, [palette]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const dsp = dspRef.current;
      const pal = paletteRef.current;
      const accentHex = safeHexColor(pal.accent, '#EFECE6');
      const primaryHex = safeHexColor(pal.primary, '#A7C9A2');
      const secondaryHex = safeHexColor(pal.secondary, '#C9C0B1');

      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(166, 163, 155, 0.1)';
      ctx.lineWidth = 1;
      [0.25, 0.5, 0.75].forEach((ratio) => {
        const y = Math.floor(h * ratio) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      });

      const bars = 64;
      const gap = 2;
      const barW = Math.max(2, (w - gap * (bars - 1)) / bars);

      for (let i = 0; i < bars; i++) {
        const logIdx = Math.pow(i / (bars - 1), 1.9);
        const bin = Math.min(dsp.spectrum.length - 1, Math.floor(logIdx * (dsp.spectrum.length * 0.6)));
        const val = dsp.active ? (dsp.spectrum[bin] || 0) / 255 : 0.04;
        const barH = Math.max(2, val * (h - 14));
        const x = i * (barW + gap);
        const y = h - barH;

        const grad = ctx.createLinearGradient(0, y, 0, h);
        grad.addColorStop(0, accentHex);
        grad.addColorStop(0.55, primaryHex);
        grad.addColorStop(1, secondaryHex);

        ctx.fillStyle = dsp.active ? grad : 'rgba(166, 163, 155, 0.16)';
        ctx.fillRect(x, y, barW, barH);
      }

      ctx.beginPath();
      const waveStep = Math.max(1, Math.floor(dsp.waveform.length / w));
      for (let x = 0; x < w; x++) {
        const idx = Math.min(dsp.waveform.length - 1, x * waveStep);
        const sample = dsp.active ? dsp.waveform[idx] || 0 : 0;
        const y = h * 0.38 + sample * (h * 0.3);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = 1.15;
      ctx.stroke();

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [dspRef]);

  return (
    <div className="w-full">
      <canvas
        ref={canvasRef}
        className="w-full h-24 block rounded bg-[#101210] border border-[#2A2F2A]"
        aria-label="Real-time audio frequency spectrum and waveform"
      />
      <div className="flex items-center justify-between mt-1.5 text-[11px] font-mono tabular-nums text-[#76746D]">
        <span>40 Hz</span>
        <span>250 Hz</span>
        <span>1.0 kHz</span>
        <span>4.0 kHz</span>
        <span>12 kHz</span>
      </div>
    </div>
  );
}
