// Warp Runner: a side-scrolling platformer. Pick a gem, run and jump through four colonies,
// bounce on wildlife, break crates for shards, and reach the warp pad at the end of each level.

import { store, unlock } from '../common';
import { AVATARS, drawAvatar, drawCrab, drawShrimp, drawMoth, drawTortoise, drawWorm, drawFinch, OUT, type Avatar, type Pose } from './art';
import { LEVELS, ROWS, type Theme } from './levels';

const T = 32;
const VW = 18 * T, VH = ROWS * T;
const G = 1900, JUMP = 790, MAXFALL = 760;
const SOLID = new Set(['#', '=', '?', 'B', 'x']);

type Kind = 'crab' | 'shrimp' | 'moth' | 'tortoise' | 'shell' | 'worm' | 'finch' | 'mover' | 'item' | 'pop';
interface Ent {
  kind: Kind; x: number; y: number; w: number; h: number; vx: number; vy: number;
  dir: number; t: number; alive: boolean; onGround: boolean; ox: number; oy: number;
  vert?: boolean; range?: number; dx?: number; dy?: number; state?: number; dead?: number; color?: number; safe?: number;
}

interface Save { avatar: string; unlocked: number; best: Record<number, { shards: number; big: boolean[]; time: number }> }

const THEMES: Record<Theme, { sky: [string, string]; far: string; mid: string; ground: string; groundDark: string; crust: string; block: string; blockDark: string; deco: string }> = {
  canyon: { sky: ['#ffd39a', '#ff8f62'], far: '#d77a55', mid: '#b5533a', ground: '#b9573a', groundDark: '#8e3f2a', crust: '#f0a05a', block: '#d98a5a', blockDark: '#a65f3a', deco: '#6e2a1e' },
  outpost: { sky: ['#4a3470', '#b86a8c'], far: '#5a4678', mid: '#3c2f58', ground: '#5d5574', groundDark: '#433c58', crust: '#a79cc4', block: '#8a84a6', blockDark: '#5f597a', deco: '#2a2240' },
  caves: { sky: ['#0b0d1e', '#1a1d3a'], far: '#15193a', mid: '#1f2448', ground: '#2c3050', groundDark: '#1c1f38', crust: '#5bc4c8', block: '#4a5078', blockDark: '#30355a', deco: '#5bc4c8' },
  lava: { sky: ['#2a0a14', '#8a2a14'], far: '#4a1418', mid: '#2e0e12', ground: '#3d2b2b', groundDark: '#2a1c1c', crust: '#d9643a', block: '#5c4440', blockDark: '#3c2c2a', deco: '#ff7a2a' },
};

