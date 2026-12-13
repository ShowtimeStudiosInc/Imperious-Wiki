// Fleet Hunt: Battleship with ships from the wiki's Ships page. Both fleets hide on a 10 by 10 grid of space,
// and you take turns firing at a square. First to sink the whole other fleet wins.

import { shell, type Level } from './shell';

const N = 10;
const SHIPS = [
  { name: 'War Carrier', len: 5 }, { name: 'Warden Ship', len: 4 }, { name: 'Infiltrator Major', len: 3 },
  { name: 'Bounty Skiff', len: 3 }, { name: 'Courier Needle', len: 2 },
];
interface Fleet { cells: number[][]; grid: number[] } // grid: -1 empty, else ship index
type Shots = number[]; // 0 unknown, 1 miss, 2 hit, 3 sunk

function place(): Fleet {
  for (;;) {
    const grid = Array(N * N).fill(-1), cells: number[][] = []; let ok = true;
    for (let s = 0; s < SHIPS.length && ok; s++) {
      let placed = false;
      for (let t = 0; t < 200 && !placed; t++) {
        const h = Math.random() < 0.5, len = SHIPS[s].len;
        const r = Math.floor(Math.random() * (h ? N : N - len + 1)), c = Math.floor(Math.random() * (h ? N - len + 1 : N));
        const sq = Array.from({ length: len }, (_, k) => (h ? r * N + c + k : (r + k) * N + c));
        if (sq.every((i) => grid[i] === -1)) { sq.forEach((i) => (grid[i] = s)); cells.push(sq); placed = true; }
      }
      if (!placed) ok = false;
    }
    if (ok) return { cells, grid };
  }
}
const sunk = (f: Fleet, shots: Shots, s: number) => f.cells[s].every((i) => shots[i] >= 2);
const allSunk = (f: Fleet, shots: Shots) => f.cells.every((_, s) => sunk(f, shots, s));

/** Where the computer fires next. */
function aim(shots: Shots, level: Level, fleet: Fleet): number {
  const unknown = shots.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (level === 0) return unknown[Math.floor(Math.random() * unknown.length)];
  const nbrs = (i: number) => [i - N, i + N, i % N ? i - 1 : -1, i % N < N - 1 ? i + 1 : -1].filter((j) => j >= 0 && j < N * N);
  const hits = shots.map((v, i) => (v === 2 ? i : -1)).filter((i) => i >= 0);
  if (level === 1) {
    for (const h of hits) { const n = nbrs(h).filter((j) => shots[j] === 0); if (n.length) return n[Math.floor(Math.random() * n.length)]; }
    const even = unknown.filter((i) => ((i / N | 0) + (i % N)) % 2 === 0);
    const pool = even.length ? even : unknown; return pool[Math.floor(Math.random() * pool.length)];
  }
  // Hard: count every way each ship still afloat could fit, and fire where ships are most likely to be.
  const alive = SHIPS.map((s, k) => (fleet.cells[k].every((i) => shots[i] === 3) ? 0 : s.len)).filter(Boolean);
  const heat = Array(N * N).fill(0);
  for (const len of alive) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const h of [true, false]) {
    if (h ? c + len > N : r + len > N) continue;
    const sq = Array.from({ length: len }, (_, k) => (h ? r * N + c + k : (r + k) * N + c));
    if (sq.some((i) => shots[i] === 1 || shots[i] === 3)) continue;
    const hitCount = sq.filter((i) => shots[i] === 2).length;
    for (const i of sq) if (shots[i] === 0) heat[i] += 1 + hitCount * 12;
  }
  let best = unknown[0]; for (const i of unknown) if (heat[i] > heat[best]) best = i;
  return best;
}

export function initFleet(root: HTMLElement) {
  const ui = shell(root, 'fleet');
  let mine = place(), theirs = place(), myShots: Shots = [], theirShots: Shots = [], over = false, busy = false, started = false;
  function reset() { mine = place(); theirs = place(); myShots = Array(N * N).fill(0); theirShots = Array(N * N).fill(0); over = false; busy = false; started = false; }
  reset();
  function grid(f: Fleet, shots: Shots, showShips: boolean, clickable: boolean) {
    return `<div class="fl-grid ${clickable ? 'enemy' : ''}">${shots.map((v, i) => {
      const ship = f.grid[i], cls = ['fl-sq', v === 1 ? 'miss' : v === 2 ? 'hit' : v === 3 ? 'sunk' : '', showShips && ship >= 0 ? 'ship' : ''].join(' ');
      return `<button type="button" class="${cls}" ${clickable ? `data-i="${i}"` : 'tabindex="-1"'} ${clickable && v === 0 && !over && !busy ? '' : 'disabled'}></button>`;
    }).join('')}</div>`;
  }
  function list(f: Fleet, shots: Shots) { return SHIPS.map((s, k) => `<li class="${sunk(f, shots, k) ? 'down' : ''}">${s.name} <i>${s.len}</i></li>`).join(''); }
  function render() {
    ui.board.innerHTML = `<div class="fl-wrap"><div><h4>Their space</h4>${grid(theirs, myShots, over, true)}</div><div><h4>Your fleet</h4>${grid(mine, theirShots, true, false)}</div></div>`;
    ui.side.innerHTML = `<h3>Their fleet</h3><ul class="fl-list">${list(theirs, myShots)}</ul><h3>Your fleet</h3><ul class="fl-list">${list(mine, theirShots)}</ul>${started ? '' : '<button type="button" class="bg-btn" data-shuffle>Shuffle my fleet</button>'}<p class="hint">Tap a square in their space to fire. A gold mark is a hit, a gray dot is a miss. Sunk ships turn red.</p>`;
  }
  const markSunk = (f: Fleet, shots: Shots, i: number) => { const s = f.grid[i]; if (s >= 0 && sunk(f, shots, s)) { f.cells[s].forEach((j) => (shots[j] = 3)); return SHIPS[s].name; } return ''; };
  ui.side.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-shuffle]') && !started) { mine = place(); render(); } });
  ui.board.addEventListener('click', (e) => {
    const sq = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (!sq || over || busy) return;
    const i = Number(sq.dataset.i); if (myShots[i]) return;
    started = true;
    myShots[i] = theirs.grid[i] >= 0 ? 2 : 1;
    const down = myShots[i] === 2 ? markSunk(theirs, myShots, i) : '';
    if (allSunk(theirs, myShots)) { over = true; render(); ui.say('Their whole fleet is down. You win!'); ui.end('win'); return; }
    busy = true; render();
    ui.say(down ? `You sank their ${down}! Their turn…` : myShots[i] === 2 ? 'Hit! Their turn…' : 'Miss. Their turn…');
    ui.think(() => {
      const t = aim(theirShots, ui.level(), mine);
      theirShots[t] = mine.grid[t] >= 0 ? 2 : 1;
      const lost = theirShots[t] === 2 ? markSunk(mine, theirShots, t) : '';
      busy = false;
      if (allSunk(mine, theirShots)) { over = true; render(); ui.say('Your whole fleet is down. The computer wins.'); ui.end('loss'); return; }
      render(); ui.say(lost ? `They sank your ${lost}. Your turn.` : theirShots[t] === 2 ? 'They hit one of your ships. Your turn.' : 'They missed. Your turn.');
    }, 520);
  });
  ui.onNew(() => { reset(); render(); ui.say('Your fleet is placed. Shuffle it if you like, then fire at their space.'); });
  render(); ui.say('Your fleet is placed. Shuffle it if you like, then fire at their space.');
}
