// The Kindergarten Simulator's cliff: a canvas showing the rock face and the first few injectors at work.
//
// Each shown injector follows its own growth timer:
//   1. It lowers on a cable from the rail at the top and docks against the rock.
//   2. It pumps: the fluid in its window drains into the wall and rings pulse out from the nozzle.
//   3. It winches back up out of sight, leaving a glowing spot.
//   4. The spot glows brighter and cracks spread out from it.
//   5. When the gem is done, the rock bursts, the gem pops out with its name, and a hole is left behind.
// The injector is an original Gempire design: a slate capsule with a gold band, a porthole of glowing fluid,
// two small fins and a long nozzle, hung from an overhead rail.

import { gemImg } from './common';

export interface WallState { injectors: number; progress: number[]; emergeTime: number; soil: number; soilMax: number; tierColor: string }
interface Reveal { slot: number; x: number; y: number; img: HTMLImageElement; name: string; perfect: boolean; defective: boolean; t: number }
interface Bit { x: number; y: number; vx: number; vy: number; r: number; c: string; life: number }
interface Hole { x: number; y: number; w: number; h: number; a: number }

const MAX_SLOTS = 10;
const TAU = Math.PI * 2;
const imgs = new Map<string, HTMLImageElement>();
function img(slug: string) {
  let i = imgs.get(slug);
  if (!i) { i = new Image(); i.src = gemImg(slug); imgs.set(slug, i); }
  return i;
}
function rand(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const ease = (k: number) => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k));

