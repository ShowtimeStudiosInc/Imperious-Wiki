// Court Holdings: a property game played against three computer Overseers.
//
// Roll two dice and move around a 40-space board. Buy the holdings you land on, charge rent to anyone who lands
// on yours, and once you own every holding of one color, build Outposts and then a Citadel to raise the rent.
// Run out of money and you are out. The last Gem standing wins. If nobody is out after 30 rounds,
// the richest Gem wins (cash, plus holdings and buildings at their price).

import { shell, shuffled, type Level } from './shell';

interface Group { name: string; color: string; house: number }
const GROUPS: Group[] = [
  { name: 'Jasper', color: '#9a5b3a', house: 50 },
  { name: 'Aquamarine', color: '#8fd8f0', house: 50 },
  { name: 'Rose', color: '#f08fbf', house: 100 },
  { name: 'Carnelian', color: '#f0883a', house: 100 },
  { name: 'Ruby', color: '#e0404a', house: 150 },
  { name: 'Citrine', color: '#f2d23a', house: 150 },
  { name: 'Peridot', color: '#4fbf5a', house: 200 },
  { name: 'Lapis', color: '#3a5fd0', house: 200 },
];

type Kind = 'gate' | 'prop' | 'hub' | 'util' | 'tax' | 'decree' | 'rumor' | 'bubble' | 'rest' | 'tobubble';
interface Space { name: string; short: string; kind: Kind; group?: number; price?: number; rent?: number[]; tax?: number }
const P = (name: string, group: number, price: number, rent: number[]): Space => ({ name, short: name.split(' ').slice(1).join(' '), kind: 'prop', group, price, rent });
const X = (name: string, short: string, kind: Kind, extra: Partial<Space> = {}): Space => ({ name, short, kind, ...extra });

const BOARD: Space[] = [
  X('Homeworld Gate', 'Gate', 'gate'),
  P('Jasper Pit', 0, 60, [2, 10, 30, 90, 160, 250]),
  X('Court Decree', 'Decree', 'decree'),
  P('Jasper Ridge', 0, 60, [4, 20, 60, 180, 320, 450]),
  X('Diamond Tithe', 'Tithe', 'tax', { tax: 200 }),
  X('North Warp Hub', 'N. Hub', 'hub', { price: 200 }),
  P('Aquamarine Shoals', 1, 100, [6, 30, 90, 270, 400, 550]),
  X('Hub Rumor', 'Rumor', 'rumor'),
  P('Aquamarine Docks', 1, 100, [6, 30, 90, 270, 400, 550]),
  P('Aquamarine Spire', 1, 120, [8, 40, 100, 300, 450, 600]),
  X('Bubble Cell', 'Bubble', 'bubble'),
  P('Rose Gardens', 2, 140, [10, 50, 150, 450, 625, 750]),
  X('Shard Forge', 'Forge', 'util', { price: 150 }),
  P('Rose Arcade', 2, 140, [10, 50, 150, 450, 625, 750]),
  P('Rose Fountain', 2, 160, [12, 60, 180, 500, 700, 900]),
  X('East Warp Hub', 'E. Hub', 'hub', { price: 200 }),
  P('Carnelian Barracks', 3, 180, [14, 70, 200, 550, 750, 950]),
  X('Court Decree', 'Decree', 'decree'),
  P('Carnelian Yard', 3, 180, [14, 70, 200, 550, 750, 950]),
  P('Carnelian Keep', 3, 200, [16, 80, 220, 600, 800, 1000]),
  X('Rest Platform', 'Rest', 'rest'),
  P('Ruby Camp', 4, 220, [18, 90, 250, 700, 875, 1050]),
  X('Hub Rumor', 'Rumor', 'rumor'),
  P('Ruby Canyon', 4, 220, [18, 90, 250, 700, 875, 1050]),
  P('Ruby Bastion', 4, 240, [20, 100, 300, 750, 925, 1100]),
  X('South Warp Hub', 'S. Hub', 'hub', { price: 200 }),
  P('Citrine Market', 5, 260, [22, 110, 330, 800, 975, 1150]),
  P('Citrine Lanes', 5, 260, [22, 110, 330, 800, 975, 1150]),
  X('Light Reactor', 'Reactor', 'util', { price: 150 }),
  P('Citrine Terrace', 5, 280, [24, 120, 360, 850, 1025, 1200]),
  X('Get Bubbled', 'To Bubble', 'tobubble'),
  P('Peridot Orchard', 6, 300, [26, 130, 390, 900, 1100, 1275]),
  P('Peridot Lab', 6, 300, [26, 130, 390, 900, 1100, 1275]),
  X('Court Decree', 'Decree', 'decree'),
  P('Peridot Hall', 6, 320, [28, 150, 450, 1000, 1200, 1400]),
  X('West Warp Hub', 'W. Hub', 'hub', { price: 200 }),
  X('Hub Rumor', 'Rumor', 'rumor'),
  P('Lapis Ballroom', 7, 350, [35, 175, 500, 1100, 1300, 1500]),
  X('Luxury Levy', 'Levy', 'tax', { tax: 100 }),
  P('Lapis Palace', 7, 400, [50, 200, 600, 1400, 1700, 2000]),
];
const GROUP_SQ: number[][] = GROUPS.map((_, g) => BOARD.map((s, i) => (s.group === g ? i : -1)).filter((i) => i >= 0));
const ICON: Partial<Record<Kind, string>> = { gate: '➜', decree: '✦', rumor: '?', tax: '◆', hub: '⟁', util: '⚡', bubble: '◯', rest: '☾', tobubble: '⤴' };

