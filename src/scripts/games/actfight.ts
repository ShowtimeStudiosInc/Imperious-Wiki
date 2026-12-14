// ACT or FIGHT: an off-color tries to reach a rogue warp pad, and seven gems stand in the way.
// Each battle: pick FIGHT, ACT, ITEM or MERCY, then dodge their attacks inside the box with your gemstone.
// ACT the right way and their Mercy fills up so you can spare them. Or fight, and poof them.

import { store, unlock } from './common';
import { CAST, OUT, drawAvatar, drawGemstone, type Avatar, type Pose } from './runner/art';

const VW = 640, VH = 480;
const STOP = Symbol('stop');

interface Bullet { x: number; y: number; vx: number; vy: number; r: number; w?: number; h?: number; color: string; shape: 'dot' | 'rect' | 'star' | 'fist' | 'paper' | 'eye' | 'rock'; life: number; warn?: number; spin?: number; hidden?: boolean }
interface ActResult { text: string[]; line?: string; mercy: number; angry?: boolean; calm?: boolean }
interface St { mercy: number; angry: boolean; calm: boolean; flags: Record<string, number>; hp: number; orders: number }
interface Foe {
  id: string; avatar: Avatar; name: string; hp: number; def: number; dmg: number;
  intro: string[]; check: string; idle: string[]; spare: string; poof: string; low: string;
  acts: { name: string; run: (s: St) => ActResult }[];
  patterns: ((g: Game, t: number, dt: number) => void)[];
  scene: [string, string];
}
interface Game { box: { x: number; y: number; w: number; h: number }; heart: { x: number; y: number }; add: (b: Partial<Bullet> & { x: number; y: number }) => void; st: St; order: { text: string; kind: 'still' | 'move'; t: number; ok: boolean } | null; dark: boolean }

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

// ---------- attack patterns ----------
function rain(color: string, shape: Bullet['shape'], every: number, speed: number, r = 6) {
  let acc = 0;
  return (g: Game, _t: number, dt: number) => {
    acc += dt;
    while (acc > every) { acc -= every; g.add({ x: rnd(g.box.x + 8, g.box.x + g.box.w - 8), y: g.box.y - 12, vx: rnd(-15, 15), vy: speed * rnd(0.85, 1.15), r, color, shape }); }
  };
}
function sides(color: string, shape: Bullet['shape'], every: number, speed: number, r = 7) {
  let acc = 0, flip = 1;
  return (g: Game, _t: number, dt: number) => {
    acc += dt;
    while (acc > every) {
      acc -= every; flip = -flip;
      const y = rnd(g.box.y + 10, g.box.y + g.box.h - 10);
      g.add({ x: flip > 0 ? g.box.x - 14 : g.box.x + g.box.w + 14, y, vx: flip * speed, vy: 0, r, color, shape });
    }
  };
}
function aimed(color: string, shape: Bullet['shape'], every: number, speed: number, r = 6, hidden = false) {
  let acc = 0;
  return (g: Game, _t: number, dt: number) => {
    acc += dt;
    while (acc > every) {
      acc -= every;
      const a = Math.random() * Math.PI * 2, R = Math.max(g.box.w, g.box.h) * 0.75;
      const x = g.box.x + g.box.w / 2 + Math.cos(a) * R, y = g.box.y + g.box.h / 2 + Math.sin(a) * R;
      const d = Math.hypot(g.heart.x - x, g.heart.y - y) || 1;
      g.add({ x, y, vx: (g.heart.x - x) / d * speed, vy: (g.heart.y - y) / d * speed, r, color, shape, hidden: hidden && g.dark, warn: 0.35 });
    }
  };
}
function walls(color: string, every: number, speed: number, gap: number) {
  let acc = every * 0.6;
  return (g: Game, _t: number, dt: number) => {
    acc += dt;
    if (acc > every) {
      acc = 0;
      const gy = rnd(g.box.y + gap / 2 + 6, g.box.y + g.box.h - gap / 2 - 6);
      for (let y = g.box.y + 6; y < g.box.y + g.box.h; y += 13) if (Math.abs(y - gy) > gap / 2) g.add({ x: g.box.x + g.box.w + 10, y, vx: -speed, vy: 0, r: 6, color, shape: 'rock' });
    }
  };
}
function stamps(every: number) {
  let acc = 0;
  return (g: Game, _t: number, dt: number) => {
    acc += dt;
    if (acc > every) { acc = 0; g.add({ x: g.heart.x + rnd(-14, 14), y: g.heart.y + rnd(-14, 14), vx: 0, vy: 0, r: 0, w: 46, h: 46, color: '#3a5fd0', shape: 'rect', warn: 0.75, life: 1.05 }); }
  };
}
function slams(every: number) {
  let acc = 0;
  return (g: Game, _t: number, dt: number) => {
    acc += dt;
    if (acc > every) { acc = 0; g.add({ x: g.heart.x, y: g.box.y + g.box.h / 2, vx: 0, vy: 0, r: 0, w: 30, h: g.box.h, color: '#c98a3a', shape: 'rect', warn: 0.6, life: 0.85 }); }
  };
}
function shock(every: number, speed: number, gap: number) {
  let acc = every * 0.7;
  return (g: Game, _t: number, dt: number) => {
    acc += dt;
    if (acc > every) {
      acc = 0;
      const gx = rnd(g.box.x + gap / 2 + 6, g.box.x + g.box.w - gap / 2 - 6);
      for (let x = g.box.x + 6; x < g.box.x + g.box.w; x += 13) if (Math.abs(x - gx) > gap / 2) g.add({ x, y: g.box.y + g.box.h + 10, vx: 0, vy: -speed, r: 6, color: '#d98a4a', shape: 'rock' });
    }
  };
}
function orders(between: number) {
  let acc = 0.5, last: 'still' | 'move' = 'move';
  return (g: Game, _t: number, dt: number) => {
    if (g.order) return;
    acc += dt;
    if (acc > between) { acc = 0; last = last === 'still' ? 'move' : Math.random() < 0.6 ? 'still' : 'move'; g.order = { kind: last, text: last === 'still' ? 'STAND STILL!' : 'KEEP MOVING!', t: 0, ok: true }; }
  };
}
const mix = (...ps: ((g: Game, t: number, dt: number) => void)[]) => (g: Game, t: number, dt: number) => ps.forEach((p) => p(g, t, dt));

