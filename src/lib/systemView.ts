// Draws one star system up close: the star in the middle, each planet on its orbit, and its moons.
// Planets are painted by their Galactic Class, so a gas giant has bands, an ocean world has clouds,
// a lava world has glowing cracks, and so on. Every look comes from a fixed seed.

import { rng, STAR_CLASSES, type Planet, type System } from './galaxy';

export interface PlanetHit { i: number; x: number; y: number; r: number }

const TAU = Math.PI * 2;

interface Look { base: string; dark: string; accent: string; size: number }
const LOOKS: Record<number, Look> = {
  0: { base: '#9a8f86', dark: '#4e4640', accent: '#6f655d', size: 1 },        // Rocky
  1: { base: '#d9a66b', dark: '#7a4f2b', accent: '#f1d3a1', size: 2.4 },      // Gas giant
  2: { base: '#8fd6e6', dark: '#2f6d86', accent: '#c7f0f7', size: 1.9 },      // Ice giant
  3: { base: '#b8b2ab', dark: '#5d5853', accent: '#8a847e', size: 0.6 },      // Dwarf
  4: { base: '#3a2422', dark: '#120808', accent: '#ff7a2a', size: 1 },        // Exotic (lava)
  5: { base: '#2f7fd8', dark: '#0f2f66', accent: '#ffffff', size: 1.15 },     // Ocean
  6: { base: '#e2bb78', dark: '#8a5f2c', accent: '#c4904c', size: 1 },        // Desert
  7: { base: '#3f9a4e', dark: '#173f22', accent: '#2f6fb8', size: 1.1 },      // Forest
  8: { base: '#e6cf8f', dark: '#7f6532', accent: '#f6ecc9', size: 2 },        // Ringed
  9: { base: '#a99ad8', dark: '#4a3e78', accent: '#d8cff7', size: 0.9 },      // Binary
  10: { base: '#3b3050', dark: '#120e1c', accent: '#7a66a8', size: 1.1 },     // Rogue
  11: { base: '#7a3e2e', dark: '#2a120c', accent: '#ff8a5a', size: 1.7 },     // Substellar
  12: { base: '#5fc7b4', dark: '#13383a', accent: '#f2f7d0', size: 1 },       // Hypothetical (tidally locked)
};

export function planetRadius(p: Planet, unit: number): number {
  return unit * LOOKS[p.type].size * (0.75 + p.size * 0.25);
}

/** Paints one planet at (x, y), lit from the direction of (lx, ly). */
export function drawPlanet(ctx: CanvasRenderingContext2D, p: Planet, seed: number, x: number, y: number, r: number, lx: number, ly: number, t: number) {
  const look = LOOKS[p.type];
  const rand = rng(seed);
  const light = Math.atan2(ly - y, lx - x);

  if (p.station) { drawStation(ctx, x, y, r, t, p.station === 'Reef'); return; }
  if (p.type === 8) drawRing(ctx, x, y, r, look, rand, 'back');

  if (p.type === 9) {
    // Two bodies circling each other.
    const a = t * 0.6 + rand() * TAU, d = r * 0.9;
    const r2 = r * 0.62;
    body(ctx, x + Math.cos(a) * d * 0.55, y + Math.sin(a) * d * 0.35, r2, look, rand, p.type, light, t);
    body(ctx, x - Math.cos(a) * d * 0.55, y - Math.sin(a) * d * 0.35, r2 * 0.85, { ...look, base: look.accent }, rand, p.type, light, t);
  } else {
    body(ctx, x, y, r, look, rand, p.type, light, t);
  }

  if (p.type === 8) drawRing(ctx, x, y, r, look, rand, 'front');
}

