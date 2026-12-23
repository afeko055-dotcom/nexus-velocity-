import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { nexusAudio } from '../audio';
import { useAfkTimer } from '../afkAutopilot';
import { DifficultyLevel } from '../types';

type Color = 'w' | 'b';
type PieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';
interface Piece { c: Color; t: PieceType }
type Board = (Piece | null)[][];
interface Move { fr: number; fc: number; tr: number; tc: number; ep?: boolean; castle?: 'K' | 'Q'; promo?: PieceType }
interface CastleRights { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean }

const GLYPH: Record<string, string> = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};
const VAL: Record<PieceType, number> = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 100 };

function initBoard(): Board {
  const back: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const b: Board = Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null));
  for (let c = 0; c < 8; c += 1) {
    b[0][c] = { c: 'b', t: back[c] };
    b[1][c] = { c: 'b', t: 'P' };
    b[6][c] = { c: 'w', t: 'P' };
    b[7][c] = { c: 'w', t: back[c] };
  }
  return b;
}

function cloneBoard(b: Board): Board {
  return b.map((row) => row.map((p) => (p ? { ...p } : null)));
}

function inBounds(r: number, c: number) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function findKing(b: Board, color: Color): [number, number] | null {
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const p = b[r][c];
      if (p && p.c === color && p.t === 'K') return [r, c];
    }
  }
  return null;
}

function attacked(b: Board, tr: number, tc: number, byColor: Color): boolean {
  const dir = byColor === 'w' ? -1 : 1;
  // Pawns
  for (const dc of [-1, 1]) {
    const pr = tr - dir;
    const pc = tc + dc;
    if (inBounds(pr, pc)) {
      const p = b[pr][pc];
      if (p && p.c === byColor && p.t === 'P') return true;
    }
  }
  // Knights
  for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
    const r = tr + dr; const c = tc + dc;
    if (inBounds(r, c)) {
      const p = b[r][c];
      if (p && p.c === byColor && p.t === 'N') return true;
    }
  }
  // King
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (!dr && !dc) continue;
      const r = tr + dr; const c = tc + dc;
      if (inBounds(r, c)) {
        const p = b[r][c];
        if (p && p.c === byColor && p.t === 'K') return true;
      }
    }
  }
  // Sliders
  const orth = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dr, dc] of orth) {
    let r = tr + dr; let c = tc + dc;
    while (inBounds(r, c)) {
      const p = b[r][c];
      if (p) {
        if (p.c === byColor && (p.t === 'R' || p.t === 'Q')) return true;
        break;
      }
      r += dr; c += dc;
    }
  }
  const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
  for (const [dr, dc] of diag) {
    let r = tr + dr; let c = tc + dc;
    while (inBounds(r, c)) {
      const p = b[r][c];
      if (p) {
        if (p.c === byColor && (p.t === 'B' || p.t === 'Q')) return true;
        break;
      }
      r += dr; c += dc;
    }
  }
  return false;
}

function applyMove(b: Board, m: Move): Board {
  const nb = cloneBoard(b);
  const p = nb[m.fr][m.fc]!;
  nb[m.fr][m.fc] = null;
  if (m.ep) nb[m.fr][m.tc] = null;
  nb[m.tr][m.tc] = m.promo ? { c: p.c, t: m.promo } : p;
  if (m.castle === 'K') {
    nb[m.tr][5] = nb[m.tr][7];
    nb[m.tr][7] = null;
  } else if (m.castle === 'Q') {
    nb[m.tr][3] = nb[m.tr][0];
    nb[m.tr][0] = null;
  }
  return nb;
}

