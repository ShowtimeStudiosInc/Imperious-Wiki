// Draws one star system up close: the star in the middle, each planet on its orbit, and its moons.
//
// The look follows flat vector space art:
//   Planets are a dark disc with the colored surface moved toward the star, so the night side reads as a
//   clean dark crescent. On top sit soft lighter circles, and the surface is made of rounded shapes and thick
//   round-ended strokes. A soft glow of the planet's air sits behind it.
//   Stars have a bright center, ringed spots, a speckled face, a bubbly edge, beams of light, and dashed
//   loops around them. The background is layered clouds tinted by the star's color.
// Surfaces and the background are painted once into small offscreen canvases and reused every frame.

import { rng, starColorOf, type Planet, type System } from './galaxy';

export interface PlanetHit { i: number; x: number; y: number; r: number }

const TAU = Math.PI * 2;
const NIGHT = '#05062a';

// ---------- Colors ----------
function rgbOf(hex: string): [number, number, number] {
  const m = hex.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Mixes color a toward color b by k (0 to 1). */
export function mix(a: string, b: string, k: number, alpha = 1) {
  const A = rgbOf(a), B = rgbOf(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * k));
  return alpha === 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}
export const tint = (hex: string, k: number) => mix(hex, '#ffffff', k);
const shade = (hex: string, k: number) => mix(hex, '#000010', k);
const rgba = (hex: string, a: number) => mix(hex, hex, 0, a);

// ---------- Looks by Galactic Class ----------
interface Look { base: string; dark: string; light: string; accent: string; glow: string; size: number }
const LOOKS: Record<number, Look> = {
  0: { base: '#9c7f9e', dark: '#6f5577', light: '#c9a9cf', accent: '#b590bd', glow: '#b48cff', size: 1 },        // Rocky
  1: { base: '#e5874e', dark: '#a8492f', light: '#ffc58a', accent: '#ffe2b0', glow: '#ff9a5c', size: 2.4 },      // Gas giant
  2: { base: '#3f9fe0', dark: '#2a62b8', light: '#8fdcf5', accent: '#d6f6ff', glow: '#6fc8ff', size: 1.9 },      // Ice giant
  3: { base: '#a39bc4', dark: '#6f6699', light: '#cfc8ee', accent: '#e4defa', glow: '#a99bff', size: 0.6 },      // Dwarf
  4: { base: '#5a1830', dark: '#2e0a1c', light: '#8f2a3a', accent: '#ff7a2a', glow: '#ff5a2a', size: 1 },        // Exotic (lava)
  5: { base: '#2f6fe0', dark: '#1d3fa8', light: '#7fc4ff', accent: '#3fb889', glow: '#7f8cff', size: 1.15 },     // Ocean
  6: { base: '#e8a85a', dark: '#b8703a', light: '#ffd79a', accent: '#c9874a', glow: '#ffb86b', size: 1 },        // Desert
  7: { base: '#2f9f6a', dark: '#1d6f52', light: '#7fe0a0', accent: '#2f6fe0', glow: '#6fe0b0', size: 1.1 },      // Forest
  8: { base: '#e8c27a', dark: '#b8894a', light: '#fff0c4', accent: '#d9a35a', glow: '#ffd88a', size: 2 },        // Ringed
  9: { base: '#9a7fe0', dark: '#6a4fb8', light: '#cdb9ff', accent: '#ff8fc7', glow: '#c49bff', size: 0.9 },      // Binary
  10: { base: '#3f3466', dark: '#241c45', light: '#6a5ca0', accent: '#8f7bd1', glow: '#6a5cff', size: 1.1 },     // Rogue
  11: { base: '#a8402f', dark: '#6f2420', light: '#e07c5c', accent: '#ffb08a', glow: '#ff6a4a', size: 1.7 },     // Substellar
  12: { base: '#4fc4b0', dark: '#2a7f8f', light: '#c7f7ef', accent: '#ffd36b', glow: '#7fffe0', size: 1 },       // Hypothetical (tidally locked)
};

