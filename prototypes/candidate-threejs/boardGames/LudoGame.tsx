import React, { useMemo, useState } from 'react';
import { nexusAudio } from '../audio';
import type { DifficultyLevel } from '../types';

type LudoColor = 'red' | 'blue' | 'yellow' | 'green';

interface LudoState {
  // pos: -1 = base, 0..50 = steps along player's own loop, 51..55 = home stretch, 56 = finished
  tokens: Record<LudoColor, number[]>;
  turn: LudoColor;
  dice: number | null;
  lastRoll: { value: number; color: LudoColor; outcome: string } | null;
  phase: 'roll' | 'move';
  winner: LudoColor | null;
  consecutiveSixes: number;
  log: string[];
}

const COLORS: LudoColor[] = ['red', 'blue', 'yellow', 'green'];
const COLOR_START: Record<LudoColor, number> = { red: 0, blue: 13, yellow: 26, green: 39 };
const SAFE_GLOBAL_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const COLOR_STYLES: Record<LudoColor, { label: string; bg: string; ring: string; cell: string; dot: string; text: string }> = {
  red: { label: 'Red', bg: 'bg-rose-600', ring: 'ring-rose-300', cell: 'bg-rose-500/25', dot: 'bg-rose-500 border-rose-200', text: 'text-rose-300' },
  blue: { label: 'Blue', bg: 'bg-sky-600', ring: 'ring-sky-300', cell: 'bg-sky-500/25', dot: 'bg-sky-500 border-sky-200', text: 'text-sky-300' },
  yellow: { label: 'Yellow', bg: 'bg-amber-500', ring: 'ring-amber-200', cell: 'bg-amber-500/25', dot: 'bg-amber-400 border-amber-100', text: 'text-amber-300' },
  green: { label: 'Green', bg: 'bg-emerald-600', ring: 'ring-emerald-300', cell: 'bg-emerald-500/25', dot: 'bg-emerald-500 border-emerald-200', text: 'text-emerald-300' },
};

// Standard 52-square perimeter coordinates on a 15x15 Ludo grid (row, col)
const TRACK_COORDS: [number, number][] = [
  // Red start (0) heading right -> up -> right
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  // Blue side (13)
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  // Yellow side (26)
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  // Green side (39)
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
];

const HOME_LANES: Record<LudoColor, [number, number][]> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  blue: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  green: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

const BASE_SLOTS: Record<LudoColor, [number, number][]> = {
  red: [[2, 2], [2, 3], [3, 2], [3, 3]],
  blue: [[2, 11], [2, 12], [3, 11], [3, 12]],
  yellow: [[11, 11], [11, 12], [12, 11], [12, 12]],
  green: [[11, 2], [11, 3], [12, 2], [12, 3]],
};

function globalIndex(color: LudoColor, pos: number): number | null {
  if (pos < 0 || pos > 50) return null;
  return (COLOR_START[color] + pos) % 52;
}

function getMovableTokens(state: LudoState, color: LudoColor, dice: number): number[] {
  const list: number[] = [];
  state.tokens[color].forEach((pos, idx) => {
    if (pos === -1) {
      if (dice === 6) list.push(idx);
    } else if (pos < 56 && pos + dice <= 56) {
      list.push(idx);
    }
  });
  return list;
}

function makeInitialState(): LudoState {
  return {
    tokens: {
      red: [-1, -1, -1, -1],
      blue: [-1, -1, -1, -1],
      yellow: [-1, -1, -1, -1],
      green: [-1, -1, -1, -1],
    },
    turn: 'red',
    dice: null,
    lastRoll: null,
    phase: 'roll',
    winner: null,
    consecutiveSixes: 0,
    log: ['Match started. Roll a 6 to bring a token out.'],
  };
}

function nextTurn(current: LudoColor): LudoColor {
  return COLORS[(COLORS.indexOf(current) + 1) % COLORS.length];
}

