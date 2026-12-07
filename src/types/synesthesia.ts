export type AudioSourceMode = 'idle' | 'synth' | 'mic' | 'file';

export type SynthPatchId = 'drone' | 'arpeggio' | 'pulse' | 'chords' | 'binaural';

export type VisualMode = 'sanctuary' | 'cymatic' | 'flow' | 'lattice' | 'horizon';

export type BreathPatternId = 'off' | 'coherent' | 'calm478' | 'box';

export interface SynestheticPalette {
  primary: string;
  secondary: string;
  accent: string;
  voidTint: string;
}

export interface SynestheticPhysics {
  turbulence: number;
  symmetry: number;
  trailDecay: number;
  particleDensity: number;
  waveHarmonics: number;
  luminance: number;
}

export interface SynestheticDirection {
  title: string;
  interpretation: string;
  visualMode: VisualMode;
  palette: SynestheticPalette;
  physics: SynestheticPhysics;
}

export interface DspSnapshot {
  active: boolean;
  rms: number;
  rmsDb: number;
  subBass: number;
  lowMid: number;
  highMid: number;
  brilliance: number;
  spectralCentroidHz: number;
  spectralFlux: number;
  onsetDetected: boolean;
  dominantFreqHz: number;
  musicalNote: string;
  harmonicity: number;
  chromesthesiaHue: number;
  spectrum: Uint8Array<ArrayBuffer>;
  waveform: Float32Array<ArrayBuffer>;
}

export interface SessionReflection {
  auraTitle: string;
  acousticSummary: string;
  mindfulNote: string;
  auraColorHex: string;
}

export interface CapturedFrame {
  id: string;
  dataUrl: string;
  timestamp: string;
  title: string;
  dominantFreqHz: number;
  musicalNote: string;
  spectralCentroidHz: number;
  visualMode: VisualMode;
  palette: SynestheticPalette;
  reflectionNote?: string;
}

export interface FilePlaybackState {
  fileName: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
}
