// Checkpoint: you're a Tanzanite on watch at the North Warp Hub. Gems line up with their Warp Passes.
// Check each pass against the day's rules and stamp it APPROVED or DENIED. A new rule arrives every day.

import { store, unlock } from './common';
import { pick } from './board/shell';
import { AVATARS, CAST, drawAvatar, type Avatar } from './runner/art';

interface GemType { name: string; rank: string; atk: number; metal?: boolean; avatar: Avatar }
const base = { id: '', slug: '', blurb: '', perk: '', hearts: 3, speed: 1, float: false, trim: '#f2c14e', gemAt: 'chest' as const };
const mk = (name: string, skin: string, skinShade: string, hair: string, hairShade: string, outfit: string, outfitShade: string, hairStyle: Avatar['hairStyle'], gem: string, gemShade: string, extra: Partial<Avatar> = {}): Avatar =>
  ({ ...base, name, skin, skinShade, hair, hairShade, outfit, outfitShade, hairStyle, gem, gemShade, boots: outfitShade, ...extra });

const TYPES: GemType[] = [
  { name: 'Carnelian', rank: '3.2', atk: 8, avatar: AVATARS[0] },
  { name: 'Ocean Jasper', rank: '3.2', atk: 9, avatar: AVATARS[1] },
  { name: "Tiger's Eye", rank: '3.2', atk: 10, avatar: AVATARS[2] },
  { name: 'Smoky Quartz', rank: '3.2', atk: 9, avatar: CAST['smoky-quartz'] },
  { name: 'Zircon', rank: '4.1', atk: 5, avatar: CAST.zircon },
  { name: 'Citrine', rank: '3.2', atk: 9, avatar: CAST.citrine },
  { name: 'Azurite', rank: '2.3', atk: 4, avatar: CAST.azurite },
  { name: 'Jasper', rank: '3.2', atk: 10, avatar: CAST.jasper },
  { name: 'Agate', rank: '2.3', atk: 7, avatar: CAST.agate },
  { name: 'Hessonite', rank: '2.1', atk: 9, avatar: mk('Hessonite', '#e8834a', '#c4652e', '#7a2a14', '#5a1c0c', '#3a1a2a', '#2a1020', 'spiky', '#ff9a5a', '#c4652e', { tall: 1.35 }) },
  { name: 'Topaz', rank: '3.1', atk: 10, avatar: mk('Topaz', '#f2d27a', '#d4b058', '#f8f0c8', '#e0d4a0', '#7a5a1a', '#5a4010', 'bob', '#ffe08a', '#d4b058', { build: 1.4, tall: 1.4 }) },
  { name: 'Nephrite', rank: '4.2', atk: 6, avatar: mk('Nephrite', '#5aa86a', '#3e8850', '#1e4a2a', '#143820', '#2a3a3a', '#1c2828', 'buzz', '#7ad08a', '#3e8850') },
  { name: 'Rutile', rank: '4.1', atk: 5, avatar: mk('Rutile', '#e8c89a', '#c8a678', '#c47a2a', '#a05c18', '#4a3a5a', '#382a46', 'long', '#f0d8a8', '#c8a678', { gemAt: 'forehead' }) },
  { name: 'Celestite', rank: '2.3', atk: 2, avatar: mk('Celestite', '#bcd8f0', '#98b8d8', '#e8f4ff', '#c8dcf0', '#3a4a7a', '#2a3860', 'bun', '#e0f0ff', '#98b8d8', { tall: 1.3, gemAt: 'forehead' }) },
  { name: 'Sunstone', rank: '4.2', atk: 4, avatar: mk('Sunstone', '#f0a070', '#d08050', '#e05a2a', '#b84018', '#5a2a3a', '#42202a', 'puff', '#ffb88a', '#d08050') },
  { name: 'Flint', rank: '4.1', atk: 5, avatar: mk('Flint', '#7a7a84', '#5e5e68', '#2a2a30', '#1a1a20', '#3a3040', '#2a2230', 'buzz', '#9a9aa4', '#5e5e68') },
  { name: 'Bismuth', rank: '4.2', atk: 7, metal: true, avatar: mk('Bismuth', '#9aa4c4', '#7a84a4', '#c86ad8', '#9a48aa', '#4a2a3a', '#36202a', 'mohawk', '#d8a8ff', '#9a6ad8', { build: 1.4, tall: 1.2 }) },
  { name: 'Steel', rank: '4.1', atk: 6, metal: true, avatar: mk('Steel', '#a8b0b8', '#868e98', '#4a5058', '#363c44', '#2a3038', '#1e2228', 'bob', '#d0d8e0', '#868e98', { build: 1.3, tall: 1.25 }) },
];
const OFFCOLOR: Avatar = mk('Off-Color', '#d9a8c8', '#b888a8', '#5a3a6a', '#422a50', '#3a3a3a', '#2a2a2a', 'bob', '#f0c0e0', '#b888a8');

