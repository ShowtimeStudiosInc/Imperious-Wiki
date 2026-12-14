// Gem Duel: three-on-three sparring using the server's battle rules.
// FIGHT rolls a d20 against the weapon's Hit Number plus the target's SPD / 4, rolls the damage die per hit,
// adds ATK once, and each hit loses DEF / 4. Turns go by SPD. Defend halves damage. The Star Gauge fills
// 2 marks a round (plus crits, dodges and Defends) and pays out 5 SP when full, up to the party's 9 SP cap.

import { store, unlock } from './common';
import { AVATARS, CAST, drawAvatar, type Avatar, type Pose } from './runner/art';

type Status = 'burn' | 'atkdown' | 'hush' | 'cover' | 'marked' | 'evasive' | 'stalled' | 'taunted' | 'distracted';
interface Kind {
  id: string; name: string; hp: number; atk: number; def: number; spd: number; int: number; mag: number;
  weapon: { name: string; hits: number; die: number; hit: number };
  act: { name: string; text: string };
  spell?: { name: string; cost: number; text: string };
  avatar: Avatar;
}
const base = { id: '', slug: '', blurb: '', perk: '', hearts: 3, speed: 1, float: false, trim: '#f2c14e', gemAt: 'chest' as const };
const mk = (name: string, skin: string, skinShade: string, hair: string, hairShade: string, outfit: string, outfitShade: string, hairStyle: Avatar['hairStyle'], gem: string, gemShade: string, extra: Partial<Avatar> = {}): Avatar =>
  ({ ...base, name, skin, skinShade, hair, hairShade, outfit, outfitShade, hairStyle, gem, gemShade, boots: outfitShade, ...extra });

