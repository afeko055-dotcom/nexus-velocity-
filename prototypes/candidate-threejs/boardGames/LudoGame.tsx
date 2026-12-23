import React, { useMemo, useRef, useState } from 'react';
import { nexusAudio } from '../audio';
import { useAfkTimer } from '../afkAutopilot';
import type { DifficultyLevel } from '../types';

type LudoColor = 'red' | 'blue' | 'yellow' | 'green';

interface DieOption {
  id: string;
  label: string;
  value: number;
  indices: number[]; // indices in remainingDice consumed by this choice
}

interface LudoState {
  // pos: -1 = base, 0..50 = steps along player's own loop, 51..55 = home stretch, 56 = finished
  tokens: Record<LudoColor, number[]>;
  turn: LudoColor;
  remainingDice: number[]; // 1 or 2 unused rolled values
  rolledDice: number[]; // full dice values from the latest roll
  lastRoll: { values: number[]; color: LudoColor; outcome: string } | null;
  phase: 'roll' | 'move';
  winner: LudoColor | null;
  consecutiveSixes: number;
  earnedBonusRoll: boolean;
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
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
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

function getMovableTokensForValue(state: LudoState, color: LudoColor, val: number): number[] {
  const list: number[] = [];
  state.tokens[color].forEach((pos, idx) => {
    if (pos === -1) {
      if (val === 6) list.push(idx);
    } else if (pos < 56 && pos + val <= 56) {
      list.push(idx);
    }
  });
  return list;
}

function getDieOptions(remainingDice: number[]): DieOption[] {
  if (remainingDice.length === 0) return [];
  if (remainingDice.length === 1) {
    return [{ id: 'd0', label: `Die (${remainingDice[0]})`, value: remainingDice[0], indices: [0] }];
  }
  const [a, b] = remainingDice;
  const opts: DieOption[] = [
    { id: 'd0', label: `Die 1 (${a})`, value: a, indices: [0] },
    { id: 'd1', label: `Die 2 (${b})`, value: b, indices: [1] },
    { id: 'both', label: `Both (${a + b})`, value: a + b, indices: [0, 1] },
  ];
  return opts;
}

function canUseOption(state: LudoState, color: LudoColor, opt: DieOption): number[] {
  if (opt.indices.length === 2) {
    // Combined move applies to an active token already on the board (cannot exit base with sum)
    const list: number[] = [];
    state.tokens[color].forEach((pos, idx) => {
      if (pos >= 0 && pos < 56 && pos + opt.value <= 56) list.push(idx);
    });
    return list;
  }
  return getMovableTokensForValue(state, color, opt.value);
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
    remainingDice: [],
    rolledDice: [],
    lastRoll: null,
    phase: 'roll',
    winner: null,
    consecutiveSixes: 0,
    earnedBonusRoll: false,
    log: ['Match started. Roll a 6 on any die to bring a token out!'],
  };
}

function nextTurn(current: LudoColor): LudoColor {
  return COLORS[(COLORS.indexOf(current) + 1) % COLORS.length];
}

function scoreMove(state: LudoState, color: LudoColor, tokenIdx: number, val: number, difficulty: DifficultyLevel): number {
  const cur = state.tokens[color][tokenIdx];
  const dest = cur === -1 ? 0 : cur + val;
  let score = dest;
  if (cur === -1) score += 32;
  if (dest === 56) score += 95;
  const gIdx = globalIndex(color, dest);
  if (gIdx !== null) {
    if (SAFE_GLOBAL_INDICES.has(gIdx)) score += 18;
    else {
      for (const opp of COLORS) {
        if (opp === color) continue;
        if (state.tokens[opp].some((op) => globalIndex(opp, op) === gIdx)) {
          score += difficulty === 'worldClass' || difficulty === 'professional' ? 80 : 42;
        }
      }
    }
  }
  if (dest > 50) score += 26;
  return score;
}

