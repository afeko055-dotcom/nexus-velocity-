import React, { useState } from 'react';
import { nexusAudio } from '../audio';
import { useAfkTimer } from '../afkAutopilot';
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

function squareToPercentCenter(sq: number): [number, number] {
  const zero = sq - 1;
  const rowFromBottom = Math.floor(zero / 10);
  const colRaw = zero % 10;
  const col = rowFromBottom % 2 === 1 ? 9 - colRaw : colRaw;
  const rowFromTop = 9 - rowFromBottom;
  return [col * 10 + 5, rowFromTop * 10 + 5];
}

function DiePipSvg({ value, rolling }: { value: number | null; rolling: boolean }) {
  const v = value ?? 0;
  const pips: Record<number, [number, number][]> = {
    1: [[32, 32]],
    2: [[18, 18], [46, 46]],
    3: [[18, 18], [32, 32], [46, 46]],
    4: [[18, 18], [46, 18], [18, 46], [46, 46]],
    5: [[18, 18], [46, 18], [32, 32], [18, 46], [46, 46]],
    6: [[18, 16], [46, 16], [18, 32], [46, 32], [18, 48], [46, 48]],
  };
  return (
    <div
      className={`w-14 h-14 rounded-xl flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.45),inset_0_2px_2px_rgba(255,255,255,0.9)] border-2 transition-transform duration-150 ${
        rolling ? 'rotate-12 scale-105' : ''
      } ${v === 6 ? 'bg-amber-50 border-amber-400' : 'bg-white border-slate-300'}`}
    >
      {v >= 1 ? (
        <svg viewBox="0 0 64 64" className="w-11 h-11">
          {(pips[v] ?? pips[1]).map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r={6} fill={v === 6 ? '#d97706' : '#0f172a'} />
          ))}
        </svg>
      ) : (
        <span className="text-xl font-black text-slate-400">–</span>
      )}
    </div>
  );
}

export interface SnakesLaddersGameProps {
  mode: 'ai' | 'local';
  difficulty: DifficultyLevel;
  onResult: (result: 'win' | 'loss' | 'draw') => void;
}

