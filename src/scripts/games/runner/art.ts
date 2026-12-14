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
  hairStyle: 'spiky' | 'bob' | 'braid' | 'puff' | 'long' | 'bun' | 'buzz' | 'mohawk';
  build?: number; // body width, 1 is normal, Quartz soldiers are bigger
  tall?: number; // 1 is short like a Ruby; tall gems like Jaspers and Zircons go higher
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

// Save the Light style: flat shapes, no outlines, one hard-edged darker tone on the shadow side.
function part(c: CanvasRenderingContext2D, path: () => void, fill: string, shade?: string, shadeShape?: () => void) {
  c.beginPath(); path(); c.fillStyle = fill; c.fill();
  if (shade && shadeShape) {
    c.save(); c.beginPath(); path(); c.clip();
    c.beginPath(); shadeShape(); c.fillStyle = shade; c.fill();
    c.restore();
  }
}

/** A tapered limb from a joint, pointing down at angle 0, ending in a round fist or a wedge boot. */
function arm(c: CanvasRenderingContext2D, x: number, y: number, len: number, w: number, ang: number, skin: string, fist: number) {
  c.save(); c.translate(x, y); c.rotate(ang);
  part(c, () => { c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.lineTo(w * 0.35, len); c.lineTo(-w * 0.35, len); c.closePath(); }, skin);
  part(c, () => c.arc(0, len + fist * 0.55, fist, 0, Math.PI * 2), skin);
  c.restore();
}
function leg(c: CanvasRenderingContext2D, x: number, y: number, len: number, w: number, ang: number, fill: string, boot: string, bootShade: string) {
  c.save(); c.translate(x, y); c.rotate(ang);
  part(c, () => { c.moveTo(-w / 2, -1); c.lineTo(w / 2, -1); c.lineTo(w * 0.38, len); c.lineTo(-w * 0.38, len); c.closePath(); }, fill);
  // Pointed wedge boot, toe forward
  part(c, () => { c.moveTo(-w * 0.45, len - 5); c.lineTo(w * 0.45, len - 5.5); c.lineTo(w * 0.5 + 1, len - 1); c.lineTo(w * 0.5 + 5.5, len + 1.2); c.lineTo(-w * 0.5, len + 1.2); c.closePath(); }, boot, bootShade, () => c.rect(-w, len - 0.4, w * 3, 3));
  c.restore();
}

function gemShape(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a: Avatar) {
  part(c, () => {
    c.moveTo(x - rx, y); c.lineTo(x - rx * 0.5, y - ry); c.lineTo(x + rx * 0.5, y - ry);
    c.lineTo(x + rx, y); c.lineTo(x + rx * 0.5, y + ry); c.lineTo(x - rx * 0.5, y + ry); c.closePath();
  }, a.gem, a.gemShade, () => c.rect(x - rx - 1, y + ry * 0.1, rx * 2 + 2, ry + 2));
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.beginPath(); c.moveTo(x - rx * 0.5, y - ry * 0.6); c.lineTo(x + rx * 0.2, y - ry * 0.6); c.lineTo(x - rx * 0.15, y); c.closePath(); c.fill();
}

const FACE = '#2a1420';

