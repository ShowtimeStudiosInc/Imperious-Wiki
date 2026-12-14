// Chibi art for the Break Room's gem games: big heads, small bodies, thick dark outlines,
// flat colors with one shade. Every character here is an original design of a server Gem-Type.
// Drawing origin is the middle of the feet. Facing right; flip the context to face left.

export const OUT = '#1e1424';

export interface Avatar {
  id: string;
  name: string;
  slug: string; // Gem-Type page
  blurb: string;
  perk: string;
  hearts: number;
  speed: number;
  float: boolean;
  skin: string; skinShade: string;
  hair: string; hairShade: string;
  outfit: string; outfitShade: string;
  trim: string;
  boots: string;
  gem: string; gemShade: string;
  gemAt: 'chest' | 'forehead';
  hairStyle: 'spiky' | 'bob' | 'braid';
  marks?: { kind: 'spots' | 'stripes'; color: string };
}

export const AVATARS: Avatar[] = [
  {
    id: 'carnelian', name: 'Carnelian', slug: 'carnelian',
    blurb: 'A Quartz soldier from the Kindergarten canyons. Takes a hit and keeps going.',
    perk: 'Tough: starts with 4 hearts.', hearts: 4, speed: 1, float: false,
    skin: '#e0623f', skinShade: '#b9452e', hair: '#5a1a1f', hairShade: '#3e1016',
    outfit: '#7d2232', outfitShade: '#5c1625', trim: '#f2c14e', boots: '#2b1d2b',
    gem: '#ff9a6a', gemShade: '#d9643c', gemAt: 'chest', hairStyle: 'spiky',
  },
  {
    id: 'ocean-jasper', name: 'Ocean Jasper', slug: 'ocean-jasper',
    blurb: 'A Jasper who stands watch on water worlds. Light on her feet for her size.',
    perk: 'Floaty: hold jump while falling to drift down slowly.', hearts: 3, speed: 1, float: true,
    skin: '#63b39e', skinShade: '#46907d', hair: '#1f4a5c', hairShade: '#143545',
    outfit: '#2b3f72', outfitShade: '#1f2f58', trim: '#eee5c8', boots: '#1b2238',
    gem: '#9fe3cf', gemShade: '#5fb8a0', gemAt: 'forehead', hairStyle: 'bob',
    marks: { kind: 'spots', color: '#2f7565' },
  },
  {
    id: 'tigers-eye', name: "Tiger's Eye", slug: 'tiger-s-eye',
    blurb: 'A night scout who keeps low and moves fast. Gone before you see her.',
    perk: 'Quick: runs faster than the others.', hearts: 3, speed: 1.18, float: false,
    skin: '#dca552', skinShade: '#b67f31', hair: '#3a2311', hairShade: '#26160a',
    outfit: '#2f2a2c', outfitShade: '#1f1b1d', trim: '#d9a83a', boots: '#171214',
    gem: '#d79a3a', gemShade: '#9c6419', gemAt: 'chest', hairStyle: 'braid',
    marks: { kind: 'stripes', color: '#6b3f16' },
  },
];

export type Pose = 'idle' | 'run' | 'jump' | 'fall' | 'hurt' | 'win';

function part(c: CanvasRenderingContext2D, path: () => void, fill: string, shade?: string, shadeShape?: () => void) {
  c.beginPath(); path(); c.fillStyle = fill; c.fill();
  if (shade && shadeShape) {
    c.save(); c.beginPath(); path(); c.clip();
    c.beginPath(); shadeShape(); c.fillStyle = shade; c.fill();
    c.restore();
  }
  c.beginPath(); path(); c.stroke();
}

function limb(c: CanvasRenderingContext2D, x: number, y: number, len: number, w: number, ang: number, fill: string, end?: string, endLen = 0) {
  c.save(); c.translate(x, y); c.rotate(ang);
  const r = w / 2;
  part(c, () => c.roundRect(-r, -r * 0.4, w, len + r * 0.4, r), fill);
  if (end) part(c, () => c.roundRect(-r - 0.6, len - endLen, w + 2.2, endLen + 1.4, [r * 0.6, r * 0.6, r, r * 0.6]), end);
  c.restore();
}