const COURTS = [
  { code: '0', court: 'Court Alpha', diamond: 'Alpha Black', color: '#1e1a24', ring: '#d9a83a' },
  { code: '1', court: 'Court Theta', diamond: 'Theta Gold', color: '#d9a83a', ring: '#fff0b0' },
  { code: '2', court: 'Court Epsilon', diamond: 'Epsilon Blue', color: '#3a6ad8', ring: '#bcd8ff' },
  { code: '3', court: 'Court Nightshade', diamond: 'Nightshade Violet', color: '#6a3aa8', ring: '#d8b8ff' },
  { code: '4', court: 'Court Maroon', diamond: 'Maroon Red', color: '#a8283a', ring: '#ffb0b8' },
  { code: '5', court: 'Court Kandy', diamond: 'Bi-Colored Kandy', color: '#e05aa8', ring: '#7ae0d0' },
  { code: '6', court: 'Court Saturn', diamond: 'Saturn Light', color: '#e08a2a', ring: '#ffe0a8' },
];
const METAL = { code: '01', court: 'Metal Society', diamond: 'Metal Society', color: '#8a94a4', ring: '#e8eef4' };
const KINDER = [{ k: 'S', name: 'Solstice Kindergarten' }, { k: 'O', name: 'Omicron Kindergarten' }, { k: 'O', name: 'Ocram Kindergarten' }, { k: 'M', name: 'Militia Kindergarten' }];
const FAKE_K = ['B', 'T', 'R', 'Z', 'P'];
const DESTS = ['Homeworld Core', 'Ocram Kindergarten', 'Solstice Kindergarten', 'Club Imperious', 'Sector 9 Foundry', 'The Outer Rim', 'Gugungagap Platform', 'Crystal Market'];
const CLOSED = ['The Outer Rim', 'Gugungagap Platform'];
const LETTERS = 'ABCDEFGHJKLMNPRSTVWXY';

interface Visitor { type: GemType; court: typeof COURTS[number]; facet: string; cut: string; dest: string; valid: number; seal: typeof COURTS[number]; line: string; special?: 'offcolor' }

const DAYS = [
  { cycle: 412, n: 6, rule: 'Check every Warp Pass. Turn away anyone whose pass has run out. A pass is good through the cycle written on it.' },
  { cycle: 413, n: 7, rule: 'The first character of a Facet is the code of the Diamond who made the gem. It has to match the Court on the pass. Metal Society gems use 01.' },
  { cycle: 414, n: 8, rule: 'Next character is the first letter of the gem\'s kindergarten, and it has to be a real one. The character after that is the gem\'s rank with the decimal cut off. Check it in the Gem-Type guide.' },
  { cycle: 415, n: 8, rule: 'The Outer Rim and Gugungagap Platform are closed. Nobody gets a warp there, for any reason.' },
  { cycle: 416, n: 9, rule: 'Every pass now needs a seal from the gem\'s own Court. Check the seal\'s colors against the Court list.' },
];

const LINES = ['Long line today, huh?', 'Morning.', 'Please hurry, I\'m late.', 'My Agate sent me.', 'Is the warp running on time?', 'Hi! First time warping alone.', 'Just doing my job.', 'Nice visor.', 'Same as yesterday.', 'I hate this part.'];
const LIE_LINES = ['It\'s fine, I renewed it.', 'They told me it was all in order.', 'Just let me through, it\'s urgent.', 'Don\'t look so closely.', 'My Agate said this would work.'];

const z = (code: string) => code.replace(/0/g, '<span class="z0">0</span>');