export function initRunner(root: HTMLElement) {
  const wrap = root.querySelector<HTMLElement>('.wr-wrap')!;
  const cv = root.querySelector<HTMLCanvasElement>('#wr-canvas')!;
  const ov = root.querySelector<HTMLElement>('#wr-ov')!;
  const c = cv.getContext('2d')!;

  const save: Save = store.get<Save>('wr-save', { avatar: 'carnelian', unlocked: 0, best: {} });
  const persist = () => store.set('wr-save', save);
  let av: Avatar = AVATARS.find((a) => a.id === save.avatar) ?? AVATARS[0];

  // ---------- state ----------
  let mode: 'menu' | 'play' | 'pause' | 'clear' = 'menu';
  let li = 0, map: string[][] = [], W = 0, ents: Ent[] = [];
  let theme = THEMES.canyon;
  let shards = 0, totalShards = 0, big: boolean[] = [false, false, false], bigPos: [number, number][] = [];
  let deaths = 0, clock = 0, camX = 0, banner = 0, fade = 0, winT = 0;
  let spawn = { x: 0, y: 0 }, checkpoints: { x: number; y: number; on: boolean }[] = [], goal = { x: 0, y: 0 };
  const P = { x: 0, y: 0, w: 18, h: 40, vx: 0, vy: 0, onGround: false, coyote: 0, buffer: 0, face: 1, hurt: 0, inv: 0, bubble: false, hearts: 3, ride: null as Ent | null, t: 0, cut: false, dead: 0 };
  const keys = { left: false, right: false, jump: false };
  let jumpWas = false;

  // ---------- level setup ----------
  function load(i: number) {
    li = i;
    const L = LEVELS[i];
    theme = THEMES[L.theme];
    map = L.map.map((r) => [...r]);
    W = map[0].length;
    ents = []; checkpoints = []; bigPos = []; shards = 0; totalShards = 0; big = [false, false, false];
    const mk = (kind: Kind, x: number, y: number, w: number, h: number, extra: Partial<Ent> = {}): Ent =>
      ({ kind, x, y, w, h, vx: 0, vy: 0, dir: -1, t: Math.random() * 3, alive: true, onGround: false, ox: x, oy: y, ...extra });
    let shrimpN = 0;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < W; x++) {
      const ch = map[y][x], px = x * T, py = y * T;
      let clear = true;
      if (ch === 'P') spawn = { x: px + 7, y: py + T - P.h };
      else if (ch === 'k') checkpoints.push({ x: px, y: py, on: false });
      else if (ch === 'G') goal = { x: px, y: py };
      else if (ch === 'c') ents.push(mk('crab', px + 2, py + 12, 28, 20, { vx: -40 }));
      else if (ch === 's') ents.push(mk('shrimp', px + 4, py + 14, 24, 18, { color: shrimpN++ }));
      else if (ch === 'm') ents.push(mk('moth', px + 4, py + 6, 24, 18));
      else if (ch === 't') ents.push(mk('tortoise', px, py + 10, 30, 22, { vx: -26 }));
      else if (ch === 'w') ents.push(mk('worm', px + 6, py + T, 20, 0, { state: 0, t: Math.random() * 2 }));
      else if (ch === 'f') ents.push(mk('finch', px + 6, py + 8, 20, 16, { state: 0 }));
      else if (ch === 'M') ents.push(mk('mover', px, py, 3 * T, 12, { range: 3 * T }));
      else if (ch === 'V') ents.push(mk('mover', px, py, 3 * T, 12, { range: 4 * T, vert: true }));
      else if (ch === '*') { bigPos.push([x, y]); clear = false; }
      else { clear = false; if (ch === 'o' || ch === '?') totalShards++; }
      if (clear) map[y][x] = '.';
    }
    reset(true);
    banner = 2.6; clock = 0; deaths = 0; winT = 0;
  }
  function reset(full: boolean) {
    const cp = [...checkpoints].reverse().find((k) => k.on);
    P.x = cp ? cp.x + 7 : spawn.x; P.y = cp ? cp.y + T - P.h : spawn.y;
    P.vx = 0; P.vy = 0; P.hurt = 0; P.inv = 1; P.bubble = false; P.hearts = av.hearts; P.ride = null; P.dead = 0;
    camX = Math.max(0, P.x - VW * 0.35);
    if (full) fade = 0;
  }

  // ---------- tiles ----------
  const tile = (tx: number, ty: number) => (tx < 0 || tx >= W ? '#' : ty < 0 || ty >= ROWS ? '.' : map[ty][tx]);
  const solidAt = (tx: number, ty: number) => SOLID.has(tile(tx, ty));

  function moveX(e: { x: number; y: number; w: number; h: number; vx: number }, dx: number) {
    e.x += dx;
    const y0 = Math.floor(e.y / T), y1 = Math.floor((e.y + e.h - 1) / T);
    if (dx > 0) {
      const tx = Math.floor((e.x + e.w) / T);
      for (let ty = y0; ty <= y1; ty++) if (solidAt(tx, ty)) { e.x = tx * T - e.w - 0.01; e.vx = 0; return true; }
    } else if (dx < 0) {
      const tx = Math.floor(e.x / T);
      for (let ty = y0; ty <= y1; ty++) if (solidAt(tx, ty)) { e.x = (tx + 1) * T + 0.01; e.vx = 0; return true; }
    }
    return false;
  }
  function moveY(e: { x: number; y: number; w: number; h: number; vy: number; onGround: boolean }, dy: number, onHead?: (tx: number, ty: number) => void) {
    const prevBottom = e.y + e.h;
    e.y += dy; e.onGround = false;
    const x0 = Math.floor((e.x + 1) / T), x1 = Math.floor((e.x + e.w - 1) / T);
    if (dy > 0) {
      const ty = Math.floor((e.y + e.h) / T);
      for (let tx = x0; tx <= x1; tx++) {
        const ch = tile(tx, ty);
        if (SOLID.has(ch) || (ch === '-' && prevBottom <= ty * T + 0.5)) { e.y = ty * T - e.h; e.vy = 0; e.onGround = true; return; }
      }
    } else if (dy < 0) {
      const ty = Math.floor(e.y / T);
      const hit: number[] = [];
      for (let tx = x0; tx <= x1; tx++) if (solidAt(tx, ty)) hit.push(tx);
      if (hit.length) {
        e.y = (ty + 1) * T; e.vy = 0;
        if (onHead) {
          const mid = (e.x + e.w / 2) / T;
          hit.sort((a, b) => Math.abs(a + 0.5 - mid) - Math.abs(b + 0.5 - mid));
          onHead(hit[0], ty);
        }
      }
    }
  }
  const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  function bump(tx: number, ty: number) {
    const ch = tile(tx, ty);
    if (ch === '?') {
      map[ty][tx] = 'x'; shards++;
      ents.push({ kind: 'pop', x: tx * T + 8, y: ty * T - 8, w: 16, h: 16, vx: 0, vy: -320, dir: 1, t: 0, alive: true, onGround: false, ox: 0, oy: 0 });
    } else if (ch === 'B') {
      map[ty][tx] = 'x';
      ents.push({ kind: 'item', x: tx * T + 4, y: ty * T, w: 24, h: 24, vx: 0, vy: 0, dir: 1, t: 0, alive: true, onGround: false, ox: tx * T + 4, oy: ty * T - T });
    }
    // Anything standing on a bumped crate gets knocked off
    for (const e of ents) if (e.alive && ['crab', 'shrimp', 'tortoise'].includes(e.kind) && Math.abs(e.y + e.h - ty * T) < 3 && e.x + e.w > tx * T && e.x < tx * T + T) kill(e, true);
  }

  function kill(e: Ent, flip = false) {
    e.alive = false; e.dead = 0.6; e.vy = flip ? -300 : 0;
  }

  // ---------- damage ----------
  function hurt() {
    if (P.inv > 0 || P.dead) return;
    if (P.bubble) { P.bubble = false; P.inv = 1.2; P.vy = -300; popFx(P.x + P.w / 2, P.y + P.h / 2, '#ffb3d9'); return; }
    P.hearts--; P.inv = 1.3; P.hurt = 0.35; P.vy = -360; P.vx = -P.face * 180;
    if (P.hearts <= 0) die();
  }
  function die() {
    if (P.dead) return;
    P.dead = 1.1; deaths++; P.vy = -420; P.vx = 0;
  }
  const fx: { x: number; y: number; t: number; color: string }[] = [];
  function popFx(x: number, y: number, color: string) { fx.push({ x, y, t: 0, color }); }

  // ---------- update ----------
  function update(dt: number) {
    clock += dt; P.t += dt; banner = Math.max(0, banner - dt);
    if (P.dead) {
      P.dead -= dt; P.vy = Math.min(P.vy + G * dt, MAXFALL); P.y += P.vy * dt;
      if (P.dead <= 0) { P.dead = 0; reset(false); }
      updateEnts(dt);
      return;
    }
    if (winT) { winT += dt; if (winT > 1.6) finish(); return; }

    // Movers first, so riders move with them
    for (const e of ents) if (e.kind === 'mover') {
      e.t += dt;
      const off = (1 - Math.cos(e.t * 1.2)) / 2 * e.range!;
      const nx = e.vert ? e.ox : e.ox + off, ny = e.vert ? e.oy - off : e.oy;
      e.dx = nx - e.x; e.dy = ny - e.y; e.x = nx; e.y = ny;
    }
    if (P.ride) { P.x += P.ride.dx!; P.y += P.ride.dy!; }

    const max = 215 * av.speed;
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const acc = P.onGround ? 1500 : 1050;
    if (P.hurt > 0) P.hurt -= dt;
    else if (dir) { P.vx += dir * acc * dt; P.face = dir; if (Math.sign(P.vx) !== dir && P.onGround) P.vx += dir * 900 * dt; }
    else if (P.onGround) { const d = 1700 * dt; P.vx = Math.abs(P.vx) <= d ? 0 : P.vx - Math.sign(P.vx) * d; }
    P.vx = Math.max(-max, Math.min(max, P.vx));

    if (keys.jump && !jumpWas) P.buffer = 0.13;
    jumpWas = keys.jump;
    P.buffer -= dt; P.coyote -= dt;
    if (P.onGround || P.ride) P.coyote = 0.1;
    if (P.buffer > 0 && P.coyote > 0) { P.vy = -JUMP; P.buffer = 0; P.coyote = 0; P.ride = null; P.cut = false; }
    if (!keys.jump && P.vy < -220 && !P.cut) { P.vy *= 0.45; P.cut = true; }
    const floating = av.float && keys.jump && P.vy > 0;
    P.vy = Math.min(P.vy + G * (floating ? 0.32 : 1) * dt, floating ? 130 : MAXFALL);

    moveX(P, P.vx * dt);
    const prevBottom = P.y + P.h;
    if (P.ride) { P.vy = Math.max(P.vy, 0); }
    moveY(P, P.vy * dt, bump);
    // Landing on moving platforms
    P.ride = null;
    if (P.vy >= 0) for (const e of ents) if (e.kind === 'mover' && P.x + P.w > e.x + 2 && P.x < e.x + e.w - 2 && prevBottom <= e.y + 6 && P.y + P.h >= e.y) {
      P.y = e.y - P.h; P.vy = 0; P.onGround = true; P.ride = e;
    }
    P.inv = Math.max(0, P.inv - dt);

    // Pickups and hazards from tiles
    const x0 = Math.floor(P.x / T), x1 = Math.floor((P.x + P.w) / T), y0 = Math.floor(P.y / T), y1 = Math.floor((P.y + P.h) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const ch = tile(tx, ty);
      if (ch === 'o') { map[ty][tx] = '.'; shards++; }
      else if (ch === '*') { const k = bigPos.findIndex(([bx, by]) => bx === tx && by === ty); if (k >= 0) big[k] = true; map[ty][tx] = '.'; popFx(tx * T + 16, ty * T + 16, '#ffe27a'); }
      else if (ch === '^' && P.y + P.h > ty * T + 14) hurt();
      else if (ch === '~' && P.y + P.h > ty * T + 8) die();
    }
    if (P.y > VH + 40) die();
    for (const k of checkpoints) if (!k.on && P.x + P.w > k.x && P.x < k.x + T && Math.abs(P.y + P.h - (k.y + T)) < T) { k.on = true; popFx(k.x + 16, k.y + 20, '#9ff0ff'); }
    if (P.x + P.w > goal.x + 8 && P.x < goal.x + 2 * T - 8 && P.y + P.h > goal.y) { winT = 0.001; P.vx = 0; }

    updateEnts(dt);
    // Camera
    const target = P.x + P.w / 2 - VW * 0.4 + P.face * 30;
    camX += (target - camX) * Math.min(1, dt * 6);
    camX = Math.max(0, Math.min(W * T - VW, camX));
  }

  function updateEnts(dt: number) {
    for (const e of ents) {
      e.t += dt;
      if (!e.alive) { if (e.dead) { e.dead -= dt; e.vy += G * dt; e.y += e.vy * dt; } continue; }
      if (e.x < camX - 200 || e.x > camX + VW + 200) { if (e.kind !== 'shell') continue; }
      switch (e.kind) {
        case 'crab': case 'tortoise': {
          e.vy = Math.min(e.vy + G * dt, MAXFALL);
          const sp = e.kind === 'crab' ? 42 : 26;
          if (moveX(e, e.dir * sp * dt)) e.dir *= -1;
          moveY(e, e.vy * dt);
          // Turn at ledges
          const ahead = Math.floor((e.dir > 0 ? e.x + e.w + 2 : e.x - 2) / T), below = Math.floor((e.y + e.h + 2) / T);
          if (e.onGround && !solidAt(ahead, below) && tile(ahead, below) !== '-') e.dir *= -1;
          break;
        }
        case 'shell': {
          e.vy = Math.min(e.vy + G * dt, MAXFALL);
          if (e.vx && moveX(e, e.vx * dt)) e.vx = -e.vx;
          else if (!e.vx) moveX(e, 0);
          moveY(e, e.vy * dt);
          e.safe = Math.max(0, (e.safe ?? 0) - dt);
          if (e.vx) for (const o of ents) if (o !== e && o.alive && ['crab', 'shrimp', 'tortoise', 'shell', 'moth', 'finch'].includes(o.kind) && overlap(e, o)) kill(o, true);
          if (e.y > VH + 60) e.alive = false;
          break;
        }
        case 'shrimp': {
          e.vy = Math.min(e.vy + G * dt, MAXFALL);
          if (e.onGround) { e.vx = 0; e.state = (e.state ?? 0) + dt; if (e.state > 1.1 && Math.abs(P.x - e.x) < 7 * T) { e.state = 0; e.vy = -460; e.dir = P.x < e.x ? -1 : 1; e.vx = e.dir * 110; } }
          moveX(e, e.vx * dt); moveY(e, e.vy * dt);
          break;
        }
        case 'moth': {
          e.x = e.ox + Math.sin(e.t * 0.9) * 40; e.y = e.oy + Math.sin(e.t * 2.2) * 26; e.dir = Math.cos(e.t * 0.9) > 0 ? 1 : -1;
          break;
        }
        case 'finch': {
          if (e.state === 0) {
            e.x = e.ox + Math.sin(e.t * 1.5) * 10; e.y = e.oy + Math.sin(e.t * 4) * 5;
            if (Math.abs(P.x - e.x) < 5 * T && P.y > e.y && e.t > 1) { e.state = 1; e.vx = Math.sign(P.x - e.x) * 170; e.vy = 260; e.dir = Math.sign(e.vx); }
          } else {
            e.vy -= 520 * dt; e.x += e.vx * dt; e.y += e.vy * dt;
            if (e.y < e.oy && e.vy < 0) { e.state = 0; e.ox = e.x; e.t = 0; e.y = e.oy; }
          }
          break;
        }
        case 'worm': {
          // Hidden, rising, up, sinking. Stays down while you stand right next to its hole.
          const cyc = e.t % 4.2;
          const near = Math.abs(P.x + P.w / 2 - (e.x + e.w / 2)) < T * 1.2;
          let up = cyc < 1.6 ? 0 : cyc < 2.0 ? (cyc - 1.6) / 0.4 : cyc < 3.6 ? 1 : cyc < 4.0 ? 1 - (cyc - 3.6) / 0.4 : 0;
          if (near && (e.state ?? 0) < 0.05 && up > 0) { e.t -= dt; up = 0; }
          e.state = up; e.h = 46 * up; e.y = e.oy - e.h;
          break;
        }
        case 'item': {
          if (e.y > e.oy) e.y -= 60 * dt; else e.y = e.oy + Math.sin(e.t * 3) * 3;
          if (overlap(P, e) && !P.dead) { e.alive = false; P.bubble = true; popFx(e.x + 12, e.y + 12, '#ffc6e6'); }
          break;
        }
        case 'pop': { e.vy += G * 0.8 * dt; e.y += e.vy * dt; if (e.t > 0.45) e.alive = false; break; }
      }
      if (P.dead || winT) continue;
      // Player against creatures
      if (['crab', 'shrimp', 'moth', 'tortoise', 'finch', 'shell', 'worm'].includes(e.kind) && e.alive && e.h > 2 && overlap(P, e)) {
        const stomp = P.vy > 60 && P.y + P.h - P.vy * dt <= e.y + 8 && e.kind !== 'worm';
        if (e.kind === 'shell') {
          if (stomp && e.vx) { e.vx = 0; P.vy = keys.jump ? -560 : -380; }
          else if (!e.vx) { e.vx = (P.x + P.w / 2 < e.x + e.w / 2 ? 1 : -1) * 330; e.safe = 0.3; if (stomp) P.vy = -380; else P.x += e.vx > 0 ? -4 : 4; }
          else if (!(e.safe ?? 0)) hurt();
        } else if (stomp) {
          P.vy = keys.jump ? -580 : -400; P.y = e.y - P.h;
          if (e.kind === 'tortoise') { e.kind = 'shell'; e.vx = 0; e.h = 18; e.y += 4; e.safe = 0.3; }
          else kill(e);
          popFx(e.x + e.w / 2, e.y, '#ffffff');
        } else hurt();
      }
    }
    for (let k = fx.length - 1; k >= 0; k--) { fx[k].t += dt; if (fx[k].t > 0.5) fx.splice(k, 1); }
    ents = ents.filter((e) => e.alive || (e.dead ?? 0) > 0);
  }

  // ---------- drawing ----------
  function bg() {
    const L = LEVELS[li];
    const g = c.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, theme.sky[0]); g.addColorStop(1, theme.sky[1]);
    c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    const par = (f: number, col: string, base: number, amp: number, seed: number, kind: 'mesa' | 'tower' | 'crystal' | 'peak') => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, VH);
      const off = -(camX * f) % 240;
      for (let x = off - 240; x < VW + 240; x += 60) {
        const n = Math.sin((x - off + Math.floor(camX * f / 240) * 240) * 0.013 + seed) * 0.5 + 0.5;
        const h = base - n * amp;
        if (kind === 'mesa') { c.lineTo(x, h + 20); c.lineTo(x + 8, h); c.lineTo(x + 52, h); c.lineTo(x + 60, h + 20); }
        else if (kind === 'tower') { c.lineTo(x, VH - 60); c.lineTo(x + 10, VH - 60); c.lineTo(x + 10, h); c.lineTo(x + 26, h - 14); c.lineTo(x + 42, h); c.lineTo(x + 42, VH - 60); c.lineTo(x + 60, VH - 60); }
        else if (kind === 'crystal') { c.lineTo(x + 18, h); c.lineTo(x + 30, h - 30); c.lineTo(x + 42, h); }
        else { c.lineTo(x + 30, h - 40); c.lineTo(x + 60, h); }
      }
      c.lineTo(VW, VH); c.closePath(); c.fill();
    };
    if (L.theme === 'canyon') {
      c.fillStyle = 'rgba(255,255,230,0.55)'; c.beginPath(); c.arc(VW * 0.75, 90, 34, 0, Math.PI * 2); c.fill();
      par(0.15, theme.far, 300, 90, 1, 'mesa');
      par(0.35, theme.mid, 360, 80, 4, 'mesa');
      // Injector holes in the canyon wall, some with gem-shaped outlines
      c.fillStyle = theme.deco;
      const off = -(camX * 0.35) % 150;
      for (let x = off - 150; x < VW + 150; x += 150) {
        for (const [dx, dy] of [[30, 330], [80, 350], [110, 320]]) {
          c.beginPath(); c.ellipse(x + dx, dy, 7, 11, 0, 0, Math.PI * 2); c.fill();
        }
      }
    } else if (L.theme === 'outpost') {
      c.fillStyle = 'rgba(255,240,255,0.7)'; for (let k = 0; k < 30; k++) { const sx = ((k * 97 - camX * 0.05) % VW + VW) % VW; c.fillRect(sx, (k * 53) % 200, 2, 2); }
      par(0.15, theme.far, 280, 100, 2, 'tower');
      par(0.35, theme.mid, 350, 60, 5, 'tower');
    } else if (L.theme === 'caves') {
      par(0.2, theme.far, 380, 120, 3, 'crystal');
      c.save(); c.globalAlpha = 0.5; par(0.4, '#264a6a', 420, 90, 7, 'crystal'); c.restore();
      c.fillStyle = 'rgba(91,196,200,0.5)'; for (let k = 0; k < 20; k++) { const sx = ((k * 131 - camX * 0.3) % VW + VW) % VW; c.beginPath(); c.arc(sx, 80 + (k * 71) % 280, 1.6 + (k % 3), 0, Math.PI * 2); c.fill(); }
    } else {
      par(0.15, theme.far, 300, 110, 6, 'peak');
      c.fillStyle = 'rgba(255,120,40,0.18)'; c.fillRect(0, VH - 120, VW, 120);
      par(0.35, theme.mid, 380, 60, 9, 'peak');
      c.fillStyle = '#ffb35a'; for (let k = 0; k < 16; k++) { const sx = ((k * 89 - camX * 0.5) % VW + VW) % VW; const sy = VH - ((clock * 40 + k * 60) % VH); c.fillRect(sx, sy, 2, 2); }
    }
  }

  function drawTiles() {
    const tx0 = Math.floor(camX / T) - 1, tx1 = tx0 + 20;
    c.lineWidth = 2; c.strokeStyle = theme.groundDark; c.lineJoin = 'round';
    for (let ty = 0; ty < ROWS; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (tx < 0 || tx >= W) continue;
      const ch = map[ty][tx], x = tx * T - camX, y = ty * T;
      if (ch === '#') {
        c.fillStyle = theme.ground; c.fillRect(x, y, T, T);
        c.fillStyle = theme.groundDark;
        if ((tx * 7 + ty * 3) % 5 === 0) { c.beginPath(); c.ellipse(x + 10, y + 20, 4, 3, 0, 0, Math.PI * 2); c.fill(); }
        if ((tx * 5 + ty) % 7 === 0) c.fillRect(x + 20, y + 8, 5, 3);
        const up = tile(tx, ty - 1), open = !SOLID.has(up) && up !== '~';
        if (open && ty > 0) {
          c.fillStyle = theme.crust; c.fillRect(x, y, T, 8);
          c.fillStyle = theme.groundDark; for (let k = 0; k < 4; k++) c.fillRect(x + k * 8 + 3, y + 8, 3, 3);
          c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + T, y + 1); c.stroke();
        }
        if (!SOLID.has(tile(tx - 1, ty)) && tile(tx - 1, ty) !== '~') { c.beginPath(); c.moveTo(x + 1, y); c.lineTo(x + 1, y + T); c.stroke(); }
        if (!SOLID.has(tile(tx + 1, ty)) && tile(tx + 1, ty) !== '~') { c.beginPath(); c.moveTo(x + T - 1, y); c.lineTo(x + T - 1, y + T); c.stroke(); }
        if (ty < ROWS - 1 && !SOLID.has(tile(tx, ty + 1))) { c.beginPath(); c.moveTo(x, y + T - 1); c.lineTo(x + T, y + T - 1); c.stroke(); }
      } else if (ch === '=') {
        c.fillStyle = theme.block; c.beginPath(); c.roundRect(x + 1, y + 1, T - 2, T - 2, 4); c.fill();
        c.fillStyle = theme.blockDark; c.fillRect(x + 3, y + T - 9, T - 6, 6);
        c.beginPath(); c.roundRect(x + 1, y + 1, T - 2, T - 2, 4); c.stroke();
      } else if (ch === '?' || ch === 'B' || ch === 'x') {
        const used = ch === 'x';
        c.fillStyle = used ? '#6a5a5a' : ch === 'B' ? '#e88ac0' : '#e9b24a';
        c.beginPath(); c.roundRect(x + 1, y + 1, T - 2, T - 2, 5); c.fill();
        c.fillStyle = used ? '#4d4040' : ch === 'B' ? '#b85a92' : '#b47a22'; c.fillRect(x + 3, y + T - 8, T - 6, 5);
        c.beginPath(); c.roundRect(x + 1, y + 1, T - 2, T - 2, 5); c.stroke();
        if (!used) {
          const bob = Math.sin(clock * 4 + tx) * 1.5;
          if (ch === '?') {
            c.fillStyle = '#fff4d6'; c.beginPath(); c.moveTo(x + 16, y + 7 + bob); c.lineTo(x + 23, y + 14 + bob); c.lineTo(x + 16, y + 22 + bob); c.lineTo(x + 9, y + 14 + bob); c.closePath(); c.fill(); c.stroke();
          } else {
            c.fillStyle = 'rgba(255,240,250,0.8)'; c.beginPath(); c.arc(x + 16, y + 14 + bob, 7, 0, Math.PI * 2); c.fill(); c.stroke();
            c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 13, y + 11 + bob, 2, 0, Math.PI * 2); c.fill();
          }
        }
      } else if (ch === '-') {
        c.fillStyle = theme.crust; c.beginPath(); c.roundRect(x, y, T, 9, 3); c.fill(); c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x + 4, y + 2, T - 10, 2);
      } else if (ch === '^') {
        for (let k = 0; k < 3; k++) {
          c.fillStyle = k === 1 ? '#e8f6ff' : '#bfe4f5';
          c.beginPath(); c.moveTo(x + k * 10 + 1, y + T); c.lineTo(x + k * 10 + 6, y + 14 - (k === 1 ? 4 : 0)); c.lineTo(x + k * 10 + 11, y + T); c.closePath(); c.fill(); c.stroke();
        }
      } else if (ch === '~') {
        const top = tile(tx, ty - 1) !== '~';
        c.fillStyle = '#ff6a1a'; c.fillRect(x, y + (top ? 6 : 0), T, T - (top ? 6 : 0));
        if (top) {
          c.fillStyle = '#ffc24a'; c.beginPath(); c.moveTo(x, y + 8);
          for (let k = 0; k <= 4; k++) c.lineTo(x + k * 8, y + 6 + Math.sin(clock * 5 + tx * 2 + k) * 3);
          c.lineTo(x + T, y + 14); c.lineTo(x, y + 14); c.closePath(); c.fill();
        }
      } else if (ch === 'o') {
        const s = Math.cos(clock * 4 + tx * 0.7);
        c.save(); c.translate(x + 16, y + 16 + Math.sin(clock * 3 + tx) * 2); c.scale(Math.max(0.2, Math.abs(s)), 1);
        c.fillStyle = s > 0 ? '#ff9ed2' : '#d96aa8'; c.beginPath(); c.moveTo(0, -9); c.lineTo(6, -2); c.lineTo(0, 9); c.lineTo(-6, -2); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#fff'; c.fillRect(-2, -5, 2, 4); c.restore();
      } else if (ch === '*') {
        c.save(); c.translate(x + 16, y + 16 + Math.sin(clock * 2.4) * 3);
        c.fillStyle = 'rgba(255,230,120,0.35)'; c.beginPath(); c.arc(0, 0, 18 + Math.sin(clock * 5) * 2, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffd94a'; c.beginPath(); c.moveTo(-11, -4); c.lineTo(-6, -11); c.lineTo(6, -11); c.lineTo(11, -4); c.lineTo(0, 12); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#fff7c8'; c.beginPath(); c.moveTo(-5, -9); c.lineTo(1, -9); c.lineTo(-3, -3); c.closePath(); c.fill();
        c.restore();
      }
    }
  }

  function drawPad(x: number, y: number, w: number, on: boolean, big: boolean) {
    c.save(); c.lineWidth = 2; c.strokeStyle = OUT;
    const cx = x + w / 2, by = y + T;
    if (on || big) {
      const h = big ? 140 + Math.sin(clock * 3) * 8 + (winT ? winT * 260 : 0) : 60;
      const g = c.createLinearGradient(0, by - h, 0, by);
      g.addColorStop(0, 'rgba(160,240,255,0)'); g.addColorStop(1, big ? 'rgba(160,240,255,0.55)' : 'rgba(160,240,255,0.35)');
      c.fillStyle = g; c.fillRect(cx - w / 2 + 6, by - h, w - 12, h);
    }
    c.fillStyle = '#8fb0c8'; c.beginPath(); c.ellipse(cx, by - 4, w / 2, 7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = on || big ? '#bff6ff' : '#5f7a90'; c.beginPath(); c.ellipse(cx, by - 6, w / 2 - 6, 4, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = on || big ? '#ffffff' : '#3a4c5a'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(cx - w / 4, by - 6); c.lineTo(cx, by - 9); c.lineTo(cx + w / 4, by - 6); c.stroke();
    c.restore();
  }

  function drawEnts() {
    for (const e of ents) {
      const x = e.x - camX;
      if (x < -80 || x > VW + 80) continue;
      c.save();
      if (e.kind === 'mover') {
        c.lineWidth = 2; c.strokeStyle = OUT;
        c.fillStyle = '#9fd6e8'; c.beginPath(); c.roundRect(x, e.y, e.w, e.h, 5); c.fill(); c.stroke();
        c.fillStyle = '#d8f6ff'; c.fillRect(x + 6, e.y + 3, e.w - 12, 3);
        c.fillStyle = 'rgba(160,240,255,0.35)'; c.beginPath(); c.moveTo(x + 14, e.y + e.h); c.lineTo(x + e.w - 14, e.y + e.h); c.lineTo(x + e.w / 2, e.y + e.h + 14 + Math.sin(clock * 8) * 3); c.closePath(); c.fill();
        c.restore(); continue;
      }
      if (e.kind === 'item') {
        c.translate(x + 12, e.y + 12); c.lineWidth = 2; c.strokeStyle = OUT;
        c.fillStyle = 'rgba(255,190,230,0.55)'; c.beginPath(); c.arc(0, 0, 12, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(-4, -4, 3, 0, Math.PI * 2); c.fill();
        c.restore(); continue;
      }
      if (e.kind === 'pop') {
        c.translate(x + 8, e.y + 8); c.lineWidth = 2; c.strokeStyle = OUT;
        c.fillStyle = '#ff9ed2'; c.beginPath(); c.moveTo(0, -9); c.lineTo(6, -2); c.lineTo(0, 9); c.lineTo(-6, -2); c.closePath(); c.fill(); c.stroke();
        c.restore(); continue;
      }
      const footX = x + e.w / 2, footY = e.y + e.h;
      c.translate(footX, footY);
      if (!e.alive) c.scale(1, -1);
      const face = e.kind === 'moth' ? 1 : e.dir;
      if (e.kind === 'worm') { drawWorm(c, e.t, e.state ?? 0); c.restore(); continue; }
      c.scale(face < 0 ? -1 : 1, 1);
      if (e.kind === 'crab') drawCrab(c, e.t);
      else if (e.kind === 'shrimp') drawShrimp(c, e.t, e.color ?? 0);
      else if (e.kind === 'moth') { c.translate(0, 8); drawMoth(c, e.t); }
      else if (e.kind === 'tortoise') drawTortoise(c, e.t, false);
      else if (e.kind === 'shell') drawTortoise(c, e.t, true, e.vx ? e.t * 20 : 0);
      else if (e.kind === 'finch') drawFinch(c, e.t);
      c.restore();
    }
  }

  function drawPlayer() {
    if (P.inv > 0 && !P.dead && Math.floor(P.inv * 14) % 2 === 0 && !winT) return;
    const pose: Pose = winT ? 'win' : P.dead || P.hurt > 0 ? 'hurt' : !P.onGround ? (P.vy < 0 ? 'jump' : 'fall') : Math.abs(P.vx) > 20 ? 'run' : 'idle';
    c.save();
    c.translate(P.x + P.w / 2 - camX, P.y + P.h + 1 - (winT ? Math.min(1, winT) * 18 : 0));
    if (P.face < 0) c.scale(-1, 1);
    drawAvatar(c, av, pose, P.t * (pose === 'run' ? Math.abs(P.vx) / 215 : 1), 0.92);
    c.restore();
    if (P.bubble) {
      c.save(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,170,220,0.9)'; c.fillStyle = 'rgba(255,190,230,0.22)';
      c.beginPath(); c.ellipse(P.x + P.w / 2 - camX, P.y + P.h / 2 - 2, 22, 28 + Math.sin(clock * 5) * 1.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.ellipse(P.x + P.w / 2 - camX - 10, P.y + 6, 4, 6, -0.5, 0, Math.PI * 2); c.fill();
      c.restore();
    }
  }

  function hud() {
    c.save(); c.lineWidth = 2; c.strokeStyle = OUT;
    for (let k = 0; k < av.hearts; k++) {
      const x = 14 + k * 24, y = 14, full = k < P.hearts;
      c.fillStyle = full ? '#ff5a7a' : 'rgba(40,20,40,0.5)';
      c.beginPath(); c.moveTo(x + 10, y + 18); c.bezierCurveTo(x - 4, y + 8, x + 2, y - 3, x + 10, y + 4); c.bezierCurveTo(x + 18, y - 3, x + 24, y + 8, x + 10, y + 18); c.fill(); c.stroke();
    }
    c.fillStyle = '#ff9ed2'; c.beginPath(); c.moveTo(VW - 120, 14); c.lineTo(VW - 113, 22); c.lineTo(VW - 120, 32); c.lineTo(VW - 127, 22); c.closePath(); c.fill(); c.stroke();
    c.font = 'bold 18px system-ui, sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = OUT; c.lineWidth = 4;
    c.strokeText(`${shards}`, VW - 106, 29); c.fillText(`${shards}`, VW - 106, 29);
    c.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const x = VW - 58 + k * 16, y = 44;
      c.fillStyle = big[k] ? '#ffd94a' : 'rgba(40,20,40,0.45)';
      c.beginPath(); c.moveTo(x - 6, y - 2); c.lineTo(x - 3, y - 6); c.lineTo(x + 3, y - 6); c.lineTo(x + 6, y - 2); c.lineTo(x, y + 6); c.closePath(); c.fill(); c.stroke();
    }
    if (banner > 0) {
      const a = Math.min(1, banner, 2.6 - banner + 0.2);
      c.globalAlpha = Math.max(0, a);
      c.fillStyle = 'rgba(20,10,30,0.7)'; c.fillRect(0, VH * 0.34, VW, 70);
      c.textAlign = 'center'; c.fillStyle = '#ffe7a3'; c.font = 'bold 26px system-ui, sans-serif';
      c.fillText(LEVELS[li].name, VW / 2, VH * 0.34 + 34);
      c.font = '14px system-ui, sans-serif'; c.fillStyle = '#fff'; c.fillText(`Level ${li + 1} · ${LEVELS[li].place}`, VW / 2, VH * 0.34 + 56);
      c.globalAlpha = 1; c.textAlign = 'left';
    }
    if (P.dead) { c.fillStyle = `rgba(10,5,20,${Math.max(0, 0.6 - P.dead * 0.5)})`; c.fillRect(0, 0, VW, VH); }
    c.restore();
  }

  function draw() {
    bg();
    drawTiles();
    for (const k of checkpoints) if (k.x - camX > -80 && k.x - camX < VW + 40) drawPad(k.x - camX, k.y, T, k.on, false);
    if (goal.x - camX > -120 && goal.x - camX < VW + 80) drawPad(goal.x - camX, goal.y, 2 * T, true, true);
    drawEnts();
    drawPlayer();
    for (const f of fx) {
      c.save(); c.strokeStyle = f.color; c.lineWidth = 3; c.globalAlpha = 1 - f.t * 2;
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, r1 = 6 + f.t * 40, r2 = 12 + f.t * 60; c.beginPath(); c.moveTo(f.x - camX + Math.cos(a) * r1, f.y + Math.sin(a) * r1); c.lineTo(f.x - camX + Math.cos(a) * r2, f.y + Math.sin(a) * r2); c.stroke(); }
      c.restore();
    }
    hud();
  }

  // ---------- canvas sizing ----------
  let scale = 1;
  function resize() {
    const w = Math.min(wrap.clientWidth || VW, 900);
    scale = w / VW;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = `${w}px`; cv.style.height = `${VH * scale}px`;
    cv.width = Math.round(w * dpr); cv.height = Math.round(VH * scale * dpr);
    c.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  }
  new ResizeObserver(() => { resize(); if (mode !== 'play') draw(); }).observe(wrap);

  // ---------- loop ----------
  let last = 0, raf = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - last) / 1000 || 0);
    last = now;
    if (mode === 'play' && root.hidden) pause();
    if (mode === 'play') { let left = dt; while (left > 0) { const s = Math.min(left, 1 / 120); update(s); left -= s; } }
    if (!root.hidden) draw();
  }
  raf = requestAnimationFrame(frame);

  function finish() {
    mode = 'clear';
    const prev = save.best[li];
    const bigNow = prev ? prev.big.map((b, k) => b || big[k]) : [...big];
    save.best[li] = { shards: Math.max(prev?.shards ?? 0, shards), big: bigNow, time: prev ? Math.min(prev.time, clock) : clock };
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length - 1, li + 1));
    persist();
    unlock('wr-first');
    if (LEVELS.every((_, k) => save.best[k])) unlock('wr-all');
    if (LEVELS.every((_, k) => save.best[k]?.big.every(Boolean))) unlock('wr-big');
    const last = li === LEVELS.length - 1;
    ov.hidden = false;
    ov.innerHTML = `<div class="wr-card">
      <h3>${last ? 'Every colony cleared!' : 'Level clear!'}</h3>
      <p>${LEVELS[li].name}</p>
      <ul class="wr-stats"><li><b>${shards}</b> of ${totalShards} shards</li><li><b>${big.filter(Boolean).length}</b> of 3 big shards</li><li><b>${Math.floor(clock)}s</b> · ${deaths} ${deaths === 1 ? 'fall' : 'falls'}</li></ul>
      <div class="wr-btns">${last ? '' : '<button type="button" class="wr-btn big" data-go="next">Next level</button>'}<button type="button" class="wr-btn" data-go="retry">Play again</button><button type="button" class="wr-btn" data-go="menu">Level select</button></div></div>`;
  }

  // ---------- menus ----------
  const preview: { cv: HTMLCanvasElement; a: Avatar }[] = [];
  function menu() {
    mode = 'menu'; ov.hidden = false; preview.length = 0;
    ov.innerHTML = `<div class="wr-card wide">
      <h3>Warp Runner</h3>
      <p class="wr-sub">Pick your gem</p>
      <div class="wr-avatars">${AVATARS.map((a) => `<button type="button" class="wr-av ${a.id === av.id ? 'on' : ''}" data-av="${a.id}"><canvas width="120" height="120"></canvas><b>${a.name}</b><span>${a.perk}</span></button>`).join('')}</div>
      <p class="wr-sub">Pick a level</p>
      <div class="wr-levels">${LEVELS.map((L, k) => {
        const b = save.best[k], locked = k > save.unlocked;
        return `<button type="button" class="wr-lv" data-lv="${k}" ${locked ? 'disabled' : ''}><b>${k + 1}. ${L.name}</b><span>${locked ? 'Locked' : b ? `${'★'.repeat(b.big.filter(Boolean).length)}${'☆'.repeat(3 - b.big.filter(Boolean).length)} · ${b.shards} shards` : 'Not cleared yet'}</span></button>`;
      }).join('')}</div>
      <p class="wr-help">Arrow keys or A and D to run, Space, W or Up to jump. Hold jump to jump higher. Bounce on wildlife to clear it out. Hit crates from below. P pauses.</p></div>`;
    ov.querySelectorAll<HTMLCanvasElement>('.wr-av canvas').forEach((pc, k) => preview.push({ cv: pc, a: AVATARS[k] }));
  }
  function pause() {
    if (mode !== 'play') return;
    mode = 'pause'; ov.hidden = false;
    ov.innerHTML = `<div class="wr-card"><h3>Paused</h3><div class="wr-btns"><button type="button" class="wr-btn big" data-go="resume">Keep going</button><button type="button" class="wr-btn" data-go="retry">Restart level</button><button type="button" class="wr-btn" data-go="menu">Level select</button></div></div>`;
  }
  function start(i: number) { load(i); mode = 'play'; ov.hidden = true; ov.innerHTML = ''; root.querySelector<HTMLElement>('.wr-pause')!.hidden = false; }

  // Animate the avatar previews on the menu
  (function previewLoop(now: number) {
    requestAnimationFrame(previewLoop);
    if (mode !== 'menu' || root.hidden) return;
    for (const p of preview) {
      const pc = p.cv.getContext('2d')!;
      pc.setTransform(1, 0, 0, 1, 0, 0); pc.clearRect(0, 0, 120, 120);
      pc.translate(60, 108); drawAvatar(pc, p.a, p.a.id === av.id ? 'run' : 'idle', now / 1000, 1.9);
    }
  })(0);

  ov.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-av],[data-lv],[data-go]');
    if (!t) return;
    if (t.dataset.av) { av = AVATARS.find((a) => a.id === t.dataset.av)!; save.avatar = av.id; persist(); ov.querySelectorAll('.wr-av').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.av === av.id)); }
    else if (t.dataset.lv) start(Number(t.dataset.lv));
    else if (t.dataset.go === 'next') start(Math.min(LEVELS.length - 1, li + 1));
    else if (t.dataset.go === 'retry') start(li);
    else if (t.dataset.go === 'resume') { mode = 'play'; ov.hidden = true; }
    else if (t.dataset.go === 'menu') { root.querySelector<HTMLElement>('.wr-pause')!.hidden = true; menu(); }
  });
  root.querySelector<HTMLElement>('.wr-pause')!.addEventListener('click', pause);

  // ---------- input ----------
  const KEYMAP: Record<string, keyof typeof keys> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyZ: 'jump' };
  window.addEventListener('keydown', (e) => {
    if (root.hidden) return;
    const k = KEYMAP[e.code];
    if (k && mode === 'play') { keys[k] = true; e.preventDefault(); }
    if ((e.code === 'KeyP' || e.code === 'Escape') && mode === 'play') pause();
  });
  window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
  window.addEventListener('blur', () => { keys.left = keys.right = keys.jump = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  root.querySelectorAll<HTMLElement>('[data-key]').forEach((b) => {
    const k = b.dataset.key as keyof typeof keys;
    const on = (e: Event) => { e.preventDefault(); keys[k] = true; b.classList.add('down'); };
    const off = (e: Event) => { e.preventDefault(); keys[k] = false; b.classList.remove('down'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  load(0);
  resize();
  menu();
}