export function createWall(canvas: HTMLCanvasElement, state: () => WallState, startHoles: number) {
  const ctx = canvas.getContext('2d')!;
  let W = 0, H = 0, dpr = 1;
  let rock: HTMLCanvasElement | null = null;
  const reveals: Reveal[] = [];
  let bits: Bit[] = [];
  const holes: Hole[] = [];
  const cycles: number[] = [];
  let shake = 0;

  const railY = () => H * 0.07;
  const slotCount = () => Math.min(MAX_SLOTS, state().injectors);
  /** Where slot i docks this cycle. It moves a little every cycle so new holes spread across the wall. */
  function slotPos(i: number) {
    const n = slotCount();
    const r = rand(i * 977 + (cycles[i] ?? 0) * 131 + 7);
    const colW = W / n;
    return { x: colW * (i + 0.5) + (r() - 0.5) * colW * 0.5, y: H * (0.42 + r() * 0.4) };
  }

  function addHole(x: number, y: number, s: number) {
    holes.push({ x, y, w: s * (0.7 + Math.random() * 0.25), h: s * (1.05 + Math.random() * 0.3), a: (Math.random() - 0.5) * 0.3 });
    if (holes.length > 70) holes.shift();
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return false;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w !== W || h !== H) {
      const first = !W;
      W = w; H = h; canvas.width = w * dpr; canvas.height = h * dpr; rock = null;
      if (first) for (let k = 0; k < startHoles; k++) addHole(Math.random() * W, H * (0.35 + Math.random() * 0.55), 18 + Math.random() * 8);
    }
    return true;
  }

  // ---------- The rock face, painted once per size ----------
  function paintRock() {
    const c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr;
    const g = c.getContext('2d')!; g.scale(dpr, dpr);
    const r = rand(4242);
    // Sky above the canyon.
    const sky = g.createLinearGradient(0, 0, 0, H * 0.3); sky.addColorStop(0, '#2a1640'); sky.addColorStop(1, '#5a2a4a');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // Far canyon wall.
    g.fillStyle = '#6a2f3a'; g.beginPath(); g.moveTo(0, H * 0.22);
    for (let x = 0; x <= W + 30; x += 30) g.lineTo(x, H * 0.18 + Math.sin(x * 0.02) * 8 + r() * 6);
    g.lineTo(W + 30, H); g.lineTo(0, H); g.closePath(); g.fill();
    // Near wall in wavy strata bands.
    const bands = ['#8a3a34', '#a24a38', '#b85a3a', '#9a4434', '#c46a44', '#a8503a', '#8e3e34', '#7a3430'];
    const top = H * 0.25;
    for (let b = 0; b < bands.length; b++) {
      const y0 = top + (b / bands.length) * (H - top);
      g.fillStyle = bands[b]; g.beginPath(); g.moveTo(0, y0);
      const ph = r() * TAU, amp = 4 + r() * 8;
      for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, y0 + Math.sin(x * 0.018 + ph) * amp + Math.sin(x * 0.05 + ph) * 2);
      g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    }
    // Lighter ledges along some bands.
    g.strokeStyle = 'rgba(255,190,140,0.25)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let k = 0; k < 7; k++) { const y = top + r() * (H - top), x = r() * W, len = 40 + r() * 90; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y - 4, x + len, y + 2); g.stroke(); }
    // Dark old cracks.
    g.strokeStyle = 'rgba(40,10,20,0.45)'; g.lineWidth = 1.5;
    for (let k = 0; k < 9; k++) { let x = r() * W, y = top + r() * (H - top); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (r() - 0.5) * 30; y += r() * 22; g.lineTo(x, y); } g.stroke(); }
    // Pebbles and specks.
    for (let k = 0; k < 90; k++) { g.fillStyle = r() < 0.5 ? 'rgba(255,200,160,0.18)' : 'rgba(40,10,20,0.22)'; g.beginPath(); g.arc(r() * W, top + r() * (H - top), 1 + r() * 2.2, 0, TAU); g.fill(); }
    // The overhead rail.
    g.fillStyle = '#2c2f3a'; g.fillRect(0, railY() - 4, W, 8);
    g.fillStyle = '#f2cd6a'; g.fillRect(0, railY() - 4, W, 2);
    g.fillStyle = '#1a1c24'; for (let x = 10; x < W; x += 46) g.fillRect(x, railY() + 4, 4, 6);
    return c;
  }

  // ---------- The injector ----------
  function drawInjector(x: number, tipY: number, s: number, fluid: number, pump: number, color: string, t: number) {
    const bodyH = 46 * s, bodyW = 22 * s, nozzle = 16 * s;
    const top = tipY - nozzle - bodyH;
    // Cable from the rail.
    ctx.strokeStyle = '#a8adbd'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, railY() + 4); ctx.lineTo(x, top - 4 * s); ctx.stroke();
    ctx.fillStyle = '#f2cd6a'; ctx.beginPath(); ctx.arc(x, top - 4 * s, 3 * s, 0, TAU); ctx.fill();
    // Fins.
    ctx.fillStyle = '#23262f';
    ctx.beginPath(); ctx.moveTo(x - bodyW / 2, top + bodyH * 0.55); ctx.lineTo(x - bodyW / 2 - 8 * s, top + bodyH * 0.95); ctx.lineTo(x - bodyW / 2, top + bodyH * 0.9); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + bodyW / 2, top + bodyH * 0.55); ctx.lineTo(x + bodyW / 2 + 8 * s, top + bodyH * 0.95); ctx.lineTo(x + bodyW / 2, top + bodyH * 0.9); ctx.closePath(); ctx.fill();
    // Nozzle.
    ctx.fillStyle = '#4a4f5c'; ctx.beginPath(); ctx.moveTo(x - 6 * s, tipY - nozzle); ctx.lineTo(x + 6 * s, tipY - nozzle); ctx.lineTo(x + 1.2 * s, tipY); ctx.lineTo(x - 1.2 * s, tipY); ctx.closePath(); ctx.fill();
    if (pump > 0) { ctx.fillStyle = color; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 20); ctx.beginPath(); ctx.arc(x, tipY, 3 * s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    // Body capsule.
    const jitter = pump > 0 ? Math.sin(t * 50) * 0.8 : 0;
    const bx = x - bodyW / 2 + jitter, r = bodyW / 2;
    ctx.fillStyle = '#3a3f4c'; ctx.beginPath();
    ctx.moveTo(bx, top + r); ctx.arc(bx + r, top + r, r, Math.PI, 0); ctx.lineTo(bx + bodyW, tipY - nozzle - 3 * s); ctx.lineTo(bx, tipY - nozzle - 3 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a2e38'; ctx.fillRect(bx + bodyW * 0.62, top + r, bodyW * 0.38, bodyH - r - 3 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(bx + bodyW * 0.12, top + r, bodyW * 0.12, bodyH - r - 6 * s);
    // Gold band.
    ctx.fillStyle = '#f2cd6a'; ctx.fillRect(bx, top + bodyH * 0.24, bodyW, 3.5 * s);
    ctx.fillStyle = '#c49a3a'; ctx.fillRect(bx, tipY - nozzle - 6 * s, bodyW, 3 * s);
    // Porthole with glowing fluid.
    const py = top + bodyH * 0.56, pr = bodyW * 0.3;
    ctx.fillStyle = '#12141a'; ctx.beginPath(); ctx.arc(x + jitter, py, pr + 1.5 * s, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x + jitter, py, pr, 0, TAU); ctx.clip();
    ctx.fillStyle = color; ctx.fillRect(x + jitter - pr, py + pr - 2 * pr * fluid, 2 * pr, 2 * pr * fluid);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(x + jitter - pr * 0.35, py - pr * 0.35, pr * 0.3, 0, TAU); ctx.fill();
    ctx.restore();
    // Little status light on top.
    ctx.fillStyle = pump > 0 ? '#7fffb0' : '#ff8a5c'; ctx.beginPath(); ctx.arc(x + jitter, top + r * 0.6, 1.8 * s, 0, TAU); ctx.fill();
  }

  // ---------- Cracks that grow from a spot ----------
  function drawCracks(x: number, y: number, k: number, seed: number) {
    const r = rand(seed);
    ctx.strokeStyle = 'rgba(30,6,14,0.75)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let c = 0; c < 6; c++) {
      const a0 = (c / 6) * TAU + r() * 0.6, len = (10 + r() * 16) * k;
      let px = x, py = y; ctx.beginPath(); ctx.moveTo(px, py);
      for (let j = 1; j <= 3; j++) { const a = a0 + (r() - 0.5) * 0.9; px += Math.cos(a) * len / 3; py += Math.sin(a) * len / 3; ctx.lineTo(px, py); }
      ctx.stroke();
    }
  }

  function burst(x: number, y: number) {
    const cols = ['#c46a44', '#8a3a34', '#e08a5c', '#5a2420'];
    for (let k = 0; k < 18; k++) { const a = Math.random() * TAU, v = 60 + Math.random() * 140; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: 1.5 + Math.random() * 3.5, c: cols[k % 4], life: 0.9 + Math.random() * 0.5 }); }
  }

  // ---------- Public ----------
  function reveal(slot: number, slug: string, name: string, perfect: boolean, defective: boolean) {
    if (!W || slot >= slotCount()) return;
    const p = slotPos(slot);
    burst(p.x, p.y);
    addHole(p.x, p.y, 20);
    reveals.push({ slot, x: p.x, y: p.y, img: img(slug), name, perfect, defective, t: performance.now() / 1000 });
    if (reveals.length > 12) reveals.shift();
    cycles[slot] = (cycles[slot] ?? 0) + 1;
  }
  function puff() {
    if (!W) return;
    const x = W * (0.15 + Math.random() * 0.7), y = H * (0.4 + Math.random() * 0.5);
    for (let k = 0; k < 8; k++) { const a = Math.random() * TAU, v = 30 + Math.random() * 60; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, r: 2 + Math.random() * 3, c: 'rgba(230,180,150,0.7)', life: 0.6 }); }
    shake = 0.12;
  }

  let last = performance.now();
  function frame() {
    requestAnimationFrame(frame);
    if (!canvas.offsetParent || !resize()) return;
    const nowMs = performance.now(), dt = Math.min(0.05, (nowMs - last) / 1000); last = nowMs;
    const t = nowMs / 1000;
    const st = state();
    if (!rock) rock = paintRock();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const sx = shake > 0 ? (Math.random() - 0.5) * 4 : 0; shake = Math.max(0, shake - dt);
    ctx.save(); ctx.translate(sx, 0);
    ctx.drawImage(rock, 0, 0, W, H);
    // A spent wall looks drained.
    const spent = 1 - Math.max(0, Math.min(1, st.soil / st.soilMax));
    if (spent > 0) { ctx.fillStyle = `rgba(60,50,60,${spent * 0.45})`; ctx.fillRect(0, H * 0.2, W, H); }
    // Old exit holes.
    for (const h of holes) {
      ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a);
      ctx.fillStyle = 'rgba(255,190,140,0.25)'; ctx.beginPath(); ctx.ellipse(1.5, 1.5, h.w / 2 + 2, h.h / 2 + 2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1e0810'; ctx.beginPath(); ctx.moveTo(0, -h.h / 2); ctx.quadraticCurveTo(h.w / 2, -h.h / 4, h.w / 2, h.h / 6); ctx.quadraticCurveTo(h.w / 3, h.h / 2, 0, h.h / 2); ctx.quadraticCurveTo(-h.w / 3, h.h / 2, -h.w / 2, h.h / 6); ctx.quadraticCurveTo(-h.w / 2, -h.h / 4, 0, -h.h / 2); ctx.fill();
      ctx.restore();
    }
    // Each shown injector's stage.
    const n = slotCount(), s = Math.max(0.7, Math.min(1.4, W / (n * 55)));
    const growing = st.soil > 0;
    for (let i = 0; i < n; i++) {
      const p = growing ? Math.max(0, Math.min(1, (st.progress[i] ?? 0) / st.emergeTime)) : 0;
      const pos = slotPos(i);
      if (p > 0.3) {
        // Glowing seed spot and growing cracks.
        const k = (p - 0.3) / 0.7;
        const gl = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 8 + 14 * k);
        gl.addColorStop(0, st.tierColor); gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.35 + 0.4 * k + 0.1 * Math.sin(t * 4 + i); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(pos.x, pos.y, 8 + 14 * k, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        if (k > 0.25) drawCracks(pos.x, pos.y, (k - 0.25) / 0.75, i * 31 + (cycles[i] ?? 0));
      }
      if (!growing) continue;
      if (p < 0.42) {
        // Lower, pump, then winch back up.
        let tip = pos.y, fluid = 1, pump = 0;
        if (p < 0.12) tip = -20 + (pos.y + 20) * ease(p / 0.12);
        else if (p < 0.3) { pump = 1; fluid = 1 - (p - 0.12) / 0.18;
          const rk = ((t * 2) % 1); ctx.strokeStyle = st.tierColor; ctx.globalAlpha = 1 - rk; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(pos.x, pos.y, 4 + rk * 14, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
        else { fluid = 0; tip = pos.y - (pos.y + 80) * ease((p - 0.3) / 0.12); }
        drawInjector(pos.x, tip, s, fluid, pump, st.tierColor, t);
      }
    }
    // Rock bits.
    bits = bits.filter((b) => (b.life -= dt) > 0);
    for (const b of bits) { b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; ctx.globalAlpha = Math.min(1, b.life * 2); ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    // Gems popping out.
    for (let k = reveals.length - 1; k >= 0; k--) {
      const r = reveals[k], age = t - r.t;
      if (age > 2.4) { reveals.splice(k, 1); continue; }
      const pop = age < 0.35 ? 1.25 * ease(age / 0.35) : 1.25 - 0.25 * ease((age - 0.35) / 0.3);
      const fade = age > 1.9 ? 1 - (age - 1.9) / 0.5 : 1;
      const size = 40 * pop, rise = Math.min(age, 0.5) * 30;
      ctx.globalAlpha = fade;
      if (r.perfect) { ctx.fillStyle = 'rgba(255,240,180,0.35)'; ctx.beginPath(); ctx.arc(r.x, r.y - rise, size * 0.9, 0, TAU); ctx.fill(); }
      if (r.img.complete && r.img.naturalWidth) ctx.drawImage(r.img, r.x - size / 2, r.y - rise - size / 2, size, size);
      const label = r.perfect ? `${r.name} · Perfect Cut!` : r.defective ? `${r.name} · Defective` : r.name;
      ctx.font = '600 11px system-ui, sans-serif'; const tw = ctx.measureText(label).width + 12;
      ctx.fillStyle = r.perfect ? 'rgba(242,205,106,0.95)' : 'rgba(20,10,20,0.8)';
      ctx.beginPath(); ctx.roundRect(r.x - tw / 2, r.y - rise + size / 2 + 2, tw, 16, 8); ctx.fill();
      ctx.fillStyle = r.perfect ? '#2a1d08' : '#fff'; ctx.textAlign = 'center'; ctx.fillText(label, r.x, r.y - rise + size / 2 + 14); ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
    if (!growing) {
      ctx.fillStyle = 'rgba(20,10,20,0.75)'; ctx.beginPath(); ctx.roundRect(W / 2 - 90, H / 2 - 16, 180, 32, 16); ctx.fill();
      ctx.fillStyle = '#ffe7a3'; ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('The soil here is spent', W / 2, H / 2 + 5); ctx.textAlign = 'left';
    }
    ctx.restore();
  }
  requestAnimationFrame(frame);
  return { reveal, puff };
}