function legalMoves(b: Board, color: Color, rights: CastleRights, epTarget: [number, number] | null): Move[] {
  const moves: Move[] = [];
  const opp: Color = color === 'w' ? 'b' : 'w';
  const dir = color === 'w' ? -1 : 1;
  const startRow = color === 'w' ? 6 : 1;
  const promoRow = color === 'w' ? 0 : 7;

  const pushIfLegal = (m: Move) => {
    const nb = applyMove(b, m);
    const kp = findKing(nb, color);
    if (kp && !attacked(nb, kp[0], kp[1], opp)) moves.push(m);
  };

  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const p = b[r][c];
      if (!p || p.c !== color) continue;

      if (p.t === 'P') {
        const nr = r + dir;
        if (inBounds(nr, c) && !b[nr][c]) {
          if (nr === promoRow) pushIfLegal({ fr: r, fc: c, tr: nr, tc: c, promo: 'Q' });
          else pushIfLegal({ fr: r, fc: c, tr: nr, tc: c });
          if (r === startRow && !b[r + dir * 2][c]) {
            pushIfLegal({ fr: r, fc: c, tr: r + dir * 2, tc: c });
          }
        }
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const target = b[nr][nc];
          if (target && target.c === opp) {
            if (nr === promoRow) pushIfLegal({ fr: r, fc: c, tr: nr, tc: nc, promo: 'Q' });
            else pushIfLegal({ fr: r, fc: c, tr: nr, tc: nc });
          } else if (epTarget && epTarget[0] === nr && epTarget[1] === nc) {
            pushIfLegal({ fr: r, fc: c, tr: nr, tc: nc, ep: true });
          }
        }
      } else if (p.t === 'N') {
        for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
          const nr = r + dr; const nc = c + dc;
          if (inBounds(nr, nc) && b[nr][nc]?.c !== color) pushIfLegal({ fr: r, fc: c, tr: nr, tc: nc });
        }
      } else if (p.t === 'K') {
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            if (!dr && !dc) continue;
            const nr = r + dr; const nc = c + dc;
            if (inBounds(nr, nc) && b[nr][nc]?.c !== color) pushIfLegal({ fr: r, fc: c, tr: nr, tc: nc });
          }
        }
        // Castling
        const row = color === 'w' ? 7 : 0;
        if (r === row && c === 4 && !attacked(b, row, 4, opp)) {
          const canK = color === 'w' ? rights.wK : rights.bK;
          const canQ = color === 'w' ? rights.wQ : rights.bQ;
          if (canK && !b[row][5] && !b[row][6] && b[row][7]?.t === 'R' && !attacked(b, row, 5, opp) && !attacked(b, row, 6, opp)) {
            moves.push({ fr: row, fc: 4, tr: row, tc: 6, castle: 'K' });
          }
          if (canQ && !b[row][3] && !b[row][2] && !b[row][1] && b[row][0]?.t === 'R' && !attacked(b, row, 3, opp) && !attacked(b, row, 2, opp)) {
            moves.push({ fr: row, fc: 4, tr: row, tc: 2, castle: 'Q' });
          }
        }
      } else {
        const dirs =
          p.t === 'R' ? [[-1,0],[1,0],[0,-1],[0,1]]
          : p.t === 'B' ? [[-1,-1],[-1,1],[1,-1],[1,1]]
          : [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
        for (const [dr, dc] of dirs) {
          let nr = r + dr; let nc = c + dc;
          while (inBounds(nr, nc)) {
            const target = b[nr][nc];
            if (!target) pushIfLegal({ fr: r, fc: c, tr: nr, tc: nc });
            else {
              if (target.c === opp) pushIfLegal({ fr: r, fc: c, tr: nr, tc: nc });
              break;
            }
            nr += dr; nc += dc;
          }
        }
      }
    }
  }
  return moves;
}

