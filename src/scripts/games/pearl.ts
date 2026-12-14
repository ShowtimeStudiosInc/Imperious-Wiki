// Pearl Patrol: a Pearl cleans the palace halls at night while four Quartz guards walk their rounds.
// Sweep up every speck of dust. Polish a Diamond's portrait and the guards have to stop and bow, and
// for a few seconds you can bump them back to their posts.

import { store, unlock } from './common';
import { AVATARS, CAST, drawAvatar, drawGemstone, type Avatar } from './runner/art';

const MAZE = [
  '#####################',
  '#o........#........o#',
  '#.###.###.#.###.###.#',
  '#...................#',
  '#.###.#.#####.#.###.#',
  '#.....#...#...#.....#',
  '#####.###.#.###.#####',
  '    #.#.......#.#    ',
  '#####.#.##-##.#.#####',
  '     ...#GGG#...     ',
  '#####.#.#####.#.#####',
  '    #.#.......#.#    ',
  '#####.#.#####.#.#####',
  '#.........#.........#',
  '#.###.###.#.###.###.#',
  '#o..#.....P.....#..o#',
  '###.#.#.#####.#.#.###',
  '#.....#...#...#.....#',
  '#.#######.#.#######.#',
  '#...................#',
  '#####################',
];
const COLS = 21, ROWS = MAZE.length, T = 24, HUD = 34;
const VW = COLS * T, VH = ROWS * T + HUD;
type Dir = 0 | 1 | 2 | 3; // up, left, down, right
const DX = [0, -1, 0, 1], DY = [-1, 0, 1, 0];

const base = { id: '', slug: '', blurb: '', perk: '', hearts: 3, speed: 1, float: false };
const PEARL: Avatar = { ...base, name: 'Pearl', skin: '#e6d6f4', skinShade: '#c8b6dc', hair: '#8a6ab8', hairShade: '#6a4e96', outfit: '#f4f0fa', outfitShade: '#d4cce4', trim: '#8a6ab8', boots: '#c8b6dc', gem: '#ffffff', gemShade: '#d8d0e8', gemAt: 'forehead', hairStyle: 'bob', build: 0.85 };
const GUARDS: { av: Avatar; name: string; how: 'chase' | 'ahead' | 'flank' | 'shy'; corner: [number, number] }[] = [
  { av: CAST.jasper, name: 'Jasper', how: 'chase', corner: [19, 1] },
  { av: CAST.citrine, name: 'Citrine', how: 'ahead', corner: [1, 1] },
  { av: AVATARS[0], name: 'Carnelian', how: 'flank', corner: [19, 19] },
  { av: CAST['smoky-quartz'], name: 'Smoky Quartz', how: 'shy', corner: [1, 19] },
];

interface Mover { x: number; y: number; dir: Dir; want: Dir; speed: number }
interface Guard extends Mover { i: number; state: 'home' | 'out' | 'scared' | 'poofed'; t: number }