export function planetRadius(p: Planet, unit: number): number {
  return unit * LOOKS[p.type].size * (0.75 + p.size * 0.25);
}

// ---------- Offscreen cache ----------
const cache = new Map<string, HTMLCanvasElement>();
function cached(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  let cv = cache.get(key);
  if (!cv) {
    if (cache.size > 260) cache.clear();
    cv = document.createElement('canvas');
    cv.width = Math.max(2, Math.ceil(w)); cv.height = Math.max(2, Math.ceil(h));
    paint(cv.getContext('2d')!);
    cache.set(key, cv);
  }
  return cv;
}
const SCALE = 2; // paint surfaces at twice the size so they stay crisp

// ---------- Shape helpers ----------
function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rand: () => number, squash = 0.8) {
  const pts = 7, rr: number[] = [];
  for (let i = 0; i < pts; i++) rr.push(r * (0.7 + rand() * 0.5));
  ctx.beginPath();
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * TAU, k = rr[i % pts], prev = rr[(i + pts - 1) % pts];
    const px = x + Math.cos(a) * k, py = y + Math.sin(a) * k * squash;
    if (i === 0) ctx.moveTo(px, py);
    else { const m = a - Math.PI / pts, c = (k + prev) / 2 * 1.15; ctx.quadraticCurveTo(x + Math.cos(m) * c, y + Math.sin(m) * c * squash, px, py); }
  }
  ctx.closePath(); ctx.fill();
}
/** A thick stroke with round ends that bends once or twice, like a river or a cloud strip. */
function worm(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, w: number, rand: () => number, color: string) {
  const a = rand() * TAU, bend = (rand() - 0.5) * 2.4;
  const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
  const cx = (x + x2) / 2 + Math.cos(a + Math.PI / 2) * len * bend * 0.4, cy = (y + y2) / 2 + Math.sin(a + Math.PI / 2) * len * bend * 0.4;
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(cx, cy, x2, y2); ctx.stroke();
}
/** A wavy band across the planet. */
function band(ctx: CanvasRenderingContext2D, R: number, y: number, h: number, amp: number, freq: number, phase: number, color: string) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(0, y);
  for (let k = 0; k <= 24; k++) { const x = (k / 24) * 2 * R; ctx.lineTo(x, y + Math.sin(k / 24 * TAU * freq + phase) * amp); }
  for (let k = 24; k >= 0; k--) { const x = (k / 24) * 2 * R; ctx.lineTo(x, y + h + Math.sin(k / 24 * TAU * freq + phase + 1.3) * amp); }
  ctx.closePath(); ctx.fill();
}
/** A spot made of nested ovals: a storm on a gas giant or a hot spot on a lava world. */
function ringSpot(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, colors: string[]) {
  colors.forEach((c, i) => { const k = 1 - i / colors.length; ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx * k, ry * k, 0, 0, TAU); ctx.fill(); });
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number) {
  ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
}
/** A four-point sparkle, used for bright background stars. */
export function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
}

