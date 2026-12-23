import 'dotenv/config';
import express from 'express';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

let cachedAi: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

const COACH_SYSTEM_INSTRUCTION = `You are Coach Nova, the friendly built-in AI Sports Assistant inside "Ultimate Multi-Sports World".
Your job is to welcome players, ask if they are experienced or new to sports games when relevant, recommend the best game mode and difficulty (Beginner, Amateur, Professional, or World Class), and give clear, concise, practical tips on rules and controls.

Games in Ultimate Multi-Sports World:
- Football (Soccer 11v11): 90-minute DLS-style clock (1H 00:00–45:00 + stoppage, HT, 2H 45:00–90:00 + stoppage, FT). Move: WASD / left joystick. Sprint: Shift. Shoot/Clear (hold for power) or Tackle: Space. Short Pass: E. Through Ball: F. Slide Tackle: C. Switch Player: Q. Also supports Penalty Shootout, Free Kicks, Training, Tournament, Custom.
- Tennis: Official scoring (Love, 15, 30, 40, Deuce, Advantage, Game, Set, Match, Tie-break), serves (1st/2nd serve, faults, lets), forehand, backhand, smash, volleys, drop shots, lobs.
- Basketball: Full 5v5, 3v3, 1v1, 3-point contest, free-throw challenge.
- Badminton: Fast rallies, clear, smash, net drop, doubles/singles.
- Volleyball: Bump, set, spike, serve, block, official rotation.
- Golf: Driving range, club selection, wind/aiming, putting.
- Squash: Glass-court rallies, tin/wall rules, fast volleys.
- Table Tennis: ITTF rules (11-pt games, win by 2, best of 5, 2-pt serve rotation, net-clip lets, bounce rules, spin).
- Board Games: Chess, Draughts, Ludo (shows rolled number & die face), Snakes & Ladders.

Accounts & Multiplayer:
- Playing Online Multiplayer requires signing in with Google or Apple from the Sign In button.
- Every player picks a unique username (3–20 letters, numbers, or underscores). Duplicate usernames are rejected.

Keep replies warm, energetic, short (2–4 concise sentences or tight bullet points), and easy to read inside a compact chat window.`;

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/assistant', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error: 'AI Coach is not configured yet. Please check your Gemini API key in Settings > Secrets.',
        });
        return;
      }

      const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      const activeSport = typeof req.body?.activeSport === 'string' ? req.body.activeSport.slice(0, 32) : '';
      const username = typeof req.body?.username === 'string' ? req.body.username.slice(0, 24) : '';
      const rawHistory = Array.isArray(req.body?.history) ? (req.body.history as ChatTurn[]) : [];

      if (!rawMessage) {
        res.status(400).json({ error: 'Please type a message for Coach Nova.' });
        return;
      }

      const trimmedHistory = rawHistory
        .slice(-8)
        .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string')
        .map((h) => `${h.role === 'user' ? 'Player' : 'Coach Nova'}: ${h.text.slice(0, 400)}`)
        .join('\n');

      const contextLine = [
        username ? `Player username: ${username}` : '',
        activeSport ? `Current screen/sport: ${activeSport}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const promptInput = [
        contextLine ? `[Context: ${contextLine}]` : '',
        trimmedHistory ? `Recent conversation:\n${trimmedHistory}` : '',
        `Player: ${rawMessage.slice(0, 600)}`,
        'Respond as Coach Nova.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptInput,
        system_instruction: COACH_SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Coach Nova returned an empty reply. Please try again.' });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI Coach right now.';
      const status = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
      res.status(status).json({ error: msg });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Serve a WebSocket-free /@vite/client shim so Vite 8's injected client script
    // never opens a failing WebSocket when HMR is disabled, while preserving CSS injection.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url) {
  return url;
}

export class ErrorOverlay extends HTMLElement {}
`);
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ultimate Multi-Sports World server running on http://localhost:${PORT}`);
  });
}

void startServer();
