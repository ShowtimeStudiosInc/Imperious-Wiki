// Colony Charter: a settle-and-build game on a map of 19 hex sectors, played against two computer Overseers.
//
// Each sector makes one resource and has a number. Every turn the dice are rolled, and every sector with that
// number pays out to the outposts and kindergartens touching its corners. Spend resources to lay warp routes,
// found outposts (1 point), upgrade them to kindergartens (2 points) and draw Court Favor cards.
// First to 8 points wins. A roll of 7 brings the Corruption: big hands lose half, and whoever rolled moves the
// Corruption onto a sector (it stops producing) and takes a card from someone there.

import { shell, shuffled, pick, type Level } from './shell';

type Res = 'metal' | 'stone' | 'crystal' | 'essence' | 'shards';
const RES: Res[] = ['metal', 'stone', 'crystal', 'essence', 'shards'];
const RES_NAME: Record<Res, string> = { metal: 'Metal', stone: 'Stone', crystal: 'Crystal', essence: 'Essence', shards: 'Shards' };
const SECTOR: Record<Res | 'spent', { name: string; fill: string; dark: string }> = {
  metal: { name: 'Foundry', fill: '#8e9bb0', dark: '#5f6b80' },
  stone: { name: 'Quarry', fill: '#c4704a', dark: '#8f4a2e' },
  crystal: { name: 'Crystal Field', fill: '#a98ef0', dark: '#7259c0' },
  essence: { name: 'Essence Spring', fill: '#5fd1b0', dark: '#2f9078' },
  shards: { name: 'Shard Vein', fill: '#f08fbf', dark: '#b85a8a' },
  spent: { name: 'Spent Land', fill: '#6a5a52', dark: '#4a3e38' },
};
type Hand = Record<Res, number>;
const COST: Record<'route' | 'outpost' | 'kg' | 'card', Partial<Hand>> = {
  route: { metal: 1, stone: 1 },
  outpost: { metal: 1, stone: 1, crystal: 1, essence: 1 },
  kg: { essence: 2, shards: 3 },
  card: { crystal: 1, essence: 1, shards: 1 },
};
const COST_TEXT: Record<keyof typeof COST, string> = { route: '1 Metal, 1 Stone', outpost: '1 Metal, 1 Stone, 1 Crystal, 1 Essence', kg: '2 Essence, 3 Shards', card: '1 Crystal, 1 Essence, 1 Shards' };
const WIN = 8;
const PIPS: Record<number, number> = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

interface Hex { q: number; r: number; x: number; y: number; res: Res | 'spent'; num: number; verts: number[] }
interface Vert { x: number; y: number; hexes: number[]; edges: number[]; nbrs: number[]; owner: number; kg: boolean }
interface Edge { a: number; b: number; owner: number }
interface Player { name: string; color: string; hand: Hand; squads: number; favor: number; ai: boolean; routes: number; outposts: number; kgs: number }

const emptyHand = (): Hand => ({ metal: 0, stone: 0, crystal: 0, essence: 0, shards: 0 });
const handSize = (h: Hand) => RES.reduce((s, r) => s + h[r], 0);
const can = (h: Hand, c: Partial<Hand>) => RES.every((r) => h[r] >= (c[r] ?? 0));
const pay = (h: Hand, c: Partial<Hand>) => RES.forEach((r) => (h[r] -= c[r] ?? 0));

