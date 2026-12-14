// Warp Runner levels. Each level is 14 tiles tall. Built with small helper calls instead of ASCII art,
// so ground, pits and platforms are easy to read and change.
//
// Tiles: # ground   = stone block   ? shard crate   B bubble crate   - thin ledge (jump up through it)
//        ^ spikes   ~ lava   o shard   * big shard   k checkpoint pad   G goal warp pad   P start
// Things: c Crystal Crab   s Crystal Shrimp   m Glass Moth   t Geode Tortoise   w Quarry Worm   f Ember Finch
//         M moving platform (side to side)   V moving platform (up and down)

export const ROWS = 14;
export type Theme = 'canyon' | 'outpost' | 'caves' | 'lava';
export interface LevelDef { name: string; place: string; theme: Theme; map: string[] }

class Build {
  g: string[][];
  constructor(public w: number) { this.g = Array.from({ length: ROWS }, () => Array(w).fill('.')); }
  set(x: number, y: number, ch: string) { if (x >= 0 && x < this.w && y >= 0 && y < ROWS) this.g[y][x] = ch; return this; }
  fill(x0: number, x1: number, top: number, ch = '#') { for (let x = x0; x < x1; x++) for (let y = top; y < ROWS; y++) this.set(x, y, ch); return this; }
  box(x0: number, x1: number, y0: number, y1: number, ch = '#') { for (let x = x0; x < x1; x++) for (let y = y0; y <= y1; y++) this.set(x, y, ch); return this; }
  row(x: number, y: number, s: string) { [...s].forEach((ch, i) => ch !== ' ' && this.set(x + i, y, ch)); return this; }
  done() { return this.g.map((r) => r.join('')); }
}

function canyon(): string[] {
  const b = new Build(150);
  b.fill(0, 22, 12).set(2, 11, 'P');
  b.row(6, 8, '?B?').row(10, 10, 'ooo').set(16, 11, 'c');
  b.row(22, 9, 'ooo');
  b.fill(25, 44, 12).set(31, 11, 'c').set(38, 11, 't');
  b.fill(44, 46, 11).fill(46, 48, 10).fill(48, 58, 9).row(50, 8, 'oo').set(53, 5, '*');
  b.row(58, 7, 'ooo');
  b.fill(61, 100, 12).row(64, 8, '? ? ?').set(67, 11, 'c').set(71, 11, 'c');
  b.set(76, 11, 'k').set(82, 11, 'w').row(86, 11, '^^').row(86, 8, 'ooo');
  b.set(94, 11, 's');
  b.set(101, 10, 'M').set(104, 6, '*');
  b.fill(108, 150, 12).row(112, 9, '----').row(117, 6, '----').row(117, 5, 'oooo').set(122, 3, '*');
  b.set(120, 11, 't').set(126, 11, 'c').row(133, 10, 'ooooo').set(142, 11, 'G');
  return b.done();
}

function outpost(): string[] {
  const b = new Build(152);
  b.fill(0, 20, 12).set(2, 11, 'P');
  b.row(7, 8, '=?=?=').set(14, 11, 's');
  b.row(20, 9, 'ooo');
  b.fill(23, 40, 12).fill(28, 30, 10, '=').set(33, 11, 's').set(36, 11, 's').row(32, 7, '--').set(33, 4, '*');
  b.set(41, 10, 'M').row(42, 7, 'ooo');
  b.fill(48, 70, 12).set(52, 11, 'w').set(59, 11, 'w').row(54, 8, '?B?').set(64, 11, 's').set(67, 11, 'k');
  b.fill(70, 72, 10, '=').fill(72, 74, 8, '=');
  b.row(76, 7, '---').row(81, 7, '---').set(79, 4, '*').row(76, 6, 'ooo').row(81, 6, 'ooo');
  b.fill(86, 108, 12).set(90, 11, 's').set(93, 11, 's').set(96, 11, 's').row(89, 8, 'ooooooo');
  b.row(100, 11, '^^^');
  b.set(104, 11, 'V');
  b.fill(107, 110, 6, '=').set(108, 3, '*');
  b.fill(110, 152, 12).set(115, 11, 'c').set(121, 11, 't').row(124, 8, '? ?').row(130, 10, 'oooo');
  b.set(134, 11, 'w').set(144, 11, 'G');
  return b.done();
}