/** Draws a gem in the Save the Light style. Origin is the middle of the feet, facing right. */
export function drawAvatar(c: CanvasRenderingContext2D, a: Avatar, pose: Pose, t: number, scale = 1) {
  c.save();
  c.scale(scale, scale);
  c.lineJoin = 'round'; c.lineCap = 'round';
  const run = pose === 'run';
  const ph = t * 13;
  const bw = a.build ?? 1, tall = a.tall ?? 1;
  const legLen = 11 * (1 + (tall - 1) * 1.6), torsoH = 15 * (1 + (tall - 1) * 0.8);
  const bob = run ? -Math.abs(Math.sin(ph)) * 2 : pose === 'idle' ? Math.sin(t * 3) * 0.6 : 0;
  const legA = run ? Math.sin(ph) * 0.8 : pose === 'jump' ? -0.6 : pose === 'fall' ? 0.3 : pose === 'win' ? -0.15 : 0.08;
  const legB = run ? -Math.sin(ph) * 0.8 : pose === 'jump' ? 0.7 : pose === 'fall' ? -0.35 : pose === 'win' ? 0.2 : -0.12;
  const armA = run ? -Math.sin(ph) * 1.0 : pose === 'jump' ? -2.6 : pose === 'fall' ? -2.0 : pose === 'win' ? -2.1 : pose === 'hurt' ? -0.9 : -0.22;
  const armB = run ? Math.sin(ph) * 1.0 : pose === 'jump' ? -0.7 : pose === 'fall' ? -1.4 : pose === 'win' ? 2.1 : pose === 'hurt' ? 0.9 : 0.22;
  const fist = 4.6 * Math.min(1.25, bw);

  if (pose !== 'jump' && pose !== 'fall') {
    c.fillStyle = 'rgba(0,0,0,0.2)';
    c.beginPath(); c.ellipse(1, 0.8, 12 * bw, 2.6, 0, 0, Math.PI * 2); c.fill();
  }
  c.translate(0, bob);
  if (run) c.rotate(0.07);

  const hipY = -legLen;
  // Legs
  leg(c, -3.2 * bw, hipY, legLen, 6.5 * Math.min(bw, 1.25), legB, a.outfitShade, a.boots, a.boots);
  leg(c, 3.2 * bw, hipY, legLen, 6.5 * Math.min(bw, 1.25), legA, a.outfit, a.boots, a.outfitShade);

  // Everything above the hips
  c.translate(0, hipY + 11);
  const top = -11 - torsoH; // shoulder line
  // Back hair (behind the body)
  c.save(); c.translate(0, top + 25);
  backHair(c, a, t, run);
  c.restore();
  // Back arm
  arm(c, -6.5 * bw, top + 3, 10 * (1 + (tall - 1) * 0.9), 4 * Math.min(bw, 1.3), armB, a.skinShade, fist);
  // Torso: shoulders wide, waist in, hips out a little
  const sw = 9.5 * bw, ww = 7 * bw, hw = 8.5 * bw;
  part(c, () => {
    c.moveTo(-sw, top + 2); c.quadraticCurveTo(-sw, top, -sw + 3, top); c.lineTo(sw - 3, top); c.quadraticCurveTo(sw, top, sw, top + 2);
    c.lineTo(ww, top + torsoH * 0.6); c.lineTo(hw, -11); c.lineTo(-hw, -11); c.lineTo(-ww, top + torsoH * 0.6); c.closePath();
  }, a.outfit, a.outfitShade, () => c.rect(-sw - 1, top - 1, sw * 0.75, torsoH + 2));
  // Lower half of the uniform and the V collar
  part(c, () => { c.moveTo(-ww - 0.5, top + torsoH * 0.62); c.lineTo(ww + 0.5, top + torsoH * 0.62); c.lineTo(hw, -11); c.lineTo(-hw, -11); c.closePath(); }, a.outfitShade);
  c.fillStyle = a.trim; c.fillRect(-ww - 0.5, top + torsoH * 0.6 - 1.4, ww * 2 + 1, 2.4);
  part(c, () => { c.moveTo(-3.5, top); c.lineTo(0.5, top + 5.5); c.lineTo(4.5, top); c.closePath(); }, a.skin, a.skinShade, () => c.rect(-4, top, 3.5, 7));
  if (a.gemAt === 'chest') gemShape(c, 2.5, top + torsoH * 0.35, 3.4, 2.6, a);

  // Head (squarish, chin narrower), sitting on the shoulders
  c.save(); c.translate(0, top + 25);
  const hy = -36;
  part(c, () => c.rect(-1.5, hy + 9, 6, 6), a.skinShade);
  part(c, () => {
    c.moveTo(-12, hy - 10); c.quadraticCurveTo(-12, hy - 13, -9, hy - 13); c.lineTo(13, hy - 13); c.quadraticCurveTo(16, hy - 13, 16, hy - 10);
    c.lineTo(15, hy + 6); c.quadraticCurveTo(14, hy + 11, 9, hy + 11.5); c.lineTo(-5, hy + 11.5); c.quadraticCurveTo(-11, hy + 11, -12, hy + 5); c.closePath();
  }, a.skin, a.skinShade, () => c.rect(-13, hy - 14, 6.5, 27));

  // Face marks
  if (a.marks) {
    c.fillStyle = a.marks.color;
    if (a.marks.kind === 'spots') for (const [x, y, r] of [[-4, 4, 1.5], [-1.5, 7, 1.1], [-6, -1, 1.2], [13, 6, 1.1]]) { c.beginPath(); c.arc(x, hy + y, r, 0, Math.PI * 2); c.fill(); }
    else for (const [x, y] of [[-7, 1], [-5, 5], [13, 3]]) { c.beginPath(); c.moveTo(x - 2.5, hy + y - 0.5); c.lineTo(x + 2.5, hy + y - 1.8); c.lineTo(x + 2.2, hy + y); c.lineTo(x - 2.5, hy + y + 0.8); c.closePath(); c.fill(); }
  }

  // Eyes: plain dark ovals, thin brows
  c.fillStyle = FACE; c.strokeStyle = FACE; c.lineWidth = 1.3;
  const blink = pose !== 'hurt' && (t % 3.7) < 0.12;
  const e1 = 3, e2 = 10.5, ey = hy - 1;
  if (pose === 'hurt') {
    for (const ex of [e1, e2]) { c.beginPath(); c.moveTo(ex - 2, ey - 2); c.lineTo(ex + 2, ey + 2); c.moveTo(ex + 2, ey - 2); c.lineTo(ex - 2, ey + 2); c.stroke(); }
  } else if (blink || pose === 'win') {
    for (const ex of [e1, e2]) { c.beginPath(); c.moveTo(ex - 2, ey + 0.5); c.quadraticCurveTo(ex, ey - 2, ex + 2, ey + 0.5); c.stroke(); }
  } else {
    c.beginPath(); c.ellipse(e1, ey, 1.5, 2.9, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(e2, ey, 1.7, 3.1, 0, 0, Math.PI * 2); c.fill();
  }
  // Brows
  c.beginPath(); c.moveTo(e1 - 2.2, ey - 5); c.quadraticCurveTo(e1, ey - 6.3, e1 + 2, ey - 5.3); c.moveTo(e2 - 2, ey - 5.4); c.quadraticCurveTo(e2, ey - 6.6, e2 + 2.4, ey - 5); c.stroke();
  // Mouth: toothy grin when happy or jumping, small line otherwise
  const my = hy + 6;
  if (pose === 'jump' || pose === 'win') {
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(3, my - 1.8, 9, 4.2, [1, 1, 2.5, 2.5]); c.fill();
    c.strokeStyle = 'rgba(42,20,32,0.5)'; c.lineWidth = 0.7; c.beginPath(); for (const x of [5.5, 7.5, 9.5]) { c.moveTo(x, my - 1.8); c.lineTo(x, my + 2.4); } c.stroke();
  } else if (pose === 'hurt') {
    c.beginPath(); c.moveTo(4.5, my + 1.5); c.quadraticCurveTo(7, my - 0.5, 9.5, my + 1.5); c.stroke();
  } else {
    c.beginPath(); c.moveTo(4.5, my); c.quadraticCurveTo(7, my + 1.5, 9.5, my - 0.3); c.stroke();
  }

  frontHair(c, a);
  if (a.gemAt === 'forehead') gemShape(c, 6.5, -45, 3.2, 2.5, a);
  c.restore();

  // Front arm last, over the torso
  arm(c, 7 * bw, top + 3, 10 * (1 + (tall - 1) * 0.9), 4 * Math.min(bw, 1.3), armA, a.skin, fist);
  c.restore();
}

function backHair(c: CanvasRenderingContext2D, a: Avatar, t: number, run: boolean) {
  const sh = () => c.rect(-30, -70, 22, 70);
  if (a.hairStyle === 'braid') {
    const sw = Math.sin(t * (run ? 9 : 2.4)) * (run ? 3 : 1.5) - (run ? 3 : 0);
    for (let k = 0; k < 5; k++) {
      const bx = -11 - k * 1.2 + sw * (k / 4), by = -30 + k * 4.2;
      part(c, () => c.ellipse(bx, by, 3.6 - k * 0.25, 3, 0, 0, Math.PI * 2), k % 2 ? a.hairShade : a.hair);
    }
    part(c, () => c.roundRect(-14 + sw, -10, 4, 4, 1), a.trim);
  } else if (a.hairStyle === 'bob') {
    part(c, () => c.roundRect(-17, -52, 34, 32, [13, 13, 7, 7]), a.hair, a.hairShade, sh);
  } else if (a.hairStyle === 'puff') {
    part(c, () => c.roundRect(-19, -60, 38, 40, [16, 16, 12, 12]), a.hair, a.hairShade, sh);
  } else if (a.hairStyle === 'long') {
    const sw = Math.sin(t * (run ? 9 : 2.2)) * (run ? 2 : 1) - (run ? 2 : 0);
    part(c, () => { c.moveTo(-15, -48); c.quadraticCurveTo(-16, -54, 0, -54); c.quadraticCurveTo(14, -54, 13, -40); c.lineTo(10 + sw, -4); c.lineTo(-20 + sw, -6); c.closePath(); }, a.hair, a.hairShade, sh);
  } else if (a.hairStyle === 'bun') {
    part(c, () => c.arc(-4, -53, 7.5, 0, Math.PI * 2), a.hair, a.hairShade, () => c.rect(-12, -61, 8, 16));
  } else if (a.hairStyle === 'spiky') {
    const sw = Math.sin(t * (run ? 10 : 2.5)) * (run ? 3 : 1.2) - (run ? 4 : 0);
    part(c, () => { c.moveTo(-8, -46); c.quadraticCurveTo(-20 + sw, -52, -27 + sw, -43); c.quadraticCurveTo(-18 + sw, -42, -11, -36); c.closePath(); }, a.hairShade);
  }
}

function frontHair(c: CanvasRenderingContext2D, a: Avatar) {
  const sh = () => c.rect(-20, -70, 13, 40);
  if (a.hairStyle === 'spiky') {
    part(c, () => {
      c.moveTo(-13, -36); c.lineTo(-16, -48); c.lineTo(-9, -46); c.lineTo(-8, -56); c.lineTo(0, -49); c.lineTo(5, -58);
      c.lineTo(9, -49); c.lineTo(17, -52); c.lineTo(15, -44); c.lineTo(17, -40); c.lineTo(9, -43); c.lineTo(3, -40); c.lineTo(0, -44);
      c.lineTo(-6, -39); c.closePath();
    }, a.hair, a.hairShade, sh);
  } else if (a.hairStyle === 'bob' || a.hairStyle === 'puff') {
    const big = a.hairStyle === 'puff';
    part(c, () => {
      c.moveTo(-14, -30); c.lineTo(-14, big ? -54 : -48); c.quadraticCurveTo(-14, big ? -60 : -52, -6, big ? -60 : -52); c.lineTo(10, big ? -60 : -52);
      c.quadraticCurveTo(18, big ? -60 : -52, 18, big ? -52 : -46); c.lineTo(17, -42); c.lineTo(3, -44); c.lineTo(-6, -42); c.lineTo(-7, -30); c.closePath();
    }, a.hair, a.hairShade, sh);
  } else if (a.hairStyle === 'buzz' || a.hairStyle === 'mohawk') {
    part(c, () => { c.moveTo(-12, -38); c.lineTo(-12, -46); c.quadraticCurveTo(-11, -50, -6, -50); c.lineTo(13, -50); c.quadraticCurveTo(16, -50, 16, -46); c.lineTo(16, -43); c.lineTo(-6, -45); c.lineTo(-8, -37); c.closePath(); }, a.hair, a.hairShade, sh);
    if (a.hairStyle === 'mohawk') part(c, () => { c.moveTo(-10, -48); c.quadraticCurveTo(-16, -60, -6, -64); c.quadraticCurveTo(-2, -57, 4, -61); c.quadraticCurveTo(3, -54, 10, -50); c.closePath(); }, a.hair, a.hairShade, () => c.rect(-17, -66, 9, 20));
  } else {
    // long, braid and bun share a smooth swept fringe
    part(c, () => {
      c.moveTo(-13, -33); c.lineTo(-13, -46); c.quadraticCurveTo(-12, -51, -6, -51); c.lineTo(11, -51); c.quadraticCurveTo(17, -51, 16.5, -44);
      c.quadraticCurveTo(9, -47, 3, -43); c.lineTo(-3, -42); c.quadraticCurveTo(-8, -40, -8, -31); c.closePath();
    }, a.hair, a.hairShade, sh);
  }
}

// ---------- Wildlife ----------
function eye(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = OUT; c.beginPath(); c.arc(x + r * 0.25, y + r * 0.1, r * 0.55, 0, Math.PI * 2); c.fill();
}
function spike(c: CanvasRenderingContext2D, x: number, y: number, h: number, w: number, fill: string, shade: string, lean = 0) {
  part(c, () => { c.moveTo(x - w, y); c.lineTo(x + lean, y - h); c.lineTo(x + w, y); c.closePath(); }, fill, shade, () => c.rect(x + lean * 0.5, y - h - 1, w + 2, h + 2));
}

export function drawCrab(c: CanvasRenderingContext2D, t: number, flat = false) {
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = '#2a6a88';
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
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = '#8a3048';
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
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = '#6a5a8a';
  const flap = Math.abs(Math.sin(t * 14));
  for (const s of [-1, 1]) {
    c.save(); c.scale(s * (0.35 + flap * 0.65), 1);
    c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(16, -26, 20, -14); c.quadraticCurveTo(18, -6, 0, -9); c.closePath();
    c.fillStyle = 'rgba(200,240,255,0.55)'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0, -10); c.quadraticCurveTo(12, -4, 13, 2); c.quadraticCurveTo(6, 0, 0, -8); c.closePath();
    c.fillStyle = 'rgba(220,200,255,0.55)'; c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(3, -12); c.lineTo(15, -17); c.stroke();
    c.restore(); c.lineWidth = 2; c.strokeStyle = '#6a5a8a';
  }
  part(c, () => c.ellipse(0, -10, 3.5, 7, 0, 0, Math.PI * 2), '#6c5a8a', '#4e3f68', () => c.rect(-4, -10, 4, 8));
  c.beginPath(); c.moveTo(-1, -16); c.quadraticCurveTo(-4, -22, -6, -21); c.moveTo(1, -16); c.quadraticCurveTo(4, -22, 6, -21); c.stroke();
  c.fillStyle = '#fff6a8'; c.beginPath(); c.arc(-1.4, -14, 1.2, 0, Math.PI * 2); c.arc(1.4, -14, 1.2, 0, Math.PI * 2); c.fill();
  c.restore();
}

