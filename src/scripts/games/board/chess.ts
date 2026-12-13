// Court Chess: normal chess rules, played as the Gempire (gold) against S.T.O.R.M. (violet).
// The computer searches a few moves ahead with alpha-beta pruning.

import { shell, type Level } from './shell';

type Color = 'w' | 'b';
type Piece = string | null; // e.g. 'wK', 'bP'
interface State { b: Piece[]; turn: Color; castle: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean }; ep: number; plies: number }
interface Move { from: number; to: number; promo?: string; ep?: boolean; castle?: 'K' | 'Q'; cap?: Piece }

// The text-style marker (\uFE0E) stops phones from drawing the pawn as a color emoji.
const GLYPH: Record<string, string> = { K: '♚\uFE0E', Q: '♛\uFE0E', R: '♜\uFE0E', B: '♝\uFE0E', N: '♞\uFE0E', P: '♟\uFE0E' };
const NAME: Record<string, string> = { K: 'Diamond', Q: 'Grand Regent', R: 'Warp Spire', B: 'Sapphire', N: 'Nephrite', P: 'Quartz' };
const VAL: Record<string, number> = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const rc = (i: number) => [i >> 3, i & 7];
const on = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

function start(): State {
  const back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const b: Piece[] = Array(64).fill(null);
  back.forEach((p, c) => { b[c] = 'b' + p; b[56 + c] = 'w' + p; b[8 + c] = 'bP'; b[48 + c] = 'wP'; });
  return { b, turn: 'w', castle: { wK: true, wQ: true, bK: true, bQ: true }, ep: -1, plies: 0 };
}

function attacked(b: Piece[], sq: number, by: Color): boolean {
  const [r, c] = rc(sq);
  const dir = by === 'w' ? 1 : -1; // a white pawn attacks upward, so it sits one row below
  for (const dc of [-1, 1]) { const rr = r + dir, cc = c + dc; if (on(rr, cc) && b[rr * 8 + cc] === by + 'P') return true; }
  for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) { const rr = r + dr, cc = c + dc; if (on(rr, cc) && b[rr * 8 + cc] === by + 'N') return true; }
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (on(rr, cc) && b[rr * 8 + cc] === by + 'K') return true; }
  const rays: Array<[number, number, string]> = [[1, 0, 'RQ'], [-1, 0, 'RQ'], [0, 1, 'RQ'], [0, -1, 'RQ'], [1, 1, 'BQ'], [1, -1, 'BQ'], [-1, 1, 'BQ'], [-1, -1, 'BQ']];
  for (const [dr, dc, kinds] of rays) {
    let rr = r + dr, cc = c + dc;
    while (on(rr, cc)) { const p = b[rr * 8 + cc]; if (p) { if (p[0] === by && kinds.includes(p[1])) return true; break; } rr += dr; cc += dc; }
  }
  return false;
}