function buildMap() {
  const S = 52, hexes: Hex[] = [], verts: Vert[] = [], edges: Edge[] = [];
  const coords: Array<[number, number]> = [];
  for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) coords.push([q, r]);
  // Resources and numbers, reshuffled until no two red numbers (6 and 8) touch.
  for (;;) {
    const res = shuffled<Res | 'spent'>(['metal', 'metal', 'metal', 'metal', 'stone', 'stone', 'stone', 'crystal', 'crystal', 'crystal', 'crystal', 'essence', 'essence', 'essence', 'essence', 'shards', 'shards', 'shards', 'spent']);
    const nums = shuffled([2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]);
    const tmp = coords.map(([q, r], i) => ({ q, r, res: res[i], num: res[i] === 'spent' ? 0 : nums.pop()! }));
    const red = tmp.filter((h) => h.num === 6 || h.num === 8);
    const touch = red.some((a) => red.some((b) => a !== b && Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r)) === 1));
    if (touch) continue;
    const key = new Map<string, number>();
    for (const h of tmp) {
      const x = S * Math.sqrt(3) * (h.q + h.r / 2), y = S * 1.5 * h.r;
      const hx: Hex = { ...h, x, y, verts: [] };
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 180) * (60 * k - 90), vx = x + S * Math.cos(a), vy = y + S * Math.sin(a);
        const id = `${Math.round(vx)},${Math.round(vy)}`;
        let vi = key.get(id);
        if (vi === undefined) { vi = verts.length; key.set(id, vi); verts.push({ x: vx, y: vy, hexes: [], edges: [], nbrs: [], owner: -1, kg: false }); }
        verts[vi].hexes.push(hexes.length); hx.verts.push(vi);
      }
      hexes.push(hx);
    }
    const ekey = new Set<string>();
    for (const h of hexes) for (let k = 0; k < 6; k++) {
      const a = h.verts[k], b = h.verts[(k + 1) % 6], id = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (ekey.has(id)) continue; ekey.add(id);
      const ei = edges.length; edges.push({ a, b, owner: -1 });
      verts[a].edges.push(ei); verts[b].edges.push(ei); verts[a].nbrs.push(b); verts[b].nbrs.push(a);
    }
    return { hexes, verts, edges, S };
  }
}