function gemShape(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a: Avatar) {
  part(c, () => {
    c.moveTo(x - rx, y); c.lineTo(x - rx * 0.5, y - ry); c.lineTo(x + rx * 0.5, y - ry);
    c.lineTo(x + rx, y); c.lineTo(x + rx * 0.5, y + ry); c.lineTo(x - rx * 0.5, y + ry); c.closePath();
  }, a.gem, a.gemShade, () => c.rect(x - rx - 1, y, rx * 2 + 2, ry + 2));
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath(); c.moveTo(x - rx * 0.45, y - ry * 0.55); c.lineTo(x, y - ry * 0.55); c.lineTo(x - rx * 0.2, y - ry * 0.1); c.closePath(); c.fill();
}

/** Draws a chibi gem. t is time in seconds, used for the run cycle, blinking and hair swing. */
export function drawAvatar(c: CanvasRenderingContext2D, a: Avatar, pose: Pose, t: number, scale = 1) {
  c.save();
  c.scale(scale, scale);
  c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = 2; c.strokeStyle = OUT;
  const run = pose === 'run';
  const ph = t * 13;
  const bob = run ? -Math.abs(Math.sin(ph)) * 2.2 : pose === 'idle' ? Math.sin(t * 3) * 0.7 : 0;
  const legA = run ? Math.sin(ph) * 0.75 : pose === 'jump' ? -0.5 : pose === 'fall' ? 0.25 : 0;
  const legB = run ? -Math.sin(ph) * 0.75 : pose === 'jump' ? 0.7 : pose === 'fall' ? -0.35 : 0;
  const armA = run ? -Math.sin(ph) * 0.9 : pose === 'jump' ? -2.5 : pose === 'fall' ? -1.9 : pose === 'win' ? -2.8 : 0.15;
  const armB = run ? Math.sin(ph) * 0.9 : pose === 'jump' ? -0.6 : pose === 'fall' ? -1.3 : pose === 'win' ? -2.6 : -0.15;
  const tilt = run ? 0.08 : 0;

  // Shadow under the feet, only when standing on something
  if (pose !== 'jump' && pose !== 'fall') {
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.beginPath(); c.ellipse(0, 0.5, 11, 2.6, 0, 0, Math.PI * 2); c.fill();
  }

  c.translate(0, bob);
  c.rotate(tilt);

  // Braid and back hair go behind everything
  if (a.hairStyle === 'braid') {
    const sw = Math.sin(t * (run ? 9 : 2.4)) * (run ? 3 : 1.5) - (run ? 3 : 0);
    for (let k = 0; k < 5; k++) {
      const bx = -11 - k * 1.2 + sw * (k / 4), by = -30 + k * 4.2;
      part(c, () => c.ellipse(bx, by, 3.6 - k * 0.25, 3, 0, 0, Math.PI * 2), a.hair, a.hairShade, () => c.rect(bx - 4, by, 8, 4));
    }
    part(c, () => c.roundRect(-12 - 2 + sw, -10, 4, 4, 1), a.trim);
  }
  if (a.hairStyle === 'bob') {
    part(c, () => c.roundRect(-15, -48, 28, 26, [12, 12, 6, 6]), a.hair, a.hairShade, () => c.rect(-16, -48, 12, 30));
  }
  if (a.hairStyle === 'spiky') {
    const sw = Math.sin(t * (run ? 10 : 2.5)) * (run ? 3 : 1.2) - (run ? 4 : 0);
    part(c, () => { c.moveTo(-9, -44); c.quadraticCurveTo(-20 + sw, -48, -25 + sw, -40); c.quadraticCurveTo(-18 + sw, -40, -12, -36); c.closePath(); }, a.hair, a.hairShade, () => c.rect(-26 + sw, -42, 16, 8));
  }

  // Back arm and back leg
  limb(c, -6, -21, 10, 5, armB, a.skinShade);
  limb(c, -3.5, -11, 10, 6, legB, a.outfitShade, a.boots, 4);

  // Torso
  part(c, () => c.roundRect(-8.5, -25, 17, 16, [6, 6, 4, 4]), a.outfit, a.outfitShade, () => c.rect(-10, -26, 7, 18));
  c.beginPath(); c.moveTo(-7.5, -12.5); c.lineTo(7.5, -12.5); c.lineWidth = 2.6; c.strokeStyle = a.trim; c.stroke();
  c.lineWidth = 2; c.strokeStyle = OUT;
  // Collar
  part(c, () => { c.moveTo(-4, -25); c.lineTo(0, -20.5); c.lineTo(4, -25); c.closePath(); }, a.trim);
  if (a.gemAt === 'chest') gemShape(c, 3, -18, 3.6, 2.8, a);

  // Front leg and front arm
  limb(c, 3.5, -11, 10, 6, legA, a.outfit, a.boots, 4);
  limb(c, 6.5, -21, 10, 5, armA, a.skin);

  // Head
  const hy = -36;
  part(c, () => c.ellipse(1.5, hy, 14, 13, 0, 0, Math.PI * 2), a.skin, a.skinShade, () => c.ellipse(-9, hy + 2, 9, 14, 0, 0, Math.PI * 2));
  // Ear on the back side
  part(c, () => c.ellipse(-9, hy + 1.5, 2.6, 3.4, 0, 0, Math.PI * 2), a.skin, a.skinShade, () => c.rect(-12, hy - 4, 3, 9));

  // Face marks
  if (a.marks) {
    c.save(); c.beginPath(); c.ellipse(1.5, hy, 13, 12, 0, 0, Math.PI * 2); c.clip();
    c.fillStyle = a.marks.color; c.strokeStyle = a.marks.color; c.lineWidth = 1.6;
    if (a.marks.kind === 'spots') for (const [x, y, r] of [[-5, -31, 1.6], [-2, -28, 1.1], [-7, -36, 1.2], [11, -29, 1.2]]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
    else for (const [x, y] of [[-6, -32], [-4, -28], [12, -31]]) { c.beginPath(); c.moveTo(x - 2.5, y - 1); c.quadraticCurveTo(x, y - 2.5, x + 2.5, y + 0.5); c.stroke(); }
    c.restore(); c.lineWidth = 2; c.strokeStyle = OUT;
  }

  // Eyes (three-quarter view: front eye larger)
  const blink = pose !== 'hurt' && (t % 3.7) < 0.12;
  c.fillStyle = OUT;
  if (pose === 'hurt') {
    c.lineWidth = 2;
    for (const ex of [1, 9]) { c.beginPath(); c.moveTo(ex - 2, hy - 2); c.lineTo(ex + 2, hy + 2); c.moveTo(ex + 2, hy - 2); c.lineTo(ex - 2, hy + 2); c.stroke(); }
  } else if (blink) {
    c.lineWidth = 2; c.beginPath(); c.moveTo(-0.5, hy + 1); c.lineTo(3, hy + 1); c.moveTo(7, hy + 1); c.lineTo(11.5, hy + 1); c.stroke();
  } else {
    c.beginPath(); c.ellipse(1.2, hy + 0.5, 2.5, 4, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(9.2, hy + 0.5, 3, 4.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(1.9, hy - 1.4, 1, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(10.2, hy - 1.6, 1.3, 0, Math.PI * 2); c.fill();
  }
  // Mouth
  c.lineWidth = 1.6; c.strokeStyle = OUT;
  if (pose === 'jump' || pose === 'win') { c.fillStyle = '#7a2230'; c.beginPath(); c.ellipse(7, hy + 7, 2, 1.8, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
  else if (pose === 'hurt') { c.beginPath(); c.moveTo(5, hy + 8); c.quadraticCurveTo(7, hy + 6, 9, hy + 8); c.stroke(); }
  else { c.beginPath(); c.moveTo(5, hy + 6.5); c.quadraticCurveTo(7, hy + 8, 9, hy + 6.3); c.stroke(); }
  // Cheek blush
  c.fillStyle = 'rgba(255,120,130,0.35)';
  c.beginPath(); c.ellipse(11.5, hy + 4.5, 2.2, 1.3, 0, 0, Math.PI * 2); c.fill();
  c.lineWidth = 2; c.strokeStyle = OUT;

  // Front hair
  if (a.hairStyle === 'spiky') {
    part(c, () => {
      c.moveTo(-12, -34); c.lineTo(-14, -45); c.lineTo(-8, -43); c.lineTo(-6, -52); c.lineTo(0, -46); c.lineTo(5, -53);
      c.lineTo(8, -45); c.lineTo(15, -47); c.lineTo(13, -40); c.quadraticCurveTo(8, -43, 4, -40); c.lineTo(1, -43);
      c.quadraticCurveTo(-4, -40, -6, -36); c.closePath();
    }, a.hair, a.hairShade, () => c.rect(-16, -54, 11, 22));
  } else if (a.hairStyle === 'bob') {
    part(c, () => {
      c.moveTo(-14, -30); c.quadraticCurveTo(-16, -50, 2, -50); c.quadraticCurveTo(17, -50, 16, -38);
      c.lineTo(12, -40); c.lineTo(10, -37); c.lineTo(6, -40); c.lineTo(3, -37); c.lineTo(-1, -40);
      c.quadraticCurveTo(-7, -38, -8, -28); c.closePath();
    }, a.hair, a.hairShade, () => c.rect(-16, -52, 10, 26));
  } else {
    part(c, () => {
      c.moveTo(-13, -32); c.quadraticCurveTo(-15, -50, 2, -50); c.quadraticCurveTo(16, -50, 15.5, -39);
      c.quadraticCurveTo(9, -45, 3, -41); c.quadraticCurveTo(0, -44, -3, -40); c.quadraticCurveTo(-8, -38, -9, -31); c.closePath();
    }, a.hair, a.hairShade, () => c.rect(-16, -52, 10, 22));
  }
  if (a.gemAt === 'forehead') gemShape(c, 4.5, -44.5, 3.4, 2.6, a);

  c.restore();
}

// ---------- Wildlife ----------
function eye(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = OUT; c.beginPath(); c.arc(x + r * 0.25, y + r * 0.1, r * 0.55, 0, Math.PI * 2); c.fill();
}
function spike(c: CanvasRenderingContext2D, x: number, y: number, h: number, w: number, fill: string, shade: string, lean = 0) {
  part(c, () => { c.moveTo(x - w, y); c.lineTo(x + lean, y - h); c.lineTo(x + w, y); c.closePath(); }, fill, shade, () => c.rect(x + lean * 0.5, y - h - 1, w + 2, h + 2));
}

export function drawCrab(c: CanvasRenderingContext2D, t: number, flat = false) {
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = OUT;
  if (flat) c.scale(1.15, 0.45);
  const step = Math.sin(t * 12) * 2;
  c.lineWidth = 2.5;
  for (const s of [-1, 1]) for (const k of [0, 1, 2]) { c.beginPath(); c.moveTo(s * (5 + k * 3), -6); c.lineTo(s * (10 + k * 3), -1 + (k % 2 ? step : -step) * 0.5); c.lineTo(s * (11 + k * 3), 0); c.stroke(); }
  c.lineWidth = 2;
  part(c, () => c.ellipse(0, -9, 13, 7, 0, 0, Math.PI * 2), '#3a8fb5', '#2a6a88', () => c.rect(-14, -9, 28, 8));
  spike(c, -6, -14, 8, 3, '#9fe8ff', '#5fb8d8', -1);
  spike(c, 0, -15, 11, 3.5, '#c6f4ff', '#7fcbe6');
  spike(c, 6, -14, 8, 3, '#9fe8ff', '#5fb8d8', 1);
  for (const s of [-1, 1]) part(c, () => c.ellipse(s * 15, -12 + step * 0.3, 4.5, 3.5, s * 0.4, 0, Math.PI * 2), '#3a8fb5', '#2a6a88', () => c.rect(s * 15 - 5, -12, 10, 5));
  c.beginPath(); c.moveTo(8, -13); c.lineTo(10, -20); c.moveTo(11, -12); c.lineTo(15, -18); c.stroke();
  if (!flat) { eye(c, 10, -21, 2.6); eye(c, 15.5, -19, 2.6); }
  c.restore();
}

export function drawShrimp(c: CanvasRenderingContext2D, t: number, colorIdx = 0) {
  const COLS = [['#e2506a', '#b33650'], ['#9a5be0', '#7240b0'], ['#4f9be0', '#3474b0'], ['#4fc27a', '#33935a']];
  const [f, s] = COLS[colorIdx % COLS.length];
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = OUT;
  const curl = Math.sin(t * 8) * 0.08;
  for (let k = 4; k >= 0; k--) {
    const a = -0.4 + k * 0.55 + curl * k, r = 9;
    const x = -Math.cos(a) * r * 0.9 - 2, y = -8 + Math.sin(a) * r * 0.7;
    part(c, () => c.ellipse(x, y, 4.6 - k * 0.4, 4 - k * 0.3, a, 0, Math.PI * 2), f, s, () => c.rect(x - 5, y, 10, 5));
    spike(c, x, y - 3, 4, 1.6, '#fff4f8', '#e8c8d8');
  }
  part(c, () => c.ellipse(6, -10, 6, 5, 0, 0, Math.PI * 2), f, s, () => c.rect(0, -10, 12, 6));
  c.beginPath(); c.moveTo(10, -13); c.quadraticCurveTo(16, -22, 20, -18); c.stroke();
  eye(c, 8, -12, 2.2);
  c.restore();
}

export function drawMoth(c: CanvasRenderingContext2D, t: number) {
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = OUT;
  const flap = Math.abs(Math.sin(t * 14));
  for (const s of [-1, 1]) {
    c.save(); c.scale(s * (0.35 + flap * 0.65), 1);
    c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(16, -26, 20, -14); c.quadraticCurveTo(18, -6, 0, -9); c.closePath();
    c.fillStyle = 'rgba(200,240,255,0.55)'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0, -10); c.quadraticCurveTo(12, -4, 13, 2); c.quadraticCurveTo(6, 0, 0, -8); c.closePath();
    c.fillStyle = 'rgba(220,200,255,0.55)'; c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(3, -12); c.lineTo(15, -17); c.stroke();
    c.restore(); c.lineWidth = 2; c.strokeStyle = OUT;
  }
  part(c, () => c.ellipse(0, -10, 3.5, 7, 0, 0, Math.PI * 2), '#6c5a8a', '#4e3f68', () => c.rect(-4, -10, 4, 8));
  c.beginPath(); c.moveTo(-1, -16); c.quadraticCurveTo(-4, -22, -6, -21); c.moveTo(1, -16); c.quadraticCurveTo(4, -22, 6, -21); c.stroke();
  c.fillStyle = '#fff6a8'; c.beginPath(); c.arc(-1.4, -14, 1.2, 0, Math.PI * 2); c.arc(1.4, -14, 1.2, 0, Math.PI * 2); c.fill();
  c.restore();
}

export function drawTortoise(c: CanvasRenderingContext2D, t: number, shell: boolean, spin = 0) {
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = OUT;
  if (!shell) {
    const step = Math.sin(t * 6) * 1.5;
    for (const x of [-8, 8]) part(c, () => c.roundRect(x - 3 + (x > 0 ? step : -step), -6, 6, 6, 2), '#8a9a5a', '#6a7a40', () => c.rect(x - 4, -3, 8, 4));
    part(c, () => c.ellipse(15, -10, 6, 5, 0, 0, Math.PI * 2), '#8a9a5a', '#6a7a40', () => c.rect(9, -10, 12, 6));
    eye(c, 17, -11.5, 2);
  }
  c.save(); if (spin) c.scale(1, 1);
  part(c, () => { c.moveTo(-14, -4); c.quadraticCurveTo(-14, -22, 0, -22); c.quadraticCurveTo(14, -22, 14, -4); c.closePath(); }, '#8d8378', '#6b6259', () => c.rect(-15, -12, 30, 9));
  // Geode opening with crystals inside
  const off = spin ? Math.sin(spin) * 6 : 0;
  c.save(); c.beginPath(); c.moveTo(-14, -4); c.quadraticCurveTo(-14, -22, 0, -22); c.quadraticCurveTo(14, -22, 14, -4); c.closePath(); c.clip();
  part(c, () => c.ellipse(off, -12, 6.5, 5.5, 0, 0, Math.PI * 2), '#5b2f86', '#3f1f60', () => c.rect(off - 7, -12, 14, 7));
  for (const [x, y] of [[-3, -10], [0, -15], [3, -11], [1, -8]]) spike(c, off + x, y + 3, 5, 1.6, '#d6a8ff', '#a070d8');
  c.restore(); c.restore();
  c.beginPath(); c.moveTo(-14, -4); c.lineTo(14, -4); c.stroke();
  c.restore();
}

export function drawWorm(c: CanvasRenderingContext2D, t: number, up: number) {
  // up: 0 hidden, 1 fully out (about 1.6 tiles)
  if (up <= 0.01) return;
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = OUT;
  const h = 46 * up;
  c.beginPath(); c.rect(-20, -h - 20, 40, h + 20); c.clip();
  const wig = Math.sin(t * 5) * 2;
  part(c, () => c.roundRect(-10 + wig * 0.3, -h, 20, h + 4, [10, 10, 0, 0]), '#c48a6a', '#9c6a4e', () => c.rect(-11, -h, 8, h + 5));
  for (let y = -h + 14; y < 0; y += 8) { c.beginPath(); c.moveTo(-9, y); c.quadraticCurveTo(0, y + 3, 9, y); c.stroke(); }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI - Math.PI;
    const x = Math.cos(a) * 7 + wig * 0.3, y = -h + 6 + Math.sin(a) * 4;
    spike(c, x, y + 1, 6, 1.8, '#f2f6ff', '#c8d4ea', Math.cos(a) * 2);
  }
  c.fillStyle = '#3a1020'; c.beginPath(); c.ellipse(wig * 0.3, -h + 7, 5, 2.4, 0, 0, Math.PI * 2); c.fill();
  c.restore();
}

export function drawFinch(c: CanvasRenderingContext2D, t: number) {
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = OUT;
  const flap = Math.sin(t * 22);
  c.fillStyle = 'rgba(255,160,60,0.35)'; c.beginPath(); c.arc(0, -10, 11, 0, Math.PI * 2); c.fill();
  part(c, () => { c.moveTo(-9, -9); c.lineTo(-16, -6); c.lineTo(-15, -12); c.closePath(); }, '#ff7a3c', '#d65020', () => c.rect(-17, -9, 9, 4));
  part(c, () => c.ellipse(0, -10, 8, 6.5, 0, 0, Math.PI * 2), '#ff5a3c', '#d03a24', () => c.rect(-9, -10, 18, 8));
  part(c, () => { c.moveTo(-2, -12); c.lineTo(-8, -12 - flap * 9); c.lineTo(4, -12); c.closePath(); }, '#ffb35a', '#e08a30', () => c.rect(-9, -16, 6, 6));
  part(c, () => { c.moveTo(7, -11); c.lineTo(12, -9.5); c.lineTo(7, -8); c.closePath(); }, '#ffe08a');
  eye(c, 4, -12, 1.9);
  c.restore();
}