function caves(): string[] {
  const b = new Build(152);
  b.box(0, 152, 0, 1);
  b.box(30, 37, 2, 6).box(60, 64, 2, 3).box(110, 116, 2, 4);
  b.fill(0, 18, 12).set(2, 11, 'P').set(12, 8, 'm').row(8, 9, 'ooo');
  b.fill(21, 40, 12).set(25, 11, '^').set(27, 7, 'm').set(34, 9, 'm').row(31, 10, 'ooooo').set(38, 8, 'B');
  b.fill(40, 42, 10).fill(44, 46, 9).fill(48, 50, 10).fill(52, 54, 8).set(47, 6, 'm').set(51, 4, '*');
  b.fill(54, 76, 12).set(56, 11, 'k').set(62, 11, 'w').row(66, 11, '^^').set(69, 8, 'm').row(65, 8, 'ooo');
  b.set(76, 11, 'V');
  b.fill(80, 95, 8).set(86, 5, 'm').row(84, 6, 'ooo');
  b.fill(95, 120, 12).set(100, 11, 'c').set(108, 11, 't').row(103, 8, '?=?=?');
  b.row(113, 7, '---').set(117, 5, '*');
  b.fill(120, 152, 12).row(122, 11, '^^^^').row(121, 8, '------').row(122, 7, 'oooo');
  b.set(130, 7, 'm').set(136, 9, 'm').set(144, 11, 'G');
  return b.done();
}

function lava(): string[] {
  const b = new Build(166);
  b.fill(0, 16, 12).set(2, 11, 'P');
  b.fill(16, 20, 12, '~').row(16, 9, 'ooo');
  b.fill(20, 34, 12).set(27, 6, 'f').row(24, 8, '?B?');
  b.fill(34, 42, 12, '~').set(35, 10, 'M').row(36, 7, 'ooo');
  b.fill(42, 60, 12).set(46, 11, 'w').set(52, 5, 'f').row(50, 9, 'ooo').set(55, 11, 't').set(58, 11, 'k');
  b.fill(60, 84, 12, '~');
  b.fill(63, 65, 10, '=').fill(67, 69, 9, '=').fill(71, 73, 10, '=').fill(75, 77, 8, '=').fill(79, 81, 10, '=');
  b.set(70, 4, 'f').set(76, 4, '*').row(67, 7, 'oo');
  b.fill(84, 105, 12).set(88, 11, 'c').set(94, 11, 'c').set(99, 6, 'f').row(91, 8, '? ? ?');
  b.fill(105, 125, 12, '~').fill(122, 124, 10, '=').set(106, 10, 'M').set(115, 9, 'M').set(113, 5, '*').row(118, 6, 'ooo');
  b.fill(125, 145, 12).set(130, 11, 'w').set(136, 11, 'w').set(140, 11, 's');
  b.row(137, 8, '---').set(138, 5, '*');
  b.fill(145, 166, 12).row(147, 10, 'ooooo').set(153, 6, 'f').set(158, 11, 'G');
  return b.done();
}

export const LEVELS: LevelDef[] = [
  { name: 'Kindergarten Canyon', place: 'Court Crimson territory', theme: 'canyon', map: canyon() },
  { name: 'The Empty Outpost', place: 'An abandoned colony', theme: 'outpost', map: outpost() },
  { name: 'Night-Side Caves', place: 'Under a dark planet', theme: 'caves', map: caves() },
  { name: 'The Lava Fields', place: 'A volcanic colony', theme: 'lava', map: lava() },
];
