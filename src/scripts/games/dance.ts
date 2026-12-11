// Fusion Dance: a licensed pair dances toward sync. Hit the steps to keep in time.
import { $, store, unlock } from './common';

const PAIRS: Array<[string, string, string]> = [
  ['Ruby', 'Sapphire', 'Garnet'], ['Lapis Lazuli', 'Jasper', 'Malachite'], ['Lapis Lazuli', 'Peridot', 'Amazonite'],
  ['Lapis Lazuli', 'Orca Agate', 'Blue Halite'], ['Lapis Lazuli', 'Scapolite', 'Green Serpentine'], ['Ruby', 'Aquamarine', 'Bluebird Azurite'],
  ['Pearl', 'Amethyst', 'Opal'],
];
const KEYS = ['d', 'f', 'j', 'k'];
const COLORS = ['#ff5f7a', '#f2cd6a', '#7fe0c8', '#8ab4ff'];

export function initDance(isVisible: () => boolean) {
  const canvas = $('fd-canvas') as HTMLCanvasElement, ctx = canvas.getContext('2d')!;
  const info = $('fd-info'), startBtn = $('fd-start'), bestEl = $('fd-best');
  let notes: Array<{ t: number; lane: number; hit: boolean; missed: boolean }> = [];
  let running = false, t0 = 0, sync = 50, hits = 0, perfect = 0, total = 0, pair = PAIRS[0], flash: Array<{ lane: number; text: string; until: number }> = [];
  const LEN = 60, SPEED = 0.42; // seconds per song, screen heights per second
  bestEl.textContent = store.get<number>('dance-best', 0) ? store.get<number>('dance-best', 0) + '%' : '–';

  function build() {
    notes = []; const bpm = 104; const beat = 60 / bpm;
    for (let t = 2; t < LEN - 1; t += beat / 2) {
      const prog = t / LEN;
      if (Math.random() < 0.35 + prog * 0.4) notes.push({ t, lane: Math.floor(Math.random() * 4), hit: false, missed: false });
    }
    total = notes.length;
  }
  function start() {
    pair = PAIRS[Math.floor(Math.random() * PAIRS.length)];
    build(); sync = 50; hits = 0; perfect = 0; flash = []; running = true; t0 = performance.now();
    info.textContent = `${pair[0]} and ${pair[1]}, with a fusion license from Epsilon Blue's court. Keep in step.`;
    loop();
  }
  function end(failed: boolean) {
    running = false;
    const acc = total ? Math.round((hits / total) * 100) : 0;
    if (failed) { info.textContent = `${pair[0]} and ${pair[1]} fell out of step in front of the whole court. The Agates walked them off the floor.`; unlock('fd-caught'); return; }
    const best = store.get<number>('dance-best', 0); if (acc > best) store.set('dance-best', acc);
    bestEl.textContent = Math.max(acc, best) + '%';
    if (sync >= 70) { info.textContent = `Full sync! ${pair[0]} and ${pair[1]} fused into ${pair[2]}. ${acc}% of steps landed.`; unlock('fd-fuse'); if (acc >= 90) unlock('fd-perfect'); }
    else info.textContent = `The song ended before they reached sync. ${acc}% of steps landed. Try again.`;
  }
  function press(lane: number) {
    if (!running) return;
    const now = (performance.now() - t0) / 1000;
    let best: typeof notes[number] | null = null, bd = 1;
    for (const n of notes) { if (n.lane !== lane || n.hit || n.missed) continue; const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } }
    if (best && bd < 0.16) {
      best.hit = true; hits++;
      if (bd < 0.06) { perfect++; sync = Math.min(100, sync + 3); flash.push({ lane, text: 'Perfect', until: now + 0.4 }); }
      else { sync = Math.min(100, sync + 1.5); flash.push({ lane, text: 'Good', until: now + 0.4 }); }
    } else { sync -= 3; flash.push({ lane, text: 'Off step', until: now + 0.4 }); }
  }
  function loop() {
    if (!running) return;
    if (!isVisible()) { running = false; info.textContent = 'The dance stopped when you left the floor. Start again when you are ready.'; return; }
    const now = (performance.now() - t0) / 1000;
    for (const n of notes) if (!n.hit && !n.missed && now - n.t > 0.18) { n.missed = true; sync -= 6; }
    if (sync <= 0) { draw(now); return end(true); }
    if (now > LEN) { draw(now); return end(false); }
    draw(now); requestAnimationFrame(loop);
  }
  function draw(now: number) {
    const W = canvas.width = canvas.clientWidth * devicePixelRatio, H = canvas.height = canvas.clientHeight * devicePixelRatio;
    const d = devicePixelRatio, lw = W / 4, hitY = H - 70 * d;
    ctx.fillStyle = '#0b0918'; ctx.fillRect(0, 0, W, H);
    for (let l = 0; l < 4; l++) {
      ctx.fillStyle = l % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.05)'; ctx.fillRect(l * lw, 0, lw, H);
      ctx.strokeStyle = COLORS[l]; ctx.lineWidth = 3 * d; ctx.beginPath(); ctx.arc(l * lw + lw / 2, hitY, 22 * d, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = `${12 * d}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(KEYS[l].toUpperCase(), l * lw + lw / 2, H - 20 * d);
    }
    for (const n of notes) {
      if (n.hit) continue;
      const y = hitY - (n.t - now) * SPEED * H;
      if (y < -30 || y > H + 30) continue;
      ctx.fillStyle = n.missed ? 'rgba(120,120,140,0.4)' : COLORS[n.lane];
      const x = n.lane * lw + lw / 2;
      ctx.beginPath(); ctx.moveTo(x, y - 16 * d); ctx.lineTo(x + 14 * d, y); ctx.lineTo(x, y + 16 * d); ctx.lineTo(x - 14 * d, y); ctx.closePath(); ctx.fill();
    }
    flash = flash.filter((f) => f.until > now);
    for (const f of flash) { ctx.fillStyle = '#fff'; ctx.font = `600 ${13 * d}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(f.text, f.lane * lw + lw / 2, hitY - 40 * d); }
    // Sync meter
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(10 * d, 10 * d, W - 20 * d, 10 * d);
    const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#ff5f7a'); g.addColorStop(0.7, '#f2cd6a'); g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g; ctx.fillRect(10 * d, 10 * d, (W - 20 * d) * Math.max(0, sync) / 100, 10 * d);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(10 * d + (W - 20 * d) * 0.7, 6 * d, 2 * d, 18 * d);
    ctx.textAlign = 'left'; ctx.font = `${11 * d}px system-ui`; ctx.fillText(`Sync ${Math.round(Math.max(0, sync))}%  ·  ${Math.max(0, Math.ceil(LEN - now))}s`, 10 * d, 38 * d);
  }
  window.addEventListener('keydown', (e) => { if (!isVisible() || !running) return; const l = KEYS.indexOf(e.key.toLowerCase()); if (l >= 0) { e.preventDefault(); press(l); } });
  canvas.addEventListener('pointerdown', (e) => { const r = canvas.getBoundingClientRect(); press(Math.min(3, Math.floor(((e.clientX - r.left) / r.width) * 4))); });
  startBtn.addEventListener('click', start);
  draw(0);
}