export function drawTortoise(c: CanvasRenderingContext2D, t: number, shell: boolean, spin = 0) {
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = '#6b6259';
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
  c.restore();
}

export function drawWorm(c: CanvasRenderingContext2D, t: number, up: number) {
  // up: 0 hidden, 1 fully out (about 1.6 tiles)
  if (up <= 0.01) return;
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = '#9c6a4e';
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
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = '#b8401e';
  const flap = Math.sin(t * 22);
  c.fillStyle = 'rgba(255,160,60,0.35)'; c.beginPath(); c.arc(0, -10, 11, 0, Math.PI * 2); c.fill();
  part(c, () => { c.moveTo(-9, -9); c.lineTo(-16, -6); c.lineTo(-15, -12); c.closePath(); }, '#ff7a3c', '#d65020', () => c.rect(-17, -9, 9, 4));
  part(c, () => c.ellipse(0, -10, 8, 6.5, 0, 0, Math.PI * 2), '#ff5a3c', '#d03a24', () => c.rect(-9, -10, 18, 8));
  part(c, () => { c.moveTo(-2, -12); c.lineTo(-8, -12 - flap * 9); c.lineTo(4, -12); c.closePath(); }, '#ffb35a', '#e08a30', () => c.rect(-9, -16, 6, 6));
  part(c, () => { c.moveTo(7, -11); c.lineTo(12, -9.5); c.lineTo(7, -8); c.closePath(); }, '#ffe08a');
  eye(c, 4, -12, 1.9);
  c.restore();
}