export function initColony(root: HTMLElement) {
  const ui = shell(root, 'colony', { levelLabel: 'Overseers' });
  let map = buildMap();
  let players: Player[] = [];
  let corrupt = 0, turn = 0, phase: 'setup' | 'roll' | 'main' | 'corrupt' | 'over' = 'setup', setupStep = 0, mode: '' | 'route' | 'outpost' | 'kg' = '';
  let lastRoll: [number, number] | null = null, log: string[] = [], setupVert = -1, rolledSeven = false;
  const SETUP_ORDER = [0, 1, 2, 2, 1, 0];

  const say = (t: string) => { log.unshift(t); log = log.slice(0, 8); };
  const points = (i: number) => players[i].outposts + players[i].kgs * 2 + players[i].favor;
  const pips = (v: number) => map.verts[v].hexes.reduce((s, h) => s + (map.hexes[h].num ? PIPS[map.hexes[h].num] : 0), 0);

  function newGame() {
    map = buildMap();
    players = [
      { name: 'You', color: '#f2cd6a', hand: emptyHand(), squads: 0, favor: 0, ai: false, routes: 0, outposts: 0, kgs: 0 },
      { name: 'Overseer Hessonite', color: '#ff7a3c', hand: emptyHand(), squads: 0, favor: 0, ai: true, routes: 0, outposts: 0, kgs: 0 },
      { name: 'Overseer Lapis', color: '#4aa3ff', hand: emptyHand(), squads: 0, favor: 0, ai: true, routes: 0, outposts: 0, kgs: 0 },
    ];
    corrupt = map.hexes.findIndex((h) => h.res === 'spent');
    turn = 0; phase = 'setup'; setupStep = 0; mode = 'outpost'; setupVert = -1; lastRoll = null; log = []; rolledSeven = false;
    say('Each Overseer places two outposts and two warp routes to start. You go first.');
    render(); ui.say('Place your first outpost. Tap a glowing corner.');
  }

  // ---------- Rules ----------
  const freeSpot = (v: number) => map.verts[v].owner < 0 && map.verts[v].nbrs.every((n) => map.verts[n].owner < 0);
  const touchesRoute = (v: number, p: number) => map.verts[v].edges.some((e) => map.edges[e].owner === p);
  function outpostSpots(p: number, setup = false) { return map.verts.map((_, i) => i).filter((v) => freeSpot(v) && (setup || touchesRoute(v, p))); }
  function routeSpots(p: number, from = -1) {
    return map.edges.map((_, i) => i).filter((e) => {
      const ed = map.edges[e]; if (ed.owner >= 0) return false;
      if (from >= 0) return ed.a === from || ed.b === from;
      return [ed.a, ed.b].some((v) => map.verts[v].owner === p || (map.verts[v].owner < 0 && touchesRoute(v, p)));
    });
  }
  const kgSpots = (p: number) => map.verts.map((_, i) => i).filter((v) => map.verts[v].owner === p && !map.verts[v].kg);

  function produce(n: number) {
    const got: string[] = [];
    map.hexes.forEach((h, hi) => {
      if (h.num !== n || hi === corrupt || h.res === 'spent') return;
      for (const v of h.verts) { const o = map.verts[v].owner; if (o >= 0) { const k = map.verts[v].kg ? 2 : 1; players[o].hand[h.res as Res] += k; got.push(`${players[o].name === 'You' ? 'You' : players[o].name.replace('Overseer ', '')} +${k} ${RES_NAME[h.res as Res]}`); } }
    });
    return got;
  }
  function discardHalf() {
    for (const p of players) {
      const n = handSize(p.hand); if (n <= 7) continue;
      let drop = Math.floor(n / 2);
      while (drop-- > 0) { const r = RES.reduce((a, b) => (p.hand[b] > p.hand[a] ? b : a)); p.hand[r]--; }
      say(`${p.name} had too many cards and lost half.`);
    }
  }
  function steal(thief: number, hex: number) {
    const victims = [...new Set(map.hexes[hex].verts.map((v) => map.verts[v].owner).filter((o) => o >= 0 && o !== thief && handSize(players[o].hand) > 0))];
    if (!victims.length) return;
    const v = victims.reduce((a, b) => (points(b) > points(a) ? b : a));
    const pool = RES.flatMap((r) => Array(players[v].hand[r]).fill(r) as Res[]);
    const r = pick(pool); players[v].hand[r]--; players[thief].hand[r]++;
    say(`${players[thief].name} took a ${RES_NAME[r]} card from ${players[v].name === 'You' ? 'you' : players[v].name}.`);
  }
  function checkWin(p: number) {
    if (points(p) < WIN) return false;
    phase = 'over'; mode = '';
    if (p === 0) { ui.say(`You reached ${WIN} points. Your charter is approved. You win!`); ui.end('win'); }
    else { ui.say(`${players[p].name} reached ${WIN} points first and wins the charter.`); ui.end('loss'); }
    render(); return true;
  }
  function build(p: number, kind: 'route' | 'outpost' | 'kg', at: number, free = false) {
    const pl = players[p];
    if (!free) pay(pl.hand, COST[kind]);
    if (kind === 'route') { map.edges[at].owner = p; pl.routes++; }
    if (kind === 'outpost') { map.verts[at].owner = p; pl.outposts++; }
    if (kind === 'kg') { map.verts[at].kg = true; pl.kgs++; pl.outposts--; }
  }
  function drawCard(p: number) {
    const pl = players[p]; pay(pl.hand, COST.card);
    if (Math.random() < 0.3) { pl.favor++; say(`${pl.name} drew a Court Favor card: a Diamond's Favor, worth 1 point.`); }
    else { pl.squads++; say(`${pl.name} drew a Court Favor card: a Quartz Squad.`); }
  }
  function useSquad(p: number, hex: number) {
    players[p].squads--; corrupt = hex; say(`${players[p].name} sent a Quartz Squad and moved the Corruption to a ${SECTOR[map.hexes[hex].res].name}.`); steal(p, hex);
  }

  // ---------- Computer players ----------
  function bestCorruptHex(p: number) {
    let best = -1, bv = -Infinity;
    map.hexes.forEach((h, i) => {
      if (i === corrupt) return;
      let v = 0;
      for (const vi of h.verts) { const o = map.verts[vi].owner; if (o === p) v -= 20; else if (o >= 0) v += (map.verts[vi].kg ? 2 : 1) * (1 + points(o) * 0.4) * (h.num ? PIPS[h.num] : 0); }
      if (v > bv) { bv = v; best = i; }
    });
    return best;
  }
  function spotValue(v: number, p: number) {
    const lvl = ui.level();
    if (lvl === 0) return Math.random() * 10;
    const kinds = new Set(map.verts[v].hexes.map((h) => map.hexes[h].res));
    const have = new Set(map.verts.flatMap((vx, i) => (vx.owner === p ? map.verts[i].hexes.map((h) => map.hexes[h].res) : [])));
    let s = pips(v) * 2 + kinds.size;
    if (lvl === 2) s += [...kinds].filter((k) => k !== 'spent' && !have.has(k)).length * 3;
    return s + Math.random() * (lvl === 1 ? 2 : 0.5);
  }
  function aiSetup(p: number) {
    const spots = outpostSpots(p, true);
    const v = spots.reduce((a, b) => (spotValue(b, p) > spotValue(a, p) ? b : a));
    build(p, 'outpost', v, true);
    if (setupStep >= 3) for (const h of map.verts[v].hexes) if (map.hexes[h].res !== 'spent') players[p].hand[map.hexes[h].res as Res]++;
    const es = routeSpots(p, v);
    // Point the route toward the best open corner nearby.
    const e = es.reduce((a, b) => { const far = (x: number) => { const ed = map.edges[x], o = ed.a === v ? ed.b : ed.a; return Math.max(0, ...map.verts[o].nbrs.filter(freeSpot).map((n) => pips(n))); }; return far(b) > far(a) ? b : a; });
    build(p, 'route', e, true);
    say(`${players[p].name} founded an outpost.`);
  }
  function aiTrade(p: number, want: Partial<Hand>) {
    if (ui.level() === 0) return false;
    const h = players[p].hand;
    const need = RES.find((r) => h[r] < (want[r] ?? 0)); if (!need) return false;
    const spare = RES.find((r) => h[r] - (want[r] ?? 0) >= 4); if (!spare) return false;
    h[spare] -= 4; h[need]++; say(`${players[p].name} traded 4 ${RES_NAME[spare]} for 1 ${RES_NAME[need]}.`); return true;
  }
  /** Find the first route step toward the best corner the Overseer could build on. */
  function routeToward(p: number): number {
    const own = new Set<number>(); map.verts.forEach((v, i) => { if (v.owner === p || touchesRoute(i, p)) own.add(i); });
    const prev = new Map<number, number>(), queue = [...own].filter((v) => map.verts[v].owner < 0 || map.verts[v].owner === p);
    queue.forEach((v) => prev.set(v, -1));
    let best = -1, bv = -Infinity;
    while (queue.length) {
      const v = queue.shift()!;
      if (!own.has(v) && freeSpot(v)) { const s = spotValue(v, p) - (stepsTo(prev, v)) * 1.5; if (s > bv) { bv = s; best = v; } }
      if (stepsTo(prev, v) > 4) continue;
      for (const e of map.verts[v].edges) {
        const ed = map.edges[e]; if (ed.owner >= 0 && ed.owner !== p) continue;
        const n = ed.a === v ? ed.b : ed.a;
        if (prev.has(n) || (map.verts[n].owner >= 0 && map.verts[n].owner !== p)) continue;
        prev.set(n, v); queue.push(n);
      }
    }
    if (best < 0) return -1;
    let v = best; while (prev.get(v)! >= 0 && !own.has(prev.get(v)!)) v = prev.get(v)!;
    const u = prev.get(v)!; if (u < 0) return -1;
    const e = map.verts[v].edges.find((x) => (map.edges[x].a === u || map.edges[x].b === u) && map.edges[x].owner < 0);
    return e ?? -1;
  }
  function stepsTo(prev: Map<number, number>, v: number) { let n = 0; while (prev.get(v)! >= 0) { v = prev.get(v)!; n++; } return n; }

  function aiTurn(p: number) {
    const pl = players[p];
    if (pl.squads && map.hexes[corrupt].verts.some((v) => map.verts[v].owner === p)) useSquad(p, bestCorruptHex(p));
    rollDice(p);
    if (phase === 'over') return;
    for (let guard = 0; guard < 12; guard++) {
      if (checkWin(p)) return;
      const kg = kgSpots(p);
      if (kg.length && pl.kgs < 4 && (can(pl.hand, COST.kg) || aiTrade(p, COST.kg) && can(pl.hand, COST.kg))) { const v = kg.reduce((a, b) => (pips(b) > pips(a) ? b : a)); build(p, 'kg', v); say(`${pl.name} raised a kindergarten.`); continue; }
      const os = outpostSpots(p);
      if (os.length && pl.outposts < 5 && (can(pl.hand, COST.outpost) || aiTrade(p, COST.outpost) && can(pl.hand, COST.outpost))) { const v = os.reduce((a, b) => (spotValue(b, p) > spotValue(a, p) ? b : a)); build(p, 'outpost', v); say(`${pl.name} founded an outpost.`); continue; }
      if (!os.length && pl.routes < 15 && (can(pl.hand, COST.route) || handSize(pl.hand) >= 6 && aiTrade(p, COST.route) && can(pl.hand, COST.route))) { const e = routeToward(p); if (e >= 0) { build(p, 'route', e); say(`${pl.name} laid a warp route.`); continue; } }
      if (can(pl.hand, COST.card) && (handSize(pl.hand) >= 6 || ui.level() === 2)) { drawCard(p); continue; }
      break;
    }
    checkWin(p);
  }

  // ---------- Turn flow ----------
  function rollDice(p: number) {
    const d: [number, number] = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    lastRoll = d; const n = d[0] + d[1];
    if (n === 7) {
      say(`${players[p].name} rolled a 7. The Corruption spreads.`);
      discardHalf(); rolledSeven = true;
      if (players[p].ai) { const h = bestCorruptHex(p); corrupt = h; say(`${players[p].name} moved the Corruption to a ${SECTOR[map.hexes[h].res].name}.`); steal(p, h); }
      else { phase = 'corrupt'; }
    } else {
      const got = produce(n);
      say(`${players[p].name} rolled ${n}. ${got.length ? got.join(', ') + '.' : 'Nothing was made.'}`);
    }
  }
  function nextTurn() {
    mode = ''; rolledSeven = false;
    const runAi = (p: number) => {
      if (phase === 'over') return;
      if (p > 2) { turn = 0; phase = 'roll'; render(); ui.say('Your turn. Roll the dice.'); return; }
      turn = p; render(); ui.say(`${players[p].name} is taking their turn…`);
      ui.think(() => { aiTurn(p); render(); if (phase !== 'over') runAi(p + 1); }, 750);
    };
    runAi(1);
  }
  function setupNext() {
    setupStep++;
    while (setupStep < SETUP_ORDER.length && players[SETUP_ORDER[setupStep]].ai) { aiSetup(SETUP_ORDER[setupStep]); setupStep++; }
    if (setupStep >= SETUP_ORDER.length) { phase = 'roll'; turn = 0; mode = ''; render(); ui.say('Setup is done. Your turn: roll the dice.'); return; }
    turn = 0; mode = 'outpost'; render(); ui.say('Place your second outpost. You start with one card from each sector it touches.');
  }

  // ---------- Drawing ----------
  function render() {
    const { hexes, verts, edges, S } = map;
    const xs = verts.map((v) => v.x), ys = verts.map((v) => v.y), pad = 26;
    const vb = `${Math.min(...xs) - pad} ${Math.min(...ys) - pad} ${Math.max(...xs) - Math.min(...xs) + pad * 2} ${Math.max(...ys) - Math.min(...ys) + pad * 2}`;
    const hexPts = (h: Hex) => h.verts.map((v) => `${verts[v].x.toFixed(1)},${verts[v].y.toFixed(1)}`).join(' ');
    let svg = `<svg class="co-map" viewBox="${vb}" role="img" aria-label="The sector map">`;
    // Deep space behind the sectors.
    svg += `<rect x="-400" y="-400" width="800" height="800" fill="#0b0d2a"/>`;
    hexes.forEach((h, i) => {
      const s = SECTOR[h.res];
      svg += `<polygon points="${hexPts(h)}" fill="${s.fill}" stroke="#0b0d2a" stroke-width="4"/>`;
      svg += `<polygon points="${h.verts.map((v) => `${(h.x + (verts[v].x - h.x) * 0.72).toFixed(1)},${(h.y + (verts[v].y - h.y) * 0.72).toFixed(1)}`).join(' ')}" fill="${s.dark}" opacity="0.35"/>`;
      svg += icon(h);
      if (h.num) {
        const red = h.num === 6 || h.num === 8;
        svg += `<circle cx="${h.x}" cy="${h.y + 6}" r="15" fill="#fff8e6" stroke="#0b0d2a" stroke-width="1.5"/><text x="${h.x}" y="${h.y + 11}" text-anchor="middle" font-size="15" font-weight="800" fill="${red ? '#c4302a' : '#2a1d08'}">${h.num}</text>`;
        const pp = PIPS[h.num]; for (let k = 0; k < pp; k++) svg += `<circle cx="${h.x - (pp - 1) * 2.4 + k * 4.8}" cy="${h.y + 16.5}" r="1.4" fill="${red ? '#c4302a' : '#2a1d08'}"/>`;
      }
      if (i === corrupt) svg += `<g class="co-corrupt"><circle cx="${h.x}" cy="${h.y - 14}" r="13" fill="#3a0f4a" stroke="#d07bff" stroke-width="2"/><path d="M${h.x - 6} ${h.y - 18} l4 6 l3 -8 l3 8 l3 -5" stroke="#d07bff" stroke-width="2" fill="none"/></g>`;
      if (phase === 'corrupt' && i !== corrupt) svg += `<polygon class="co-pick" data-hex="${i}" points="${hexPts(h)}" fill="rgba(208,123,255,0.18)" stroke="#d07bff" stroke-width="2"/>`;
    });
    edges.forEach((e, i) => { if (e.owner >= 0) svg += `<line x1="${verts[e.a].x}" y1="${verts[e.a].y}" x2="${verts[e.b].x}" y2="${verts[e.b].y}" stroke="#0b0d2a" stroke-width="9" stroke-linecap="round"/><line x1="${verts[e.a].x}" y1="${verts[e.a].y}" x2="${verts[e.b].x}" y2="${verts[e.b].y}" stroke="${players[e.owner].color}" stroke-width="5" stroke-linecap="round"/>`; void i; });
    verts.forEach((v) => { if (v.owner >= 0) svg += building(v.x, v.y, players[v.owner].color, v.kg); });
    // Places you can build right now.
    if (turn === 0 && mode) {
      if (mode === 'route') for (const e of phase === 'setup' ? routeSpots(0, setupVert) : routeSpots(0)) { const ed = edges[e]; svg += `<line class="co-pick" data-edge="${e}" x1="${verts[ed.a].x}" y1="${verts[ed.a].y}" x2="${verts[ed.b].x}" y2="${verts[ed.b].y}" stroke="#ffe7a3" stroke-width="10" stroke-linecap="round" opacity="0.55"/>`; }
      if (mode === 'outpost') for (const v of outpostSpots(0, phase === 'setup')) svg += `<circle class="co-pick" data-vert="${v}" cx="${verts[v].x}" cy="${verts[v].y}" r="9" fill="rgba(255,231,163,0.4)" stroke="#ffe7a3" stroke-width="2"/>`;
      if (mode === 'kg') for (const v of kgSpots(0)) svg += `<circle class="co-pick" data-vert="${v}" cx="${verts[v].x}" cy="${verts[v].y}" r="13" fill="rgba(255,231,163,0.3)" stroke="#ffe7a3" stroke-width="2"/>`;
    }
    svg += '</svg>';
    void S;
    ui.board.innerHTML = `<div class="co-wrap">${svg}</div>`;
    renderSide();
  }
  function icon(h: Hex) {
    const x = h.x, y = h.y - 20, c = '#ffffff';
    switch (h.res) {
      case 'metal': return `<g opacity="0.75"><rect x="${x - 9}" y="${y - 5}" width="18" height="9" rx="2" fill="${c}"/><rect x="${x - 5}" y="${y - 11}" width="10" height="6" fill="${c}"/></g>`;
      case 'stone': return `<g opacity="0.75"><path d="M${x - 11} ${y + 4} l6 -10 l5 4 l6 -6 l5 12z" fill="${c}"/></g>`;
      case 'crystal': return `<g opacity="0.8"><path d="M${x - 4} ${y + 5} l-4 -9 l4 -6 l4 6z M${x + 4} ${y + 5} l-2 -7 l3 -5 l3 5z" fill="${c}"/></g>`;
      case 'essence': return `<g opacity="0.8"><path d="M${x} ${y - 10} q8 9 0 15 q-8 -6 0 -15z" fill="${c}"/></g>`;
      case 'shards': return `<g opacity="0.8"><path d="M${x} ${y - 10} l7 7 l-7 8 l-7 -8z" fill="${c}"/></g>`;
      default: return `<g opacity="0.6"><path d="M${x - 9} ${y + 3} l5 -5 l4 4 l4 -7 l5 8" stroke="${c}" stroke-width="2" fill="none"/></g>`;
    }
  }
  function building(x: number, y: number, color: string, kg: boolean) {
    if (kg) return `<g><path d="M${x - 11} ${y + 8} v-10 l6 -6 l5 5 l5 -8 l6 9 v10z" fill="${color}" stroke="#0b0d2a" stroke-width="2"/><circle cx="${x + 1}" cy="${y + 3}" r="2.4" fill="#0b0d2a"/></g>`;
    return `<g><path d="M${x - 7} ${y + 6} v-7 l7 -7 l7 7 v7z" fill="${color}" stroke="#0b0d2a" stroke-width="2"/></g>`;
  }
  function renderSide() {
    const me = players[0];
    const canAct = phase === 'main' && turn === 0;
    const btn = (k: 'route' | 'outpost' | 'kg' | 'card', label: string) => `<button type="button" class="bg-btn ${mode === k ? 'on' : ''}" data-build="${k}" ${canAct && can(me.hand, COST[k]) ? '' : 'disabled'}><b>${label}</b><span>${COST_TEXT[k]}</span></button>`;
    const dice = lastRoll ? `<span class="co-die">${lastRoll[0]}</span><span class="co-die">${lastRoll[1]}</span>` : '';
    ui.side.innerHTML = `
      <div class="co-players">${players.map((p, i) => `<div class="co-pl ${i === turn && phase !== 'over' ? 'turn' : ''}" style="--pc:${p.color}"><b>${p.name}</b><span>${points(i)} / ${WIN} points</span><i>${i === 0 ? '' : `${handSize(p.hand)} cards · `}${p.squads} squads</i></div>`).join('')}</div>
      <h3>Your cards</h3>
      <ul class="co-hand">${RES.map((r) => `<li style="--rc:${SECTOR[r].fill}"><b>${me.hand[r]}</b>${RES_NAME[r]}</li>`).join('')}</ul>
      <div class="co-turn">${dice}
        ${phase === 'roll' && turn === 0 ? '<button type="button" class="bg-btn big" data-roll>Roll the dice</button>' : ''}
        ${phase === 'main' && turn === 0 ? '<button type="button" class="bg-btn big" data-end>End turn</button>' : ''}
      </div>
      ${phase === 'main' && turn === 0 ? `<h3>Build</h3><div class="co-builds">${btn('route', 'Warp Route')}${btn('outpost', 'Outpost (1 point)')}${btn('kg', 'Kindergarten (2 points)')}${btn('card', 'Court Favor card')}</div>
        ${me.squads ? '<button type="button" class="bg-btn" data-squad>Send a Quartz Squad (move the Corruption)</button>' : ''}
        <h3>Trade with the empire</h3><div class="co-trade">Give 4 <select data-give>${RES.map((r) => `<option value="${r}" ${me.hand[r] < 4 ? 'disabled' : ''}>${RES_NAME[r]}</option>`).join('')}</select> for 1 <select data-get>${RES.map((r) => `<option value="${r}">${RES_NAME[r]}</option>`).join('')}</select> <button type="button" class="bg-btn" data-trade ${RES.some((r) => me.hand[r] >= 4) ? '' : 'disabled'}>Trade</button></div>` : ''}
      <h3>What happened</h3><ol class="co-log">${log.map((l) => `<li>${l}</li>`).join('')}</ol>
      <details class="co-rules"><summary>How to play</summary><p>Every sector makes one resource. When the dice show a sector's number, each outpost on its corners gets 1 card and each kindergarten gets 2. Outposts must be at least two corners apart, and after setup they have to sit on one of your warp routes. A 7 brings the Corruption: anyone holding more than 7 cards loses half, and you move the Corruption to any sector to stop it producing and take a card from someone there. Court Favor cards are either a Diamond's Favor (1 point) or a Quartz Squad, which lets you move the Corruption on your turn. First to ${WIN} points wins.</p></details>`;
  }

  // ---------- Your input ----------
  ui.side.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-roll]') && phase === 'roll' && turn === 0) {
      rollDice(0);
      if (phase !== 'corrupt') phase = 'main';
      render(); ui.say(phase === 'corrupt' ? 'You rolled a 7. Tap a sector to move the Corruption there.' : 'Build, trade, or end your turn.');
      return;
    }
    if (t.closest('[data-end]') && phase === 'main' && turn === 0) { nextTurn(); return; }
    const b = t.closest<HTMLElement>('[data-build]');
    if (b && phase === 'main') {
      const k = b.dataset.build as 'route' | 'outpost' | 'kg' | 'card';
      if (k === 'card') { if (can(players[0].hand, COST.card)) { drawCard(0); if (!checkWin(0)) render(); } return; }
      mode = mode === k ? '' : k; render();
      ui.say(mode ? 'Tap a glowing spot on the map.' : 'Build, trade, or end your turn.');
      return;
    }
    if (t.closest('[data-squad]') && phase === 'main' && players[0].squads) { phase = 'corrupt'; mode = ''; render(); ui.say('Tap a sector to send the Quartz Squad and move the Corruption.'); squadMove = true; return; }
    if (t.closest('[data-trade]')) {
      const give = ui.side.querySelector<HTMLSelectElement>('[data-give]')!.value as Res, get = ui.side.querySelector<HTMLSelectElement>('[data-get]')!.value as Res;
      if (players[0].hand[give] >= 4 && give !== get) { players[0].hand[give] -= 4; players[0].hand[get]++; say(`You traded 4 ${RES_NAME[give]} for 1 ${RES_NAME[get]}.`); render(); }
    }
  });
  let squadMove = false;
  ui.board.addEventListener('click', (e) => {
    const t = (e.target as Element).closest<SVGElement>('.co-pick'); if (!t || turn !== 0) return;
    if (t.dataset.hex !== undefined && phase === 'corrupt') {
      const h = Number(t.dataset.hex);
      if (squadMove) { useSquad(0, h); squadMove = false; } else { corrupt = h; say(`You moved the Corruption to a ${SECTOR[map.hexes[h].res].name}.`); steal(0, h); }
      phase = 'main'; render(); ui.say('Build, trade, or end your turn.'); return;
    }
    if (t.dataset.vert !== undefined) {
      const v = Number(t.dataset.vert);
      if (phase === 'setup') {
        build(0, 'outpost', v, true); setupVert = v;
        if (setupStep >= 3) for (const h of map.verts[v].hexes) if (map.hexes[h].res !== 'spent') players[0].hand[map.hexes[h].res as Res]++;
        mode = 'route'; render(); ui.say('Now lay a warp route from it. Tap a glowing line.'); return;
      }
      if (mode === 'outpost') { build(0, 'outpost', v); say('You founded an outpost.'); }
      if (mode === 'kg') { build(0, 'kg', v); say('You raised a kindergarten.'); }
      mode = ''; if (!checkWin(0)) { render(); ui.say('Build, trade, or end your turn.'); }
      return;
    }
    if (t.dataset.edge !== undefined) {
      const ed = Number(t.dataset.edge);
      if (phase === 'setup') { build(0, 'route', ed, true); setupVert = -1; setupNext(); return; }
      build(0, 'route', ed); say('You laid a warp route.'); mode = ''; render(); ui.say('Build, trade, or end your turn.');
    }
  });
  ui.onNew(newGame);
  newGame();
  void rolledSeven;
}
