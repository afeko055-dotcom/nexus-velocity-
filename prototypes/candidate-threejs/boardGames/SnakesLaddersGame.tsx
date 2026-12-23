import React, { useState } from 'react';
import type { DifficultyLevel } from '../types';

const LADDERS: Record<number, number> = {
  4: 14,
  9: 31,
  20: 38,
  28: 84,
  40: 59,
  51: 67,
  63: 81,
  71: 91,
};

const SNAKES: Record<number, number> = {
  17: 7,
  54: 34,
  62: 19,
  64: 60,
  87: 24,
  93: 73,
  95: 75,
  99: 78,
};

export interface SnakesLaddersGameProps {
  mode: 'ai' | 'local';
  difficulty: DifficultyLevel;
  onResult: (result: 'win' | 'loss' | 'draw') => void;
}

export const SnakesLaddersGame: React.FC<SnakesLaddersGameProps> = ({ mode, difficulty, onResult }) => {
  const [positions, setPositions] = useState<[number, number]>([1, 1]);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [dice, setDice] = useState<number | null>(null);
  const [winner, setWinner] = useState<0 | 1 | null>(null);
  const [reported, setReported] = useState(false);
  const [log, setLog] = useState<string[]>(['Reach square 100 exactly to win!']);

  const applyRoll = (player: 0 | 1, roll: number, curPos: [number, number]): { nextPos: [number, number]; won: boolean; note: string } => {
    const label = player === 0 ? 'Player 1' : mode === 'ai' ? 'AI Rival' : 'Player 2';
    const nextPos: [number, number] = [curPos[0], curPos[1]];
    const raw = nextPos[player] + roll;
    if (raw > 100) {
      return {
        nextPos,
        won: false,
        note: `${label} rolled ${roll} — overshot 100, stays at ${nextPos[player]}.`,
      };
    }
    let land = raw;
    let extra = '';
    if (LADDERS[land]) {
      extra = ` · Ladder! Climbed ${land} → ${LADDERS[land]}`;
      land = LADDERS[land];
    } else if (SNAKES[land]) {
      extra = ` · Snake! Slid ${land} → ${SNAKES[land]}`;
      land = SNAKES[land];
    }
    nextPos[player] = land;
    return {
      nextPos,
      won: land === 100,
      note: `${label} rolled ${roll} → ${raw}${extra}`,
    };
  };

  const handleRoll = () => {
    if (winner !== null) return;
    if (mode === 'ai' && turn === 1) return;

    const roll = 1 + Math.floor(Math.random() * 6);
    setDice(roll);
    const { nextPos, won, note } = applyRoll(turn, roll, positions);
    setPositions(nextPos);
    setLog((prev) => [note, ...prev].slice(0, 14));

    if (won) {
      setWinner(turn);
      if (!reported) {
        setReported(true);
        onResult(turn === 0 ? 'win' : mode === 'ai' ? 'loss' : 'win');
      }
      return;
    }

    const nextPlayer: 0 | 1 = roll === 6 ? turn : turn === 0 ? 1 : 0;
    setTurn(nextPlayer);

    if (mode === 'ai' && nextPlayer === 1) {
      const delay = difficulty === 'worldClass' ? 320 : 460;
      window.setTimeout(() => {
        const aiRoll = 1 + Math.floor(Math.random() * 6);
        setDice(aiRoll);
        setPositions((prevPos) => {
          const res = applyRoll(1, aiRoll, prevPos);
          setLog((prevLog) => [res.note, ...prevLog].slice(0, 14));
          if (res.won) {
            setWinner(1);
            if (!reported) {
              setReported(true);
              onResult('loss');
            }
          } else {
            setTurn(0);
          }
          return res.nextPos;
        });
      }, delay);
    }
  };

  const handleReset = () => {
    setPositions([1, 1]);
    setTurn(0);
    setDice(null);
    setWinner(null);
    setReported(false);
    setLog(['New game! Reach square 100 exactly to win.']);
  };

  // Generate 10x10 serpentine grid top-to-bottom (row 9 = 100..91, row 0 = 1..10)
  const squares: number[] = [];
  for (let row = 9; row >= 0; row--) {
    const start = row * 10 + 1;
    const rowNums = Array.from({ length: 10 }, (_, i) => start + i);
    if (row % 2 === 1) rowNums.reverse();
    squares.push(...rowNums);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,460px)_1fr] gap-4 items-start">
      <div className="grid grid-cols-10 gap-[2px] bg-slate-800 p-1 rounded-xl border border-slate-700 aspect-square w-full max-w-[460px] mx-auto select-none">
        {squares.map((num) => {
          const ladderTo = LADDERS[num];
          const snakeTo = SNAKES[num];
          const p1Here = positions[0] === num;
          const p2Here = positions[1] === num;
          const isAlt = (Math.floor((num - 1) / 10) + num) % 2 === 0;
          const cellBg = ladderTo
            ? 'bg-emerald-900/75 border-emerald-500/40'
            : snakeTo
              ? 'bg-rose-900/75 border-rose-500/40'
              : isAlt
                ? 'bg-slate-900 border-slate-800'
                : 'bg-slate-800/80 border-slate-700';

          return (
            <div key={num} className={`relative rounded-[4px] border ${cellBg} flex flex-col items-center justify-center p-0.5`}>
              <span className="absolute top-0.5 left-1 text-[9px] font-bold text-slate-400 leading-none">{num}</span>
              {ladderTo && (
                <span className="text-[8px] font-black text-emerald-300 mt-2 leading-none">↑{ladderTo}</span>
              )}
              {snakeTo && (
                <span className="text-[8px] font-black text-rose-300 mt-2 leading-none">↓{snakeTo}</span>
              )}
              <div className="flex items-center gap-0.5 mt-0.5">
                {p1Here && <span className="w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white shadow" title="Player 1" />}
                {p2Here && <span className="w-3.5 h-3.5 rounded-full bg-sky-400 border-2 border-white shadow" title={mode === 'ai' ? 'AI' : 'Player 2'} />}
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-3">
        <div className="rounded-xl bg-slate-900 border border-slate-700 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Turn</div>
              <div className="text-lg font-black text-white">
                {turn === 0 ? 'Player 1 (Gold)' : mode === 'ai' ? 'AI Rival (Blue)' : 'Player 2 (Blue)'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-600 flex items-center justify-center text-2xl font-black text-white">
                {dice ?? '–'}
              </div>
              <button
                type="button"
                onClick={handleRoll}
                disabled={winner !== null || (mode === 'ai' && turn === 1)}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer"
              >
                Roll Dice
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-slate-950/70 border border-slate-800 px-3 py-2 flex items-center justify-between">
              <span className="text-amber-300 font-bold">Player 1</span>
              <span className="text-white font-black">Sq {positions[0]}</span>
            </div>
            <div className="rounded-lg bg-slate-950/70 border border-slate-800 px-3 py-2 flex items-center justify-between">
              <span className="text-sky-300 font-bold">{mode === 'ai' ? 'AI Rival' : 'Player 2'}</span>
              <span className="text-white font-black">Sq {positions[1]}</span>
            </div>
          </div>

          {winner !== null && (
            <div className="rounded-lg bg-emerald-500/20 border border-emerald-400/50 px-3 py-2 text-sm font-bold text-emerald-200">
              {winner === 0 ? 'Player 1' : mode === 'ai' ? 'AI Rival' : 'Player 2'} reached 100 and won!
            </div>
          )}

          <div className="text-[11px] text-slate-400">
            Green cells climb ladders · Red cells slide down snakes · Rolling a 6 gives a bonus roll.
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            New Snakes &amp; Ladders Game
          </button>
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-700 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">Roll Log</div>
          <div className="space-y-1 max-h-40 overflow-y-auto text-xs text-slate-300">
            {log.map((line, i) => (
              <div key={i} className="border-b border-slate-800/70 pb-1 last:border-0">{line}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