function body(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, look: Look, rand: () => number, type: number, light: number, t: number) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  ctx.fillStyle = look.base; ctx.fillRect(x - r, y - r, r * 2, r * 2);

  if (type === 1 || type === 2 || type === 8) {
    // Bands, with one storm spot on the big ones.
    const bands = 5 + Math.floor(rand() * 5);
    for (let i = 0; i < bands; i++) {
      const by = y - r + (i + rand() * 0.6) * (2 * r / bands);
      ctx.fillStyle = i % 2 ? look.dark + '66' : look.accent + '55';
      ctx.fillRect(x - r, by, r * 2, (r * 2 / bands) * (0.35 + rand() * 0.5));
    }
    if (type === 1 && rand() < 0.7) {
      ctx.fillStyle = '#c8573a99';
      ctx.beginPath(); ctx.ellipse(x + r * (rand() - 0.5), y + r * 0.3, r * 0.22, r * 0.12, 0, 0, TAU); ctx.fill();
    }
  } else if (type === 5 || type === 7) {
    // Land or sea patches, then drifting clouds.
    const n = 5 + Math.floor(rand() * 5);
    ctx.fillStyle = type === 5 ? '#3f9a5a' : look.accent;
    for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.ellipse(x + (rand() - 0.5) * r * 1.6, y + (rand() - 0.5) * r * 1.6, r * (0.12 + rand() * 0.25), r * (0.08 + rand() * 0.18), rand() * 3, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 5; i++) {
      const cx = x - r + ((rand() * 2 * r + t * 4) % (2 * r));
      ctx.beginPath(); ctx.ellipse(cx, y + (rand() - 0.5) * r * 1.5, r * 0.3, r * 0.06, 0, 0, TAU); ctx.fill();
    }
    if (type === 5) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(x - r, y - r, r * 2, r * 0.18); ctx.fillRect(x - r, y + r * 0.84, r * 2, r * 0.16); }
  } else if (type === 6) {
    // Dunes.
    ctx.strokeStyle = look.accent; ctx.lineWidth = Math.max(1, r * 0.06);
    for (let i = 0; i < 7; i++) {
      const dy = y - r + rand() * 2 * r;
      ctx.beginPath(); ctx.moveTo(x - r, dy);
      for (let k = 0; k <= 8; k++) ctx.lineTo(x - r + k * r / 4, dy + Math.sin(k + i) * r * 0.06);
      ctx.stroke();
    }
  } else if (type === 4) {
    // Lava cracks that glow.
    ctx.strokeStyle = look.accent; ctx.lineWidth = Math.max(1, r * 0.07);
    ctx.shadowColor = look.accent; ctx.shadowBlur = r * 0.4;
    for (let i = 0; i < 6; i++) {
      let px = x + (rand() - 0.5) * r * 1.6, py = y + (rand() - 0.5) * r * 1.6;
      ctx.beginPath(); ctx.moveTo(px, py);
      for (let k = 0; k < 4; k++) { px += (rand() - 0.5) * r * 0.7; py += (rand() - 0.5) * r * 0.7; ctx.lineTo(px, py); }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else if (type === 11) {
    // A dim, failed star: soft warm bands.
    for (let i = 0; i < 4; i++) { ctx.fillStyle = `rgba(255,140,90,${0.08 + rand() * 0.12})`; ctx.fillRect(x - r, y - r + i * r / 2, r * 2, r * 0.25); }
  } else if (type === 12) {
    // Tidally locked: a hot day side and a frozen night side.
    ctx.fillStyle = look.accent + '88';
    ctx.beginPath(); ctx.arc(x + Math.cos(light) * r * 0.5, y + Math.sin(light) * r * 0.5, r * 0.6, 0, TAU); ctx.fill();
  } else {
    // Craters for rocky, dwarf, rogue and binary bodies.
    const n = 6 + Math.floor(rand() * 8);
    for (let i = 0; i < n; i++) {
      const cr = r * (0.06 + rand() * 0.16);
      ctx.fillStyle = look.dark + '88';
      ctx.beginPath(); ctx.arc(x + (rand() - 0.5) * r * 1.6, y + (rand() - 0.5) * r * 1.6, cr, 0, TAU); ctx.fill();
    }
    if (type === 10) { ctx.fillStyle = look.accent + '44'; ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0, TAU); ctx.fill(); }
  }

  // Shade the side facing away from the star.
  const lxp = x + Math.cos(light) * r * 0.6, lyp = y + Math.sin(light) * r * 0.6;
  const shade = ctx.createRadialGradient(lxp, lyp, r * 0.1, x, y, r * 1.15);
  shade.addColorStop(0, 'rgba(255,255,255,0.12)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0.05)');
  shade.addColorStop(1, type === 10 ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.75)');
  ctx.fillStyle = shade; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  if (type === 4 || type === 11) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.5);
    g.addColorStop(0, look.accent + '44'); g.addColorStop(1, 'transparent');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, TAU); ctx.fill(); ctx.restore();
  } else if (type === 5 || type === 7 || type === 2) {
    ctx.strokeStyle = type === 7 ? 'rgba(140,220,255,0.35)' : 'rgba(160,220,255,0.45)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath(); ctx.arc(x, y, r * 1.03, 0, TAU); ctx.stroke();
  }
}