function applyTokenMove(prev: LudoState, color: LudoColor, tokenIdx: number, dice: number): { next: LudoState; captured: boolean; finishedToken: boolean } {
  const tokens: Record<LudoColor, number[]> = {
    red: [...prev.tokens.red],
    blue: [...prev.tokens.blue],
    yellow: [...prev.tokens.yellow],
    green: [...prev.tokens.green],
  };

  const cur = tokens[color][tokenIdx];
  const dest = cur === -1 ? 0 : cur + dice;
  tokens[color][tokenIdx] = dest;

  let captured = false;
  const gIdx = globalIndex(color, dest);
  if (gIdx !== null && !SAFE_GLOBAL_INDICES.has(gIdx)) {
    for (const opp of COLORS) {
      if (opp === color) continue;
      tokens[opp] = tokens[opp].map((oppPos) => {
        const oppG = globalIndex(opp, oppPos);
        if (oppG === gIdx) {
          captured = true;
          return -1;
        }
        return oppPos;
      });
    }
  }

  const finishedToken = dest === 56;
  const allHome = tokens[color].every((p) => p === 56);
  const bonusTurn = !allHome && (dice === 6 || captured || finishedToken);
  const note = allHome
    ? `${COLOR_STYLES[color].label} wins the Ludo match!`
    : captured
      ? `${COLOR_STYLES[color].label} rolled ${dice}, captured a rival & gets a bonus roll!`
      : finishedToken
        ? `${COLOR_STYLES[color].label} rolled ${dice} & brought token ${tokenIdx + 1} home!`
        : cur === -1
          ? `${COLOR_STYLES[color].label} brought token ${tokenIdx + 1} onto the track.`
          : `${COLOR_STYLES[color].label} rolled ${dice} and moved token ${tokenIdx + 1}.`;

  return {
    captured,
    finishedToken,
    next: {
      tokens,
      turn: allHome ? color : bonusTurn ? color : nextTurn(color),
      dice: null,
      lastRoll: {
        value: dice,
        color,
        outcome: allHome
          ? 'All tokens home — Winner!'
          : captured
            ? 'Captured a rival! Bonus roll!'
            : finishedToken
              ? 'Token home! Bonus roll!'
              : dice === 6
                ? 'Bonus roll earned!'
                : `Moved token ${tokenIdx + 1}`,
      },
      phase: 'roll',
      winner: allHome ? color : null,
      consecutiveSixes: bonusTurn && dice === 6 ? prev.consecutiveSixes : 0,
      log: [note, ...prev.log].slice(0, 12),
    },
  };
}

