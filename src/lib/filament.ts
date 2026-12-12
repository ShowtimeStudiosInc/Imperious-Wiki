// The Filament view: the Galaxy Map zoomed all the way out, to the superclusters around the Gempire.
// The layout loosely follows the real map of nearby superclusters. The Gempire sits on the outer edge
// of the filament. The Milky Way sits in Virgo, with Sagittarius Dwarf Station in the small galaxy circling it.

import { rng } from './galaxy';

type Node = { name: string; x: number; y: number; size: number };
const NODES: Node[] = [
  { name: 'Virgo Supercluster', x: 0.50, y: 0.50, size: 0.07 },
  { name: 'Hydra Supercluster', x: 0.60, y: 0.57, size: 0.05 },
  { name: 'Centaurus Supercluster', x: 0.63, y: 0.44, size: 0.06 },
  { name: 'Perseus-Pisces Supercluster', x: 0.45, y: 0.64, size: 0.07 },
  { name: 'Pavo-Indus Supercluster', x: 0.32, y: 0.33, size: 0.05 },
  { name: 'Phoenix Supercluster', x: 0.17, y: 0.55, size: 0.05 },
  { name: 'Coma Supercluster', x: 0.80, y: 0.47, size: 0.06 },
  { name: 'Leo Supercluster', x: 0.87, y: 0.67, size: 0.05 },
  { name: 'Hercules Superclusters', x: 0.80, y: 0.17, size: 0.07 },
  { name: 'Ophiuchus Supercluster', x: 0.53, y: 0.09, size: 0.05 },
  { name: 'Columba Supercluster', x: 0.40, y: 0.92, size: 0.05 },
  { name: 'Shapley Concentration', x: 0.70, y: 0.30, size: 0.05 },
  { name: 'Sculptor Wall', x: 0.27, y: 0.48, size: 0.04 },
];
const LINKS: Array<[number, number]> = [
  [0, 1], [0, 2], [0, 3], [1, 2], [2, 6], [6, 7], [6, 8], [8, 9], [9, 4], [4, 0], [4, 12], [12, 5], [5, 3], [3, 10], [1, 7], [2, 11], [11, 8], [11, 6], [12, 3],
];
const VOIDS = [
  { name: 'Capricornus Void', x: 0.30, y: 0.16 }, { name: 'Microscopium Void', x: 0.43, y: 0.30 }, { name: 'Corona Borealis Void', x: 0.64, y: 0.24 },
  { name: 'Sculptor Void', x: 0.27, y: 0.62 }, { name: 'Fornax Void', x: 0.16, y: 0.70 }, { name: 'Canis Major Void', x: 0.52, y: 0.78 },
  { name: 'Columba Void', x: 0.31, y: 0.82 },
];

/** Where the Gempire sits: the outer edge of the filament, past the Hercules Superclusters. */
export const GEMPIRE_SPOT = { x: 0.95, y: 0.08 };
/** Where the Milky Way sits, with Sagittarius Dwarf Station beside it, inside the Virgo Supercluster. */
export const STATION_SPOT = { x: 0.515, y: 0.485 };

let dots: Array<{ x: number; y: number; a: number }> | null = null;
function buildDots() {
  const r = rng(424242);
  const g = () => (r() + r() + r() - 1.5) / 1.5;
  const out: Array<{ x: number; y: number; a: number }> = [];
  for (const n of NODES) for (let i = 0; i < 260 * (n.size / 0.05); i++) out.push({ x: n.x + g() * n.size, y: n.y + g() * n.size * 0.8, a: 0.35 + r() * 0.6 });
  for (const [a, b] of LINKS) {
    const A = NODES[a], B = NODES[b];
    const mx = (A.x + B.x) / 2 + (r() - 0.5) * 0.08, my = (A.y + B.y) / 2 + (r() - 0.5) * 0.08;
    for (let i = 0; i < 160; i++) {
      const t = r(), u = 1 - t;
      const x = u * u * A.x + 2 * u * t * mx + t * t * B.x, y = u * u * A.y + 2 * u * t * my + t * t * B.y;
      out.push({ x: x + g() * 0.012, y: y + g() * 0.012, a: 0.2 + r() * 0.5 });
    }
  }
  // A thin trail out to the edge, where the Gempire is.
  for (let i = 0; i < 220; i++) { const t = r(); out.push({ x: 0.80 + t * 0.15 + g() * 0.01, y: 0.17 - t * 0.09 + g() * 0.012, a: 0.2 + r() * 0.5 }); }
  for (let i = 0; i < 500; i++) out.push({ x: r(), y: r(), a: 0.08 + r() * 0.15 });
  return out;
}

