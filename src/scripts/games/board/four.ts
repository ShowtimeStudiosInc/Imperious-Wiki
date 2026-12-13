// Gem Drop: Connect Four. Drop gems into the columns and get four in a row before the computer does.

import { shell, type Level } from './shell';

const C = 7, R = 6;
type Grid = number[]; // 0 empty, 1 you (Ruby), 2 computer (Sapphire); index r*C+c, r=0 is the top

function drop(g: Grid, col: number, who: number): number {
  for (let r = R - 1; r >= 0; r--) if (!g[r * C + col]) { g[r * C + col] = who; return r * C + col; }
  return -1;
}
const open = (g: Grid) => [3, 2, 4, 1, 5, 0, 6].filter((c) => !g[c]);
const LINES: number[][] = (() => {
  const out: number[][] = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++)
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const cells = [0, 1, 2, 3].map((k) => [r + dr * k, c + dc * k]);
      if (cells.every(([rr, cc]) => rr >= 0 && rr < R && cc >= 0 && cc < C)) out.push(cells.map(([rr, cc]) => rr * C + cc));
    }
  return out;
})();
function winner(g: Grid): { who: number; line: number[] } | null {
  for (const l of LINES) { const v = g[l[0]]; if (v && l.every((i) => g[i] === v)) return { who: v, line: l }; }
  return null;
}
function score(g: Grid): number { // from the computer's side
  let s = 0;
  for (const l of LINES) {
    const a = l.filter((i) => g[i] === 2).length, b = l.filter((i) => g[i] === 1).length;
    if (a && !b) s += [0, 1, 6, 40][a] ?? 0;
    if (b && !a) s -= [0, 1, 7, 60][b] ?? 0;
  }
  for (let r = 0; r < R; r++) { if (g[r * C + 3] === 2) s += 3; if (g[r * C + 3] === 1) s -= 3; }
  return s;
}
function search(g: Grid, depth: number, who: number, a: number, b: number): number {
  const w = winner(g); if (w) return w.who === 2 ? 100000 + depth : -100000 - depth;
  const cols = open(g); if (!cols.length) return 0;
  if (depth === 0) return score(g);
  if (who === 2) { let v = -Infinity; for (const c of cols) { const n = g.slice(); drop(n, c, 2); v = Math.max(v, search(n, depth - 1, 1, a, b)); a = Math.max(a, v); if (a >= b) break; } return v; }
  let v = Infinity; for (const c of cols) { const n = g.slice(); drop(n, c, 1); v = Math.min(v, search(n, depth - 1, 2, a, b)); b = Math.min(b, v); if (a >= b) break; } return v;
}
function best(g: Grid, level: Level): number {
  const depth = [2, 5, 7][level], noise = [40, 4, 0][level];
  let bc = open(g)[0], bv = -Infinity;
  for (const c of open(g)) { const n = g.slice(); drop(n, c, 2); const v = search(n, depth - 1, 1, -Infinity, Infinity) + Math.random() * noise; if (v > bv) { bv = v; bc = c; } }
  return bc;
}

export function initFour(root: HTMLElement) {
  const ui = shell(root, 'four');
  let g: Grid = Array(C * R).fill(0), over = false, busy = false, last = -1, line: number[] = [];
  ui.side.innerHTML = '<h3>How it works</h3><p class="hint">Tap a column to drop a Ruby in. The Sapphires go next. First to get four in a row across, down or on a slant wins.</p>';
  function render() {
    ui.board.innerHTML = `<div class="c4-board">${Array.from({ length: C }, (_, c) => `<button type="button" class="c4-col" data-c="${c}" aria-label="Drop in column ${c + 1}">${Array.from({ length: R }, (_, r) => {
      const i = r * C + c, v = g[i];
      return `<span class="c4-cell">${v ? `<i class="c4-gem ${v === 1 ? 'r' : 's'} ${i === last ? 'new' : ''} ${line.includes(i) ? 'won' : ''}"></i>` : ''}</span>`;
    }).join('')}</button>`).join('')}</div>`;
  }
  function done(): boolean {
    const w = winner(g);
    if (w) { over = true; line = w.line; render(); if (w.who === 1) { ui.say('Four Rubies in a row. You win!'); ui.end('win'); } else { ui.say('Four Sapphires in a row. The computer wins.'); ui.end('loss'); } return true; }
    if (!open(g).length) { over = true; ui.say('The board is full. It\'s a draw.'); ui.end('draw'); return true; }
    return false;
  }
  ui.board.addEventListener('click', (e) => {
    const col = (e.target as HTMLElement).closest<HTMLElement>('[data-c]'); if (!col || over || busy) return;
    const c = Number(col.dataset.c); if (g[c]) return;
    last = drop(g, c, 1); render(); if (done()) return;
    busy = true; ui.say('The Sapphires are thinking…');
    ui.think(() => { last = drop(g, best(g, ui.level()), 2); busy = false; render(); if (!done()) ui.say('Your move.'); }, 320);
  });
  ui.onNew(() => { g = Array(C * R).fill(0); over = false; busy = false; last = -1; line = []; render(); ui.say('Your move. Tap a column to drop a Ruby.'); });
  render(); ui.say('Your move. Tap a column to drop a Ruby.');
}