function pickBestAiMove(
  state: LudoState,
  color: LudoColor,
  difficulty: DifficultyLevel,
): { option: DieOption; tokenIdx: number } | null {
  const options = getDieOptions(state.remainingDice);
  const allMoves: { option: DieOption; tokenIdx: number; score: number }[] = [];
  for (const opt of options) {
    const tokens = canUseOption(state, color, opt);
    for (const tokenIdx of tokens) {
      allMoves.push({
        option: opt,
        tokenIdx,
        score: scoreMove(state, color, tokenIdx, opt.value, difficulty) + (opt.indices.length === 2 ? 6 : 0),
      });
    }
  }
  if (allMoves.length === 0) return null;
  if (difficulty === 'beginner') {
    const pick = allMoves[Math.floor(Math.random() * allMoves.length)];
    return { option: pick.option, tokenIdx: pick.tokenIdx };
  }
  allMoves.sort((a, b) => b.score - a.score);
  return { option: allMoves[0].option, tokenIdx: allMoves[0].tokenIdx };
}

function applyMoveWithOption(
  prev: LudoState,
  color: LudoColor,
  tokenIdx: number,
  option: DieOption,
  isAutoAi = false,
): LudoState {
  const tokens: Record<LudoColor, number[]> = {
    red: [...prev.tokens.red],
    blue: [...prev.tokens.blue],
    yellow: [...prev.tokens.yellow],
    green: [...prev.tokens.green],
  };

  const cur = tokens[color][tokenIdx];
  const dest = cur === -1 ? 0 : cur + option.value;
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
  const leftoverDice = prev.remainingDice.filter((_, idx) => !option.indices.includes(idx));
  const bonusNow = prev.earnedBonusRoll || captured || finishedToken;
  const aiTag = isAutoAi ? ' [AI Auto]' : '';

  const note = allHome
    ? `${COLOR_STYLES[color].label}${aiTag} wins the Ludo match!`
    : captured
      ? `${COLOR_STYLES[color].label}${aiTag} moved ${option.value}, captured a rival!`
      : finishedToken
        ? `${COLOR_STYLES[color].label}${aiTag} brought token ${tokenIdx + 1} home!`
        : cur === -1
          ? `${COLOR_STYLES[color].label}${aiTag} brought token ${tokenIdx + 1} onto the track.`
          : `${COLOR_STYLES[color].label}${aiTag} moved token ${tokenIdx + 1} by ${option.value}.`;

  // Check if there are remaining dice with at least one legal move
  const midState: LudoState = {
    ...prev,
    tokens,
    remainingDice: leftoverDice,
    earnedBonusRoll: bonusNow,
  };

  if (!allHome && leftoverDice.length > 0) {
    const canContinue = getDieOptions(leftoverDice).some((opt) => canUseOption(midState, color, opt).length > 0);
    if (canContinue) {
      return {
        ...midState,
        lastRoll: {
          values: prev.rolledDice,
          color,
          outcome: `Played ${option.value}. Use remaining die (${leftoverDice.join(', ')}).`,
        },
        phase: 'move',
        winner: null,
        log: [note, ...prev.log].slice(0, 14),
      };
    }
  }

  // Turn ends (or bonus roll!)
  const getsBonus = !allHome && bonusNow;
  return {
    tokens,
    turn: allHome ? color : getsBonus ? color : nextTurn(color),
    remainingDice: [],
    rolledDice: prev.rolledDice,
    lastRoll: {
      values: prev.rolledDice,
      color,
      outcome: allHome
        ? 'All tokens home — Winner!'
        : captured
          ? 'Capture! Bonus roll earned!'
          : finishedToken
            ? 'Token home! Bonus roll earned!'
            : getsBonus
              ? 'Bonus roll earned!'
              : leftoverDice.length > 0
                ? `Moved ${option.value} (no move for ${leftoverDice.join(', ')})`
                : `Moved token ${tokenIdx + 1} by ${option.value}`,
    },
    phase: 'roll',
    winner: allHome ? color : null,
    consecutiveSixes: getsBonus ? prev.consecutiveSixes : 0,
    earnedBonusRoll: false,
    log: [note, ...prev.log].slice(0, 14),
  };
}