export function initPearl(root: HTMLElement) {
  const cv = root.querySelector<HTMLCanvasElement>('#pp-canvas')!, wrap = root.querySelector<HTMLElement>('.pp-wrap')!;
  const c = cv.getContext('2d')!;
  let best = store.get<number>('pp-best', 0);

  let grid: string[][] = [], dust = 0, level = 1, score = 0, lives = 3, mode: 'title' | 'ready' | 'play' | 'dead' | 'clear' | 'over' = 'title', modeT = 0;
  let scared = 0, combo = 0, phaseT = 0, clock = 0, pops: { x: number; y: number; t: number; text: string }[] = [];
  const pearl: Mover = { x: 10, y: 15, dir: 1, want: 1, speed: 6 };
  let guards: Guard[] = [];

  const at = (x: number, y: number) => { if (y < 0 || y >= ROWS) return '#'; const xx = ((x % COLS) + COLS) % COLS; return grid[y][xx]; };
  const open = (x: number, y: number, g = false) => { const ch = at(x, y); return ch !== '#' && (g || (ch !== '-' && ch !== 'G')); };

  function newLevel(full: boolean) {
    if (full) { grid = MAZE.map((r) => [...r]); dust = grid.flat().filter((ch) => ch === '.' || ch === 'o').length; }
    Object.assign(pearl, { x: 10, y: 15, dir: 1, want: 1, speed: 6 + Math.min(2, level * 0.25) });
    guards = GUARDS.map((_, i) => ({ i, x: i === 0 ? 10 : 9 + (i - 1), y: i === 0 ? 7 : 9, dir: 0 as Dir, want: 0 as Dir, speed: 5.2 + Math.min(2.2, level * 0.3), state: i === 0 ? 'out' : 'home', t: i * 3.5 }));
    scared = 0; phaseT = 0; mode = 'ready'; modeT = 1.8;
  }
  function start() { level = 1; score = 0; lives = 3; newLevel(true); }

  // Grid movement: move along the current direction; at tile centers, turn if possible.
  function step(m: Mover, dt: number, choose: (m: Mover) => void, ghost = false) {
    let dist = m.speed * dt;
    while (dist > 0) {
      const cx = Math.round(m.x), cy = Math.round(m.y);
      const toCenter = Math.abs(m.x - cx) + Math.abs(m.y - cy);
      if (toCenter < 0.001) {
        m.x = cx; m.y = cy;
        choose(m);
        if (!open(cx + DX[m.dir], cy + DY[m.dir], ghost)) return;
        const d = Math.min(dist, 1); m.x += DX[m.dir] * d; m.y += DY[m.dir] * d; dist -= d;
      } else {
        // Reverse at any time for the player
        if (m === pearl && m.want === ((m.dir + 2) % 4)) m.dir = m.want;
        const nx = DX[m.dir] > 0 ? Math.ceil(m.x) : DX[m.dir] < 0 ? Math.floor(m.x) : m.x;
        const ny = DY[m.dir] > 0 ? Math.ceil(m.y) : DY[m.dir] < 0 ? Math.floor(m.y) : m.y;
        const left = Math.abs(nx - m.x) + Math.abs(ny - m.y);
        const d = Math.min(dist, left || 1);
        m.x += DX[m.dir] * d; m.y += DY[m.dir] * d; dist -= d;
        if (Math.abs(m.x - Math.round(m.x)) < 0.0001 && Math.abs(m.y - Math.round(m.y)) < 0.0001) { m.x = Math.round(m.x); m.y = Math.round(m.y); }
      }
      if (m.x < -0.5) m.x += COLS; if (m.x > COLS - 0.5) m.x -= COLS;
    }
  }

  function guardTarget(g: Guard): [number, number] {
    const def = GUARDS[g.i];
    const chase = Math.floor(phaseT / 1) % 27 >= 7; // 7s scatter, 20s chase
    if (!chase) return def.corner;
    const px = Math.round(pearl.x), py = Math.round(pearl.y);
    if (def.how === 'chase') return [px, py];
    if (def.how === 'ahead') return [px + DX[pearl.dir] * 4, py + DY[pearl.dir] * 4];
    if (def.how === 'flank') { const j = guards[0]; const ax = px + DX[pearl.dir] * 2, ay = py + DY[pearl.dir] * 2; return [ax * 2 - Math.round(j.x), ay * 2 - Math.round(j.y)]; }
    return Math.hypot(g.x - px, g.y - py) > 8 ? [px, py] : def.corner;
  }
  function chooseGuard(g: Guard) {
    const cx = Math.round(g.x), cy = Math.round(g.y);
    const back = ((g.dir + 2) % 4) as Dir;
    let opts = ([0, 1, 2, 3] as Dir[]).filter((d) => d !== back && open(cx + DX[d], cy + DY[d], g.state === 'poofed' || g.state === 'home'));
    if (!opts.length) opts = [back];
    if (g.state === 'scared') { g.dir = opts[Math.floor(Math.random() * opts.length)]; return; }
    const [tx, ty] = g.state === 'poofed' ? [10, 9] : g.state === 'home' ? [10, 7] : guardTarget(g);
    opts.sort((a, b) => Math.hypot(cx + DX[a] - tx, cy + DY[a] - ty) - Math.hypot(cx + DX[b] - tx, cy + DY[b] - ty));
    g.dir = opts[0];
  }

  function update(dt: number) {
    clock += dt;
    pops.forEach((p) => (p.t += dt)); pops = pops.filter((p) => p.t < 1);
    if (mode === 'ready') { modeT -= dt; if (modeT <= 0) mode = 'play'; return; }
    if (mode === 'dead') { modeT -= dt; if (modeT <= 0) { if (lives <= 0) { mode = 'over'; if (score > best) { best = score; store.set('pp-best', best); } } else newLevel(false); } return; }
    if (mode === 'clear') { modeT -= dt; if (modeT <= 0) { level++; newLevel(true); } return; }
    if (mode !== 'play') return;
    phaseT += dt;
    scared = Math.max(0, scared - dt);
    if (!scared) for (const g of guards) if (g.state === 'scared') g.state = 'out';

    step(pearl, dt, (m) => { const cx = Math.round(m.x), cy = Math.round(m.y); if (open(cx + DX[m.want], cy + DY[m.want])) m.dir = m.want; });
    const px = Math.round(pearl.x), py = Math.round(pearl.y);
    const ch = at(px, py);
    if (ch === '.' || ch === 'o') {
      grid[py][((px % COLS) + COLS) % COLS] = ' '; dust--;
      score += ch === 'o' ? 50 : 10;
      if (ch === 'o') { scared = Math.max(2.5, 7 - level * 0.6); combo = 0; for (const g of guards) if (g.state === 'out') { g.state = 'scared'; g.dir = ((g.dir + 2) % 4) as Dir; } pops.push({ x: px, y: py, t: 0, text: 'Bow!' }); }
      if (dust <= 0) { mode = 'clear'; modeT = 2; unlock('pp-clear'); return; }
    }

    for (const g of guards) {
      if (g.state === 'home') {
        g.t -= dt;
        g.y = 9 + Math.sin(clock * 4 + g.i) * 0.2;
        if (g.t <= 0) { g.x = 10; g.y = 7; g.state = 'out'; g.dir = 1; }
        continue;
      }
      const spd = g.state === 'scared' ? g.speed * 0.55 : g.state === 'poofed' ? 14 : (Math.round(g.y) === 9 && (g.x < 4 || g.x > 16)) ? g.speed * 0.6 : g.speed;
      const saved = g.speed; g.speed = spd;
      step(g, dt, (m) => chooseGuard(m as Guard), g.state === 'poofed');
      g.speed = saved;
      if (g.state === 'poofed' && Math.abs(g.x - 10) < 0.2 && Math.abs(g.y - 9) < 0.2) { g.state = 'home'; g.t = 1.5; }
      if (Math.hypot(g.x - pearl.x, g.y - pearl.y) < 0.7) {
        if (g.state === 'scared') {
          g.state = 'poofed'; combo++;
          const pts = 200 * 2 ** (combo - 1); score += pts; pops.push({ x: g.x, y: g.y, t: 0, text: `${pts}` });
          if (combo >= 4) unlock('pp-four');
        } else if (g.state === 'out') {
          lives--; mode = 'dead'; modeT = 1.6; return;
        }
      }
    }
    if (score >= 10000) unlock('pp-score');
  }

  function draw() {
    c.fillStyle = '#140c24'; c.fillRect(0, 0, VW, VH);
    c.save(); c.translate(0, HUD);
    // Floor tiles
    c.fillStyle = '#1e1434'; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if ((x + y) % 2 === 0 && grid[y]?.[x] !== '#') c.fillRect(x * T, y * T, T, T);
    // Walls: flat with a lighter top face
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const ch = grid[y]?.[x];
      if (ch === '#') { c.fillStyle = '#4a2f7a'; c.fillRect(x * T, y * T, T, T); if (grid[y + 1]?.[x] !== '#') { c.fillStyle = '#2f1d52'; c.fillRect(x * T, y * T + T - 6, T, 6); } if (grid[y - 1]?.[x] !== '#') { c.fillStyle = '#6a4aa8'; c.fillRect(x * T, y * T, T, 4); } }
      else if (ch === '-') { c.fillStyle = '#f2c14e'; c.fillRect(x * T, y * T + T / 2 - 2, T, 4); }
      else if (ch === '.') { c.fillStyle = 'rgba(220,210,235,0.75)'; c.beginPath(); c.arc(x * T + T / 2, y * T + T / 2, 2.2, 0, Math.PI * 2); c.fill(); }
      else if (ch === 'o') {
        const p = 1 + Math.sin(clock * 5) * 0.08;
        c.save(); c.translate(x * T + T / 2, y * T + T / 2); c.scale(p, p);
        c.fillStyle = '#d9a83a'; c.fillRect(-9, -10, 18, 20); c.fillStyle = '#2a1a3a'; c.fillRect(-6, -7, 12, 14);
        c.fillStyle = '#e8e0ff'; c.beginPath(); c.moveTo(0, -5); c.lineTo(4, 0); c.lineTo(0, 5); c.lineTo(-4, 0); c.closePath(); c.fill();
        c.restore();
      }
    }
    // Guards
    for (const g of guards) {
      const gx = g.x * T + T / 2, gy = g.y * T + T - 1;
      c.save(); c.translate(gx, gy);
      if (g.state === 'poofed') { c.translate(0, -8); c.rotate(clock * 10); drawGemstone(c, GUARDS[g.i].av, 6); c.restore(); continue; }
      if (g.dir === 1) c.scale(-1, 1);
      if (g.state === 'scared') { c.globalAlpha = scared < 1.5 && Math.floor(clock * 8) % 2 ? 0.45 : 0.85; }
      drawAvatar(c, GUARDS[g.i].av, g.state === 'scared' ? 'hurt' : 'run', clock + g.i, 0.36);
      c.restore();
    }
    // Pearl
    if (mode !== 'dead' || Math.floor(modeT * 8) % 2) {
      c.save(); c.translate(pearl.x * T + T / 2, pearl.y * T + T - 1);
      if (pearl.dir === 1) c.scale(-1, 1);
      drawAvatar(c, PEARL, mode === 'play' ? 'run' : mode === 'clear' ? 'win' : 'idle', clock * 0.8, 0.38);
      c.restore();
    }
    for (const p of pops) { c.globalAlpha = 1 - p.t; c.fillStyle = '#ffd94a'; c.font = 'bold 13px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(p.text, p.x * T + T / 2, p.y * T - p.t * 16); c.globalAlpha = 1; }
    c.restore();
    // HUD
    c.fillStyle = '#e8e0ff'; c.font = 'bold 15px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText(`${score}`, 10, 22);
    c.textAlign = 'center'; c.fillText(`Floor ${level}`, VW / 2, 22);
    c.textAlign = 'right'; c.fillText(`${'♦'.repeat(Math.max(0, lives))}`, VW - 10, 22);
    if (mode !== 'play') {
      const msg = mode === 'ready' ? 'Ready!' : mode === 'clear' ? 'Floor clean!' : mode === 'dead' ? 'Caught!' : '';
      if (msg) { c.textAlign = 'center'; c.font = 'bold 22px system-ui, sans-serif'; c.fillStyle = '#ffd94a'; c.fillText(msg, VW / 2, HUD + 9 * T + T * 0.75); }
    }
    if (mode === 'title' || mode === 'over') {
      c.fillStyle = 'rgba(10,5,20,0.72)'; c.fillRect(0, 0, VW, VH); c.textAlign = 'center';
      c.fillStyle = '#d8c0ff'; c.font = 'bold 32px system-ui, sans-serif'; c.fillText(mode === 'over' ? 'Sent to your room' : 'Pearl Patrol', VW / 2, VH / 2 - 90);
      c.fillStyle = '#fff'; c.font = '15px system-ui, sans-serif';
      const lines = mode === 'over' ? [`Score ${score} · Floor ${level}`, `Best ${best}`, '', 'Tap or press Space to try again'] : ['The palace halls need cleaning before morning.', 'Four guards are on night watch, and they don\'t', 'like Pearls wandering the halls.', '', 'Polish a Diamond\'s portrait and they have to bow.', 'Bump them while they bow to send them to their posts.', '', 'Arrows or WASD to move. Swipe on a phone.', '', 'Tap or press Space to start'];
      lines.forEach((l, i) => c.fillText(l, VW / 2, VH / 2 - 50 + i * 21));
    }
  }

  function resize() {
    const w = Math.min(wrap.clientWidth || VW, 620), s = w / VW, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = `${w}px`; cv.style.height = `${VH * s}px`; cv.width = Math.round(w * dpr); cv.height = Math.round(VH * s * dpr);
    c.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
  }
  new ResizeObserver(resize).observe(wrap);
  let last = 0;
  (function frame(now: number) {
    requestAnimationFrame(frame);
    if (root.hidden) { last = now; return; }
    const dt = Math.min(0.033, (now - last) / 1000 || 0); last = now;
    update(dt); draw();
  })(0);

  const KEY: Record<string, Dir> = { ArrowUp: 0, KeyW: 0, ArrowLeft: 1, KeyA: 1, ArrowDown: 2, KeyS: 2, ArrowRight: 3, KeyD: 3 };
  window.addEventListener('keydown', (e) => {
    if (root.hidden) return;
    if (e.code in KEY) { pearl.want = KEY[e.code]; e.preventDefault(); }
    if ((e.code === 'Space' || e.code === 'Enter') && (mode === 'title' || mode === 'over')) { e.preventDefault(); start(); }
  });
  let sw: { x: number; y: number } | null = null;
  cv.addEventListener('pointerdown', (e) => { if (mode === 'title' || mode === 'over') { start(); return; } sw = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointermove', (e) => {
    if (!sw) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (Math.hypot(dx, dy) > 18) { pearl.want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 1) : (dy > 0 ? 2 : 0); sw = { x: e.clientX, y: e.clientY }; }
  });
  cv.addEventListener('pointerup', () => { sw = null; });
  cv.style.touchAction = 'none';
  grid = MAZE.map((r) => [...r]);
  resize();
}
