import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface DspTelemetryPayload {
  rmsDb: number;
  spectralCentroidHz: number;
  dominantFreqHz: number;
  musicalNote: string;
  subBass: number;
  lowMid: number;
  highMid: number;
  brilliance: number;
  spectralFlux: number;
  harmonicity: number;
  sourceLabel?: string;
  creativeIntent?: string;
  currentMode?: string;
}

function extractErrorInfo(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Gemini request failed.';
  let status = 500;
  let message = raw;

  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error) {
      if (typeof parsed.error.code === 'number') status = parsed.error.code;
      if (typeof parsed.error.message === 'string' && parsed.error.message.trim()) {
        message = parsed.error.message.trim();
      }
    }
  } catch {
    if (raw.includes('503') || raw.includes('UNAVAILABLE')) status = 503;
    else if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) status = 429;
    else if (raw.includes('403') || raw.includes('PERMISSION_DENIED')) status = 403;
    else if (raw.includes('400') || raw.includes('API_KEY_INVALID')) status = 400;
  }

  return { status, message };
}

function isTransientError(status: number, message: string): boolean {
  return (
    status === 503 ||
    status === 500 ||
    status === 502 ||
    status === 504 ||
    message.includes('UNAVAILABLE') ||
    message.includes('high demand') ||
    message.includes('overloaded')
  );
}

function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const raw = value.trim().replace(/^#+/, '');
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return `#${raw.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`.toUpperCase();
  }
  return fallback;
}

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;
}