const KINDS: Kind[] = [
  { id: 'jasper', name: 'Jasper', hp: 38, atk: 10, def: 9, spd: 4, int: 3, mag: 2, weapon: { name: 'Fists', hits: 3, die: 4, hit: 8 }, act: { name: 'Intimidate', text: 'Scares the target. Their ATK drops by 3 for 2 rounds.' }, avatar: CAST.jasper },
  { id: 'hessonite', name: 'Hessonite', hp: 38, atk: 9, def: 9, spd: 5, int: 7, mag: 4, weapon: { name: 'Saber', hits: 1, die: 12, hit: 8 }, act: { name: 'Strategy', text: 'Plans the fight. Your side gets +3 SPD and advantage on the next FIGHT.' }, avatar: mk('Hessonite', '#e8834a', '#c4652e', '#7a2a14', '#5a1c0c', '#3a1a2a', '#2a1020', 'spiky', '#ff9a5a', '#c4652e', { tall: 1.35 }) },
  { id: 'topaz', name: 'Topaz', hp: 40, atk: 10, def: 10, spd: 4, int: 3, mag: 3, weapon: { name: 'Mace', hits: 2, die: 6, hit: 9 }, act: { name: 'Guard', text: 'Holds the line. Defends, and the attacker takes 3 damage back for each hit.' }, avatar: mk('Topaz', '#f2d27a', '#d4b058', '#f8f0c8', '#e0d4a0', '#7a5a1a', '#5a4010', 'bob', '#ffe08a', '#d4b058', { build: 1.4, tall: 1.4 }) },
  { id: 'agate', name: 'Agate', hp: 36, atk: 7, def: 8, spd: 5, int: 7, mag: 3, weapon: { name: 'Whip', hits: 2, die: 5, hit: 8 }, act: { name: 'Command', text: 'Gives an order. The next gem on your side to FIGHT gets advantage and +3 damage.' }, avatar: CAST.agate },
  { id: 'zircon', name: 'Zircon', hp: 28, atk: 5, def: 4, spd: 5, int: 10, mag: 3, weapon: { name: 'Gavel', hits: 1, die: 8, hit: 8 }, act: { name: 'Argue', text: 'Talks circles around the target. They are Hushed and can\'t cast spells for 2 rounds.' }, avatar: CAST.zircon },
  { id: 'azurite', name: 'Azurite', hp: 30, atk: 4, def: 5, spd: 5, int: 11, mag: 5, weapon: { name: 'Ruler', hits: 2, die: 4, hit: 8 }, act: { name: 'Cite the Rules', text: 'Buries the target in rules. They resist with INT, or lose their next turn.' }, avatar: CAST.azurite },
  { id: 'ocean-jasper', name: 'Ocean Jasper', hp: 34, atk: 9, def: 7, spd: 4, int: 4, mag: 4, weapon: { name: 'Harpoon', hits: 1, die: 10, hit: 8 }, act: { name: 'Wait It Out', text: 'Defends this round. Her next FIGHT crits on 15 or higher.' }, avatar: AVATARS[1] },
  { id: 'tigers-eye', name: "Tiger's Eye", hp: 32, atk: 10, def: 6, spd: 6, int: 3, mag: 3, weapon: { name: 'Claws', hits: 2, die: 6, hit: 8 }, act: { name: 'Stalk', text: 'Slips out of sight. Her next FIGHT has advantage and ignores DEF.' }, avatar: AVATARS[2] },
  { id: 'carnelian', name: 'Carnelian', hp: 34, atk: 8, def: 7, spd: 5, int: 4, mag: 4, weapon: { name: 'Gauntlets', hits: 3, die: 4, hit: 8 }, act: { name: 'Dig In', text: 'Takes cover. +3 DEF for 2 rounds.' }, avatar: AVATARS[0] },
  { id: 'citrine', name: 'Citrine', hp: 30, atk: 9, def: 5, spd: 5, int: 5, mag: 4, weapon: { name: 'Knuckles', hits: 4, die: 3, hit: 8 }, act: { name: 'Taunt', text: 'Provokes the target. They have to FIGHT next round, with disadvantage.' }, avatar: CAST.citrine },
  { id: 'smoky', name: 'Smoky Quartz', hp: 32, atk: 9, def: 6, spd: 4, int: 5, mag: 4, weapon: { name: 'Flail', hits: 2, die: 6, hit: 9 }, act: { name: 'Distract', text: 'Cracks a joke. The target\'s next attack has disadvantage.' }, avatar: CAST['smoky-quartz'] },
  { id: 'celestite', name: 'Celestite', hp: 32, atk: 2, def: 6, spd: 4, int: 9, mag: 6, weapon: { name: 'Staff', hits: 1, die: 4, hit: 8 }, act: { name: 'Diagnose', text: 'Finds what\'s wrong. Clears every bad status from your active gem.' }, spell: { name: 'Stabilize', cost: 3, text: 'Heals a gem on your side for 2d4 + MAG. Can bring back a poofed gem at that much HP.' }, avatar: mk('Celestite', '#bcd8f0', '#98b8d8', '#e8f4ff', '#c8dcf0', '#3a4a7a', '#2a3860', 'bun', '#e0f0ff', '#98b8d8', { tall: 1.3, gemAt: 'forehead' }) },
  { id: 'sunstone', name: 'Sunstone', hp: 26, atk: 4, def: 3, spd: 4, int: 6, mag: 5, weapon: { name: 'Mitts', hits: 3, die: 3, hit: 8 }, act: { name: 'Advise', text: 'Reads the fight. Your side\'s next FIGHT gets advantage.' }, spell: { name: 'Solar Flare', cost: 2, text: '2d4 + MAG fire damage and Burn (5 a round, 2 rounds). Twice in a row costs her 4 HP.' }, avatar: mk('Sunstone', '#f0a070', '#d08050', '#e05a2a', '#b84018', '#5a2a3a', '#42202a', 'puff', '#ffb88a', '#d08050') },
  { id: 'nephrite', name: 'Nephrite', hp: 26, atk: 6, def: 3, spd: 8, int: 6, mag: 2, weapon: { name: 'Blaster', hits: 3, die: 4, hit: 8 }, act: { name: 'Pilot', text: 'Flies evasive. Attacks against her need 4 more to hit for 2 rounds.' }, avatar: mk('Nephrite', '#5aa86a', '#3e8850', '#1e4a2a', '#143820', '#2a3a3a', '#1c2828', 'buzz', '#7ad08a', '#3e8850') },
  { id: 'rutile', name: 'Rutile', hp: 28, atk: 5, def: 4, spd: 6, int: 9, mag: 3, weapon: { name: 'Sling', hits: 2, die: 4, hit: 8 }, act: { name: 'Read the Land', text: 'Spots bad footing. The target\'s next attack has disadvantage, and yours gets +2 damage.' }, avatar: mk('Rutile', '#e8c89a', '#c8a678', '#c47a2a', '#a05c18', '#4a3a5a', '#382a46', 'long', '#f0d8a8', '#c8a678', { gemAt: 'forehead' }) },
  { id: 'flint', name: 'Flint', hp: 32, atk: 5, def: 6, spd: 5, int: 8, mag: 3, weapon: { name: 'Baton', hits: 2, die: 5, hit: 8 }, act: { name: 'Call It In', text: 'Marks the target. Every hit against them does +2 damage for 3 rounds.' }, avatar: mk('Flint', '#7a7a84', '#5e5e68', '#2a2a30', '#1a1a20', '#3a3040', '#2a2230', 'buzz', '#9a9aa4', '#5e5e68') },
];
const K = Object.fromEntries(KINDS.map((k) => [k.id, k]));