function pseudo(s: State): Move[] {
  const out: Move[] = [], b = s.b, me = s.turn;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || p[0] !== me) continue;
    const [r, c] = rc(i), t = p[1];
    const add = (to: number, extra: Partial<Move> = {}) => out.push({ from: i, to, cap: b[to], ...extra });
    if (t === 'P') {
      const d = me === 'w' ? -1 : 1, startRow = me === 'w' ? 6 : 1, lastRow = me === 'w' ? 0 : 7;
      const one = (r + d) * 8 + c;
      if (on(r + d, c) && !b[one]) {
        add(one, r + d === lastRow ? { promo: 'Q' } : {});
        const two = (r + 2 * d) * 8 + c;
        if (r === startRow && !b[two]) add(two);
      }
      for (const dc of [-1, 1]) {
        if (!on(r + d, c + dc)) continue;
        const to = (r + d) * 8 + c + dc;
        if (b[to] && b[to]![0] !== me) add(to, r + d === lastRow ? { promo: 'Q' } : {});
        else if (to === s.ep) out.push({ from: i, to, ep: true, cap: other(me) + 'P' });
      }
    } else if (t === 'N' || t === 'K') {
      const steps = t === 'N' ? [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      for (const [dr, dc] of steps) { const rr = r + dr, cc = c + dc; if (on(rr, cc) && (!b[rr * 8 + cc] || b[rr * 8 + cc]![0] !== me)) add(rr * 8 + cc); }
      if (t === 'K') {
        const row = me === 'w' ? 7 : 0, them = other(me);
        if (i === row * 8 + 4 && !attacked(b, i, them)) {
          if (s.castle[(me + 'K') as 'wK'] && !b[row * 8 + 5] && !b[row * 8 + 6] && b[row * 8 + 7] === me + 'R' && !attacked(b, row * 8 + 5, them)) out.push({ from: i, to: row * 8 + 6, castle: 'K' });
          if (s.castle[(me + 'Q') as 'wQ'] && !b[row * 8 + 3] && !b[row * 8 + 2] && !b[row * 8 + 1] && b[row * 8] === me + 'R' && !attacked(b, row * 8 + 3, them)) out.push({ from: i, to: row * 8 + 2, castle: 'Q' });
        }
      }
    } else {
      const dirs = t === 'R' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : t === 'B' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (on(rr, cc)) { const q = b[rr * 8 + cc]; if (q) { if (q[0] !== me) add(rr * 8 + cc); break; } add(rr * 8 + cc); rr += dr; cc += dc; }
      }
    }
  }
  return out;
}

function make(s: State, m: Move): State {
  const b = s.b.slice(), p = b[m.from]!, me = s.turn;
  b[m.to] = m.promo ? me + m.promo : p; b[m.from] = null;
  if (m.ep) b[m.to + (me === 'w' ? 8 : -8)] = null;
  if (m.castle) { const row = me === 'w' ? 7 : 0; if (m.castle === 'K') { b[row * 8 + 5] = b[row * 8 + 7]; b[row * 8 + 7] = null; } else { b[row * 8 + 3] = b[row * 8]; b[row * 8] = null; } }
  const castle = { ...s.castle };
  if (p[1] === 'K') { castle[(me + 'K') as 'wK'] = false; castle[(me + 'Q') as 'wQ'] = false; }
  for (const [sq, k] of [[63, 'wK'], [56, 'wQ'], [7, 'bK'], [0, 'bQ']] as const) if (m.from === sq || m.to === sq) castle[k] = false;
  const ep = p[1] === 'P' && Math.abs(m.to - m.from) === 16 ? (m.to + m.from) / 2 : -1;
  return { b, turn: other(me), castle, ep, plies: s.plies + 1 };
}

const kingSq = (b: Piece[], c: Color) => b.indexOf(c + 'K');
const inCheck = (s: State, c: Color) => attacked(s.b, kingSq(s.b, c), other(c));
function legal(s: State): Move[] { return pseudo(s).filter((m) => { const n = make(s, m); return !attacked(n.b, kingSq(n.b, s.turn), n.turn); }); }

function evaluate(s: State): number {
  // Score from white's point of view: material, plus a small bonus for central and advanced pieces.
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.b[i]; if (!p) continue;
    const [r, c] = rc(i), center = 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5));
    let x = VAL[p[1]];
    if (p[1] === 'N' || p[1] === 'B') x += center * 8;
    if (p[1] === 'P') x += (p[0] === 'w' ? 6 - r : r - 1) * 6 + (c >= 2 && c <= 5 ? 4 : 0);
    if (p[1] === 'Q') x += center * 2;
    v += p[0] === 'w' ? x : -x;
  }
  return s.turn === 'w' ? v : -v;
}

function search(s: State, depth: number, a: number, b: number): number {
  const moves = legal(s);
  if (!moves.length) return inCheck(s, s.turn) ? -100000 - depth : 0;
  if (depth === 0) return evaluate(s);
  moves.sort((x, y) => (y.cap ? VAL[y.cap[1]] : 0) - (x.cap ? VAL[x.cap[1]] : 0));
  for (const m of moves) {
    const v = -search(make(s, m), depth - 1, -b, -a);
    if (v > a) a = v;
    if (a >= b) break;
  }
  return a;
}

