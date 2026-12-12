// The Galaxy Map's generator. Everything is made from fixed seeds, so every visitor sees the same
// systems, names and planets, and a link to a system always opens the same place.
// Planets are only worked out when a system is opened, so the map can hold many thousands of stars.

export type StarClass = 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M' | 'L' | 'T' | 'Y' | 'C' | 'S' | 'W' | 'D' | 'E' | 'P' | 'Q' | 'X' | 'R';

export interface Galaxy {
  id: string; name: string; code: string; x: number; y: number; r: number; arms: number; twist: number; count: number; tilt: number; half?: boolean; blurb: string; color: string;
  /** Outside Gempire territory, but charted on the map anyway. */
  foreign?: boolean; foreignAbout?: string;
  /** No central black hole (small dwarf galaxies). */
  noHole?: boolean;
}
export interface System { id: number; g: number; x: number; y: number; name: string; star: StarClass; planets: number; sector: string; claimed: boolean; foreign?: boolean; swallowed?: boolean; pin?: string; starColor?: string; starName?: string }
export interface Planet {
  name: string; designation: string; title: string; type: number; star: StarClass; order: number; size: number; moons: number;
  status: 'Colony' | 'Outpost' | 'Surveyed' | 'Abandoned' | 'Capital' | 'Protected' | 'Uncharted';
  use: string; about: string; feature?: string; population?: string; station?: string;
}

export const GALAXY_TYPES: string[] = [
  'Rocky planet', 'Gas giant', 'Ice giant', 'Dwarf planet', 'Exotic planet', 'Ocean world', 'Desert planet',
  'Forest planet', 'Ringed planet', 'Binary planet', 'Rogue planet', 'Substellar object', 'Hypothetical planet',
];

export const STAR_CLASSES: Record<StarClass, { name: string; color: string; weight: number }> = {
  O: { name: 'Blue hypergiant', color: '#8fb4ff', weight: 0.5 },
  B: { name: 'Blue-white supergiant', color: '#a9c6ff', weight: 2 },
  A: { name: 'Blue giant', color: '#c4d6ff', weight: 4 },
  F: { name: 'White giant', color: '#eef0ff', weight: 7 },
  G: { name: 'Yellow dwarf', color: '#ffe9a8', weight: 13 },
  K: { name: 'Orange dwarf', color: '#ffc27a', weight: 18 },
  M: { name: 'Red dwarf', color: '#ff8a66', weight: 28 },
  L: { name: 'Red subdwarf', color: '#e06a5a', weight: 5 },
  T: { name: 'Brown dwarf', color: '#b0745a', weight: 3 },
  Y: { name: 'Sub-brown dwarf', color: '#8a5c4c', weight: 1 },
  C: { name: 'Carbon star', color: '#ff6a4a', weight: 1.5 },
  S: { name: 'Cool giant with carbon bands', color: '#ff9a6a', weight: 1 },
  W: { name: 'Wolf-Rayet star', color: '#9fe6ff', weight: 0.6 },
  D: { name: 'White dwarf', color: '#f4f8ff', weight: 6 },
  E: { name: 'Exotic star (neutron star or black hole)', color: '#c79bff', weight: 0.6 },
  P: { name: 'Pulsar', color: '#7ff0ff', weight: 0.6 },
  Q: { name: 'Quark star', color: '#ff9bf0', weight: 0.2 },
  X: { name: 'Hypothetical star', color: '#ffffff', weight: 0.2 },
  R: { name: 'Rogue star', color: '#d8a0a0', weight: 0.3 },
};

export const SIZES = ['Small', 'Medium', 'Large'];

/** Center of the Milky Way, far from the Gempire on the same map. */
export const MILKY_WAY = { x: -3930000, y: 2991000 };