type Fx = { t: 'move'; to: number } | { t: 'money'; n: number } | { t: 'each'; n: number } | { t: 'back' } | { t: 'hub' } | { t: 'bubble' } | { t: 'free' } | { t: 'repair'; h: number; c: number };
interface Card { text: string; fx: Fx }
const DECREES: Card[] = [
  { text: 'Report to the Homeworld Gate. Collect 200.', fx: { t: 'move', to: 0 } },
  { text: 'You are called to the Lapis Palace.', fx: { t: 'move', to: 39 } },
  { text: 'Inspect Ruby Bastion. If you pass the Gate, collect 200.', fx: { t: 'move', to: 24 } },
  { text: 'Tour Rose Gardens. If you pass the Gate, collect 200.', fx: { t: 'move', to: 11 } },
  { text: 'Go to the nearest Warp Hub. If someone owns it, pay them double rent.', fx: { t: 'hub' } },
  { text: 'Go to the nearest Warp Hub. If someone owns it, pay them double rent.', fx: { t: 'hub' } },
  { text: 'Wrong platform. Go back 3 spaces.', fx: { t: 'back' } },
  { text: 'Get Bubbled. Go straight to the Bubble Cell. Do not pass the Gate.', fx: { t: 'bubble' } },
  { text: 'Repairs are due: pay 25 for each Outpost and 100 for each Citadel.', fx: { t: 'repair', h: 25, c: 100 } },
  { text: 'Your Diamond is pleased with you. Collect 150.', fx: { t: 'money', n: 150 } },
  { text: 'Fine for scuffing the ballroom floor. Pay 15.', fx: { t: 'money', n: -15 } },
  { text: 'You host a ball. Pay each player 50.', fx: { t: 'each', n: -50 } },
  { text: 'Release Order. Keep this until you need to leave the Bubble.', fx: { t: 'free' } },
  { text: 'Ride to the North Warp Hub. If you pass the Gate, collect 200.', fx: { t: 'move', to: 5 } },
  { text: 'A loan you made comes back. Collect 50.', fx: { t: 'money', n: 50 } },
];
const RUMORS: Card[] = [
  { text: 'Report to the Homeworld Gate. Collect 200.', fx: { t: 'move', to: 0 } },
  { text: 'A clerk miscounted in your favor. Collect 200.', fx: { t: 'money', n: 200 } },
  { text: 'Pay the Kindergarten fee: 100.', fx: { t: 'money', n: -100 } },
  { text: 'You sold some spare shards. Collect 50.', fx: { t: 'money', n: 50 } },
  { text: 'Release Order. Keep this until you need to leave the Bubble.', fx: { t: 'free' } },
  { text: 'Someone talked. Get Bubbled. Do not pass the Gate.', fx: { t: 'bubble' } },
  { text: 'The festival fund pays out. Collect 100.', fx: { t: 'money', n: 100 } },
  { text: 'Tithe refund. Collect 20.', fx: { t: 'money', n: 20 } },
  { text: 'Every player pays you 10 for a favor you did them.', fx: { t: 'each', n: 10 } },
  { text: 'Your stored reserve comes due. Collect 100.', fx: { t: 'money', n: 100 } },
  { text: 'Your warp pad needs fixing. Pay 50.', fx: { t: 'money', n: -50 } },
  { text: 'Consulting fee. Collect 25.', fx: { t: 'money', n: 25 } },
  { text: 'Road work in your districts: pay 40 for each Outpost and 115 for each Citadel.', fx: { t: 'repair', h: 40, c: 115 } },
  { text: 'Second place in a sparring match. Collect 10.', fx: { t: 'money', n: 10 } },
  { text: 'A retired general leaves you her collection. Collect 100.', fx: { t: 'money', n: 100 } },
];

interface Player { name: string; color: string; ai: boolean; cash: number; pos: number; bubble: number; free: number; out: boolean; dbl: number }
type Phase = 'wait' | 'roll' | 'buy' | 'end' | 'debt' | 'offer' | 'over';
const MAX_ROUNDS = 30;
const STOP = Symbol('stop');

/** Board cell (row, column) for a space, counting from the bottom right corner. */
function cell(i: number): [number, number] {
  if (i <= 10) return [11, 11 - i];
  if (i <= 20) return [11 - (i - 10), 1];
  if (i <= 30) return [1, 1 + (i - 20)];
  return [1 + (i - 30), 11];
}
const sideOf = (i: number) => (i % 10 === 0 ? 'c' : i < 10 ? 'b' : i < 20 ? 'l' : i < 30 ? 't' : 'r');

