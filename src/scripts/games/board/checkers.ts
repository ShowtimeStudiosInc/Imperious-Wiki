// Shard Checkers: normal checkers. You play the Rubies (red, moving up), the computer plays the Sapphires.
// Jumps are required, multi-jumps chain, and a piece that reaches the far row is crowned.

import { shell, type Level } from './shell';

type Cell = 0 | 1 | 2 | 3 | 4; // empty, ruby, sapphire, ruby crowned, sapphire crowned
interface Move { path: number[]; caps: number[] }
const isMine = (v: Cell, side: 1 | 2) => v !== 0 && (v === side || v === side + 2);
const isKing = (v: Cell) => v >= 3;
const on = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

function start(): Cell[] {
  const b: Cell[] = Array(64).fill(0);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) { if (r < 3) b[r * 8 + c] = 2; if (r > 4) b[r * 8 + c] = 1; }
  return b;
}
function dirs(v: Cell): number[][] { return isKing(v) ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : v === 1 ? [[-1, 1], [-1, -1]] : [[1, 1], [1, -1]]; }

function jumpsFrom(b: Cell[], i: number, v: Cell, side: 1 | 2, path: number[], caps: number[], out: Move[]) {
  const r = i >> 3, c = i & 7; let any = false;
  for (const [dr, dc] of dirs(v)) {
    const mr = r + dr, mc = c + dc, lr = r + 2 * dr, lc = c + 2 * dc;
    if (!on(lr, lc)) continue;
    const mid = mr * 8 + mc, land = lr * 8 + lc;
    if (b[mid] && !isMine(b[mid], side) && !caps.includes(mid) && b[land] === 0) {
      any = true;
      const crowned = !isKing(v) && (lr === 0 || lr === 7);
      const nb = b.slice(); nb[land] = v; nb[i] = 0;
      if (crowned) out.push({ path: [...path, land], caps: [...caps, mid] });
      else jumpsFrom(nb, land, v, side, [...path, land], [...caps, mid], out);
    }
  }
  if (!any && caps.length) out.push({ path, caps });
}
function moves(b: Cell[], side: 1 | 2): Move[] {
  const jumps: Move[] = [], steps: Move[] = [];
  for (let i = 0; i < 64; i++) {
    const v = b[i]; if (!isMine(v, side)) continue;
    jumpsFrom(b, i, v, side, [i], [], jumps);
    const r = i >> 3, c = i & 7;
    for (const [dr, dc] of dirs(v)) if (on(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === 0) steps.push({ path: [i, (r + dr) * 8 + c + dc], caps: [] });
  }
  return jumps.length ? jumps : steps;
}
function apply(b: Cell[], m: Move): Cell[] {
  const n = b.slice(), from = m.path[0], to = m.path[m.path.length - 1];
  let v = n[from]; n[from] = 0; for (const c of m.caps) n[c] = 0;
  const row = to >> 3; if (v === 1 && row === 0) v = 3; if (v === 2 && row === 7) v = 4;
  n[to] = v; return n;
}
function score(b: Cell[]): number { // from the Sapphires' side
  let s = 0;
  for (let i = 0; i < 64; i++) { const v = b[i], r = i >> 3; if (v === 2) s += 100 + r * 4; else if (v === 4) s += 170; else if (v === 1) s -= 100 + (7 - r) * 4; else if (v === 3) s -= 170; }
  return s;
}
function search(b: Cell[], side: 1 | 2, depth: number, a: number, beta: number): number {
  const ms = moves(b, side);
  if (!ms.length) return side === 2 ? -100000 : 100000;
  if (depth === 0) return score(b);
  if (side === 2) { let v = -Infinity; for (const m of ms) { v = Math.max(v, search(apply(b, m), 1, depth - 1, a, beta)); a = Math.max(a, v); if (a >= beta) break; } return v; }
  let v = Infinity; for (const m of ms) { v = Math.min(v, search(apply(b, m), 2, depth - 1, a, beta)); beta = Math.min(beta, v); if (a >= beta) break; } return v;
}
function best(b: Cell[], level: Level): Move {
  const ms = moves(b, 2), depth = [1, 4, 7][level], noise = [60, 8, 0][level];
  let bm = ms[0], bv = -Infinity;
  for (const m of ms) { const v = search(apply(b, m), 1, depth - 1, -Infinity, Infinity) + Math.random() * noise; if (v > bv) { bv = v; bm = m; } }
  return bm;
}

export function initCheckers(root: HTMLElement) {
  const ui = shell(root, 'checkers');
  let b = start(), sel = -1, opts: Move[] = [], over = false, last: number[] = [];
  ui.side.innerHTML = '<h3>How it works</h3><p class="hint">You play the Rubies and move first, up the board. Pieces move one step on the diagonal. If you can jump an enemy piece you have to, and you keep jumping while you can. Reach the far row and your piece is crowned, so it can move both ways.</p>';
  function render() {
    ui.board.innerHTML = `<div class="ck-board">${b.map((v, i) => {
      const dark = ((i >> 3) + (i & 7)) % 2 === 1;
      const target = opts.find((m) => m.path[m.path.length - 1] === i);
      const cls = ['ck-sq', dark ? 'dk' : 'lt', i === sel ? 'sel' : '', last.includes(i) ? 'last' : ''].join(' ');
      return `<button type="button" class="${cls}" data-i="${i}" ${dark ? '' : 'disabled'}>${v ? `<span class="ck-p ${v === 1 || v === 3 ? 'r' : 's'} ${isKing(v) ? 'king' : ''}"></span>` : ''}${target ? '<i class="dot"></i>' : ''}</button>`;
    }).join('')}</div>`;
  }
  const count = (side: 1 | 2) => b.filter((v) => isMine(v, side)).length;
  function check(next: 1 | 2): boolean {
    if (!moves(b, next).length) { over = true; if (next === 2) { ui.say('The Sapphires are out of moves. You win!'); ui.end('win'); } else { ui.say('You\'re out of moves. The Sapphires win.'); ui.end('loss'); } return true; }
    return false;
  }
  ui.board.addEventListener('click', (e) => {
    const sq = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (!sq || over) return;
    const i = Number(sq.dataset.i);
    const go = opts.find((m) => m.path[m.path.length - 1] === i);
    if (go) {
      b = apply(b, go); last = go.path; sel = -1; opts = []; render();
      if (check(2)) return;
      ui.say('The Sapphires are thinking…');
      ui.think(() => {
        const m = best(b, ui.level()); b = apply(b, m); last = m.path; render();
        if (!check(1)) ui.say(`Your move. Rubies ${count(1)}, Sapphires ${count(2)}.`);
      });
      return;
    }
    const all = moves(b, 1);
    if (isMine(b[i], 1)) { opts = all.filter((m) => m.path[0] === i); sel = opts.length ? i : -1; if (!opts.length && all[0]?.caps.length) ui.say('You have a jump somewhere else. Jumps are required.'); }
    else { sel = -1; opts = []; }
    render();
  });
  ui.onNew(() => { b = start(); sel = -1; opts = []; over = false; last = []; render(); ui.say('Your move. Tap a Ruby, then where it should go.'); });
  render(); ui.say('Your move. Tap a Ruby, then where it should go.');
}
