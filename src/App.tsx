import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CloudRain,
  FileAudio,
  Maximize2,
  Mic,
  Minimize2,
  Pause,
  Play,
  Sliders,
  Square,
  Upload,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { SynestheticAudioEngine } from './audio/audioEngine';
import { AiDirectorPanel } from './components/AiDirectorPanel';
import { BreathPacerOverlay } from './components/BreathPacerOverlay';
import { ReflectionModal } from './components/ReflectionModal';
import { SpectrumAnalyzer } from './components/SpectrumAnalyzer';
import { SynestheticCanvas, type SynestheticCanvasHandle } from './canvas/SynestheticCanvas';
import {
  DEFAULT_SANCTUARY_DIRECTION,
  PLAYABLE_RIBBON_NOTES,
  RELAXATION_PALETTES,
  type ChromesthesiaNote,
  type CuratedMovement,
  type RelaxationPalettePreset,
} from './data/movements';
import { ChromesthesiaPage } from './pages/ChromesthesiaPage';
import { CoverPage } from './pages/CoverPage';
import { ExhibitionPage } from './pages/ExhibitionPage';
import { SanctuaryCanvasPage } from './pages/SanctuaryCanvasPage';
import type {
  AudioSourceMode,
  BreathPatternId,
  CapturedFrame,
  DspSnapshot,
  FilePlaybackState,
  SessionReflection,
  SynestheticDirection,
  SynestheticPhysics,
  SynthPatchId,
  VisualMode,
} from './types/synesthesia';

type AppPage = 'cover' | 'blank' | 'studio' | 'chromesthesia' | 'exhibition';

const STORAGE_FRAMES_KEY = 'chromatone_frames_v1';

const EMPTY_DSP: DspSnapshot = {
  active: false,
  rms: 0,
  rmsDb: -80,
  subBass: 0,
  lowMid: 0,
  highMid: 0,
  brilliance: 0,
  spectralCentroidHz: 0,
  spectralFlux: 0,
  onsetDetected: false,
  dominantFreqHz: 0,
  musicalNote: '--',
  harmonicity: 0.5,
  chromesthesiaHue: 135,
  spectrum: new Uint8Array(1024),
  waveform: new Float32Array(2048),
};

const SYNTH_PATCHES: { id: SynthPatchId; label: string }[] = [
  { id: 'drone', label: 'Harmonic Drone' },
  { id: 'binaural', label: '6 Hz Binaural' },
  { id: 'chords', label: 'Lydian Pad' },
  { id: 'arpeggio', label: 'Soft Chimes' },
];

const VISUAL_MODES: { id: VisualMode; label: string }[] = [
  { id: 'sanctuary', label: 'Aurora Dance' },
  { id: 'cymatic', label: 'Water Ripples' },
  { id: 'flow', label: 'Silk Flow' },
  { id: 'lattice', label: 'Calm Lattice' },
  { id: 'horizon', label: 'Mist Horizon' },
];

const BREATH_OPTIONS: { id: BreathPatternId; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'coherent', label: 'Coherent' },
  { id: 'calm478', label: '4-7-8' },
  { id: 'box', label: 'Box 4s' },
];

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function loadSavedFrames(): CapturedFrame[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_FRAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CapturedFrame[]) : [];
  } catch {
    return [];
  }
}

async function postSynesthesiaJson<T>(url: string, payload: unknown): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const rawText = await res.text();
    const trimmed = rawText.trim();
    const looksLikeHtml = trimmed.startsWith('<');

    if (looksLikeHtml) {
      if (attempt === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 750));
        continue;
      }
      throw new Error(
        `Backend API returned an HTML page (HTTP ${res.status}). If you just updated the server or opened a static snapshot, please refresh or retry in a moment.`,
      );
    }

    let parsed: (T & { error?: string }) | null = null;
    try {
      parsed = JSON.parse(trimmed) as T & { error?: string };
    } catch {
      throw new Error(`Unexpected response from server (HTTP ${res.status}).`);
    }

    if (!res.ok) {
      throw new Error(parsed?.error || `Request failed with status ${res.status}`);
    }

    return parsed as T;
  }

  throw new Error('Unable to reach the synesthetic AI service.');
}