const LADDER = [
  { name: 'Rookie Quartz Squad', team: ['carnelian', 'smoky', 'citrine'], line: 'Fresh out of the Omicron Kindergarten and itching to prove it.' },
  { name: 'Records Office', team: ['zircon', 'rutile', 'flint'], line: 'They read the rulebook. All of it. Twice.' },
  { name: 'Night Watch', team: ['tigers-eye', 'nephrite', 'ocean-jasper'], line: 'Fast, sneaky, and patient.' },
  { name: 'Field Hospital', team: ['celestite', 'sunstone', 'topaz'], line: 'A wall, a fire, and a healer behind both.' },
  { name: 'The Officers', team: ['hessonite', 'agate', 'jasper'], line: 'The ones who give the orders. They don\'t lose often.' },
];

interface Fighter { k: Kind; hp: number; st: Partial<Record<Status, number>>; defend: boolean; guard: boolean; adv: boolean; bonus: number; critOn: number; ignoreDef: boolean; lastFlare: boolean }
interface Side { team: Fighter[]; active: number; sp: number; stars: number; spdUp: number }
type Act = { kind: 'fight' } | { kind: 'act' } | { kind: 'spell'; target?: number } | { kind: 'defend' } | { kind: 'swap'; to: number };

const d = (n: number) => 1 + Math.floor(Math.random() * n);

