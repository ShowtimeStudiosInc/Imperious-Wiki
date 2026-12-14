// Fusion Drop: shards fall in pairs. Link four or more of one color and they fuse and clear.
// Pieces above fall into the gap, and if that makes another group, it's a chain. Chains score big.

import { store, unlock } from './common';

const W = 6, H = 12, T = 40, SIDE = 150;
const VW = W * T + SIDE, VH = H * T;
const COLORS = [
  { name: 'Ruby', fill: '#e0444c', shade: '#b02a34' },
  { name: 'Sapphire', fill: '#3f7fe0', shade: '#2a5ab0' },
  { name: 'Peridot', fill: '#4fb85f', shade: '#348a44' },
  { name: 'Citrine', fill: '#f2c14e', shade: '#c8962a' },
  { name: 'Amethyst', fill: '#a86ad8', shade: '#7e48aa' },
];

export function initFusionDrop(root: HTMLElement) {
  const cv = root.querySelector<HTMLCanvasElement>('#fdrop-canvas')!, wrap = root.querySelector<HTMLElement>('.fdrop-wrap')!;
  const c = cv.getContext('2d')!;
  let best = store.get<number>('fd-best', 0);

  let board: number[][] = [];
  let piece: { x: number; y: number; rot: number; a: number; b: number } | null = null, next: [number, number] = [0, 0];
  let mode: 'title' | 'play' | 'resolve' | 'over' = 'title', fall = 0, score = 0, cleared = 0, level = 1, chain = 0, best1 = 0;
  let popping: { x: number; y: number; t: number; col: number }[] = [], resolveT = 0, banner = '', bannerT = 0, clock = 0;
  const colorsInPlay = () => Math.min(5, 3 + Math.floor(level / 3));
  const rnd = () => Math.floor(Math.random() * colorsInPlay());

  function start() {
    board = Array.from({ length: H }, () => Array(W).fill(-1));
    score = 0; cleared = 0; level = 1; mode = 'play'; best1 = 0;
    next = [rnd(), rnd()]; spawn();
  }
  const offs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const cells = (p = piece!) => [[p.x, p.y, p.a], [p.x + offs[p.rot][0], p.y + offs[p.rot][1], p.b]] as [number, number, number][];
  const free = (x: number, y: number) => x >= 0 && x < W && y < H && (y < 0 || board[y][x] < 0);
  const fits = (p: NonNullable<typeof piece>) => cells(p).every(([x, y]) => free(x, y));
  function spawn() {
    piece = { x: 2, y: 0, rot: 0, a: next[0], b: next[1] };
    next = [rnd(), rnd()];
    if (!fits(piece)) { mode = 'over'; piece = null; if (score > best) { best = score; store.set('fd-best', best); } }
  }
  function move(dx: number) { if (!piece || mode !== 'play') return; const p = { ...piece, x: piece.x + dx }; if (fits(p)) piece = p; }
  function rotate(dir: number) {
    if (!piece || mode !== 'play') return;
    const p = { ...piece, rot: (piece.rot + dir + 4) % 4 };
    for (const kick of [0, -1, 1]) { const q = { ...p, x: p.x + kick }; if (fits(q)) { piece = q; return; } }
    const up = { ...p, y: p.y - 1 }; if (fits(up)) piece = up;
  }
  function lock() {
    if (!piece) return;
    // Each half drops on its own
    const cs = cells().sort((a, b) => b[1] - a[1]);
    for (const [x, y0, col] of cs) { let y = y0; while (y + 1 < H && board[y + 1][x] < 0) y++; if (y >= 0) board[y][x] = col; else { mode = 'over'; } }
    piece = null;
    if (mode === 'over') { if (score > best) { best = score; store.set('fd-best', best); } return; }
    chain = 0; mode = 'resolve'; resolveT = 0.15;
  }
  function gravity() { for (let x = 0; x < W; x++) { let w = H - 1; for (let y = H - 1; y >= 0; y--) if (board[y][x] >= 0) { const v = board[y][x]; board[y][x] = -1; board[w][x] = v; w--; } } }
  function findGroups() {
    const seen = board.map((r) => r.map(() => false)), out: [number, number][][] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (board[y][x] < 0 || seen[y][x]) continue;
      const col = board[y][x], g: [number, number][] = [], st: [number, number][] = [[x, y]]; seen[y][x] = true;
      while (st.length) { const [cx, cy] = st.pop()!; g.push([cx, cy]); for (const [dx, dy] of offs) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && nx < W && ny >= 0 && ny < H && !seen[ny][nx] && board[ny][nx] === col) { seen[ny][nx] = true; st.push([nx, ny]); } } }
      if (g.length >= 4) out.push(g);
    }
    return out;
  }
  function resolveStep() {
    gravity();
    const groups = findGroups();
    if (!groups.length) {
      if (chain >= 2) { banner = `${chain} chain!`; bannerT = 1.4; }
      if (chain >= 3) unlock('fd-chain3');
      if (chain >= 5) unlock('fd-chain5');
      mode = 'play'; spawn(); return;
    }
    chain++;
    let n = 0;
    for (const g of groups) for (const [x, y] of g) { popping.push({ x, y, t: 0, col: board[y][x] }); board[y][x] = -1; n++; }
    const pts = n * 10 * chain * chain + (groups.length - 1) * 50;
    score += pts; cleared += n;
    best1 = Math.max(best1, chain);
    level = 1 + Math.floor(cleared / 40);
    if (chain === 1 && groups.some((g) => g.length >= 7)) { banner = 'Big fusion!'; bannerT = 1.2; }
    if (score >= 20000) unlock('fd-score');
    resolveT = 0.45;
  }

  function update(dt: number) {
    clock += dt; bannerT = Math.max(0, bannerT - dt);
    popping.forEach((p) => (p.t += dt)); popping = popping.filter((p) => p.t < 0.45);
    if (mode === 'resolve') { resolveT -= dt; if (resolveT <= 0) resolveStep(); return; }
    if (mode !== 'play' || !piece) return;
    fall += dt * (soft ? 18 : 1.1 + level * 0.25);
    while (fall >= 1) {
      fall -= 1;
      const p = { ...piece, y: piece.y + 1 };
      if (fits(p)) piece = p; else { lock(); break; }
    }
  }

  function gem(x: number, y: number, col: number, s = 1, alpha = 1) {
    const C = COLORS[col], r = T * 0.42 * s;
    c.save(); c.translate(x, y); c.globalAlpha = alpha;
    c.fillStyle = C.fill; c.beginPath(); c.moveTo(-r, -r * 0.3); c.lineTo(-r * 0.5, -r); c.lineTo(r * 0.5, -r); c.lineTo(r, -r * 0.3); c.lineTo(0, r); c.closePath(); c.fill();
    c.fillStyle = C.shade; c.beginPath(); c.moveTo(-r, -r * 0.3); c.lineTo(r, -r * 0.3); c.lineTo(0, r); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.moveTo(-r * 0.45, -r * 0.8); c.lineTo(r * 0.05, -r * 0.8); c.lineTo(-r * 0.2, -r * 0.4); c.closePath(); c.fill();
    c.restore();
  }
  function draw() {
    const g = c.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#1c1430'); g.addColorStop(1, '#2e1a3e');
    c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    c.fillStyle = '#120c20'; c.fillRect(0, 0, W * T, VH);
    c.fillStyle = 'rgba(255,255,255,0.03)'; for (let x = 0; x < W; x += 2) c.fillRect(x * T, 0, T, VH);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (board[y]?.[x] >= 0) gem(x * T + T / 2, y * T + T / 2, board[y][x]);
    for (const p of popping) { const k = p.t / 0.45; gem(p.x * T + T / 2, p.y * T + T / 2, p.col, 1 + k * 0.6, 1 - k); c.fillStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; c.beginPath(); c.arc(p.x * T + T / 2, p.y * T + T / 2, 8 + k * 26, 0, Math.PI * 2); c.fill(); }
    if (piece && mode === 'play') {
      // Ghost of where it lands
      let gp = { ...piece }; while (fits({ ...gp, y: gp.y + 1 })) gp = { ...gp, y: gp.y + 1 };
      for (const [x, y, col] of cells(gp)) if (y >= 0) gem(x * T + T / 2, y * T + T / 2, col, 0.9, 0.18);
      for (const [x, y, col] of cells()) if (y >= 0) gem(x * T + T / 2, y * T + T / 2, col);
    }
    // Side panel
    const sx = W * T + 14;
    c.fillStyle = '#e8d8ff'; c.font = 'bold 14px system-ui, sans-serif'; c.textAlign = 'left';
    c.fillText('NEXT', sx, 26);
    c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(sx, 34, 60, 96);
    if (mode !== 'title') { gem(sx + 30, 60, next[1], 0.9); gem(sx + 30, 102, next[0], 0.9); }
    c.fillStyle = '#e8d8ff'; c.fillText('SCORE', sx, 160); c.font = 'bold 20px system-ui, sans-serif'; c.fillText(`${score}`, sx, 184);
    c.font = 'bold 14px system-ui, sans-serif'; c.fillText(`Level ${level}`, sx, 214); c.fillText(`Best chain ${best1}`, sx, 236);
    c.font = '12px system-ui, sans-serif'; c.fillStyle = '#b8a8d8'; c.fillText(`Best ${best}`, sx, 258);
    c.fillText('← → move', sx, VH - 76); c.fillText('↑ or X turn', sx, VH - 58); c.fillText('↓ drop faster', sx, VH - 40); c.fillText('Space: drop', sx, VH - 22);
    if (bannerT > 0) { c.globalAlpha = Math.min(1, bannerT * 2); c.textAlign = 'center'; c.font = 'bold 28px system-ui, sans-serif'; c.fillStyle = '#ffd94a'; c.fillText(banner, W * T / 2, VH / 2 - 60 - (1.4 - bannerT) * 20); c.globalAlpha = 1; }
    if (mode === 'title' || mode === 'over') {
      c.fillStyle = 'rgba(10,5,20,0.75)'; c.fillRect(0, 0, VW, VH); c.textAlign = 'center';
      c.fillStyle = '#ffd94a'; c.font = 'bold 32px system-ui, sans-serif'; c.fillText(mode === 'over' ? 'Stacked up!' : 'Fusion Drop', VW / 2, VH / 2 - 80);
      c.fillStyle = '#fff'; c.font = '15px system-ui, sans-serif';
      const lines = mode === 'over' ? [`Score ${score}`, `Best ${best}`, '', 'Tap or press Space to play again'] : ['Shards fall in pairs.', 'Link four or more of one color to fuse them.', 'Set up drops that make more groups fall', 'into place. That\'s a chain.', '', 'On a phone: tap left or right side to move,', 'tap the middle to turn, swipe down to drop.', '', 'Tap or press Space to start'];
      lines.forEach((l, i) => c.fillText(l, VW / 2, VH / 2 - 40 + i * 22));
    }
  }

  function resize() {
    const h = Math.min(window.innerHeight * 0.75, 640), w = Math.min(wrap.clientWidth || VW, h * VW / VH), s = w / VW, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = `${w}px`; cv.style.height = `${VH * s}px`; cv.width = Math.round(w * dpr); cv.height = Math.round(VH * s * dpr);
    c.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
  }
  new ResizeObserver(resize).observe(wrap);
  let last = 0, soft = false;
  (function frame(now: number) {
    requestAnimationFrame(frame);
    if (root.hidden) { last = now; return; }
    const dt = Math.min(0.033, (now - last) / 1000 || 0); last = now;
    update(dt); draw();
  })(0);

  function hardDrop() { if (!piece || mode !== 'play') return; while (fits({ ...piece, y: piece.y + 1 })) piece = { ...piece, y: piece.y + 1 }; lock(); }
  window.addEventListener('keydown', (e) => {
    if (root.hidden) return;
    if ((e.code === 'Space' || e.code === 'Enter') && (mode === 'title' || mode === 'over')) { e.preventDefault(); start(); return; }
    const k = e.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(k)) e.preventDefault();
    if (k === 'ArrowLeft' || k === 'KeyA') move(-1);
    else if (k === 'ArrowRight' || k === 'KeyD') move(1);
    else if (k === 'ArrowUp' || k === 'KeyX' || k === 'KeyW') rotate(1);
    else if (k === 'KeyZ') rotate(-1);
    else if (k === 'ArrowDown' || k === 'KeyS') soft = true;
    else if (k === 'Space') hardDrop();
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'ArrowDown' || e.code === 'KeyS') soft = false; });
  let tp: { x: number; y: number; t: number } | null = null;
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (mode === 'title' || mode === 'over') { start(); return; } tp = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  cv.addEventListener('pointerup', (e) => {
    if (!tp) return;
    const dx = e.clientX - tp.x, dy = e.clientY - tp.y; tp = null;
    if (dy > 40 && Math.abs(dy) > Math.abs(dx)) { hardDrop(); return; }
    if (Math.abs(dx) > 30) { move(dx > 0 ? 1 : -1); return; }
    const r = cv.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width * VW;
    if (fx > W * T) { rotate(1); return; }
    const px = piece ? (piece.x + 0.5) * T : W * T / 2;
    if (Math.abs(fx - px) < T * 0.9) rotate(1); else move(fx < px ? -1 : 1);
  });
  cv.style.touchAction = 'none';
  board = Array.from({ length: H }, () => Array(W).fill(-1));
  resize();
}