export function initHoldings(root: HTMLElement) {
  const sh = shell(root, 'holdings', { levelLabel: 'Overseers' });
  sh.board.innerHTML = '<div class="ho-board"></div>';
  const boardEl = sh.board.querySelector<HTMLElement>('.ho-board')!;

  let players: Player[] = [];
  let owner: number[] = [], level: number[] = [], mort: boolean[] = [];
  let cur = 0, round = 1, phase: Phase = 'wait', over = false, gid = 0;
  let dice: [number, number] = [1, 1];
  let cardText = '', log: string[] = [], sel = -1, result = '';
  let decks: { decree: Card[]; rumor: Card[] } = { decree: [], rumor: [] };
  let waiter: ((v: string) => void) | null = null;
  let tradeOffer: { from: number; i: number; amt: number } | null = null;
  let asked = new Map<string, number>();

  const tiles = BOARD.map((sp, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `ho-sq ho-${sideOf(i)} ho-k-${sp.kind}`;
    const [r, c] = cell(i);
    el.style.gridRow = String(r); el.style.gridColumn = String(c);
    el.title = sp.name;
    el.addEventListener('click', () => { sel = i; render(); });
    boardEl.appendChild(el);
    return el;
  });
  const center = document.createElement('div');
  center.className = 'ho-center';
  boardEl.appendChild(center);

  // ---------- helpers ----------
  const wait = (ms: number) => new Promise<void>((res, rej) => { const g = gid; setTimeout(() => (g === gid ? res() : rej(STOP)), ms); });
  const ask = (ph: Phase) => { phase = ph; render(); return new Promise<string>((res) => { waiter = res; }); };
  const answer = (v: string) => { const w = waiter; waiter = null; phase = 'wait'; w?.(v); };
  const note = (t: string) => { log.unshift(t); log = log.slice(0, 7); };
  const alive = () => players.filter((p) => !p.out);
  const owned = (pi: number) => owner.map((o, i) => (o === pi ? i : -1)).filter((i) => i >= 0);
  const ownsAll = (o: number, g: number) => GROUP_SQ[g].every((i) => owner[i] === o);
  const countKind = (o: number, k: Kind) => BOARD.filter((s, i) => s.kind === k && owner[i] === o).length;
  const groupLevels = (g: number) => GROUP_SQ[g].map((i) => level[i]);
  const unmortCost = (i: number) => Math.ceil(BOARD[i].price! * 0.55);
  const worth = (pi: number) => players[pi].cash + owned(pi).reduce((s, i) => {
    const sp = BOARD[i];
    return s + (mort[i] ? sp.price! / 2 : sp.price!) + (sp.group !== undefined ? level[i] * GROUPS[sp.group].house : 0);
  }, 0);

  function rentOf(i: number, roll: number, mult = 1) {
    const sp = BOARD[i], o = owner[i];
    if (sp.kind === 'prop') return level[i] ? sp.rent![level[i]] : sp.rent![0] * (ownsAll(o, sp.group!) ? 2 : 1);
    if (sp.kind === 'hub') return 25 * 2 ** (countKind(o, 'hub') - 1) * mult;
    return (countKind(o, 'util') === 2 ? 10 : 4) * roll;
  }
  function canBuild(pi: number, i: number) {
    const sp = BOARD[i];
    if (sp.kind !== 'prop' || owner[i] !== pi || !ownsAll(pi, sp.group!)) return false;
    const g = GROUP_SQ[sp.group!];
    return g.every((j) => !mort[j]) && level[i] < 5 && level[i] === Math.min(...groupLevels(sp.group!)) && players[pi].cash >= GROUPS[sp.group!].house;
  }
  const canSell = (pi: number, i: number) => owner[i] === pi && level[i] > 0 && level[i] === Math.max(...groupLevels(BOARD[i].group!));
  const canMort = (pi: number, i: number) => owner[i] === pi && !mort[i] && (BOARD[i].kind !== 'prop' || groupLevels(BOARD[i].group!).every((l) => l === 0));
  const canUnmort = (pi: number, i: number) => owner[i] === pi && mort[i] && players[pi].cash >= unmortCost(i);

  function build(pi: number, i: number) { const h = GROUPS[BOARD[i].group!].house; players[pi].cash -= h; level[i]++; note(`${players[pi].name} built ${level[i] === 5 ? 'a Citadel' : 'an Outpost'} on ${BOARD[i].name}.`); }
  function sell(pi: number, i: number) { const h = GROUPS[BOARD[i].group!].house; players[pi].cash += h / 2; level[i]--; note(`${players[pi].name} sold a building on ${BOARD[i].name} for ${h / 2}.`); }
  function mortgage(pi: number, i: number) { mort[i] = true; players[pi].cash += BOARD[i].price! / 2; note(`${players[pi].name} mortgaged ${BOARD[i].name} for ${BOARD[i].price! / 2}.`); }
  function unmortgage(pi: number, i: number) { players[pi].cash -= unmortCost(i); mort[i] = false; note(`${players[pi].name} paid off the mortgage on ${BOARD[i].name}.`); }

  // ---------- computer players ----------
  function aiWantsBuy(pi: number, i: number) {
    const lv = sh.level(), p = players[pi], sp = BOARD[i], price = sp.price!;
    if (p.cash < price) return false;
    if (lv === 0) return Math.random() < 0.7;
    let key = false;
    if (sp.kind === 'prop') {
      const others = GROUP_SQ[sp.group!].filter((j) => j !== i);
      const completes = others.every((j) => owner[j] === pi);
      const blocks = others.every((j) => owner[j] >= 0 && owner[j] !== pi && owner[j] === owner[others[0]]);
      key = completes || blocks;
    }
    const left = p.cash - price;
    return key ? left >= (lv === 2 ? 0 : 50) : left >= (lv === 2 ? 60 : 150);
  }
  function aiRaise(pi: number) {
    const p = players[pi];
    while (p.cash < 0) {
      const s = owned(pi).filter((i) => canSell(pi, i)).sort((a, b) => GROUPS[BOARD[a].group!].house - GROUPS[BOARD[b].group!].house)[0];
      if (s !== undefined) { sell(pi, s); continue; }
      const inSet = (i: number) => (BOARD[i].kind === 'prop' && ownsAll(pi, BOARD[i].group!) ? 1 : 0);
      const m = owned(pi).filter((i) => canMort(pi, i)).sort((a, b) => inSet(a) - inSet(b) || BOARD[a].price! - BOARD[b].price!)[0];
      if (m !== undefined) { mortgage(pi, m); continue; }
      break;
    }
  }
  function aiManage(pi: number) {
    const lv = sh.level(), p = players[pi];
    const reserve = [450, 220, 140][lv];
    const setFirst = owned(pi).filter((i) => mort[i]).sort((a, b) => Number(BOARD[b].kind === 'prop' && ownsAll(pi, BOARD[b].group!)) - Number(BOARD[a].kind === 'prop' && ownsAll(pi, BOARD[a].group!)));
    for (const i of setFirst) if (p.cash - unmortCost(i) >= reserve + 50) unmortgage(pi, i);
    const order = lv === 2 ? [3, 4, 2, 5, 1, 6, 7, 0] : [7, 6, 5, 4, 3, 2, 1, 0];
    let builds = lv === 0 ? 1 : 30;
    for (const g of order) {
      while (builds > 0) {
        const cand = GROUP_SQ[g].filter((i) => canBuild(pi, i));
        if (!cand.length || p.cash - GROUPS[g].house < reserve) break;
        // Hard stops each set at 3 Outposts until every set it owns has 3, since the third is the best value.
        if (lv === 2 && level[cand[0]] >= 3 && order.some((h) => h !== g && GROUP_SQ[h].some((i) => canBuild(pi, i) && level[i] < 3))) break;
        build(pi, cand[0]); builds--;
      }
    }
  }
  function aiBubble(pi: number) {
    const lv = sh.level(), p = players[pi];
    const unsold = BOARD.filter((s, i) => s.price && owner[i] < 0).length;
    if (p.free > 0) { p.free--; p.bubble = -1; note(`${p.name} used a Release Order.`); return; }
    const payOut = lv === 0 ? Math.random() < 0.5 : lv === 1 ? p.cash >= 250 : unsold >= 8 && p.cash >= 150;
    if (payOut && p.cash >= 50) { p.cash -= 50; p.bubble = -1; note(`${p.name} paid 50 to leave the Bubble.`); }
  }
  function aiAccepts(o: number, i: number, amt: number) {
    const lv = sh.level(), sp = BOARD[i];
    let need = sp.price! * [1.1, 1.4, 1.7][lv];
    if (sp.kind === 'prop') {
      const g = sp.group!;
      if (ownsAll(o, g)) need *= lv === 2 ? Infinity : 3;
      if (GROUP_SQ[g].filter((j) => j !== i).every((j) => owner[j] === 0)) need *= [1.5, 2.5, Infinity][lv];
    } else if (countKind(o, sp.kind) >= 2) need *= 1.6;
    if (lv > 0 && players[o].cash < 100) need *= 0.8;
    return amt >= need;
  }

  /** An Overseer one holding short of a full set tries to buy the missing one. One try per turn. */
  async function aiTrade(pi: number) {
    const lv = sh.level(), p = players[pi];
    if (lv === 0) return;
    const reserve = [450, 220, 140][lv];
    for (let g = 0; g < GROUPS.length; g++) {
      const sq = GROUP_SQ[g];
      if (sq.filter((i) => owner[i] === pi).length !== sq.length - 1) continue;
      const i = sq.find((j) => owner[j] !== pi)!, o = owner[i];
      if (o < 0 || players[o].out || mort[i] || level[i]) continue;
      const key = `${pi}-${i}`;
      if ((asked.get(key) ?? -99) > round - 4) continue;
      asked.set(key, round);
      const price = BOARD[i].price!;
      const amt = Math.round((price * (lv === 2 ? 2.2 : 1.9)) / 10) * 10;
      if (p.cash - amt < reserve - 100) continue;
      if (o === 0) {
        tradeOffer = { from: pi, i, amt }; sel = i;
        const a = await ask('offer');
        tradeOffer = null;
        if (a === 'accept') { p.cash -= amt; players[0].cash += amt; owner[i] = pi; note(`You sold ${BOARD[i].name} to ${p.name} for ${amt}.`); }
        else note(`You turned down ${p.name}'s offer of ${amt} for ${BOARD[i].name}.`);
      } else if (amt >= price * 1.8 && !(BOARD[i].kind === 'prop' && ownsAll(o, g))) {
        p.cash -= amt; players[o].cash += amt; owner[i] = pi;
        note(`${players[o].name} sold ${BOARD[i].name} to ${p.name} for ${amt}.`);
      }
      render();
      await wait(500);
      return;
    }
  }

  // ---------- money ----------
  async function charge(pi: number, to: number, amt: number) {
    const p = players[pi];
    p.cash -= amt;
    if (to >= 0) players[to].cash += amt;
    render();
    if (p.cash < 0) await settle(pi, to);
  }
  async function settle(pi: number, to: number) {
    const p = players[pi];
    if (p.ai) aiRaise(pi);
    else while (p.cash < 0) { const a = await ask('debt'); if (a === 'bankrupt') break; }
    if (p.cash < 0) bankrupt(pi, to);
    render();
  }
  function bankrupt(pi: number, to: number) {
    const p = players[pi];
    for (const i of owned(pi)) if (level[i]) { p.cash += level[i] * GROUPS[BOARD[i].group!].house / 2; level[i] = 0; }
    if (to >= 0) { players[to].cash += p.cash; for (const i of owned(pi)) owner[i] = to; }
    else for (const i of owned(pi)) { owner[i] = -1; mort[i] = false; }
    p.cash = 0; p.out = true;
    note(`${p.name} is bankrupt${to >= 0 ? `. Everything goes to ${players[to].name}` : ''}.`);
    if (pi === 0 || alive().length === 1) finish();
  }

  // ---------- moving ----------
  async function walk(pi: number, steps: number) {
    const p = players[pi];
    for (let k = 0; k < steps; k++) {
      p.pos = (p.pos + 1) % 40;
      if (p.pos === 0) { p.cash += 200; note(`${p.name} passed the Gate and collected 200.`); }
      renderBoard();
      await wait(p.ai ? 60 : 95);
    }
  }
  function toBubble(pi: number) {
    const p = players[pi];
    p.pos = 10; p.bubble = 0; p.dbl = 0;
    note(`${p.name} got Bubbled.`);
    render();
  }
  async function land(pi: number, roll: number, mult = 1) {
    const p = players[pi], i = p.pos, sp = BOARD[i];
    render();
    if (sp.price) {
      const o = owner[i];
      if (o < 0) {
        if (p.ai) {
          await wait(250);
          if (aiWantsBuy(pi, i)) { p.cash -= sp.price; owner[i] = pi; note(`${p.name} bought ${sp.name} for ${sp.price}.`); }
          else note(`${p.name} passed on ${sp.name}.`);
        } else if (p.cash >= sp.price) {
          sel = i;
          const a = await ask('buy');
          if (a === 'buy') { p.cash -= sp.price; owner[i] = pi; note(`You bought ${sp.name} for ${sp.price}.`); }
          else note(`You passed on ${sp.name}.`);
        } else note(`You can't afford ${sp.name}.`);
      } else if (o !== pi && !mort[i] && !players[o].out) {
        const r = rentOf(i, roll, mult);
        note(`${p.name} paid ${players[o].name} ${r} rent for ${sp.name}.`);
        await charge(pi, o, r);
      }
    } else if (sp.kind === 'tax') {
      note(`${p.name} paid the ${sp.name}: ${sp.tax}.`);
      await charge(pi, -1, sp.tax!);
    } else if (sp.kind === 'decree' || sp.kind === 'rumor') await drawCard(pi, sp.kind, roll);
    else if (sp.kind === 'tobubble') toBubble(pi);
    render();
  }
  async function drawCard(pi: number, kind: 'decree' | 'rumor', roll: number) {
    const p = players[pi];
    if (!decks[kind].length) decks[kind] = shuffled(kind === 'decree' ? DECREES : RUMORS);
    const card = decks[kind].pop()!;
    cardText = `${kind === 'decree' ? 'Court Decree' : 'Hub Rumor'}: ${card.text}`;
    note(`${p.name} drew: ${card.text}`);
    render();
    await wait(p.ai ? 700 : 900);
    const fx = card.fx;
    if (fx.t === 'move') { await walk(pi, (fx.to - p.pos + 40) % 40); await land(pi, roll); }
    else if (fx.t === 'money') { if (fx.n > 0) p.cash += fx.n; else await charge(pi, -1, -fx.n); }
    else if (fx.t === 'each') {
      for (let o = 0; o < players.length; o++) {
        if (o === pi || players[o].out || p.out || over) continue;
        if (fx.n > 0) await charge(o, pi, fx.n); else await charge(pi, o, -fx.n);
      }
    } else if (fx.t === 'back') { p.pos = (p.pos + 37) % 40; renderBoard(); await wait(250); await land(pi, roll); }
    else if (fx.t === 'hub') { const to = [5, 15, 25, 35].find((h) => h > p.pos) ?? 5; await walk(pi, (to - p.pos + 40) % 40); await land(pi, roll, 2); }
    else if (fx.t === 'bubble') toBubble(pi);
    else if (fx.t === 'free') p.free++;
    else if (fx.t === 'repair') {
      const cost = owned(pi).reduce((s, i) => s + (level[i] === 5 ? fx.c : level[i] * fx.h), 0);
      if (cost) await charge(pi, -1, cost);
    }
    render();
  }

  // ---------- turns ----------
  async function rollMove(pi: number): Promise<boolean> {
    const p = players[pi];
    const d1 = 1 + Math.floor(Math.random() * 6), d2 = 1 + Math.floor(Math.random() * 6), dbl = d1 === d2;
    dice = [d1, d2]; cardText = '';
    note(`${p.name} rolled ${d1} and ${d2}.`);
    render();
    await wait(350);
    if (p.bubble >= 0) {
      if (dbl) { p.bubble = -1; note(`${p.name} rolled doubles and left the Bubble.`); }
      else if (++p.bubble >= 3) {
        note(`${p.name} paid 50 to leave the Bubble after three tries.`);
        await charge(pi, -1, 50);
        if (p.out) return false;
        p.bubble = -1;
      } else { note(`${p.name} stays in the Bubble.`); render(); return false; }
      await walk(pi, d1 + d2); await land(pi, d1 + d2);
      return false;
    }
    if (dbl && ++p.dbl >= 3) { note(`${p.name} rolled doubles three times in a row.`); toBubble(pi); return false; }
    if (!dbl) p.dbl = 0;
    await walk(pi, d1 + d2); await land(pi, d1 + d2);
    return dbl && !p.out && p.bubble < 0;
  }
  async function playTurn() {
    const pi = cur, p = players[pi];
    p.dbl = 0;
    for (;;) {
      if (p.ai) {
        await aiTrade(pi);
        aiManage(pi);
        if (p.bubble >= 0) aiBubble(pi);
        phase = 'wait'; render();
        await wait(450);
      } else await ask('roll');
      const again = await rollMove(pi);
      if (over) return;
      if (p.out || !again) break;
    }
    if (!p.out) {
      if (p.ai) { aiManage(pi); render(); await wait(400); }
      else await ask('end');
    }
    nextTurn();
  }
  function nextTurn() {
    if (over) return;
    do { cur = (cur + 1) % players.length; if (cur === 0) round++; } while (players[cur].out);
    if (round > MAX_ROUNDS) { finish(); return; }
    run();
  }
  function run() { playTurn().catch((e) => { if (e !== STOP) throw e; }); }

  function finish() {
    if (over) return;
    over = true; phase = 'over'; waiter = null;
    const left = alive();
    if (players[0].out) { result = 'You went bankrupt. The Overseers win.'; sh.end('loss'); }
    else if (left.length === 1) { result = 'Every Overseer is bankrupt. You win!'; sh.end('win'); }
    else {
      const scores = players.map((p, i) => (p.out ? -1 : worth(i)));
      const top = Math.max(...scores);
      const leaders = scores.map((s, i) => (s === top ? i : -1)).filter((i) => i >= 0);
      if (!leaders.includes(0)) { result = `${MAX_ROUNDS} rounds are up. ${players[leaders[0]].name} is richest with ${top}. You had ${scores[0]}.`; sh.end('loss'); }
      else if (leaders.length > 1) { result = `${MAX_ROUNDS} rounds are up. You tie for richest at ${top}.`; sh.end('draw'); }
      else { result = `${MAX_ROUNDS} rounds are up. You are richest with ${top}. You win!`; sh.end('win'); }
    }
    render();
  }

  // ---------- drawing ----------
  function renderBoard() {
    BOARD.forEach((sp, i) => {
      const el = tiles[i], o = owner[i];
      el.classList.toggle('sel', sel === i);
      el.classList.toggle('mort', !!mort[i]);
      el.style.setProperty('--own', o >= 0 ? players[o].color : 'transparent');
      el.classList.toggle('owned', o >= 0);
      const strip = sp.group !== undefined ? `<span class="ho-strip" style="--gc:${GROUPS[sp.group].color}"></span>` : `<span class="ho-ic">${ICON[sp.kind] ?? ''}</span>`;
      const tag = o < 0 && sp.price ? sp.price : sp.tax ? sp.tax : '';
      const lv = level[i] ?? 0;
      const bld = lv === 5 ? '<u class="cit"></u>' : '<u></u>'.repeat(lv);
      const toks = players.map((p, k) => (!p.out && p.pos === i ? `<em style="--pc:${p.color}" class="${k === cur && !over ? 'now' : ''}">${p.name[0]}</em>` : '')).join('');
      el.innerHTML = `${strip}<b>${sp.short}</b>${tag ? `<i>${tag}</i>` : ''}${lv ? `<span class="ho-bld">${bld}</span>` : ''}<span class="ho-toks">${toks}</span>`;
    });
    center.innerHTML = `
      <div class="ho-title">Court Holdings</div>
      <div class="ho-dice"><span class="co-die">${dice[0]}</span><span class="co-die">${dice[1]}</span></div>
      ${cardText ? `<div class="ho-card">${cardText}</div>` : ''}
      <ol class="ho-log">${log.slice(0, 4).map((l) => `<li>${l}</li>`).join('')}</ol>`;
  }

  function tileInfo(i: number) {
    const sp = BOARD[i], o = owner[i];
    let h = `<div class="ho-info" style="--gc:${sp.group !== undefined ? GROUPS[sp.group].color : '#c9a24a'}"><b>${sp.name}</b>`;
    if (sp.kind === 'prop') {
      const g = GROUPS[sp.group!];
      h += `<i>${g.name} set · Price ${sp.price} · Outposts cost ${g.house} each</i>
        <table class="ho-rent"><tr><td>Rent</td><td>${sp.rent![0]} <small>(double with the full set)</small></td></tr>
        ${[1, 2, 3, 4].map((n) => `<tr><td>${n} Outpost${n > 1 ? 's' : ''}</td><td>${sp.rent![n]}</td></tr>`).join('')}
        <tr><td>Citadel</td><td>${sp.rent![5]}</td></tr></table>`;
    } else if (sp.kind === 'hub') h += '<i>Price 200 · Rent 25, 50, 100 or 200 for 1 to 4 Warp Hubs owned</i>';
    else if (sp.kind === 'util') h += '<i>Price 150 · Rent is 4 times the dice, or 10 times if both the Forge and the Reactor are owned</i>';
    else if (sp.kind === 'tax') h += `<i>Pay ${sp.tax} to the bank.</i>`;
    else if (sp.kind === 'gate') h += '<i>Collect 200 every time you pass.</i>';
    else if (sp.kind === 'bubble') h += '<i>Just passing? Nothing happens. If you are Bubbled, roll doubles, pay 50, or use a Release Order to get out.</i>';
    else if (sp.kind === 'tobubble') h += '<i>Go straight to the Bubble Cell.</i>';
    else if (sp.kind === 'rest') h += '<i>Nothing happens here.</i>';
    else h += '<i>Draw a card.</i>';
    if (sp.price) {
      h += `<p>${o < 0 ? 'Not owned yet.' : `Owned by <span style="color:${players[o].color}">${players[o].name}</span>${mort[i] ? ' (mortgaged, no rent)' : ''}${level[i] ? `, ${level[i] === 5 ? 'a Citadel' : `${level[i]} Outpost${level[i] > 1 ? 's' : ''}`}` : ''}.`}</p>`;
      const myTurn = cur === 0 && ['roll', 'end', 'debt', 'buy'].includes(phase);
      if (o === 0 && myTurn) {
        const btn = (act: string, label: string, ok: boolean) => `<button type="button" class="bg-btn" data-act="${act}" data-i="${i}" ${ok ? '' : 'disabled'}>${label}</button>`;
        const g = sp.group !== undefined ? GROUPS[sp.group].house : 0;
        h += '<div class="ho-acts">';
        if (sp.kind === 'prop' && phase !== 'debt') h += btn('build', `Build (${g})`, canBuild(0, i));
        if (sp.kind === 'prop') h += btn('sell', `Sell building (+${g / 2})`, canSell(0, i));
        h += mort[i] ? (phase !== 'debt' ? btn('unmort', `Pay off mortgage (${unmortCost(i)})`, canUnmort(0, i)) : '') : btn('mort', `Mortgage (+${sp.price / 2})`, canMort(0, i));
        h += '</div>';
      } else if (o > 0 && myTurn && phase !== 'debt' && !mort[i] && (sp.kind !== 'prop' || groupLevels(sp.group!).every((l) => l === 0))) {
        h += `<div class="ho-acts"><input class="ho-offer" type="number" min="1" step="10" value="${Math.round(sp.price * 1.5 / 10) * 10}" aria-label="Offer amount"><button type="button" class="bg-btn" data-act="offer" data-i="${i}">Offer to buy</button></div>`;
      }
    }
    return h + '</div>';
  }

  function renderSide() {
    const you = players[0];
    let act = '';
    if (phase === 'roll') {
      act = '<button type="button" class="bg-btn big" data-act="roll">Roll the dice</button>';
      if (you.bubble >= 0) {
        act += ` <button type="button" class="bg-btn" data-act="pay" ${you.cash >= 50 ? '' : 'disabled'}>Pay 50 to leave</button>`;
        if (you.free) act += ' <button type="button" class="bg-btn" data-act="free">Use Release Order</button>';
        act += `<p class="ho-note">You are in the Bubble (try ${you.bubble + 1} of 3). Roll doubles to get out free.</p>`;
      }
    } else if (phase === 'buy') {
      const sp = BOARD[you.pos];
      act = `<button type="button" class="bg-btn big" data-act="buy">Buy ${sp.name} for ${sp.price}</button> <button type="button" class="bg-btn" data-act="pass">Pass</button>`;
    } else if (phase === 'end') act = '<button type="button" class="bg-btn big" data-act="end">End turn</button><p class="ho-note">Tap a holding to build, mortgage or make an offer.</p>';
    else if (phase === 'debt') act = `<p class="ho-note warn">You owe ${-you.cash}. Tap your holdings to sell buildings or mortgage until your cash is 0 or more.</p><button type="button" class="bg-btn" data-act="bankrupt">Give up (go bankrupt)</button>`;
    else if (phase === 'offer' && tradeOffer) act = `<p class="ho-note">${players[tradeOffer.from].name} offers you <b>${tradeOffer.amt}</b> for ${BOARD[tradeOffer.i].name}. It would finish their ${GROUPS[BOARD[tradeOffer.i].group ?? 0]?.name ?? ''} set.</p><button type="button" class="bg-btn big" data-act="accept">Sell it</button> <button type="button" class="bg-btn" data-act="decline">Say no</button>`;
    else if (phase === 'over') act = `<p class="ho-note">${result}</p>`;
    else act = `<p class="ho-note">${players[cur]?.name ?? ''} is taking their turn…</p>`;

    const mine = owned(0);
    sh.side.innerHTML = `
      <h3>Players · Round ${Math.min(round, MAX_ROUNDS)} of ${MAX_ROUNDS}</h3>
      <div class="co-players">${players.map((p, k) => `<div class="co-pl ${k === cur && !over ? 'turn' : ''}" style="--pc:${p.color}"><span>${p.name}${p.out ? ' (out)' : ''}</span><i>${p.cash} cash · ${owned(k).length} holdings${p.bubble >= 0 ? ' · Bubbled' : ''}${p.free ? ` · ${p.free} Release Order` : ''}</i></div>`).join('')}</div>
      <h3>Your move</h3><div class="ho-actbox">${act}</div>
      ${sel >= 0 ? `<h3>Selected</h3>${tileInfo(sel)}` : '<p class="ho-note">Tap any space on the board to see its details.</p>'}
      <h3>Your holdings</h3>
      <div class="ho-mine">${mine.length ? mine.map((i) => `<button type="button" class="ho-chip ${mort[i] ? 'mort' : ''}" data-sel="${i}" style="--gc:${BOARD[i].group !== undefined ? GROUPS[BOARD[i].group!].color : '#c9a24a'}">${BOARD[i].name}${level[i] ? ` ${level[i] === 5 ? '★' : '•'.repeat(level[i])}` : ''}</button>`).join('') : '<i>None yet.</i>'}</div>
      <details class="co-rules"><summary>How to play</summary>
        <p>Everyone starts with 1500. Roll and move. Buy holdings you land on. When someone lands on yours, they pay you rent. Rent doubles when you own every holding of that color.</p>
        <p>With a full color set you can build Outposts (up to 4) and then a Citadel. Build evenly: every holding in the set needs the same number before you add another. Warp Hubs and the Forge and Reactor can't be built on.</p>
        <p>Short on cash? Sell buildings back for half, or mortgage a holding for half its price. Mortgaged holdings collect no rent.</p>
        <p>Doubles let you roll again. Three doubles in a row gets you Bubbled. Pass the Gate to collect 200.</p>
        <p>You can offer to buy an Overseer's holding if it has no buildings. They won't sell cheap, and they really don't like finishing your sets for you. They will also try to buy from each other, and from you, to finish their own sets.</p>
        <p>Holdings nobody buys stay with the bank. Last one with money wins. After ${MAX_ROUNDS} rounds, the richest wins.</p>
      </details>`;
  }

  function render() {
    renderBoard();
    renderSide();
    if (over) sh.say(result);
    else if (phase === 'roll') sh.say(players[0].bubble >= 0 ? 'You are in the Bubble. Roll for doubles or pay to leave.' : 'Your turn. Roll the dice.');
    else if (phase === 'buy') sh.say(`You landed on ${BOARD[players[0].pos].name}. Buy it?`);
    else if (phase === 'end') sh.say('Build or trade if you want, then end your turn.');
    else if (phase === 'offer' && tradeOffer) sh.say(`${players[tradeOffer.from].name} wants to buy ${BOARD[tradeOffer.i].name} from you.`);
    else if (phase === 'debt') sh.say(`You owe ${-players[0].cash}. Raise the money or go bankrupt.`);
    else sh.say(`${players[cur]?.name ?? ''} is taking their turn.`);
  }

  sh.side.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act],[data-sel]');
    if (!t || (t as HTMLButtonElement).disabled) return;
    if (t.dataset.sel) { sel = Number(t.dataset.sel); render(); return; }
    const act = t.dataset.act!, i = Number(t.dataset.i), you = players[0];
    if (act === 'roll' && phase === 'roll') answer('roll');
    else if (act === 'pay' && phase === 'roll' && you.cash >= 50) { you.cash -= 50; you.bubble = -1; note('You paid 50 to leave the Bubble.'); render(); }
    else if (act === 'free' && phase === 'roll' && you.free) { you.free--; you.bubble = -1; note('You used a Release Order.'); render(); }
    else if ((act === 'buy' || act === 'pass') && phase === 'buy') answer(act);
    else if (act === 'end' && phase === 'end') answer('end');
    else if (act === 'bankrupt' && phase === 'debt') answer('bankrupt');
    else if ((act === 'accept' || act === 'decline') && phase === 'offer') answer(act);
    else if (cur === 0 && ['roll', 'end', 'debt', 'buy'].includes(phase)) {
      if (act === 'build' && canBuild(0, i)) build(0, i);
      else if (act === 'sell' && canSell(0, i)) sell(0, i);
      else if (act === 'mort' && canMort(0, i)) mortgage(0, i);
      else if (act === 'unmort' && canUnmort(0, i)) unmortgage(0, i);
      else if (act === 'offer') {
        const amt = Math.floor(Number(sh.side.querySelector<HTMLInputElement>('.ho-offer')?.value) || 0), o = owner[i];
        if (amt <= 0 || o <= 0) return;
        if (amt > you.cash) note(`You don't have ${amt}.`);
        else if (aiAccepts(o, i, amt)) { you.cash -= amt; players[o].cash += amt; owner[i] = 0; note(`${players[o].name} sold you ${BOARD[i].name} for ${amt}.`); }
        else note(`${players[o].name} turned down ${amt} for ${BOARD[i].name}.`);
      }
      if (phase === 'debt' && you.cash >= 0) { answer('ok'); return; }
      render();
    }
  });

  function newGame() {
    gid++; waiter = null;
    players = [
      { name: 'You', color: '#f2cd6a', ai: false },
      { name: 'Hessonite', color: '#ff7a3c', ai: true },
      { name: 'Kyanite', color: '#4aa3ff', ai: true },
      { name: 'Morganite', color: '#e07ad0', ai: true },
    ].map((p) => ({ ...p, cash: 1500, pos: 0, bubble: -1, free: 0, out: false, dbl: 0 }));
    owner = BOARD.map(() => -1); level = BOARD.map(() => 0); mort = BOARD.map(() => false);
    decks = { decree: shuffled(DECREES), rumor: shuffled(RUMORS) }; asked = new Map(); tradeOffer = null;
    cur = 0; round = 1; over = false; phase = 'wait'; dice = [1, 1]; cardText = ''; log = ['A new game begins. Everyone has 1500.']; sel = -1; result = '';
    run();
  }
  sh.onNew(newGame);
  newGame();
}

export type { Level };
