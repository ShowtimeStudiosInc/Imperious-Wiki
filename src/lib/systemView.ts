// Draws one star system up close: the star in the middle, each planet on its orbit, and its moons.
// The look is flat vector art: solid shapes, flat color, a hard-edged shadow on the night side,
// and stars made of soft rings of light instead of blurry glows. Every look comes from a fixed seed.

import { rng, starColorOf, type Planet, type System } from './galaxy';

export interface PlanetHit { i: number; x: number; y: number; r: number }

const TAU = Math.PI * 2;

// Base color, a darker shade for details, a lighter one for highlights, and a second accent.
interface Look { base: string; dark: string; light: string; accent: string; size: number }
const LOOKS: Record<number, Look> = {
  0: { base: '#a8897a', dark: '#7d6153', light: '#c9ab9b', accent: '#8f7262', size: 1 },          // Rocky
  1: { base: '#f0a868', dark: '#c9733f', light: '#ffd29b', accent: '#e8855a', size: 2.4 },         // Gas giant
  2: { base: '#5fc4d9', dark: '#3794b5', light: '#a8ecf5', accent: '#4aaecb', size: 1.9 },         // Ice giant
  3: { base: '#b7aeb8', dark: '#8a8091', light: '#d9d2db', accent: '#9e95a6', size: 0.6 },         // Dwarf
  4: { base: '#4a2a3a', dark: '#2c1624', light: '#6b3b4d', accent: '#ff8a3d', size: 1 },           // Exotic (lava)
  5: { base: '#2f7fe0', dark: '#1d5bb3', light: '#7fb8ff', accent: '#5fd08a', size: 1.15 },        // Ocean
  6: { base: '#f2c27a', dark: '#d79a4e', light: '#ffe0a8', accent: '#e3a95e', size: 1 },           // Desert
  7: { base: '#4fbf72', dark: '#2f8f52', light: '#9be3a8', accent: '#3a8fd6', size: 1.1 },         // Forest
  8: { base: '#f3d48b', dark: '#d1a75a', light: '#fff0c4', accent: '#e9b96d', size: 2 },           // Ringed
  9: { base: '#b39ae8', dark: '#8569c9', light: '#d9c9ff', accent: '#ff9ec7', size: 0.9 },         // Binary
  10: { base: '#4b3d6e', dark: '#2f2550', light: '#6e5c99', accent: '#8f7bd1', size: 1.1 },        // Rogue
  11: { base: '#b0503d', dark: '#7d3226', light: '#e07c5c', accent: '#ff9e6b', size: 1.7 },        // Substellar
  12: { base: '#5fd1b8', dark: '#2d7f8f', light: '#c7f7df', accent: '#ffe39b', size: 1 },          // Hypothetical (tidally locked)
};

export function planetRadius(p: Planet, unit: number): number {
  return unit * LOOKS[p.type].size * (0.75 + p.size * 0.25);
}

/** A hard-edged shadow on the side facing away from the light, plus a thin bright rim on the lit side. */
function nightSide(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, light: number, depth = 0.38) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  ctx.fillStyle = `rgba(14,8,44,${depth})`;
  ctx.beginPath(); ctx.arc(x, y, r * 1.05, 0, TAU);
  ctx.arc(x + Math.cos(light) * r * 0.42, y + Math.sin(light) * r * 0.42, r * 1.08, 0, TAU, true);
  ctx.fill('evenodd');
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(1, r * 0.06); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, r * 0.9, light - 0.8, light + 0.8); ctx.stroke();
}