// Other gems for the Break Room's games. Original designs of server Gem-Types.
const base = { id: '', name: '', slug: '', blurb: '', perk: '', hearts: 3, speed: 1, float: false };
export const CAST: Record<string, Avatar> = {
  'smoky-quartz': { ...base, id: 'smoky-quartz', name: 'Smoky Quartz', slug: 'smoky-quartz',
    skin: '#a3897a', skinShade: '#806858', hair: '#3b2a24', hairShade: '#271b16', outfit: '#5a4a6a', outfitShade: '#443756',
    trim: '#f2c14e', boots: '#22182a', gem: '#8a6c5a', gemShade: '#5e4636', gemAt: 'chest', hairStyle: 'puff', build: 1.25, tall: 1.2 },
  zircon: { ...base, id: 'zircon', name: 'Zircon', slug: 'zircon',
    skin: '#7ab4e6', skinShade: '#5590c4', hair: '#1c3466', hairShade: '#11214a', outfit: '#1f2a4a', outfitShade: '#151d36',
    trim: '#e8d48a', boots: '#10162a', gem: '#d8eeff', gemShade: '#8fbbe6', gemAt: 'forehead', hairStyle: 'bun', build: 0.95, tall: 1.35 },
  citrine: { ...base, id: 'citrine', name: 'Citrine', slug: 'citrine',
    skin: '#f4cc54', skinShade: '#d4a836', hair: '#9a5a18', hairShade: '#74420e', outfit: '#6a3a1a', outfitShade: '#4e2a12',
    trim: '#fff0b0', boots: '#2a1a0e', gem: '#ffd860', gemShade: '#d9a020', gemAt: 'chest', hairStyle: 'mohawk', build: 1.3, tall: 1.25 },
  azurite: { ...base, id: 'azurite', name: 'Azurite', slug: 'azurite',
    skin: '#3c6fcf', skinShade: '#2b54a6', hair: '#0d1f4e', hairShade: '#081538', outfit: '#e8e4f0', outfitShade: '#c2bcd4',
    trim: '#2b54a6', boots: '#1c2540', gem: '#2a5ad8', gemShade: '#1a3a9a', gemAt: 'forehead', hairStyle: 'long', build: 0.95, tall: 1.35 },
  jasper: { ...base, id: 'jasper', name: 'Jasper', slug: 'jasper',
    skin: '#b44a3c', skinShade: '#903628', hair: '#2e120e', hairShade: '#1e0a08', outfit: '#3a2a2a', outfitShade: '#281c1c',
    trim: '#d98a4a', boots: '#1a1010', gem: '#d9573f', gemShade: '#a33a26', gemAt: 'chest', hairStyle: 'buzz', build: 1.45, tall: 1.55,
    marks: { kind: 'spots', color: '#7e2a20' } },
  agate: { ...base, id: 'agate', name: 'Agate', slug: 'agate',
    skin: '#c9a184', skinShade: '#a47e62', hair: '#4a2a22', hairShade: '#331c16', outfit: '#5a1f3a', outfitShade: '#42142a',
    trim: '#f2c14e', boots: '#1e0c16', gem: '#ecc8a8', gemShade: '#b8906e', gemAt: 'chest', hairStyle: 'bun', build: 1.1, tall: 1.4,
    marks: { kind: 'stripes', color: '#9c7458' } },
};
CAST['tigers-eye'] = AVATARS[2];

/** A small faceted gemstone, for poof animations and icons. */
export function drawGemstone(c: CanvasRenderingContext2D, a: Avatar, r: number) {
  c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = 'transparent';
  gemShape(c, 0, 0, r, r * 0.78, a);
  c.restore();
}