export default function App() {
  const engineRef = useRef<SynestheticAudioEngine | null>(null);
  const canvasHandleRef = useRef<SynestheticCanvasHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dspRef = useRef<DspSnapshot>(EMPTY_DSP);
  const breathPhaseRef = useRef<number>(0.35);

  // Real session accumulator refs for accurate Session Reflection metrics
  const sessionStartRef = useRef<number>(Date.now());
  const sessionFreqSumRef = useRef<number>(0);
  const sessionCentroidSumRef = useRef<number>(0);
  const sessionSampleCountRef = useRef<number>(0);

  const [activePage, setActivePage] = useState<AppPage>('cover');
  const [showControlsRail, setShowControlsRail] = useState(true);
  const [showDirectorHistory, setShowDirectorHistory] = useState(false);

  const [sourceMode, setSourceMode] = useState<AudioSourceMode>('idle');
  const [synthPatch, setSynthPatch] = useState<SynthPatchId>('drone');
  const [visualMode, setVisualMode] = useState<VisualMode>('sanctuary');
  const [rainEnabled, setRainEnabled] = useState(false);
  const [breathPattern, setBreathPattern] = useState<BreathPatternId>('off');
  const [breathCycles, setBreathCycles] = useState(0);

  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.65);
  const [filterCutoff, setFilterCutoff] = useState(2200);
  const [tempoBpm, setTempoBpm] = useState(76);

  const [audioError, setAudioError] = useState<string | null>(null);
  const [fileState, setFileState] = useState<FilePlaybackState>({
    fileName: '',
    isPlaying: false,
    currentTime: 0,
    duration: 0,
  });

  const [direction, setDirection] = useState<SynestheticDirection>(DEFAULT_SANCTUARY_DIRECTION);
  const [directionHistory, setDirectionHistory] = useState<SynestheticDirection[]>([
    DEFAULT_SANCTUARY_DIRECTION,
  ]);
  const [creativeIntent, setCreativeIntent] = useState('');
  const [autoEvolve, setAutoEvolve] = useState(false);
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [capturedFrames, setCapturedFrames] = useState<CapturedFrame[]>(() => loadSavedFrames());
  const [captureNotice, setCaptureNotice] = useState<string | null>(null);
  const [activeRibbonNote, setActiveRibbonNote] = useState<string | null>(null);

  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [reflectionLoading, setReflectionLoading] = useState(false);
  const [reflectionError, setReflectionError] = useState<string | null>(null);
  const [reflectionData, setReflectionData] = useState<SessionReflection | null>(null);
  const [reflectionSaved, setReflectionSaved] = useState(false);
  const [reflectionStats, setReflectionStats] = useState({
    durationSec: 0,
    avgFreqHz: 0,
    dominantNote: 'D3',
    breathCycles: 0,
  });

  const [telemetry, setTelemetry] = useState({
    rmsDb: -80,
    subBass: 0,
    lowMid: 0,
    highMid: 0,
    brilliance: 0,
    spectralCentroidHz: 0,
    spectralFlux: 0,
    dominantFreqHz: 0,
    musicalNote: '--',
    harmonicity: 0.5,
    chromesthesiaHue: 135,
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_FRAMES_KEY, JSON.stringify(capturedFrames.slice(0, 12)));
    } catch {
      // Ignore storage quota errors
    }
  }, [capturedFrames]);

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new SynestheticAudioEngine();
    }
    return engineRef.current;
  }, []);

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
    };
  }, []);

  const requestAiDirection = useCallback(
    async (intentOverride?: string) => {
      if (isInterpreting) return;
      setIsInterpreting(true);
      setAiError(null);

      const snap = dspRef.current;
      const sourceLabel =
        sourceMode === 'synth'
          ? `Relaxation Sound Bath (${synthPatch})`
          : sourceMode === 'mic'
            ? 'Live Microphone Voice/Music'
            : sourceMode === 'file'
              ? `Music Track (${fileState.fileName || 'Uploaded Audio'})`
              : 'Calm Ambient Field';

      try {
        const nextDir = await postSynesthesiaJson<SynestheticDirection>('/api/synesthesia/direct', {
          rmsDb: snap.active ? snap.rmsDb : -32,
          spectralCentroidHz: snap.active ? snap.spectralCentroidHz : 580,
          dominantFreqHz: snap.active ? snap.dominantFreqHz : 146.8,
          musicalNote: snap.active ? snap.musicalNote : 'D3',
          subBass: snap.active ? snap.subBass : 0.32,
          lowMid: snap.active ? snap.lowMid : 0.28,
          highMid: snap.active ? snap.highMid : 0.22,
          brilliance: snap.active ? snap.brilliance : 0.16,
          spectralFlux: snap.active ? snap.spectralFlux : 0.08,
          harmonicity: snap.active ? snap.harmonicity : 0.84,
          sourceLabel,
          creativeIntent: intentOverride ?? creativeIntent,
          currentMode: visualMode,
        });
        const normalizeHex = (val: unknown, fb: string) => {
          if (typeof val !== 'string') return fb;
          const clean = val.trim().replace(/^#+/, '');
          if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toUpperCase()}`;
          if (/^[0-9a-fA-F]{3}$/.test(clean)) {
            return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toUpperCase();
          }
          return fb;
        };
        const safeDir: SynestheticDirection = {
          ...nextDir,
          palette: {
            primary: normalizeHex(nextDir.palette?.primary, '#A7C9A2'),
            secondary: normalizeHex(nextDir.palette?.secondary, '#C9C0B1'),
            accent: normalizeHex(nextDir.palette?.accent, '#EFECE6'),
            voidTint: normalizeHex(nextDir.palette?.voidTint, '#101210'),
          },
        };
        setDirection(safeDir);
        setVisualMode(safeDir.visualMode);
        setDirectionHistory((prev) => [safeDir, ...prev].slice(0, 8));
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to reach AI mood director.';
        setAiError(msg);
      } finally {
        setIsInterpreting(false);
      }
    },
    [creativeIntent, fileState.fileName, isInterpreting, sourceMode, synthPatch, visualMode],
  );

  const lastAutoEvolveRef = useRef<number>(0);

  useEffect(() => {
    let rafId = 0;
    let lastUiUpdate = 0;

    const tick = (now: number) => {
      const isActive = sourceMode !== 'idle' || rainEnabled;
      const engine = engineRef.current;
      const snap = engine ? engine.sampleDsp(isActive) : EMPTY_DSP;
      dspRef.current = snap;

      if (now - lastUiUpdate > 85) {
        lastUiUpdate = now;
        setTelemetry({
          rmsDb: snap.rmsDb,
          subBass: snap.subBass,
          lowMid: snap.lowMid,
          highMid: snap.highMid,
          brilliance: snap.brilliance,
          spectralCentroidHz: snap.spectralCentroidHz,
          spectralFlux: snap.spectralFlux,
          dominantFreqHz: snap.dominantFreqHz,
          musicalNote: snap.musicalNote,
          harmonicity: snap.harmonicity,
          chromesthesiaHue: snap.chromesthesiaHue,
        });

        if (isActive && snap.dominantFreqHz > 30) {
          sessionFreqSumRef.current += snap.dominantFreqHz;
          sessionCentroidSumRef.current += snap.spectralCentroidHz;
          sessionSampleCountRef.current += 1;
        }

        if (sourceMode === 'file' && engine) {
          setFileState(engine.getFilePlaybackState());
        }

        if (
          autoEvolve &&
          isActive &&
          snap.rms > 0.015 &&
          !isInterpreting &&
          now - lastAutoEvolveRef.current > 13000
        ) {
          lastAutoEvolveRef.current = now;
          void requestAiDirection();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [autoEvolve, isInterpreting, rainEnabled, requestAiDirection, sourceMode]);

  const resetSessionAccumulators = () => {
    sessionStartRef.current = Date.now();
    sessionFreqSumRef.current = 0;
    sessionCentroidSumRef.current = 0;
    sessionSampleCountRef.current = 0;
    setBreathCycles(0);
  };

  const handleStartSynth = (patch: SynthPatchId = synthPatch, withRain = rainEnabled) => {
    setAudioError(null);
    if (sourceMode === 'idle') resetSessionAccumulators();
    const engine = getEngine();
    engine.startSynth(patch);
    if (withRain) {
      engine.setRainWash(true);
    }
    setRainEnabled(withRain);
    setSynthPatch(patch);
    setSourceMode('synth');
  };

  const handleToggleRain = () => {
    const next = !rainEnabled;
    const engine = getEngine();
    engine.setRainWash(next);
    setRainEnabled(next);
  };

  const handleStartMic = async () => {
    setAudioError(null);
    resetSessionAccumulators();
    setRainEnabled(false);
    const engine = getEngine();
    try {
      await engine.startMicrophone();
      setSourceMode('mic');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? `Microphone unavailable: ${err.message}`
          : 'Microphone access was denied or is unavailable in this browser.';
      setAudioError(msg);
    }
  };

  const handleConnectMicToBlankCanvas = async () => {
    setVisualMode('sanctuary');
    setActivePage('blank');
    await handleStartMic();
  };

  const handleFileUpload = async (file: File) => {
    setAudioError(null);
    resetSessionAccumulators();
    const engine = getEngine();
    try {
      const state = await engine.loadAudioFile(file);
      setFileState(state);
      setSourceMode('file');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? `Could not play audio file: ${err.message}` : 'Unsupported audio file format.';
      setAudioError(msg);
    }
  };

  const handleStopAudio = () => {
    engineRef.current?.stopAllSources();
    setSourceMode('idle');
    setRainEnabled(false);
    setAudioError(null);
  };

  const handleMuteToggle = () => {
    const next = !isMuted;
    setIsMuted(next);
    engineRef.current?.setMuted(next);
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    engineRef.current?.setMasterVolume(val);
  };

  const handleFilterChange = (hz: number) => {
    setFilterCutoff(hz);
    engineRef.current?.setFilterCutoff(hz);
  };

  const handleTempoChange = (bpm: number) => {
    setTempoBpm(bpm);
    engineRef.current?.setTempoBpm(bpm);
  };

  const updatePhysics = (key: keyof SynestheticPhysics, value: number) => {
    setDirection((prev) => ({
      ...prev,
      physics: {
        ...prev.physics,
        [key]: value,
      },
    }));
  };

  const handleSelectRelaxationPalette = (preset: RelaxationPalettePreset) => {
    setDirection((prev) => ({
      ...prev,
      title: `${preset.name} Flow`,
      palette: { ...preset.palette },
    }));
  };

  const handleCaptureFrame = (reflectionNote?: string, titleOverride?: string) => {
    const dataUrl = canvasHandleRef.current?.capturePng();
    if (!dataUrl) return;

    const frame: CapturedFrame = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      dataUrl,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      title: titleOverride || direction.title,
      dominantFreqHz: telemetry.dominantFreqHz,
      musicalNote: telemetry.musicalNote,
      spectralCentroidHz: telemetry.spectralCentroidHz,
      visualMode,
      palette: { ...direction.palette },
      reflectionNote,
    };

    setCapturedFrames((prev) => [frame, ...prev]);
    setCaptureNotice('Saved to Exhibition');
    window.setTimeout(() => setCaptureNotice(null), 2400);
  };

  const handleOpenReflection = async () => {
    const durationSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
    const count = sessionSampleCountRef.current;
    const avgFreqHz = count > 0 ? sessionFreqSumRef.current / count : telemetry.dominantFreqHz;
    const avgCentroidHz = count > 0 ? sessionCentroidSumRef.current / count : telemetry.spectralCentroidHz;

    setReflectionStats({
      durationSec,
      avgFreqHz,
      dominantNote: telemetry.musicalNote === '--' ? 'D3' : telemetry.musicalNote,
      breathCycles,
    });
    setReflectionSaved(false);
    setReflectionError(null);
    setReflectionOpen(true);
    setReflectionLoading(true);

    try {
      const data = await postSynesthesiaJson<SessionReflection>('/api/synesthesia/reflect', {
        durationSec,
        avgFreqHz,
        dominantNote: telemetry.musicalNote === '--' ? 'D3' : telemetry.musicalNote,
        avgCentroidHz,
        breathCycles,
        movementTitle: direction.title,
        sourceLabel:
          sourceMode === 'mic'
            ? 'Live Microphone'
            : sourceMode === 'file'
              ? fileState.fileName || 'Music File'
              : 'Procedural Sound Bath',
      });
      setReflectionData(data);
    } catch (err: unknown) {
      setReflectionError(err instanceof Error ? err.message : 'Unable to reach reflection service.');
    } finally {
      setReflectionLoading(false);
    }
  };

  const handleLaunchMovement = (movement: CuratedMovement) => {
    setDirection(movement.direction);
    setVisualMode(movement.direction.visualMode);
    handleStartSynth(movement.recommendedPatch, false);
    setActivePage('studio');
  };

  const handlePlayPitchFromAtlas = (note: ChromesthesiaNote) => {
    const engine = getEngine();
    engine.playNoteFrequency(note.freqHz);
    if (sourceMode === 'idle') {
      setSourceMode('synth');
    }
    setDirection((prev) => ({
      ...prev,
      title: `${note.note} Calm Resonance`,
      interpretation: note.scriabinImpression,
      palette: {
        ...prev.palette,
        primary: note.hex,
        accent: '#EFECE6',
      },
    }));
  };

  const handlePlayRibbonNote = (label: string, freqHz: number) => {
    const engine = getEngine();
    engine.playNoteFrequency(freqHz);
    if (sourceMode === 'idle') {
      setSourceMode('synth');
    }
    setActiveRibbonNote(label);
    window.setTimeout(() => setActiveRibbonNote((curr) => (curr === label ? null : curr)), 260);
  };

  const handleCanvasInteract = (nx: number, ny: number, isClick: boolean) => {
    if (isClick) {
      const engine = getEngine();
      if (sourceMode === 'synth') {
        engine.triggerInteractiveTone(nx, ny);
      } else if (sourceMode === 'idle') {
        engine.playNoteFrequency(146.83 + (1 - ny) * 280);
      }
    }
  };

  return (
    <div className="min-h-screen h-screen flex flex-col bg-[#101210] text-[#EFECE6] overflow-hidden">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="h-14 px-5 lg:px-6 border-b border-[#2A2F2A] bg-[#101210] flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#cover"
          onClick={(e) => {
            e.preventDefault();
            setActivePage('cover');
          }}
          className="font-display text-lg font-bold tracking-tight text-[#EFECE6] whitespace-nowrap shrink-0"
        >
          Chromatone
        </a>

        {/* Zone 2: 5 Clean Single-Line Navigation Pages */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {(
            [
              { id: 'cover', label: 'Cover' },
              { id: 'blank', label: 'Blank Canvas' },
              { id: 'studio', label: 'Studio' },
              { id: 'chromesthesia', label: 'Chromesthesia' },
              {
                id: 'exhibition',
                label: capturedFrames.length > 0 ? `Exhibition (${capturedFrames.length})` : 'Exhibition',
              },
            ] as { id: AppPage; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivePage(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activePage === item.id
                  ? 'text-[#EFECE6] border-b border-[#A7C9A2]'
                  : 'text-[#A6A39B] hover:text-[#EFECE6]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action Button */}
        <div className="flex items-center gap-3 shrink-0">
          {captureNotice && activePage === 'studio' && (
            <span className="hidden sm:inline text-xs font-mono text-[#A7C9A2] whitespace-nowrap">
              {captureNotice}
            </span>
          )}
          {activePage === 'studio' ? (
            <button
              type="button"
              onClick={() => handleCaptureFrame()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Capture Frame</span>
            </button>
          ) : sourceMode === 'mic' ? (
            <button
              type="button"
              onClick={handleStopAudio}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#101210] bg-[#D98E82] rounded hover:bg-[#E5A99F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop Mic</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleConnectMicToBlankCanvas()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Connect Mic</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile Page Strip */}
      <div className="flex md:hidden items-center justify-around border-b border-[#2A2F2A] bg-[#171A17] px-2 py-1.5 text-xs shrink-0 overflow-x-auto">
        {(
          [
            { id: 'cover', label: 'Cover' },
            { id: 'blank', label: 'Blank' },
            { id: 'studio', label: 'Studio' },
            { id: 'chromesthesia', label: 'Atlas' },
            { id: 'exhibition', label: 'Archive' },
          ] as { id: AppPage; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActivePage(item.id)}
            className={`px-2.5 py-1.5 rounded whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === item.id ? 'bg-[#232823] text-[#A7C9A2] font-medium' : 'text-[#A6A39B]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Page Router */}
      {activePage === 'cover' && (
        <CoverPage
          dspRef={dspRef}
          direction={direction}
          sourceMode={sourceMode}
          rainEnabled={rainEnabled}
          onEnterBlankCanvas={() => setActivePage('blank')}
          onConnectMicToBlankCanvas={handleConnectMicToBlankCanvas}
          onEnterStudio={() => setActivePage('studio')}
          onLaunchMovement={handleLaunchMovement}
          onStartCoverPatch={(patch, withRain) => handleStartSynth(patch, withRain)}
          onStopCoverAudio={handleStopAudio}
          onNavigateAtlas={() => setActivePage('chromesthesia')}
          onNavigateExhibition={() => setActivePage('exhibition')}
          onCanvasInteract={handleCanvasInteract}
        />
      )}

      {activePage === 'blank' && (
        <SanctuaryCanvasPage
          canvasHandleRef={canvasHandleRef}
          dspRef={dspRef}
          breathPhaseRef={breathPhaseRef}
          direction={direction}
          sourceMode={sourceMode}
          rainEnabled={rainEnabled}
          breathPattern={breathPattern}
          audioError={audioError}
          telemetry={telemetry}
          isInterpreting={isInterpreting}
          onStartMic={handleStartMic}
          onStartSoundBath={() => handleStartSynth('drone', false)}
          onStartBinaural={() => handleStartSynth('binaural', false)}
          onToggleRain={handleToggleRain}
          onChangeBreathPattern={setBreathPattern}
          onBreathCycleComplete={() => setBreathCycles((c) => c + 1)}
          onUploadMusic={handleFileUpload}
          onStopAudio={handleStopAudio}
          onSelectPalette={handleSelectRelaxationPalette}
          onAiSync={() => requestAiDirection('soothing slow dancing aurora colors for relaxation')}
          onCanvasInteract={handleCanvasInteract}
        />
      )}

      {activePage === 'chromesthesia' && (
        <ChromesthesiaPage
          dspRef={dspRef}
          direction={direction}
          sourceMode={sourceMode}
          telemetry={telemetry}
          onPlayPitch={handlePlayPitchFromAtlas}
          onToggleSynth={() => {
            if (sourceMode === 'idle') handleStartSynth('drone', false);
            else handleStopAudio();
          }}
          onConnectMic={handleConnectMicToBlankCanvas}
          onRequestAi={requestAiDirection}
          isInterpreting={isInterpreting}
          aiError={aiError}
          onApplyToBlankCanvas={() => setActivePage('blank')}
        />
      )}

      {activePage === 'exhibition' && (
        <ExhibitionPage
          frames={capturedFrames}
          onDeleteFrame={(id) => setCapturedFrames((prev) => prev.filter((f) => f.id !== id))}
          onLaunchMovement={handleLaunchMovement}
          onEnterBlankCanvas={() => setActivePage('blank')}
        />
      )}

      {activePage === 'studio' && (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* Left Control & DSP Console */}
          {showControlsRail && (
            <aside className="w-full lg:w-[365px] xl:w-[385px] shrink-0 bg-[#171A17] border-b lg:border-b-0 lg:border-r border-[#2A2F2A] overflow-y-auto p-5 space-y-6">
              {/* Section 1: Audio Signal Input */}
              <section>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xs font-semibold tracking-wide text-[#C8C4BC]">Sound &amp; Voice Input</h2>
                  {(sourceMode !== 'idle' || rainEnabled) && (
                    <button
                      type="button"
                      onClick={handleStopAudio}
                      className="inline-flex items-center gap-1 text-xs text-[#D98E82] hover:text-[#E5A99F] transition-colors cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1 p-1 bg-[#101210] border border-[#2A2F2A] rounded-md">
                  <button
                    type="button"
                    onClick={handleStartMic}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      sourceMode === 'mic'
                        ? 'bg-[#232823] text-[#A7C9A2] border border-[#A7C9A2]/40'
                        : 'text-[#C8C4BC] hover:text-[#A7C9A2]'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Mic</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartSynth(synthPatch)}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      sourceMode === 'synth'
                        ? 'bg-[#232823] text-[#A7C9A2] border border-[#A7C9A2]/40'
                        : 'text-[#C8C4BC] hover:text-[#A7C9A2]'
                    }`}
                  >
                    <Waves className="w-3.5 h-3.5" />
                    <span>Sound Bath</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      sourceMode === 'file'
                        ? 'bg-[#232823] text-[#D6B88D] border border-[#D6B88D]/40'
                        : 'text-[#C8C4BC] hover:text-[#D6B88D]'
                    }`}
                  >
                    <FileAudio className="w-3.5 h-3.5" />
                    <span>Music</span>
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFileUpload(file);
                    e.target.value = '';
                  }}
                />

                {audioError && (
                  <div
                    role="alert"
                    className="mt-3 px-3 py-2 text-xs text-[#E5A99F] bg-[#291A18] border border-[#5E3832] rounded"
                  >
                    {audioError}
                  </div>
                )}

                {(sourceMode === 'synth' || sourceMode === 'idle') && (
                  <div className="mt-3.5 space-y-3">
                    <div className="grid grid-cols-2 gap-1.5">
                      {SYNTH_PATCHES.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleStartSynth(p.id)}
                          className={`px-3 py-2 text-xs font-medium text-left rounded border transition-colors whitespace-nowrap truncate cursor-pointer ${
                            sourceMode === 'synth' && synthPatch === p.id
                              ? 'bg-[#A7C9A2]/10 border-[#A7C9A2]/60 text-[#A7C9A2]'
                              : 'bg-[#101210] border-[#2A2F2A] text-[#C8C4BC] hover:border-[#4A524A]'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleToggleRain}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded border transition-colors cursor-pointer ${
                        rainEnabled
                          ? 'bg-[#A7C9A2]/12 border-[#A7C9A2]/60 text-[#A7C9A2]'
                          : 'bg-[#101210] border-[#2A2F2A] text-[#C8C4BC] hover:border-[#4A524A]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <CloudRain className="w-3.5 h-3.5" />
                        <span>Ocean Rain Wash</span>
                      </span>
                      <span className="font-mono text-[11px]">{rainEnabled ? 'On' : 'Off'}</span>
                    </button>

                    <div className="space-y-2.5 pt-1">
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-[#A6A39B]">Warmth Filter</span>
                          <span className="font-mono tabular-nums text-[#EFECE6]">{filterCutoff} Hz</span>
                        </div>
                        <input
                          type="range"
                          min={180}
                          max={12000}
                          step={20}
                          value={filterCutoff}
                          onChange={(e) => handleFilterChange(Number(e.target.value))}
                          className="w-full studio-slider"
                          aria-label="Synthesizer warmth filter frequency"
                        />
                      </div>

                      {synthPatch === 'arpeggio' && (
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[#A6A39B]">Pace</span>
                            <span className="font-mono tabular-nums text-[#EFECE6]">{tempoBpm} BPM</span>
                          </div>
                          <input
                            type="range"
                            min={50}
                            max={140}
                            step={1}
                            value={tempoBpm}
                            onChange={(e) => handleTempoChange(Number(e.target.value))}
                            className="w-full studio-slider"
                            aria-label="Synthesizer pace in beats per minute"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {sourceMode === 'file' && (
                  <div className="mt-3.5 p-3 bg-[#101210] border border-[#2A2F2A] rounded space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#EFECE6] truncate">
                        {fileState.fileName || 'Audio Track'}
                      </span>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-[11px] text-[#A7C9A2] hover:text-[#B9D7B5] shrink-0 cursor-pointer"
                      >
                        <Upload className="w-3 h-3" />
                        <span>Replace</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const next = engineRef.current?.toggleFilePlayback();
                          if (next) setFileState(next);
                        }}
                        className="w-8 h-8 flex items-center justify-center rounded bg-[#232823] border border-[#343B34] text-[#EFECE6] hover:border-[#A7C9A2]/60 shrink-0 cursor-pointer"
                        aria-label={fileState.isPlaying ? 'Pause audio' : 'Play audio'}
                      >
                        {fileState.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(1, fileState.duration)}
                        step={0.1}
                        value={fileState.currentTime}
                        onChange={(e) => engineRef.current?.seekFile(Number(e.target.value))}
                        className="flex-1 studio-slider"
                        aria-label="Audio file timeline position"
                      />
                      <span className="text-[11px] font-mono tabular-nums text-[#A6A39B] shrink-0">
                        {formatDuration(fileState.currentTime)} / {formatDuration(fileState.duration)}
                      </span>
                    </div>
                  </div>
                )}

                {sourceMode === 'mic' && (
                  <div className="mt-3.5 p-3 bg-[#101210] border border-[#2A2F2A] rounded text-xs text-[#C8C4BC]">
                    Microphone connected. Speak, hum, or play music nearby to guide the flowing colors.
                  </div>
                )}

                {sourceMode !== 'mic' && (
                  <div className="mt-3 flex items-center gap-3 pt-2 border-t border-[#2A2F2A]">
                    <button
                      type="button"
                      onClick={handleMuteToggle}
                      className="p-1.5 text-[#C8C4BC] hover:text-[#A7C9A2] transition-colors cursor-pointer"
                      aria-label={isMuted ? 'Unmute output' : 'Mute output'}
                    >
                      {isMuted ? <VolumeX className="w-4 h-4 text-[#76746D]" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={isMuted ? 0 : volume}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (isMuted && val > 0) handleMuteToggle();
                        handleVolumeChange(val);
                      }}
                      className="flex-1 studio-slider"
                      aria-label="Master speaker volume"
                    />
                    <span className="w-9 text-right text-xs font-mono tabular-nums text-[#A6A39B]">
                      {isMuted ? '0%' : `${Math.round(volume * 100)}%`}
                    </span>
                  </div>
                )}
              </section>

              {/* Section 2: Real-Time DSP Analysis */}
              <section className="pt-5 border-t border-[#2A2F2A] space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold tracking-wide text-[#C8C4BC]">Acoustic Resonance</h2>
                  <span className="text-xs font-mono tabular-nums text-[#A6A39B]">
                    {sourceMode === 'idle' && !rainEnabled ? 'Standby' : `${telemetry.rmsDb.toFixed(1)} dBFS`}
                  </span>
                </div>

                <SpectrumAnalyzer dspRef={dspRef} palette={direction.palette} />

                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 bg-[#101210] border border-[#2A2F2A] rounded">
                    <div className="text-[11px] text-[#A6A39B]">Voice / Note Pitch</div>
                    <div className="mt-0.5 flex items-baseline gap-1.5 font-mono tabular-nums">
                      <span className="text-sm font-semibold text-[#EFECE6]">
                        {telemetry.dominantFreqHz > 0 ? `${telemetry.dominantFreqHz.toFixed(1)} Hz` : '-- Hz'}
                      </span>
                      <span className="text-xs text-[#A7C9A2]">{telemetry.musicalNote}</span>
                    </div>
                  </div>

                  <div className="p-2.5 bg-[#101210] border border-[#2A2F2A] rounded">
                    <div className="text-[11px] text-[#A6A39B]">Tone Brightness</div>
                    <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-[#EFECE6]">
                      {telemetry.spectralCentroidHz > 0 ? `${Math.round(telemetry.spectralCentroidHz)} Hz` : '-- Hz'}
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 3: Guided Breathwork & Calm Palettes */}
              <section className="pt-5 border-t border-[#2A2F2A] space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold tracking-wide text-[#C8C4BC]">Breath Pacer &amp; Palette</h2>
                  <Sliders className="w-3.5 h-3.5 text-[#76746D]" />
                </div>

                <div className="grid grid-cols-4 gap-1 p-1 bg-[#101210] border border-[#2A2F2A] rounded-md">
                  {BREATH_OPTIONS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBreathPattern(b.id)}
                      className={`py-1.5 text-[11px] rounded transition-colors whitespace-nowrap cursor-pointer ${
                        breathPattern === b.id
                          ? 'bg-[#232823] text-[#A7C9A2] font-medium'
                          : 'text-[#A6A39B] hover:text-[#EFECE6]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {RELAXATION_PALETTES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectRelaxationPalette(preset)}
                      className="flex items-center gap-2 px-2.5 py-2 text-xs text-[#EFECE6] bg-[#101210] border border-[#2A2F2A] rounded hover:border-[#A7C9A2]/60 transition-colors cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: preset.palette.primary }}
                      />
                      <span className="truncate">{preset.name}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {VISUAL_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setVisualMode(m.id)}
                      className={`px-3 py-2 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                        visualMode === m.id
                          ? 'bg-[#232823] border-[#A7C9A2]/60 text-[#A7C9A2]'
                          : 'bg-[#101210] border-[#2A2F2A] text-[#C8C4BC] hover:border-[#4A524A]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5 pt-1">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#A6A39B]">Gentle Drift</span>
                      <span className="font-mono tabular-nums text-[#EFECE6]">
                        {direction.physics.turbulence.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.01}
                      value={direction.physics.turbulence}
                      onChange={(e) => updatePhysics('turbulence', Number(e.target.value))}
                      className="w-full studio-slider"
                      aria-label="Gentle drift turbulence"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#A6A39B]">Ribbon Persistence</span>
                      <span className="font-mono tabular-nums text-[#EFECE6]">
                        {Math.round((1 - direction.physics.trailDecay / 0.25) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.02}
                      max={0.25}
                      step={0.01}
                      value={direction.physics.trailDecay}
                      onChange={(e) => updatePhysics('trailDecay', Number(e.target.value))}
                      className="w-full studio-slider"
                      aria-label="Trail decay persistence"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#A6A39B]">Harmonic Layers</span>
                      <span className="font-mono tabular-nums text-[#EFECE6]">
                        {Math.round(direction.physics.waveHarmonics)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={8}
                      step={1}
                      value={Math.round(direction.physics.waveHarmonics)}
                      onChange={(e) => updatePhysics('waveHarmonics', Number(e.target.value))}
                      className="w-full studio-slider"
                      aria-label="Harmonic layers"
                    />
                  </div>
                </div>
              </section>
            </aside>
          )}

          {/* Right Generative Stage + Playable Harmonic Ribbon + AI Mood Director */}
          <main className="flex-1 flex flex-col min-w-0 min-h-0">
            <div className="relative flex-1 min-h-[340px] bg-[#101210] overflow-hidden">
              <SynestheticCanvas
                ref={canvasHandleRef}
                direction={direction}
                activeMode={visualMode}
                dspRef={dspRef}
                breathPhaseRef={breathPhaseRef}
                onInteract={handleCanvasInteract}
              />

              <BreathPacerOverlay
                pattern={breathPattern}
                breathPhaseRef={breathPhaseRef}
                accentColor={direction.palette.primary}
                onCycleComplete={() => setBreathCycles((c) => c + 1)}
              />

              {/* Top-Left Semantic Movement Overlay */}
              <div className="pointer-events-none absolute top-4 left-4 right-16 sm:right-auto max-w-md bg-[#101210]/80 backdrop-blur-md border border-[#2A2F2A] rounded-md px-4 py-3">
                <div className="flex items-center justify-between gap-4">
                  <h1 className="font-display text-base sm:text-lg font-semibold text-[#EFECE6] leading-snug truncate">
                    {direction.title}
                  </h1>
                  <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: direction.palette.primary }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: direction.palette.secondary }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: direction.palette.accent }}
                    />
                  </div>
                </div>
                <p className="mt-1 text-xs text-[#C8C4BC] leading-relaxed">{direction.interpretation}</p>
                <div className="mt-2 flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#A6A39B]">
                  <span>{sourceMode === 'idle' && !rainEnabled ? 'Standby' : sourceMode.toUpperCase()}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {telemetry.dominantFreqHz > 0 ? `${telemetry.dominantFreqHz.toFixed(1)} Hz` : '0.0 Hz'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{telemetry.musicalNote}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{visualMode}</span>
                </div>
              </div>

              {/* Top-Right Studio Stage Immersion Controls */}
              <div className="absolute top-4 right-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleOpenReflection()}
                  className="px-3 py-1.5 text-xs font-medium text-[#D6B88D] bg-[#101210]/85 backdrop-blur-md border border-[#D6B88D]/40 rounded hover:border-[#D6B88D] transition-colors cursor-pointer"
                >
                  Session Reflection
                </button>
                <button
                  type="button"
                  onClick={() => setShowDirectorHistory((prev) => !prev)}
                  className="px-3 py-1.5 text-xs font-medium text-[#EFECE6] bg-[#101210]/85 backdrop-blur-md border border-[#2A2F2A] rounded hover:border-[#A7C9A2]/50 transition-colors cursor-pointer"
                >
                  {showDirectorHistory ? 'Hide Moods' : `Moods (${directionHistory.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setShowControlsRail((prev) => !prev)}
                  className="p-2 text-[#EFECE6] bg-[#101210]/85 backdrop-blur-md border border-[#2A2F2A] rounded hover:border-[#A7C9A2]/50 transition-colors cursor-pointer"
                  aria-label={showControlsRail ? 'Expand full canvas' : 'Show console controls'}
                  title={showControlsRail ? 'Expand Canvas' : 'Show Console'}
                >
                  {showControlsRail ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Standby Quick-Launch Bar */}
              {sourceMode === 'idle' && !rainEnabled && (
                <div className="absolute bottom-4 left-4 right-4 sm:right-auto flex flex-wrap items-center gap-3 bg-[#171A17]/92 backdrop-blur-md border border-[#2A2F2A] rounded-md px-4 py-3">
                  <span className="text-xs text-[#C8C4BC]">
                    Connect your microphone, play a sound bath, or tap the harmonic chimes below:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleStartMic}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#101210] bg-[#A7C9A2] rounded hover:bg-[#B9D7B5] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Connect Mic</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartSynth('drone', true)}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#EFECE6] bg-[#232823] border border-[#343B34] rounded hover:border-[#A7C9A2]/50 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Ocean Rain + Drone
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Playable Harmonic Keyboard Ribbon */}
            <div className="bg-[#121512] border-t border-[#2A2F2A] px-4 py-2 flex items-center gap-2 overflow-x-auto shrink-0">
              <span className="text-[11px] font-mono text-[#A6A39B] whitespace-nowrap pr-2">
                Harmonic Chimes
              </span>
              <div className="flex-1 grid grid-cols-8 gap-1.5 min-w-[440px]">
                {PLAYABLE_RIBBON_NOTES.map((n) => {
                  const isActive = activeRibbonNote === n.label;
                  return (
                    <button
                      key={n.label}
                      type="button"
                      onPointerDown={() => handlePlayRibbonNote(n.label, n.freqHz)}
                      className={`py-1.5 px-2 text-xs font-mono tabular-nums rounded border transition-all cursor-pointer select-none ${
                        isActive
                          ? 'bg-[#A7C9A2] text-[#101210] border-[#B9D7B5] scale-[0.98]'
                          : 'bg-[#171A17] text-[#C8C4BC] border-[#2A2F2A] hover:border-[#A7C9A2]/50 hover:text-[#A7C9A2]'
                      }`}
                    >
                      {n.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* AI Relaxation Mood Director Bar */}
            <AiDirectorPanel
              creativeIntent={creativeIntent}
              onIntentChange={setCreativeIntent}
              onInterpret={() => void requestAiDirection()}
              autoEvolve={autoEvolve}
              onToggleAutoEvolve={() => setAutoEvolve((prev) => !prev)}
              isInterpreting={isInterpreting}
              errorMsg={aiError}
              history={directionHistory}
              onSelectHistory={(dir) => {
                setDirection(dir);
                setVisualMode(dir.visualMode);
              }}
              expanded={showDirectorHistory}
            />
          </main>
        </div>
      )}

      {/* AI Session Reflection & Keepsake Modal */}
      <ReflectionModal
        isOpen={reflectionOpen}
        isLoading={reflectionLoading}
        errorMsg={reflectionError}
        reflection={reflectionData}
        stats={reflectionStats}
        onClose={() => setReflectionOpen(false)}
        savedNotice={reflectionSaved}
        onSaveKeepsake={() => {
          if (!reflectionData) return;
          handleCaptureFrame(
            `${reflectionData.acousticSummary} ${reflectionData.mindfulNote}`,
            reflectionData.auraTitle,
          );
          setReflectionSaved(true);
        }}
      />
    </div>
  );
}