/** Paints one planet at (x, y), lit from the direction of (lx, ly). */
export function drawPlanet(ctx: CanvasRenderingContext2D, p: Planet, seed: number, x: number, y: number, r: number, lx: number, ly: number, t: number) {
  const light = Math.atan2(ly - y, lx - x);
  if (p.station) { drawStation(ctx, x, y, r, t, p.station === 'Reef', light); return; }
  const look = LOOKS[p.type];
  const rand = rng(seed);

  if (p.type === 8) drawRing(ctx, x, y, r, look, rand, 'back');
  if (p.type === 9) {
    // Two bodies circling each other, the nearer one drawn last.
    const a = t * 0.6 + rand() * TAU, d = r * 0.9, r2 = r * 0.62;
    const A = { x: x + Math.cos(a) * d * 0.55, y: y + Math.sin(a) * d * 0.35, r: r2, lk: look };
    const B = { x: x - Math.cos(a) * d * 0.55, y: y - Math.sin(a) * d * 0.35, r: r2 * 0.85, lk: { ...look, base: look.accent, light: '#ffd1e4' } };
    for (const b of [A, B].sort((m, n) => m.y - n.y)) body(ctx, b.x, b.y, b.r, b.lk, rand, 3, Math.atan2(ly - b.y, lx - b.x), t);
  } else {
    body(ctx, x, y, r, look, rand, p.type, light, t);
  }
  if (p.type === 8) drawRing(ctx, x, y, r, look, rand, 'front');
}