// World units are light years. Homeworld drifts in the gap between the three.
export const GALAXIES: Galaxy[] = [
  { id: 'albia', name: 'Albia', code: 'AB', x: -64000, y: 6000, r: 46000, arms: 4, twist: 3.4, count: 7000, tilt: 0.4, color: '#b69cff',
    blurb: 'The oldest Gempire galaxy and the most settled. Heliodor and Sector Blue-7 are here.' },
  { id: 'canopus', name: 'Canopus Reach', code: 'CR', x: 62000, y: -22000, r: 42000, arms: 3, twist: 3.9, count: 6000, tilt: 2.1, color: '#f2cd6a',
    blurb: 'Named by the first survey teams. Theta ran its colonies and its first desert Kindergarten.' },
  { id: 'pallas', name: 'Pallas', code: 'PL', x: 4000, y: 78000, r: 38000, arms: 2, twist: 4.4, count: 5200, tilt: 4.0, half: true, color: '#7fe0c8',
    blurb: 'The Gempire holds the half that faces Homeworld. The far half has not been claimed.' },
  // Far away, several superclusters off. Added to the end so the Gempire's system ids never move.
  { id: 'milky-way', name: 'Milky Way', code: 'MW', x: MILKY_WAY.x, y: MILKY_WAY.y, r: 52000, arms: 4, twist: 4.6, count: 9000, tilt: 1.2, color: '#9fc4ff', foreign: true,
    foreignAbout: 'Never charted by the Gempire or the United Frontier.',
    blurb: 'A barred spiral galaxy several superclusters from the Gempire. Earth is here, about 26,000 light years from the center. Neither the Gempire nor the United Frontier has ever found it.' },
  { id: 'sagittarius-dwarf', name: 'Sagittarius Dwarf Galaxy', code: 'SD', x: MILKY_WAY.x - 70000, y: MILKY_WAY.y + 9000, r: 9000, arms: 0, twist: 0, count: 700, tilt: 0.6, color: '#ffd59b', foreign: true, noHole: true,
    foreignAbout: 'Outside Gempire territory. Seen from Sagittarius Dwarf Station, but never settled.',
    blurb: 'A small galaxy circling the Milky Way. The Era 0 Hematites keep their news station here, the farthest post the empire has.' },
];

export const HOMEWORLD = { x: 2000, y: 9000 };
/** Light years around each galaxy's central black hole where no system survives. */
export const BLACK_HOLE_REACH = 1400;

// Small, fast, seedable random numbers.
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pickWeighted<T extends string | number>(r: () => number, table: Array<[T, number]>): T {
  const total = table.reduce((s, [, w]) => s + w, 0);
  let x = r() * total;
  for (const [k, w] of table) { x -= w; if (x <= 0) return k; }
  return table[table.length - 1][0];
}
const pick = <T,>(r: () => number, list: T[]): T => list[Math.floor(r() * list.length)];
const gauss = (r: () => number) => (r() + r() + r() - 1.5) / 1.5;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const START = ['Ka', 'Ve', 'Or', 'Ta', 'Mi', 'Sel', 'Dor', 'Ar', 'Bel', 'Cor', 'Es', 'Fen', 'Gal', 'Hal', 'Ir', 'Jor', 'Kel', 'Lun', 'Mar', 'Nor',
  'Pel', 'Quin', 'Ras', 'Sol', 'Tor', 'Ul', 'Var', 'Wen', 'Yar', 'Zel', 'Ost', 'Brin', 'Cass', 'Del', 'Eri', 'Hes', 'Ith', 'Lor', 'Mev', 'Nim',
  'Ophe', 'Pra', 'Rho', 'Syl', 'Thal', 'Vey', 'Aur', 'Cal', 'Dra', 'Ely', 'Gor', 'Kai', 'Lys', 'Myr', 'Nes', 'Pyr', 'Sar', 'Tem', 'Ves', 'Zor'];
const MID = ['a', 'e', 'i', 'o', 'ri', 'la', 'ne', 'sa', 'to', 'va', 'ra', 'lo', 'mi', 'de', '', '', '', 'u', 'an', 'el'];
const END = ['n', 'ra', 'th', 's', 've', 'dor', 'lis', 'mar', 'ne', 'sa', 'tis', 'vel', 'ion', 'ar', 'ek', 'os', 'ia', 'um', 'et', 'ine', 'ax', 'ole', 'is', 'en'];

