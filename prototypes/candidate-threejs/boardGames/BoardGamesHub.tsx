import React, { useEffect, useState } from 'react';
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

const STATS_KEY = 'umsw_board_stats_v1';

const DEFAULT_STATS: Record<BoardGameId, BoardStat> = {
  chess: { wins: 0, losses: 0, draws: 0 },
  draughts: { wins: 0, losses: 0, draws: 0 },
  ludo: { wins: 0, losses: 0, draws: 0 },
  snakes: { wins: 0, losses: 0, draws: 0 },
};

const GAMES: { id: BoardGameId; name: string; tagline: string; accent: string }[] = [
  { id: 'chess', name: 'Chess', tagline: 'Castling, en passant, promotion & checkmate AI', accent: 'border-amber-400/50 text-amber-300' },
  { id: 'draughts', name: 'Draughts', tagline: 'Mandatory captures, multi-jumps & kings', accent: 'border-rose-400/50 text-rose-300' },
  { id: 'ludo', name: 'Ludo', tagline: '4-player race with safe stars & captures', accent: 'border-sky-400/50 text-sky-300' },
  { id: 'snakes', name: 'Snakes & Ladders', tagline: 'Classic 100-square climb, exact finish', accent: 'border-emerald-400/50 text-emerald-300' },
];

export const BoardGamesHub: React.FC<{ onRewardCoins?: (coins: number) => void }> = ({ onRewardCoins }) => {
  const [selected, setSelected] = useState<BoardGameId>('chess');
  const [mode, setMode] = useState<'ai' | 'local'>('ai');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('amateur');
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

  const activeStat = stats[selected];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {GAMES.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setSelected(g.id)}
            className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
              selected === g.id
                ? 'bg-slate-800 border-amber-400 shadow'
                : 'bg-slate-900/90 border-slate-700 hover:border-slate-500'
            }`}
          >
            <div className={`text-sm font-black ${selected === g.id ? 'text-white' : 'text-slate-200'}`}>{g.name}</div>
            <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{g.tagline}</div>
            <div className="text-[10px] text-slate-400 mt-1.5 font-semibold">
              W {stats[g.id].wins} · L {stats[g.id].losses} · D {stats[g.id].draws}
            </div>
          </button>
        ))}
      </div>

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

        <div className="text-xs text-slate-300 font-semibold">
          Record: <span className="text-emerald-300">{activeStat.wins}W</span> · <span className="text-rose-300">{activeStat.losses}L</span> · <span className="text-slate-200">{activeStat.draws}D</span>
        </div>
      </div>

      {selected === 'chess' && <ChessGame difficulty={difficulty} onRecordResult={(won) => recordResult('chess', won ? 'win' : 'loss')} />}
      {selected === 'draughts' && <DraughtsGame difficulty={difficulty} onRecordResult={(won) => recordResult('draughts', won ? 'win' : 'loss')} />}
      {selected === 'ludo' && <LudoGame mode={mode} difficulty={difficulty} onResult={(r) => recordResult('ludo', r)} />}
      {selected === 'snakes' && <SnakesLaddersGame mode={mode} difficulty={difficulty} onResult={(r) => recordResult('snakes', r)} />}
    </div>
  );
};