export function initDuel(root: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const cv = $<HTMLCanvasElement>('#du-canvas'), wrap = $('.du-wrap'), ctl = $('#du-ctl'), log = $('#du-log');
  const c = cv.getContext('2d')!;
  const VW = 640, VH = 300;

  interface Save { beat: number; champ?: boolean }
  const save = store.get<Save>('du-save', { beat: 0 });
  const persist = () => store.set('du-save', save);

  let me: Side, foe: Side, stage = 0, picks: string[] = [], busy = false, gid = 0;
  const fx = { lunge: [0, 0], shake: [0, 0], nums: [] as { side: number; text: string; t: number; color: string }[] };

  const mkF = (k: Kind): Fighter => ({ k, hp: k.hp, st: {}, defend: false, guard: false, adv: false, bonus: 0, critOn: 19, ignoreDef: false, lastFlare: false });
  const act = (s: Side) => s.team[s.active];
  const alive = (s: Side) => s.team.filter((f) => f.hp > 0);
  const wait = (ms: number) => new Promise<void>((res, rej) => { const g = gid; setTimeout(() => (g === gid ? res() : rej('stop')), ms); });
  const say = (t: string) => { const p = document.createElement('p'); p.textContent = t; log.prepend(p); while (log.children.length > 7) log.lastChild!.remove(); };
  const atkOf = (f: Fighter) => f.k.atk - (f.st.atkdown ? 3 : 0);
  const defOf = (f: Fighter) => f.k.def + (f.st.cover ? 3 : 0);

  // ---------- screens ----------
  function pickScreen() {
    gid++; busy = false; picks = [];
    $('#du-stage').hidden = true; log.innerHTML = '';
    const next = LADDER[Math.min(save.beat, LADDER.length - 1)];
    ctl.innerHTML = `<div class="du-pick"><h3>Pick three gems</h3><p class="du-small">Next match: <b>${next.name}</b>. ${next.line}${save.champ ? ' You\'ve already beaten the ladder once.' : ''}</p>
      <div class="du-grid">${KINDS.map((k) => `<button type="button" class="du-card" data-pick="${k.id}"><canvas width="90" height="100"></canvas><b>${k.name}</b>
        <span class="du-stats">HP ${k.hp} · ATK ${k.atk} · DEF ${k.def} · SPD ${k.spd}</span>
        <span>${k.weapon.name}: ${k.weapon.hits} hit${k.weapon.hits > 1 ? 's' : ''} of d${k.weapon.die}</span>
        <span><i>ACT</i> ${k.act.name}: ${k.act.text}</span>${k.spell ? `<span><i>SPELL</i> ${k.spell.name} (${k.spell.cost} SP): ${k.spell.text}</span>` : ''}</button>`).join('')}</div>
      <div class="du-ladder">${LADDER.map((l, i) => `<span class="${i < save.beat ? 'won' : i === save.beat ? 'next' : ''}">${l.name}</span>`).join(' › ')}</div>
      <button type="button" class="du-go" data-go="1" disabled>Pick 3 to start</button></div>`;
    ctl.querySelectorAll<HTMLCanvasElement>('.du-card canvas').forEach((pc, i) => {
      const k = KINDS[i], x = pc.getContext('2d')!;
      pc.width = 180; pc.height = 200; x.scale(2, 2); x.translate(45, 97); drawAvatar(x, k.avatar, 'idle', 0.5, Math.min(1.5, 92 / (66 + ((k.avatar.tall ?? 1) - 1) * 48)));
    });
  }
  function startMatch() {
    gid++; stage = Math.min(save.beat, LADDER.length - 1);
    me = { team: picks.map((id) => mkF(K[id])), active: 0, sp: 2, stars: 0, spdUp: 0 };
    foe = { team: LADDER[stage].team.map((id) => mkF(K[id])), active: 0, sp: 2, stars: 0, spdUp: 0 };
    $('#du-stage').hidden = false; log.innerHTML = '';
    say(`${LADDER[stage].name} wants to spar. ${act(foe).k.name} steps up.`);
    menu();
  }
  function menu() {
    busy = false;
    const f = act(me);
    const spell = f.k.spell;
    ctl.innerHTML = `<div class="du-acts">
      <button type="button" class="du-b fight" data-a="fight">FIGHT<small>${f.k.weapon.name}</small></button>
      <button type="button" class="du-b actb" data-a="act">ACT<small>${f.k.act.name}</small></button>
      ${spell ? `<button type="button" class="du-b spell" data-a="spell" ${me.sp < spell.cost || f.st.hush ? 'disabled' : ''}>SPELL<small>${spell.name} · ${spell.cost} SP</small></button>` : ''}
      <button type="button" class="du-b def" data-a="defend">DEFEND<small>Halve damage</small></button>
      <button type="button" class="du-b swap" data-a="swap" ${alive(me).length < 2 ? 'disabled' : ''}>SWAP<small>Uses your turn</small></button></div>
      <p class="du-small">${f.k.act.name}: ${f.k.act.text}</p>`;
  }
  function swapMenu(forced: boolean) {
    ctl.innerHTML = `<div class="du-acts">${me.team.map((f, i) => `<button type="button" class="du-b swap" data-to="${i}" ${f.hp <= 0 || i === me.active ? 'disabled' : ''}>${f.k.name}<small>${Math.max(0, f.hp)} / ${f.k.hp} HP</small></button>`).join('')}${forced ? '' : '<button type="button" class="du-b" data-a="back">Back</button>'}</div>`;
    return new Promise<number>((res) => { swapWaiter = res; });
  }
  let swapWaiter: ((i: number) => void) | null = null;

  ctl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b || b.disabled) return;
    if (b.dataset.pick) {
      const id = b.dataset.pick;
      picks = picks.includes(id) ? picks.filter((p) => p !== id) : picks.length < 3 ? [...picks, id] : picks;
      ctl.querySelectorAll<HTMLElement>('.du-card').forEach((x) => x.classList.toggle('on', picks.includes(x.dataset.pick!)));
      const go = ctl.querySelector<HTMLButtonElement>('[data-go]')!; go.disabled = picks.length !== 3; go.textContent = picks.length === 3 ? `Fight ${LADDER[Math.min(save.beat, LADDER.length - 1)].name}` : `Pick ${3 - picks.length} more`;
      return;
    }
    if (b.dataset.go) { startMatch(); return; }
    if (b.dataset.again) { pickScreen(); return; }
    if (b.dataset.to !== undefined && swapWaiter) { const w = swapWaiter; swapWaiter = null; w(Number(b.dataset.to)); return; }
    if (busy) return;
    const a = b.dataset.a;
    if (a === 'back') { menu(); return; }
    if (a === 'swap') { run(async () => { const to = await swapMenu(false); await round({ kind: 'swap', to }); }); return; }
    if (a === 'fight' || a === 'act' || a === 'defend' || a === 'spell') run(() => round({ kind: a } as Act));
  });
  const run = (f: () => Promise<void>) => { f().catch((e) => { if (e !== 'stop') throw e; }); };

  // ---------- computer choices ----------
  function aiPick(): Act {
    const f = act(foe), o = act(me);
    const hpFrac = f.hp / f.k.hp;
    if (f.st.taunted) return { kind: 'fight' };
    const others = foe.team.map((x, i) => ({ x, i })).filter(({ x, i }) => x.hp > 0 && i !== foe.active);
    if (f.k.spell?.name === 'Stabilize' && foe.sp >= 3 && !f.st.hush) {
      const hurt = foe.team.map((x, i) => ({ x, i })).filter(({ x }) => x.hp < x.k.hp * 0.45).sort((a, b) => a.x.hp - b.x.hp)[0];
      if (hurt) return { kind: 'spell', target: hurt.i };
    }
    if (f.k.spell?.name === 'Solar Flare' && foe.sp >= 2 && !f.st.hush && !f.lastFlare) return { kind: 'spell' };
    if (hpFrac < 0.3 && others.length && Math.random() < 0.35) return { kind: 'swap', to: others.sort((a, b) => b.x.hp - a.x.hp)[0].i };
    const useAct = (() => {
      switch (f.k.id) {
        case 'jasper': return !o.st.atkdown && o.k.atk >= 7;
        case 'zircon': return !!o.k.spell && !o.st.hush;
        case 'carnelian': return !f.st.cover && hpFrac < 0.8;
        case 'tigers-eye': return !f.ignoreDef && Math.random() < 0.5;
        case 'nephrite': return !f.st.evasive;
        case 'flint': return !o.st.marked;
        case 'agate': case 'hessonite': case 'sunstone': return !f.adv && Math.random() < 0.4;
        case 'azurite': return !o.st.stalled && Math.random() < 0.5;
        case 'citrine': return !o.st.taunted && !!o.k.spell;
        case 'celestite': return Object.keys(f.st).some((s) => ['burn', 'atkdown', 'hush', 'stalled', 'taunted', 'distracted'].includes(s));
        default: return Math.random() < 0.25;
      }
    })();
    if (useAct) return { kind: 'act' };
    if (hpFrac < 0.25 && Math.random() < 0.3) return { kind: 'defend' };
    return { kind: 'fight' };
  }

  // ---------- resolving a round ----------
  async function round(mine: Act) {
    busy = true; ctl.innerHTML = '<p class="du-small">…</p>';
    const theirs = aiPick();
    const order: [Side, Side, Act][] = [[me, foe, mine], [foe, me, theirs]];
    const guards = (s: Side, a: Act) => a.kind === 'defend' || (a.kind === 'act' && ['topaz', 'ocean-jasper', 'carnelian', 'nephrite'].includes(act(s).k.id));
    const spd = (s: Side, a: Act) => (a.kind === 'swap' ? 1000 : guards(s, a) ? 500 : 0) + act(s).k.spd + (s.spdUp > 0 ? 3 : 0) + Math.random() * 0.5;
    order.sort((a, b) => spd(b[0], b[2]) - spd(a[0], a[2]));
    for (const x of [...me.team, ...foe.team]) { x.defend = false; x.guard = false; }
    for (const [s, o, a] of order) {
      const f = act(s);
      if (f.hp <= 0) continue;
      if (f.st.stalled) { say(`${f.k.name} is still buried in paperwork and loses her turn.`); delete f.st.stalled; await wait(700); continue; }
      await doAct(s, o, a);
      if (alive(me).length === 0 || alive(foe).length === 0) break;
      if (act(o).hp <= 0) break;
    }
    // End of round
    for (const s of [me, foe]) {
      const f = act(s);
      if (f.hp > 0 && f.st.burn) { f.hp -= 5; pop(s, '5', '#ff9a3a'); say(`${f.k.name} takes 5 from her burn.`); }
      for (const x of s.team) for (const k of Object.keys(x.st) as Status[]) { if (k === 'stalled') continue; x.st[k]! -= 1; if (x.st[k]! <= 0) delete x.st[k]; }
      s.stars += 2; if (s.stars >= 10) { s.stars -= 10; s.sp = Math.min(9, s.sp + 5); say(`${s === me ? 'Your' : 'Their'} Star Gauge filled. +5 SP.`); }
      if (s.spdUp > 0) s.spdUp--;
    }
    await wait(400);
    await checkFaints();
  }

  async function checkFaints() {
    for (const s of [foe, me]) {
      const f = act(s);
      if (f.hp <= 0) {
        f.hp = Math.min(0, f.hp);
        say(`${f.k.name} poofed!`);
        await wait(700);
        if (!alive(s).length) { end(s === foe); return; }
        if (s === foe) { foe.active = foe.team.findIndex((x) => x.hp > 0); say(`${act(foe).k.name} steps in.`); }
        else { say('Pick who goes in next.'); me.active = await swapMenu(true); say(`${act(me).k.name} steps in.`); }
        await wait(500);
      }
    }
    menu();
  }

  function pop(s: Side, text: string, color: string) { fx.nums.push({ side: s === me ? 0 : 1, text, t: 0, color }); }

  async function doAct(s: Side, o: Side, a: Act) {
    const f = act(s), t = act(o), si = s === me ? 0 : 1;
    if (a.kind === 'swap') { const from = f.k.name; s.active = a.to; say(`${from} swaps out for ${act(s).k.name}.`); await wait(600); return; }
    if (a.kind === 'defend') { f.defend = true; s.stars++; say(`${f.k.name} defends.`); await wait(500); return; }
    if (a.kind === 'act') { await doActBonus(s, o); return; }
    if (a.kind === 'spell') {
      const sp = f.k.spell!;
      if (s.sp < sp.cost || f.st.hush) { say(`${f.k.name} can't cast right now.`); await wait(500); return; }
      s.sp -= sp.cost;
      if (sp.name === 'Stabilize') {
        const ti = a.target ?? s.team.map((x, i) => ({ x, i })).sort((p, q) => p.x.hp / p.x.k.hp - q.x.hp / q.x.k.hp)[0].i;
        const tgt = s.team[ti]; const h = d(4) + d(4) + f.k.mag;
        const wasOut = tgt.hp <= 0; tgt.hp = Math.min(tgt.k.hp, Math.max(0, tgt.hp) + h);
        say(wasOut ? `${f.k.name} reforms ${tgt.k.name} with ${h} HP!` : `${f.k.name} heals ${tgt.k.name} for ${h}.`);
        if (ti === s.active) pop(s, `+${h}`, '#7ae08a');
      } else {
        fx.lunge[si] = 1;
        const dmg = Math.max(1, d(4) + d(4) + f.k.mag - Math.floor(t.k.int / 4)) * (t.defend ? 0.5 : 1);
        const n = Math.ceil(dmg) + (t.st.marked ? 2 : 0);
        t.hp -= n; fx.shake[1 - si] = 0.5; pop(o, `${n}`, '#ff9a3a'); t.st.burn = 2;
        say(`${f.k.name} casts Solar Flare. ${n} fire damage, and ${t.k.name} is burning.`);
        if (f.lastFlare) { f.hp -= 4; say(`${f.k.name} pushes too hard and burns 4 of her own HP.`); }
        f.lastFlare = true;
        await wait(700); return;
      }
      f.lastFlare = false; await wait(700); return;
    }
    // FIGHT
    f.lastFlare = false;
    fx.lunge[si] = 1;
    const need = f.k.weapon.hit + Math.floor((t.k.spd + (o.spdUp > 0 ? 3 : 0)) / 4) + (t.st.evasive ? 4 : 0);
    const disadv = !!(f.st.distracted || f.st.taunted);
    const r1 = d(20), r2 = d(20);
    const roll = f.adv && !disadv ? Math.max(r1, r2) : disadv && !f.adv ? Math.min(r1, r2) : r1;
    delete f.st.distracted; delete f.st.taunted;
    const crit = roll >= f.critOn;
    if (roll !== 20 && (roll === 1 || roll < need)) {
      say(`${f.k.name} swings with her ${f.k.weapon.name}. ${t.k.name} dodges! (rolled ${roll}, needed ${need})`);
      o.stars++; pop(o, 'MISS', '#bff0ff');
      f.adv = false; await wait(800); return;
    }
    const red = f.ignoreDef ? 0 : Math.floor(defOf(t) / 4);
    let total = 0;
    for (let h = 0; h < f.k.weapon.hits; h++) total += Math.max(1, Math.round(d(f.k.weapon.die) * (crit ? 1.5 : 1)) - red) + (t.st.marked ? 2 : 0);
    total += atkOf(f) + f.bonus;
    if (t.defend) total = Math.ceil(total / 2);
    t.hp -= total; fx.shake[1 - si] = 0.6; pop(o, `${total}${crit ? '!' : ''}`, crit ? '#ffd94a' : '#ffffff');
    if (crit) s.stars++;
    say(`${f.k.name} hits ${t.k.name} ${f.k.weapon.hits > 1 ? `${f.k.weapon.hits} times ` : ''}with her ${f.k.weapon.name} for ${total}${crit ? '. Critical hit!' : '.'} (rolled ${roll})`);
    if (t.guard) { const back = 3 * f.k.weapon.hits; f.hp -= back; pop(s, `${back}`, '#ffd94a'); say(`${t.k.name}'s guard throws ${back} damage back.`); }
    f.adv = false; f.bonus = 0; f.ignoreDef = false; f.critOn = 19;
    await wait(850);
  }

  async function doActBonus(s: Side, o: Side) {
    const f = act(s), t = act(o);
    const nm = f.k.act.name;
    switch (f.k.id) {
      case 'jasper': t.st.atkdown = 2; say(`${f.k.name} uses ${nm}. ${t.k.name}'s ATK drops by 3.`); break;
      case 'hessonite': s.spdUp = 2; f.adv = true; s.team.forEach((x) => (x.adv = true)); say(`${f.k.name} uses ${nm}. Your side moves faster, and the next FIGHT has advantage.`); break;
      case 'topaz': f.defend = true; f.guard = true; s.stars++; say(`${f.k.name} uses ${nm} and plants her feet.`); break;
      case 'agate': s.team.forEach((x) => { x.adv = true; x.bonus = 3; }); say(`${f.k.name} gives an order. The next FIGHT gets advantage and +3 damage.`); break;
      case 'zircon': t.st.hush = 2; say(`${f.k.name} argues ${t.k.name} into a corner. She's Hushed.`); break;
      case 'azurite': { const r = d(20) + t.k.int, dc = 10 + Math.floor(f.k.int / 2); if (r < dc) { t.st.stalled = 1; say(`${f.k.name} cites rule after rule. ${t.k.name} loses her next turn. (${r} vs ${dc})`); } else say(`${f.k.name} cites the rules, but ${t.k.name} isn't having it. (${r} vs ${dc})`); break; }
      case 'ocean-jasper': f.defend = true; f.critOn = 15; s.stars++; say(`${f.k.name} waits it out. Her next FIGHT crits on 15 or higher.`); break;
      case 'tigers-eye': f.adv = true; f.ignoreDef = true; say(`${f.k.name} slips out of sight.`); break;
      case 'carnelian': f.st.cover = 2; say(`${f.k.name} digs in. +3 DEF.`); break;
      case 'citrine': t.st.taunted = 2; say(`${f.k.name} taunts ${t.k.name}. She's going to swing next, and swing badly.`); break;
      case 'smoky': t.st.distracted = 2; say(`${f.k.name} cracks a joke. ${t.k.name} is thrown off.`); break;
      case 'celestite': for (const k of ['burn', 'atkdown', 'hush', 'stalled', 'taunted', 'distracted'] as Status[]) delete f.st[k]; say(`${f.k.name} diagnoses herself and clears every bad status.`); break;
      case 'sunstone': s.team.forEach((x) => (x.adv = true)); say(`${f.k.name} reads the fight. The next FIGHT has advantage.`); break;
      case 'nephrite': f.st.evasive = 2; say(`${f.k.name} goes evasive. She's harder to hit.`); break;
      case 'rutile': t.st.distracted = 2; s.team.forEach((x) => (x.bonus = Math.max(x.bonus, 2))); say(`${f.k.name} spots bad footing under ${t.k.name}.`); break;
      case 'flint': t.st.marked = 3; say(`${f.k.name} calls it in. ${t.k.name} is marked.`); break;
    }
    await wait(800);
  }

  function end(won: boolean) {
    busy = true;
    if (won) {
      save.beat = Math.max(save.beat, stage + 1);
      unlock('du-first');
      if (stage === LADDER.length - 1) { save.champ = true; unlock('du-champ'); if (picks.every((p) => ['carnelian', 'smoky', 'citrine', 'jasper', 'topaz', 'ocean-jasper', 'tigers-eye'].includes(p))) unlock('du-quartz'); }
      if (save.beat >= LADDER.length) save.beat = LADDER.length - 1;
      persist();
    }
    const champ = won && stage === LADDER.length - 1;
    say(won ? `You beat ${LADDER[stage].name}!` : `${LADDER[stage].name} wins this one.`);
    ctl.innerHTML = `<div class="du-end"><h3>${champ ? 'You beat the whole ladder!' : won ? 'Match won!' : 'Match lost'}</h3><button type="button" class="du-go" data-again="1">${won && !champ ? 'Next match' : 'Pick a team'}</button></div>`;
  }

  // ---------- drawing ----------
  function resize() {
    const w = Math.min(wrap.clientWidth || VW, 760), s = w / VW, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = `${w}px`; cv.style.height = `${VH * s}px`; cv.width = Math.round(w * dpr); cv.height = Math.round(VH * s * dpr);
    c.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
  }
  new ResizeObserver(resize).observe(wrap);
  function drawSide(s: Side, si: number, t: number) {
    const f = act(s);
    const x = si === 0 ? 170 : 470, y = 250;
    const lunge = fx.lunge[si] > 0 ? Math.sin((1 - fx.lunge[si]) * Math.PI) * 40 : 0;
    const shake = fx.shake[si] > 0 ? Math.sin(t * 70) * 6 * fx.shake[si] : 0;
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.ellipse(x, y + 4, 70, 14, 0, 0, Math.PI * 2); c.fill();
    if (f.hp > 0) {
      c.save(); c.translate(x + (si === 0 ? lunge : -lunge) + shake, y);
      if (si === 1) c.scale(-1, 1);
      const pose: Pose = fx.shake[si] > 0 ? 'hurt' : fx.lunge[si] > 0 ? 'run' : 'idle';
      drawAvatar(c, f.k.avatar, pose, t + si, Math.min(2.4, 190 / (70 + ((f.k.avatar.tall ?? 1) - 1) * 48)));
      c.restore();
    }
    // Panel
    const px = si === 0 ? 14 : VW - 214, py = 14;
    c.fillStyle = 'rgba(10,8,20,0.75)'; c.beginPath(); c.roundRect(px, py, 200, 62, 8); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 14px system-ui, sans-serif'; c.fillText(f.k.name, px + 10, py + 19);
    c.font = '11px system-ui, sans-serif'; c.fillStyle = '#bbb'; c.fillText(`${Math.max(0, f.hp)} / ${f.k.hp}`, px + 140, py + 19);
    c.fillStyle = '#3a2a3a'; c.fillRect(px + 10, py + 26, 180, 8);
    const fr = Math.max(0, f.hp) / f.k.hp; c.fillStyle = fr > 0.5 ? '#5ad46a' : fr > 0.2 ? '#f2c14e' : '#ff5a5a'; c.fillRect(px + 10, py + 26, 180 * fr, 8);
    // SP pips and Star Gauge
    for (let k = 0; k < 9; k++) { c.fillStyle = k < s.sp ? '#7ad0ff' : 'rgba(255,255,255,0.12)'; c.beginPath(); c.arc(px + 15 + k * 12, py + 45, 4, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#ffd94a'; c.font = '10px system-ui, sans-serif'; c.fillText(`★ ${s.stars}/10`, px + 128, py + 49);
    const tags = Object.keys(f.st).map((k) => ({ burn: 'Burn', atkdown: 'ATK down', hush: 'Hushed', cover: 'Cover', marked: 'Marked', evasive: 'Evasive', stalled: 'Stalled', taunted: 'Taunted', distracted: 'Distracted' } as Record<string, string>)[k]).join(' · ');
    c.fillStyle = '#ffb3d9'; c.fillText(tags + (f.defend ? (tags ? ' · ' : '') + 'Defending' : ''), px + 10, py + 59);
    // Bench
    s.team.forEach((b, i) => { c.fillStyle = b.hp <= 0 ? '#5a3a3a' : i === s.active ? '#ffd94a' : '#8a8aa8'; c.beginPath(); c.arc((si === 0 ? 24 : VW - 24) + (si === 0 ? i : -i) * 16, 92, 5, 0, Math.PI * 2); c.fill(); });
  }
  let last = 0, clock = 0;
  (function frame(now: number) {
    requestAnimationFrame(frame);
    if (root.hidden || $('#du-stage').hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; clock += dt;
    for (const i of [0, 1]) { fx.lunge[i] = Math.max(0, fx.lunge[i] - dt * 2.5); fx.shake[i] = Math.max(0, fx.shake[i] - dt * 1.5); }
    const g = c.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#2a1d4a'); g.addColorStop(1, '#5a3a5a');
    c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    c.fillStyle = '#3a2a40'; c.fillRect(0, 238, VW, 62);
    c.fillStyle = 'rgba(255,255,255,0.06)'; for (let k = 0; k < 8; k++) c.fillRect(k * 90 - 20, 238, 46, 62);
    if (me && foe) { drawSide(me, 0, clock); drawSide(foe, 1, clock); }
    for (const n of fx.nums) {
      n.t += dt;
      c.save(); c.globalAlpha = Math.max(0, 1 - n.t); c.font = 'bold 26px system-ui, sans-serif'; c.textAlign = 'center';
      c.lineWidth = 5; c.strokeStyle = '#1e1424'; c.fillStyle = n.color;
      const x = n.side === 0 ? 170 : 470, y = 120 - n.t * 40;
      c.strokeText(n.text, x, y); c.fillText(n.text, x, y); c.restore();
    }
    fx.nums = fx.nums.filter((n) => n.t < 1);
  })(0);

  resize();
  pickScreen();
}