export type FilamentHit = { id: 'gempire' | 'station'; x: number; y: number; r: number };
/** How the filament is panned and zoomed: z is the zoom (1 = the whole filament), px and py move it in pixels. */
export interface FView { z: number; px: number; py: number }
export const FILAMENT_MAX_ZOOM = 14;

/** Paints the whole view and returns the two places you can tap. */
export function drawFilament(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, hover: string | null, v: FView = { z: 1, px: 0, py: 0 }): FilamentHit[] {
  dots ??= buildDots();
  ctx.fillStyle = '#030208'; ctx.fillRect(0, 0, W, H);
  const pad = 30, S = Math.min(W - pad * 2, (H - pad * 2) * 1.07), ox = (W - S) / 2, oy = (H - S / 1.07) / 2;
  const X = (x: number) => (ox + x * S - W / 2) * v.z + W / 2 + v.px, Y = (y: number) => (oy + y * S / 1.07 - H / 2) * v.z + H / 2 + v.py;
  const ds = 1.3 * Math.sqrt(v.z);
  for (const d of dots) { const dx = X(d.x), dy = Y(d.y); if (dx < -2 || dy < -2 || dx > W + 2 || dy > H + 2) continue; ctx.fillStyle = `rgba(225,225,255,${d.a})`; ctx.fillRect(dx, dy, ds, ds); }
  ctx.textAlign = 'center';
  for (const v of VOIDS) { ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,110,130,0.55)'; ctx.fillText(v.name, X(v.x), Y(v.y)); }
  for (const n of NODES) { ctx.font = `600 ${Math.min(16, 11 + Math.log2(v.z))}px system-ui, sans-serif`; ctx.fillStyle = 'rgba(127,224,232,0.85)'; ctx.fillText(n.name, X(n.x), Y(n.y) + n.size * S * 0.9 * v.z + 12); }

  // Scale bar, fixed to the screen. Its label changes as you zoom.
  const bar = S * 0.11, mly = 100 / v.z;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(24, H - 22); ctx.lineTo(24 + bar, H - 22); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`${mly >= 10 ? Math.round(mly) : mly.toFixed(1)} million light years`, 24, H - 28);

  const hits: FilamentHit[] = [];
  // The Gempire.
  const gx = X(GEMPIRE_SPOT.x), gy = Y(GEMPIRE_SPOT.y), pulse = 1 + Math.sin(t * 2) * 0.15;
  const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, 26 * pulse); glow.addColorStop(0, 'rgba(242,205,106,0.8)'); glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(gx, gy, 26 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe7a3'; ctx.beginPath(); ctx.arc(gx, gy, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = hover === 'gempire' ? '#fff' : '#f2cd6a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(gx, gy, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = 'right'; ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#ffe7a3'; ctx.fillText('The Gempire', gx - 16, gy + 4);
  ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,231,163,0.75)'; ctx.fillText('Albia, Canopus Reach and Pallas. Tap to go back.', gx - 16, gy + 19);
  hits.push({ id: 'gempire', x: gx, y: gy, r: 24 });

  // Sagittarius Dwarf Station.
  const sx = X(STATION_SPOT.x), sy = Y(STATION_SPOT.y);
  ctx.strokeStyle = hover === 'station' ? '#fff' : '#f2cd6a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f2cd6a'; ctx.beginPath(); ctx.arc(sx, sy, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(159,196,255,0.7)'; ctx.beginPath(); ctx.ellipse(sx, sy, 16, 6, -0.4, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = 'right'; ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#cfe2ff'; ctx.fillText('The Milky Way', sx - 20, sy - 14);
  ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(207,226,255,0.8)'; ctx.fillText('Earth, and Sagittarius Dwarf Station. Tap to go there.', sx - 20, sy - 1);
  hits.push({ id: 'station', x: sx, y: sy, r: 24 });

  // A faint line showing how far apart they are.
  ctx.setLineDash([4, 6]); ctx.strokeStyle = 'rgba(242,205,106,0.3)'; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(sx, sy); ctx.stroke(); ctx.setLineDash([]);
  ctx.textAlign = 'left';
  return hits;
}
