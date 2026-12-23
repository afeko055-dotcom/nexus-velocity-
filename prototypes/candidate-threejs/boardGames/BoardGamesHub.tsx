import React, { useEffect, useState } from 'react';
import { ArrowLeft, Camera, Maximize2, Minimize2, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import type { DifficultyLevel } from '../types';
import { ChessGame } from './ChessGame';
import { DraughtsGame } from './DraughtsGame';
import { LudoGame } from './LudoGame';
import { SnakesLaddersGame } from './SnakesLaddersGame';

export type BoardGameId = 'chess' | 'draughts' | 'ludo' | 'snakes';

interface BoardStat {
  wins: number;
  losses: number;
  draws: number;
}

interface BoardCamera {
  preset: 'top' | 'tilt' | 'low' | 'side';
  tiltX: number;
  rotateZ: number;
  zoom: number;
}

const DEFAULT_BOARD_CAM: BoardCamera = {
  preset: 'top',
  tiltX: 0,
  rotateZ: 0,
  zoom: 1,
};

const STATS_KEY = 'umsw_board_stats_v1';

const DEFAULT_STATS: Record<BoardGameId, BoardStat> = {
  chess: { wins: 0, losses: 0, draws: 0 },
  draughts: { wins: 0, losses: 0, draws: 0 },
  ludo: { wins: 0, losses: 0, draws: 0 },
  snakes: { wins: 0, losses: 0, draws: 0 },
};

const GAMES: { id: BoardGameId; name: string; tagline: string; emoji: string; accent: string }[] = [
  { id: 'chess', name: 'Chess', tagline: 'Castling, en passant, promotion & checkmate AI', emoji: '♟️', accent: 'border-amber-400/60 text-amber-300' },
  { id: 'draughts', name: 'Draughts', tagline: 'Mandatory captures, multi-jumps & kings', emoji: '🔴', accent: 'border-rose-400/60 text-rose-300' },
  { id: 'ludo', name: 'Ludo', tagline: '4-player race with 1 or 2 dice & captures', emoji: '🎲', accent: 'border-sky-400/60 text-sky-300' },
  { id: 'snakes', name: 'Snakes & Ladders', tagline: 'Classic 100-square climb, exact finish', emoji: '🪜', accent: 'border-emerald-400/60 text-emerald-300' },
];

export const BoardGamesHub: React.FC<{ onRewardCoins?: (coins: number) => void }> = ({ onRewardCoins }) => {
  const [activeGame, setActiveGame] = useState<BoardGameId | null>(null);
  const [mode, setMode] = useState<'ai' | 'local'>('ai');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('amateur');
  const [camOpen, setCamOpen] = useState(false);
  const [boardCam, setBoardCam] = useState<BoardCamera>(DEFAULT_BOARD_CAM);
  const [isBrowserFs, setIsBrowserFs] = useState(false);
  const [stats, setStats] = useState<Record<BoardGameId, BoardStat>>(() => {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      if (raw) return { ...DEFAULT_STATS, ...JSON.parse(raw) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_STATS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch {
      // ignore storage errors
    }
  }, [stats]);

  useEffect(() => {
    const onFsChange = () => setIsBrowserFs(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const recordResult = (gameId: BoardGameId, result: 'win' | 'loss' | 'draw') => {
    setStats((prev) => ({
      ...prev,
      [gameId]: {
        wins: prev[gameId].wins + (result === 'win' ? 1 : 0),
        losses: prev[gameId].losses + (result === 'loss' ? 1 : 0),
        draws: prev[gameId].draws + (result === 'draw' ? 1 : 0),
      },
    }));
    if (onRewardCoins && result === 'win') onRewardCoins(35);
    if (onRewardCoins && result === 'draw') onRewardCoins(15);
  };

  const applyPreset = (preset: BoardCamera['preset']) => {
    if (preset === 'top') setBoardCam({ preset, tiltX: 0, rotateZ: 0, zoom: 1 });
    else if (preset === 'tilt') setBoardCam({ preset, tiltX: 28, rotateZ: 0, zoom: 0.94 });
    else if (preset === 'low') setBoardCam({ preset, tiltX: 46, rotateZ: 0, zoom: 0.92 });
    else setBoardCam({ preset, tiltX: 22, rotateZ: 90, zoom: 0.92 });
  };

  const toggleBrowserFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen API blocked by iframe policy
    }
  };

  const boardStyle: React.CSSProperties = {
    transform: `perspective(1100px) rotateX(${boardCam.tiltX}deg) rotateZ(${boardCam.rotateZ}deg) scale(${boardCam.zoom})`,
    transformOrigin: 'center center',
  };

  const activeMeta = activeGame ? GAMES.find((g) => g.id === activeGame) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-900 border border-slate-700 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold mr-1">Mode</span>
          <button
            type="button"
            onClick={() => setMode('ai')}
            className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
              mode === 'ai' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            vs AI
          </button>
          <button
            type="button"
            onClick={() => setMode('local')}
            className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
              mode === 'local' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            Local Pass &amp; Play
          </button>
        </div>

        {mode === 'ai' && (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold mr-1">AI</span>
            {(['beginner', 'amateur', 'professional', 'worldClass'] as DifficultyLevel[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                  difficulty === d ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {d === 'worldClass' ? 'World Class' : d}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Board Games Launcher Grid (every click opens true Full Screen!) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {GAMES.map((g) => (
          <button
            key={g.id}
            type="button"
            data-testid={`launch-board-${g.id}`}
            onClick={() => {
              setBoardCam(DEFAULT_BOARD_CAM);
              setCamOpen(false);
              setActiveGame(g.id);
            }}
            className={`text-left rounded-2xl border-2 p-4 bg-slate-900 hover:bg-slate-800 transition-all shadow-lg cursor-pointer ${g.accent}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-3xl">{g.emoji}</span>
              <Maximize2 className="h-4 w-4 text-slate-400" />
            </div>
            <div className="text-base font-black text-white mt-3">{g.name}</div>
            <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">{g.tagline}</div>
            <div className="text-[10px] text-slate-400 mt-2 font-semibold">
              W {stats[g.id].wins} · L {stats[g.id].losses} · D {stats[g.id].draws}
            </div>
            <div className="mt-3 text-[11px] font-black uppercase tracking-wider text-amber-300">
              Play Full Screen →
            </div>
          </button>
        ))}
      </div>

      {/* True Full-Screen Board Game Arena Overlay */}
      {activeGame && activeMeta && (
        <div
          data-testid={`fullscreen-board-${activeGame}`}
          className="fixed inset-0 z-[70] flex flex-col h-screen w-screen bg-slate-950 text-white overflow-hidden"
        >
          {/* Compact Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-3 py-2 shrink-0">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setCamOpen(false);
                  setActiveGame(null);
                }}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Exit</span>
              </button>
              <span className="text-lg">{activeMeta.emoji}</span>
              <div className="leading-tight">
                <div className="text-sm font-black text-white">{activeMeta.name}</div>
                <div className="text-[10px] text-slate-400 font-semibold">
                  {mode === 'ai' ? `vs AI (${difficulty === 'worldClass' ? 'World Class' : difficulty})` : 'Local 2-Player'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="board-camera-btn"
                onClick={() => setCamOpen((v) => !v)}
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                  camOpen
                    ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                    : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Camera</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleBrowserFullscreen()}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                title="Toggle browser fullscreen"
              >
                {isBrowserFs ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{isBrowserFs ? 'Window' : 'Fullscreen'}</span>
              </button>
            </div>
          </div>

          {/* Board Camera Adjustment Strip */}
          {camOpen && (
            <div className="flex flex-wrap items-center justify-center gap-3 border-b border-slate-800 bg-slate-900 px-3 py-2 text-xs shrink-0">
              <div className="flex items-center gap-1">
                {(['top', 'tilt', 'low', 'side'] as BoardCamera['preset'][]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`px-2.5 py-1 rounded font-bold capitalize cursor-pointer ${
                      boardCam.preset === p ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {p === 'top' ? 'Top 2D' : p === 'tilt' ? '3D Tilt' : p === 'low' ? 'Low Angle' : 'Side View'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setBoardCam((c) => ({ ...c, rotateZ: (c.rotateZ + 90) % 360 }))}
                  className="flex items-center gap-1 rounded bg-slate-800 hover:bg-slate-700 px-2 py-1 text-slate-200 font-bold cursor-pointer"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  90°
                </button>
                <button
                  type="button"
                  onClick={() => setBoardCam((c) => ({ ...c, zoom: Math.max(0.65, Math.round((c.zoom - 0.1) * 100) / 100) }))}
                  className="rounded bg-slate-800 hover:bg-slate-700 p-1 text-slate-200 cursor-pointer"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-[11px] text-amber-300 w-10 text-center">
                  {Math.round(boardCam.zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setBoardCam((c) => ({ ...c, zoom: Math.min(1.4, Math.round((c.zoom + 0.1) * 100) / 100) }))}
                  className="rounded bg-slate-800 hover:bg-slate-700 p-1 text-slate-200 cursor-pointer"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setBoardCam(DEFAULT_BOARD_CAM)}
                  className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <span>Tilt</span>
                <input
                  type="range"
                  min={0}
                  max={55}
                  value={boardCam.tiltX}
                  onChange={(e) => setBoardCam((c) => ({ ...c, tiltX: Number(e.target.value) }))}
                  className="w-20 accent-cyan-400"
                />
              </label>
            </div>
          )}

          {/* Full-Screen Playable Board Stage */}
          <div className="flex-1 overflow-auto p-3 sm:p-5 flex items-center justify-center">
            <div className="w-full max-w-6xl mx-auto flex items-center justify-center">
              {activeGame === 'chess' && (
                <div className="transition-transform duration-300 origin-center" style={boardStyle}>
                  <ChessGame
                    difficulty={difficulty}
                    onRecordResult={(won) => recordResult('chess', won ? 'win' : 'loss')}
                  />
                </div>
              )}
              {activeGame === 'draughts' && (
                <div className="transition-transform duration-300 origin-center" style={boardStyle}>
                  <DraughtsGame
                    difficulty={difficulty}
                    onRecordResult={(won) => recordResult('draughts', won ? 'win' : 'loss')}
                  />
                </div>
              )}
              {activeGame === 'ludo' && (
                <LudoGame
                  mode={mode}
                  difficulty={difficulty}
                  onResult={(r) => recordResult('ludo', r)}
                  boardStyle={boardStyle}
                />
              )}
              {activeGame === 'snakes' && (
                <div className="transition-transform duration-300 origin-center" style={boardStyle}>
                  <SnakesLaddersGame
                    mode={mode}
                    difficulty={difficulty}
                    onResult={(r) => recordResult('snakes', r)}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