export function initCheckpoint(root: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const cv = $<HTMLCanvasElement>('#cp-gem');
  const c = cv.getContext('2d')!;

  interface Save { day: number; best: number[]; spared?: boolean }
  const save = store.get<Save>('cp-save', { day: 0, best: [] });
  const persist = () => store.set('cp-save', save);

  let day = 0, queue: Visitor[] = [], cur: Visitor | null = null, served = 0, right = 0, wrong = 0;
  let slide = 1, leaving = 0, tab: 'rules' | 'codes' | 'types' | 'places' = 'rules', stampAnim = '', flash = '';

  function violations(v: Visitor, d: number): string[] {
    const out: string[] = [];
    if (v.special) return ['No Warp Pass at all.'];
    const cyc = DAYS[d].cycle;
    if (v.valid < cyc) out.push(`The pass ran out on Cycle ${v.valid}.`);
    const isMetal = !!v.type.metal;
    const codeLen = isMetal ? 2 : 1;
    const want = isMetal ? METAL : v.court;
    if (d >= 1 && v.facet.slice(0, codeLen) !== want.code) out.push(`The Facet starts with ${v.facet.slice(0, codeLen)}, but ${want.court} is ${want.code}.`);
    if (d >= 2) {
      const k = v.facet[codeLen];
      if (!KINDER.some((x) => x.k === k)) out.push(`${k} isn't the first letter of any kindergarten.`);
      const r = v.facet[codeLen + 1];
      if (r !== v.type.rank[0]) out.push(`The rank in the Facet is ${r}, but a ${v.type.name} is Rank ${v.type.rank}.`);
    }
    if (d >= 3 && CLOSED.includes(v.dest)) out.push(`${v.dest} is closed.`);
    if (d >= 4 && v.seal.court !== want.court) out.push(`The seal is from ${v.seal.court}, not ${want.court}.`);
    return out;
  }

  function makeVisitor(d: number): Visitor {
    const type = pick(TYPES);
    const court = pick(COURTS);
    const want = type.metal ? METAL : court;
    const kg = pick(KINDER).k;
    const facet = `${want.code}${kg}${type.rank[0]}${pick([...LETTERS])}`;
    const cut = `${type.atk + Math.floor(Math.random() * 3) - 1}X${pick([...LETTERS])}`;
    const cyc = DAYS[d].cycle;
    const v: Visitor = { type, court: want as typeof COURTS[number], facet, cut, dest: pick(DESTS.filter((x) => d < 3 ? true : !CLOSED.includes(x))), valid: cyc + 1 + Math.floor(Math.random() * 12), seal: want as typeof COURTS[number], line: pick(LINES) };
    if (d < 3 && CLOSED.includes(v.dest) && Math.random() < 0.6) v.dest = pick(DESTS.slice(0, 5));
    if (Math.random() < 0.42) {
      // Break one of today's rules
      const kinds = ['expired', 'court', 'kinder', 'rank', 'closed', 'seal'].slice(0, [1, 2, 4, 5, 6][d]);
      const k = pick(kinds);
      const len = type.metal ? 2 : 1;
      if (k === 'expired') v.valid = cyc - 1 - Math.floor(Math.random() * 20);
      else if (k === 'court') { const other = pick(COURTS.filter((x) => x.code !== want.code)); v.facet = other.code + v.facet.slice(len); }
      else if (k === 'kinder') v.facet = v.facet.slice(0, len) + pick(FAKE_K) + v.facet.slice(len + 1);
      else if (k === 'rank') { const ranks = ['2', '3', '4', '5'].filter((r) => r !== type.rank[0]); v.facet = v.facet.slice(0, len + 1) + pick(ranks) + v.facet.slice(len + 2); }
      else if (k === 'closed') v.dest = pick(CLOSED);
      else if (k === 'seal') v.seal = pick([...COURTS, METAL].filter((x) => x.court !== want.court)) as typeof COURTS[number];
      if (Math.random() < 0.5) v.line = pick(LIE_LINES);
    }
    return v;
  }

  // ---------- screens ----------
  function startDay(d: number) {
    day = d; served = 0; right = 0; wrong = 0;
    queue = Array.from({ length: DAYS[d].n }, () => makeVisitor(d));
    if (d === 4) queue.push({ type: { name: 'Off-Color', rank: '?', atk: 0, avatar: OFFCOLOR }, court: COURTS[0], facet: '', cut: '', dest: '', valid: 0, seal: COURTS[0], line: 'Please. I don\'t have a pass. If I go back, they\'ll shatter me.', special: 'offcolor' });
    tab = 'rules';
    $('#cp-over').hidden = true;
    nextGem();
  }
  function nextGem() {
    cur = queue.shift() ?? null;
    if (!cur) { endDay(); return; }
    slide = 1; leaving = 0; stampAnim = '';
    render();
  }
  function decide(ok: boolean) {
    if (!cur || leaving) return;
    const v = violations(cur, day);
    const correct = ok ? v.length === 0 : v.length > 0;
    if (cur.special) { save.spared = ok; persist(); }
    if (correct) right++; else wrong++;
    flash = correct ? (ok ? 'Good call.' : `Good catch. ${v[0]}`) : ok ? `Citation: ${v[0]}` : 'Citation: that pass was fine.';
    stampAnim = ok ? 'APPROVED' : 'DENIED';
    served++;
    leaving = 0.001;
    render();
    setTimeout(() => nextGem(), 1300);
  }
  function endDay() {
    const passed = wrong <= 3;
    if (passed) {
      save.best[day] = Math.max(save.best[day] ?? 0, right);
      save.day = Math.max(save.day, Math.min(DAYS.length - 1, day + 1));
      persist();
      unlock('cp-day');
      if (wrong === 0) unlock('cp-perfect');
      if (day === DAYS.length - 1) unlock('cp-all');
    }
    const last = day === DAYS.length - 1;
    let note = passed ? (wrong === 0 ? 'Your Agate looked at your log and nodded. That\'s about as close to praise as she gets.' : 'Your Agate signed off on your log. A few mistakes, but the hub kept moving.') : 'Your Agate is not happy. Too many bad passes got through, or too many good gems got turned away. Try the day again.';
    if (passed && last) note += save.spared ? ' Nobody asks about the off-color you let through. You think about her sometimes.' : ' The off-color didn\'t come back. You try not to think about where she went.';
    const o = $('#cp-over'); o.hidden = false;
    o.innerHTML = `<div class="cp-card"><h3>End of Cycle ${DAYS[day].cycle}</h3>
      <p><b>${right}</b> correct · <b>${wrong}</b> citation${wrong === 1 ? '' : 's'}</p><p>${note}</p>
      <div class="cp-btns">${passed && !last ? `<button type="button" class="cp-btn go" data-day="${day + 1}">Next day</button>` : ''}<button type="button" class="cp-btn" data-day="${passed && last ? 0 : day}">${passed && last ? 'Start from Day 1' : passed ? 'Play this day again' : 'Try again'}</button><button type="button" class="cp-btn" data-menu="1">Day select</button></div></div>`;
  }
  function menu() {
    cur = null; render();
    const o = $('#cp-over'); o.hidden = false;
    o.innerHTML = `<div class="cp-card"><h3>Checkpoint</h3>
      <p>You're a Tanzanite on watch at the North Warp Hub. Check every Warp Pass against the rules, then stamp it APPROVED or DENIED. More than three citations in a day and your Agate makes you redo it.</p>
      <div class="cp-days">${DAYS.map((d, k) => `<button type="button" class="cp-btn ${k === save.day ? 'go' : ''}" data-day="${k}" ${k > save.day ? 'disabled' : ''}>Day ${k + 1}${save.best[k] !== undefined ? ' ✓' : ''}</button>`).join('')}</div></div>`;
  }

  function sealHtml(s: { court: string; color: string; ring: string }) {
    return `<div class="cp-seal" style="--sc:${s.color};--sr:${s.ring}"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18"/><path d="M20 8 l9 9 -9 15 -9-15z"/></svg><span>${s.court}</span></div>`;
  }
  function render() {
    const d = DAYS[day];
    $('#cp-status').innerHTML = `<b>Day ${day + 1}</b> · Cycle ${d.cycle} · ${Math.max(0, d.n + (day === 4 ? 1 : 0) - served)} in line · <span class="bad">${wrong} citation${wrong === 1 ? '' : 's'}</span>`;
    const pass = $('#cp-pass');
    if (!cur) pass.innerHTML = '<p class="cp-empty">Nobody at the window.</p>';
    else if (cur.special) pass.innerHTML = '<p class="cp-empty">She has no papers. Nothing at all.</p>';
    else pass.innerHTML = `<div class="cp-doc ${stampAnim ? 'stamped' : ''}">
      <h4>WARP PASS <small>North Warp Hub</small></h4>
      <dl><dt>Gem-Type</dt><dd>${cur.type.name}</dd><dt>Facet & Cut</dt><dd class="code">${z(cur.facet)} - ${z(cur.cut)}</dd><dt>Court</dt><dd>${cur.type.metal ? METAL.court : cur.court.court}</dd><dt>Destination</dt><dd>${cur.dest}</dd><dt>Good through</dt><dd>Cycle ${cur.valid}</dd></dl>
      ${day >= 4 ? sealHtml(cur.seal) : ''}
      ${stampAnim ? `<div class="cp-stamp ${stampAnim === 'APPROVED' ? 'ok' : 'no'}">${stampAnim}</div>` : ''}</div>`;
    $('#cp-say').textContent = cur ? `"${cur.line}"` : '';
    $('#cp-name').textContent = cur ? cur.type.name : '';
    $('#cp-flash').textContent = flash; $('#cp-flash').className = `cp-flash ${flash.startsWith('Citation') ? 'bad' : ''}`;
    root.querySelectorAll<HTMLButtonElement>('.cp-decide').forEach((b) => (b.disabled = !cur || !!leaving));
    // Rulebook
    root.querySelectorAll<HTMLElement>('[data-tab-cp]').forEach((b) => b.classList.toggle('on', b.dataset.tabCp === tab));
    const book = $('#cp-book');
    if (tab === 'rules') book.innerHTML = `<ol>${DAYS.slice(0, day + 1).map((x, k) => `<li class="${k === day ? 'new' : ''}">${k === day && day > 0 ? '<b>New:</b> ' : ''}${x.rule}</li>`).join('')}</ol><p class="cp-small">Today is Cycle ${d.cycle}.</p>`;
    else if (tab === 'codes') book.innerHTML = `<table><tr><th>Code</th><th>Court</th>${day >= 4 ? '<th>Seal</th>' : ''}</tr>${[...COURTS, METAL].map((x) => `<tr><td class="code">${z(x.code)}</td><td>${x.court}<small> · ${x.diamond}</small></td>${day >= 4 ? `<td><span class="cp-dot" style="--sc:${x.color};--sr:${x.ring}"></span></td>` : ''}</tr>`).join('')}</table>`;
    else if (tab === 'types') book.innerHTML = `<table><tr><th>Gem-Type</th><th>Rank</th></tr>${[...TYPES].sort((a, b) => a.name.localeCompare(b.name)).map((x) => `<tr><td><span class="cp-swatch" style="background:${x.avatar.skin}"></span>${x.name}${x.metal ? ' <small>(Metal)</small>' : ''}</td><td class="code">${x.rank}</td></tr>`).join('')}</table>`;
    else book.innerHTML = `<p><b>Kindergartens</b></p><ul>${KINDER.map((x) => `<li><span class="code">${x.k}</span> ${x.name}</li>`).join('')}</ul><p><b>Destinations</b></p><ul>${DESTS.map((x) => `<li>${x}${day >= 3 && CLOSED.includes(x) ? ' <span class="bad">CLOSED</span>' : ''}</li>`).join('')}</ul>`;
  }

  root.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!t || (t as HTMLButtonElement).disabled) return;
    if (t.dataset.tabCp) { tab = t.dataset.tabCp as typeof tab; render(); }
    else if (t.dataset.ok) decide(t.dataset.ok === '1');
    else if (t.dataset.day !== undefined) startDay(Number(t.dataset.day));
    else if (t.dataset.menu) menu();
  });
  window.addEventListener('keydown', (e) => {
    if (root.hidden || !cur || leaving) return;
    if (e.code === 'KeyA') decide(true);
    if (e.code === 'KeyD') decide(false);
  });

  // ---------- the gem at the window ----------
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = 260 * dpr; cv.height = 240 * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  let last = 0;
  (function frame(now: number) {
    requestAnimationFrame(frame);
    if (root.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    slide = Math.max(0, slide - dt * 3);
    if (leaving) leaving += dt;
    c.clearRect(0, 0, 260, 240);
    // Booth window frame and the hub behind
    const g = c.createLinearGradient(0, 0, 0, 240); g.addColorStop(0, '#16324a'); g.addColorStop(1, '#0c1c2c');
    c.fillStyle = g; c.fillRect(0, 0, 260, 240);
    c.fillStyle = 'rgba(120,220,255,0.08)'; for (let k = 0; k < 5; k++) c.fillRect(20 + k * 52, 0, 18, 240);
    c.fillStyle = '#2a4a5a'; c.beginPath(); c.ellipse(130, 226, 100, 12, 0, 0, Math.PI * 2); c.fill();
    if (cur) {
      const a = cur.type.avatar, tall = a.tall ?? 1;
      const s = Math.min(2.6, 190 / (70 + (tall - 1) * 48));
      c.save();
      c.translate(130 + slide * 180 - (leaving ? leaving * 260 : 0), 224);
      if (leaving) c.scale(-1, 1);
      drawAvatar(c, a, slide > 0.02 || leaving ? 'run' : 'idle', now / 1000, s);
      c.restore();
    }
    // Glass with a counter
    c.fillStyle = 'rgba(160,230,255,0.06)'; c.fillRect(0, 0, 260, 240);
    c.fillStyle = '#3a5868'; c.fillRect(0, 228, 260, 12);
  })(0);

  menu();
}