function DieFace({
  value,
  rolling,
  active,
  dimmed,
}: {
  value: number | null;
  rolling: boolean;
  active?: boolean;
  dimmed?: boolean;
}) {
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
      className={`w-14 h-14 rounded-xl flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.45),inset_0_2px_2px_rgba(255,255,255,0.9)] border-2 transition-all duration-150 ${
        rolling ? 'rotate-12 scale-105' : ''
      } ${dimmed ? 'opacity-35 scale-90' : ''} ${
        active ? 'ring-2 ring-cyan-400 scale-105' : ''
      } ${value === 6 ? 'bg-amber-50 border-amber-400' : 'bg-white border-slate-300'}`}
    >
      {value ? (
        <svg viewBox="0 0 64 64" className="w-11 h-11" aria-label={`Die showing ${value}`}>
          {(pips[value] ?? pips[1]).map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r={6} fill={value === 6 ? '#d97706' : '#0f172a'} />
          ))}
        </svg>
      ) : (
        <span className="text-xl font-black text-slate-400">–</span>
      )}
    </div>
  );
}

export interface LudoGameProps {
  mode: 'ai' | 'local';
  difficulty: DifficultyLevel;
  onResult: (result: 'win' | 'loss' | 'draw') => void;
  boardStyle?: React.CSSProperties;
}