// ---------- Planet surfaces ----------
/** Paints a planet's whole surface, unlit, into a square of side 2R. */
function paintSurface(c: CanvasRenderingContext2D, R: number, type: number, look: Look, rand: () => number) {
  c.save();
  c.beginPath(); c.arc(R, R, R, 0, TAU); c.clip();
  c.fillStyle = look.base; c.fillRect(0, 0, 2 * R, 2 * R);

  if (type === 5 || type === 7) {
    const ocean = type === 5;
    const sea = ocean ? look.base : look.accent, land = ocean ? look.accent : look.base;
    c.fillStyle = sea; c.fillRect(0, 0, 2 * R, 2 * R);
    if (!ocean) { c.fillStyle = land; c.fillRect(0, 0, 2 * R, 2 * R); }
    // Deep and shallow water patches.
    for (let i = 0; i < 6; i++) { c.fillStyle = ocean ? look.dark : mix(look.accent, '#000030', 0.2); blob(c, rand() * 2 * R, rand() * 2 * R, R * (0.2 + rand() * 0.25), rand); }
    // Land masses, each with a shallow-water edge and a lighter middle.
    const n = ocean ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const x = R * (0.3 + rand() * 1.4), y = R * (0.3 + rand() * 1.4), s = R * (0.22 + rand() * 0.25);
      if (ocean) {
        c.fillStyle = look.light; blob(c, x, y, s * 1.25, rng(i * 31 + 7));
        c.fillStyle = land; blob(c, x, y, s, rng(i * 31 + 7));
        c.fillStyle = mix(land, '#ffffff', 0.25); blob(c, x + s * 0.15, y - s * 0.1, s * 0.5, rng(i * 31 + 9));
      } else {
        c.fillStyle = look.light; blob(c, x, y, s * 1.2, rng(i * 31 + 7));
        c.fillStyle = sea; blob(c, x, y, s, rng(i * 31 + 7));
      }
    }
    // Currents or rivers as thick strokes, then white clouds as thicker ones.
    for (let i = 0; i < 6; i++) worm(c, rand() * 2 * R, rand() * 2 * R, R * (0.25 + rand() * 0.35), R * 0.07, rand, ocean ? rgba(look.light, 0.85) : rgba(look.dark, 0.7));
    for (let i = 0; i < 6; i++) worm(c, rand() * 2 * R, rand() * 2 * R, R * (0.2 + rand() * 0.3), R * (0.09 + rand() * 0.05), rand, '#e8f7ff');
    for (let i = 0; i < 5; i++) { c.fillStyle = '#e8f7ff'; c.beginPath(); c.arc(rand() * 2 * R, rand() * 2 * R, R * (0.03 + rand() * 0.04), 0, TAU); c.fill(); }
  } else if (type === 1 || type === 2 || type === 8 || type === 11) {
    // Wavy bands, then storms made of nested ovals.
    const cols = [look.dark, look.base, look.light, look.base, look.dark, look.accent];
    const rows = 8, h = (2 * R) / rows;
    for (let i = -1; i <= rows; i++) band(c, R, i * h, h * (0.7 + rand() * 0.6), R * (0.03 + rand() * 0.05), 1 + Math.floor(rand() * 3), rand() * TAU, cols[(i + 6) % cols.length]);
    for (let i = 0; i < 5; i++) worm(c, rand() * 2 * R, R * (0.2 + rand() * 1.6), R * 0.4, R * 0.04, rand, rgba(look.light, 0.5));
    const storms = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < storms; i++) {
      const x = R * (0.35 + rand() * 1.3), y = R * (0.35 + rand() * 1.3), s = R * (0.1 + rand() * 0.14);
      ringSpot(c, x, y, s * 1.6, s * 0.75, [look.dark, look.accent, tint(look.accent, 0.5), '#fffbe8']);
    }
  } else if (type === 6) {
    const cols = [look.dark, look.base, look.light, look.accent];
    const rows = 6, h = (2 * R) / rows;
    for (let i = -1; i <= rows; i++) band(c, R, i * h, h, R * 0.06, 2, rand() * TAU, cols[(i + 4) % cols.length]);
    for (let i = 0; i < 5; i++) { const x = rand() * 2 * R, y = rand() * 2 * R, s = R * (0.06 + rand() * 0.1);
      c.strokeStyle = look.dark; c.lineWidth = R * 0.03; c.beginPath(); c.arc(x, y, s, 0, TAU); c.stroke(); }
  } else if (type === 4) {
    // Lava: dark crust bands, glowing cracks, and ringed hot spots.
    for (let i = -1; i <= 7; i++) band(c, R, i * (2 * R / 7), R * 0.2, R * 0.05, 2, rand() * TAU, i % 2 ? look.dark : look.light);
    for (let i = 0; i < 7; i++) worm(c, rand() * 2 * R, rand() * 2 * R, R * (0.3 + rand() * 0.4), R * 0.05, rand, look.accent);
    for (let i = 0; i < 7; i++) { const x = rand() * 2 * R, y = rand() * 2 * R, s = R * (0.07 + rand() * 0.1);
      ringSpot(c, x, y, s * 1.4, s, [look.accent, '#ffb03a', '#ffe08a', '#fff8e0']); }
  } else if (type === 12) {
    c.fillStyle = look.light; c.beginPath(); c.moveTo(0, 0);
    for (let k = 0; k <= 12; k++) c.lineTo(R * 0.9 + Math.sin(k * 1.4) * R * 0.12, (k / 12) * 2 * R);
    c.lineTo(0, 2 * R); c.closePath(); c.fill();
    for (let i = 0; i < 5; i++) worm(c, R * (1.1 + rand() * 0.8), rand() * 2 * R, R * 0.3, R * 0.07, rand, look.accent);
    for (let i = 0; i < 4; i++) worm(c, rand() * R * 0.8, rand() * 2 * R, R * 0.25, R * 0.06, rand, '#ffffff');
  } else {
    // Rocky bodies: lighter patches, then craters with a dark bowl and a light lip.
    for (let i = 0; i < 4; i++) { c.fillStyle = look.light; blob(c, rand() * 2 * R, rand() * 2 * R, R * (0.15 + rand() * 0.2), rand); }
    for (let i = 0; i < 4; i++) { c.fillStyle = look.dark; blob(c, rand() * 2 * R, rand() * 2 * R, R * (0.12 + rand() * 0.15), rand); }
    const n = 7 + Math.floor(rand() * 5);
    for (let i = 0; i < n; i++) {
      const cr = R * (0.06 + rand() * 0.14), x = R * (0.2 + rand() * 1.6), y = R * (0.2 + rand() * 1.6);
      c.fillStyle = look.accent; c.beginPath(); c.arc(x, y, cr, 0, TAU); c.fill();
      c.fillStyle = look.dark; c.beginPath(); c.arc(x + cr * 0.15, y + cr * 0.12, cr * 0.75, 0, TAU); c.fill();
    }
  }
  c.restore();
}

