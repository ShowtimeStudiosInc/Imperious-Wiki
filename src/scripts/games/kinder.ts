// Kindergarten Simulator: an incremental game about running a Kindergarten.
//
// The loop:
//   Injectors grow gems out of the cliff. Gems make Essence every second. Every gem drains a little soil,
//   and when the soil runs out nothing more grows. Essence buys more injectors, research and tier unlocks.
//   Moving to a new planet resets the site and pays out Court Favor (layer 1). Favor gives a bonus to all
//   Essence and buys permanent Court Perks. Later, presenting your record to a Diamond trades all your Favor
//   for Diamond Seals (layer 2), which multiply everything and let you pick a Diamond patron.
//
// Saved in the browser under gx-sim2. An old gx-sim save is carried over once.

import { gemImg, store, unlock } from './common';
import { createWall } from './kinderWall';
import { buildSystems, planetsOf } from '../../lib/galaxy';

const $ = (id: string) => document.getElementById(id)!;

// ---------- Numbers ----------
const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
export function fmtBig(n: number): string {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmtBig(-n);
  if (n < 100) return (Math.floor(n * 10) / 10).toString();
  if (n < 1e4) return Math.floor(n).toLocaleString('en-US');
  const k = Math.floor(Math.log10(n) / 3);
  if (k < SUFFIX.length) return (n / Math.pow(1000, k)).toFixed(2) + SUFFIX[k];
  return n.toExponential(2).replace('+', '');
}
const fmt = fmtBig;
const time = (s: number) => s < 60 ? `${Math.ceil(s)}s` : s < 3600 ? `${Math.floor(s / 60)}m ${Math.floor(s % 60)}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;

// ---------- Gems ----------
type GemDef = { slug: string; name: string; tier: number; rate: number; weight: number; soldier?: boolean };
const GEMS: GemDef[] = [
  { slug: 'pebbles', name: 'Pebbles', tier: 0, rate: 0.3, weight: 5 },
  { slug: 'ruby', name: 'Ruby', tier: 0, rate: 1, weight: 4, soldier: true },
  { slug: 'quartz', name: 'Quartz', tier: 0, rate: 1.5, weight: 3, soldier: true },
  { slug: 'lapis', name: 'Lapis Lazuli', tier: 1, rate: 3, weight: 3 },
  { slug: 'peridot-era-2a', name: 'Peridot', tier: 1, rate: 3.5, weight: 3 },
  { slug: 'nephrite', name: 'Nephrite', tier: 1, rate: 4, weight: 2 },
  { slug: 'bismuth', name: 'Bismuth', tier: 1, rate: 4.5, weight: 2 },
  { slug: 'topaz', name: 'Topaz', tier: 2, rate: 7, weight: 3, soldier: true },
  { slug: 'amethyst', name: 'Amethyst', tier: 2, rate: 7, weight: 3, soldier: true },
  { slug: 'jasper', name: 'Jasper', tier: 2, rate: 9, weight: 2, soldier: true },
  { slug: 'fluorite', name: 'Fluorite', tier: 2, rate: 10, weight: 1 },
  { slug: 'agate', name: 'Agate', tier: 3, rate: 16, weight: 3 },
  { slug: 'zircon', name: 'Zircon', tier: 3, rate: 18, weight: 2 },
  { slug: 'emerald', name: 'Emerald', tier: 3, rate: 26, weight: 1 },
  { slug: 'sapphire', name: 'Sapphire', tier: 4, rate: 45, weight: 2 },
  { slug: 'aquamarine', name: 'Aquamarine', tier: 4, rate: 55, weight: 2 },
  { slug: 'spinel', name: 'Spinel', tier: 4, rate: 40, weight: 2 },
  { slug: 'hessonite-era-1', name: 'Hessonite', tier: 5, rate: 140, weight: 2 },
  { slug: 'rutile', name: 'Rutile', tier: 5, rate: 120, weight: 2 },
];
const TIERS = [
  { name: 'Foot soldiers and Pebbles', cost: 0 },
  { name: 'Terraformers and builders', cost: 75 },
  { name: 'Guards and planners', cost: 900 },
  { name: 'Officers and lawyers', cost: 9000 },
  { name: 'Court elites', cost: 120000 },
  { name: 'High command', cost: 2.5e6 },
];
const MILESTONES = [10, 25, 50, 100, 200, 400];

// ---------- Research ----------
type Branch = 'inj' | 'work' | 'soil' | 'court';
type Up = { id: string; branch: Branch; name: string; text: string; cost: number; tier?: number; needs?: string };
const UPS: Up[] = [
  // Injector tech
  { id: 'inj1', branch: 'inj', name: 'Sharper drill bits', text: 'Gems grow 25% faster.', cost: 120 },
  { id: 'inj2', branch: 'inj', name: 'Pressure-fed injectors', text: 'Gems grow 25% faster.', cost: 1800, tier: 1, needs: 'inj1' },
  { id: 'inj3', branch: 'inj', name: 'Peridot calibration', text: 'Gems grow 50% faster.', cost: 30000, tier: 2, needs: 'inj2' },
  { id: 'inj4', branch: 'inj', name: 'Deep-core injectors', text: 'Gems grow 50% faster.', cost: 600000, tier: 4, needs: 'inj3' },
  { id: 'twin', branch: 'inj', name: 'Twin nozzles', text: 'Each injector has a 15% chance to grow two gems at once.', cost: 9000, tier: 1 },
  { id: 'twin2', branch: 'inj', name: 'Triple nozzles', text: 'The twin chance goes up to 30%.', cost: 450000, tier: 3, needs: 'twin' },
  { id: 'seed', branch: 'inj', name: 'Selective seeding', text: 'Your newest unlocked tier grows twice as often.', cost: 4000, tier: 1 },
  { id: 'cut1', branch: 'inj', name: 'Clean cuts', text: 'Perfect Cut chance goes from 4% to 8%.', cost: 12000, tier: 1 },
  { id: 'cut2', branch: 'inj', name: 'Mineral balancing', text: 'Half as many Defective gems.', cost: 7000, tier: 1 },
  { id: 'cut3', branch: 'inj', name: 'Diamond-grade cuts', text: 'Perfect Cuts make 3 times as much instead of 2.', cost: 200000, tier: 3, needs: 'cut1' },
  // Workforce
  { id: 'peb', branch: 'work', name: 'Pebble crews', text: 'Pebbles make 3 times as much.', cost: 150 },
  { id: 'ruby', branch: 'work', name: 'Ruby drill teams', text: 'Rubies make twice as much.', cost: 250 },
  { id: 'quartz', branch: 'work', name: 'Quartz work platoons', text: 'Quartzes make twice as much.', cost: 600 },
  { id: 'tech', branch: 'work', name: 'Tool belts', text: 'Lapis, Peridots, Nephrites and Bismuths make twice as much.', cost: 5000, tier: 1 },
  { id: 'guard', branch: 'work', name: 'Guard rotations', text: 'Topazes, Amethysts, Jaspers and Fluorites make twice as much.', cost: 40000, tier: 2 },
  { id: 'office', branch: 'work', name: 'Agate paperwork', text: 'Agates, Zircons and Emeralds make twice as much.', cost: 350000, tier: 3 },
  { id: 'elite', branch: 'work', name: 'Court standing', text: 'Sapphires, Aquamarines, Spinels, Hessonites and Rutiles make twice as much.', cost: 5e6, tier: 4 },
  { id: 'morale', branch: 'work', name: 'Crew morale', text: '+1% Essence for every 10 gems working.', cost: 25000, tier: 1 },
  { id: 'sarge', branch: 'work', name: 'Drill sergeants', text: '+0.5% Essence per soldier, and soldiers count double against corrupted nests.', cost: 15000, tier: 2 },
  { id: 'mile', branch: 'work', name: 'Service records', text: 'Gem milestones give x2 instead of x1.5.', cost: 900000, tier: 3 },
  // Soil
  { id: 'soil1', branch: 'soil', name: 'Mineral survey', text: '+60 soil.', cost: 300 },
  { id: 'soil2', branch: 'soil', name: 'Bismuth scaffolding', text: 'Gems drain 25% less soil.', cost: 6000, tier: 1 },
  { id: 'soil3', branch: 'soil', name: 'Deep canyon', text: '+150 soil.', cost: 60000, tier: 2, needs: 'soil1' },
  { id: 'water', branch: 'soil', name: 'Standing Lapis post', text: 'The soil grows back by 0.25 a second.', cost: 25000, tier: 1 },
  { id: 'soil4', branch: 'soil', name: 'Core tap', text: '+400 soil.', cost: 800000, tier: 3, needs: 'soil3' },
  { id: 'soil5', branch: 'soil', name: 'Recycled shards', text: 'Gems drain another 25% less soil.', cost: 2e6, tier: 4, needs: 'soil2' },
  // Court
  { id: 'agate', branch: 'court', name: 'Assign an Agate', text: '+25% Essence.', cost: 900 },
  { id: 'emerald', branch: 'court', name: 'Emerald oversight', text: '+50% Essence.', cost: 120000, tier: 3 },
  { id: 'drill1', branch: 'court', name: 'Hand drill', text: 'Each drill makes 5 seconds of Essence instead of 1.', cost: 200 },
  { id: 'drill2', branch: 'court', name: 'Power drill', text: 'Each drill also pushes every injector 1 second ahead.', cost: 6000, tier: 1, needs: 'drill1' },
  { id: 'auto', branch: 'court', name: 'Pebble helpers', text: 'The Pebbles drill for you once every 2 seconds.', cost: 45000, tier: 2 },
  { id: 'pearl', branch: 'court', name: 'Messenger Pearls', text: 'Wandering Pearls show up twice as often, and their gifts last longer.', cost: 80000, tier: 2 },
  { id: 'report', branch: 'court', name: 'Court reports', text: '+50% Court Favor when you move planets.', cost: 400000, tier: 3 },
];
const BRANCH_NAME: Record<Branch, string> = { inj: 'Injector Tech', work: 'Workforce', soil: 'Soil', court: 'Court' };

// ---------- Court Perks (bought with Court Favor, kept between planets) ----------
type Perk = { id: string; name: string; text: (l: number) => string; max: number; cost: (l: number) => number };
const PERKS: Perk[] = [
  { id: 'start', name: 'Head start', text: (l) => `Start each planet with ${l} extra injector${l === 1 ? '' : 's'}.`, max: 10, cost: (l) => l + 1 },
  { id: 'grow', name: 'Seasoned overseer', text: (l) => `Gems grow ${l * 10}% faster.`, max: 10, cost: (l) => 2 * (l + 1) },
  { id: 'rich', name: 'Rich claims', text: (l) => `+${l * 20}% soil on every planet.`, max: 10, cost: (l) => 2 * (l + 1) },
  { id: 'tier', name: 'Standing approval', text: (l) => l ? `Start each planet with ${l} tier${l === 1 ? '' : 's'} already unlocked.` : 'Start each planet with tiers already unlocked.', max: 5, cost: (l) => 4 * (l + 1) },
  { id: 'bank', name: 'Court allowance', text: (l) => `Start each planet with ${fmt(startEssence(l))} Essence.`, max: 8, cost: (l) => 3 * (l + 1) },
  { id: 'keep', name: 'Archived research', text: () => 'Keep your Injector Tech research when you move planets.', max: 1, cost: () => 25 },
  { id: 'autobuy', name: 'Standing orders', text: () => 'Injectors buy themselves whenever you can afford one.', max: 1, cost: () => 12 },
  { id: 'away', name: 'Night crew', text: (l) => `Your gems keep working for up to ${l + 1} hour${l ? 's' : ''} while you are away.`, max: 7, cost: (l) => 3 * (l + 1) },
];
const startEssence = (l: number) => (l ? 100 * Math.pow(10, l - 1) : 10);

// ---------- Diamond Seals ----------
type Patron = 'yellow' | 'blue' | 'white' | 'pink';
const PATRONS: Record<Patron, { name: string; color: string; text: string }> = {
  yellow: { name: 'Yellow Diamond', color: '#ffd84a', text: 'Essence x2.' },
  blue: { name: 'Blue Diamond', color: '#6fa8ff', text: 'Soil x2 and the soil grows back faster.' },
  white: { name: 'White Diamond', color: '#f2f0ff', text: 'Perfect Cuts twice as often, and Defective gems never come out.' },
  pink: { name: 'Pink Diamond', color: '#ff8fc7', text: 'Court Favor x2 when you move planets.' },
};
const SEAL_MIN = 60;

// ---------- Save ----------
type Count = { n: number; perfect: number; defective: number; off: number };
type Buff = { kind: 'frenzy' | 'rush'; until: number; mult: number };
type Sim = {
  v: 2;
  essence: number; planetEssence: number; injectors: number; tier: number; soil: number;
  ups: string[]; roster: Record<string, Count>; progress: number[]; nextEvent: number; nextPearl: number; log: string[];
  planet: { name: string; code: string; where: string };
  favor: number; favorSpent: number; perks: Record<string, number>; planetsDone: number;
  seals: number; patron: Patron | null; sealsDone: number;
  buffs: Buff[];
  stats: { essence: number; gems: number; drills: number; pearls: number; perfect: number; started: number; played: number };
  saved: number;
};
const freshPlanet = () => ({ name: 'Starter Rock', code: '0K1A-10B', where: 'A practice planet near Homeworld' });
function blank(): Sim {
  return {
    v: 2, essence: 10, planetEssence: 0, injectors: 1, tier: 0, soil: 150, ups: [], roster: {}, progress: [0],
    nextEvent: 60, nextPearl: 90, log: [], planet: freshPlanet(), favor: 0, favorSpent: 0, perks: {}, planetsDone: 0,
    seals: 0, patron: null, sealsDone: 0, buffs: [],
    stats: { essence: 0, gems: 0, drills: 0, pearls: 0, perfect: 0, started: Date.now(), played: 0 }, saved: Date.now(),
  };
}
function load(): Sim {
  const s = store.get<Sim | null>('sim2', null);
  if (s && s.v === 2) return { ...blank(), ...s, stats: { ...blank().stats, ...s.stats } };
  const old = store.get<any>('sim', null);
  const n = blank();
  if (old && typeof old === 'object') {
    // Carry an old save over: its Favor, planets, current site and gems.
    n.favor = old.favor ?? 0; n.planetsDone = old.planetsDone ?? 0;
    n.essence = old.essence ?? 10; n.planetEssence = old.planetEssence ?? 0;
    n.injectors = old.injectors ?? 1; n.tier = old.tier ?? 0; n.roster = old.roster ?? {};
    n.soil = old.soil ?? 150; n.planet = old.planet ?? freshPlanet();
    if (old.agate) n.ups.push('agate');
    n.progress = Array.from({ length: n.injectors }, () => 0);
    n.log = ['Your old Kindergarten was moved onto the new site plans. Everything you had came with it.'];
  }
  return n;
}

export function initKinder() {
  let sim = load();
  const has = (id: string) => sim.ups.includes(id);
  const perk = (id: string) => sim.perks[id] ?? 0;
  const favorFree = () => sim.favor - sim.favorSpent;

  // ---------- Formulas ----------
  const soilMax = () => (150 + (has('soil1') ? 60 : 0) + (has('soil3') ? 150 : 0) + (has('soil4') ? 400 : 0)) * (1 + perk('rich') * 0.2) * (sim.patron === 'blue' ? 2 : 1);
  const drain = (g: GemDef) => (1.2 + g.tier * 0.6) * (has('soil2') ? 0.75 : 1) * (has('soil5') ? 0.75 : 1);
  const regrow = () => (has('water') ? 0.25 : 0) * (sim.patron === 'blue' ? 3 : 1);
  const growSpeed = () => (1 + (has('inj1') ? 0.25 : 0) + (has('inj2') ? 0.25 : 0) + (has('inj3') ? 0.5 : 0) + (has('inj4') ? 0.5 : 0)) * (1 + perk('grow') * 0.1);
  const emergeTime = () => 10 / growSpeed();
  const twinChance = () => (has('twin2') ? 0.3 : has('twin') ? 0.15 : 0);
  const perfectChance = () => (has('cut1') ? 0.08 : 0.04) * (sim.patron === 'white' ? 2 : 1);
  const defectChance = () => (sim.patron === 'white' ? 0 : has('cut2') ? 0.035 : 0.07);
  const perfectMult = () => (has('cut3') ? 3 : 2);
  const typeMult = (g: GemDef) => {
    let m = 1;
    if (g.slug === 'pebbles' && has('peb')) m *= 3;
    if (g.slug === 'ruby' && has('ruby')) m *= 2;
    if (g.slug === 'quartz' && has('quartz')) m *= 2;
    if (g.tier === 1 && has('tech')) m *= 2;
    if (g.tier === 2 && has('guard')) m *= 2;
    if (g.tier === 3 && has('office')) m *= 2;
    if (g.tier >= 4 && has('elite')) m *= 2;
    const c = sim.roster[g.slug];
    if (c) m *= Math.pow(has('mile') ? 2 : 1.5, MILESTONES.filter((x) => c.n >= x).length);
    return m;
  };
  const gemRate = (g: GemDef, c: Count) => g.rate * typeMult(g) * ((c.n - c.perfect - c.defective) + c.perfect * perfectMult() + c.defective * 0.5);
  const totalGems = () => Object.values(sim.roster).reduce((s, c) => s + c.n, 0);
  const soldiers = () => GEMS.filter((g) => g.soldier).reduce((s, g) => s + (sim.roster[g.slug]?.n ?? 0), 0);
  const now = () => Date.now();
  const frenzy = () => sim.buffs.filter((b) => b.kind === 'frenzy' && b.until > now()).reduce((m, b) => m * b.mult, 1);
  const globalMult = () => {
    let m = 1 + sim.favor * 0.05;
    m *= 1 + sim.seals * 0.5;
    if (sim.patron === 'yellow') m *= 2;
    if (has('agate')) m *= 1.25;
    if (has('emerald')) m *= 1.5;
    if (has('morale')) m *= 1 + Math.floor(totalGems() / 10) * 0.01;
    if (has('sarge')) m *= 1 + soldiers() * 0.005;
    return m;
  };
  const baseRate = () => GEMS.reduce((s, g) => s + (sim.roster[g.slug] ? gemRate(g, sim.roster[g.slug]) : 0), 0) * globalMult();
  const rate = () => baseRate() * frenzy();
  const injCost = (k = sim.injectors) => 15 * Math.pow(1.17, k - 1);
  const injCostN = (n: number) => { let t = 0; for (let i = 0; i < n; i++) t += injCost(sim.injectors + i); return t; };
  const injMax = () => { let n = 0, t = 0; while (n < 500 && t + injCost(sim.injectors + n) <= sim.essence) { t += injCost(sim.injectors + n); n++; } return n; };
  const lapisCost = () => Math.max(200, baseRate() * 45);
  const favorGain = () => Math.floor(Math.max(0, Math.sqrt(sim.planetEssence) / 8) * (has('report') ? 1.5 : 1) * (sim.patron === 'pink' ? 2 : 1));
  const sealGain = () => Math.floor(Math.sqrt(sim.favor / 15));
  const drillValue = () => Math.max(1, baseRate() * (has('drill1') ? 5 : 1));
  const pearlEvery = () => (has('pearl') ? 0.5 : 1);
  const awayCap = () => 3600 * (perk('away') + 1);

  function log(msg: string) { sim.log.unshift(msg); sim.log = sim.log.slice(0, 14); }
  function earn(x: number) { sim.essence += x; sim.planetEssence += x; sim.stats.essence += x; }

  // ---------- Growing ----------
  let wall: ReturnType<typeof createWall> | null = null;
  function emerge(slot = -1) {
    const pool = GEMS.filter((g) => g.tier <= sim.tier);
    const w = (g: GemDef) => g.weight * (g.tier === sim.tier && sim.tier > 0 ? (has('seed') ? 3 : 1.5) : 1);
    const total = pool.reduce((s, g) => s + w(g), 0);
    let x = Math.random() * total, gem = pool[0];
    for (const g of pool) { x -= w(g); if (x <= 0) { gem = g; break; } }
    const c = (sim.roster[gem.slug] ??= { n: 0, perfect: 0, defective: 0, off: 0 });
    const before = MILESTONES.filter((m) => c.n >= m).length;
    c.n++; sim.stats.gems++;
    const q = Math.random();
    let note = '';
    if (q < perfectChance()) { c.perfect++; sim.stats.perfect++; note = ' A Perfect Cut!'; }
    else if (q < perfectChance() + defectChance()) { c.defective++; note = ' Defective, but still willing to work.'; }
    else if (q < perfectChance() + defectChance() + 0.1) { c.off++; }
    wall?.reveal(slot, gem.slug, gem.name, note.includes('Perfect'), note.includes('Defective'));
    if (note || c.n === 1) log(`A ${gem.name} came out of the wall.${note}`);
    if (MILESTONES.filter((m) => c.n >= m).length > before) log(`${c.n} ${gem.name}s on site. Their output went up.`);
    unlock('sim-first'); if (note.includes('Perfect')) unlock('sim-perfect'); if (gem.slug === 'sapphire') unlock('sim-sapphire');
    if (gem.tier >= 5) unlock('sim-high');
    if (totalGems() >= 50) unlock('sim-50');
    sim.soil = Math.max(0, sim.soil - drain(gem));
    if (sim.soil === 0) log(`${sim.planet.name}'s soil is used up. Research more soil, call a Lapis squad, or move to a new planet.`);
  }
  function growAll(dt: number) {
    while (sim.progress.length < sim.injectors) sim.progress.push(0);
    if (sim.soil <= 0) return;
    const et = emergeTime();
    for (let i = 0; i < sim.progress.length && sim.soil > 0; i++) {
      sim.progress[i] += dt;
      let guard = 0;
      while (sim.progress[i] >= et && sim.soil > 0 && guard++ < 50) {
        sim.progress[i] -= et; emerge(i); if (Math.random() < twinChance() && sim.soil > 0) emerge(-1);
      }
    }
  }

  // ---------- Events ----------
  const EVENTS: Array<() => void> = [
    () => {
      const s = soldiers() * (has('sarge') ? 2 : 1);
      if (s >= 6) { const b = baseRate() * 30; earn(b); log(`A corrupted nest broke open in the lower canyon. Your soldiers cleared it and found ${fmt(b)} Essence in the rubble.`); }
      else {
        let gone = 0;
        for (const g of GEMS.filter((x) => x.tier === 0)) { const c = sim.roster[g.slug]; if (!c) continue; const k = Math.ceil(c.n * 0.15); c.n -= k; c.perfect = Math.min(c.perfect, c.n); c.defective = Math.min(c.defective, c.n - c.perfect); c.off = Math.min(c.off, c.n); gone += k; }
        log(`A corrupted nest broke open and you had too few soldiers to stop it. ${gone} gems were poofed and bubbled. Keep 6 or more soldiers on site.`);
      }
    },
    () => { const p = GEMS.reduce((s, g) => s + (sim.roster[g.slug]?.perfect ?? 0), 0);
      if (p >= 2) { const b = baseRate() * 60; earn(b); log(`A Diamond inspection came through. Your Perfect Cuts impressed them. +${fmt(b)} Essence.`); }
      else log('A Diamond inspection came through. Nothing stood out, and they left without a word.'); },
    () => { sim.soil = Math.min(soilMax(), sim.soil + 12); log('A Lapis squad passing through watered the canyon walls. +12 soil.'); },
    () => { sim.soil = Math.max(0, sim.soil - 10); log('A Quarry Worm tunneled under the site before the Crocoites could steer it off. -10 soil.'); },
    () => log('A flock of Crow-Finches nested on the injector tower and screamed at the overseer all day.'),
    () => { const b = Math.min(sim.essence * 0.1, baseRate() * 40); sim.essence -= b; log(`A Glass Moth swarm covered the work lights. Work slowed for a while. -${fmt(b)} Essence.`); },
    () => { sim.progress = sim.progress.map((p) => p + emergeTime() * 0.5); log('A Peridot tuned up the injectors overnight. Every injector jumped ahead.'); },
    () => { const b = baseRate() * 20; earn(b); log(`A Bismuth crew found an old vein of shards in the cliff. +${fmt(b)} Essence.`); },
  ];

  // ---------- Wandering Pearl ----------
  const pearlEl = $('k-pearl');
  let pearlUntil = 0;
  function showPearl() {
    pearlUntil = now() + 13000;
    pearlEl.hidden = false;
    pearlEl.style.left = `${8 + Math.random() * 74}%`;
    pearlEl.style.top = `${10 + Math.random() * 50}%`;
  }
  function catchPearl() {
    if (pearlEl.hidden) return;
    pearlEl.hidden = true; pearlUntil = 0; sim.stats.pearls++; unlock('sim-pearl');
    const long = has('pearl') ? 1.5 : 1;
    const r = Math.random();
    if (r < 0.4) { sim.buffs.push({ kind: 'frenzy', until: now() + 30000 * long, mult: 7 }); log('A Wandering Pearl brought word from the Court: everyone works seven times harder for a while.'); }
    else if (r < 0.7) { const b = Math.max(50, Math.min(sim.essence * 0.15, baseRate() * 900)) ; earn(b); log(`A Wandering Pearl delivered a Court grant of ${fmt(b)} Essence.`); }
    else if (r < 0.88) { sim.buffs.push({ kind: 'rush', until: now() + 20000 * long, mult: 4 }); log('A Wandering Pearl brought new injector parts. Gems grow four times faster for a while.'); }
    else { sim.soil = Math.min(soilMax(), sim.soil + soilMax() * 0.3); log('A Wandering Pearl dropped off a crate of mineral mix. +30% soil.'); }
    render(true);
  }
  pearlEl.addEventListener('click', catchPearl);

  // ---------- Tick ----------
  let autoT = 0;
  function tick(dt: number) {
    sim.buffs = sim.buffs.filter((b) => b.until > now());
    const rush = sim.buffs.filter((b) => b.kind === 'rush').reduce((m, b) => m * b.mult, 1);
    earn(rate() * dt);
    sim.stats.played += dt;
    if (sim.essence >= 1e6) unlock('sim-million');
    if (sim.essence >= 1e9) unlock('sim-billion');
    if (regrow() && sim.soil < soilMax()) sim.soil = Math.min(soilMax(), sim.soil + regrow() * dt);
    growAll(dt * rush);
    if (has('auto')) { autoT += dt; while (autoT >= 2) { autoT -= 2; drill(true); } }
    if (perk('autobuy') && sim.essence >= injCost()) buyInjectors(1, true);
    sim.nextEvent -= dt;
    if (sim.nextEvent <= 0 && totalGems() > 3) { EVENTS[Math.floor(Math.random() * EVENTS.length)](); sim.nextEvent = 50 + Math.random() * 50; }
    sim.nextPearl -= dt;
    if (sim.nextPearl <= 0 && pearlEl.hidden) { showPearl(); sim.nextPearl = (70 + Math.random() * 90) * pearlEvery(); }
    if (pearlUntil && now() > pearlUntil) { pearlEl.hidden = true; pearlUntil = 0; }
  }

  // ---------- Actions ----------
  function drill(auto = false) {
    earn(drillValue());
    if (has('drill2') && sim.soil > 0) growAll(1);
    if (!auto) { wall?.puff(); sim.stats.drills++; if (sim.stats.drills >= 500) unlock('sim-drill'); }
  }
  function buyInjectors(n: number, quiet = false) {
    if (n <= 0) return;
    const c = injCostN(n);
    if (c > sim.essence) return;
    sim.essence -= c; sim.injectors += n;
    if (!quiet) log(n === 1 ? `Injector #${sim.injectors} was planted in the cliff.` : `${n} new injectors were planted. You have ${sim.injectors}.`);
    if (sim.injectors >= 100) unlock('sim-100inj');
  }
  function buyUp(u: Up) {
    if (has(u.id) || sim.essence < u.cost) return;
    sim.essence -= u.cost; sim.ups.push(u.id); log(`Research done: ${u.name}.`);
    if (sim.ups.length >= 15) unlock('sim-research');
  }
  function buyPerk(p: Perk) {
    const l = perk(p.id); if (l >= p.max) return;
    const c = p.cost(l); if (favorFree() < c) return;
    sim.favorSpent += c; sim.perks[p.id] = l + 1; log(`Court Perk: ${p.name} is now level ${l + 1}.`);
    if (p.id === 'tier' && sim.tier < l + 1) sim.tier = l + 1;
  }

  let kinderPlanets: Array<{ name: string; code: string; where: string }> | null = null;
  function pickPlanet() {
    if (!kinderPlanets) {
      kinderPlanets = [];
      const systems = buildSystems().filter((s) => s.claimed && !s.pin && !s.swallowed);
      for (let i = 0; i < 400 && kinderPlanets.length < 60; i++) {
        const s = systems[Math.floor(Math.random() * systems.length)];
        for (const p of planetsOf(s)) if (p.use === 'Kindergarten') kinderPlanets.push({ name: s.name, code: p.designation, where: `Sector ${s.sector}` });
      }
    }
    return kinderPlanets[Math.floor(Math.random() * kinderPlanets.length)] ?? freshPlanet();
  }
  // Start a new site. Favor, perks, seals, patron and stats carry over.
  function newSite(planet = pickPlanet()) {
    const keepInj = perk('keep') ? sim.ups.filter((id) => UPS.find((u) => u.id === id)?.branch === 'inj') : [];
    sim.ups = keepInj;
    sim.essence = startEssence(perk('bank')); sim.planetEssence = 0;
    sim.injectors = 1 + perk('start'); sim.progress = Array.from({ length: sim.injectors }, () => 0);
    sim.tier = perk('tier'); sim.roster = {}; sim.buffs = [];
    sim.soil = soilMax(); sim.planet = planet; sim.nextEvent = 60;
  }
  function moveOn() {
    const earned = Math.max(1, favorGain());
    const old = sim.planet.name;
    sim.favor += earned; sim.planetsDone++;
    newSite();
    unlock('sim-planet'); if (sim.planetsDone >= 5) unlock('sim-planet5'); if (sim.planetsDone >= 25) unlock('sim-planet25');
    log(`You left ${old} behind and earned ${earned} Court Favor. Your new site is ${sim.planet.name} ${sim.planet.code}, in ${sim.planet.where}. It's on the Galaxy Map.`);
  }
  function seal(p: Patron) {
    const got = sealGain(); if (got < 1) return;
    sim.seals += got; sim.sealsDone++; sim.patron = p;
    sim.favor = 0; sim.favorSpent = 0; sim.perks = {}; sim.planetsDone = 0;
    newSite(freshPlanet());
    unlock('sim-seal');
    log(`You presented your record to the ${PATRONS[p].name}. You earned ${got} Diamond Seal${got === 1 ? '' : 's'}, and your Favor and Perks were reset. Back to a practice planet.`);
  }

  // ---------- Rendering ----------
  let view: 'site' | 'research' | 'court' | 'records' = 'site';
  let branch: Branch = 'inj';
  let buyN: 1 | 10 | 0 = 1;
  let armed: string | null = null; // two-click confirm for big actions
  const viewBtns = [...document.querySelectorAll<HTMLButtonElement>('[data-kview]')];
  const viewPanes = [...document.querySelectorAll<HTMLElement>('[data-kpane]')];

  const invEl = $('k-inv'), resEl = $('k-research'), rosterEl = $('k-roster');
  const courtEl = $('k-court'), sealEl = $('k-seal'), recEl = $('k-records'), logEl = $('k-log'), buffEl = $('k-buffs');

  function siteButtons() {
    const n = buyN === 0 ? Math.max(1, injMax()) : buyN;
    const c = injCostN(n);
    const out: string[] = [];
    out.push(`<button type="button" data-k="inj" class="${c > sim.essence ? 'cant' : ''}"><b>Build ${n === 1 ? 'an injector' : n + ' injectors'}</b><span>You have ${sim.injectors}. Each grows a gem every ${emergeTime().toFixed(1)}s.</span><em>${fmt(c)}</em></button>`);
    const t = TIERS[sim.tier + 1];
    if (t) out.push(`<button type="button" data-k="tier" class="${t.cost > sim.essence ? 'cant' : ''}"><b>Unlock: ${t.name}</b><span>${GEMS.filter((g) => g.tier === sim.tier + 1).map((g) => g.name).join(', ')} start coming out of the walls.</span><em>${fmt(t.cost)}</em></button>`);
    out.push(`<button type="button" data-k="lapis" class="${lapisCost() > sim.essence || sim.soil >= soilMax() ? 'cant' : ''}"><b>Call a Lapis squad</b><span>Waters the canyon. +25% soil.</span><em>${fmt(lapisCost())}</em></button>`);
    const fg = Math.max(1, favorGain());
    const ready = sim.soil <= 0 || sim.planetEssence >= 5000;
    out.push(`<button type="button" data-k="move" class="move ${ready ? '' : 'cant'}"><b>${armed === 'move' ? 'Tap again to move' : 'Move to a new planet'}</b><span>${ready ? `Earn ${fg} Court Favor and start fresh somewhere new.` : `Make ${fmt(5000)} Essence here, or use up the soil, first.`}</span><em>+${fg} Favor</em></button>`);
    return out.join('');
  }

  function researchHtml() {
    const tabs = (Object.keys(BRANCH_NAME) as Branch[]).map((b) => {
      const open = UPS.filter((u) => u.branch === b && !has(u.id) && (u.tier ?? 0) <= sim.tier && (!u.needs || has(u.needs))).length;
      return `<button type="button" data-kbranch="${b}" class="${b === branch ? 'on' : ''}">${BRANCH_NAME[b]}${open ? ` <span>${open}</span>` : ''}</button>`;
    }).join('');
    const list = UPS.filter((u) => u.branch === branch);
    const avail = list.filter((u) => !has(u.id) && (u.tier ?? 0) <= sim.tier && (!u.needs || has(u.needs)));
    const locked = list.filter((u) => !has(u.id) && !avail.includes(u));
    const done = list.filter((u) => has(u.id));
    return `<div class="k-branches">${tabs}</div><div class="shop">`
      + avail.map((u) => `<button type="button" data-up="${u.id}" class="${u.cost > sim.essence ? 'cant' : ''}"><b>${u.name}</b><span>${u.text}</span><em>${fmt(u.cost)}</em></button>`).join('')
      + locked.map((u) => `<button type="button" class="locked" disabled><b>${u.name}</b><span>${(u.tier ?? 0) > sim.tier ? `Needs tier: ${TIERS[u.tier ?? 0].name}.` : `Needs ${UPS.find((x) => x.id === u.needs)?.name}.`}</span><em>${fmt(u.cost)}</em></button>`).join('')
      + (avail.length + locked.length === 0 ? '<p class="hint">Everything in this branch is done.</p>' : '')
      + `</div>${done.length ? `<p class="hint k-done">Done: ${done.map((u) => u.name).join(' · ')}</p>` : ''}`;
  }

  function rosterHtml() {
    const rows = GEMS.filter((g) => sim.roster[g.slug]?.n);
    if (!rows.length) return '<p class="hint">No gems yet. Your first injector is working on one.</p>';
    return rows.map((g) => {
      const c = sim.roster[g.slug];
      const next = MILESTONES.find((m) => c.n < m);
      const pct = next ? (c.n / next) * 100 : 100;
      return `<div class="gem"><img src="${gemImg(g.slug)}" alt="" loading="lazy" /><b>${g.name}</b><span>×${c.n}</span>
        <i>${c.perfect ? `${c.perfect} perfect · ` : ''}${c.defective ? `${c.defective} defective · ` : ''}${fmt(gemRate(g, c) * globalMult() * frenzy())}/s</i>
        <div class="k-mile" title="${next ? `Next boost at ${next}` : 'Every milestone reached'}"><div style="width:${pct}%"></div></div></div>`;
    }).join('');
  }

  function courtHtml() {
    return `<p class="k-favor"><b>${fmt(favorFree())}</b> Favor to spend · ${fmt(sim.favor)} earned in all, giving +${fmt(sim.favor * 5)}% Essence</p><div class="shop">`
      + PERKS.map((p) => {
        const l = perk(p.id), max = l >= p.max, c = p.cost(l);
        return `<button type="button" data-perk="${p.id}" class="${!max && c > favorFree() ? 'cant' : ''}" ${max ? 'disabled' : ''}><b>${p.name} <small>${l}/${p.max}</small></b><span>${p.text(max ? l : l + 1)}</span><em>${max ? 'Max' : c + ' Favor'}</em></button>`;
      }).join('') + '</div>';
  }

  function sealHtml() {
    const g = sealGain();
    const head = `<p>Present your record to a Diamond. Your Court Favor, Perks and planet all reset, and you earn Diamond Seals. Each Seal gives +50% to all Essence, for good. You also choose a Diamond to serve, and their bonus stays until you seal again.</p>
      <p class="k-favor">${sim.seals ? `<b>${sim.seals}</b> Seal${sim.seals === 1 ? '' : 's'} so far (+${sim.seals * 50}% Essence)${sim.patron ? ` · serving the ${PATRONS[sim.patron].name}` : ''}` : 'No Seals yet.'}</p>`;
    if (sim.favor < SEAL_MIN) return head + `<p class="hint">Earn ${SEAL_MIN} Court Favor in all before a Diamond will see you. You have ${fmt(sim.favor)}.</p>`;
    return head + `<p class="hint">Sealing now gives <b>${g}</b> Seal${g === 1 ? '' : 's'}.${armed?.startsWith('seal') ? ' Tap the same Diamond again to confirm.' : ''}</p><div class="k-patrons">`
      + (Object.keys(PATRONS) as Patron[]).map((p) => `<button type="button" data-seal="${p}" style="--pc:${PATRONS[p].color}" class="${armed === 'seal-' + p ? 'armed' : ''}"><i></i><b>${PATRONS[p].name}</b><span>${PATRONS[p].text}</span></button>`).join('') + '</div>';
  }

  function recordsHtml() {
    const s = sim.stats;
    const rows: Array<[string, string]> = [
      ['Essence made, all time', fmt(s.essence)], ['Gems grown', fmt(s.gems)], ['Perfect Cuts', fmt(s.perfect)],
      ['Times you drilled', fmt(s.drills)], ['Wandering Pearls caught', fmt(s.pearls)], ['Planets spent this run', fmt(sim.planetsDone)],
      ['Times sealed', fmt(sim.sealsDone)], ['Research done', `${sim.ups.length} of ${UPS.length}`], ['Time played', time(s.played)],
    ];
    return `<dl class="k-stats">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <p class="hint"><button type="button" class="link" data-k="wipe">${armed === 'wipe' ? 'Tap again to erase everything' : 'Start over from nothing'}</button></p>`;
  }

  let sig = '';
  function render(full = false) {
    $('k-ess').textContent = fmt(sim.essence);
    $('k-rate').textContent = `${fmt(rate())} / sec${frenzy() > 1 ? ` (x${frenzy()})` : ''}`;
    $('k-planet').textContent = sim.planet.name;
    $('k-planet-sub').textContent = `${sim.planet.code} · ${sim.planet.where}`;
    const sm = soilMax();
    ($('k-soil') as HTMLElement).style.width = `${(sim.soil / sm) * 100}%`;
    $('k-soil-txt').textContent = sim.soil > 0 ? `${Math.ceil(sim.soil)} of ${Math.round(sm)}${regrow() ? ` · +${regrow()}/s` : ''}` : 'Spent';
    $('k-favor').textContent = fmt(sim.favor);
    $('k-favor-sub').textContent = `+${fmt(sim.favor * 5)}% Essence${sim.seals ? ` · ${sim.seals} Seal${sim.seals === 1 ? '' : 's'}` : ''}`;
    $('k-drill-sub').textContent = `+${fmt(drillValue())} Essence${has('drill2') ? ' and 1s of growth' : ''}`;
    $('k-inj-note').textContent = `${sim.injectors} injector${sim.injectors === 1 ? '' : 's'}${sim.injectors > 10 ? ' (10 shown on the wall)' : ''} · ${totalGems()} gems working`;
    buffEl.innerHTML = sim.buffs.filter((b) => b.until > now()).map((b) => `<span class="k-buff ${b.kind}">${b.kind === 'frenzy' ? 'Court orders' : 'New parts'} x${b.mult} · ${time((b.until - now()) / 1000)}</span>`).join('');
    // Rebuild the button lists only when something they show has changed.
    const s2 = [view, branch, buyN, armed, sim.injectors, sim.tier, sim.ups.length, Math.floor(Math.log10(sim.essence + 1) * 20), favorFree(), sim.favor, JSON.stringify(sim.perks), sim.soil <= 0, sim.soil >= sm, totalGems(), sim.seals, sim.planetEssence >= 5000].join('|');
    if (full || s2 !== sig) {
      sig = s2;
      viewBtns.forEach((b) => b.classList.toggle('on', b.dataset.kview === view));
      viewPanes.forEach((p) => (p.hidden = p.dataset.kpane !== view));
      document.querySelectorAll<HTMLElement>('[data-kbuy]').forEach((b) => b.classList.toggle('on', Number(b.dataset.kbuy) === buyN));
      if (view === 'site') { invEl.innerHTML = siteButtons(); rosterEl.innerHTML = rosterHtml(); }
      if (view === 'research') resEl.innerHTML = researchHtml();
      if (view === 'court') { courtEl.innerHTML = courtHtml(); sealEl.innerHTML = sealHtml(); }
      if (view === 'records') recEl.innerHTML = recordsHtml();
      const openUps = UPS.filter((u) => !has(u.id) && (u.tier ?? 0) <= sim.tier && (!u.needs || has(u.needs)) && u.cost <= sim.essence).length;
      $('k-res-count').textContent = openUps ? String(openUps) : '';
      $('k-court-tab').hidden = sim.favor === 0 && sim.planetsDone === 0 && sim.seals === 0;
    } else if (view === 'site') {
      // Keep the "can I afford it" look fresh without rebuilding.
      invEl.querySelectorAll<HTMLElement>('[data-k="inj"]').forEach((b) => b.classList.toggle('cant', injCostN(buyN === 0 ? Math.max(1, injMax()) : buyN) > sim.essence));
    }
    logEl.innerHTML = sim.log.map((l) => `<li>${l}</li>`).join('');
  }

  // ---------- Input ----------
  const pane = document.querySelector<HTMLElement>('[data-pane="sim"]')!;
  pane.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const v = t.closest<HTMLElement>('[data-kview]'); if (v) { view = v.dataset.kview as typeof view; armed = null; return render(true); }
    const br = t.closest<HTMLElement>('[data-kbranch]'); if (br) { branch = br.dataset.kbranch as Branch; return render(true); }
    const bn = t.closest<HTMLElement>('[data-kbuy]'); if (bn) { buyN = Number(bn.dataset.kbuy) as typeof buyN; return render(true); }
    if (t.closest('#k-drill')) { drill(); const b = t.closest<HTMLElement>('#k-drill')!; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); return render(); }
    const up = t.closest<HTMLElement>('[data-up]'); if (up) { const u = UPS.find((x) => x.id === up.dataset.up); if (u) buyUp(u); save(); return render(true); }
    const pk = t.closest<HTMLElement>('[data-perk]'); if (pk) { const p = PERKS.find((x) => x.id === pk.dataset.perk); if (p) buyPerk(p); save(); return render(true); }
    const se = t.closest<HTMLElement>('[data-seal]'); if (se) { const p = se.dataset.seal as Patron; if (armed === 'seal-' + p) { armed = null; seal(p); save(); } else armed = 'seal-' + p; return render(true); }
    const k = t.closest<HTMLElement>('[data-k]'); if (!k) return;
    const id = k.dataset.k;
    if (id === 'inj') buyInjectors(buyN === 0 ? injMax() : buyN);
    if (id === 'tier') { const tr = TIERS[sim.tier + 1]; if (tr && sim.essence >= tr.cost) { sim.essence -= tr.cost; sim.tier++; log(`Court approval came in. ${tr.name} can now be grown here.`); } }
    if (id === 'lapis' && sim.essence >= lapisCost() && sim.soil < soilMax()) { sim.essence -= lapisCost(); sim.soil = Math.min(soilMax(), sim.soil + soilMax() * 0.25); log('A Lapis squad brought the soil back to life. +25% soil.'); }
    if (id === 'move') { if (!(sim.soil <= 0 || sim.planetEssence >= 5000)) return; if (armed === 'move') { armed = null; moveOn(); } else { armed = 'move'; setTimeout(() => { if (armed === 'move') { armed = null; render(true); } }, 4000); } }
    if (id === 'wipe') { if (armed === 'wipe') { armed = null; sim = blank(); log('A fresh start on a practice planet near Homeworld.'); } else armed = 'wipe'; }
    save(); render(true);
  });
  window.addEventListener('keydown', (e) => { if (e.key === ' ' && !pane.hidden && view === 'site' && document.activeElement === document.body) { e.preventDefault(); drill(); render(); } });

  function save() { sim.saved = Date.now(); store.set('sim2', sim); }

  // Offline progress, capped by the Night crew perk.
  { const away = Math.min(awayCap(), (Date.now() - (sim.saved || Date.now())) / 1000);
    if (away > 60 && totalGems()) {
      const got = baseRate() * away; earn(got);
      if (sim.soil > 0) growAll(Math.min(away, 600));
      log(`While you were away for ${time(away)}, your gems made ${fmt(got)} Essence.`);
    } }
  const TIER_COLORS = ['#7fe0c8', '#6fb8ff', '#b69cff', '#7fffb0', '#ff8fc7', '#ffd36b'];
  wall = createWall($('k-wall') as HTMLCanvasElement, () => ({
    injectors: sim.injectors, progress: sim.progress, emergeTime: emergeTime(),
    soil: sim.soil, soilMax: soilMax(), tierColor: TIER_COLORS[sim.tier] ?? '#7fe0c8',
  }), Math.min(30, totalGems()));
  if (!sim.log.length) log('Your first Kindergarten site is ready. One injector, one cliff, and a lot of soil. Tap Drill to get started.');
  render(true);
  let last = performance.now();
  setInterval(() => { const n = performance.now(); tick(Math.min(5, (n - last) / 1000)); last = n; render(); }, 200);
  setInterval(save, 5000);
  window.addEventListener('beforeunload', save);
}
