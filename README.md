1. Recommended README.md Structure
Title, One-Line Pitch & Visual Preview
Lead with a clear subtitle: "An AI-augmented synesthetic soundscape sanctuary that transforms live voice, music, and procedural sound baths into real-time generative digital art."
Add a hero screenshot or short GIF of the Blank Canvas and Live Studio right at the top (interviewers judge visual projects in the first 5 seconds).
Concept & Why It's Unique
Explain the core idea: instead of relying on static datasets or pre-baked audio visualizers, Chromatone couples 2048-point Web Audio Digital Signal Processing (DSP) with server-side Gemini AI structured direction and guided physiological breathwork at 60 fps.
Core Pages & Features
Cover Sanctuary: Interactive generative hero stage with instant Ocean Rain + Drone, 6 Hz Theta Binaural, and Lydian Chimes previews, plus curated movements.
Blank Relaxation Canvas: Full-bleed distraction-free canvas synced to live microphone input, uploaded audio files, or procedural soundscapes, with preset color palettes, fullscreen, and zen control hiding.
Live Studio: Split console with real-time FFT spectrum & waveform scope, 5 generative visual engines (Aurora Dance, Water Ripples, Silk Flow, Calm Lattice, Mist Horizon), playable 8-note harmonic chime ribbon, physics sliders, AI Mood Director, AI Session Reflection modal, and PNG frame capture.
12-Tone Chromesthesia Atlas: Interactive circle-of-fifths pitch-to-color wheel, live harmonic spectrum monitor, and one-click AI Relaxation Mood Composer.
Exhibition Archive: Personal gallery of captured session frames (saved locally with PNG download) alongside curated soundscape plates.
Signal-to-Visual Architecture
Briefly show the pipeline so engineers can see the depth immediately:
Audio Capture (Web Audio API) -> Isolated microphone stream, uploaded audio tracks, pink-noise LFO rain wash, and multi-oscillator binaural/chord synthesis.
Real-Time DSP (2048-pt FFT) -> Extracts RMS level (dBFS), 4 frequency bands (sub-bass, low-mid, high-mid, brilliance), spectral centroid (brightness), spectral flux (onset detection), parabolic fundamental pitch (Hz + musical note), and harmonicity.
60 fps Generative Canvas + Breath Coupling -> Modulates particle flow, standing wave symmetry, and trail persistence in sync with Coherent (5.5s), 4-7-8, and Box (4s) breathing pacers.
Server-Side Gemini API (@google/genai) -> Express /api/synesthesia/direct and /api/synesthesia/reflect endpoints use structured JSON schemas (with automatic model fallback and hex sanitization) to translate acoustic telemetry into palettes, physics, and mindful reflections.
Tech Stack
Frontend: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
Audio & Graphics: Web Audio API (custom DSP + procedural synthesis), HTML5 Canvas 2D
Backend & AI: Node.js, Express, @google/genai (server-side API proxy)
Local Setup & Run Instructions
Bash
git clone <your-repo-url>
cd <your-repo-folder>
npm install
Create a .env file based on .env.example:
Env
GEMINI_API_KEY=your_gemini_api_key
Run the full-stack dev server (Express + Vite on port 3000):
Bash
npm run dev
Or build and run in production mode:
Bash
npm run build
npm start
Future Roadmap (Bonus Interview Talking Points)
Add 2–3 concise bullets like MIDI controller input, WebGL/GLSL shader pass option, and cloud persistence for shared session plates.