/**
 * Paints a lit body: soft glow, a dark disc, the surface moved toward the light so the night side is a clean
 * crescent, and lighter circles on the day side.
 */
function bodyGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, type: number, look: Look) {
  const g = ctx.createRadialGradient(x, y, r * 0.85, x, y, r * 1.55);
  g.addColorStop(0, rgba(look.glow, type === 10 ? 0.15 : 0.42)); g.addColorStop(1, rgba(look.glow, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.55, 0, TAU); ctx.fill();
}
function litBody(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, type: number, look: Look, seed: number, light: number, rim = false, glow = true) {
  if (r < 0.8) return;
  if (glow) bodyGlow(ctx, x, y, r, type, look);
  // Glow is drawn above when asked for; ringed planets draw it first, behind their ring.
  // Night disc.
  ctx.fillStyle = NIGHT; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  // Surface, moved toward the light.
  const R = Math.ceil(r * SCALE);
  const tex = cached(`p${type}:${seed}:${R}`, R * 2, R * 2, (c) => paintSurface(c, R, type, look, rng(seed)));
  const off = r * 0.16;
  const sx = x + Math.cos(light) * off, sy = y + Math.sin(light) * off;
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.clip();
  ctx.drawImage(tex, sx - r, sy - r, r * 2, r * 2);
  // Lighter circles on the day side.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath(); ctx.arc(x + Math.cos(light) * r * 0.32, y + Math.sin(light) * r * 0.32, r * 0.78, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath(); ctx.arc(x + Math.cos(light) * r * 0.5, y + Math.sin(light) * r * 0.5, r * 0.46, 0, TAU); ctx.fill();
  ctx.restore();
  if (rim) {
    // A thin bright edge on the lit side, kept inside the planet's outline.
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    ctx.strokeStyle = rgba(look.light, 0.8); ctx.lineWidth = Math.max(1, r * 0.035); ctx.beginPath(); ctx.arc(x, y, r * 0.975, light - 1.5, light + 1.5); ctx.stroke();
    ctx.restore();
  }
}

/** Paints one planet at (x, y), lit from the direction of (lx, ly). */
export function drawPlanet(ctx: CanvasRenderingContext2D, p: Planet, seed: number, x: number, y: number, r: number, lx: number, ly: number, t: number) {
  const light = Math.atan2(ly - y, lx - x);
  if (p.station) { drawStation(ctx, x, y, r, t, p.station === 'Reef', light); return; }
  const look = LOOKS[p.type];
  const rand = rng(seed);
  if (p.type === 8) { bodyGlow(ctx, x, y, r, p.type, look); drawRing(ctx, x, y, r, look, rand, 'back'); }
  if (p.type === 9) {
    // Two bodies circling each other, the nearer one drawn last.
    const a = t * 0.6 + rand() * TAU, d = r * 0.9, r2 = r * 0.62;
    const A = { x: x + Math.cos(a) * d * 0.55, y: y + Math.sin(a) * d * 0.35, r: r2, lk: look, s: seed };
    const B = { x: x - Math.cos(a) * d * 0.55, y: y - Math.sin(a) * d * 0.35, r: r2 * 0.85, lk: { ...look, base: look.accent, light: '#ffd1e4', glow: look.accent }, s: seed + 1 };
    for (const b of [A, B].sort((m, n) => m.y - n.y)) litBody(ctx, b.x, b.y, b.r, 3, b.lk, b.s, Math.atan2(ly - b.y, lx - b.x));
  } else {
    litBody(ctx, x, y, r, p.type, look, seed, light, [1, 2, 8, 11].includes(p.type), p.type !== 8);
  }
  if (p.type === 8) drawRing(ctx, x, y, r, look, rand, 'front');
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
  ctx.fillStyle = reef ? '#5fd1b8' : '#6fa8ff';
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, Math.max(1.2, r * 0.07), 0, TAU); ctx.fill(); }
  ctx.restore();
  const core: Look = reef ? { base: '#ffb8e0', dark: '#d08fb8', light: '#ffe0f2', accent: '#ffd1ea', glow: '#ff9ed4', size: 1 } : { base: '#dfe6fa', dark: '#94a3c8', light: '#ffffff', accent: '#b9c6ea', glow: '#9fb8ff', size: 1 };
  litBody(ctx, x, y, r * 0.55, 3, core, reef ? 77 : 78, light);
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, look: Look, rand: () => number, half: 'back' | 'front') {
  const tilt = -0.32 + rand() * 0.16;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(tilt);
  ctx.beginPath();
  // The back pass draws the whole ring; the front pass repaints only the near half over the planet. That leaves no seam where the halves meet.
  if (half === 'front') { ctx.beginPath(); ctx.rect(-r * 3, 0, r * 6, r * 3); ctx.clip(); }
  // Clean, separate bands with clear gaps between them, so the ring never reads as a smudge across the planet.
  const bands: Array<[number, number, string]> = [
    [1.32, 0.06, mix(tint(look.light, 0.2), '#20183a', 0.3)],
    [1.52, 0.22, '#ece8f6'],
    [1.75, 0.14, look.light],
    [1.95, 0.08, mix(tint(look.base, 0.3), '#20183a', 0.15)],
  ];
  for (const [rad, w, c] of bands) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.5, r * w); ctx.beginPath(); ctx.ellipse(0, 0, r * rad, r * rad * 0.27, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
}

