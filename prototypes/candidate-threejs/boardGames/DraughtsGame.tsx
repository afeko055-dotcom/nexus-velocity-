import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { nexusAudio } from '../audio';
import { useAfkTimer } from '../afkAutopilot';
import { DifficultyLevel } from '../types';

type Color = 'r' | 'b';
interface Disc { c: Color; king: boolean }
type Board = (Disc | null)[][];
interface DMove { fr: number; fc: number; tr: number; tc: number; cap?: [number, number] }

function initDraughts(): Board {
  const b: Board = Array.from({ length: 8 }, () => Array<Disc | null>(8).fill(null));
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      if ((r + c) % 2 === 1) b[r][c] = { c: 'b', king: false };
    }
  }
  for (let r = 5; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      if ((r + c) % 2 === 1) b[r][c] = { c: 'r', king: false };
    }
  }
  return b;
}

function getMoves(b: Board, color: Color): DMove[] {
  const caps: DMove[] = [];
  const steps: DMove[] = [];
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const p = b[r][c];
      if (!p || p.c !== color) continue;
      const dirs = p.king ? [-1, 1] : color === 'r' ? [-1] : [1];
      for (const dr of dirs) {
        for (const dc of [-1, 1]) {
          const mr = r + dr; const mc = c + dc;
          if (mr >= 0 && mr < 8 && mc >= 0 && mc < 8) {
            if (!b[mr][mc]) {
              steps.push({ fr: r, fc: c, tr: mr, tc: mc });
            } else if (b[mr][mc]?.c !== color) {
              const jr = r + dr * 2; const jc = c + dc * 2;
              if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !b[jr][jc]) {
                caps.push({ fr: r, fc: c, tr: jr, tc: jc, cap: [mr, mc] });
              }
            }
          }
        }
      }
    }
  }
  return caps.length > 0 ? caps : steps; // Mandatory capture rule!
}