export function ChessGame({
  difficulty,
  onRecordResult,
}: {
  difficulty: DifficultyLevel;
  onRecordResult?: (won: boolean) => void;
}) {
  const [board, setBoard] = useState<Board>(initBoard);
  const [turn, setTurn] = useState<Color>('w');
  const [rights, setRights] = useState<CastleRights>({ wK: true, wQ: true, bK: true, bQ: true });
  const [ep, setEp] = useState<[number, number] | null>(null);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [vsAi, setVsAi] = useState(true);
  const [log, setLog] = useState<string[]>([]);
  const [captured, setCaptured] = useState<{ w: string[]; b: string[] }>({ w: [], b: [] });
  const [status, setStatus] = useState<string>('White to move');
  const [gameOver, setGameOver] = useState(false);

  const moves = useMemo(() => legalMoves(board, turn, rights, ep), [board, ep, rights, turn]);

  const executeMove = (m: Move, curBoard: Board, curTurn: Color, curRights: CastleRights) => {
    const piece = curBoard[m.fr][m.fc]!;
    const target = curBoard[m.tr][m.tc] || (m.ep ? curBoard[m.fr][m.tc] : null);
    const nb = applyMove(curBoard, m);
    const nextRights = { ...curRights };
    if (piece.t === 'K') {
      if (curTurn === 'w') { nextRights.wK = false; nextRights.wQ = false; }
      else { nextRights.bK = false; nextRights.bQ = false; }
    }
    if (piece.t === 'R') {
      if (m.fr === 7 && m.fc === 0) nextRights.wQ = false;
      if (m.fr === 7 && m.fc === 7) nextRights.wK = false;
      if (m.fr === 0 && m.fc === 0) nextRights.bQ = false;
      if (m.fr === 0 && m.fc === 7) nextRights.bK = false;
    }
    const nextEp: [number, number] | null =
      piece.t === 'P' && Math.abs(m.tr - m.fr) === 2 ? [(m.fr + m.tr) / 2, m.fc] : null;
    const nextTurn: Color = curTurn === 'w' ? 'b' : 'w';
    const nextMoves = legalMoves(nb, nextTurn, nextRights, nextEp);
    const kp = findKing(nb, nextTurn);
    const inCheck = Boolean(kp && attacked(nb, kp[0], kp[1], curTurn));

    if (target) {
      setCaptured((prev) => ({
        ...prev,
        [curTurn]: [...prev[curTurn], GLYPH[target.c + target.t]],
      }));
    }
    const files = 'abcdefgh';
    const notation = `${piece.t === 'P' ? '' : piece.t}${files[m.fc]}${8 - m.fr}→${files[m.tc]}${8 - m.tr}${m.castle ? ' (O-O)' : ''}${m.promo ? '=Q' : ''}${inCheck ? '+' : ''}`;
    setLog((prev) => [notation, ...prev].slice(0, 12));
    setBoard(nb);
    setRights(nextRights);
    setEp(nextEp);
    setTurn(nextTurn);
    setSelected(null);

    if (nextMoves.length === 0) {
      setGameOver(true);
      if (inCheck) {
        setStatus(`Checkmate! ${curTurn === 'w' ? 'White' : 'Black'} wins`);
        onRecordResult?.(curTurn === 'w');
      } else {
        setStatus('Draw — Stalemate');
      }
      return;
    }
    setStatus(`${nextTurn === 'w' ? 'White' : 'Black'} to move${inCheck ? ' (CHECK!)' : ''}`);

    // AI reply when playing vs AI
    if (vsAi && nextTurn === 'b') {
      window.setTimeout(() => {
        const aiMoves = legalMoves(nb, 'b', nextRights, nextEp);
        if (aiMoves.length === 0) return;
        const scored = aiMoves.map((mv) => {
          const cap = nb[mv.tr][mv.tc];
          const centerBonus = (3.5 - Math.abs(mv.tc - 3.5)) * 0.1 + (3.5 - Math.abs(mv.tr - 3.5)) * 0.1;
          const capScore = cap ? VAL[cap.t] * 10 : 0;
          const randNoise = difficulty === 'beginner' ? Math.random() * 8 : difficulty === 'amateur' ? Math.random() * 3.5 : difficulty === 'professional' ? Math.random() * 1.2 : Math.random() * 0.35;
          return { mv, score: capScore + centerBonus + randNoise + (mv.promo ? 8 : 0) };
        });
        scored.sort((a, b) => b.score - a.score);
        executeMove(scored[0].mv, nb, 'b', nextRights);
      }, 280);
    }
  };

  const reset = () => {
    setBoard(initBoard());
    setTurn('w');
    setRights({ wK: true, wQ: true, bK: true, bQ: true });
    setEp(null);
    setSelected(null);
    setLog([]);
    setCaptured({ w: [], b: [] });
    setStatus('White to move');
    setGameOver(false);
  };

  const legalTargets = useMemo(() => {
    if (!selected) return new Map<string, Move>();
    const map = new Map<string, Move>();
    for (const m of moves) {
      if (m.fr === selected[0] && m.fc === selected[1]) map.set(`${m.tr},${m.tc}`, m);
    }
    return map;
  }, [moves, selected]);

  useAfkTimer(!gameOver && (!vsAi || turn === 'w') && moves.length > 0, () => {
    const scored = moves.map((mv) => {
      const cap = board[mv.tr][mv.tc];
      const centerBonus = (3.5 - Math.abs(mv.tc - 3.5)) * 0.1 + (3.5 - Math.abs(mv.tr - 3.5)) * 0.1;
      const capScore = cap ? VAL[cap.t] * 10 : 0;
      return { mv, score: capScore + centerBonus + (mv.promo ? 8 : 0) };
    });
    scored.sort((a, b) => b.score - a.score);
    executeMove(scored[0].mv, board, turn, rights);
  });

  return (
    <div className="flex flex-col sm:flex-row gap-4 items-start justify-center">
      <div className="rounded-2xl p-2.5 bg-gradient-to-br from-amber-900 via-stone-900 to-stone-950 border-2 border-amber-700/80 shadow-[0_14px_30px_rgba(0,0,0,0.65)] select-none">
        <div className="grid grid-cols-8 rounded-lg overflow-hidden border border-amber-500/40 shadow-inner">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const isLight = (r + c) % 2 === 0;
              const isSel = selected?.[0] === r && selected?.[1] === c;
              const targetMove = legalTargets.get(`${r},${c}`);
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => {
                    if (gameOver || (vsAi && turn === 'b')) return;
                    if (targetMove) {
                      nexusAudio.playGolfStrike(cell ? 0.8 : 0.4);
                      executeMove(targetMove, board, turn, rights);
                    } else if (cell && cell.c === turn) {
                      setSelected([r, c]);
                    } else {
                      setSelected(null);
                    }
                  }}
                  className={`relative h-11 w-11 sm:h-16 sm:w-16 md:h-[min(9.5vh,78px)] md:w-[min(9.5vh,78px)] flex items-center justify-center text-3xl sm:text-5xl leading-none transition-colors ${
                    isSel
                      ? 'bg-amber-400 text-slate-950'
                      : isLight
                        ? 'bg-[#f4ebd0] text-slate-900 hover:bg-[#efe0b9]'
                        : 'bg-[#3f6b53] text-slate-900 hover:bg-[#355c47]'
                  }`}
                >
                  {c === 0 && (
                    <span className={`absolute top-0.5 left-1 text-[8px] font-bold ${isLight ? 'text-stone-600' : 'text-emerald-100/80'}`}>
                      {8 - r}
                    </span>
                  )}
                  {r === 7 && (
                    <span className={`absolute bottom-0.5 right-1 text-[8px] font-bold ${isLight ? 'text-stone-600' : 'text-emerald-100/80'}`}>
                      {'abcdefgh'[c]}
                    </span>
                  )}
                  {targetMove && (
                    <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className={`rounded-full ${cell ? 'h-9 w-9 border-4 border-sky-400' : 'h-3.5 w-3.5 bg-sky-400/80 shadow'}`} />
                    </span>
                  )}
                  <span
                    className={`transition-transform ${
                      cell?.c === 'w'
                        ? 'text-[#ffffff] drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]'
                        : 'text-[#0f172a] drop-shadow-[0_1px_1px_rgba(255,255,255,0.28)]'
                    }`}
                  >
                    {cell ? GLYPH[cell.c + cell.t] : ''}
                  </span>
                </button>
              );
            }),
          )}
        </div>
      </div>

      <div className="w-full sm:w-52 space-y-2 text-xs">
        <div className="rounded border border-slate-700 bg-slate-900 p-2.5 space-y-1">
          <div className="font-bold text-amber-300">{status}</div>
          <div className="flex gap-1 pt-1">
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
              className="rounded border border-slate-600 bg-slate-950 px-2 text-slate-200 hover:text-white"
              title="New Game"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="rounded border border-slate-800 bg-slate-950 p-2 text-[11px] space-y-1">
          <div className="text-slate-400">Captured (W): <span className="text-white">{captured.w.join(' ') || '—'}</span></div>
          <div className="text-slate-400">Captured (B): <span className="text-white">{captured.b.join(' ') || '—'}</span></div>
        </div>
        <div className="rounded border border-slate-800 bg-slate-950 p-2 max-h-36 overflow-y-auto font-mono text-[10px] text-slate-300 space-y-0.5">
          <div className="text-slate-500">Moves</div>
          {log.length === 0 ? <div>—</div> : log.map((l, i) => <div key={i}>{l}</div>)}
        </div>
      </div>
    </div>
  );
}
