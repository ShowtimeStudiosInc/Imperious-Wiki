// Shard Holes: Mancala (the Kalah rules). Pick up the shards in one of your holes and sow them one by one
// around the board. Most shards in your Kindergarten (store) at the end wins.

import { shell, type Level } from './shell';

// Index 0-5 your holes (left to right), 6 your store, 7-12 computer holes (right to left on screen), 13 computer store.
type Board = number[];
const start = (): Board => [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0];

function sow(b: Board, pit: number, who: 0 | 1): { b: Board; again: boolean } {
  const n = b.slice(); let s = n[pit]; n[pit] = 0; let i = pit;
  const skip = who === 0 ? 13 : 6, store = who === 0 ? 6 : 13;
  while (s > 0) { i = (i + 1) % 14; if (i === skip) continue; n[i]++; s--; }
  const mine = who === 0 ? i >= 0 && i <= 5 : i >= 7 && i <= 12;
  if (mine && n[i] === 1 && n[12 - i] > 0) { n[store] += n[12 - i] + 1; n[i] = 0; n[12 - i] = 0; }
  // If one side is empty, the other side sweeps the rest into their store.
  const a = n.slice(0, 6).reduce((x, y) => x + y, 0), c = n.slice(7, 13).reduce((x, y) => x + y, 0);
  if (!a || !c) { for (let k = 0; k < 6; k++) { n[6] += n[k]; n[k] = 0; } for (let k = 7; k < 13; k++) { n[13] += n[k]; n[k] = 0; } }
  return { b: n, again: i === store && !!(a && c) };
}
const pits = (b: Board, who: 0 | 1) => (who === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]).filter((p) => b[p] > 0);
const done = (b: Board) => !pits(b, 0).length || !pits(b, 1).length;

function search(b: Board, who: 0 | 1, depth: number, a: number, beta: number): number {
  if (depth === 0 || done(b)) return b[13] - b[6];
  if (who === 1) { let v = -Infinity; for (const p of pits(b, 1)) { const r = sow(b, p, 1); v = Math.max(v, search(r.b, r.again ? 1 : 0, depth - 1, a, beta)); a = Math.max(a, v); if (a >= beta) break; } return v; }
  let v = Infinity; for (const p of pits(b, 0)) { const r = sow(b, p, 0); v = Math.min(v, search(r.b, r.again ? 0 : 1, depth - 1, a, beta)); beta = Math.min(beta, v); if (a >= beta) break; } return v;
}
function best(b: Board, level: Level): number {
  const depth = [1, 5, 9][level], noise = [3, 0.5, 0][level];
  let bp = pits(b, 1)[0], bv = -Infinity;
  for (const p of pits(b, 1)) { const r = sow(b, p, 1); const v = search(r.b, r.again ? 1 : 0, depth - 1, -Infinity, Infinity) + Math.random() * noise; if (v > bv) { bv = v; bp = p; } }
  return bp;
}

export function initMancala(root: HTMLElement) {
  const ui = shell(root, 'mancala');
  let b = start(), turn: 0 | 1 = 0, over = false, last = -1;
  ui.side.innerHTML = '<h3>How it works</h3><p class="hint">Tap one of your holes on the bottom row. Its shards are dropped one at a time into the holes to the right, around the board, and into your Kindergarten on the right end. If your last shard lands in your Kindergarten, you go again. If it lands in an empty hole on your side, you also take every shard in the hole across from it. When one row runs out, the game ends and the most shards wins.</p>';
  const hole = (i: number, mine: boolean) => `<button type="button" class="mc-hole ${mine ? 'mine' : ''} ${i === last ? 'last' : ''}" data-i="${i}" ${mine && b[i] && turn === 0 && !over ? '' : 'disabled'}><span class="mc-shards">${'<i></i>'.repeat(Math.min(b[i], 14))}</span><b>${b[i]}</b></button>`;
  function render() {
    ui.board.innerHTML = `<div class="mc-board">
      <div class="mc-store ai"><span>Their Kindergarten</span><b>${b[13]}</b></div>
      <div class="mc-rows"><div class="mc-row">${[12, 11, 10, 9, 8, 7].map((i) => hole(i, false)).join('')}</div><div class="mc-row">${[0, 1, 2, 3, 4, 5].map((i) => hole(i, true)).join('')}</div></div>
      <div class="mc-store you"><span>Your Kindergarten</span><b>${b[6]}</b></div></div>`;
  }
  function finish(): boolean {
    if (!done(b)) return false;
    over = true; render();
    if (b[6] > b[13]) { ui.say(`Game over, ${b[6]} to ${b[13]}. You win!`); ui.end('win'); }
    else if (b[13] > b[6]) { ui.say(`Game over, ${b[6]} to ${b[13]}. The computer wins.`); ui.end('loss'); }
    else { ui.say(`Game over, ${b[6]} to ${b[13]}. It's a draw.`); ui.end('draw'); }
    return true;
  }
  function aiTurn() {
    turn = 1; render(); ui.say('The computer is choosing a hole…');
    ui.think(() => {
      const p = best(b, ui.level()); const r = sow(b, p, 1); b = r.b; last = p;
      if (finish()) return;
      if (r.again) { ui.say('Their last shard landed in their Kindergarten, so they go again.'); aiTurn(); return; }
      turn = 0; render(); ui.say('Your move. Tap a hole on the bottom row.');
    }, 600);
  }
  ui.board.addEventListener('click', (e) => {
    const h = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (!h || over || turn !== 0) return;
    const i = Number(h.dataset.i); if (i > 5 || !b[i]) return;
    const r = sow(b, i, 0); b = r.b; last = i;
    if (finish()) return;
    if (r.again) { render(); ui.say('Your last shard landed in your Kindergarten. Go again!'); return; }
    aiTurn();
  });
  ui.onNew(() => { b = start(); turn = 0; over = false; last = -1; render(); ui.say('Your move. Tap a hole on the bottom row.'); });
  render(); ui.say('Your move. Tap a hole on the bottom row.');
}
