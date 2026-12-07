import type { SynestheticDirection, SynestheticPalette, SynthPatchId } from '../types/synesthesia';

export interface CuratedMovement {
  id: string;
  index: string;
  accession: string;
  subtitle: string;
  imagePath: string;
  recommendedPatch: SynthPatchId;
  frequencyRange: string;
  direction: SynestheticDirection;
}

export interface ChromesthesiaNote {
  note: string;
  freqHz: number;
  hex: string;
  scriabinImpression: string;
}

export interface RelaxationPalettePreset {
  id: string;
  name: string;
  palette: SynestheticPalette;
}

export const RELAXATION_PALETTES: RelaxationPalettePreset[] = [
  {
    id: 'celadon-stone',
    name: 'Celadon Stone',
    palette: {
      primary: '#A7C9A2',
      secondary: '#D6B88D',
      accent: '#EFECE6',
      voidTint: '#101210',
    },
  },
  {
    id: 'warm-ochre',
    name: 'Warm Ochre',
    palette: {
      primary: '#D6B88D',
      secondary: '#C98A6B',
      accent: '#F3E5CE',
      voidTint: '#14110E',
    },
  },
  {
    id: 'dusk-plum',
    name: 'Dusk Plum',
    palette: {
      primary: '#C2A8C4',
      secondary: '#8F9B8B',
      accent: '#EADBE8',
      voidTint: '#131014',
    },
  },
  {
    id: 'moss-amber',
    name: 'Moss & Linen',
    palette: {
      primary: '#8FB596',
      secondary: '#B89B72',
      accent: '#EAE5D9',
      voidTint: '#0F1310',
    },
  },
];

export const CHROMESTHESIA_NOTES: ChromesthesiaNote[] = [
  { note: 'C', freqHz: 261.63, hex: '#D98E82', scriabinImpression: 'Terracotta Clay · Grounded Warmth' },
  { note: 'G', freqHz: 392.0, hex: '#DDA77B', scriabinImpression: 'Warm Sandstone · Gentle Radiance' },
  { note: 'D', freqHz: 293.66, hex: '#DEC48C', scriabinImpression: 'Linen Gold · Calm Clarity' },
  { note: 'A', freqHz: 440.0, hex: '#A7C9A2', scriabinImpression: 'Celadon Sage · Restorative Breath' },
  { note: 'E', freqHz: 329.63, hex: '#8DB8AD', scriabinImpression: 'Eucalyptus Mist · Open Stillness' },
  { note: 'B', freqHz: 493.88, hex: '#9FB5BE', scriabinImpression: 'River Quartz · Weightless Drift' },
  { note: 'F#', freqHz: 369.99, hex: '#9D9FB8', scriabinImpression: 'Smoked Slate · Quiet Focus' },
  { note: 'C#', freqHz: 277.18, hex: '#C2A8C4', scriabinImpression: 'Dusk Lavender · Quiet Ether' },
  { note: 'G#', freqHz: 415.3, hex: '#D1B3C4', scriabinImpression: 'Pale Mauve · Harmonic Drift' },
  { note: 'D#', freqHz: 311.13, hex: '#96938B', scriabinImpression: 'Warm Basalt · Acoustic Shadow' },
  { note: 'A#', freqHz: 466.16, hex: '#C6C2B8', scriabinImpression: 'Raw Parchment · Soft Shimmer' },
  { note: 'F', freqHz: 349.23, hex: '#CE8C8C', scriabinImpression: 'Dusty Rosewood · Deep Heartbeat' },
];

export const PLAYABLE_RIBBON_NOTES = [
  { label: 'D3', freqHz: 146.83 },
  { label: 'F#3', freqHz: 185.0 },
  { label: 'A3', freqHz: 220.0 },
  { label: 'B3', freqHz: 246.94 },
  { label: 'D4', freqHz: 293.66 },
  { label: 'E4', freqHz: 329.63 },
  { label: 'G#4', freqHz: 415.3 },
  { label: 'A4', freqHz: 440.0 },
];

export const DEFAULT_SANCTUARY_DIRECTION: SynestheticDirection = {
  title: 'Celadon & Stone Sanctuary',
  interpretation: 'Soft sage and warm linen light ribbons drift gently in rhythm with your voice and breath.',
  visualMode: 'sanctuary',
  palette: RELAXATION_PALETTES[0].palette,
  physics: {
    turbulence: 0.28,
    symmetry: 6,
    trailDecay: 0.05,
    particleDensity: 0.72,
    waveHarmonics: 4,
    luminance: 0.85,
  },
};

export const CURATED_MOVEMENTS: CuratedMovement[] = [
  {
    id: 'sanctuary-celadon',
    index: '01',
    accession: 'PLT-2026-01',
    subtitle: 'Flowing celadon silk waves and breathing light clouds tuned to voice and calm music',
    imagePath: '/src/assets/images/exhibition_flow_cyan_1796642746617.jpg',
    recommendedPatch: 'drone',
    frequencyRange: '65 Hz – 1.8 kHz',
    direction: DEFAULT_SANCTUARY_DIRECTION,
  },
  {
    id: 'cymatic-ochre',
    index: '02',
    accession: 'PLT-2026-02',
    subtitle: 'Slow standing-wave ripples shaped by warm harmonic singing-bowl intervals',
    imagePath: '/src/assets/images/exhibition_cymatic_amber_1796642746644.jpg',
    recommendedPatch: 'chords',
    frequencyRange: '90 Hz – 880 Hz',
    direction: {
      title: 'Warm Ochre Ripples',
      interpretation:
        'Warm harmonic intervals trace tranquil concentric rings across dark mineral stone.',
      visualMode: 'cymatic',
      palette: RELAXATION_PALETTES[1].palette,
      physics: {
        turbulence: 0.22,
        symmetry: 8,
        trailDecay: 0.06,
        particleDensity: 0.75,
        waveHarmonics: 5,
        luminance: 0.84,
      },
    },
  },
  {
    id: 'lattice-plum',
    index: '03',
    accession: 'PLT-2026-03',
    subtitle: 'Weightless dusty plum crystalline geometry breathing with Lydian chords',
    imagePath: '/src/assets/images/exhibition_lattice_prism_1796642746468.jpg',
    recommendedPatch: 'chords',
    frequencyRange: '110 Hz – 2.2 kHz',
    direction: {
      title: 'Dusk Plum Meditation',
      interpretation:
        'Sustained soft chords suspend rotating mineral geometry in quiet equilibrium.',
      visualMode: 'lattice',
      palette: RELAXATION_PALETTES[2].palette,
      physics: {
        turbulence: 0.18,
        symmetry: 6,
        trailDecay: 0.09,
        particleDensity: 0.65,
        waveHarmonics: 5,
        luminance: 0.82,
      },
    },
  },
  {
    id: 'horizon-moss',
    index: '04',
    accession: 'PLT-2026-04',
    subtitle: 'Slow topographic moss and linen mist ridges moving with gentle ambient chimes',
    imagePath: '/src/assets/images/exhibition_horizon_spectrum_1796642747182.jpg',
    recommendedPatch: 'arpeggio',
    frequencyRange: '55 Hz – 3.5 kHz',
    direction: {
      title: 'Moss & Linen Horizon',
      interpretation:
        'Soft melodic chimes lift tranquil sage and warm sand ridges across an evening horizon.',
      visualMode: 'horizon',
      palette: RELAXATION_PALETTES[3].palette,
      physics: {
        turbulence: 0.3,
        symmetry: 5,
        trailDecay: 0.14,
        particleDensity: 0.78,
        waveHarmonics: 4,
        luminance: 0.86,
      },
    },
  },
];