function body(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, look: Look, rand: () => number, type: number, light: number, t: number) {
  // Atmosphere: a flat, see-through halo.
  if ([2, 5, 7, 12].includes(type)) { ctx.fillStyle = 'rgba(160,220,255,0.18)'; ctx.beginPath(); ctx.arc(x, y, r * 1.14, 0, TAU); ctx.fill(); }
  if (type === 4 || type === 11) { ctx.fillStyle = type === 4 ? 'rgba(255,120,60,0.2)' : 'rgba(255,140,100,0.16)'; ctx.beginPath(); ctx.arc(x, y, r * 1.18, 0, TAU); ctx.fill(); }

  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  ctx.fillStyle = look.base; ctx.fillRect(x - r, y - r, r * 2, r * 2);

  if (type === 1 || type === 2 || type === 8) {
    // Clean bands with rounded ends, plus a storm.
    const bands = 5 + Math.floor(rand() * 3);
    for (let i = 0; i < bands; i++) {
      const by = y - r + (i + 0.3 + rand() * 0.4) * (2 * r / bands), h = (2 * r / bands) * (0.35 + rand() * 0.35);
      ctx.fillStyle = i % 2 ? look.dark : look.light;
      roundRect(ctx, x - r * 1.1 + rand() * r * 0.3, by, r * 2.2, h, h / 2); ctx.fill();
    }
    if (type !== 2) {
      const sx = x + r * (rand() - 0.5) * 0.9, sy = y + r * (0.15 + rand() * 0.3);
      ctx.fillStyle = look.accent; ctx.beginPath(); ctx.ellipse(sx, sy, r * 0.26, r * 0.13, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = look.light; ctx.beginPath(); ctx.ellipse(sx, sy, r * 0.13, r * 0.06, 0, 0, TAU); ctx.fill();
    }
  } else if (type === 5 || type === 7) {
    // Continents or lakes as flat rounded shapes, then white cloud strips drifting across.
    const n = 4 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) { ctx.fillStyle = look.accent; blob(ctx, x + (rand() - 0.5) * r * 1.5, y + (rand() - 0.5) * r * 1.4, r * (0.18 + rand() * 0.22), rand); }
    if (type === 7) for (let i = 0; i < 4; i++) { ctx.fillStyle = look.dark; blob(ctx, x + (rand() - 0.5) * r * 1.4, y + (rand() - 0.5) * r * 1.4, r * (0.1 + rand() * 0.12), rand); }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const cw = r * (0.35 + rand() * 0.3), span = 2.6 * r + cw;
      const cxx = x - r - cw + ((rand() * span + t * 5) % span), cyy = y + (rand() - 0.5) * r * 1.5;
      roundRect(ctx, cxx, cyy, cw, r * 0.1, r * 0.05); ctx.fill();
    }
    if (type === 5) {
      ctx.fillStyle = '#f2f8ff';
      ctx.beginPath(); ctx.ellipse(x, y - r * 0.96, r * 0.6, r * 0.18, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.98, r * 0.5, r * 0.14, 0, 0, TAU); ctx.fill();
    }
  } else if (type === 6) {
    // Dunes as wavy bands.
    for (let i = 0; i < 5; i++) {
      const dy = y - r + (i + 0.5) * (2 * r / 5);
      ctx.fillStyle = i % 2 ? look.dark : look.light;
      ctx.beginPath(); ctx.moveTo(x - r, dy);
      for (let k = 0; k <= 10; k++) ctx.lineTo(x - r + k * r / 5, dy + Math.sin(k * 1.3 + i) * r * 0.07);
      ctx.lineTo(x + r, dy + r * 0.12); ctx.lineTo(x - r, dy + r * 0.12); ctx.closePath(); ctx.fill();
    }
  } else if (type === 4) {
    // Lava: bright cracks with rounded joints on a dark crust, and a few hot spots.
    ctx.strokeStyle = look.accent; ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < 5; i++) {
      let px = x + (rand() - 0.5) * r * 1.6, py = y + (rand() - 0.5) * r * 1.6;
      ctx.beginPath(); ctx.moveTo(px, py);
      for (let k = 0; k < 4; k++) { px += (rand() - 0.5) * r * 0.6; py += (rand() - 0.5) * r * 0.6; ctx.lineTo(px, py); }
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd36b';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + (rand() - 0.5) * r * 1.4, y + (rand() - 0.5) * r * 1.4, r * 0.06, 0, TAU); ctx.fill(); }
  } else if (type === 11) {
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? look.dark : look.light; roundRect(ctx, x - r * 1.1, y - r + i * r * 0.5 + r * 0.1, r * 2.2, r * 0.18, r * 0.09); ctx.fill(); }
  } else if (type === 12) {
    // Tidally locked: a warm day side and an icy night side.
    ctx.fillStyle = look.accent; ctx.beginPath(); ctx.arc(x + Math.cos(light) * r * 0.55, y + Math.sin(light) * r * 0.55, r * 0.75, 0, TAU); ctx.fill();
    ctx.fillStyle = look.light; ctx.beginPath(); ctx.arc(x - Math.cos(light) * r * 0.6, y - Math.sin(light) * r * 0.6, r * 0.55, 0, TAU); ctx.fill();
  } else {
    // Craters: a dark bowl with a lighter lip.
    const n = 5 + Math.floor(rand() * 5);
    for (let i = 0; i < n; i++) {
      const cr = r * (0.07 + rand() * 0.15), cx = x + (rand() - 0.5) * r * 1.6, cy = y + (rand() - 0.5) * r * 1.6;
      ctx.fillStyle = look.light; ctx.beginPath(); ctx.arc(cx - cr * 0.15, cy - cr * 0.15, cr, 0, TAU); ctx.fill();
      ctx.fillStyle = look.dark; ctx.beginPath(); ctx.arc(cx, cy, cr * 0.85, 0, TAU); ctx.fill();
    }
    if (type === 10) { ctx.fillStyle = look.accent; ctx.beginPath(); ctx.arc(x + r * 0.2, y - r * 0.2, r * 0.12, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
  nightSide(ctx, x, y, r, light, type === 10 ? 0.5 : 0.38);
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rand: () => number) {
  const pts = 7, rr: number[] = [];
  for (let i = 0; i < pts; i++) rr.push(r * (0.75 + rand() * 0.45));
  ctx.beginPath();
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * TAU, k = rr[i % pts], prev = rr[(i + pts - 1) % pts];
    const px = x + Math.cos(a) * k, py = y + Math.sin(a) * k * 0.8;
    if (i === 0) ctx.moveTo(px, py);
    else { const m = a - Math.PI / pts, c = (k + prev) / 2 * 1.12; ctx.quadraticCurveTo(x + Math.cos(m) * c, y + Math.sin(m) * c * 0.8, px, py); }
  }
  ctx.closePath(); ctx.fill();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number) {
  ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
}

function drawStation(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, reef: boolean, light: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.15);
  const ring = reef ? '#f7c6e4' : '#d3dcf2', ringDark = reef ? '#d08fb8' : '#94a3c8';
  ctx.strokeStyle = ringDark; ctx.lineWidth = Math.max(3, r * 0.34);
  ctx.beginPath(); ctx.arc(0, 0, r * 1.3, 0, TAU); ctx.stroke();
  ctx.strokeStyle = ring; ctx.lineWidth = Math.max(2, r * 0.2);
  ctx.beginPath(); ctx.arc(0, 0, r * 1.3, 0, TAU); ctx.stroke();
  ctx.strokeStyle = ringDark; ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); ctx.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2); ctx.stroke(); }
  ctx.fillStyle = reef ? '#ffb8e0' : '#eef2ff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.52, 0, TAU); ctx.fill();
  ctx.fillStyle = reef ? '#5fd1b8' : '#6fa8ff';
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, Math.max(1.2, r * 0.07), 0, TAU); ctx.fill(); }
  ctx.restore();
  nightSide(ctx, x, y, r * 0.52, light, 0.3);
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, look: Look, rand: () => number, half: 'back' | 'front') {
  const tilt = -0.32 + rand() * 0.16;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(tilt);
  ctx.beginPath();
  if (half === 'back') ctx.rect(-r * 3, -r * 3, r * 6, r * 3); else ctx.rect(-r * 3, 0, r * 6, r * 3);
  ctx.clip();
  const bands = [[1.35, 0.1, look.light], [1.55, 0.14, look.base], [1.78, 0.06, look.dark], [1.95, 0.12, look.light]] as const;
  for (const [rad, w, c] of bands) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.5, r * w); ctx.beginPath(); ctx.ellipse(0, 0, r * rad, r * rad * 0.27, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
}