async function generateStructuredJson(
  ai: GoogleGenAI,
  contents: string,
  systemInstruction: string,
  responseSchema: Record<string, unknown>,
): Promise<string> {
  const attempts: { model: string; delayMs: number }[] = [
    { model: 'gemini-4-hydrogen', delayMs: 0 },
    { model: 'gemini-3.1-flash-lite', delayMs: 150 },
    { model: 'gemini-3.1-flash-lite', delayMs: 600 },
  ];

  let lastErr: unknown;

  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
    }

    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
      const rawText = (response.text ?? '').trim();
      if (rawText) {
        return rawText;
      }
      lastErr = new Error('Empty response received from Gemini model.');
    } catch (err: unknown) {
      lastErr = err;
      const { status, message } = extractErrorInfo(err);
      if (!isTransientError(status, message)) {
        throw err;
      }
    }
  }

  throw lastErr ?? new Error('Unable to reach Gemini model.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/synesthesia/direct', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please verify GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as Partial<DspTelemetryPayload>;
    if (
      typeof body.spectralCentroidHz !== 'number' ||
      typeof body.dominantFreqHz !== 'number' ||
      typeof body.subBass !== 'number'
    ) {
      res.status(400).json({ error: 'Invalid DSP telemetry payload.' });
      return;
    }

    const intent = (body.creativeIntent || '').trim();
    const prompt = [
      'Translate the following real-time acoustic DSP fingerprint into synesthetic visual direction.',
      `Audio Source: ${body.sourceLabel || 'Live Signal'}`,
      `Dominant Fundamental: ${body.dominantFreqHz.toFixed(1)} Hz (${body.musicalNote || 'N/A'})`,
      `Spectral Centroid (Brightness): ${body.spectralCentroidHz.toFixed(0)} Hz`,
      `RMS Level: ${body.rmsDb?.toFixed(1) ?? '-24.0'} dBFS`,
      `Band Energy Distribution (0..1): Sub-Bass=${body.subBass.toFixed(2)}, Low-Mid=${(body.lowMid ?? 0).toFixed(2)}, High-Mid=${(body.highMid ?? 0).toFixed(2)}, Brilliance=${(body.brilliance ?? 0).toFixed(2)}`,
      `Transient Spectral Flux: ${(body.spectralFlux ?? 0).toFixed(2)}`,
      `Tonal Harmonicity (0 noise .. 1 pure tone): ${(body.harmonicity ?? 0.5).toFixed(2)}`,
      body.currentMode ? `Active Visualizer Mode: ${body.currentMode}` : '',
      intent ? `Artist Creative Intent: "${intent}"` : 'Artist Creative Intent: Pure acoustic-to-chromatic translation.',
      '',
      'Guidelines:',
      '- This is a calming, artisanal relaxation soundscape application. Favor natural, editorial, organic color palettes (celadon sage, warm ochre sand, dusty rosewood, muted plum, eucalyptus, warm linen) and avoid generic neon cyan or bright navy blue.',
      '- Ensure voidTint stays a deep warm basalt, umber, or charcoal tone (e.g. #101210, #14110E, #131014, brightness < 14%), never navy blue.',
      '- Choose visualMode from: sanctuary (soft aurora ribbons and breathing color blooms for voice/music relaxation), cymatic (gentle standing harmonic ripples), flow (silky fluid particle currents), lattice (calm rotating geometric symmetry), horizon (slow acoustic landscape waves).',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const rawText = await generateStructuredJson(
        ai,
        prompt,
        'You are a synesthetic visual artist designing tranquil, meditative soundscapes for relaxation. Convert live audio DSP telemetry into soothing, fluid generative art parameters and poetic interpretations. Keep titles 2 to 4 words and interpretation to 1 calm, vivid sentence.',
        {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: 'Serene 2-4 word movement title.',
            },
            interpretation: {
              type: Type.STRING,
              description: 'One calm sentence describing how the voice or music flows visually.',
            },
            visualMode: {
              type: Type.STRING,
              enum: ['sanctuary', 'cymatic', 'flow', 'lattice', 'horizon'],
              description: 'Best matching generative engine mode for this soundscape.',
            },
            palette: {
              type: Type.OBJECT,
              properties: {
                primary: { type: Type.STRING, description: 'Primary luminous hex color (e.g. #A7C9A2).' },
                secondary: { type: Type.STRING, description: 'Secondary harmonic hex color.' },
                accent: { type: Type.STRING, description: 'High-contrast transient highlight hex color.' },
                voidTint: { type: Type.STRING, description: 'Very dark background tint hex color (e.g. #101210).' },
              },
              required: ['primary', 'secondary', 'accent', 'voidTint'],
            },
            physics: {
              type: Type.OBJECT,
              properties: {
                turbulence: { type: Type.NUMBER, description: 'Field curl / organic chaos from 0.1 to 1.0.' },
                symmetry: { type: Type.INTEGER, description: 'Radial harmonic symmetry fold from 3 to 12.' },
                trailDecay: { type: Type.NUMBER, description: 'Canvas persistence fade from 0.03 (long trails) to 0.24 (crisp).' },
                particleDensity: { type: Type.NUMBER, description: 'Particle energy multiplier from 0.25 to 1.0.' },
                waveHarmonics: { type: Type.INTEGER, description: 'Standing wave overtone complexity from 2 to 8.' },
                luminance: { type: Type.NUMBER, description: 'Glow & stroke intensity from 0.4 to 1.0.' },
              },
              required: [
                'turbulence',
                'symmetry',
                'trailDecay',
                'particleDensity',
                'waveHarmonics',
                'luminance',
              ],
            },
          },
          required: ['title', 'interpretation', 'visualMode', 'palette', 'physics'],
        },
      );

      const parsed = JSON.parse(rawText) as {
        title?: unknown;
        interpretation?: unknown;
        visualMode?: unknown;
        palette?: Record<string, unknown>;
        physics?: Record<string, unknown>;
      };
      const validModes = ['sanctuary', 'cymatic', 'flow', 'lattice', 'horizon'];
      const sanitized = {
        title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : 'Celadon Stillness',
        interpretation:
          typeof parsed.interpretation === 'string' && parsed.interpretation.trim()
            ? parsed.interpretation.trim()
            : 'Soft ribbons of calm light drift gently with your sound.',
        visualMode: validModes.includes(String(parsed.visualMode)) ? parsed.visualMode : 'sanctuary',
        palette: {
          primary: normalizeHexColor(parsed.palette?.primary, '#A7C9A2'),
          secondary: normalizeHexColor(parsed.palette?.secondary, '#C9C0B1'),
          accent: normalizeHexColor(parsed.palette?.accent, '#EFECE6'),
          voidTint: normalizeHexColor(parsed.palette?.voidTint, '#101210'),
        },
        physics: {
          turbulence: clampNum(parsed.physics?.turbulence, 0.05, 1.0, 0.24),
          symmetry: Math.round(clampNum(parsed.physics?.symmetry, 3, 12, 6)),
          trailDecay: clampNum(parsed.physics?.trailDecay, 0.02, 0.25, 0.06),
          particleDensity: clampNum(parsed.physics?.particleDensity, 0.2, 1.0, 0.48),
          waveHarmonics: Math.round(clampNum(parsed.physics?.waveHarmonics, 2, 8, 4)),
          luminance: clampNum(parsed.physics?.luminance, 0.35, 1.0, 0.65),
        },
      };
      res.json(sanitized);
    } catch (err: unknown) {
      const { status, message } = extractErrorInfo(err);
      console.error('Gemini synesthesia error:', err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/synesthesia/reflect', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please verify GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      durationSec?: number;
      avgFreqHz?: number;
      dominantNote?: string;
      avgCentroidHz?: number;
      breathCycles?: number;
      movementTitle?: string;
      sourceLabel?: string;
    };

    const prompt = [
      'Compose a calm, thoughtful reflection for a user who just completed an interactive sound & light relaxation session.',
      `Session Duration: ${Math.max(1, Math.round(body.durationSec ?? 30))} seconds`,
      `Audio Source: ${body.sourceLabel || 'Sound Sanctuary'}`,
      `Active Visual Movement: ${body.movementTitle || 'Ocean Breath Sanctuary'}`,
      `Average Resonant Pitch: ${(body.avgFreqHz ?? 146.8).toFixed(1)} Hz (${body.dominantNote || 'D3'})`,
      `Average Acoustic Brightness (Spectral Centroid): ${Math.round(body.avgCentroidHz ?? 520)} Hz`,
      `Guided Breath Cycles Completed: ${body.breathCycles ?? 0}`,
    ].join('\n');

    try {
      const rawText = await generateStructuredJson(
        ai,
        prompt,
        'You are a mindful sound therapist and synesthetic poet. Summarize an acoustic relaxation session warmly and groundedly in 1-2 gentle sentences without exaggeration.',
        {
          type: Type.OBJECT,
          properties: {
            auraTitle: { type: Type.STRING, description: 'Poetic 2-4 word title for the session aura.' },
            acousticSummary: {
              type: Type.STRING,
              description: 'One concise sentence interpreting their vocal or musical frequency balance.',
            },
            mindfulNote: {
              type: Type.STRING,
              description: 'One gentle grounding takeaway for relaxation.',
            },
            auraColorHex: {
              type: Type.STRING,
              description: 'Soft calming hex color representing the session aura (e.g. #A7C9A2).',
            },
          },
          required: ['auraTitle', 'acousticSummary', 'mindfulNote', 'auraColorHex'],
        },
      );

      const parsed = JSON.parse(rawText) as {
        auraTitle?: unknown;
        acousticSummary?: unknown;
        mindfulNote?: unknown;
        auraColorHex?: unknown;
      };
      res.json({
        auraTitle:
          typeof parsed.auraTitle === 'string' && parsed.auraTitle.trim()
            ? parsed.auraTitle.trim()
            : 'Quiet Resonance',
        acousticSummary:
          typeof parsed.acousticSummary === 'string' ? parsed.acousticSummary.trim() : '',
        mindfulNote:
          typeof parsed.mindfulNote === 'string' ? parsed.mindfulNote.trim() : '',
        auraColorHex: normalizeHexColor(parsed.auraColorHex, '#A7C9A2'),
      });
    } catch (err: unknown) {
      const { status, message } = extractErrorInfo(err);
      console.error('Gemini reflection error:', err);
      res.status(status).json({ error: message });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use(
    '/api',
    (err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
      const { status, message } = extractErrorInfo(err);
      res.status(status).json({ error: message });
    },
  );

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chromatone server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