function bestMove(s: State, level: Level): Move {
  const moves = legal(s);
  const depth = [1, 2, 3][level], noise = [90, 15, 0][level];
  let best = moves[0], bestV = -Infinity;
  moves.sort((x, y) => (y.cap ? VAL[y.cap[1]] : 0) - (x.cap ? VAL[x.cap[1]] : 0));
  for (const m of moves) {
    const v = -search(make(s, m), depth - 1, -Infinity, -bestV + noise) + Math.random() * noise;
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}

function onlyKings(b: Piece[]) { return b.every((p) => !p || p[1] === 'K'); }

export function initChess(root: HTMLElement) {
  const ui = shell(root, 'chess');
  let s = start(), sel = -1, targets: Move[] = [], last: Move | null = null, over = false;
  ui.side.innerHTML = `<h3>Pieces</h3><ul class="bg-legend">${'KQRBNP'.split('').map((t) => `<li><span class="ch-p w">${GLYPH[t]}</span>${NAME[t]} <i>(${({ K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' } as Record<string, string>)[t]})</i></li>`).join('')}</ul><p class="hint">You play the Gempire in gold and move first. Pawns that reach the far side become a Grand Regent.</p>`;

  function render() {
    const checkSq = inCheck(s, s.turn) ? kingSq(s.b, s.turn) : -1;
    ui.board.innerHTML = `<div class="ch-board">${s.b.map((p, i) => {
      const [r, c] = rc(i), cls = ['ch-sq', (r + c) % 2 ? 'dk' : 'lt'];
      if (i === sel) cls.push('sel');
      if (last && (i === last.from || i === last.to)) cls.push('last');
      if (i === checkSq) cls.push('check');
      const t = targets.find((m) => m.to === i);
      return `<button type="button" class="${cls.join(' ')}" data-i="${i}">${p ? `<span class="ch-p ${p[0]}">${GLYPH[p[1]]}</span>` : ''}${t ? `<i class="${t.cap ? 'cap' : 'dot'}"></i>` : ''}</button>`;
    }).join('')}</div>`;
  }
  function finish() {
    const moves = legal(s);
    if (!moves.length) {
      over = true;
      if (inCheck(s, s.turn)) { if (s.turn === 'b') { ui.say('Checkmate. The Gempire wins.'); ui.end('win'); } else { ui.say('Checkmate. S.T.O.R.M. wins this one.'); ui.end('loss'); } }
      else { ui.say('Stalemate. Nobody can move, so it\'s a draw.'); ui.end('draw'); }
      return true;
    }
    if (onlyKings(s.b) || s.plies >= 300) { over = true; ui.say('Only the Diamonds are left standing. It\'s a draw.'); ui.end('draw'); return true; }
    return false;
  }
  function aiTurn() {
    ui.say('S.T.O.R.M. is thinking…');
    ui.think(() => {
      const m = bestMove(s, ui.level());
      s = make(s, m); last = m; render();
      if (!finish()) ui.say(inCheck(s, 'w') ? 'Your Diamond is in check.' : 'Your move.');
    });
  }
  ui.board.addEventListener('click', (e) => {
    const sq = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (!sq || over || s.turn !== 'w') return;
    const i = Number(sq.dataset.i);
    const go = targets.find((m) => m.to === i);
    if (go) {
      s = make(s, go); last = go; sel = -1; targets = []; render();
      if (!finish()) aiTurn();
      return;
    }
    if (s.b[i]?.[0] === 'w') { sel = i; targets = legal(s).filter((m) => m.from === i); }
    else { sel = -1; targets = []; }
    render();
  });
  ui.onNew(() => { s = start(); sel = -1; targets = []; last = null; over = false; render(); ui.say('Your move. Tap a piece, then where it should go.'); });
  s = start(); render(); ui.say('Your move. Tap a piece, then where it should go.');
}