export function starRadius(sys: System, unit: number): number {
  const big: Record<string, number> = { O: 3, B: 2.6, A: 2.2, F: 1.9, G: 1.7, K: 1.5, M: 1.2, L: 1.1, T: 0.9, Y: 0.8, C: 2.4, S: 2.4, W: 2.2, D: 0.6, E: 1.2, P: 0.6, Q: 0.6, X: 1.6, R: 1.3 };
  return unit * (big[sys.star] ?? 1.5);
}

// ---------- Stars ----------
/** The star's face: bright center, speckles, and ringed spots. Painted once. */
function paintStarFace(c: CanvasRenderingContext2D, R: number, color: string, rand: () => number) {
  c.save(); c.beginPath(); c.arc(R, R, R, 0, TAU); c.clip();
  const g = c.createRadialGradient(R * 0.82, R * 0.8, R * 0.05, R, R, R);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.2, tint(color, 0.6)); g.addColorStop(0.6, tint(color, 0.22)); g.addColorStop(1, color);
  c.fillStyle = g; c.fillRect(0, 0, 2 * R, 2 * R);
  // Big soft lighter circle, like the planets.
  c.fillStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.arc(R * 0.85, R * 0.85, R * 0.7, 0, TAU); c.fill();
  // Speckles.
  for (let i = 0; i < 140; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + rand() * 0.5})`; c.beginPath(); c.arc(rand() * 2 * R, rand() * 2 * R, R * (0.006 + rand() * 0.012), 0, TAU); c.fill(); }
  // Faint darker rings.
  for (let i = 0; i < 5; i++) { const a = rand() * TAU, d = rand() * R * 0.8, s = R * (0.08 + rand() * 0.1);
    c.strokeStyle = rgba(shade(color, 0.25), 0.45); c.lineWidth = R * 0.03; c.beginPath(); c.arc(R + Math.cos(a) * d, R + Math.sin(a) * d, s, 0, TAU); c.stroke(); }
  // Bright ringed spots.
  for (let i = 0; i < 7; i++) { const a = rand() * TAU, d = rand() * R * 0.82, s = R * (0.06 + rand() * 0.08), x = R + Math.cos(a) * d, y = R + Math.sin(a) * d;
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(x, y, s * 0.55, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = R * 0.022; c.beginPath(); c.arc(x, y, s, 0, TAU); c.stroke(); }
  c.restore();
}

/** Paints a star: glow, beams, dashed loops, a bubbly edge, and its bright face. */
export function drawStar(ctx: CanvasRenderingContext2D, sys: System, x: number, y: number, r: number, t: number) {
  const color = starColorOf(sys);
  if (sys.star === 'E') { drawBlackHole(ctx, x, y, r, t); return; }
  const rand = rng(sys.id * 13 + 5);
  // Wide glow.
  const g = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 5.5);
  g.addColorStop(0, rgba(color, 0.55)); g.addColorStop(0.35, rgba(color, 0.16)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 5.5, 0, TAU); ctx.fill();
  // Beams of light.
  const spin = t * 0.04;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + rand() * 0.5 + spin, w = 0.05 + rand() * 0.08, len = r * (2.4 + rand() * 1.8);
    const bg = ctx.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len);
    bg.addColorStop(0, 'rgba(255,255,255,0.5)'); bg.addColorStop(0.35, 'rgba(255,255,255,0.22)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a - w) * len, y + Math.sin(a - w) * len); ctx.lineTo(x + Math.cos(a + w) * len, y + Math.sin(a + w) * len); ctx.closePath(); ctx.fill();
  }
  // Dashed loops around the star.
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const rx = r * (1.35 + rand() * 0.7), ry = rx * (0.35 + rand() * 0.4), rot = rand() * Math.PI + t * 0.03 * (i % 2 ? 1 : -1);
    ctx.strokeStyle = rgba(tint(color, 0.45), 0.45); ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.setLineDash([r * 0.22, r * 0.14]); ctx.lineDashOffset = -t * r * 0.15;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.stroke();
  }
  ctx.setLineDash([]); ctx.restore();
  if (sys.star === 'P') {
    const a = t * 2.4;
    for (const s of [0, Math.PI]) {
      const bg = ctx.createLinearGradient(x, y, x + Math.cos(a + s) * r * 14, y + Math.sin(a + s) * r * 14);
      bg.addColorStop(0, 'rgba(255,255,255,0.8)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a + s - 0.06) * r * 14, y + Math.sin(a + s - 0.06) * r * 14); ctx.lineTo(x + Math.cos(a + s + 0.06) * r * 14, y + Math.sin(a + s + 0.06) * r * 14); ctx.closePath(); ctx.fill();
    }
  }
  if (sys.star === 'W') {
    ctx.strokeStyle = color; ctx.setLineDash([r * 0.4, r * 0.3]);
    for (let i = 1; i <= 3; i++) { ctx.globalAlpha = 0.4 / i; ctx.lineWidth = r * 0.18; ctx.beginPath(); ctx.arc(x, y, r * (1.8 + i * 0.9 + (t * 0.3) % 0.9), 0, TAU); ctx.stroke(); }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  // Bubbly edge: little balls and loops of light.
  const edge = tint(color, 0.45);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU + rand() * 0.1, wob = Math.sin(t * 1.8 + i * 1.7) * 0.025;
    const d = r * (1.0 + rand() * 0.06 + wob), s = r * (0.03 + rand() * 0.06);
    const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d;
    if (i % 5 === 0) { ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1, r * 0.025); ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 1.07, y + Math.sin(a) * r * 1.07, s * 1.4, a - Math.PI * 0.9, a + Math.PI * 0.9); ctx.stroke(); }
    else { ctx.fillStyle = i % 3 ? edge : '#ffffff'; ctx.beginPath(); ctx.arc(bx, by, s, 0, TAU); ctx.fill(); }
  }
  // Face.
  const R = Math.ceil(r * SCALE);
  const face = cached(`s${sys.id}:${color}:${R}`, R * 2, R * 2, (c) => paintStarFace(c, R, color, rng(sys.id + 7)));
  ctx.drawImage(face, x - r, y - r, r * 2, r * 2);
  ctx.strokeStyle = rgba(tint(color, 0.75), 0.9); ctx.lineWidth = Math.max(1, r * 0.04); ctx.beginPath(); ctx.arc(x, y, r * 0.98, 0, TAU); ctx.stroke();
}

// ---------- Background ----------
/** Deep space tinted by the star, with layered clouds around the edges and sparkling stars. Painted once. */
function paintBackdrop(c: CanvasRenderingContext2D, W: number, H: number, color: string, rand: () => number) {
  const deep = mix('#060a30', color, 0.05);
  c.fillStyle = deep; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
  g.addColorStop(0, mix(deep, color, 0.14)); g.addColorStop(1, mix(deep, '#02031a', 0.5));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // Clouds: clusters of round shapes in three shades, tucked into the corners and edges.
  const cloud = mix('#1a2a7a', color, 0.3);
  const shades = [mix(deep, cloud, 0.22), mix(deep, cloud, 0.36), mix(deep, cloud, 0.5)];
  const spots: Array<[number, number]> = [[0, 0], [1, 0], [0, 1], [1, 1], [rand(), rand() < 0.5 ? 0 : 1], [rand() < 0.5 ? 0 : 1, rand()]];
  for (const [fx, fy] of spots) {
    const cx = fx * W + (rand() - 0.5) * W * 0.15, cy = fy * H + (rand() - 0.5) * H * 0.15;
    const size = Math.min(W, H) * (0.1 + rand() * 0.08);
    shades.forEach((sh, layer) => {
      c.fillStyle = sh;
      for (let j = 0; j < 4; j++) blob(c, cx + (rand() - 0.5) * size * 2.4 + (0.5 - fx) * layer * size * 0.5, cy + (rand() - 0.5) * size * 1.2 + (0.5 - fy) * layer * size * 0.4, size * (0.75 - layer * 0.18) * (0.7 + rand() * 0.5), rand, 0.6);
    });
  }
  // Small stars in blues and purples, as in flat space art.
  const dots = ['#3b3bd6', '#5a4ff0', '#8a7bff', tint(color, 0.5)];
  for (let i = 0; i < 220; i++) { c.fillStyle = rgba(dots[Math.floor(rand() * dots.length)], 0.5 + rand() * 0.5); c.beginPath(); c.arc(rand() * W, rand() * H, rand() < 0.15 ? 2 : 1.1, 0, TAU); c.fill(); }
  // Bright stars with a cross and a ring.
  for (let i = 0; i < 8; i++) {
    const x = rand() * W, y = rand() * H, s = 4 + rand() * 7, col = tint(color, 0.55);
    c.strokeStyle = rgba(col, 0.5); c.lineWidth = 1;
    c.beginPath(); c.moveTo(x - s * 2.4, y); c.lineTo(x + s * 2.4, y); c.moveTo(x, y - s * 2.4); c.lineTo(x, y + s * 2.4); c.stroke();
    c.beginPath(); c.arc(x, y, s * 0.55, 0, TAU); c.stroke();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, 1.6, 0, TAU); c.fill();
  }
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
  const color = sys.star === 'E' ? '#ff9a5c' : sys.pin === 'homeworld' ? '#b48cff' : starColorOf(sys);
  const bd = cached(`bg${sys.id}:${Math.round(W)}x${Math.round(H)}`, W * SCALE, H * SCALE, (c) => { c.scale(SCALE, SCALE); paintBackdrop(c, W, H, color, rng(sys.id + 99)); });
  ctx.drawImage(bd, 0, 0, W, H);

  const cx = W / 2, cy = H / 2 + 10;
  const squash = 0.42;
  const rogue = sys.pin === 'homeworld';
  const maxR = Math.min(W / 2 - 40, (H / 2 - 50) / squash);
  const unit = Math.max(6, Math.min(W, H) / 40);
  const sr = rogue ? 0 : starRadius(sys, unit * 1.6);
  const inner = rogue ? 0 : sr * 2.2 + 24;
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
    ctx.strokeStyle = l.i === selected ? 'rgba(255,255,255,0.6)' : rgba(tint(color, 0.5), 0.22);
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
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r * (l.p.type === 8 ? 2.1 : 1.45) + 4, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    }
    // Name tag in a rounded pill.
    const label = l.p.station ? l.p.name : l.p.name === sys.name ? l.p.designation : l.p.name;
    ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    const ty = l.y + l.r * (l.p.type === 8 ? 1.4 : 1.35) + 16, tw = ctx.measureText(label).width + 12;
    ctx.fillStyle = l.i === selected ? 'rgba(255,255,255,0.95)' : 'rgba(10,8,34,0.75)';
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

const MOON_LOOKS: Look[] = [
  { base: '#b7aed6', dark: '#7f75a8', light: '#ddd6f5', accent: '#cfc6ee', glow: '#a99bff', size: 1 },
  { base: '#c9b9a8', dark: '#8f7f70', light: '#eadcca', accent: '#dccab6', glow: '#ffd8b0', size: 1 },
  { base: '#9fd6b8', dark: '#5f9f86', light: '#d0f5e2', accent: '#b8ead0', glow: '#8fffc8', size: 1 },
  { base: '#c49be0', dark: '#8a5fb0', light: '#e6d0f7', accent: '#d8b8ef', glow: '#d08fff', size: 1 },
];
function drawMoons(ctx: CanvasRenderingContext2D, p: Planet, seed: number, x: number, y: number, r: number, t: number, half: 'back' | 'front', light: number) {
  if (!p.moons) return;
  const rand = rng(seed);
  // Giants can have dozens of moons. Only the biggest few are drawn.
  for (let m = 0; m < Math.min(p.moons, 6); m++) {
    const dist = r * (1.7 + m * 0.45 + rand() * 0.2) * (p.type === 8 ? 1.5 : 1);
    const speed = 0.9 / (1 + m * 0.5);
    const a = rand() * TAU + t * speed;
    const mr = Math.max(1.6, r * (0.12 + rand() * 0.12));
    const look = MOON_LOOKS[Math.floor(rand() * MOON_LOOKS.length)];
    const behind = Math.sin(a) < 0;
    if ((half === 'back') !== behind) continue;
    const mx = x + Math.cos(a) * dist, my = y + Math.sin(a) * dist * 0.4;
    if (mr < 3) { ctx.fillStyle = look.base; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill(); continue; }
    litBody(ctx, mx, my, mr, 0, look, seed * 7 + m, light);
  }
}