export function DraughtsGame({
  difficulty,
  onRecordResult,
}: {
  difficulty: DifficultyLevel;
  onRecordResult?: (won: boolean) => void;
}) {
  const [board, setBoard] = useState<Board>(initDraughts);
  const [turn, setTurn] = useState<Color>('r');
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [vsAi, setVsAi] = useState(true);
  const [status, setStatus] = useState('Red to move (mandatory jumps)');
  const [over, setOver] = useState(false);

  const legal = useMemo(() => getMoves(board, turn), [board, turn]);

  const applyAndAdvance = (m: DMove, cur: Board, curTurn: Color) => {
    const nb = cur.map((row) => row.map((p) => (p ? { ...p } : null)));
    const p = nb[m.fr][m.fc]!;
    nb[m.fr][m.fc] = null;
    if (m.cap) nb[m.cap[0]][m.cap[1]] = null;
    const promoted = (p.c === 'r' && m.tr === 0) || (p.c === 'b' && m.tr === 7);
    nb[m.tr][m.tc] = { c: p.c, king: p.king || promoted };

    // Multi-jump check
    if (m.cap) {
      const follow = getMoves(nb, curTurn).filter((fm) => fm.cap && fm.fr === m.tr && fm.fc === m.tc);
      if (follow.length > 0 && !promoted) {
        setBoard(nb);
        setSelected([m.tr, m.tc]);
        setStatus(`${curTurn === 'r' ? 'Red' : 'Black'} multi-jump!`);
        if (vsAi && curTurn === 'b') {
          window.setTimeout(() => applyAndAdvance(follow[0], nb, 'b'), 260);
        }
        return;
      }
    }

    const nextTurn: Color = curTurn === 'r' ? 'b' : 'r';
    const nextMoves = getMoves(nb, nextTurn);
    setBoard(nb);
    setSelected(null);
    setTurn(nextTurn);

    if (nextMoves.length === 0) {
      setOver(true);
      setStatus(`${curTurn === 'r' ? 'Red' : 'Black'} wins!`);
      onRecordResult?.(curTurn === 'r');
      return;
    }
    setStatus(`${nextTurn === 'r' ? 'Red' : 'Black'} to move${nextMoves[0].cap ? ' (Jump Required!)' : ''}`);

    if (vsAi && nextTurn === 'b') {
      window.setTimeout(() => {
        const aiM = getMoves(nb, 'b');
        if (aiM.length === 0) return;
        const pick =
          difficulty === 'beginner'
            ? aiM[Math.floor(Math.random() * aiM.length)]
            : aiM.sort((a, b) => (b.cap ? 10 : 0) + b.tr - ((a.cap ? 10 : 0) + a.tr))[0];
        applyAndAdvance(pick, nb, 'b');
      }, 280);
    }
  };

  const reset = () => {
    setBoard(initDraughts());
    setTurn('r');
    setSelected(null);
    setOver(false);
    setStatus('Red to move (mandatory jumps)');
  };

  const targets = useMemo(() => {
    const map = new Map<string, DMove>();
    if (!selected) return map;
    for (const m of legal) {
      if (m.fr === selected[0] && m.fc === selected[1]) map.set(`${m.tr},${m.tc}`, m);
    }
    return map;
  }, [legal, selected]);

  useAfkTimer(!over && (!vsAi || turn === 'r') && legal.length > 0, () => {
    const sorted = [...legal].sort((a, b) => (b.cap ? 10 : 0) - b.tr - ((a.cap ? 10 : 0) - a.tr));
    applyAndAdvance(sorted[0], board, turn);
  });

  return (
    <div className="flex flex-col sm:flex-row gap-4 items-start justify-center">
      <div className="rounded-2xl p-2.5 bg-gradient-to-br from-rose-950 via-stone-900 to-stone-950 border-2 border-amber-700/80 shadow-[0_14px_30px_rgba(0,0,0,0.65)] select-none">
        <div className="grid grid-cols-8 rounded-lg overflow-hidden border border-amber-500/40 shadow-inner">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const dark = (r + c) % 2 === 1;
              const tMove = targets.get(`${r},${c}`);
              const isSel = selected?.[0] === r && selected?.[1] === c;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => {
                    if (over || (vsAi && turn === 'b')) return;
                    if (tMove) {
                      nexusAudio.playGolfStrike(tMove.cap ? 0.8 : 0.42);
                      applyAndAdvance(tMove, board, turn);
                    } else if (cell && cell.c === turn) setSelected([r, c]);
                    else setSelected(null);
                  }}
                  className={`relative h-11 w-11 sm:h-16 sm:w-16 md:h-[min(9.5vh,78px)] md:w-[min(9.5vh,78px)] flex items-center justify-center transition-colors ${
                    isSel ? 'bg-amber-400' : dark ? 'bg-[#362822]' : 'bg-[#f1e1c6]'
                  }`}
                >
                  {tMove && <span className="absolute h-5 w-5 rounded-full bg-emerald-400/90 shadow-md ring-2 ring-white/60" />}
                  {cell && (
                    <span
                      className={`h-9 w-9 sm:h-12 sm:w-12 rounded-full border-2 flex items-center justify-center font-black text-base shadow-[0_4px_6px_rgba(0,0,0,0.65),inset_0_2px_3px_rgba(255,255,255,0.4)] transition-transform ${
                        cell.c === 'r'
                          ? 'border-rose-200 bg-gradient-to-br from-rose-400 via-rose-600 to-rose-900 text-amber-200'
                          : 'border-slate-500 bg-gradient-to-br from-slate-600 via-slate-900 to-black text-amber-300'
                      }`}
                    >
                      {cell.king ? '♛' : ''}
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>

      <div className="w-full sm:w-52 space-y-2 text-xs">
        <div className="rounded border border-slate-700 bg-slate-900 p-2.5 space-y-2">
          <div className="font-bold text-amber-300">{status}</div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => { setVsAi(true); reset(); }}
              className={`flex-1 rounded py-1 text-[10px] font-bold ${vsAi ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
            >
              vs AI
            </button>
            <button
              type="button"
              onClick={() => { setVsAi(false); reset(); }}
              className={`flex-1 rounded py-1 text-[10px] font-bold ${!vsAi ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
            >
              Local 2P
            </button>
            <button
              type="button"
              onClick={reset}
              className="rounded border border-slate-600 bg-slate-950 px-2 text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <p className="text-[11px] text-slate-400">
          Official Draughts rules: mandatory diagonal captures, multi-jump chains, and king promotion on the far rank.
        </p>
      </div>
    </div>
  );
}