function chooseAiToken(state: LudoState, color: LudoColor, dice: number, difficulty: DifficultyLevel): number {
  const candidates = getMovableTokens(state, color, dice);
  if (candidates.length === 1) return candidates[0];
  if (difficulty === 'beginner') {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  let best = candidates[0];
  let bestScore = -1e9;
  for (const idx of candidates) {
    const cur = state.tokens[color][idx];
    const dest = cur === -1 ? 0 : cur + dice;
    let score = dest;
    if (cur === -1) score += 28;
    if (dest === 56) score += 90;
    const gIdx = globalIndex(color, dest);
    if (gIdx !== null) {
      if (SAFE_GLOBAL_INDICES.has(gIdx)) score += 16;
      else {
        for (const opp of COLORS) {
          if (opp === color) continue;
          if (state.tokens[opp].some((op) => globalIndex(opp, op) === gIdx)) {
            score += difficulty === 'worldClass' || difficulty === 'professional' ? 75 : 40;
          }
        }
      }
    }
    if (dest > 50) score += 24;
    if (score > bestScore) {
      bestScore = score;
      best = idx;
    }
  }
  return best;
}

export interface LudoGameProps {
  mode: 'ai' | 'local';
  difficulty: DifficultyLevel;
  onResult: (result: 'win' | 'loss' | 'draw') => void;
}

export const LudoGame: React.FC<LudoGameProps> = ({ mode, difficulty, onResult }) => {
  const [state, setState] = useState<LudoState>(() => makeInitialState());
  const [reported, setReported] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [animDie, setAnimDie] = useState<number | null>(null);

  const isHumanTurn = (color: LudoColor) => (mode === 'local' ? true : color === 'red');

  const movable = useMemo(() => {
    if (state.phase !== 'move' || state.dice === null || state.winner) return [];
    return getMovableTokens(state, state.turn, state.dice);
  }, [state]);

  const finishIfNeeded = (next: LudoState) => {
    if (next.winner && !reported) {
      setReported(true);
      onResult(mode === 'ai' ? (next.winner === 'red' ? 'win' : 'loss') : 'win');
    }
  };

  const runAiTurns = (startState: LudoState) => {
    let cur = startState;
    const step = () => {
      if (cur.winner || isHumanTurn(cur.turn)) return;
      window.setTimeout(() => {
        const dice = 1 + Math.floor(Math.random() * 6);
        const roller = cur.turn;
        const sixCount = dice === 6 ? cur.consecutiveSixes + 1 : 0;
        if (sixCount >= 3) {
          cur = {
            ...cur,
            turn: nextTurn(roller),
            dice: null,
            lastRoll: { value: dice, color: roller, outcome: 'Three 6s — turn forfeited' },
            phase: 'roll',
            consecutiveSixes: 0,
            log: [`${COLOR_STYLES[roller].label} rolled three 6s — turn forfeited.`, ...cur.log].slice(0, 12),
          };
          setState(cur);
          if (!isHumanTurn(cur.turn)) step();
          return;
        }
        const canMove = getMovableTokens(cur, roller, dice);
        if (canMove.length === 0) {
          cur = {
            ...cur,
            turn: dice === 6 ? roller : nextTurn(roller),
            dice: null,
            lastRoll: { value: dice, color: roller, outcome: 'Need a 6 to leave base' },
            phase: 'roll',
            consecutiveSixes: dice === 6 ? sixCount : 0,
            log: [`${COLOR_STYLES[roller].label} rolled ${dice} — no legal moves.`, ...cur.log].slice(0, 12),
          };
          setState(cur);
          if (!isHumanTurn(cur.turn)) step();
          return;
        }
        const pick = chooseAiToken(cur, roller, dice, difficulty);
        const { next } = applyTokenMove({ ...cur, consecutiveSixes: sixCount }, roller, pick, dice);
        cur = next;
        setState(cur);
        finishIfNeeded(cur);
        if (!cur.winner && !isHumanTurn(cur.turn)) step();
      }, 760);
    };
    step();
  };

  const handleRoll = () => {
    if (state.winner || rolling || state.phase !== 'roll' || !isHumanTurn(state.turn)) return;
    const dice = 1 + Math.floor(Math.random() * 6);
    const roller = state.turn;
    setRolling(true);
    nexusAudio.playCourtBounce();
    let ticks = 0;
    const iv = window.setInterval(() => {
      ticks += 1;
      setAnimDie(1 + Math.floor(Math.random() * 6));
      if (ticks >= 5) {
        window.clearInterval(iv);
        setAnimDie(null);
        setRolling(false);
        const sixCount = dice === 6 ? state.consecutiveSixes + 1 : 0;
        if (sixCount >= 3) {
          nexusAudio.playFault();
          const next: LudoState = {
            ...state,
            turn: nextTurn(roller),
            dice: null,
            lastRoll: { value: dice, color: roller, outcome: 'Three 6s — turn forfeited' },
            phase: 'roll',
            consecutiveSixes: 0,
            log: [`${COLOR_STYLES[roller].label} rolled three 6s — turn forfeited.`, ...state.log].slice(0, 12),
          };
          setState(next);
          if (mode === 'ai') runAiTurns(next);
          return;
        }

        const canMove = getMovableTokens(state, roller, dice);
        if (canMove.length === 0) {
          const next: LudoState = {
            ...state,
            turn: dice === 6 ? roller : nextTurn(roller),
            dice: null,
            lastRoll: {
              value: dice,
              color: roller,
              outcome: state.tokens[roller].every((p) => p === -1)
                ? 'Need a 6 to bring a token out'
                : 'No movable token for this roll',
            },
            phase: 'roll',
            consecutiveSixes: dice === 6 ? sixCount : 0,
            log: [`${COLOR_STYLES[roller].label} rolled ${dice} — no movable tokens.`, ...state.log].slice(0, 12),
          };
          setState(next);
          if (mode === 'ai' && !isHumanTurn(next.turn)) runAiTurns(next);
          return;
        }

        if (dice === 6) nexusAudio.playScoreChime(false);
        setState({
          ...state,
          dice,
          lastRoll: {
            value: dice,
            color: roller,
            outcome: `Select a glowing token to move ${dice}`,
          },
          phase: 'move',
          consecutiveSixes: sixCount,
          log: [`${COLOR_STYLES[roller].label} rolled ${dice}. Select a glowing token.`, ...state.log].slice(0, 12),
        });
      }
    }, 55);
  };

  const handleMoveToken = (tokenIdx: number) => {
    if (state.winner || state.phase !== 'move' || state.dice === null || !movable.includes(tokenIdx)) return;
    const { next } = applyTokenMove(state, state.turn, tokenIdx, state.dice);
    setState(next);
    finishIfNeeded(next);
    if (mode === 'ai' && !next.winner && !isHumanTurn(next.turn)) {
      runAiTurns(next);
    }
  };

  const handleReset = () => {
    setState(makeInitialState());
    setReported(false);
  };

  // Build occupancy map per grid cell (row,col)
  const cellTokens = useMemo(() => {
    const map = new Map<string, { color: LudoColor; idx: number }[]>();
    const add = (r: number, c: number, color: LudoColor, idx: number) => {
      const key = `${r},${c}`;
      const arr = map.get(key) ?? [];
      arr.push({ color, idx });
      map.set(key, arr);
    };
    for (const color of COLORS) {
      state.tokens[color].forEach((pos, idx) => {
        if (pos === -1) {
          const [r, c] = BASE_SLOTS[color][idx];
          add(r, c, color, idx);
        } else if (pos <= 50) {
          const g = globalIndex(color, pos)!;
          const [r, c] = TRACK_COORDS[g];
          add(r, c, color, idx);
        } else if (pos <= 55) {
          const [r, c] = HOME_LANES[color][pos - 51];
          add(r, c, color, idx);
        } else {
          // Center home finish triangle
          const centerOffset: Record<LudoColor, [number, number]> = {
            red: [7, 6], blue: [6, 7], yellow: [7, 8], green: [8, 7],
          };
          const [r, c] = centerOffset[color];
          add(r, c, color, idx);
        }
      });
    }
    return map;
  }, [state.tokens]);

  const trackIndexLookup = useMemo(() => {
    const m = new Map<string, number>();
    TRACK_COORDS.forEach(([r, c], i) => m.set(`${r},${c}`, i));
    return m;
  }, []);

  const homeCellColor = useMemo(() => {
    const m = new Map<string, LudoColor>();
    for (const c of COLORS) {
      HOME_LANES[c].forEach(([r, col]) => m.set(`${r},${col}`, c));
    }
    return m;
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,480px)_1fr] gap-4 items-start">
      {/* Real walnut-framed glossy Ludo tabletop board */}
      <div className="rounded-2xl p-2.5 bg-gradient-to-br from-amber-900 via-amber-950 to-stone-950 border-2 border-amber-700/80 shadow-[0_14px_30px_rgba(0,0,0,0.65)] w-full max-w-[480px] mx-auto">
        <div className="relative grid grid-cols-[repeat(15,minmax(0,1fr))] gap-[1px] bg-stone-500/70 border border-amber-400/30 rounded-xl overflow-hidden aspect-square select-none">
          {Array.from({ length: 225 }).map((_, i) => {
            const r = Math.floor(i / 15);
            const c = i % 15;
            const key = `${r},${c}`;
            const tIdx = trackIndexLookup.get(key);
            const isSafe = tIdx !== undefined && SAFE_GLOBAL_INDICES.has(tIdx);
            const homeCol = homeCellColor.get(key);
            const inRedBase = r < 6 && c < 6;
            const inBlueBase = r < 6 && c > 8;
            const inYellowBase = r > 8 && c > 8;
            const inGreenBase = r > 8 && c < 6;
            const isCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;

            let bg = 'bg-stone-100';
            if (inRedBase) bg = 'bg-gradient-to-br from-rose-600 to-rose-800';
            else if (inBlueBase) bg = 'bg-gradient-to-br from-sky-600 to-sky-800';
            else if (inYellowBase) bg = 'bg-gradient-to-br from-amber-400 to-amber-600';
            else if (inGreenBase) bg = 'bg-gradient-to-br from-emerald-600 to-emerald-800';
            else if (isCenter) bg = 'bg-slate-900';
            else if (homeCol) bg = COLOR_STYLES[homeCol].cell;
            else if (tIdx === 0) bg = 'bg-rose-400/70';
            else if (tIdx === 13) bg = 'bg-sky-400/70';
            else if (tIdx === 26) bg = 'bg-amber-300/80';
            else if (tIdx === 39) bg = 'bg-emerald-400/70';
            else if (tIdx !== undefined) bg = 'bg-[#faf6ea]';

            const occupants = cellTokens.get(key) ?? [];
            const isPedestal =
              (r === 2 || r === 3 || r === 11 || r === 12) &&
              (c === 2 || c === 3 || c === 11 || c === 12);

            return (
              <div key={key} className={`relative flex items-center justify-center ${bg}`}>
                {isPedestal && occupants.length === 0 && (
                  <span className="w-[70%] h-[70%] rounded-full bg-white/80 shadow-inner border border-black/15" />
                )}
                {isSafe && occupants.length === 0 && (
                  <span className="text-[10px] text-amber-700 font-black leading-none">★</span>
                )}
                {r === 7 && c === 7 && occupants.length === 0 && (
                  <span className="text-[8px] font-black text-amber-300 tracking-tighter z-10">HOME</span>
                )}
                {occupants.length > 0 && (
                  <div className="relative z-20 flex flex-wrap items-center justify-center gap-[1px]">
                    {occupants.map(({ color, idx }) => {
                      const canClick = state.phase === 'move' && color === state.turn && movable.includes(idx) && isHumanTurn(color);
                      return (
                        <button
                          key={`${color}-${idx}`}
                          type="button"
                          disabled={!canClick}
                          onClick={() => {
                            nexusAudio.playGolfStrike(0.45);
                            handleMoveToken(idx);
                          }}
                          className={`w-[14px] h-[14px] sm:w-[17px] sm:h-[17px] rounded-full border-2 ${COLOR_STYLES[color].dot} shadow-[0_3px_5px_rgba(0,0,0,0.6),inset_0_2px_2px_rgba(255,255,255,0.45)] ${
                            canClick ? 'ring-2 ring-white scale-125 cursor-pointer shadow-lg' : 'cursor-default'
                          } transition-transform`}
                          title={`${COLOR_STYLES[color].label} token ${idx + 1}`}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <div className="rounded-xl bg-slate-900 border border-slate-700 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Turn</div>
              <div className={`text-lg font-black ${COLOR_STYLES[state.turn].text}`}>
                {COLOR_STYLES[state.turn].label} {mode === 'ai' && state.turn !== 'red' ? '(AI)' : ''}
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <div
                data-testid="ludo-die-display"
                className={`w-14 h-14 rounded-xl flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.45),inset_0_2px_2px_rgba(255,255,255,0.9)] border-2 transition-transform duration-150 ${
                  rolling ? 'rotate-12 scale-105' : ''
                } ${
                  (animDie ?? state.dice ?? state.lastRoll?.value) === 6
                    ? 'bg-amber-50 border-amber-400'
                    : 'bg-white border-slate-300'
                }`}
                title={state.lastRoll ? `${COLOR_STYLES[state.lastRoll.color].label} rolled ${state.lastRoll.value}` : 'Roll the die'}
              >
                {(animDie ?? state.dice ?? state.lastRoll?.value) ? (
                  <svg viewBox="0 0 64 64" className="w-11 h-11" aria-label={`Die showing ${animDie ?? state.dice ?? state.lastRoll?.value}`}>
                    {(() => {
                      const val = animDie ?? state.dice ?? state.lastRoll?.value ?? 1;
                      const pips: Record<number, [number, number][]> = {
                        1: [[32, 32]],
                        2: [[18, 18], [46, 46]],
                        3: [[18, 18], [32, 32], [46, 46]],
                        4: [[18, 18], [46, 18], [18, 46], [46, 46]],
                        5: [[18, 18], [46, 18], [32, 32], [18, 46], [46, 46]],
                        6: [[18, 16], [46, 16], [18, 32], [46, 32], [18, 48], [46, 48]],
                      };
                      return (pips[val] ?? pips[1]).map(([cx, cy], idx) => (
                        <circle key={idx} cx={cx} cy={cy} r={6} fill={val === 6 ? '#d97706' : '#0f172a'} />
                      ));
                    })()}
                  </svg>
                ) : (
                  <span className="text-xl font-black text-slate-400">–</span>
                )}
              </div>
              <button
                type="button"
                onClick={handleRoll}
                disabled={!!state.winner || rolling || state.phase !== 'roll' || !isHumanTurn(state.turn)}
                className="px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer"
              >
                {rolling ? 'Rolling...' : 'Roll Dice'}
              </button>
            </div>
          </div>

          {state.lastRoll && (
            <div className="rounded-lg bg-slate-950/90 border border-slate-700 px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div>
                <span className={`font-black ${COLOR_STYLES[state.lastRoll.color].text}`}>
                  {COLOR_STYLES[state.lastRoll.color].label} rolled {state.lastRoll.value}
                </span>
                <span className="text-slate-300"> — {state.lastRoll.outcome}</span>
              </div>
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-sm font-black text-amber-300">
                {state.lastRoll.value}
              </span>
            </div>
          )}

          {state.winner && (
            <div className="rounded-lg bg-emerald-500/20 border border-emerald-400/50 px-3 py-2 text-sm font-bold text-emerald-200">
              {COLOR_STYLES[state.winner].label} wins! All 4 tokens reached home.
            </div>
          )}

          {state.phase === 'move' && isHumanTurn(state.turn) && (
            <div className="flex flex-wrap gap-2">
              {movable.map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleMoveToken(idx)}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  Move Token {idx + 1}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 text-xs">
            {COLORS.map((col) => {
              const homeCount = state.tokens[col].filter((p) => p === 56).length;
              const outCount = state.tokens[col].filter((p) => p >= 0 && p < 56).length;
              return (
                <div key={col} className="rounded-lg bg-slate-950/70 border border-slate-800 px-2.5 py-1.5 flex items-center justify-between">
                  <span className={`font-bold ${COLOR_STYLES[col].text}`}>{COLOR_STYLES[col].label}</span>
                  <span className="text-slate-300 font-semibold">{outCount} active · {homeCount}/4 home</span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            New Ludo Match
          </button>
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-700 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">Move Log</div>
          <div className="space-y-1 max-h-40 overflow-y-auto text-xs text-slate-300">
            {state.log.map((line, idx) => (
              <div key={idx} className="border-b border-slate-800/70 pb-1 last:border-0">{line}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
