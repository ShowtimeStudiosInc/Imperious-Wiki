// Rim Defense: fly a Warden Ship over the Outer Rim evacuation. Shoot down S.T.O.R.M. Infiltrators,
// dodge storm debris, and take on a S.T.O.R.M. Gunship every fifth wave.

import { store, unlock } from './common';

const VW = 480, VH = 640;
interface Shot { x: number; y: number; vx: number; vy: number; mine: boolean; r: number }
interface Foe { kind: 'scout' | 'diver' | 'rock' | 'boss'; x: number; y: number; vx: number; vy: number; hp: number; max: number; t: number; ox: number; oy: number; path: number; fire: number; r: number }
interface Pick { x: number; y: number; kind: 'spread' | 'bubble' | 'rapid'; t: number }

export function initRim(root: HTMLElement) {
  const cv = root.querySelector<HTMLCanvasElement>('#rim-canvas')!, wrap = root.querySelector<HTMLElement>('.rim-wrap')!;
  const c = cv.getContext('2d')!;
  let best = store.get<number>('rim-best', 0);

  let mode: 'title' | 'play' | 'over' = 'title';
  const ship = { x: VW / 2, y: VH - 80, lives: 3, inv: 0, cool: 0, spread: 0, rapid: 0, bubble: false };
  let shots: Shot[] = [], foes: Foe[] = [], picks: Pick[] = [], sparks: { x: number; y: number; t: number; c: string }[] = [];
  let wave = 0, score = 0, waveT = 0, clock = 0, banner = '', bannerT = 0, stars: { x: number; y: number; s: number }[] = [];
  const keys = { l: false, r: false, u: false, d: false, fire: false };
  let target: { x: number; y: number } | null = null;
  for (let k = 0; k < 70; k++) stars.push({ x: Math.random() * VW, y: Math.random() * VH, s: 0.3 + Math.random() * 1.4 });

  function reset() {
    Object.assign(ship, { x: VW / 2, y: VH - 80, lives: 3, inv: 2, cool: 0, spread: 0, rapid: 0, bubble: false });
    shots = []; foes = []; picks = []; wave = 0; score = 0; mode = 'play';
    nextWave();
  }
  function nextWave() {
    wave++; waveT = 0;
    if (wave % 5 === 0) {
      banner = 'S.T.O.R.M. GUNSHIP'; bannerT = 2.2;
      const hp = 60 + wave * 12;
      foes.push({ kind: 'boss', x: VW / 2, y: -80, vx: 60, vy: 0, hp, max: hp, t: 0, ox: VW / 2, oy: 120, path: 0, fire: 1.5, r: 56 });
      return;
    }
    banner = `WAVE ${wave}`; bannerT = 1.5;
    const n = 6 + Math.min(10, wave * 2);
    for (let k = 0; k < n; k++) {
      const row = Math.floor(k / 6), col = k % 6;
      const ox = 70 + col * 68, oy = 80 + row * 50;
      foes.push({ kind: k % 3 === 2 && wave > 1 ? 'diver' : 'scout', x: k % 2 ? -40 : VW + 40, y: -40 - row * 30, vx: 0, vy: 0, hp: 2 + Math.floor(wave / 4), max: 2, t: -k * 0.12, ox, oy, path: 0, fire: 1.5 + Math.random() * 3, r: 15 });
    }
  }

  function hurt() {
    if (ship.inv > 0) return;
    if (ship.bubble) { ship.bubble = false; ship.inv = 1.2; burst(ship.x, ship.y, '#ffb3d9'); return; }
    ship.lives--; ship.inv = 2; ship.spread = 0; ship.rapid = 0; burst(ship.x, ship.y, '#ff9a3a');
    if (ship.lives <= 0) {
      mode = 'over';
      if (score > best) { best = score; store.set('rim-best', best); }
    }
  }
  function burst(x: number, y: number, col: string) { for (let k = 0; k < 10; k++) sparks.push({ x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 30, t: Math.random() * 0.2, c: col }); }

  function update(dt: number) {
    clock += dt; bannerT = Math.max(0, bannerT - dt);
    for (const s of stars) { s.y += s.s * 60 * dt; if (s.y > VH) { s.y = 0; s.x = Math.random() * VW; } }
    sparks.forEach((s) => (s.t += dt)); sparks = sparks.filter((s) => s.t < 0.6);
    if (mode !== 'play') return;
    // Ship
    const sp = 280;
    if (target) { const dx = target.x - ship.x, dy = target.y - ship.y, d = Math.hypot(dx, dy); if (d > 2) { const m = Math.min(d, sp * 1.4 * dt); ship.x += dx / d * m; ship.y += dy / d * m; } }
    ship.x += ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * sp * dt; ship.y += ((keys.d ? 1 : 0) - (keys.u ? 1 : 0)) * sp * dt;
    ship.x = Math.max(20, Math.min(VW - 20, ship.x)); ship.y = Math.max(VH * 0.45, Math.min(VH - 30, ship.y));
    ship.inv = Math.max(0, ship.inv - dt); ship.spread = Math.max(0, ship.spread - dt); ship.rapid = Math.max(0, ship.rapid - dt);
    ship.cool -= dt;
    if ((keys.fire || target) && ship.cool <= 0) {
      ship.cool = ship.rapid > 0 ? 0.09 : 0.17;
      const angles = ship.spread > 0 ? [-0.2, 0, 0.2] : [0];
      for (const a of angles) shots.push({ x: ship.x, y: ship.y - 20, vx: Math.sin(a) * 520, vy: -Math.cos(a) * 520, mine: true, r: 4 });
    }
    // Foes
    waveT += dt;
    if (Math.random() < dt * (0.25 + wave * 0.04) && wave % 5 !== 0) foes.push({ kind: 'rock', x: Math.random() * VW, y: -30, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 70, hp: 3, max: 3, t: 0, ox: 0, oy: 0, path: 0, fire: 99, r: 12 + Math.random() * 10 });
    for (const f of foes) {
      f.t += dt;
      if (f.kind === 'rock') { f.x += f.vx * dt; f.y += f.vy * dt; }
      else if (f.kind === 'boss') {
        if (f.y < f.oy) f.y += 60 * dt;
        else { f.x += f.vx * dt; if (f.x < 80 || f.x > VW - 80) f.vx *= -1; }
        f.fire -= dt;
        if (f.fire <= 0 && f.y >= f.oy) {
          f.fire = f.hp < f.max / 2 ? 0.8 : 1.2;
          const n = f.hp < f.max / 2 ? 9 : 6;
          for (let k = 0; k < n; k++) { const a = Math.PI / 2 + (k - (n - 1) / 2) * 0.22; shots.push({ x: f.x, y: f.y + 30, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, mine: false, r: 5 }); }
        }
      } else if (f.t > 0) {
        if (f.path === 0) {
          // Swoop into formation
          const k = Math.min(1, f.t / 1.6);
          f.x += (f.ox + Math.sin(clock + f.oy) * 14 - f.x) * Math.min(1, dt * 3 + k * 0.05);
          f.y += (f.oy - f.y) * Math.min(1, dt * 3);
          if (f.kind === 'diver' && f.t > 3 + Math.random() * 6) { f.path = 1; f.vx = (ship.x - f.x) * 0.6; f.vy = 220; }
        } else {
          f.x += f.vx * dt; f.y += f.vy * dt; f.vx += Math.sin(f.t * 4) * 40 * dt;
          if (f.y > VH + 40) { f.y = -30; f.path = 0; f.t = 0.5; }
        }
        f.fire -= dt;
        if (f.fire <= 0 && f.y > 0) { f.fire = 2 + Math.random() * Math.max(1, 5 - wave * 0.3); const d = Math.hypot(ship.x - f.x, ship.y - f.y) || 1; shots.push({ x: f.x, y: f.y + 10, vx: (ship.x - f.x) / d * 170, vy: (ship.y - f.y) / d * 170, mine: false, r: 4 }); }
      }
      if (Math.hypot(ship.x - f.x, ship.y - f.y) < f.r + 12 && f.hp > 0) { hurt(); if (f.kind !== 'boss') f.hp = 0; }
    }
    // Shots
    for (const s of shots) {
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.mine) {
        for (const f of foes) if (f.hp > 0 && Math.hypot(s.x - f.x, s.y - f.y) < f.r + s.r) {
          f.hp--; s.y = -999;
          if (f.hp <= 0) {
            burst(f.x, f.y, f.kind === 'rock' ? '#a89a8a' : '#7ad0ff');
            score += f.kind === 'boss' ? 2000 : f.kind === 'diver' ? 150 : f.kind === 'rock' ? 50 : 100;
            if (f.kind === 'boss') { unlock('rim-boss'); for (const k of ['spread', 'bubble', 'rapid'] as const) picks.push({ x: f.x + (Math.random() - 0.5) * 80, y: f.y, kind: k, t: 0 }); }
            else if (Math.random() < 0.08) picks.push({ x: f.x, y: f.y, kind: (['spread', 'bubble', 'rapid'] as const)[Math.floor(Math.random() * 3)], t: 0 });
          }
          break;
        }
      } else if (Math.hypot(s.x - ship.x, s.y - ship.y) < s.r + 9) { hurt(); s.y = 9999; }
    }
    shots = shots.filter((s) => s.y > -20 && s.y < VH + 20 && s.x > -20 && s.x < VW + 20);
    foes = foes.filter((f) => f.hp > 0 && f.y < VH + 60);
    for (const p of picks) {
      p.t += dt; p.y += 70 * dt;
      if (Math.hypot(p.x - ship.x, p.y - ship.y) < 22) {
        p.y = VH + 99;
        if (p.kind === 'spread') ship.spread = 12; else if (p.kind === 'rapid') ship.rapid = 12; else ship.bubble = true;
        score += 100;
      }
    }
    picks = picks.filter((p) => p.y < VH + 20);
    if (!foes.some((f) => f.kind !== 'rock')) {
      if (wave >= 10) unlock('rim-ten');
      score += 500; nextWave();
    }
    if (score >= 25000) unlock('rim-score');
  }

  // ---------- art (flat, no outlines) ----------
  function warden(x: number, y: number) {
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(120,255,200,0.5)'; c.beginPath(); c.moveTo(-8, 18); c.lineTo(8, 18); c.lineTo(0, 30 + Math.sin(clock * 40) * 4); c.closePath(); c.fill();
    c.fillStyle = '#2a8a5a'; c.beginPath(); c.moveTo(-22, 10); c.lineTo(-10, -6); c.lineTo(-6, 16); c.closePath(); c.fill(); c.beginPath(); c.moveTo(22, 10); c.lineTo(10, -6); c.lineTo(6, 16); c.closePath(); c.fill();
    c.fillStyle = '#3ac07a'; c.beginPath(); c.moveTo(0, -22); c.lineTo(11, -6); c.lineTo(9, 16); c.lineTo(-9, 16); c.lineTo(-11, -6); c.closePath(); c.fill();
    c.fillStyle = '#2a9a62'; c.beginPath(); c.moveTo(0, -22); c.lineTo(-11, -6); c.lineTo(-9, 16); c.lineTo(0, 16); c.closePath(); c.fill();
    c.fillStyle = '#e8fff0'; c.beginPath(); c.moveTo(0, -12); c.lineTo(5, -4); c.lineTo(0, 2); c.lineTo(-5, -4); c.closePath(); c.fill();
    c.restore();
  }
  function infiltrator(f: Foe) {
    c.save(); c.translate(f.x, f.y);
    const dive = f.kind === 'diver';
    c.fillStyle = dive ? '#5a2a8a' : '#1f3a7a'; c.beginPath(); c.moveTo(0, 16); c.lineTo(17, -6); c.lineTo(8, -12); c.lineTo(-8, -12); c.lineTo(-17, -6); c.closePath(); c.fill();
    c.fillStyle = dive ? '#432068' : '#16295a'; c.beginPath(); c.moveTo(0, 16); c.lineTo(-17, -6); c.lineTo(-8, -12); c.lineTo(0, -12); c.closePath(); c.fill();
    c.fillStyle = '#e8eef8'; c.fillRect(-12, -5, 24, 3);
    c.fillStyle = dive ? '#ff7ad0' : '#7ad0ff'; c.beginPath(); c.arc(0, 2, 4, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  function rock(f: Foe) {
    c.save(); c.translate(f.x, f.y); c.rotate(f.t * (f.vx > 0 ? 1 : -1));
    c.fillStyle = '#7a6e64'; c.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2, r = f.r * (0.8 + ((k * 37) % 5) / 12); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
    c.fillStyle = '#5e544c'; c.beginPath(); c.arc(-f.r * 0.3, f.r * 0.2, f.r * 0.35, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#9fe8ff'; c.beginPath(); c.moveTo(f.r * 0.2, -f.r * 0.5); c.lineTo(f.r * 0.45, -f.r * 0.1); c.lineTo(f.r * 0.1, -f.r * 0.05); c.closePath(); c.fill();
    c.restore();
  }
  function boss(f: Foe) {
    c.save(); c.translate(f.x, f.y);
    c.fillStyle = '#1a2a5a'; c.beginPath(); c.moveTo(0, 50); c.lineTo(70, -10); c.lineTo(50, -36); c.lineTo(-50, -36); c.lineTo(-70, -10); c.closePath(); c.fill();
    c.fillStyle = '#132048'; c.beginPath(); c.moveTo(0, 50); c.lineTo(-70, -10); c.lineTo(-50, -36); c.lineTo(0, -36); c.closePath(); c.fill();
    c.fillStyle = '#e8eef8'; c.fillRect(-50, -18, 100, 5);
    for (const x of [-36, 0, 36]) { c.fillStyle = '#2a3a6a'; c.fillRect(x - 7, 10, 14, 22); c.fillStyle = f.fire < 0.3 ? '#ffd94a' : '#7ad0ff'; c.fillRect(x - 3, 28, 6, 6); }
    c.fillStyle = '#7ad0ff'; c.beginPath(); c.arc(0, -4, 10, 0, Math.PI * 2); c.fill();
    c.restore();
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(VW / 2 - 120, 14, 240, 8); c.fillStyle = '#ff5a7a'; c.fillRect(VW / 2 - 120, 14, 240 * f.hp / f.max, 8);
  }

  function draw() {
    const g = c.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#0a0a22'); g.addColorStop(1, '#2a1438');
    c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    // The cosmic storm on the horizon
    c.fillStyle = 'rgba(180,90,255,0.12)'; c.beginPath(); c.ellipse(VW * 0.7, -40, 260, 120 + Math.sin(clock) * 10, 0, 0, Math.PI * 2); c.fill();
    for (const s of stars) { c.fillStyle = `rgba(255,255,255,${0.3 + s.s * 0.4})`; c.fillRect(s.x, s.y, s.s, s.s * 2); }
    for (const f of foes) f.kind === 'rock' ? rock(f) : f.kind === 'boss' ? boss(f) : infiltrator(f);
    for (const p of picks) {
      c.save(); c.translate(p.x, p.y);
      c.fillStyle = p.kind === 'bubble' ? 'rgba(255,180,220,0.8)' : p.kind === 'spread' ? '#ffd94a' : '#7ae0ff';
      c.beginPath(); c.arc(0, 0, 11 + Math.sin(p.t * 6), 0, Math.PI * 2); c.fill();
      c.fillStyle = '#1e1424'; c.font = 'bold 11px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(p.kind === 'bubble' ? 'B' : p.kind === 'spread' ? 'S' : 'R', 0, 4);
      c.restore();
    }
    for (const s of shots) { c.fillStyle = s.mine ? '#b8ffd8' : '#ff7a9a'; c.beginPath(); s.mine ? c.ellipse(s.x, s.y, 2.5, 7, 0, 0, Math.PI * 2) : c.arc(s.x, s.y, s.r, 0, Math.PI * 2); c.fill(); }
    if (mode !== 'title' && ship.lives > 0 && !(ship.inv > 0 && Math.floor(ship.inv * 12) % 2)) {
      warden(ship.x, ship.y);
      if (ship.bubble) { c.fillStyle = 'rgba(255,180,220,0.25)'; c.strokeStyle = 'rgba(255,180,220,0.8)'; c.lineWidth = 2; c.beginPath(); c.arc(ship.x, ship.y, 28, 0, Math.PI * 2); c.fill(); c.stroke(); }
    }
    for (const s of sparks) { c.globalAlpha = 1 - s.t / 0.6; c.fillStyle = s.c; c.beginPath(); c.arc(s.x, s.y - s.t * 20, 3 + s.t * 8, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; }
    // HUD
    c.fillStyle = '#fff'; c.font = 'bold 16px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText(`${score}`, 12, VH - 14);
    c.textAlign = 'right'; c.fillText(`Wave ${wave}`, VW - 12, VH - 14);
    for (let k = 0; k < ship.lives; k++) { c.save(); c.scale(0.5, 0.5); warden((VW - 30 - k * 22) * 2, 60); c.restore(); }
    if (ship.spread > 0 || ship.rapid > 0) { c.textAlign = 'left'; c.font = '12px system-ui, sans-serif'; c.fillStyle = '#ffd94a'; c.fillText(`${ship.spread > 0 ? 'SPREAD ' : ''}${ship.rapid > 0 ? 'RAPID' : ''}`, 12, 22); }
    if (bannerT > 0 && mode === 'play') { c.globalAlpha = Math.min(1, bannerT); c.textAlign = 'center'; c.font = 'bold 28px system-ui, sans-serif'; c.fillStyle = '#ffd94a'; c.fillText(banner, VW / 2, VH / 2 - 40); c.globalAlpha = 1; }
    if (mode !== 'play') {
      c.fillStyle = 'rgba(10,5,20,0.65)'; c.fillRect(0, 0, VW, VH); c.textAlign = 'center';
      c.fillStyle = '#7ae0b0'; c.font = 'bold 34px system-ui, sans-serif'; c.fillText(mode === 'over' ? 'Ship down' : 'Rim Defense', VW / 2, VH / 2 - 70);
      c.fillStyle = '#fff'; c.font = '15px system-ui, sans-serif';
      const lines = mode === 'over' ? [`Score ${score} · reached wave ${wave}`, `Best ${best}`, '', 'Tap or press Space to fly again'] : ['The Outer Rim is evacuating ahead of the storm.', 'S.T.O.R.M. Infiltrators are picking off stragglers.', 'Keep them busy.', '', 'Arrows or WASD to fly, Space to fire.', 'On a phone, drag to fly. You fire while touching.', '', 'Tap or press Space to launch'];
      lines.forEach((l, i) => c.fillText(l, VW / 2, VH / 2 - 30 + i * 22));
      if (best && mode === 'title') c.fillText(`Best ${best}`, VW / 2, VH / 2 + 170);
    }
  }

  function resize() {
    const h = Math.min(window.innerHeight * 0.78, 760), w = Math.min(wrap.clientWidth || VW, h * VW / VH), s = w / VW, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = `${w}px`; cv.style.height = `${VH * s}px`; cv.width = Math.round(w * dpr); cv.height = Math.round(VH * s * dpr);
    c.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
  }
  new ResizeObserver(resize).observe(wrap);
  let last = 0;
  (function frame(now: number) {
    requestAnimationFrame(frame);
    if (root.hidden) { last = now; return; }
    const dt = Math.min(0.033, (now - last) / 1000 || 0); last = now;
    update(dt); draw();
  })(0);

  const KEY: Record<string, keyof typeof keys> = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'fire', KeyZ: 'fire' };
  window.addEventListener('keydown', (e) => {
    if (root.hidden) return;
    const k = KEY[e.code];
    if (k) { keys[k] = true; e.preventDefault(); }
    if (e.code === 'Space' && mode !== 'play') reset();
  });
  window.addEventListener('keyup', (e) => { const k = KEY[e.code]; if (k) keys[k] = false; });
  const local = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * VW / r.width, y: (e.clientY - r.top) * VH / r.height - 50 }; };
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (mode !== 'play') { reset(); return; } target = local(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (target) target = local(e); });
  cv.addEventListener('pointerup', () => { target = null; });
  cv.addEventListener('pointercancel', () => { target = null; });
  resize();
}
