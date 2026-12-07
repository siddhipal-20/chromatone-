import type { DspSnapshot, FilePlaybackState, SynthPatchId } from '../types/synesthesia';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// Scriabin-inspired chromesthesia pitch-class hue angles (degrees)
const PITCH_CLASS_HUES = [0, 310, 48, 275, 195, 145, 225, 32, 330, 120, 260, 210];

// D Lydian / Minor-9 harmonic frequencies (Hz) for rich generative synthesizer chords
const SCALE_FREQS = [
  73.42, 110.0, 146.83, 164.81, 174.61, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25,
  587.33, 659.25, 783.99, 880.0,
];

function frequencyToNote(freqHz: number): { note: string; hue: number } {
  if (!Number.isFinite(freqHz) || freqHz < 24 || freqHz > 12000) {
    return { note: '--', hue: 36 };
  }
  const midi = Math.round(69 + 12 * Math.log2(freqHz / 440));
  const pitchClass = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return {
    note: `${NOTE_NAMES[pitchClass]}${octave}`,
    hue: PITCH_CLASS_HUES[pitchClass] ?? 36,
  };
}

export class SynestheticAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterBus: GainNode | null = null;
  private speakerGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;

  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(1024);
  private prevFreqData: Float32Array<ArrayBuffer> = new Float32Array(1024);
  private timeData: Float32Array<ArrayBuffer> = new Float32Array(2048);

  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;

  private audioEl: HTMLAudioElement | null = null;
  private fileSource: MediaElementAudioSourceNode | null = null;
  private currentFileUrl: string | null = null;
  private currentFileName = '';

  private synthTimer: number | null = null;
  private droneOscs: OscillatorNode[] = [];
  private droneGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainLfo: OscillatorNode | null = null;
  private rainEnabled = false;
  private synthStep = 0;
  private activePatch: SynthPatchId = 'drone';

  private isMuted = false;
  private masterVolume = 0.65;
  private filterCutoff = 2600;
  private synthTempoBpm = 84;
  private fluxSmoothed = 0;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.78;

      this.masterBus = this.ctx.createGain();
      this.masterBus.gain.value = 1.0;

      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = this.filterCutoff;
      this.filterNode.Q.value = 1.5;

      // Subtle stereo-feel delay feedback for lush acoustic bloom
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = 0.32;
      const delayFeedback = this.ctx.createGain();
      delayFeedback.gain.value = 0.28;
      const delayWet = this.ctx.createGain();
      delayWet.gain.value = 0.22;

      this.speakerGain = this.ctx.createGain();
      this.speakerGain.gain.value = this.isMuted ? 0 : this.masterVolume;

      this.masterBus.connect(this.filterNode);
      this.filterNode.connect(this.analyser);
      this.filterNode.connect(delay);
      delay.connect(delayFeedback);
      delayFeedback.connect(delay);
      delay.connect(delayWet);
      delayWet.connect(this.analyser);

      this.analyser.connect(this.speakerGain);
      this.speakerGain.connect(this.ctx.destination);

      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      this.prevFreqData = new Float32Array(this.analyser.frequencyBinCount);
      this.timeData = new Float32Array(this.analyser.fftSize);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  public setRainWash(enabled: boolean): void {
    this.rainEnabled = enabled;
    if (!enabled) {
      this.stopRainWash();
      return;
    }
    const ctx = this.ensureContext();
    if (!this.analyser || this.rainSource) return;

    // Synthesize 4 seconds of soft pink-filtered ocean rain buffer
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;

    // Gentle wave tide LFO modulating the rain filter
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.11;
    lfoGain.gain.value = 320;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.38, ctx.currentTime + 1.4);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.analyser);

    source.start();
    lfo.start();
    this.rainSource = source;
    this.rainGain = gain;
    this.rainLfo = lfo;
  }

  private stopRainWash(): void {
    if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.rainSource = null;
    }
    if (this.rainLfo) {
      try {
        this.rainLfo.stop();
        this.rainLfo.disconnect();
      } catch {
        // Ignore already-stopped LFO
      }
      this.rainLfo = null;
    }
    if (this.rainGain) {
      this.rainGain.disconnect();
      this.rainGain = null;
    }
  }

  public stopAllSources(): void {
    this.stopSynth();
    this.stopMic();
    this.stopFile();
    this.stopRainWash();
    this.rainEnabled = false;
  }

  public async startMicrophone(): Promise<void> {
    this.stopAllSources();
    const ctx = this.ensureContext();
    if (!this.analyser) return;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }

    this.micStream = stream;
    this.micSource = ctx.createMediaStreamSource(stream);
    // Connect mic directly to analyser only (bypass speaker output to prevent feedback loop)
    this.micSource.connect(this.analyser);
    if (this.speakerGain) {
      this.speakerGain.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    }
  }

  private stopMic(): void {
    if (this.micSource) {
      this.micSource.disconnect();
      this.micSource = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((track) => track.stop());
      this.micStream = null;
    }
    if (this.ctx && this.speakerGain) {
      this.speakerGain.gain.setTargetAtTime(this.isMuted ? 0 : this.masterVolume, this.ctx.currentTime, 0.04);
    }
  }

  public async loadAudioFile(file: File): Promise<FilePlaybackState> {
    this.stopAllSources();
    const ctx = this.ensureContext();
    if (!this.analyser || !this.speakerGain) {
      throw new Error('Audio context unavailable.');
    }

    if (this.currentFileUrl) {
      URL.revokeObjectURL(this.currentFileUrl);
    }

    this.currentFileUrl = URL.createObjectURL(file);
    this.currentFileName = file.name;

    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.loop = true;
      this.fileSource = ctx.createMediaElementSource(this.audioEl);
    }

    this.audioEl.src = this.currentFileUrl;
    this.fileSource?.disconnect();
    this.fileSource?.connect(this.analyser);
    this.speakerGain.gain.setTargetAtTime(this.isMuted ? 0 : this.masterVolume, ctx.currentTime, 0.04);

    await this.audioEl.play();
    return this.getFilePlaybackState();
  }

  public toggleFilePlayback(): FilePlaybackState {
    if (!this.audioEl) {
      return this.getFilePlaybackState();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.audioEl.paused) {
      void this.audioEl.play();
    } else {
      this.audioEl.pause();
    }
    return this.getFilePlaybackState();
  }

  public seekFile(seconds: number): void {
    if (this.audioEl && Number.isFinite(seconds)) {
      this.audioEl.currentTime = Math.max(0, Math.min(seconds, this.audioEl.duration || 0));
    }
  }

  public getFilePlaybackState(): FilePlaybackState {
    return {
      fileName: this.currentFileName,
      isPlaying: Boolean(this.audioEl && !this.audioEl.paused),
      currentTime: this.audioEl?.currentTime || 0,
      duration: Number.isFinite(this.audioEl?.duration) ? (this.audioEl?.duration ?? 0) : 0,
    };
  }

  private stopFile(): void {
    if (this.audioEl) {
      this.audioEl.pause();
    }
    if (this.fileSource) {
      this.fileSource.disconnect();
    }
  }

  public startSynth(patch: SynthPatchId): void {
    this.stopAllSources();
    const ctx = this.ensureContext();
    this.activePatch = patch;

    if (this.speakerGain) {
      this.speakerGain.gain.setTargetAtTime(this.isMuted ? 0 : this.masterVolume, ctx.currentTime, 0.05);
    }

    if (patch === 'drone') {
      this.startHarmonicDrone();
    } else if (patch === 'binaural') {
      this.startBinauralMeditation();
    } else {
      this.startSequencedPatch(patch);
    }
  }

  public setSynthPatch(patch: SynthPatchId): void {
    this.activePatch = patch;
    if (this.synthTimer !== null || this.droneOscs.length > 0) {
      this.startSynth(patch);
    }
  }

  private startBinauralMeditation(): void {
    const ctx = this.ensureContext();
    if (!this.masterBus) return;

    this.droneGain = ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.001, ctx.currentTime);
    this.droneGain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 1.4);
    this.droneGain.connect(this.masterBus);

    // 6 Hz Theta binaural beat centered on 432 Hz harmonic half (216 Hz L / 222 Hz R)
    const leftOsc = ctx.createOscillator();
    const rightOsc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();

    leftOsc.type = 'sine';
    leftOsc.frequency.value = 216;
    rightOsc.type = 'sine';
    rightOsc.frequency.value = 222;
    subOsc.type = 'sine';
    subOsc.frequency.value = 108;

    const leftPan = ctx.createStereoPanner();
    leftPan.pan.value = -0.8;
    const rightPan = ctx.createStereoPanner();
    rightPan.pan.value = 0.8;

    const carrierGainL = ctx.createGain();
    carrierGainL.gain.value = 0.35;
    const carrierGainR = ctx.createGain();
    carrierGainR.gain.value = 0.35;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.25;

    leftOsc.connect(carrierGainL).connect(leftPan).connect(this.droneGain);
    rightOsc.connect(carrierGainR).connect(rightPan).connect(this.droneGain);
    subOsc.connect(subGain).connect(this.droneGain);

    leftOsc.start();
    rightOsc.start();
    subOsc.start();
    this.droneOscs = [leftOsc, rightOsc, subOsc];
  }

  private startHarmonicDrone(): void {
    const ctx = this.ensureContext();
    if (!this.masterBus) return;

    this.droneGain = ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.001, ctx.currentTime);
    this.droneGain.gain.exponentialRampToValueAtTime(0.32, ctx.currentTime + 1.2);
    this.droneGain.connect(this.masterBus);

    const droneRatios = [
      { freq: 73.42, type: 'sine' as OscillatorType, gain: 0.45 },
      { freq: 110.0, type: 'triangle' as OscillatorType, gain: 0.25 },
      { freq: 146.83, type: 'sawtooth' as OscillatorType, gain: 0.12 },
      { freq: 220.4, type: 'sine' as OscillatorType, gain: 0.18 },
      { freq: 329.63, type: 'triangle' as OscillatorType, gain: 0.1 },
    ];

    this.droneOscs = droneRatios.map((spec) => {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = spec.type;
      osc.frequency.value = spec.freq;
      oscGain.gain.value = spec.gain;
      osc.connect(oscGain);
      oscGain.connect(this.droneGain!);
      osc.start();
      return osc;
    });

    // Slowly breathe harmonic detuning & overtone swells
    this.synthStep = 0;
    this.synthTimer = window.setInterval(() => {
      if (!this.ctx || !this.filterNode) return;
      this.synthStep += 1;
      const t = this.ctx.currentTime;
      const baseRoots = [73.42, 82.41, 98.0, 65.41];
      const root = baseRoots[Math.floor(this.synthStep / 8) % baseRoots.length];
      if (this.droneOscs[0]) this.droneOscs[0].frequency.setTargetAtTime(root, t, 0.8);
      if (this.droneOscs[1]) this.droneOscs[1].frequency.setTargetAtTime(root * 1.5, t, 0.8);
      if (this.droneOscs[2]) this.droneOscs[2].frequency.setTargetAtTime(root * 2, t, 0.8);
      if (this.droneOscs[3]) this.droneOscs[3].frequency.setTargetAtTime(root * 3 + Math.sin(this.synthStep) * 1.2, t, 0.6);
      if (this.droneOscs[4]) this.droneOscs[4].frequency.setTargetAtTime(root * 4.5, t, 0.9);
    }, 600);
  }

  private startSequencedPatch(patch: Exclude<SynthPatchId, 'drone'>): void {
    this.synthStep = 0;
    const triggerStep = () => {
      if (!this.ctx || !this.masterBus) return;
      const t = this.ctx.currentTime;
      this.synthStep += 1;

      if (patch === 'arpeggio') {
        const pattern = [0, 3, 5, 7, 10, 12, 10, 7, 2, 5, 8, 11, 14, 11, 8, 5];
        const freq = SCALE_FREQS[pattern[this.synthStep % pattern.length]];
        this.playSynthVoice(freq, 'triangle', 0.24, 0.55, t);
        if (this.synthStep % 4 === 0) {
          this.playSynthVoice(freq * 0.5, 'sine', 0.3, 0.85, t);
        }
      } else if (patch === 'pulse') {
        const bassNotes = [55.0, 55.0, 73.42, 65.41, 55.0, 82.41, 73.42, 49.0];
        const freq = bassNotes[Math.floor(this.synthStep / 2) % bassNotes.length];
        const isAccent = this.synthStep % 4 === 0;
        this.playSynthVoice(freq, 'sawtooth', isAccent ? 0.38 : 0.22, isAccent ? 0.35 : 0.18, t);
        if (this.synthStep % 2 === 1) {
          const chime = SCALE_FREQS[(this.synthStep * 3) % SCALE_FREQS.length];
          this.playSynthVoice(chime * 2, 'sine', 0.14, 0.25, t);
        }
      } else if (patch === 'chords') {
        const progressions = [
          [146.83, 220.0, 261.63, 329.63, 440.0],
          [130.81, 196.0, 246.94, 293.66, 392.0],
          [110.0, 164.81, 220.0, 261.63, 329.63],
          [123.47, 185.0, 246.94, 293.66, 369.99],
        ];
        if (this.synthStep % 4 === 1) {
          const chord = progressions[Math.floor(this.synthStep / 4) % progressions.length];
          chord.forEach((f, idx) => {
            this.playSynthVoice(f, idx === 0 ? 'sine' : 'triangle', 0.14, 1.85, t + idx * 0.04);
          });
        }
      }
    };

    triggerStep();
    const intervalMs = Math.max(110, Math.round((60 / this.synthTempoBpm / 2) * 1000));
    this.synthTimer = window.setInterval(triggerStep, intervalMs);
  }

  private playSynthVoice(
    freq: number,
    type: OscillatorType,
    peakGain: number,
    durationSec: number,
    startTime: number,
  ): void {
    if (!this.ctx || !this.masterBus) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(env);
    env.connect(this.masterBus);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.03);
  }

  public triggerInteractiveTone(normalizedX: number, normalizedY: number): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.masterBus) return;
    const idx = Math.min(
      SCALE_FREQS.length - 1,
      Math.max(0, Math.floor((1 - normalizedY) * SCALE_FREQS.length)),
    );
    const freq = SCALE_FREQS[idx];
    const duration = 0.25 + normalizedX * 0.65;
    this.playSynthVoice(freq, 'sine', 0.22, duration, this.ctx.currentTime);
  }

  public playNoteFrequency(freqHz: number): void {
    const ctx = this.ensureContext();
    if (!this.masterBus || !this.speakerGain) return;
    if (!this.micStream) {
      this.speakerGain.gain.setTargetAtTime(this.isMuted ? 0 : this.masterVolume, ctx.currentTime, 0.02);
    }
    const now = ctx.currentTime;
    this.playSynthVoice(freqHz, 'triangle', 0.26, 0.95, now);
    this.playSynthVoice(freqHz * 2, 'sine', 0.09, 0.75, now + 0.015);
  }

  private stopSynth(): void {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.droneGain && this.ctx) {
      try {
        this.droneGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      } catch {
        // Ignore teardown errors
      }
    }
    this.droneOscs.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already-stopped oscillators
      }
    });
    this.droneOscs = [];
    this.droneGain = null;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.speakerGain && !this.micStream) {
      this.speakerGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.04);
    }
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.speakerGain && !this.isMuted && !this.micStream) {
      this.speakerGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.04);
    }
  }

  public setFilterCutoff(hz: number): void {
    this.filterCutoff = Math.max(180, Math.min(14000, hz));
    if (this.ctx && this.filterNode) {
      this.filterNode.frequency.setTargetAtTime(this.filterCutoff, this.ctx.currentTime, 0.05);
    }
  }

  public setTempoBpm(bpm: number): void {
    this.synthTempoBpm = Math.max(50, Math.min(160, bpm));
    if (this.synthTimer !== null && this.activePatch !== 'drone') {
      this.startSynth(this.activePatch);
    }
  }

  public sampleDsp(isActive: boolean): DspSnapshot {
    if (!this.analyser || !this.ctx || !isActive) {
      return {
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
        chromesthesiaHue: 36,
        spectrum: this.freqData,
        waveform: this.timeData,
      };
    }

    this.analyser.getByteFrequencyData(this.freqData);
    this.analyser.getFloatTimeDomainData(this.timeData);

    // RMS amplitude from time-domain samples
    let sumSq = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const sample = this.timeData[i];
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);
    const rmsDb = rms > 0.00001 ? Math.max(-80, 20 * Math.log10(rms)) : -80;

    const nyquist = this.ctx.sampleRate / 2;
    const binHz = nyquist / this.freqData.length;

    let subSum = 0;
    let subCount = 0;
    let lowMidSum = 0;
    let lowMidCount = 0;
    let highMidSum = 0;
    let highMidCount = 0;
    let brillSum = 0;
    let brillCount = 0;

    let weightedFreqSum = 0;
    let magnitudeSum = 0;
    let fluxAccum = 0;

    let peakMag = 0;
    let peakBin = 0;
    let logMagSum = 0;
    let nonzeroBins = 0;

    for (let i = 1; i < this.freqData.length; i++) {
      const raw = this.freqData[i] / 255;
      const freq = i * binHz;

      if (freq >= 20 && freq < 120) {
        subSum += raw;
        subCount++;
      } else if (freq >= 120 && freq < 500) {
        lowMidSum += raw;
        lowMidCount++;
      } else if (freq >= 500 && freq < 2500) {
        highMidSum += raw;
        highMidCount++;
      } else if (freq >= 2500 && freq <= 16000) {
        brillSum += raw;
        brillCount++;
      }

      weightedFreqSum += freq * raw;
      magnitudeSum += raw;

      const diff = raw - this.prevFreqData[i];
      if (diff > 0) fluxAccum += diff;
      this.prevFreqData[i] = raw;

      if (freq >= 32 && freq <= 4000 && raw > peakMag) {
        peakMag = raw;
        peakBin = i;
      }

      if (raw > 0.005) {
        logMagSum += Math.log(raw);
        nonzeroBins++;
      }
    }

    const subBass = subCount > 0 ? Math.min(1, subSum / subCount) : 0;
    const lowMid = lowMidCount > 0 ? Math.min(1, lowMidSum / lowMidCount) : 0;
    const highMid = highMidCount > 0 ? Math.min(1, highMidSum / highMidCount) : 0;
    const brilliance = brillCount > 0 ? Math.min(1, (brillSum / brillCount) * 1.45) : 0;

    const spectralCentroidHz = magnitudeSum > 0.01 ? weightedFreqSum / magnitudeSum : 0;

    // Normalize spectral flux & detect sudden acoustic transients
    const rawFlux = Math.min(1, fluxAccum / 24);
    const onsetDetected = rawFlux > this.fluxSmoothed * 1.65 && rawFlux > 0.14;
    this.fluxSmoothed = this.fluxSmoothed * 0.85 + rawFlux * 0.15;

    // Parabolic interpolation for dominant fundamental frequency
    let dominantFreqHz = peakBin * binHz;
    if (peakBin > 1 && peakBin < this.freqData.length - 1 && peakMag > 0.05) {
      const alpha = this.freqData[peakBin - 1];
      const beta = this.freqData[peakBin];
      const gamma = this.freqData[peakBin + 1];
      const denom = alpha - 2 * beta + gamma;
      if (Math.abs(denom) > 0.001) {
        const p = (0.5 * (alpha - gamma)) / denom;
        dominantFreqHz = (peakBin + p) * binHz;
      }
    } else if (peakMag <= 0.05) {
      dominantFreqHz = 0;
    }

    // Spectral flatness -> harmonicity (1 - flatness)
    let harmonicity = 0.5;
    if (nonzeroBins > 4 && magnitudeSum > 0.05) {
      const geoMean = Math.exp(logMagSum / nonzeroBins);
      const arithMean = magnitudeSum / nonzeroBins;
      const flatness = Math.min(1, geoMean / Math.max(0.0001, arithMean));
      harmonicity = Math.max(0, Math.min(1, 1 - flatness));
    }

    const { note, hue } = frequencyToNote(dominantFreqHz);

    return {
      active: true,
      rms,
      rmsDb,
      subBass,
      lowMid,
      highMid,
      brilliance,
      spectralCentroidHz,
      spectralFlux: rawFlux,
      onsetDetected,
      dominantFreqHz,
      musicalNote: note,
      harmonicity,
      chromesthesiaHue: hue,
      spectrum: this.freqData,
      waveform: this.timeData,
    };
  }

  public dispose(): void {
    this.stopAllSources();
    if (this.currentFileUrl) {
      URL.revokeObjectURL(this.currentFileUrl);
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