export const SnakesLaddersGame: React.FC<SnakesLaddersGameProps> = ({ mode, difficulty, onResult }) => {
  const [positions, setPositions] = useState<[number, number]>([1, 1]);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [dice, setDice] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<string>('Roll to start your climb!');
  const [winner, setWinner] = useState<0 | 1 | null>(null);
  const [reported, setReported] = useState(false);
  const [log, setLog] = useState<string[]>(['Reach square 100 exactly to win!']);

  const applyRoll = (player: 0 | 1, roll: number, curPos: [number, number]): { nextPos: [number, number]; won: boolean; note: string; event: 'ladder' | 'snake' | 'normal' | 'overshoot' } => {
    const label = player === 0 ? 'Player 1' : mode === 'ai' ? 'AI Rival' : 'Player 2';
    const nextPos: [number, number] = [curPos[0], curPos[1]];
    const raw = nextPos[player] + roll;
    if (raw > 100) {
      return {
        nextPos,
        won: false,
        event: 'overshoot',
        note: `${label} rolled ${roll} — overshot 100, stays at ${nextPos[player]}.`,
      };
    }
    let land = raw;
    let extra = '';
    let event: 'ladder' | 'snake' | 'normal' = 'normal';
    if (LADDERS[land]) {
      extra = ` · Ladder! Climbed ${land} → ${LADDERS[land]}`;
      land = LADDERS[land];
      event = 'ladder';
    } else if (SNAKES[land]) {
      extra = ` · Snake! Slid ${land} → ${SNAKES[land]}`;
      land = SNAKES[land];
      event = 'snake';
    }
    nextPos[player] = land;
    return {
      nextPos,
      won: land === 100,
      event,
      note: `${label} rolled ${roll} → ${raw}${extra}`,
    };
  };

  const animateDiceThen = (finalRoll: number, done: () => void) => {
    setRolling(true);
    let ticks = 0;
    const iv = window.setInterval(() => {
      ticks += 1;
      setDice(1 + Math.floor(Math.random() * 6));
      if (ticks >= 5) {
        window.clearInterval(iv);
        setDice(finalRoll);
        setRolling(false);
        done();
      }
    }, 55);
  };

  const handleRoll = () => {
    if (winner !== null || rolling) return;
    if (mode === 'ai' && turn === 1) return;

    const roll = 1 + Math.floor(Math.random() * 6);
    nexusAudio.playCourtBounce();
    animateDiceThen(roll, () => {
      const { nextPos, won, note, event } = applyRoll(turn, roll, positions);
      setPositions(nextPos);
      setLastOutcome(note);
      setLog((prev) => [note, ...prev].slice(0, 14));
      if (event === 'ladder') nexusAudio.playScoreChime(false);
      else if (event === 'snake') nexusAudio.playFault();

      if (won) {
        setWinner(turn);
        nexusAudio.playCrowdCheer();
        if (!reported) {
          setReported(true);
          onResult(turn === 0 ? 'win' : mode === 'ai' ? 'loss' : 'win');
        }
        return;
      }

      const nextPlayer: 0 | 1 = roll === 6 ? turn : turn === 0 ? 1 : 0;
      setTurn(nextPlayer);

      if (mode === 'ai' && nextPlayer === 1) {
        const delay = difficulty === 'worldClass' ? 500 : 720;
        window.setTimeout(() => {
          const aiRoll = 1 + Math.floor(Math.random() * 6);
          nexusAudio.playCourtBounce();
          animateDiceThen(aiRoll, () => {
            setPositions((prevPos) => {
              const res = applyRoll(1, aiRoll, prevPos);
              setLastOutcome(res.note);
              setLog((prevLog) => [res.note, ...prevLog].slice(0, 14));
              if (res.event === 'ladder') nexusAudio.playScoreChime(false);
              else if (res.event === 'snake') nexusAudio.playFault();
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
          });
        }, delay);
      }
    });
  };

  const handleReset = () => {
    setPositions([1, 1]);
    setTurn(0);
    setDice(null);
    setRolling(false);
    setLastOutcome('Roll to start your climb!');
    setWinner(null);
    setReported(false);
    setLog(['New game! Reach square 100 exactly to win.']);
  };

  useAfkTimer(winner === null && !rolling && (mode === 'local' || turn === 0), () => {
    handleRoll();
  });

  const squares: number[] = [];
  for (let row = 9; row >= 0; row--) {
    const start = row * 10 + 1;
    const rowNums = Array.from({ length: 10 }, (_, i) => start + i);
    if (row % 2 === 1) rowNums.reverse();
    squares.push(...rowNums);
  }

  return (
    <div className="flex flex-col lg:flex-row gap-4 items-center justify-center w-full">
      {/* Real walnut-framed tabletop board with SVG ladders & coiled snakes overlay */}
      <div className="rounded-2xl p-2.5 bg-gradient-to-br from-amber-900 via-amber-950 to-stone-950 border-2 border-amber-700/80 shadow-[0_18px_40px_rgba(0,0,0,0.7)] w-full max-w-[min(80vh,680px)] mx-auto shrink-0">
        <div className="relative rounded-xl overflow-hidden aspect-square border border-amber-500/30 shadow-inner">
          <div className="grid grid-cols-10 w-full h-full select-none">
            {squares.map((num) => {
              const p1Here = positions[0] === num;
              const p2Here = positions[1] === num;
              const row = Math.floor((num - 1) / 10);
              const alt = (row + num) % 2 === 0;
              const cellBg =
                num === 100
                  ? 'bg-gradient-to-br from-amber-300 to-amber-500'
                  : num === 1
                    ? 'bg-gradient-to-br from-emerald-200 to-emerald-400'
                    : alt
                      ? 'bg-[#fef7e6]'
                      : 'bg-[#d8e8c8]';

              return (
                <div key={num} className={`relative border-[0.5px] border-stone-400/50 ${cellBg} flex items-center justify-center`}>
                  <span className={`absolute top-0.5 left-1 text-[9px] font-black leading-none ${num === 100 ? 'text-amber-950' : 'text-stone-700/80'}`}>
                    {num === 100 ? '100★' : num}
                  </span>
                  <div className="relative z-20 flex items-center gap-0.5 mt-2">
                    {p1Here && (
                      <span
                        className="w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-full border-2 border-white bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 shadow-[0_3px_5px_rgba(0,0,0,0.65)] transition-transform"
                        title="Player 1"
                      />
                    )}
                    {p2Here && (
                      <span
                        className="w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-full border-2 border-white bg-gradient-to-br from-sky-300 via-sky-500 to-blue-800 shadow-[0_3px_5px_rgba(0,0,0,0.65)] transition-transform"
                        title={mode === 'ai' ? 'AI' : 'Player 2'}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Illustrated Wooden Ladders & Coiled Snakes SVG Layer */}
          <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 w-full h-full z-10">
            {/* Ladders */}
            {Object.entries(LADDERS).map(([fromS, toS]) => {
              const [x1, y1] = squareToPercentCenter(Number(fromS));
              const [x2, y2] = squareToPercentCenter(toS);
              const dx = x2 - x1;
              const dy = y2 - y1;
              const len = Math.hypot(dx, dy);
              const nx = (-dy / len) * 1.45;
              const ny = (dx / len) * 1.45;
              const rungs = Math.max(4, Math.floor(len / 5.5));
              return (
                <g key={`lad-${fromS}`} opacity={0.9}>
                  <line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} stroke="#451a03" strokeWidth="1.2" strokeLinecap="round" />
                  <line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} stroke="#451a03" strokeWidth="1.2" strokeLinecap="round" />
                  <line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} stroke="#d97706" strokeWidth="0.65" strokeLinecap="round" />
                  <line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} stroke="#d97706" strokeWidth="0.65" strokeLinecap="round" />
                  {Array.from({ length: rungs }).map((_, i) => {
                    const t = (i + 0.5) / rungs;
                    const rx = x1 + dx * t;
                    const ry = y1 + dy * t;
                    return (
                      <line
                        key={i}
                        x1={rx + nx}
                        y1={ry + ny}
                        x2={rx - nx}
                        y2={ry - ny}
                        stroke="#b45309"
                        strokeWidth="0.7"
                        strokeLinecap="round"
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* Coiled Snakes */}
            {Object.entries(SNAKES).map(([fromS, toS], idx) => {
              const [x1, y1] = squareToPercentCenter(Number(fromS));
              const [x2, y2] = squareToPercentCenter(toS);
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;
              const sway = idx % 2 === 0 ? 7 : -7;
              const d = `M ${x1} ${y1} Q ${mx + sway} ${my - sway * 0.4}, ${mx} ${my} T ${x2} ${y2}`;
              const colorMain = idx % 2 === 0 ? '#dc2626' : '#059669';
              const colorStripe = idx % 2 === 0 ? '#fecaca' : '#a7f3d0';
              return (
                <g key={`sn-${fromS}`} opacity={0.9}>
                  <path d={d} fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="3.2" strokeLinecap="round" />
                  <path d={d} fill="none" stroke={colorMain} strokeWidth="2.3" strokeLinecap="round" />
                  <path d={d} fill="none" stroke={colorStripe} strokeWidth="0.7" strokeDasharray="1.8 2.4" strokeLinecap="round" />
                  {/* Snake head at top square */}
                  <circle cx={x1} cy={y1} r={2.2} fill={colorMain} stroke="#0f172a" strokeWidth="0.35" />
                  <circle cx={x1 - 0.7} cy={y1 - 0.5} r={0.45} fill="#ffffff" />
                  <circle cx={x1 + 0.7} cy={y1 - 0.5} r={0.45} fill="#ffffff" />
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="space-y-3">
        <div className="rounded-xl bg-slate-900 border border-slate-700 p-4 space-y-3 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Turn</div>
              <div className="text-lg font-black text-white">
                {turn === 0 ? 'Player 1 (Gold Pawn)' : mode === 'ai' ? 'AI Rival (Blue Pawn)' : 'Player 2 (Blue Pawn)'}
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <DiePipSvg value={dice} rolling={rolling} />
              <button
                type="button"
                onClick={handleRoll}
                disabled={winner !== null || rolling || (mode === 'ai' && turn === 1)}
                className="px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer"
              >
                {rolling ? 'Rolling...' : 'Roll Dice'}
              </button>
            </div>
          </div>

          <div className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-200">
            {lastOutcome}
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