export const LudoGame: React.FC<LudoGameProps> = ({ mode, difficulty, onResult, boardStyle }) => {
  const [diceCount, setDiceCount] = useState<1 | 2>(2);
  const [state, setState] = useState<LudoState>(() => makeInitialState());
  const [selectedOptionId, setSelectedOptionId] = useState<string>('d0');
  const [reported, setReported] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [animDice, setAnimDice] = useState<number[] | null>(null);
  const [afkNotice, setAfkNotice] = useState(false);
  const diceCountRef = useRef<1 | 2>(2);
  diceCountRef.current = diceCount;

  const isHumanTurn = (color: LudoColor) => (mode === 'local' ? true : color === 'red');

  const dieOptions = useMemo(() => {
    if (state.phase !== 'move' || state.winner) return [];
    return getDieOptions(state.remainingDice);
  }, [state.phase, state.remainingDice, state.winner]);

  const activeOption = useMemo(() => {
    if (dieOptions.length === 0) return null;
    const found = dieOptions.find((o) => o.id === selectedOptionId && canUseOption(state, state.turn, o).length > 0);
    if (found) return found;
    return dieOptions.find((o) => canUseOption(state, state.turn, o).length > 0) ?? dieOptions[0];
  }, [dieOptions, selectedOptionId, state]);

  const movable = useMemo(() => {
    if (state.phase !== 'move' || !activeOption || state.winner) return [];
    return canUseOption(state, state.turn, activeOption);
  }, [state, activeOption]);

  const finishIfNeeded = (next: LudoState) => {
    if (next.winner && !reported) {
      setReported(true);
      onResult(mode === 'ai' ? (next.winner === 'red' ? 'win' : 'loss') : 'win');
    }
  };

  const rollValues = (count: 1 | 2): number[] =>
    Array.from({ length: count }, () => 1 + Math.floor(Math.random() * 6));

  const runAiTurns = (startState: LudoState) => {
    let cur = startState;
    const step = () => {
      if (cur.winner || isHumanTurn(cur.turn)) return;
      window.setTimeout(() => {
        const vals = rollValues(diceCountRef.current);
        const roller = cur.turn;
        const hasSix = vals.includes(6);
        const isDouble = vals.length === 2 && vals[0] === vals[1];
        const isTripleSixTrigger = vals.length === 1 ? vals[0] === 6 : vals[0] === 6 && vals[1] === 6;
        const sixCount = isTripleSixTrigger ? cur.consecutiveSixes + 1 : 0;

        if (sixCount >= 3) {
          cur = {
            ...cur,
            turn: nextTurn(roller),
            remainingDice: [],
            rolledDice: vals,
            lastRoll: { values: vals, color: roller, outcome: 'Triple 6s — turn forfeited' },
            phase: 'roll',
            consecutiveSixes: 0,
            earnedBonusRoll: false,
            log: [`${COLOR_STYLES[roller].label} rolled ${vals.join(' + ')} (triple 6s) — turn forfeited.`, ...cur.log].slice(0, 14),
          };
          setState(cur);
          if (!isHumanTurn(cur.turn)) step();
          return;
        }

        const rollState: LudoState = {
          ...cur,
          remainingDice: vals,
          rolledDice: vals,
          phase: 'move',
          consecutiveSixes: sixCount,
          earnedBonusRoll: hasSix || isDouble,
        };

        // Play all usable dice in this turn for the AI
        let iterState = rollState;
        let movedAny = false;
        while (iterState.remainingDice.length > 0 && !iterState.winner) {
          const pick = pickBestAiMove(iterState, roller, difficulty);
          if (!pick) break;
          movedAny = true;
          iterState = applyMoveWithOption(iterState, roller, pick.tokenIdx, pick.option, false);
          if (iterState.phase === 'roll') break;
        }

        if (!movedAny) {
          cur = {
            ...cur,
            turn: hasSix || isDouble ? roller : nextTurn(roller),
            remainingDice: [],
            rolledDice: vals,
            lastRoll: { values: vals, color: roller, outcome: 'No legal moves — need a 6 to exit base' },
            phase: 'roll',
            consecutiveSixes: hasSix || isDouble ? sixCount : 0,
            earnedBonusRoll: false,
            log: [`${COLOR_STYLES[roller].label} rolled ${vals.join(' + ')} — no legal moves.`, ...cur.log].slice(0, 14),
          };
        } else {
          cur = iterState;
        }

        setState(cur);
        finishIfNeeded(cur);
        if (!cur.winner && !isHumanTurn(cur.turn)) step();
      }, 720);
    };
    step();
  };

  const executeRoll = (autoAi = false) => {
    if (state.winner || rolling || state.phase !== 'roll') return;
    if (!autoAi && !isHumanTurn(state.turn)) return;
    const vals = rollValues(diceCount);
    const roller = state.turn;
    setRolling(true);
    nexusAudio.playCourtBounce();
    let ticks = 0;
    const iv = window.setInterval(() => {
      ticks += 1;
      setAnimDice(rollValues(diceCount));
      if (ticks >= 5) {
        window.clearInterval(iv);
        setAnimDice(null);
        setRolling(false);

        const hasSix = vals.includes(6);
        const isDouble = vals.length === 2 && vals[0] === vals[1];
        const isTripleSixTrigger = vals.length === 1 ? vals[0] === 6 : vals[0] === 6 && vals[1] === 6;
        const sixCount = isTripleSixTrigger ? state.consecutiveSixes + 1 : 0;
        const aiTag = autoAi ? ' [AI Auto]' : '';

        if (sixCount >= 3) {
          nexusAudio.playFault();
          const next: LudoState = {
            ...state,
            turn: nextTurn(roller),
            remainingDice: [],
            rolledDice: vals,
            lastRoll: { values: vals, color: roller, outcome: 'Three 6s in a row — turn forfeited' },
            phase: 'roll',
            consecutiveSixes: 0,
            earnedBonusRoll: false,
            log: [`${COLOR_STYLES[roller].label}${aiTag} rolled triple 6s — turn forfeited.`, ...state.log].slice(0, 14),
          };
          setState(next);
          if (mode === 'ai') runAiTurns(next);
          return;
        }

        const candidateState: LudoState = {
          ...state,
          remainingDice: vals,
          rolledDice: vals,
          phase: 'move',
          consecutiveSixes: sixCount,
          earnedBonusRoll: hasSix || isDouble,
        };

        const options = getDieOptions(vals);
        const usableOpt = options.find((opt) => canUseOption(candidateState, roller, opt).length > 0);

        if (!usableOpt) {
          const next: LudoState = {
            ...state,
            turn: hasSix || isDouble ? roller : nextTurn(roller),
            remainingDice: [],
            rolledDice: vals,
            lastRoll: {
              values: vals,
              color: roller,
              outcome: hasSix || isDouble
                ? 'Bonus roll earned (no move on track)'
                : state.tokens[roller].every((p) => p === -1)
                  ? 'Need a 6 to bring a token out'
                  : 'No movable token for this roll',
            },
            phase: 'roll',
            consecutiveSixes: hasSix || isDouble ? sixCount : 0,
            earnedBonusRoll: false,
            log: [`${COLOR_STYLES[roller].label}${aiTag} rolled ${vals.join(' + ')} — no movable tokens.`, ...state.log].slice(0, 14),
          };
          setState(next);
          if (mode === 'ai' && !isHumanTurn(next.turn)) runAiTurns(next);
          return;
        }

        if (hasSix || isDouble) nexusAudio.playScoreChime(false);
        setSelectedOptionId(usableOpt.id);

        if (autoAi) {
          // Immediately play the best valid move(s) for the AFK human
          let iter = candidateState;
          while (iter.remainingDice.length > 0 && !iter.winner && iter.phase === 'move') {
            const pick = pickBestAiMove(iter, roller, 'professional');
            if (!pick) break;
            iter = applyMoveWithOption(iter, roller, pick.tokenIdx, pick.option, true);
          }
          setState(iter);
          finishIfNeeded(iter);
          if (mode === 'ai' && !iter.winner && !isHumanTurn(iter.turn)) runAiTurns(iter);
          return;
        }

        setState({
          ...candidateState,
          lastRoll: {
            values: vals,
            color: roller,
            outcome:
              vals.length === 2
                ? `Rolled ${vals[0]} + ${vals[1]} = ${vals[0] + vals[1]}${isDouble ? ' (DOUBLES! Bonus roll)' : ''}`
                : `Select a glowing token to move ${vals[0]}`,
          },
          log: [
            `${COLOR_STYLES[roller].label} rolled ${vals.join(' + ')}${vals.length === 2 ? ` (= ${vals[0] + vals[1]})` : ''}. Choose a glowing token.`,
            ...state.log,
          ].slice(0, 14),
        });
      }
    }, 55);
  };

  const handleMoveToken = (tokenIdx: number) => {
    if (state.winner || state.phase !== 'move' || !activeOption || !movable.includes(tokenIdx)) return;
    setAfkNotice(false);
    const next = applyMoveWithOption(state, state.turn, tokenIdx, activeOption, false);
    setState(next);
    finishIfNeeded(next);
    if (next.phase === 'move') {
      const nextOpt = getDieOptions(next.remainingDice).find((o) => canUseOption(next, next.turn, o).length > 0);
      if (nextOpt) setSelectedOptionId(nextOpt.id);
    }
    if (mode === 'ai' && !next.winner && !isHumanTurn(next.turn)) {
      runAiTurns(next);
    }
  };

  const handleReset = (nextDiceCount?: 1 | 2) => {
    if (nextDiceCount) setDiceCount(nextDiceCount);
    setState(makeInitialState());
    setSelectedOptionId('d0');
    setReported(false);
    setAfkNotice(false);
  };

  // 60-second AFK AI Autoplay for human turns
  useAfkTimer(
    !state.winner && !rolling && isHumanTurn(state.turn),
    () => {
      setAfkNotice(true);
      if (state.phase === 'roll') {
        executeRoll(true);
      } else if (state.phase === 'move') {
        const pick = pickBestAiMove(state, state.turn, 'professional');
        if (pick) {
          const next = applyMoveWithOption(state, state.turn, pick.tokenIdx, pick.option, true);
          setState(next);
          finishIfNeeded(next);
          if (mode === 'ai' && !next.winner && !isHumanTurn(next.turn)) runAiTurns(next);
        }
      }
    },
  );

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

  const displayDice = animDice ?? (state.rolledDice.length > 0 ? state.rolledDice : []);
  const shownDie1 = displayDice[0] ?? null;
  const shownDie2 = diceCount === 2 ? (displayDice[1] ?? null) : null;
  const rollSum =
    displayDice.length === 2 ? displayDice[0] + displayDice[1] : displayDice.length === 1 ? displayDice[0] : null;

  return (
    <div className="flex flex-col lg:flex-row gap-4 items-center justify-center w-full h-full">
      {/* Large full-screen-ready walnut-framed glossy Ludo tabletop board */}
      <div
        className="rounded-2xl p-2.5 bg-gradient-to-br from-amber-900 via-amber-950 to-stone-950 border-2 border-amber-700/80 shadow-[0_18px_40px_rgba(0,0,0,0.7)] w-full max-w-[min(80vh,720px)] aspect-square shrink-0 transition-transform duration-300"
        style={boardStyle}
      >
        <div className="relative grid grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-[repeat(15,minmax(0,1fr))] gap-[1px] bg-stone-500/70 border border-amber-400/30 rounded-xl overflow-hidden w-full h-full select-none">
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
                  <span className="text-[11px] sm:text-xs text-amber-700 font-black leading-none">★</span>
                )}
                {r === 7 && c === 7 && occupants.length === 0 && (
                  <span className="text-[8px] font-black text-amber-300 tracking-tighter z-10">HOME</span>
                )}
                {occupants.length > 0 && (
                  <div className="relative z-20 flex flex-wrap items-center justify-center gap-[1px]">
                    {occupants.map(({ color, idx }) => {
                      const canClick =
                        state.phase === 'move' && color === state.turn && movable.includes(idx) && isHumanTurn(color);
                      return (
                        <button
                          key={`${color}-${idx}`}
                          type="button"
                          disabled={!canClick}
                          onClick={() => {
                            nexusAudio.playGolfStrike(0.45);
                            handleMoveToken(idx);
                          }}
                          className={`w-[16px] h-[16px] sm:w-[22px] sm:h-[22px] rounded-full border-2 ${COLOR_STYLES[color].dot} shadow-[0_3px_5px_rgba(0,0,0,0.6),inset_0_2px_2px_rgba(255,255,255,0.45)] ${
                            canClick ? 'ring-2 ring-white scale-125 cursor-pointer shadow-lg animate-pulse' : 'cursor-default'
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

      {/* Side Controls Panel */}
      <div className="w-full lg:w-80 space-y-3 shrink-0">
        {afkNotice && (
          <div className="rounded-lg border border-amber-400/60 bg-amber-950/75 px-3 py-1.5 text-[11px] font-bold text-amber-200">
            AI Autoplay stepped in after 1 min idle. Tap anytime to play.
          </div>
        )}

        <div className="rounded-xl bg-slate-900 border border-slate-700 p-4 space-y-3 shadow-xl">
          {/* 1-Die / 2-Dice Selector */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">Dice Mode</span>
            <div className="flex gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                data-testid="ludo-one-die-btn"
                onClick={() => handleReset(1)}
                className={`px-2.5 py-1 rounded text-[11px] font-black cursor-pointer ${
                  diceCount === 1 ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                1 Die
              </button>
              <button
                type="button"
                data-testid="ludo-two-dice-btn"
                onClick={() => handleReset(2)}
                className={`px-2.5 py-1 rounded text-[11px] font-black cursor-pointer ${
                  diceCount === 2 ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                2 Dice
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Turn</div>
              <div className={`text-lg font-black ${COLOR_STYLES[state.turn].text}`}>
                {COLOR_STYLES[state.turn].label} {mode === 'ai' && state.turn !== 'red' ? '(AI)' : ''}
              </div>
            </div>
            <button
              type="button"
              data-testid="ludo-roll-btn"
              onClick={() => {
                setAfkNotice(false);
                executeRoll(false);
              }}
              disabled={!!state.winner || rolling || state.phase !== 'roll' || !isHumanTurn(state.turn)}
              className="px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer shadow"
            >
              {rolling ? 'Rolling...' : diceCount === 2 ? 'Roll 2 Dice' : 'Roll Die'}
            </button>
          </div>

          {/* Both Dice Faces & Total */}
          <div
            data-testid="ludo-die-display"
            className="flex items-center justify-center gap-3 rounded-xl bg-slate-950/90 border border-slate-800 p-3"
          >
            <DieFace
              value={shownDie1}
              rolling={rolling}
              active={state.phase === 'move' && activeOption?.indices.includes(0)}
              dimmed={state.phase === 'move' && state.remainingDice.length === 1 && state.rolledDice.length === 2 && !state.remainingDice.includes(shownDie1 ?? -1)}
            />
            {diceCount === 2 && (
              <>
                <span className="text-lg font-black text-slate-400">+</span>
                <DieFace
                  value={shownDie2}
                  rolling={rolling}
                  active={state.phase === 'move' && activeOption?.indices.includes(1)}
                  dimmed={state.phase === 'move' && state.remainingDice.length === 1 && state.rolledDice.length === 2 && state.remainingDice[0] !== shownDie2}
                />
                {rollSum !== null && (
                  <div className="ml-1 text-center">
                    <div className="text-[10px] uppercase text-slate-400 font-bold">Total</div>
                    <div className="text-xl font-black text-amber-300 font-mono">{rollSum}</div>
                  </div>
                )}
              </>
            )}
          </div>

          {state.lastRoll && (
            <div className="rounded-lg bg-slate-950/90 border border-slate-700 px-3 py-2 text-xs">
              <span className={`font-black ${COLOR_STYLES[state.lastRoll.color].text}`}>
                {COLOR_STYLES[state.lastRoll.color].label} rolled {state.lastRoll.values.join(' + ')}
              </span>
              <span className="text-slate-300"> — {state.lastRoll.outcome}</span>
            </div>
          )}

          {/* Choose which die (or Both) to use */}
          {state.phase === 'move' && isHumanTurn(state.turn) && dieOptions.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                Choose Die to Play
              </div>
              <div className="flex flex-wrap gap-1.5">
                {dieOptions.map((opt) => {
                  const usable = canUseOption(state, state.turn, opt).length > 0;
                  const isSel = activeOption?.id === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!usable}
                      onClick={() => setSelectedOptionId(opt.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-black cursor-pointer transition ${
                        isSel
                          ? 'bg-cyan-400 text-slate-950 shadow'
                          : usable
                            ? 'bg-slate-800 text-white hover:bg-slate-700'
                            : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {movable.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleMoveToken(idx)}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Move Token {idx + 1} (+{activeOption?.value})
                  </button>
                ))}
              </div>
            </div>
          )}

          {state.winner && (
            <div className="rounded-lg bg-emerald-500/20 border border-emerald-400/50 px-3 py-2 text-sm font-bold text-emerald-200">
              {COLOR_STYLES[state.winner].label} wins! All 4 tokens reached home.
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            {COLORS.map((col) => {
              const homeCount = state.tokens[col].filter((p) => p === 56).length;
              const outCount = state.tokens[col].filter((p) => p >= 0 && p < 56).length;
              return (
                <div key={col} className="rounded-lg bg-slate-950/70 border border-slate-800 px-2.5 py-1.5 flex items-center justify-between">
                  <span className={`font-bold ${COLOR_STYLES[col].text}`}>{COLOR_STYLES[col].label}</span>
                  <span className="text-slate-300 font-semibold">{outCount} out · {homeCount}/4</span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleReset()}
            className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            New Ludo Match
          </button>
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-700 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">Move Log</div>
          <div className="space-y-1 max-h-32 overflow-y-auto text-xs text-slate-300">
            {state.log.map((line, idx) => (
              <div key={idx} className="border-b border-slate-800/70 pb-1 last:border-0">{line}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
