// Shine: Reversi. Place a gem so it traps the other side's gems in a line, and they turn to your color.
// You play Gold, the computer plays Violet. Most gems on the board when nobody can move wins.

import { shell, type Level } from './shell';

type Grid = number[]; // 0 empty, 1 gold (you), 2 violet (computer)
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const WEIGHT = [
  120, -20, 20, 5, 5, 20, -20, 120,
  -20, -40, -5, -5, -5, -5, -40, -20,
  20, -5, 15, 3, 3, 15, -5, 20,
  5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5,
  20, -5, 15, 3, 3, 15, -5, 20,
  -20, -40, -5, -5, -5, -5, -40, -20,
  120, -20, 20, 5, 5, 20, -20, 120,
];
function start(): Grid { const g = Array(64).fill(0); g[27] = g[36] = 2; g[28] = g[35] = 1; return g; }
function flips(g: Grid, i: number, who: number): number[] {
  if (g[i]) return [];
  const out: number[] = [], r0 = i >> 3, c0 = i & 7, them = 3 - who;
  for (const [dr, dc] of DIRS) {
    const run: number[] = []; let r = r0 + dr, c = c0 + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && g[r * 8 + c] === them) { run.push(r * 8 + c); r += dr; c += dc; }
    if (run.length && r >= 0 && r < 8 && c >= 0 && c < 8 && g[r * 8 + c] === who) out.push(...run);
  }
  return out;
}
const legal = (g: Grid, who: number) => { const m: number[] = []; for (let i = 0; i < 64; i++) if (flips(g, i, who).length) m.push(i); return m; };
function play(g: Grid, i: number, who: number): Grid { const n = g.slice(); n[i] = who; for (const f of flips(g, i, who)) n[f] = who; return n; }
const count = (g: Grid, who: number) => g.filter((v) => v === who).length;
function score(g: Grid): number {
  let s = 0; for (let i = 0; i < 64; i++) if (g[i] === 2) s += WEIGHT[i]; else if (g[i] === 1) s -= WEIGHT[i];
  return s + (legal(g, 2).length - legal(g, 1).length) * 6;
}
function search(g: Grid, who: number, depth: number, a: number, b: number): number {
  const ms = legal(g, who);
  if (depth === 0) return score(g);
  if (!ms.length) { if (!legal(g, 3 - who).length) { const d = count(g, 2) - count(g, 1); return d * 1000; } return search(g, 3 - who, depth - 1, a, b); }
  if (who === 2) { let v = -Infinity; for (const m of ms) { v = Math.max(v, search(play(g, m, 2), 1, depth - 1, a, b)); a = Math.max(a, v); if (a >= b) break; } return v; }
  let v = Infinity; for (const m of ms) { v = Math.min(v, search(play(g, m, 1), 2, depth - 1, a, b)); b = Math.min(b, v); if (a >= b) break; } return v;
}
function best(g: Grid, level: Level): number {
  const ms = legal(g, 2);
  if (level === 0) return ms.reduce((b, m) => (flips(g, m, 2).length + Math.random() * 3 > flips(g, b, 2).length ? m : b), ms[0]);
  const depth = level === 1 ? 2 : 4;
  let bm = ms[0], bv = -Infinity;
  for (const m of ms) { const v = search(play(g, m, 2), 1, depth - 1, -Infinity, Infinity); if (v > bv) { bv = v; bm = m; } }
  return bm;
}

export function initReversi(root: HTMLElement) {
  const ui = shell(root, 'reversi');
  let g = start(), over = false, busy = false, last = -1, flipped: number[] = [];
  ui.side.innerHTML = '<h3>How it works</h3><p class="hint">Place a Gold gem so a line of Violet gems sits between it and another Gold gem. Every Violet gem in that line turns Gold. If you can\'t move, your turn is skipped. When nobody can move, whoever has more gems on the board wins. Corners can never be turned, so they\'re worth fighting for.</p>';
  function render() {
    const hints = !over && !busy ? legal(g, 1) : [];
    ui.board.innerHTML = `<div class="rv-board">${g.map((v, i) => `<button type="button" class="rv-sq" data-i="${i}">${v ? `<i class="rv-gem ${v === 1 ? 'g' : 'v'} ${i === last ? 'new' : ''} ${flipped.includes(i) ? 'flip' : ''}"></i>` : hints.includes(i) ? '<b class="dot"></b>' : ''}</button>`).join('')}</div>`;
  }
  const tally = () => `Gold ${count(g, 1)}, Violet ${count(g, 2)}.`;
  function finish(): boolean {
    if (legal(g, 1).length || legal(g, 2).length) return false;
    over = true; render();
    const a = count(g, 1), b = count(g, 2);
    if (a > b) { ui.say(`Nobody can move. ${tally()} You win!`); ui.end('win'); }
    else if (b > a) { ui.say(`Nobody can move. ${tally()} The computer wins.`); ui.end('loss'); }
    else { ui.say(`Nobody can move. ${tally()} It's a draw.`); ui.end('draw'); }
    return true;
  }
  function aiTurn() {
    if (finish()) return;
    if (!legal(g, 2).length) { busy = false; ui.say(`Violet has no move and passes. ${tally()} Your move.`); render(); return; }
    busy = true; ui.say('Violet is thinking…'); render();
    ui.think(() => {
      const m = best(g, ui.level()); const f = flips(g, m, 2); g = play(g, m, 2); last = m; flipped = f; busy = false;
      if (finish()) return;
      if (!legal(g, 1).length) { ui.say('You have no move, so you pass.'); render(); aiTurn(); return; }
      render(); ui.say(`Your move. ${tally()}`);
    });
  }
  ui.board.addEventListener('click', (e) => {
    const sq = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (!sq || over || busy) return;
    const i = Number(sq.dataset.i), f = flips(g, i, 1); if (!f.length) return;
    g = play(g, i, 1); last = i; flipped = f; render(); aiTurn();
  });
  ui.onNew(() => { g = start(); over = false; busy = false; last = -1; flipped = []; render(); ui.say('Your move. The dots show where you can play.'); });
  render(); ui.say('Your move. The dots show where you can play.');
}