export function starRadius(sys: System, unit: number): number {
  const big: Record<string, number> = { O: 3, B: 2.6, A: 2.2, F: 1.9, G: 1.7, K: 1.5, M: 1.2, L: 1.1, T: 0.9, Y: 0.8, C: 2.4, S: 2.4, W: 2.2, D: 0.6, E: 1.2, P: 0.6, Q: 0.6, X: 1.6, R: 1.3 };
  return unit * (big[sys.star] ?? 1.5);
}

/** Mixes a hex color toward white by k (0 to 1). */
export function tint(hex: string, k: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/** Paints a star: a flat disc with lighter inner discs, inside see-through rings of light. */
export function drawStar(ctx: CanvasRenderingContext2D, sys: System, x: number, y: number, r: number, t: number) {
  const color = starColorOf(sys);
  if (sys.star === 'E') { drawBlackHole(ctx, x, y, r, t); return; }
  const breathe = 1 + Math.sin(t * 1.2) * 0.03;
  for (const [k, a] of [[4.2, 0.05], [3.2, 0.07], [2.4, 0.1], [1.7, 0.16], [1.3, 0.25]] as const) {
    ctx.fillStyle = color; ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x, y, r * k * breathe, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (sys.star === 'P') {
    // Pulsar beams as flat wedges that sweep around.
    const a = t * 2.4;
    ctx.fillStyle = tint(color, 0.4); ctx.globalAlpha = 0.5;
    for (const s of [0, Math.PI]) {
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a + s - 0.07) * r * 14, y + Math.sin(a + s - 0.07) * r * 14);
      ctx.lineTo(x + Math.cos(a + s + 0.07) * r * 14, y + Math.sin(a + s + 0.07) * r * 14);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (sys.star === 'W') {
    // Wolf-Rayet stars throw off dashed shells of gas.
    ctx.strokeStyle = color; ctx.setLineDash([r * 0.4, r * 0.3]);
    for (let i = 1; i <= 3; i++) { ctx.globalAlpha = 0.4 / i; ctx.lineWidth = r * 0.18; ctx.beginPath(); ctx.arc(x, y, r * (1.8 + i * 0.9 + (t * 0.3) % 0.9), 0, TAU); ctx.stroke(); }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = tint(color, 0.45); ctx.beginPath(); ctx.arc(x - r * 0.1, y - r * 0.1, r * 0.78, 0, TAU); ctx.fill();
  ctx.fillStyle = tint(color, 0.8); ctx.beginPath(); ctx.arc(x - r * 0.22, y - r * 0.22, r * 0.45, 0, TAU); ctx.fill();
  // Small flat flares around the edge.
  ctx.fillStyle = tint(color, 0.5); ctx.globalAlpha = 0.7;
  const fr = rng(sys.id + 7);
  for (let i = 0; i < 5; i++) { const a = fr() * TAU, s = 0.12 + fr() * 0.1; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 1.02, y + Math.sin(a) * r * 1.02, r * s * (1 + Math.sin(t * 2 + i) * 0.2), r * s * 0.5, a, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
}

/** A black hole: a black center, a thin bright ring of bent light, and a flat tilted disk in front and behind. */
export function drawBlackHole(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, warm = '#ffb36b') {
  const disk = [[1.75, 0.26, warm], [2.15, 0.2, '#ffd59b'], [2.55, 0.16, '#ff8a5c'], [2.95, 0.1, '#ffe7c4']] as const;
  for (const [k, a] of [[4.2, 0.05], [3.2, 0.08], [2.3, 0.12]] as const) { ctx.fillStyle = warm; ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x, y, r * k, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.25);
  for (const [k, w, c] of disk) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, r * w); ctx.beginPath(); ctx.ellipse(0, 0, r * k, r * k * 0.25, 0, Math.PI, TAU); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = '#fff3dc'; ctx.lineWidth = Math.max(1, r * 0.16); ctx.beginPath(); ctx.arc(x, y, r * 1.16, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.25);
  for (const [k, w, c] of disk) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, r * w); ctx.beginPath(); ctx.ellipse(0, 0, r * k, r * k * 0.25, 0, 0, Math.PI); ctx.stroke(); }
  ctx.fillStyle = '#fff6e0';
  const spin = (t * 0.8) % TAU;
  for (let k = 0; k < 3; k++) { const a = spin + k * 2.1; if (Math.sin(a) < 0) continue; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 2.2, Math.sin(a) * r * 0.55, Math.max(1, r * 0.09), 0, TAU); ctx.fill(); }
  ctx.restore();
}