function systemName(r: () => number, g: Galaxy): string {
  if (g.foreign) return `${g.code}-${String(10000 + Math.floor(r() * 90000))}`;
  if (r() < 0.22) return `${g.code}-${String(1000 + Math.floor(r() * 9000))}`;
  const name = pick(r, START) + pick(r, MID) + pick(r, END);
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

const SECTOR_COLORS = ['Blue', 'Red', 'Gold', 'Green', 'Violet', 'White', 'Gray', 'Amber', 'Teal', 'Rose', 'Black', 'Silver'];
export const SECTOR_SIZE = 9000;
export function sectorOf(x: number, y: number): string {
  const cx = Math.floor(x / SECTOR_SIZE), cy = Math.floor(y / SECTOR_SIZE);
  const h = Math.abs((cx * 73856093) ^ (cy * 19349663));
  if (cx === BLUE7.cx && cy === BLUE7.cy) return 'Blue-7';
  const name = `${SECTOR_COLORS[h % SECTOR_COLORS.length]}-${(Math.floor(h / 12) % 40) + 1}`;
  // Sector Blue-7 is a real place in the lore. Only its own cell gets the name.
  if (name === 'Blue-7') return 'Blue-47';
  return name;
}
const BLUE7 = { cx: -9, cy: -2 };

/** Builds every star on the map. Same result every time. */
export function buildSystems(): System[] {
  const out: System[] = [];
  const seen = new Set<string>();
  // The Gempire's own galaxies first, then its lore pins, then the far galaxies, so the ids of
  // systems that existed before the Milky Way was added never change.
  const make = (g: Galaxy, gi: number) => {
    const r = rng(9001 + gi * 7919);
    for (let i = 0; i < g.count; i++) {
      let x: number, y: number;
      if (!g.arms) {
        // A small round dwarf galaxy: stars thick in the middle, thinning out.
        const d = Math.pow(r(), 1.3) * g.r, a = r() * Math.PI * 2;
        x = Math.cos(a) * d; y = Math.sin(a) * d * 0.7;
      } else if (r() < 0.16) {
        // The core: a dense round bulge.
        const d = Math.pow(r(), 1.6) * g.r * 0.24, a = r() * Math.PI * 2;
        x = Math.cos(a) * d; y = Math.sin(a) * d * 0.85;
      } else {
        const arm = i % g.arms;
        const t = Math.pow(r(), 0.75);
        const d = (0.12 + t * 0.88) * g.r;
        const a = (arm / g.arms) * Math.PI * 2 + t * g.twist + gauss(r) * (0.32 - t * 0.12);
        const spread = g.r * 0.05 * (1 + t);
        x = Math.cos(a) * d + gauss(r) * spread; y = Math.sin(a) * d + gauss(r) * spread;
      }
      const c = Math.cos(g.tilt), s = Math.sin(g.tilt);
      const wx = g.x + x * c - y * s, wy = g.y + x * s + y * c;
      let claimed = !g.foreign;
      if (g.half) {
        // Claimed if it sits on the side facing Homeworld.
        const hx = HOMEWORLD.x - g.x, hy = HOMEWORLD.y - g.y;
        claimed = (wx - g.x) * hx + (wy - g.y) * hy > 0;
      }
      let name = systemName(r, g);
      for (let tries = 0; seen.has(name) && tries < 6; tries++) name = systemName(r, g);
      while (seen.has(name)) name += ' II';
      seen.add(name);
      const star = pickWeighted(r, Object.entries(STAR_CLASSES).map(([k, v]) => [k as StarClass, v.weight]));
      const planets = 1 + Math.floor(Math.pow(r(), 0.9) * 9);
      // Anything this close to the central black hole was swallowed long ago. It stays in the list so ids and names don't move.
      const swallowed = !g.noHole && Math.hypot(wx - g.x, wy - g.y) < BLACK_HOLE_REACH;
      out.push({ id: out.length, g: gi, x: Math.round(wx), y: Math.round(wy), name, star, planets, sector: sectorOf(wx, wy), claimed: claimed && !swallowed,
        ...(g.foreign && !swallowed ? { foreign: true } : {}), ...(swallowed ? { swallowed } : {}) });
    }
  };
  GALAXIES.forEach((g, gi) => { if (!g.foreign) make(g, gi); });
  addPins(out, seen);
  GALAXIES.forEach((g, gi) => { if (g.foreign) make(g, gi); });
  addFarPins(out, seen);
  return out;
}

// Places named in the lore.
function addPins(out: System[], seen: Set<string>) {
  const add = (s: Omit<System, 'id' | 'sector'> & { sector?: string }) => {
    seen.add(s.name);
    out.push({ ...s, id: out.length, sector: s.sector ?? sectorOf(s.x, s.y) });
  };
  add({ g: -1, x: HOMEWORLD.x, y: HOMEWORLD.y, name: 'Homeworld', star: 'R', planets: 1, claimed: true, pin: 'homeworld' });
  add({ g: 0, x: -52000, y: -2000, name: 'Heliodor', star: 'G', planets: 6, claimed: true, pin: 'heliodor' });
  add({ g: 0, x: BLUE7.cx * SECTOR_SIZE + 4500, y: BLUE7.cy * SECTOR_SIZE + 4200, name: 'Lazuli', star: 'K', planets: 5, claimed: true, sector: 'Blue-7', pin: 'blue7' });
  add({ g: 1, x: 58000, y: -18000, name: 'Solstice', star: 'G', planets: 6, claimed: true, sector: '315', pin: 'solstice' });
  add({ g: 0, x: -45000, y: 14000, name: 'Halcyon Reach', star: 'G', planets: 5, claimed: true, pin: 'halcyon' });
  add({ g: 2, x: 8000, y: 60000, name: 'Violet Crown', star: 'K', planets: 4, claimed: true, pin: 'violet-crown', starColor: '#b77bff', starName: 'Violet star, the only one known' });
  for (const n of NAMED) add({ g: n.g, x: n.x, y: n.y, name: n.system, star: n.star, planets: n.planets, claimed: !GALAXIES[n.g]?.foreign, ...(GALAXIES[n.g]?.foreign ? { foreign: true } : {}), pin: n.id });
}
function addFarPins(out: System[], seen: Set<string>) {
  const add = (s: Omit<System, 'id' | 'sector'>) => { seen.add(s.name); out.push({ ...s, id: out.length, sector: sectorOf(s.x, s.y) }); };
  // The Sun, about 26,000 light years out from the Milky Way's center, on the Orion Arm.
  add({ g: GALAXIES.findIndex((g) => g.id === 'milky-way'), x: MILKY_WAY.x + 21000, y: MILKY_WAY.y + 15000, name: 'Sol', star: 'G', planets: 8, claimed: false, foreign: true, pin: 'sol', starName: 'Yellow dwarf (the Sun)' });
}

/** Named places from the server's location channels, beyond the special ones above. */
type Named = { id: string; system: string; g: number; x: number; y: number; star: StarClass; planets: number; index: number; planet: Partial<Planet> & { code?: string } };
const NAMED: Named[] = [
  { id: 'ursa-major', system: 'Albia', g: 0, x: -50000, y: 22000, star: 'M', planets: 2, index: 0,
    planet: { name: 'Albia Station', code: 'Station', station: 'Space station', type: 3, size: 2, moons: 0, status: 'Capital', use: 'Court station',
      about: "Albia's main station, built around its Central Court Room, where court business for the galaxy is heard.", feature: 'The Central Court Room', population: 'Thousands of gems' } },
  { id: 'sagittarius-dwarf', system: 'Sagittarius Dwarf', g: 4, x: -4000000, y: 3000000, star: 'K', planets: 3, index: 1,
    planet: { name: 'Sagittarius Dwarf Station', code: 'Station', station: 'Space station', type: 3, size: 1, moons: 0, status: 'Colony', use: 'News station',
      about: "Home base of the Era 0 Hematites who anchor the empire's news, in a small galaxy circling the Milky Way, several superclusters away from the rest of the Gempire. It's farther out than any other post the empire keeps. The station is packed with broadcast rooms, and its Gem Cubbies give each gem a small space of their own.", feature: 'The Gem Cubbies', population: 'A few hundred gems' } },
  { id: 'canis-major', system: 'Pallas', g: 2, x: -6000, y: 64000, star: 'F', planets: 3, index: 2,
    planet: { name: 'Pallas Station', code: 'Station', station: 'Space station', type: 3, size: 2, moons: 0, status: 'Colony', use: 'Station',
      about: "Pallas's main station, run from its Station Core Room.", feature: 'The Station Core Room', population: 'Thousands of gems' } },
  { id: 'whirlpool', system: 'Canopus Reach', g: 1, x: 76000, y: -36000, star: 'A', planets: 4, index: 1,
    planet: { name: 'Canopus Reach Station', code: 'Station', station: 'Space station', type: 3, size: 1, moons: 0, status: 'Colony', use: 'Research station',
      about: "Canopus Reach's main station. Most of its work happens in the Central Lab.", feature: 'The Central Lab', population: 'A few hundred gems' } },
  { id: 'alpha-reef', system: 'Alpha', g: -1, x: -3500, y: 14500, star: 'G', planets: 2, index: 0,
    planet: { name: 'Alpha Reef', code: 'Reef', station: 'Reef', type: 5, size: 1, moons: 0, status: 'Colony', use: 'Reef',
      about: "One of the oldest Reefs, near Homeworld, where Pearls are made, raised and taught. New Pearls are grown in the Cultivation Pools.", feature: 'The Cultivation Pools', population: 'Hundreds of Pearls and their Nacre' } },
  { id: 'primera', system: 'Primera', g: 0, x: -82000, y: 2000, star: 'W', planets: 5, index: 2,
    planet: { name: 'Primera', code: '7W3T-012Z', type: 7, size: 0, moons: 12, status: 'Colony', use: 'Colony', about: 'A small forest world circling a Wolf-Rayet star, with twelve moons.' } },
  { id: '4546b', system: '4546B', g: 1, x: 50000, y: -4000, star: 'Y', planets: 4, index: 1,
    planet: { name: '4546B', code: '0Y2H-2Z', type: 0, size: 2, moons: 0, status: 'Colony', use: 'Colony', about: 'A large world around a dim sub-brown dwarf.' } },
  { id: 'sarnus', system: 'Sarnus', g: 2, x: 16000, y: 56000, star: 'B', planets: 5, index: 3,
    planet: { name: 'Sarnus', code: '4812B2Q-2J', type: 4, size: 2, moons: 0, status: 'Colony', use: 'Colony', about: 'An exotic world in the claimed half of Pallas.' } },
  { id: 'rung', system: 'Rừng', g: 0, x: -58000, y: 26000, star: 'G', planets: 6, index: 3,
    planet: { name: 'Rừng', code: '7G4L-24S', type: 7, size: 2, moons: 4, status: 'Colony', use: 'Colony', about: 'A large forest planet. Its name means forest.' } },
  { id: 'gamma-laporis', system: 'Gamma Laporis', g: 1, x: 82000, y: -12000, star: 'G', planets: 6, index: 4,
    planet: { name: 'Gamma Laporis', code: '455G-12XM', type: 4, size: 1, moons: 2, status: 'Colony', use: 'Colony', about: 'An exotic world in Canopus Reach.' } },
];

const TYPE_BY_ORBIT = (order: number, count: number): Array<[number, number]> => {
  const inner = order / count <= 0.4;
  const outer = order / count > 0.7;
  return [
    [0, inner ? 22 : 12], [1, outer ? 22 : 8], [2, outer ? 14 : 3], [3, outer ? 10 : 5], [4, inner ? 10 : 3], [5, inner ? 4 : 9],
    [6, inner ? 12 : 6], [7, inner ? 4 : 7], [8, outer ? 9 : 4], [9, 2], [10, 1], [11, outer ? 3 : 1], [12, 3],
  ];
};

const USES: Record<string, { types: number[]; about: string[] }> = {
  'Kindergarten': { types: [0, 4, 6, 7, 9], about: [
    'Gems are grown here. Injector crews of a few hundred work the canyon walls.',
    'A working Kindergarten. New Gems come out of the cliffs most seasons.',
    'Its injectors run day and night. A Peridot crew keeps them fed.'] },
  'Mining Colony': { types: [0, 3, 4, 6, 9], about: [
    'Ore is dug here and shipped to the shipyards.',
    'Deep mines run under the whole surface. Bismuths keep the tunnels from falling in.',
    'Metal and stone go out on cargo ships every week.'] },
  'Farm Colony': { types: [0, 5, 7], about: [
    'Aventurines grow food and plants here for trade across the sector.',
    'Wide fields cover most of the land. Blue Quartzes bring the water in.'] },
  'Gas Harvest': { types: [1, 2, 11], about: [
    'Ships skim gas from the upper clouds and turn it into fuel.',
    'A ring of harvest stations circles the planet. Nobody lands on it.'] },
  'Water Works': { types: [2, 5, 12], about: [
    'Water is drawn, cleaned and shipped to dry colonies.',
    'Ocean Jaspers and Blue Quartzes run the pumping stations.'] },
  'Shipyard': { types: [0, 1, 8, 9], about: [
    'Ships are built in orbit here, and the yards never stop.',
    'Docks hang above the planet. Most new warships in the sector start here.'] },
  'Garrison': { types: [0, 3, 6, 9, 10], about: [
    'A militia post guards the space lanes through this sector.',
    'Quartz soldiers are stationed here. Ships check in before they pass.'] },
  'Research Station': { types: [4, 9, 10, 11, 12], about: [
    'Gems study what makes this world strange. Most of the reports are sealed.',
    'A small team of Peridots and Zircons watches the planet and writes everything down.'] },
  'Trade Port': { types: [0, 5, 7, 8], about: [
    'Ships stop here to trade and refuel. The markets never close.',
    'A busy port. Cargo from three sectors changes hands here.'] },
  'Resort Colony': { types: [5, 7, 8], about: [
    'Gems come here on leave. The views are the main export.',
    'Warm beaches and long days. Gems with a Title like to rest here.'] },
  'Wildlife Reserve': { types: [5, 7], about: [
    'Native creatures live here, and the Gempire leaves them alone by order.',
    'A reserve. Landing needs a permit, and only Crocoites and Zebra Jaspers get many.'] },
};
const OUTPOSTS = [
  { use: 'Survey Outpost', about: 'A small crew maps the system and sends reports home.' },
  { use: 'Relay Station', about: 'Passes messages across the sector. Two or three Gems keep it running.' },
  { use: 'Warp Pad Hub', about: 'A ring of warp pads links this system to its neighbors.' },
];
const SURVEYED = [
  'Surveyed. No colony yet.', 'Marked for a Kindergarten, waiting for a crew.', 'Too hostile to settle for now.',
  'Native life is under study. Landing is limited.', 'Claimed on paper. Nobody has landed in a long time.',
];
const FEATURES = [
  'Rings of ice and dust', 'Storms that never end', 'Very long days', 'One side always faces the star',
  'Glowing crystal fields', 'Ruins left by a lost people', 'Old Gem ruins from the first Era', 'Huge canyons cut by wind',
  'Hot springs across the surface', 'A sky that turns green at night', 'Floating rocks held up by strange fields', 'Thick purple forests',
];

/** Works out one system's planets. Same result every time for the same system. */
export function planetsOf(sys: System): Planet[] {
  const r = rng(sys.id * 2654435761 + 17);
  const list: Planet[] = [];
  for (let order = 1; order <= sys.planets; order++) {
    let type = pickWeighted(r, TYPE_BY_ORBIT(order, sys.planets));
    if (sys.pin === 'homeworld') type = 10;
    const size = type === 1 || type === 2 ? 2 : type === 3 ? 0 : Math.floor(r() * 3);
    const moons = type === 1 ? 2 + Math.floor(r() * 8) : type === 2 ? 1 + Math.floor(r() * 6) : Math.floor(Math.pow(r(), 2) * 4);
    const l1 = pick(r, LETTERS.split('')), l2 = pick(r, LETTERS.split(''));
    const designation = `${type}${sys.star}${order}${l1}-${size}${moons}${l2}`;
    const roll = r();
    let status: Planet['status'] = 'Surveyed', use = 'Unsettled', about = pick(r, SURVEYED), population: string | undefined;
    const fits = Object.entries(USES).filter(([, u]) => u.types.includes(type));
    if (sys.claimed && roll < 0.36 && fits.length) {
      const [name, u] = pick(r, fits);
      status = 'Colony'; use = name; about = pick(r, u.about);
      population = `About ${(Math.round((200 + Math.pow(r(), 2.2) * 60000) / 100) * 100).toLocaleString('en-US')} gems`;
    } else if (sys.claimed && roll < 0.5) {
      const o = pick(r, OUTPOSTS); status = 'Outpost'; use = o.use; about = o.about;
    } else if (sys.claimed && roll < 0.56 && [0, 4, 6, 7].includes(type)) {
      status = 'Abandoned'; use = 'Spent Kindergarten'; about = 'Its soil was used up making Gems. Nothing grows here now, and the holes in the cliffs are empty.';
    }
    if (!sys.claimed) {
      const g = GALAXIES[sys.g];
      if (g?.foreign) { status = 'Uncharted'; use = 'Outside the Gempire'; about = g.foreignAbout ?? 'Outside Gempire territory.'; }
      else { status = 'Surveyed'; use = 'Unclaimed'; about = 'Outside Gempire territory. Only seen from a distance.'; }
      population = undefined;
    }
    const feature = r() < 0.3 ? pick(r, FEATURES) : undefined;
    list.push({ name: sys.name, designation, title: `${sys.name} ${designation}`, type, star: sys.star, order, size, moons, status, use, about, feature, population });
  }
  applyPinnedPlanets(sys, list);
  return list;
}

function applyPinnedPlanets(sys: System, list: Planet[]) {
  const set = (i: number, p: Partial<Planet> & { code?: string }) => {
    const old = list[i];
    const { code, ...rest } = p;
    const next = { ...old, ...rest };
    next.designation = code ?? `${next.type}${sys.star}${next.order}${old.designation.charAt(old.designation.indexOf('-') - 1)}-${next.size}${next.moons}${old.designation.slice(-1)}`;
    next.name = p.name ?? sys.name;
    if (code === '') next.designation = '';
    next.title = next.station || !next.designation ? next.name : `${next.name} ${next.designation}`;
    list[i] = next;
  };
  if (sys.pin === 'homeworld') {
    set(0, { name: 'Homeworld', type: 10, size: 2, moons: 0, status: 'Capital', use: 'Seat of the Gempire',
      about: 'A rogue planet with no sun, drifting between the galaxies. The city sits under a holographic sky. Past its edge is Sector Null, frozen and unlit, where the first Kindergartens were dug.',
      feature: 'No star. The only daylight is the sky the city makes.', population: 'The largest population in the empire' });
  }
  if (sys.pin === 'heliodor') {
    set(2, { name: 'Heliodor', code: '0G3K-17H', type: 0, size: 1, moons: 7, status: 'Capital', use: 'Central Spire and Kindergarten',
      about: 'Home of the Central Spire, one of the most important buildings in the empire, and of the Albian Kindergarten in the southern hemisphere. The ground here is charged, and gems who come out of it sometimes emerge able to generate Radiation and use it to power up their moves.',
      feature: 'The Central Spire', population: 'Millions of gems' });
  }
  if (sys.pin === 'sol') {
    const sol: Array<Partial<Planet>> = [
      { name: 'Mercury', type: 0, size: 0, moons: 0, about: 'A small, scorched rock closest to the Sun.' },
      { name: 'Venus', type: 6, size: 1, moons: 0, about: 'Wrapped in thick clouds, and hotter than anywhere else in the system.' },
      { name: 'Earth', type: 5, size: 1, moons: 1, use: 'Home of humans', population: 'About 5.8 billion humans',
        about: 'Home of humans, and the only world in the system with life on it. It is the 1990s there. Neither the Gempire nor the United Frontier has ever found it, and most people here have never heard of gems.',
        feature: 'Main Story Side-B takes place here' },
      { name: 'Mars', type: 6, size: 0, moons: 2, about: 'A cold red desert. The humans have sent a few small robots to look around.' },
      { name: 'Jupiter', type: 1, size: 2, moons: 95, about: 'The biggest planet in the system, with a storm bigger than Earth.' },
      { name: 'Saturn', type: 8, size: 2, moons: 146, about: 'A gas giant circled by wide rings of ice.' },
      { name: 'Uranus', type: 2, size: 2, moons: 28, about: 'An ice giant that spins on its side.' },
      { name: 'Neptune', type: 2, size: 2, moons: 16, about: 'The farthest planet from the Sun, with the fastest winds in the system.' },
    ];
    sol.forEach((p, i) => set(i, { status: 'Uncharted', use: 'Outside the Gempire', population: undefined, feature: undefined, ...p, code: '' }));
  }
  const named = NAMED.find((n) => n.id === sys.pin);
  if (named) set(named.index, named.planet);
  if (sys.pin === 'blue7') {
    set(1, { type: 0, size: 1, moons: 2, status: 'Protected', use: 'Home of a native people',
      about: 'The people here carved stone better than anyone, and kept a blue gemstone in their oldest temple. It was taken from them without real consent. The Gempire still pays them every year, as the first entry in Imperial law orders.',
      feature: 'The oldest temple, now empty at its center', population: undefined });
  }
  if (sys.pin === 'solstice') {
    set(3, { name: 'Solstice', code: '0G4G-22C', type: 0, size: 2, moons: 2, status: 'Capital', use: "Seat of Theta Gold's court",
      about: "A desert planet made almost entirely of canyons, and the heart of Theta Gold's operation in Canopus Reach. Theta turned the whole planet into Solstice Kindergarten in Era 1A, divided it into numbered sectors, and powered it with heat drawn up from deep underground. At its center is his seat, with labs, housing, offices and a throne room, where newly emerged gems are organized before being sent to their first colony.",
      feature: "Theta Gold's seat at the center of the planet", population: 'Millions of gems' });
  }
  if (sys.pin === 'halcyon') {
    set(3, { name: 'Halcyon Reach', code: '7G4K-12V', type: 7, size: 1, moons: 2, status: 'Colony', use: 'Court Saturn colony',
      about: 'A forest colony run by Saturn Light\'s court, best known for its Terraced Botanical Gardens.', feature: 'The Terraced Botanical Gardens', population: 'Tens of thousands of gems' });
  }
  if (sys.pin === 'violet-crown') {
    set(2, { name: 'Violet Crown', code: '8K3V-14B', type: 8, size: 1, moons: 4, status: 'Colony', use: 'Court Nightshade colony',
      about: "A ringed colony run by Nightshade Violet's court, circling the only violet star the empire has ever found. The whole sky there glows purple. The Obsidian Spire is the colony's admin citadel and Nightshade's local office, and Panopticon Relay Station Beta watches over everything from its own spire. Gems live in the Velvet Quartiles, get their supplies from Requisition Depot 4-C, and spend their time off in the Botanical Dome and along the Promenade.",
      feature: 'The Obsidian Spire, and a view of the rings from space', population: 'Tens of thousands of gems' });
  }
}

/** The text block used on the server for a planet. */
export function planetSheet(p: Planet, sys: System, galaxyName: string): string {
  return [
    `# **${p.title}**`,
    p.station ? `**Kind:** ${p.station}` : `**Galactic Class:** Type ${p.type} (${GALAXY_TYPES[p.type]})`,
    `**Home Star's Class:** Class ${p.star} (${starNameOf(sys)})`,
    `**Place in the System:** ${p.order} of ${sys.planets}`,
    `**Planet Size:** ${p.size} (${SIZES[p.size]})`,
    `**Moons:** ${p.moons}`,
    `**Location:** ${galaxyName}, Sector ${sys.sector}`,
    `**Status:** ${p.status} · ${p.use}`,
    p.population ? `**Population:** ${p.population}` : '',
    p.feature ? `**Notable:** ${p.feature}` : '',
    p.about,
  ].filter(Boolean).join('\n');
}

/** The name a lore marker shows on the map. */
export function pinLabel(sys: System): string {
  if (sys.pin === 'blue7') return `${sys.name} (Sector Blue-7)`;
  return NAMED.find((n) => n.id === sys.pin)?.planet.name ?? sys.name;
}

/** A system's star color and name, allowing for one-of-a-kind stars like Violet Crown's. */
export const starColorOf = (sys: System) => sys.starColor ?? STAR_CLASSES[sys.star].color;
export const starNameOf = (sys: System) => sys.starName ?? STAR_CLASSES[sys.star].name;