// ---------- the seven gems ----------
const FOES: Foe[] = [
  {
    id: 'smoky', avatar: CAST['smoky-quartz'], name: 'Smoky Quartz', hp: 32, def: 6, dmg: 4, scene: ['#2a2240', '#4a3a5a'],
    intro: ['A Smoky Quartz is leaning in a doorway, looking bored.', 'She perks up when she sees you.'],
    check: 'SMOKY QUARTZ. Guard on the late watch. Loves a good joke. Hates a bad one even more.',
    idle: ['Smoky Quartz is waiting for you to say something funny.', 'Smoky Quartz is spinning a loose shard on one finger.', 'Smoky Quartz yawns.'],
    spare: 'Go on. I never saw you. Nobody believes me anyway.', poof: 'Aw, come on...', low: 'Smoky Quartz is wobbling.',
    acts: [
      { name: 'Joke', run: (s) => { s.flags.j = (s.flags.j ?? 0) + 1; return s.flags.j <= 2 ? { text: ['You tell her a joke about a Pebble who tried to use a warp pad.'], line: s.flags.j === 1 ? 'Ha! Okay. Okay, that was good.' : 'Stop, stop, my form hurts.', mercy: 45 } : { text: ['You tell the same joke again.'], line: 'Yeah, I heard it.', mercy: 5 }; } },
      { name: 'Bad Joke', run: (s) => ({ text: ['You start a joke and forget the ending.'], line: 'Where is the rest of it?!', mercy: -10, angry: true }) },
      { name: 'Compliment', run: () => ({ text: ['You tell her she has great hair.'], line: 'I know.', mercy: 15 }) },
    ],
    patterns: [rain('#c8b0e8', 'star', 0.16, 150), sides('#c8b0e8', 'dot', 0.33, 170), mix(rain('#c8b0e8', 'star', 0.3, 160), sides('#c8b0e8', 'dot', 0.6, 150))],
  },
  {
    id: 'zircon', avatar: CAST.zircon, name: 'Zircon', hp: 28, def: 4, dmg: 4, scene: ['#14203e', '#2e4470'],
    intro: ['A Zircon steps in front of you, holding a stack of case files.', '"The court finds you suspicious. Let\'s begin."'],
    check: 'ZIRCON. Court lawyer. Wins every argument she starts. Hates losing one she didn\'t start.',
    idle: ['Zircon is flipping through your case file.', 'Zircon adjusts her stack of papers.', 'Zircon is waiting for your next statement.'],
    spare: 'This hearing is... adjourned. Go, before I change my mind.', poof: 'Objection...', low: 'Zircon\'s papers are everywhere.',
    acts: [
      { name: 'Argue', run: () => ({ text: ['You argue with her.'], line: 'Objection! You have no case!', mercy: -10, angry: true }) },
      { name: 'Agree', run: (s) => { s.flags.agree = 1; return { text: ['You agree with everything she says.'], line: 'Finally, someone who listens.', mercy: 25 }; } },
      { name: 'Point Out a Contradiction', run: (s) => s.flags.agree ? { text: ['You point out that she just agreed with a rogue.'], line: 'I... that... the court needs a recess.', mercy: 55 } : { text: ['You try, but you have nothing to work with yet.'], line: 'Is that your whole argument?', mercy: 0 } },
    ],
    patterns: [rain('#f4f0e0', 'paper', 0.2, 130, 8), slams(0.9), mix(slams(1.3), rain('#f4f0e0', 'paper', 0.35, 140, 8))],
  },
  {
    id: 'citrine', avatar: CAST.citrine, name: 'Citrine', hp: 30, def: 5, dmg: 5, scene: ['#3a2210', '#6a4418'],
    intro: ['A Citrine cracks her knuckles.', '"Bet you can\'t even land a hit on me."'],
    check: 'CITRINE. Loudmouth. Picks fights so the other gem slips up first.',
    idle: ['Citrine is bouncing on her toes.', 'Citrine says something about your mother. Gems don\'t have mothers. It still stings.', 'Citrine is shadowboxing.'],
    spare: 'Ugh. Fine. You\'re no fun anyway.', poof: 'Lucky shot!', low: 'Citrine looks like she regrets talking.',
    acts: [
      { name: 'Taunt Back', run: () => ({ text: ['You call her a cracked lemon.'], line: 'Oh, now you\'ve done it!', mercy: -10, angry: true }) },
      { name: 'Ignore Her', run: (s) => { s.flags.ig = (s.flags.ig ?? 0) + 1; return { text: ['You look at the ceiling while she talks.'], line: s.flags.ig === 1 ? 'Hey! I\'m talking to you!' : '...Are you seriously ignoring me?', mercy: 35 }; } },
      { name: 'Yawn', run: () => ({ text: ['You yawn loudly.'], line: 'Am I BORING you?!', mercy: 20 }) },
    ],
    patterns: [sides('#ffd860', 'fist', 0.24, 230, 9), aimed('#ffd860', 'fist', 0.45, 200, 9), mix(sides('#ffd860', 'fist', 0.4, 240, 9), aimed('#ffd860', 'fist', 0.8, 190, 9))],
  },
  {
    id: 'tiger', avatar: CAST['tigers-eye'], name: 'Tiger\'s Eye', hp: 32, def: 6, dmg: 5, scene: ['#0a0a14', '#1a1626'],
    intro: ['Two gold eyes open in the dark.', 'A Tiger\'s Eye has been following you for three hallways.'],
    check: 'TIGER\'S EYE. Night scout. Attacks from wherever you aren\'t looking.',
    idle: ['You can hear her, but you can\'t see her.', 'Tiger\'s Eye circles you.', 'Something brushes past you in the dark.'],
    spare: 'You\'re interesting. I\'ll let you go. This time.', poof: 'Didn\'t see that coming...', low: 'Tiger\'s Eye is limping in the dark.',
    acts: [
      { name: 'Hide', run: () => ({ text: ['You try to hide from a scout.'], line: 'You\'re hiding? From me? That\'s cute.', mercy: -5 }) },
      { name: 'Turn On the Lights', run: (s) => { s.flags.light = 1; return { text: ['You find a light panel and slap it on.'], line: 'Hey! Turn that off!', mercy: 35, calm: true }; } },
      { name: 'Look Her in the Eye', run: (s) => ({ text: ['You turn and look right at her.'], line: s.flags.light ? '...Nobody ever does that.' : 'You can\'t even see me.', mercy: s.flags.light ? 45 : 10 }) },
    ],
    patterns: [aimed('#f2c14e', 'eye', 0.32, 190, 8, true), aimed('#f2c14e', 'eye', 0.24, 170, 8, true), mix(aimed('#f2c14e', 'eye', 0.4, 210, 8, true), rain('#6a5a3a', 'dot', 0.4, 120))],
  },
  {
    id: 'azurite', avatar: CAST.azurite, name: 'Azurite', hp: 30, def: 5, dmg: 4, scene: ['#101c3a', '#283c6a'],
    intro: ['An Azurite holds up a clipboard.', '"Halt. Your name isn\'t on today\'s list."'],
    check: 'AZURITE. Records keeper. If it isn\'t written down, it didn\'t happen.',
    idle: ['Azurite is checking her list twice.', 'Azurite stamps something. You don\'t know what.', 'Azurite is filing your behavior under "unusual."'],
    spare: 'Your paperwork is... technically in order. Proceed.', poof: 'This will need a report...', low: 'Azurite\'s clipboard is cracked.',
    acts: [
      { name: 'Show Papers', run: () => ({ text: ['You hand her a crumpled pass you found.'], line: 'This expired two cycles ago.', mercy: 10 }) },
      { name: 'Fill Out a Form', run: (s) => { s.flags.f = (s.flags.f ?? 0) + 1; return { text: ['You fill out Form 12-B in your neatest handwriting.'], line: s.flags.f === 1 ? 'Neat. Go on. Page two.' : 'Signed and dated. Hm.', mercy: 30 }; } },
      { name: 'Ask About the Rules', run: () => ({ text: ['You ask her what rule 4.12 means.'], line: 'Finally, someone asks! So, section four...', mercy: 25, calm: true }) },
    ],
    patterns: [stamps(0.85), rain('#f4f0e0', 'paper', 0.22, 140, 8), mix(stamps(1.2), rain('#f4f0e0', 'paper', 0.4, 140, 8))],
  },
  {
    id: 'jasper', avatar: CAST.jasper, name: 'Jasper', hp: 38, def: 9, dmg: 6, scene: ['#2a0e0a', '#5a2418'],
    intro: ['A Jasper takes up the whole corridor.', 'She doesn\'t say anything. She doesn\'t have to.'],
    check: 'JASPER. Front line soldier. Respects anyone who doesn\'t flinch.',
    idle: ['Jasper is cracking her neck.', 'Jasper is staring at you.', 'The floor shakes a little every time Jasper moves.'],
    spare: 'Hah. Get out of here, runt. You earned it.', poof: 'Not... bad...', low: 'Jasper is breathing hard.',
    acts: [
      { name: 'Act Scared', run: () => ({ text: ['You cower.'], line: 'That\'s what I thought.', mercy: -10, angry: true }) },
      { name: 'Stand Tall', run: (s) => { s.flags.tall = 1; return { text: ['You stand up straight and don\'t blink.'], line: 'Huh. You\'ve got some nerve.', mercy: 35 }; } },
      { name: 'Arm Wrestle', run: (s) => s.flags.tall ? { text: ['You challenge her to arm wrestle.', 'You lose. Badly. But you last a lot longer than she expected.'], line: 'HA! Again sometime!', mercy: 55 } : { text: ['You offer to arm wrestle.'], line: 'I don\'t wrestle gems who flinch.', mercy: 0 } },
    ],
    patterns: [walls('#b44a3c', 1.1, 160, 46), shock(1.0, 150, 46), mix(walls('#b44a3c', 1.6, 160, 50), sides('#d98a4a', 'rock', 0.7, 180, 10))],
  },
  {
    id: 'agate', avatar: CAST.agate, name: 'Agate', hp: 40, def: 8, dmg: 5, scene: ['#2a0e22', '#5a1f3a'],
    intro: ['The Agate in charge of this sector is standing on the warp pad.', '"Off-color. You will come with me. That is an order."'],
    check: 'AGATE. Sector overseer. Expects orders to be followed exactly. Watch for them in her attacks.',
    idle: ['Agate taps her foot.', 'Agate is reading your file out loud. It\'s very short.', 'Agate is waiting for you to obey.'],
    spare: 'You followed every order I gave. That\'s more than my Quartzes do. Go. Before I change my mind.', poof: 'Unacceptable...', low: 'Agate is still standing at attention, barely.',
    acts: [
      { name: 'Salute', run: () => ({ text: ['You salute her.'], line: 'At least you have manners.', mercy: 10 }) },
      { name: 'Ask for Orders', run: () => ({ text: ['You ask her what she wants you to do.'], line: 'Then listen closely. Do exactly as I say.', mercy: 10, calm: true }) },
      { name: 'Ask for a Pardon', run: (s) => s.mercy >= 50 ? { text: ['You ask her to let you go.'], line: 'A pardon... I will consider it.', mercy: 30 } : { text: ['You ask her to let you go.'], line: 'Earn it first.', mercy: 0 } },
    ],
    patterns: [mix(orders(1.2), rain('#ecc8a8', 'dot', 0.28, 140)), mix(orders(1.0), sides('#f2c14e', 'dot', 0.5, 170)), mix(orders(1.0), rain('#ecc8a8', 'star', 0.3, 150), sides('#f2c14e', 'dot', 0.8, 160))],
  },
];