/** A flat vector Leviathan: a long space whale with dark crystal plates along its back and glowing spots. */
export function drawLeviathan(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, dir: number, t: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * size, size);
  const sway = Math.sin(t * 1.4) * 0.12;
  // Tail and flukes.
  ctx.fillStyle = '#2a4f8f';
  ctx.beginPath(); ctx.moveTo(-0.7, -0.1); ctx.quadraticCurveTo(-1.2, sway - 0.04, -1.55, -0.3 + sway); ctx.quadraticCurveTo(-1.45, sway, -1.6, 0.28 + sway); ctx.quadraticCurveTo(-1.2, sway + 0.1, -0.7, 0.18); ctx.closePath(); ctx.fill();
  // Body.
  ctx.fillStyle = '#3b6fc4';
  ctx.beginPath(); ctx.moveTo(1, 0.02); ctx.bezierCurveTo(0.98, -0.42, -0.2, -0.46, -0.85, -0.06); ctx.bezierCurveTo(-0.92, 0.04, -0.86, 0.16, -0.75, 0.18); ctx.bezierCurveTo(-0.2, 0.42, 0.88, 0.4, 1, 0.02); ctx.fill();
  // Pale belly.
  ctx.fillStyle = '#9cc6ff';
  ctx.beginPath(); ctx.moveTo(0.99, 0.06); ctx.bezierCurveTo(0.82, 0.34, -0.1, 0.38, -0.62, 0.17); ctx.bezierCurveTo(-0.1, 0.23, 0.6, 0.22, 0.99, 0.06); ctx.fill();
  // Belly grooves.
  ctx.strokeStyle = '#7fa9e6'; ctx.lineWidth = 0.018; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0.85 - i * 0.05, 0.12 + i * 0.03); ctx.quadraticCurveTo(0.5 - i * 0.05, 0.22 + i * 0.015, 0.2 - i * 0.05, 0.2 + i * 0.02); ctx.stroke(); }
  // Side fin.
  ctx.fillStyle = '#2a4f8f';
  ctx.beginPath(); ctx.moveTo(0.3, 0.18); ctx.quadraticCurveTo(0.12, 0.5 + sway * 0.5, -0.12, 0.55 + sway * 0.5); ctx.quadraticCurveTo(0.06, 0.32, 0.08, 0.2); ctx.closePath(); ctx.fill();
  // Crystal plates along the back.
  for (let i = 0; i < 6; i++) {
    const px = 0.62 - i * 0.24, py = -0.31 + Math.abs(i - 2) * 0.025, h = 0.2 - Math.abs(i - 2) * 0.025;
    ctx.fillStyle = i % 2 ? '#1c2f5c' : '#25407a';
    ctx.beginPath(); ctx.moveTo(px - 0.09, py + 0.07); ctx.lineTo(px - 0.02, py - h); ctx.lineTo(px + 0.09, py + 0.07); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(170,225,255,0.65)'; ctx.beginPath(); ctx.moveTo(px - 0.03, py + 0.02); ctx.lineTo(px - 0.02, py - h * 0.7); ctx.lineTo(px + 0.02, py + 0.02); ctx.closePath(); ctx.fill();
  }
  // Glowing spots along the side, blinking slowly.
  for (const [k, [sx, sy]] of ([[0.45, 0.04], [0.25, 0.07], [0.05, 0.08], [-0.15, 0.07], [-0.35, 0.04], [-0.55, 0.02]] as const).entries()) {
    ctx.fillStyle = '#7ff0ff'; ctx.globalAlpha = 0.6 + Math.sin(t * 2 + k) * 0.35;
    ctx.beginPath(); ctx.arc(sx, sy, 0.024, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Mouth line.
  ctx.strokeStyle = '#24467f'; ctx.lineWidth = 0.022;
  ctx.beginPath(); ctx.moveTo(0.99, 0.05); ctx.quadraticCurveTo(0.82, 0.08, 0.64, 0.04); ctx.stroke();
  // Eye.
  ctx.fillStyle = '#e8f6ff'; ctx.beginPath(); ctx.arc(0.78, -0.05, 0.038, 0, TAU); ctx.fill();
  ctx.fillStyle = '#0b1530'; ctx.beginPath(); ctx.arc(0.79, -0.05, 0.02, 0, TAU); ctx.fill();
  ctx.restore();
}

/**
 * Paints the whole system and returns where each planet landed, for clicks.
 * The orbits are squashed a little so the view feels tilted, like looking across the system.
 */
export function drawSystem(ctx: CanvasRenderingContext2D, W: number, H: number, sys: System, planets: Planet[], t: number, selected: number | null, hovered: number | null): PlanetHit[] {
  // Deep flat space with one wide soft band of color, small round stars and a few four-point sparkles.
  const bgGrad = ctx.createLinearGradient(0, 0, W, H); bgGrad.addColorStop(0, '#0b0c2a'); bgGrad.addColorStop(1, '#1a1038');
  ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(130,95,230,0.07)'; ctx.beginPath(); ctx.ellipse(W * 0.3, H * 0.78, W * 0.65, H * 0.24, -0.3, 0, TAU); ctx.fill();
  const bg = rng(sys.id + 99);
  for (let i = 0; i < 180; i++) { ctx.fillStyle = `rgba(230,230,255,${0.15 + bg() * 0.5})`; ctx.beginPath(); ctx.arc(bg() * W, bg() * H, bg() < 0.12 ? 1.4 : 0.8, 0, TAU); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 6; i++) sparkle(ctx, bg() * W, bg() * H, 3 + bg() * 3);

  const cx = W / 2, cy = H / 2 + 10;
  const squash = 0.42;
  const rogue = sys.pin === 'homeworld';
  const maxR = Math.min(W / 2 - 40, (H / 2 - 50) / squash);
  const unit = Math.max(5, Math.min(W, H) / 55);
  const sr = rogue ? 0 : starRadius(sys, unit * 1.3);
  const inner = rogue ? 0 : sr * 2.6 + 20;
  const step = planets.length > 1 ? (maxR - inner) / (planets.length - (rogue ? 1 : 0.4)) : 0;
  const hits: PlanetHit[] = [];

  const layout = planets.map((p, i) => {
    const orbit = rogue ? 0 : inner + step * (i + 0.4);
    const pr = rng(sys.id * 31 + i * 7);
    const speed = 0.35 / Math.pow(Math.max(orbit, 40) / 100, 1.5);
    const angle = rogue ? 0 : pr() * TAU + t * speed * 0.25;
    return { p, i, orbit, angle, x: cx + Math.cos(angle) * orbit, y: cy + Math.sin(angle) * orbit * squash, r: rogue ? unit * 5 : planetRadius(p, unit) };
  });

  // Orbit lines: thin and dashed.
  ctx.setLineDash([3, 6]);
  for (const l of layout) {
    if (!l.orbit) continue;
    ctx.strokeStyle = l.i === selected ? 'rgba(255,255,255,0.6)' : 'rgba(180,170,255,0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, cy, l.orbit, l.orbit * squash, 0, 0, TAU); ctx.stroke();
  }
  ctx.setLineDash([]);

  // Draw back to front so nearer planets overlap farther ones, with the star in its place.
  const items: Array<{ y: number; draw: () => void }> = layout.map((l) => ({ y: l.y, draw: () => {
    const lightA = rogue ? -2.4 : Math.atan2(cy - l.y, cx - l.x);
    drawMoons(ctx, l.p, sys.id * 131 + l.i, l.x, l.y, l.r, t, 'back', lightA);
    drawPlanet(ctx, l.p, sys.id * 977 + l.i * 13, l.x, l.y, l.r, rogue ? l.x - 100 : cx, rogue ? l.y - 100 : cy, t);
    drawMoons(ctx, l.p, sys.id * 131 + l.i, l.x, l.y, l.r, t, 'front', lightA);
    if (l.i === selected || l.i === hovered) {
      ctx.strokeStyle = l.i === selected ? '#ffffff' : 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5;
      ctx.setLineDash(l.i === selected ? [] : [4, 4]);
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r * (l.p.type === 8 ? 2.1 : 1.35) + 4, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    }
    // Name tag in a rounded pill.
    const label = l.p.station ? l.p.name : l.p.name === sys.name ? l.p.designation : l.p.name;
    ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    const ty = l.y + l.r * (l.p.type === 8 ? 1.4 : 1.2) + 16, tw = ctx.measureText(label).width + 12;
    ctx.fillStyle = l.i === selected ? 'rgba(255,255,255,0.95)' : 'rgba(20,16,50,0.7)';
    roundRect(ctx, l.x - tw / 2, ty - 12, tw, 17, 8.5); ctx.fill();
    ctx.fillStyle = l.i === selected ? '#1a1038' : 'rgba(230,225,255,0.92)';
    ctx.fillText(label, l.x, ty);
    ctx.textAlign = 'left';
  } }));
  if (!rogue) items.push({ y: cy, draw: () => drawStar(ctx, sys, cx, cy, sr, t) });
  items.sort((a, b) => a.y - b.y).forEach((it) => it.draw());

  for (const l of layout) hits.push({ i: l.i, x: l.x, y: l.y, r: Math.max(l.r * (l.p.type === 8 ? 2 : 1.3), 14) });
  return hits;
}

/** A four-point sparkle, used for bright background stars. */
export function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
}

function drawMoons(ctx: CanvasRenderingContext2D, p: Planet, seed: number, x: number, y: number, r: number, t: number, half: 'back' | 'front', light: number) {
  if (!p.moons) return;
  const rand = rng(seed);
  const shades = ['#c9c2d6', '#b8aec4', '#d8cfc0', '#a99fb8', '#cdb9a8'];
  for (let m = 0; m < p.moons; m++) {
    const dist = r * (1.6 + m * 0.45 + rand() * 0.2) * (p.type === 8 ? 1.5 : 1);
    const speed = 0.9 / (1 + m * 0.5);
    const a = rand() * TAU + t * speed;
    const mr = Math.max(1.6, r * (0.12 + rand() * 0.12));
    const shade = shades[Math.floor(rand() * shades.length)];
    const behind = Math.sin(a) < 0;
    if ((half === 'back') !== behind) continue;
    const mx = x + Math.cos(a) * dist, my = y + Math.sin(a) * dist * 0.4;
    ctx.fillStyle = shade; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
    if (mr > 2.5) nightSide(ctx, mx, my, mr, light, 0.35);
  }
}
