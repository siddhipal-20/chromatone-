import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { DspSnapshot, SynestheticDirection, VisualMode } from '../types/synesthesia';

export interface SynestheticCanvasHandle {
  capturePng: () => string | null;
}

interface SynestheticCanvasProps {
  direction: SynestheticDirection;
  activeMode: VisualMode;
  dspRef: React.MutableRefObject<DspSnapshot>;
  breathPhaseRef?: React.MutableRefObject<number>;
  onInteract?: (normalizedX: number, normalizedY: number, isClick: boolean) => void;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  band: number;
  size: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: Rgb;
}

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 0,
      g: parseInt(clean[1] + clean[1], 16) || 0,
      b: parseInt(clean[2] + clean[2], 16) || 0,
    };
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return { r: 245, g: 158, b: 11 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(curr: Rgb, target: Rgb, t: number): Rgb {
  return {
    r: lerp(curr.r, target.r, t),
    g: lerp(curr.g, target.g, t),
    b: lerp(curr.b, target.b, t),
  };
}

function rgba(c: Rgb, a: number): string {
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

function hslToRgb(hDeg: number, sPct: number, lPct: number): Rgb {
  const h = ((hDeg % 360) + 360) % 360;
  const s = sPct / 100;
  const l = lPct / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return {
    r: (r + m) * 255,
    g: (g + m) * 255,
    b: (b + m) * 255,
  };
}

export const SynestheticCanvas = forwardRef<SynestheticCanvasHandle, SynestheticCanvasProps>(
  function SynestheticCanvas({ direction, activeMode, dspRef, breathPhaseRef, onInteract }, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const directionRef = useRef(direction);
    const modeRef = useRef(activeMode);

    useEffect(() => {
      directionRef.current = direction;
    }, [direction]);

    useEffect(() => {
      modeRef.current = activeMode;
    }, [activeMode]);

    useImperativeHandle(ref, () => ({
      capturePng: () => {
        if (!canvasRef.current) return null;
        return canvasRef.current.toDataURL('image/png');
      },
    }));

    const pointerRef = useRef({ x: 0.5, y: 0.5, active: false, down: false, rippleReq: false });

    useEffect(() => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let width = 1;
      let height = 1;
      let dpr = 1;
      let resizeRafId = 0;

      const resize = () => {
        const rect = container.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        const nextWidth = Math.max(1, Math.floor(rect.width));
        const nextHeight = Math.max(1, Math.floor(rect.height));
        const nextPixelW = Math.floor(nextWidth * dpr);
        const nextPixelH = Math.floor(nextHeight * dpr);

        if (canvas.width === nextPixelW && canvas.height === nextPixelH) {
          return;
        }

        width = nextWidth;
        height = nextHeight;
        canvas.width = nextPixelW;
        canvas.height = nextPixelH;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#101210';
        ctx.fillRect(0, 0, width, height);
      };

      resize();
      const observer = new ResizeObserver(() => {
        window.cancelAnimationFrame(resizeRafId);
        resizeRafId = window.requestAnimationFrame(resize);
      });
      observer.observe(container);

      // Smoothly interpolated visual state
      let currPrimary = hexToRgb(directionRef.current.palette.primary);
      let currSecondary = hexToRgb(directionRef.current.palette.secondary);
      let currAccent = hexToRgb(directionRef.current.palette.accent);
      let currVoid = hexToRgb(directionRef.current.palette.voidTint);

      const currPhysics = { ...directionRef.current.physics };

      const PARTICLE_COUNT = 620;
      const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: 0,
        vy: 0,
        life: Math.random() * 140,
        maxLife: 90 + Math.random() * 140,
        band: i % 4,
        size: 1 + Math.random() * 2.2,
      }));

      const shockwaves: Shockwave[] = [];
      const horizonHistory: number[][] = [];
      const HORIZON_ROWS = 26;
      const HORIZON_BINS = 72;

      let time = 0;
      let lastOnsetTime = 0;
      let rafId = 0;

      const spawnShockwave = (x: number, y: number, color: Rgb, maxRadius: number) => {
        if (shockwaves.length > 14) shockwaves.shift();
        shockwaves.push({
          x,
          y,
          radius: 12,
          maxRadius,
          alpha: 0.75,
          color,
        });
      };

      const render = () => {
        const dsp = dspRef.current;
        const target = directionRef.current;
        const mode = modeRef.current;

        const speedFactor = reducedMotion ? 0.3 : 1;
        time += 0.016 * speedFactor * (1 + dsp.rms * 1.4);

        // Smooth palette & physics interpolation
        currPrimary = lerpRgb(currPrimary, hexToRgb(target.palette.primary), 0.045);
        currSecondary = lerpRgb(currSecondary, hexToRgb(target.palette.secondary), 0.045);
        currAccent = lerpRgb(currAccent, hexToRgb(target.palette.accent), 0.045);
        currVoid = lerpRgb(currVoid, hexToRgb(target.palette.voidTint), 0.045);

        currPhysics.turbulence = lerp(currPhysics.turbulence, target.physics.turbulence, 0.05);
        currPhysics.symmetry = lerp(currPhysics.symmetry, target.physics.symmetry, 0.05);
        currPhysics.trailDecay = lerp(currPhysics.trailDecay, target.physics.trailDecay, 0.05);
        currPhysics.particleDensity = lerp(currPhysics.particleDensity, target.physics.particleDensity, 0.05);
        currPhysics.waveHarmonics = lerp(currPhysics.waveHarmonics, target.physics.waveHarmonics, 0.05);
        currPhysics.luminance = lerp(currPhysics.luminance, target.physics.luminance, 0.05);

        const cx = width * 0.5;
        const cy = height * 0.5;
        const minDim = Math.min(width, height);

        // Clamp voidTint brightness to preserve warm dark basalt contrast
        const safeVoid: Rgb = {
          r: Math.min(28, currVoid.r),
          g: Math.min(28, currVoid.g),
          b: Math.min(26, currVoid.b),
        };

        // Trail persistence background fade
        const decay = mode === 'horizon' ? Math.max(0.22, currPhysics.trailDecay * 1.8) : currPhysics.trailDecay;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba(safeVoid, decay);
        ctx.fillRect(0, 0, width, height);

        // Subtle ambient center radial glow coupled with sub-bass & guided breathing phase
        const breathFactor = breathPhaseRef ? breathPhaseRef.current : 0.35 + Math.sin(time * 0.45) * 0.15;
        const glowRadius = minDim * (0.3 + breathFactor * 0.22 + dsp.subBass * 0.24);
        const bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowRadius);
        bgGrad.addColorStop(0, rgba(currPrimary, 0.045 + breathFactor * 0.04 + dsp.subBass * 0.08));
        bgGrad.addColorStop(0.55, rgba(currSecondary, 0.02 + dsp.lowMid * 0.05));
        bgGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);

        // Gentle water-like pointer ripple when user clicks/touches canvas
        if (pointerRef.current.rippleReq) {
          pointerRef.current.rippleReq = false;
          spawnShockwave(
            pointerRef.current.x * width,
            pointerRef.current.y * height,
            currAccent,
            minDim * 0.28,
          );
        }

        // Acoustic transient shockwaves (suppressed in calm sanctuary mode for serene flow)
        if (mode !== 'sanctuary' && dsp.onsetDetected && performance.now() - lastOnsetTime > 220) {
          lastOnsetTime = performance.now();
          spawnShockwave(cx, cy, currAccent, minDim * (0.38 + dsp.spectralFlux * 0.4));
        }

        const energy = dsp.active ? Math.max(0.08, dsp.rms * 2.2) : 0.1;
        const lum = currPhysics.luminance;

        ctx.globalCompositeOperation = 'lighter';

        // ------------------------------------------------------------------
        // VISUALIZER 0: SANCTUARY AURORA DANCE (Calming Voice & Music Flow)
        // ------------------------------------------------------------------
        if (mode === 'sanctuary') {
          // Gently tint primary/accent toward live pitch chromesthesia hue when singing/playing
          const voiceColor = dsp.active && dsp.dominantFreqHz > 40
            ? lerpRgb(currPrimary, hslToRgb(dsp.chromesthesiaHue, 62, 68), 0.35)
            : currPrimary;

          const audioLift = dsp.active ? Math.min(1.6, dsp.rms * 3.4) : 0.15;
          const danceSpeed = time * (0.45 + dsp.lowMid * 0.65);

          // 1. Breathing Watercolor Color Clouds that dance & swell with voice/music
          const clouds = [
            { bx: 0.32, by: 0.42, rx: 0.14, ry: 0.12, phase: 0.0, band: dsp.subBass, col: voiceColor },
            { bx: 0.68, by: 0.54, rx: 0.16, ry: 0.14, phase: 1.7, band: dsp.lowMid, col: currSecondary },
            { bx: 0.48, by: 0.35, rx: 0.18, ry: 0.11, phase: 3.1, band: dsp.highMid, col: currAccent },
            { bx: 0.56, by: 0.66, rx: 0.15, ry: 0.13, phase: 4.4, band: dsp.brilliance, col: voiceColor },
          ];

          for (let c = 0; c < clouds.length; c++) {
            const cl = clouds[c];
            const driftX = Math.sin(danceSpeed * 0.55 + cl.phase) * width * cl.rx;
            const driftY = Math.cos(danceSpeed * 0.42 + cl.phase * 1.3) * height * cl.ry;

            let px = width * cl.bx + driftX;
            let py = height * cl.by + driftY;

            if (pointerRef.current.active) {
              px = lerp(px, pointerRef.current.x * width, 0.12);
              py = lerp(py, pointerRef.current.y * height, 0.12);
            }

            const radius = minDim * (0.24 + cl.band * 0.28 + audioLift * 0.1) * (0.85 + currPhysics.turbulence * 0.35);
            const cloudGrad = ctx.createRadialGradient(px, py, 0, px, py, radius);
            const alpha = (0.06 + cl.band * 0.16 + audioLift * 0.05) * lum;
            cloudGrad.addColorStop(0, rgba(cl.col, alpha));
            cloudGrad.addColorStop(0.5, rgba(cl.col, alpha * 0.42));
            cloudGrad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = cloudGrad;
            ctx.beginPath();
            ctx.arc(px, py, radius, 0, Math.PI * 2);
            ctx.fill();
          }

          // 2. Flowing Silk Aurora Ribbons swaying to live waveform & pitch
          const ribbonCount = Math.max(3, Math.round(currPhysics.waveHarmonics) + 1);
          const waveLen = dsp.waveform.length;

          for (let r = 0; r < ribbonCount; r++) {
            const norm = r / Math.max(1, ribbonCount - 1);
            const baseY = lerp(height * 0.28, height * 0.72, norm);
            const ribbonCol = r % 3 === 0 ? voiceColor : r % 3 === 1 ? currSecondary : currAccent;
            const steps = 96;

            ctx.beginPath();
            for (let s = 0; s <= steps; s++) {
              const xNorm = s / steps;
              const x = xNorm * width;
              const waveIdx = Math.floor(xNorm * (waveLen - 1));
              const waveVal = dsp.active ? (dsp.waveform[waveIdx] || 0) : 0;

              const sway =
                Math.sin(xNorm * Math.PI * (2 + norm * 1.6) + danceSpeed * 0.7 + r * 0.9) *
                  (24 + dsp.subBass * 68 + currPhysics.turbulence * 32) +
                Math.cos(xNorm * Math.PI * 3.5 - danceSpeed * 0.5 + r) * (12 + dsp.lowMid * 36);

              const voiceRipple = waveVal * (42 + dsp.highMid * 110);
              const envelope = Math.sin(xNorm * Math.PI);
              const y = baseY + (sway + voiceRipple) * (0.35 + envelope * 0.65);

              if (s === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }

            ctx.strokeStyle = rgba(ribbonCol, (0.14 + audioLift * 0.24) * lum * (1.1 - norm * 0.35));
            ctx.lineWidth = 2.4 + dsp.subBass * 3.5;
            ctx.stroke();
          }

          // 3. Gentle Dancing Motes floating upward on high frequencies
          const moteCount = Math.floor(140 * Math.max(0.35, currPhysics.particleDensity));
          for (let i = 0; i < moteCount; i++) {
            const p = particles[i];
            p.life += 0.65;
            if (p.life > p.maxLife || p.y < -20 || p.x < -20 || p.x > width + 20) {
              p.x = Math.random() * width;
              p.y = height * (0.35 + Math.random() * 0.65);
              p.life = 0;
              p.vx = 0;
              p.vy = 0;
            }

            const driftAngle = Math.sin(p.y * 0.006 + time * 0.35 + i * 0.1) * 0.9;
            const rise = (0.35 + dsp.brilliance * 1.8 + dsp.highMid * 1.1) * speedFactor;
            p.x += Math.sin(driftAngle) * (0.4 + currPhysics.turbulence * 1.1) * speedFactor;
            p.y -= rise;

            const fade = Math.sin((p.life / p.maxLife) * Math.PI);
            const moteCol = i % 2 === 0 ? currAccent : voiceColor;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * (0.7 + dsp.brilliance * 1.1), 0, Math.PI * 2);
            ctx.fillStyle = rgba(moteCol, fade * (0.18 + dsp.brilliance * 0.45 + audioLift * 0.12) * lum);
            ctx.fill();
          }
        }

        // ------------------------------------------------------------------
        // VISUALIZER 1: CYMATIC RESONANCE
        // ------------------------------------------------------------------
        else if (mode === 'cymatic') {
          const rings = Math.max(3, Math.round(currPhysics.waveHarmonics) + 1);
          const sym = Math.max(3, Math.round(currPhysics.symmetry));
          const waveLen = dsp.waveform.length;

          for (let rIdx = 0; rIdx < rings; rIdx++) {
            const norm = (rIdx + 1) / rings;
            const baseR = minDim * (0.1 + norm * 0.34) * (1 + dsp.subBass * 0.16);
            const ringColor = rIdx % 3 === 0 ? currPrimary : rIdx % 3 === 1 ? currSecondary : currAccent;
            const segments = 180;

            ctx.beginPath();
            for (let s = 0; s <= segments; s++) {
              const theta = (s / segments) * Math.PI * 2;
              const waveSample = dsp.active
                ? dsp.waveform[Math.floor((s / segments) * (waveLen - 1))] || 0
                : Math.sin(theta * 3 + time * 1.4) * 0.08;

              const chladni =
                Math.sin(theta * sym + time * (0.8 + rIdx * 0.25)) *
                Math.cos(theta * (rIdx + 2) - time * 0.6);

              const pointerPull = pointerRef.current.active
                ? Math.sin(theta - Math.atan2(pointerRef.current.y * height - cy, pointerRef.current.x * width - cx)) *
                  12 *
                  (0.4 + dsp.highMid)
                : 0;

              const displacement =
                chladni * (14 + dsp.lowMid * 46 + currPhysics.turbulence * 22) +
                waveSample * (38 + dsp.highMid * 95) +
                pointerPull;

              const rad = Math.max(8, baseR + displacement);
              const px = cx + Math.cos(theta) * rad;
              const py = cy + Math.sin(theta) * rad;
              if (s === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.strokeStyle = rgba(ringColor, (0.28 + energy * 0.55) * lum * (1.15 - norm * 0.45));
            ctx.lineWidth = 1.2 + (1 - norm) * 1.6 + dsp.brilliance * 1.4;
            ctx.stroke();
          }

          // Inner harmonic filament star
          const filamentCount = sym * 2;
          ctx.beginPath();
          for (let f = 0; f < filamentCount; f++) {
            const angle = (f / filamentCount) * Math.PI * 2 + time * 0.18;
            const binIdx = Math.min(dsp.spectrum.length - 1, Math.floor((f / filamentCount) * 180));
            const binAmp = dsp.active ? (dsp.spectrum[binIdx] || 0) / 255 : 0.22;
            const len = minDim * (0.08 + binAmp * 0.34);
            ctx.moveTo(cx + Math.cos(angle) * 14, cy + Math.sin(angle) * 14);
            ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
          }
          ctx.strokeStyle = rgba(currAccent, (0.22 + dsp.brilliance * 0.5) * lum);
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // ------------------------------------------------------------------
        // VISUALIZER 2: CHROMATIC FLOW FIELD
        // ------------------------------------------------------------------
        else if (mode === 'flow') {
          const activeCount = Math.floor(PARTICLE_COUNT * Math.max(0.25, currPhysics.particleDensity));
          const turb = 0.0022 + currPhysics.turbulence * 0.0045;
          const speedScale = (1.1 + dsp.lowMid * 3.8 + dsp.brilliance * 2.5) * speedFactor;

          for (let i = 0; i < activeCount; i++) {
            const p = particles[i];
            p.life += 1;
            if (p.life > p.maxLife || p.x < -20 || p.x > width + 20 || p.y < -20 || p.y > height + 20) {
              const spawnAngle = Math.random() * Math.PI * 2;
              const spawnR = Math.random() * minDim * 0.38;
              p.x = cx + Math.cos(spawnAngle) * spawnR;
              p.y = cy + Math.sin(spawnAngle) * spawnR;
              p.vx = 0;
              p.vy = 0;
              p.life = 0;
            }

            const bandEnergy =
              p.band === 0
                ? dsp.subBass
                : p.band === 1
                  ? dsp.lowMid
                  : p.band === 2
                    ? dsp.highMid
                    : dsp.brilliance;

            // Curl-like trigonometric harmonic vector field
            const angle =
              Math.sin(p.x * turb + time * 0.45) * Math.PI * currPhysics.waveHarmonics * 0.45 +
              Math.cos(p.y * turb - time * 0.38) * Math.PI * 1.3;

            let ax = Math.cos(angle) * speedScale * (0.65 + bandEnergy * 1.4);
            let ay = Math.sin(angle) * speedScale * (0.65 + bandEnergy * 1.4);

            // Pointer harmonic attractor
            if (pointerRef.current.active) {
              const dx = pointerRef.current.x * width - p.x;
              const dy = pointerRef.current.y * height - p.y;
              const distSq = dx * dx + dy * dy + 2500;
              const force = (pointerRef.current.down ? 1600 : 650) / distSq;
              ax += dx * force - dy * force * 0.45;
              ay += dy * force + dx * force * 0.45;
            }

            const prevX = p.x;
            const prevY = p.y;
            p.vx = p.vx * 0.86 + ax * 0.25;
            p.vy = p.vy * 0.86 + ay * 0.25;
            p.x += p.vx;
            p.y += p.vy;

            const lifeRatio = Math.sin((p.life / p.maxLife) * Math.PI);
            const pColor = p.band === 0 ? currPrimary : p.band === 1 ? currSecondary : p.band === 2 ? currAccent : currPrimary;
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(p.x, p.y);
            ctx.strokeStyle = rgba(pColor, lifeRatio * (0.28 + bandEnergy * 0.68) * lum);
            ctx.lineWidth = p.size * (0.8 + bandEnergy * 1.3);
            ctx.stroke();
          }
        }

        // ------------------------------------------------------------------
        // VISUALIZER 3: HARMONIC LATTICE (3D Crystalline Geometry)
        // ------------------------------------------------------------------
        else if (mode === 'lattice') {
          const folds = Math.max(3, Math.round(currPhysics.symmetry));
          const layers = Math.max(3, Math.round(currPhysics.waveHarmonics) + 1);
          const rotY = time * 0.42 + (pointerRef.current.x - 0.5) * 1.4;
          const rotX = time * 0.27 + (pointerRef.current.y - 0.5) * 1.4;
          const cosY = Math.cos(rotY);
          const sinY = Math.sin(rotY);
          const cosX = Math.cos(rotX);
          const sinX = Math.sin(rotX);

          const project = (x: number, y: number, z: number) => {
            const x1 = x * cosY - z * sinY;
            const z1 = z * cosY + x * sinY;
            const y2 = y * cosX - z1 * sinX;
            const z2 = z1 * cosX + y * sinX;
            const fov = 580;
            const scale = fov / Math.max(120, fov + z2);
            return { x: cx + x1 * scale, y: cy + y2 * scale, scale };
          };

          const allLayers: { x: number; y: number }[][] = [];
          for (let l = 0; l < layers; l++) {
            const tNorm = l / Math.max(1, layers - 1);
            const bandBoost =
              l % 3 === 0 ? dsp.subBass : l % 3 === 1 ? dsp.lowMid : dsp.highMid;
            const radius = minDim * (0.1 + tNorm * 0.28) * (1 + bandBoost * 0.35);
            const zOffset = Math.sin(time * 0.9 + l * 0.8) * (40 + dsp.brilliance * 95);
            const pts: { x: number; y: number }[] = [];

            for (let v = 0; v < folds; v++) {
              const theta = (v / folds) * Math.PI * 2 + time * (l % 2 === 0 ? 0.25 : -0.2);
              const px3 = Math.cos(theta) * radius;
              const py3 = Math.sin(theta) * radius;
              const pz3 = zOffset + Math.cos(theta * 2 + time) * (18 + currPhysics.turbulence * 42);
              pts.push(project(px3, py3, pz3));
            }
            allLayers.push(pts);

            const col = l % 3 === 0 ? currPrimary : l % 3 === 1 ? currSecondary : currAccent;
            ctx.beginPath();
            pts.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.closePath();
            ctx.strokeStyle = rgba(col, (0.35 + bandBoost * 0.55) * lum);
            ctx.lineWidth = 1.4 + dsp.subBass * 1.6;
            ctx.stroke();

            // Luminous nodes at vertices
            pts.forEach((pt) => {
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, 2 + dsp.brilliance * 3.5, 0, Math.PI * 2);
              ctx.fillStyle = rgba(currAccent, (0.45 + dsp.brilliance * 0.5) * lum);
              ctx.fill();
            });
          }

          // Connect harmonic chords between adjacent layers
          for (let l = 0; l < allLayers.length - 1; l++) {
            const a = allLayers[l];
            const b = allLayers[l + 1];
            ctx.beginPath();
            for (let v = 0; v < folds; v++) {
              const nextV = (v + 1) % folds;
              ctx.moveTo(a[v].x, a[v].y);
              ctx.lineTo(b[nextV].x, b[nextV].y);
            }
            ctx.strokeStyle = rgba(currSecondary, (0.12 + dsp.highMid * 0.35) * lum);
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }

        // ------------------------------------------------------------------
        // VISUALIZER 4: SPECTROGRAPHIC HORIZON
        // ------------------------------------------------------------------
        else if (mode === 'horizon') {
          const row = new Array<number>(HORIZON_BINS);
          for (let i = 0; i < HORIZON_BINS; i++) {
            if (dsp.active) {
              // Logarithmic frequency sampling for musical spacing
              const logNorm = Math.pow(i / (HORIZON_BINS - 1), 1.85);
              const binIdx = Math.min(dsp.spectrum.length - 1, Math.floor(logNorm * (dsp.spectrum.length * 0.55)));
              row[i] = (dsp.spectrum[binIdx] || 0) / 255;
            } else {
              row[i] =
                0.14 * Math.sin(i * 0.24 + time * 1.4) +
                0.1 * Math.cos(i * 0.11 - time * 0.8) +
                0.16;
            }
          }
          horizonHistory.unshift(row);
          if (horizonHistory.length > HORIZON_ROWS) horizonHistory.pop();

          ctx.globalCompositeOperation = 'source-over';
          const horizonTop = height * 0.26;
          const horizonBottom = height * 0.86;

          for (let r = horizonHistory.length - 1; r >= 0; r--) {
            const depth = r / Math.max(1, HORIZON_ROWS - 1); // 0 near -> 1 far
            const persp = 1 - depth * 0.62;
            const yBase = lerp(horizonBottom, horizonTop, Math.pow(depth, 0.85));
            const rowWidth = width * 0.88 * persp;
            const startX = cx - rowWidth * 0.5;
            const vals = horizonHistory[r];

            ctx.beginPath();
            ctx.moveTo(startX, yBase);
            for (let i = 0; i < vals.length; i++) {
              const x = startX + (i / (vals.length - 1)) * rowWidth;
              const amp = vals[i] * (minDim * 0.24) * persp * (0.8 + currPhysics.waveHarmonics * 0.08);
              ctx.lineTo(x, yBase - amp);
            }
            ctx.lineTo(startX + rowWidth, yBase + 22);
            ctx.lineTo(startX, yBase + 22);
            ctx.closePath();

            ctx.fillStyle = rgba(safeVoid, 0.88);
            ctx.fill();

            const strokeCol =
              depth < 0.33 ? currAccent : depth < 0.66 ? currPrimary : currSecondary;
            ctx.strokeStyle = rgba(strokeCol, (1 - depth * 0.72) * (0.45 + energy * 0.5) * lum);
            ctx.lineWidth = Math.max(0.8, 2.1 * persp);
            ctx.stroke();
          }
          ctx.globalCompositeOperation = 'lighter';
        }

        // Render expanding acoustic transient shockwaves on top
        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          sw.radius += (sw.maxRadius - sw.radius) * 0.08 + 2.2;
          sw.alpha *= 0.93;
          if (sw.alpha < 0.02 || sw.radius >= sw.maxRadius) {
            shockwaves.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
          ctx.strokeStyle = rgba(sw.color, sw.alpha * lum);
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        rafId = window.requestAnimationFrame(render);
      };

      rafId = window.requestAnimationFrame(render);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.cancelAnimationFrame(resizeRafId);
        observer.disconnect();
      };
    }, [dspRef]);

    const updatePointer = (e: React.PointerEvent<HTMLCanvasElement>, isClick: boolean) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
      pointerRef.current.x = nx;
      pointerRef.current.y = ny;
      pointerRef.current.active = true;
      if (isClick) {
        pointerRef.current.rippleReq = true;
        if (onInteract) onInteract(nx, ny, true);
      }
    };

    return (
      <div ref={containerRef} className="relative w-full h-full overflow-hidden">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block cursor-crosshair touch-none"
          onPointerMove={(e) => updatePointer(e, false)}
          onPointerDown={(e) => {
            pointerRef.current.down = true;
            updatePointer(e, true);
          }}
          onPointerUp={() => {
            pointerRef.current.down = false;
          }}
          onPointerLeave={() => {
            pointerRef.current.active = false;
            pointerRef.current.down = false;
          }}
          aria-label="Live synesthetic generative soundscape canvas"
        />
      </div>
    );
  },
);
