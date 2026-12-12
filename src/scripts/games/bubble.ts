// Bubble Keeper: a Morganite's night watch at the Cosmic Mausoleum. Keep the bubbles sealed.
import { $, store, unlock } from './common';

type Bubble = { x: number; y: number; life: number; max: number; hue: number };
type Loose = { x: number; y: number; vx: number; vy: number; hp: number };

export function initBubble(isVisible: () => boolean = () => true) {
  const canvas = $('bk-canvas') as HTMLCanvasElement, ctx = canvas.getContext('2d')!;
  const info = $('bk-info'), startBtn = $('bk-start'), bestEl = $('bk-best');
  let bubbles: Bubble[] = [], loose: Loose[] = [], running = false, t = 0, last = 0, spawnIn = 0, sealed = 0;
  bestEl.textContent = (store.get<number>('bubble-best', 0) || 0) + 's';
  const W = () => canvas.clientWidth, H = () => canvas.clientHeight;
  function maxLife() { return Math.max(2.6, 7 - t / 30); }
  function spawn() { bubbles.push({ x: 40 + Math.random() * (W() - 80), y: 40 + Math.random() * (H() - 80), life: maxLife(), max: maxLife(), hue: Math.floor(Math.random() * 360) }); }
  function start() { bubbles = []; loose = []; t = 0; sealed = 0; spawnIn = 0; running = true; last = performance.now(); for (let i = 0; i < 3; i++) spawn(); info.textContent = 'Tap a bubble to reseal it before it pops. If one pops, tap the loose gem three times to bubble it again.'; requestAnimationFrame(loop); }
  function end() {
    running = false; const s = Math.floor(t); const best = store.get<number>('bubble-best', 0);
    if (s > best) store.set('bubble-best', s); bestEl.textContent = Math.max(s, best) + 's';
    info.textContent = `Three corrupted gems got loose at once and the guards had to step in. You lasted ${s} seconds and resealed ${sealed} bubbles.`;
  }
  function loop(now: number) {
    if (!running) return;
    if (!isVisible()) { running = false; info.textContent = 'Your watch ended when you walked away. Start a new one when you are ready.'; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    if (t >= 60) unlock('bk-60'); if (t >= 180) unlock('bk-180');
    spawnIn -= dt;
    if (spawnIn <= 0 && bubbles.length < 3 + Math.floor(t / 20)) { spawn(); spawnIn = Math.max(1.2, 4 - t / 40); }
    for (const b of bubbles) b.life -= dt;
    for (const b of bubbles.filter((b) => b.life <= 0)) loose.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, hp: 3 });
    bubbles = bubbles.filter((b) => b.life > 0);
    for (const l of loose) {
      l.x += l.vx * dt; l.y += l.vy * dt;
      if (l.x < 20 || l.x > W() - 20) l.vx *= -1; if (l.y < 20 || l.y > H() - 20) l.vy *= -1;
    }
    if (loose.length >= 3) { draw(); return end(); }
    draw(); requestAnimationFrame(loop);
  }
  function draw() {
    const d = devicePixelRatio; canvas.width = W() * d; canvas.height = H() * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    // The Cosmic Mausoleum: a dark hall with pink stone pillars and arches, and old bubbles drifting far back.
    const g = ctx.createLinearGradient(0, 0, 0, H()); g.addColorStop(0, '#0a1a24'); g.addColorStop(1, '#1d1030'); ctx.fillStyle = g; ctx.fillRect(0, 0, W(), H());
    const tt = performance.now() / 1000;
    for (let i = 0; i < 18; i++) { const bx = (i * 131) % W(), by = (H() - ((i * 71 + tt * (6 + i % 4) * 4) % (H() + 40))) ; ctx.strokeStyle = 'rgba(190,230,255,0.10)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(bx, by, 6 + (i % 5) * 3, 0, Math.PI * 2); ctx.stroke(); }
    const cols = Math.max(3, Math.round(W() / 180));
    for (let i = 0; i <= cols; i++) {
      const x = (i / cols) * W();
      ctx.fillStyle = 'rgba(190,120,160,0.10)'; ctx.fillRect(x - 9, 30, 18, H() - 30);
      ctx.fillStyle = 'rgba(190,120,160,0.16)'; ctx.fillRect(x - 13, H() - 16, 26, 16); ctx.fillRect(x - 13, 24, 26, 10);
      if (i < cols) { ctx.strokeStyle = 'rgba(190,120,160,0.14)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x + W() / cols / 2, 34, Math.max(1, W() / cols / 2 - 9), Math.PI, 0); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(255,170,210,0.06)'; ctx.fillRect(0, H() - 16, W(), 16);
    for (const b of bubbles) {
      const k = b.life / b.max;
      ctx.fillStyle = `hsla(${b.hue},70%,70%,0.18)`; ctx.beginPath(); ctx.arc(b.x, b.y, 26, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `hsla(${b.hue},80%,80%,0.6)`; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = k < 0.3 ? '#ff5f7a' : '#f2cd6a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(b.x, b.y, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
      ctx.fillStyle = `hsl(${b.hue},70%,65%)`; ctx.beginPath(); ctx.moveTo(b.x, b.y - 9); ctx.lineTo(b.x + 8, b.y); ctx.lineTo(b.x, b.y + 9); ctx.lineTo(b.x - 8, b.y); ctx.fill();
    }
    for (const l of loose) {
      ctx.fillStyle = '#5a1030'; ctx.strokeStyle = '#ff5f7a'; ctx.lineWidth = 2;
      ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 10 : 20; ctx.lineTo(l.x + Math.cos(a) * r, l.y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '600 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText(String(l.hp), l.x, l.y + 4);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '12px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(`${Math.floor(t)}s  ·  ${loose.length}/3 loose`, 10, 18);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!running) return;
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const l = loose.find((q) => Math.hypot(q.x - x, q.y - y) < 26);
    if (l) { l.hp--; if (l.hp <= 0) { loose = loose.filter((q) => q !== l); bubbles.push({ x: l.x, y: l.y, life: maxLife(), max: maxLife(), hue: 300 }); } return; }
    const b = bubbles.find((q) => Math.hypot(q.x - x, q.y - y) < 34);
    if (b) { b.max = maxLife(); b.life = b.max; sealed++; }
  });
  startBtn.addEventListener('click', start);
  requestAnimationFrame(() => draw());
}