function drawStation(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, reef: boolean) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.15);
  const c = reef ? '#f6d8ef' : '#c9d2e8';
  ctx.strokeStyle = c; ctx.lineWidth = Math.max(2, r * 0.25);
  ctx.beginPath(); ctx.arc(0, 0, r * 1.3, 0, TAU); ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.12);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); ctx.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3); ctx.stroke(); }
  ctx.fillStyle = reef ? '#ffb8e0' : '#e8eefc'; ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, TAU); ctx.fill();
  ctx.fillStyle = reef ? '#7fe0c8' : '#8ab4ff';
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.fillRect(Math.cos(a) * r * 1.3 - 1.5, Math.sin(a) * r * 1.3 - 1.5, 3, 3); }
  ctx.restore();
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, look: Look, rand: () => number, half: 'back' | 'front') {
  const tilt = -0.35 + rand() * 0.2;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(tilt);
  ctx.beginPath();
  if (half === 'back') ctx.rect(-r * 3, -r * 3, r * 6, r * 3); else ctx.rect(-r * 3, 0, r * 6, r * 3);
  ctx.clip();
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = i % 2 ? look.accent + 'aa' : look.base + '88';
    ctx.lineWidth = Math.max(1, r * (0.12 + i * 0.03));
    ctx.beginPath(); ctx.ellipse(0, 0, r * (1.45 + i * 0.22), r * (0.38 + i * 0.06), 0, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

export function starRadius(sys: System, unit: number): number {
  const big: Record<string, number> = { O: 3, B: 2.6, A: 2.2, F: 1.9, G: 1.7, K: 1.5, M: 1.2, L: 1.1, T: 0.9, Y: 0.8, C: 2.4, S: 2.4, W: 2.2, D: 0.6, E: 1.2, P: 0.6, Q: 0.6, X: 1.6, R: 1.3 };
  return unit * (big[sys.star] ?? 1.5);
}

/** Paints a star. Black holes, pulsars and the rest each get their own look. */
export function drawStar(ctx: CanvasRenderingContext2D, sys: System, x: number, y: number, r: number, t: number) {
  const color = STAR_CLASSES[sys.star].color;
  if (sys.star === 'E') { drawBlackHole(ctx, x, y, r, t); return; }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 4);
  glow.addColorStop(0, color + 'aa'); glow.addColorStop(0.4, color + '33'); glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, TAU); ctx.fill();
  if (sys.star === 'P') {
    // Pulsar beams that sweep around.
    const a = t * 2.4;
    for (const s of [1, -1]) {
      const g = ctx.createLinearGradient(x, y, x + Math.cos(a) * r * 14 * s, y + Math.sin(a) * r * 14 * s);
      g.addColorStop(0, color + 'cc'); g.addColorStop(1, 'transparent');
      ctx.strokeStyle = g; ctx.lineWidth = r * 0.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 14 * s, y + Math.sin(a) * r * 14 * s); ctx.stroke();
    }
  }
  if (sys.star === 'W') {
    // Wolf-Rayet stars throw off shells of gas.
    for (let i = 1; i <= 3; i++) { ctx.strokeStyle = color + '22'; ctx.lineWidth = r * 0.3; ctx.beginPath(); ctx.arc(x, y, r * (1.6 + i * 0.9 + (t * 0.3) % 0.9), 0, TAU); ctx.stroke(); }
  }
  ctx.restore();
  const core = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
  core.addColorStop(0, '#ffffff'); core.addColorStop(0.5, color); core.addColorStop(1, color + 'cc');
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

/** A black hole: a black center, a bright ring of light bent around it, and a tilted disk. */
export function drawBlackHole(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, warm = '#ffb36b') {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y, r, x, y, r * 4.5);
  glow.addColorStop(0, warm + '88'); glow.addColorStop(0.35, warm + '22'); glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 4.5, 0, TAU); ctx.fill();
  // Back half of the disk.
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.25);
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = i % 2 ? '#ffd9a0aa' : warm + '99'; ctx.lineWidth = Math.max(1, r * 0.22);
    ctx.beginPath(); ctx.ellipse(0, 0, r * (1.7 + i * 0.35), r * (0.42 + i * 0.08), 0, Math.PI, TAU); ctx.stroke();
  }
  ctx.restore();
  // Light bent over the top.
  ctx.strokeStyle = '#ffe6b8'; ctx.lineWidth = Math.max(1, r * 0.18);
  ctx.beginPath(); ctx.arc(x, y, r * 1.18, 0, TAU); ctx.stroke();
  ctx.restore();
  // The black center.
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  // Front half of the disk, in front of the center.
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.rotate(-0.25);
  const spin = (t * 0.8) % TAU;
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = i % 2 ? '#ffd9a0cc' : warm + 'bb'; ctx.lineWidth = Math.max(1, r * 0.22);
    ctx.beginPath(); ctx.ellipse(0, 0, r * (1.7 + i * 0.35), r * (0.42 + i * 0.08), 0, 0, Math.PI); ctx.stroke();
  }
  ctx.fillStyle = '#fff6e0';
  for (let k = 0; k < 3; k++) { const a = spin + k * 2.1; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 2.1, Math.sin(a) * r * 0.5, Math.max(1, r * 0.09), 0, TAU); ctx.fill(); }
  ctx.restore();
}