export function initActFight(root: HTMLElement) {
  const cv = root.querySelector<HTMLCanvasElement>('#af-canvas')!;
  const ctl = root.querySelector<HTMLElement>('#af-ctl')!;
  const wrap = root.querySelector<HTMLElement>('.af-wrap')!;
  const c = cv.getContext('2d')!;

  interface Save { at: number; results: ('spared' | 'poofed')[]; endings: string[] }
  let save: Save = store.get<Save>('af-save', { at: 0, results: [], endings: [] });
  const persist = () => store.set('af-save', save);

  let gid = 0;
  let foe = FOES[0];
  let st: St = { mercy: 0, angry: false, calm: false, flags: {}, hp: 0, orders: 0 };
  const P = { hp: 30, max: 30, items: [{ name: 'Crystal Candy', heal: 10, n: 3 }, { name: 'Light Tonic', heal: 18, n: 2 }], defend: false };
  let mode: 'text' | 'menu' | 'aim' | 'dodge' | 'idle' = 'idle';
  let boxText = '', shown = 0, bubble = '', bubbleT = 0, waiter: (() => void) | null = null;
  let box = { x: 40, y: 262, w: 560, h: 130 }, boxGoal = { ...box };
  const heart = { x: 320, y: 320 }, keys = { l: false, r: false, u: false, d: false };
  let bullets: Bullet[] = [], inv = 0, pattern: ((g: Game, t: number, dt: number) => void) | null = null, pt = 0, turn = 0;
  let aim = { x: 0, dir: 1, done: false, hit: -1 }, hurtT = 0, foeShake = 0, foeFade = 1, gemDrop: { y: number; vy: number } | null = null, flash = '';
  let order: Game['order'] = null, still = 0, dark = false, pacifistWin = false;
  let clock = 0;

  const wait = (ms: number) => new Promise<void>((res, rej) => { const g = gid; setTimeout(() => (g === gid ? res() : rej(STOP)), ms); });
  const run = (f: () => Promise<void>) => { f().catch((e) => { if (e !== STOP) throw e; }); };

  function say(text: string) {
    boxText = text; shown = 0; mode = 'text'; boxGoal = { x: 40, y: 262, w: 560, h: 130 };
    return new Promise<void>((res) => { waiter = res; });
  }
  async function says(lines: string[]) { for (const l of lines) await say(l); }
  function advance() {
    if (mode !== 'text') return;
    if (shown < boxText.length) { shown = boxText.length; return; }
    const w = waiter; waiter = null; w?.();
  }
  function speak(line: string) { bubble = line; bubbleT = Math.max(2.5, line.length / 14); }

  // ---------- controls ----------
  function menu() {
    mode = 'menu'; ctl.innerHTML = '';
    boxText = foe && st.hp > 0 ? (st.hp < foe.hp * 0.3 ? foe.low : st.mercy >= 100 ? `${foe.name} doesn't want to fight anymore.` : foe.idle[turn % foe.idle.length]) : ''; shown = boxText.length;
    ctl.innerHTML = ['FIGHT', 'ACT', 'ITEM', 'MERCY'].map((b) => `<button type="button" class="af-btn" data-m="${b}">${b}</button>`).join('');
  }
  function list(items: { label: string; id: string; off?: boolean }[]) {
    ctl.innerHTML = items.map((i) => `<button type="button" class="af-opt" data-o="${i.id}" ${i.off ? 'disabled' : ''}>${i.label}</button>`).join('') + '<button type="button" class="af-opt back" data-o="back">Back</button>';
  }
  ctl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b || b.disabled) return;
    if (b.dataset.start !== undefined) { begin(Number(b.dataset.start)); return; }
    if (b.dataset.reset) { save = { at: 0, results: [], endings: save.endings }; persist(); title(); return; }
    if (mode !== 'menu') return;
    const m = b.dataset.m, o = b.dataset.o;
    if (m === 'FIGHT') { ctl.innerHTML = '<p class="af-hint">Tap the box, or press Space, when the line is in the middle.</p>'; mode = 'aim'; aim = { x: box.x + 10, dir: 1, done: false, hit: -1 }; }
    else if (m === 'ACT') list([{ label: 'Check', id: 'check' }, ...foe.acts.map((a, k) => ({ label: a.name, id: `a${k}` }))]);
    else if (m === 'ITEM') list(P.items.map((it, k) => ({ label: `${it.name} (${it.n})`, id: `i${k}`, off: it.n <= 0 })));
    else if (m === 'MERCY') list([{ label: st.mercy >= 100 ? 'Spare' : 'Spare', id: 'spare' }, { label: 'Defend', id: 'defend' }]);
    else if (o === 'back') menu();
    else if (o === 'check') run(async () => { ctl.innerHTML = ''; await says([foe.check]); await enemyTurn(); });
    else if (o?.startsWith('a')) run(async () => {
      ctl.innerHTML = '';
      const r = foe.acts[Number(o.slice(1))].run(st);
      if (r.angry) st.angry = true;
      if (r.calm) st.calm = true;
      st.mercy = Math.max(0, Math.min(100, st.mercy + r.mercy));
      await says(r.text);
      if (r.line) { speak(r.line); await wait(900); }
      if (st.mercy >= 100) await say(`${foe.name} doesn't want to fight anymore. You can SPARE her.`);
      await enemyTurn();
    });
    else if (o?.startsWith('i')) run(async () => {
      ctl.innerHTML = '';
      const it = P.items[Number(o.slice(1))];
      it.n--; const h = Math.min(it.heal, P.max - P.hp); P.hp += h;
      await say(`You eat the ${it.name}. You get ${h} HP back.`);
      await enemyTurn();
    });
    else if (o === 'spare') run(async () => {
      ctl.innerHTML = '';
      if (st.mercy >= 100) { await spared(); return; }
      await say(`You offer to stop fighting. ${foe.name} isn't ready to stop yet.`);
      await enemyTurn();
    });
    else if (o === 'defend') run(async () => { ctl.innerHTML = ''; P.defend = true; await say('You brace yourself. Damage is halved this turn.'); await enemyTurn(); });
  });

  // ---------- battle flow ----------
  async function strike(acc: number) {
    if (acc <= 0) { await say('You missed!'); await enemyTurn(); return; }
    const crit = acc > 0.92;
    let dmg = Math.max(1, Math.round((3 + acc * 11) * (crit ? 1.5 : 1)) - Math.floor(foe.def / 4));
    st.hp = Math.max(0, st.hp - dmg); foeShake = 0.5; flash = `${dmg}${crit ? '!' : ''}`;
    await wait(700); flash = '';
    if (st.hp <= 0) { await poofed(); return; }
    if (st.hp < foe.hp * 0.3 && !st.flags.lowmsg) { st.flags.lowmsg = 1; }
    await enemyTurn();
  }
  async function enemyTurn() {
    if (!foe) return;
    const angry = st.angry, calm = st.calm;
    st.angry = false;
    boxGoal = { x: 320 - 105, y: 250, w: 210, h: 160 };
    pattern = foe.patterns[turn % foe.patterns.length]; turn++;
    await wait(350);
    heart.x = boxGoal.x + boxGoal.w / 2; heart.y = boxGoal.y + boxGoal.h / 2;
    bullets = []; pt = 0; mode = 'dodge'; order = null; dark = foe.id === 'tiger' && !st.flags.light;
    const len = foe.id === 'agate' ? 7 : 5.5;
    const speedMul = angry ? 1.25 : calm ? 0.85 : 1;
    (pattern as any).speed = speedMul;
    timeScale = speedMul;
    await wait(len * 1000);
    mode = 'idle'; pattern = null; bullets = []; order = null; P.defend = false; st.calm = false; timeScale = 1;
    boxGoal = { x: 40, y: 262, w: 560, h: 130 };
    if (P.hp <= 0) { await lost(); return; }
    await wait(300);
    menu();
  }
  let timeScale = 1;
  async function spared() {
    speak(foe.spare); foeFade = 0.999;
    await wait(1500);
    await say(`You spared ${foe.name}.`);
    await next('spared');
  }
  async function poofed() {
    speak(foe.poof);
    await wait(900);
    foeFade = 0.998; gemDrop = { y: 160, vy: -120 };
    await wait(1400);
    await say(`${foe.name} poofed. Her gemstone rolls across the floor.`);
    await next('poofed');
  }
  async function lost() {
    await says(['Your form flickers and gives out.', 'You reform a moment later, back at the last corner you hid behind.']);
    P.hp = P.max;
    begin(save.at, true);
  }
  async function next(r: 'spared' | 'poofed') {
    save.results[save.at] = r; save.at++; persist();
    unlock('af-first');
    if (save.at >= FOES.length) { await ending(); return; }
    await wait(200);
    title();
  }
  async function ending() {
    const spared = save.results.filter((r) => r === 'spared').length;
    const kind = spared === FOES.length ? 'kind' : spared === 0 ? 'alone' : 'mixed';
    if (!save.endings.includes(kind)) save.endings.push(kind);
    unlock('af-done');
    if (kind === 'kind') unlock('af-kind');
    persist();
    foe = null as unknown as Foe;
    const T = {
      kind: ['You step onto the warp pad.', 'Behind you, seven gems who could have stopped you chose not to.', 'Somewhere back there, a Smoky Quartz is still telling your joke.'],
      alone: ['You step onto the warp pad alone.', 'Nobody is left to stop you.', 'Nobody is left to tell anyone you were here, either.'],
      mixed: ['You step onto the warp pad.', `${spared} of them will remember you. The rest won't remember anything for a while.`, 'The pad lights up, and Homeworld is gone.'],
    }[kind];
    await says(T);
    save.at = 0; save.results = []; persist();
    title(true);
  }

  // ---------- screens ----------
  function title(after = false) {
    gid++; mode = 'idle'; foe = null as unknown as Foe; bubble = ''; boxGoal = box = { x: 40, y: 262, w: 560, h: 130 };
    const done = save.results.length;
    boxText = after ? 'You made it out. Want to try again, and maybe do it differently?' : done ? `${done} of ${FOES.length} gems behind you. The warp pad is close.` : 'You are an off-color. There is a rogue warp pad at the end of this sector. Seven gems stand between you and it.';
    shown = boxText.length;
    ctl.innerHTML = `<button type="button" class="af-btn wide" data-start="${save.at}">${done ? `Continue: ${FOES[save.at].name}` : 'Start'}</button>${done ? '<button type="button" class="af-opt" data-reset="1">Start over</button>' : ''}
      <p class="af-route">${FOES.map((f, k) => `<span class="${save.results[k] ?? (k === save.at ? 'next' : '')}">${f.name}</span>`).join(' › ')}</p>
      ${save.endings.length ? `<p class="af-hint">Endings found: ${save.endings.length} of 3</p>` : ''}`;
  }
  function begin(i: number, again = false) {
    gid++; foe = FOES[i]; turn = 0; bullets = []; bubble = ''; foeFade = 1; gemDrop = null; foeShake = 0; flash = '';
    st = { mercy: 0, angry: false, calm: false, flags: {}, hp: foe.hp, orders: 0 };
    if (!again) P.hp = P.max;
    P.defend = false;
    run(async () => { ctl.innerHTML = ''; await says(foe.intro); menu(); });
  }

  // ---------- update ----------
  const game: Game = {
    get box() { return box; }, heart,
    add: (b) => bullets.push({ vx: 0, vy: 0, r: 6, color: '#fff', shape: 'dot', life: 8, ...b } as Bullet),
    get st() { return st; }, get order() { return order; }, set order(o) { order = o; }, get dark() { return dark; },
  } as unknown as Game;

  function update(dt: number) {
    clock += dt;
    for (const k of ['x', 'y', 'w', 'h'] as const) box[k] += (boxGoal[k] - box[k]) * Math.min(1, dt * 10);
    if (mode === 'text' && shown < boxText.length) shown = Math.min(boxText.length, shown + dt * 48);
    bubbleT -= dt; if (bubbleT <= 0) bubble = '';
    foeShake = Math.max(0, foeShake - dt);
    if (foeFade < 1) foeFade = Math.max(0, foeFade - dt * 0.8);
    if (gemDrop) { gemDrop.vy += 600 * dt; gemDrop.y += gemDrop.vy * dt; if (gemDrop.y > 205) { gemDrop.y = 205; gemDrop.vy *= -0.35; } }
    hurtT = Math.max(0, hurtT - dt);
    if (mode === 'aim' && !aim.done) {
      aim.x += aim.dir * 380 * dt;
      if (aim.x > box.x + box.w - 10) { aim.done = true; aim.hit = 0; run(() => strike(0)); }
    }
    if (mode === 'dodge') {
      const sp = 165;
      const mx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), my = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
      const ox = heart.x, oy = heart.y;
      heart.x += mx * sp * dt; heart.y += my * sp * dt;
      heart.x = Math.max(box.x + 9, Math.min(box.x + box.w - 9, heart.x)); heart.y = Math.max(box.y + 9, Math.min(box.y + box.h - 9, heart.y));
      const moved = Math.hypot(heart.x - ox, heart.y - oy) > 0.2;
      pt += dt;
      const sdt = dt * timeScale;
      pattern?.(game, pt, sdt);
      if (order) {
        order.t += dt;
        if (order.t > 0.6 && order.t < 2.1) { if (order.kind === 'still' && moved) order.ok = false; if (order.kind === 'move' && !moved) { still += dt; if (still > 0.35) order.ok = false; } else still = 0; }
        if (order.t >= 2.1) { if (order.ok) { st.mercy = Math.min(100, st.mercy + 15); speak('Good.'); } else { speak('That is NOT what I said.'); hit(foe.dmg); } order = null; still = 0; }
      }
      for (const b of bullets) {
        if (b.warn && b.warn > 0) { b.warn -= sdt; if (b.shape !== 'rect') continue; }
        b.x += b.vx * sdt; b.y += b.vy * sdt; b.life -= sdt; if (b.spin !== undefined) b.spin += sdt * 6;
        if (b.shape === 'rect') { if (!(b.warn! > 0) && Math.abs(heart.x - b.x) < b.w! / 2 + 4 && Math.abs(heart.y - b.y) < b.h! / 2 + 4) hit(foe.dmg); }
        else if (Math.hypot(heart.x - b.x, heart.y - b.y) < b.r + 5) { hit(foe.dmg); b.life = 0; }
      }
      bullets = bullets.filter((b) => b.life > 0 && b.x > box.x - 60 && b.x < box.x + box.w + 60 && b.y > box.y - 60 && b.y < box.y + box.h + 60);
      inv = Math.max(0, inv - dt);
    }
  }
  function hit(n: number) {
    if (inv > 0 || P.hp <= 0) return;
    const d = P.defend ? Math.ceil(n / 2) : n;
    P.hp = Math.max(0, P.hp - d); inv = 0.9; hurtT = 0.3;
    if (P.hp <= 0) { bullets = []; }
  }

  // ---------- drawing ----------
  function drawBullet(b: Bullet) {
    c.save(); c.translate(b.x, b.y); c.lineWidth = 2; c.strokeStyle = OUT; c.fillStyle = b.color;
    if (b.hidden && Math.hypot(heart.x - b.x, heart.y - b.y) > 46) { c.restore(); return; }
    if (b.warn && b.warn > 0) {
      c.globalAlpha = 0.35 + Math.sin(clock * 30) * 0.15;
      if (b.shape === 'rect') { c.strokeStyle = b.color; c.setLineDash([5, 4]); c.strokeRect(-b.w! / 2, -b.h! / 2, b.w!, b.h!); }
      else { c.beginPath(); c.arc(0, 0, b.r, 0, Math.PI * 2); c.fill(); }
      c.restore(); return;
    }
    switch (b.shape) {
      case 'rect': c.fillRect(-b.w! / 2, -b.h! / 2, b.w!, b.h!); c.strokeRect(-b.w! / 2, -b.h! / 2, b.w!, b.h!); break;
      case 'star': c.rotate(clock * 4); c.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? b.r * 0.45 : b.r * 1.2, a = (k / 8) * Math.PI * 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.stroke(); break;
      case 'paper': c.rotate(Math.sin(clock * 3 + b.x) * 0.5); c.fillRect(-7, -9, 14, 18); c.strokeRect(-7, -9, 14, 18); c.fillStyle = '#9aa'; c.fillRect(-4, -5, 8, 1.5); c.fillRect(-4, -1, 8, 1.5); c.fillRect(-4, 3, 6, 1.5); break;
      case 'fist': c.beginPath(); c.roundRect(-b.r, -b.r * 0.8, b.r * 2, b.r * 1.6, 4); c.fill(); c.stroke(); c.beginPath(); for (let k = 1; k < 4; k++) { c.moveTo(-b.r + k * b.r / 2, -b.r * 0.8); c.lineTo(-b.r + k * b.r / 2, -b.r * 0.1); } c.stroke(); break;
      case 'eye': c.beginPath(); c.ellipse(0, 0, b.r, b.r * 0.55, Math.atan2(b.vy, b.vx), 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = OUT; c.beginPath(); c.ellipse(0, 0, 1.6, b.r * 0.45, Math.atan2(b.vy, b.vx), 0, Math.PI * 2); c.fill(); break;
      case 'rock': c.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; c.lineTo(Math.cos(a) * b.r, Math.sin(a) * b.r * 0.85); } c.closePath(); c.fill(); c.stroke(); break;
      default: c.beginPath(); c.arc(0, 0, b.r, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    c.restore();
  }

  function wrapText(text: string, x: number, y: number, maxW: number, lh: number) {
    const words = text.split(' '); let line = '', yy = y;
    for (const w of words) { const t = line ? `${line} ${w}` : w; if (c.measureText(t).width > maxW && line) { c.fillText(line, x, yy); line = w; yy += lh; } else line = t; }
    if (line) c.fillText(line, x, yy);
  }

  function draw() {
    const scene = foe ? foe.scene : ['#140c1e', '#2a1838'];
    const g = c.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, scene[0]); g.addColorStop(1, scene[1]);
    c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    // Homeworld hallway pillars
    c.fillStyle = 'rgba(255,255,255,0.05)';
    for (let k = 0; k < 6; k++) { const x = 40 + k * 112; c.fillRect(x, 0, 26, 250); c.beginPath(); c.moveTo(x - 8, 250); c.lineTo(x + 34, 250); c.lineTo(x + 26, 238); c.lineTo(x, 238); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 232, VW, 20);

    if (foe) {
      // Enemy
      c.save(); c.globalAlpha = foeFade;
      const shake = foeShake > 0 ? Math.sin(clock * 80) * 6 * foeShake : 0;
      c.translate(VW / 2 + shake, 228);
      const pose: Pose = foeShake > 0 ? 'hurt' : 'idle';
      drawAvatar(c, foe.avatar, pose, clock, Math.min(3, 205 / (70 + ((foe.avatar.tall ?? 1) - 1) * 48)));
      c.restore();
      if (gemDrop) { c.save(); c.translate(VW / 2, gemDrop.y); drawGemstone(c, foe.avatar, 11); c.restore(); }
      if (foeFade < 1 && !gemDrop) { c.save(); c.globalAlpha = foeFade; c.fillStyle = '#fff'; for (let k = 0; k < 8; k++) { const a = k * 0.8 + clock; c.beginPath(); c.arc(VW / 2 + Math.cos(a) * 60 * (1 - foeFade + 0.3), 140 + Math.sin(a) * 60 * (1 - foeFade + 0.3), 3, 0, Math.PI * 2); c.fill(); } c.restore(); }
      if (gemDrop && foeFade < 1) { c.save(); c.globalAlpha = foeFade; c.fillStyle = 'rgba(255,255,255,0.8)'; for (let k = 0; k < 10; k++) { c.beginPath(); c.arc(VW / 2 + Math.cos(k) * 50 * (1.2 - foeFade), 130 + Math.sin(k * 1.7) * 50 * (1.2 - foeFade), 14 * foeFade + 4, 0, Math.PI * 2); c.fill(); } c.restore(); }
      if (flash) { c.save(); c.font = 'bold 34px system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = OUT; c.fillStyle = '#ff5a5a'; c.strokeText(flash, VW / 2 + 70, 90 - (0.7 - foeShake) * 30); c.fillText(flash, VW / 2 + 70, 90 - (0.7 - foeShake) * 30); c.restore(); }
      // Name, HP and Mercy
      c.save(); c.font = 'bold 15px system-ui, sans-serif'; c.fillStyle = st.mercy >= 100 ? '#ffe27a' : '#fff'; c.fillText(foe.name.toUpperCase(), 18, 26);
      const bar = (y: number, v: number, col: string, label: string) => { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(18, y, 130, 10); c.fillStyle = col; c.fillRect(18, y, 130 * v, 10); c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(18, y, 130, 10); c.fillStyle = '#ddd'; c.font = '11px system-ui, sans-serif'; c.fillText(label, 154, y + 9); };
      bar(34, st.hp / foe.hp, '#5ad46a', 'HP'); bar(50, st.mercy / 100, '#ffd94a', 'MERCY');
      c.restore();
      // Speech bubble
      if (bubble) {
        c.save(); c.font = '15px system-ui, sans-serif';
        const w = Math.min(230, c.measureText(bubble).width + 24), lines = Math.ceil(c.measureText(bubble).width / (w - 24)) + 0.4;
        const bx = VW / 2 + 72, by = 40, bh = 16 + lines * 18;
        c.fillStyle = '#fff'; c.strokeStyle = OUT; c.lineWidth = 2.5;
        c.beginPath(); c.roundRect(bx, by, w, bh, 10); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(bx + 2, by + bh / 2 - 6); c.lineTo(bx - 14, by + bh / 2 + 6); c.lineTo(bx + 2, by + bh / 2 + 6); c.fill();
        c.fillStyle = OUT; c.textBaseline = 'top'; wrapText(bubble, bx + 12, by + 10, w - 24, 18);
        c.restore();
      }
    }

    // The box
    c.save(); c.fillStyle = dark && mode === 'dodge' ? '#000' : 'rgba(8,4,14,0.92)'; c.fillRect(box.x, box.y, box.w, box.h);
    c.strokeStyle = '#fff4e0'; c.lineWidth = 4; c.strokeRect(box.x, box.y, box.w, box.h);
    c.beginPath(); c.rect(box.x + 2, box.y + 2, box.w - 4, box.h - 4); c.clip();
    if (mode === 'text' || mode === 'menu' || mode === 'idle') {
      c.fillStyle = '#fff4e0'; c.font = '18px system-ui, sans-serif'; c.textBaseline = 'top';
      if (boxText) { c.fillText('*', box.x + 18, box.y + 16); wrapText(boxText.slice(0, Math.floor(shown)), box.x + 36, box.y + 16, box.w - 56, 26); }
      if (mode === 'text' && shown >= boxText.length && Math.floor(clock * 2) % 2) { c.fillText('▼', box.x + box.w - 26, box.y + box.h - 26); }
    } else if (mode === 'aim') {
      const cx = box.x + box.w / 2;
      for (let k = 0; k < 10; k++) { const t = k / 9; c.fillStyle = `hsl(${120 - Math.abs(t - 0.5) * 240}, 60%, ${25 + (1 - Math.abs(t - 0.5) * 2) * 25}%)`; c.fillRect(box.x + 8 + t * (box.w - 16) - (box.w - 16) / 20, box.y + 20, (box.w - 16) / 10 + 1, box.h - 40); }
      c.fillStyle = '#fff4e0'; c.fillRect(cx - 2, box.y + 14, 4, box.h - 28);
      c.fillStyle = aim.done ? '#ffd94a' : '#fff'; c.strokeStyle = OUT; c.lineWidth = 2; c.fillRect(aim.x - 4, box.y + 8, 8, box.h - 16); c.strokeRect(aim.x - 4, box.y + 8, 8, box.h - 16);
    } else if (mode === 'dodge') {
      for (const b of bullets) drawBullet(b);
      if (dark) { const rg = c.createRadialGradient(heart.x, heart.y, 20, heart.x, heart.y, 60); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.9)'); c.fillStyle = rg; c.fillRect(box.x, box.y, box.w, box.h); }
      if (!(inv > 0 && Math.floor(inv * 16) % 2)) {
        c.save(); c.translate(heart.x, heart.y); c.fillStyle = hurtT > 0 ? '#ff6a6a' : '#ffd94a'; c.strokeStyle = OUT; c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, -9); c.lineTo(7, -2); c.lineTo(0, 9); c.lineTo(-7, -2); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-3, -4); c.lineTo(0, -6); c.lineTo(-1, -2); c.closePath(); c.fill(); c.restore();
      }
    }
    c.restore();
    if (order && mode === 'dodge') {
      c.save(); c.font = 'bold 22px system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = OUT;
      c.fillStyle = order.t < 0.6 ? '#fff' : order.ok ? '#ffd94a' : '#ff6a6a';
      c.strokeText(order.text, VW / 2, box.y - 12); c.fillText(order.text, VW / 2, box.y - 12); c.restore();
    }
    // Player HP
    c.save(); c.font = 'bold 15px system-ui, sans-serif'; c.fillStyle = '#fff4e0'; c.textBaseline = 'middle';
    c.fillText('OFF-COLOR', 40, 440); c.fillText('HP', 160, 440);
    c.fillStyle = '#5a1a2a'; c.fillRect(190, 432, 120, 16); c.fillStyle = '#ffd94a'; c.fillRect(190, 432, 120 * (P.hp / P.max), 16);
    c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(190, 432, 120, 16);
    c.fillStyle = '#fff4e0'; c.fillText(`${P.hp} / ${P.max}${P.defend ? '   DEFENDING' : ''}`, 322, 440);
    c.restore();
  }

  // ---------- canvas, loop, input ----------
  function resize() {
    const w = Math.min(wrap.clientWidth || VW, 760), s = w / VW, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = `${w}px`; cv.style.height = `${VH * s}px`; cv.width = Math.round(w * dpr); cv.height = Math.round(VH * s * dpr);
    c.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
  }
  new ResizeObserver(resize).observe(wrap);
  let last = 0;
  (function frame(now: number) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - last) / 1000 || 0); last = now;
    if (root.hidden) return;
    update(dt); draw();
  })(0);

  const KEY: Record<string, keyof typeof keys> = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
  function press() {
    if (mode === 'text') advance();
    else if (mode === 'aim' && !aim.done) { aim.done = true; const cx = box.x + box.w / 2; const acc = Math.max(0, 1 - Math.abs(aim.x - cx) / (box.w / 2)); run(() => strike(acc)); }
  }
  window.addEventListener('keydown', (e) => {
    if (root.hidden) return;
    const k = KEY[e.code];
    if (k) { keys[k] = true; if (mode === 'dodge') e.preventDefault(); }
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ') { if (mode === 'text' || mode === 'aim') { e.preventDefault(); press(); } }
  });
  window.addEventListener('keyup', (e) => { const k = KEY[e.code]; if (k) keys[k] = false; });
  window.addEventListener('blur', () => { keys.l = keys.r = keys.u = keys.d = false; });
  // Touch and mouse: tap to advance, drag to move the gem
  let drag: { x: number; y: number } | null = null;
  const toLocal = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * VW / r.width, y: (e.clientY - r.top) * VH / r.height }; };
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (mode === 'dodge') { drag = toLocal(e); cv.setPointerCapture(e.pointerId); } else press(); });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || mode !== 'dodge') return;
    const p = toLocal(e); heart.x += (p.x - drag.x) * 1.1; heart.y += (p.y - drag.y) * 1.1; drag = p;
    heart.x = Math.max(box.x + 9, Math.min(box.x + box.w - 9, heart.x)); heart.y = Math.max(box.y + 9, Math.min(box.y + box.h - 9, heart.y));
  });
  cv.addEventListener('pointerup', () => { drag = null; });
  cv.addEventListener('pointercancel', () => { drag = null; });

  resize();
  title();
  void pacifistWin;
}