/**
 * Paints the whole system and returns where each planet landed, for clicks.
 * The orbits are squashed a little so the view feels tilted, like looking across the system.
 */
export function drawSystem(ctx: CanvasRenderingContext2D, W: number, H: number, sys: System, planets: Planet[], t: number, selected: number | null, hovered: number | null): PlanetHit[] {
  ctx.fillStyle = '#05040b'; ctx.fillRect(0, 0, W, H);
  const bg = rng(sys.id + 99);
  for (let i = 0; i < 220; i++) { ctx.fillStyle = `rgba(220,220,255,${0.1 + bg() * 0.45})`; ctx.fillRect(bg() * W, bg() * H, bg() < 0.1 ? 2 : 1, 1); }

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

  // Orbit lines.
  for (const l of layout) {
    if (!l.orbit) continue;
    ctx.strokeStyle = l.i === selected ? 'rgba(255,255,255,0.45)' : 'rgba(170,160,255,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, cy, l.orbit, l.orbit * squash, 0, 0, TAU); ctx.stroke();
  }

  // Draw back to front so nearer planets overlap farther ones, with the star in its place.
  const items: Array<{ y: number; draw: () => void }> = layout.map((l) => ({ y: l.y, draw: () => {
    drawMoons(ctx, l.p, sys.id * 131 + l.i, l.x, l.y, l.r, t, 'back');
    drawPlanet(ctx, l.p, sys.id * 977 + l.i * 13, l.x, l.y, l.r, rogue ? l.x - 100 : cx, rogue ? l.y - 100 : cy, t);
    drawMoons(ctx, l.p, sys.id * 131 + l.i, l.x, l.y, l.r, t, 'front');
    if (l.i === selected || l.i === hovered) {
      ctx.strokeStyle = l.i === selected ? '#ffffff' : 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(l.x, l.y, l.r * (l.p.type === 8 ? 2.1 : 1.35) + 4, 0, TAU); ctx.stroke();
    }
    ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = l.i === selected ? '#ffffff' : 'rgba(225,220,255,0.8)';
    ctx.fillText(l.p.station ? l.p.name : l.p.name === sys.name ? l.p.designation : `${l.p.name}`, l.x, l.y + l.r * (l.p.type === 8 ? 1.4 : 1) + 16);
    ctx.textAlign = 'left';
  } }));
  if (!rogue) items.push({ y: cy, draw: () => drawStar(ctx, sys, cx, cy, sr, t) });
  items.sort((a, b) => a.y - b.y).forEach((it) => it.draw());

  for (const l of layout) hits.push({ i: l.i, x: l.x, y: l.y, r: Math.max(l.r * (l.p.type === 8 ? 2 : 1.3), 14) });
  return hits;
}

function drawMoons(ctx: CanvasRenderingContext2D, p: Planet, seed: number, x: number, y: number, r: number, t: number, half: 'back' | 'front') {
  if (!p.moons) return;
  const rand = rng(seed);
  for (let m = 0; m < p.moons; m++) {
    const dist = r * (1.6 + m * 0.45 + rand() * 0.2) * (p.type === 8 ? 1.5 : 1);
    const speed = 0.9 / (1 + m * 0.5);
    const a = rand() * TAU + t * speed;
    const mr = Math.max(1.4, r * (0.12 + rand() * 0.12));
    const shade = 150 + Math.floor(rand() * 70);
    const behind = Math.sin(a) < 0;
    if ((half === 'back') !== behind) continue;
    const mx = x + Math.cos(a) * dist, my = y + Math.sin(a) * dist * 0.4;
    ctx.fillStyle = `rgb(${shade},${shade - 10},${shade - 20})`;
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
  }
}
