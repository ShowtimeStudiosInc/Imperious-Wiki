/** Loads src/data/popularity.yml for the home page screen and the Diamond Approval Rating page. */
import { load } from 'js-yaml';
import fs from 'node:fs';
import { DIAMONDS } from './diamonds';
import { url } from './gems';

type Row = { slug: string; name?: string; score: number; previous?: number; votes?: number; groups?: Record<string, number> };
type News = { title: string; news?: string; link?: string; source?: string; weekly?: boolean; headline?: string; unrest?: number; unrest_text?: string; changes?: { who: string; change: number; text?: string }[] };
type Log = { date: string | Date; who: string; change: number; kind: 'event' | 'roll' | 'small' | 'medium' | 'big' | 'decree' | 'crisis' | 'arc' | 'ripple'; text: string };
type Alert = { level: string; date: string | Date; text: string; hooks: string[] };
type Crisis = { id: string; name: string; text: string; who: string[]; answered: string[]; answers?: string[]; opened: string | Date; weeks?: number };
type Story = { id: string; who: string; story: string[] };
const raw = load(fs.readFileSync('src/data/popularity.yml', 'utf8')) as {
  updated: string | Date; unrest?: number; alert?: Alert; issue?: { text: string; group?: string; date: string | Date }; crises?: Crisis[]; stories?: Story[]; earlier_news?: News[]; deity: Row[]; ruling: Row[]; regents: Row[]; log?: Log[];
};

const fmt = (d: string | Date) => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export interface Person { slug: string; name: string; short: string; href: string | null }
export interface Standing extends Person { score: number; change: number; votes: number | null; groups: { id: string; name: string; value: number }[] }

const people = new Map<string, Person>();
for (const d of [...raw.deity, ...raw.ruling]) {
  const page = DIAMONDS.find((x) => x.slug === d.slug);
  const name = page?.name ?? d.name ?? d.slug;
  people.set(d.slug, { slug: d.slug, name, short: name.replace(/ Diamond$/, ''), href: page ? url(`/diamonds/${d.slug}/`) : null });
}
for (const r of raw.regents) {
  const file = `src/data/regents/${r.slug}.json`;
  const name = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')).name as string) : (r.name ?? r.slug);
  people.set(r.slug, { slug: r.slug, name, short: name.replace(/^Grand Regent /, ''), href: fs.existsSync(file) ? url(`/regents/${r.slug}/`) : null });
}
/** Name and page for a Diamond or Regent slug from the boards. */
export const personFor = (slug: string) => people.get(slug) ?? null;

/** Gem groups, decree leanings, crises and arcs: src/data/events/dynamics.yml. */
const dyn = (fs.existsSync('src/data/events/dynamics.yml') ? load(fs.readFileSync('src/data/events/dynamics.yml', 'utf8')) : {}) as {
  groups?: { id: string; name: string; about: string; share: number }[]; decrees?: Record<string, Record<string, number>>;
  crises?: { id: string; answers: string[]; weekly_cost?: number[]; max_weeks?: number }[];
};
export const gemGroups = dyn.groups ?? [];
const groupName = (id: string) => gemGroups.find((g) => g.id === id)?.name ?? id;
const groupValues = (r: Row) => gemGroups.map((g) => ({ id: g.id, name: g.name, value: Math.max(1, Math.min(99, Math.round(r.score + (r.groups?.[g.id] ?? 0)))) }));
const rank = (rows: Row[]): Standing[] =>
  rows
    .map((r) => ({ ...people.get(r.slug)!, score: r.score, change: r.score - (r.previous ?? r.score), votes: r.votes ?? null, groups: groupValues(r) }))
    .sort((a, b) => b.score - a.score);

export const updated = fmt(raw.updated);

/** The Unrest alert, set when Unrest is Restless or Boiling. */
export const alert = raw.alert ?? null;

/** Player decrees: the types, and the ones waiting for the next weekly report. */
const decreeFile = (fs.existsSync('src/data/events/decrees.yml') ? load(fs.readFileSync('src/data/events/decrees.yml', 'utf8')) : {}) as {
  types?: { id: string; name: string; about: string; cooldown?: number }[]; pending?: { who: string; decree: string; note?: string }[];
};
export const decreeTypes = (decreeFile.types ?? []).map((t) => {
  const lean = dyn.decrees?.[t.id] ?? {};
  return { ...t, likes: Object.entries(lean).filter(([, v]) => v > 0).map(([g]) => groupName(g)), dislikes: Object.entries(lean).filter(([, v]) => v < 0).map(([g]) => groupName(g)) };
});
const decreeName = (id: string) => decreeTypes.find((t) => t.id === id)?.name ?? id;

/** Open crises, waiting on decrees. */
export const crises = (raw.crises ?? []).map((c) => {
  const def = dyn.crises?.find((d) => d.id === c.id);
  return {
    ...c,
    opened: fmt(c.opened),
    answerNames: (c.answers ?? def?.answers ?? []).map(decreeName),
    waiting: c.who.filter((s) => !c.answered.includes(s)).map((s) => people.get(s)).filter(Boolean) as Person[],
    done: c.answered.map((s) => people.get(s)).filter(Boolean) as Person[],
    weeksLeft: Math.max(0, (def?.max_weeks ?? 3) - (c.weeks ?? 0)),
  };
});
/** Story arcs still playing out. */
export const stories = (raw.stories ?? []).map((s) => ({ ...s, person: people.get(s.who) })).filter((s) => s.person);
/** What the latest weekly poll says gems care about most. */
export const issue = raw.issue ?? null;
export const pendingDecrees = (decreeFile.pending ?? [])
  .map((d) => ({ ...d, person: people.get(d.who), type: decreeTypes.find((t) => t.id === d.decree) }))
  .filter((d) => d.person && d.type);

/** Gempire-wide Unrest meter, 0 to 100. */
export const unrest = raw.unrest ?? null;
export const unrestLevel = (u: number) => (u >= 75 ? 'Boiling' : u >= 50 ? 'Restless' : u >= 25 ? 'Uneasy' : 'Calm');
export const kindLabel = (k: string) =>
  ({ decree: 'Decree', roll: 'Weekly roll', event: 'Event', small: 'Small event', medium: 'Medium event', big: 'Weekly headline', crisis: 'Crisis', arc: 'Ongoing story', ripple: 'Court news' } as Record<string, string>)[k] ?? 'Event';
export const groups = [
  { title: 'Deity Diamonds', rows: rank(raw.deity) },
  { title: 'Ruling Diamonds', rows: rank(raw.ruling) },
  { title: 'Grand Regents', rows: rank(raw.regents) },
];

/** The permanent timeline: Homeworld Times broadcasts and weekly headlines, newest first. Kept for good. */
export const earlierNews = [...(raw.earlier_news ?? [])].reverse().map((n) => ({
  ...n,
  changes: (n.changes ?? []).map((c) => ({ ...c, change: Number(c.change), person: people.get(c.who)! })),
}));

/** Log grouped by date, newest first. */
export const logByDate = (() => {
  const byDate = new Map<string, (Log & { person: Person })[]>();
  for (const l of raw.log ?? []) {
    const key = new Date(l.date).toISOString().slice(0, 10);
    if (!byDate.has(key)) byDate.set(key, []);
    byDate.get(key)!.push({ ...l, change: Number(l.change), person: people.get(l.who)! });
  }
  return [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([k, items]) => ({ date: fmt(k), items }));
})();

export const changeLabel = (n: number) => (n > 0 ? `▲ ${n}` : n < 0 ? `▼ ${-n}` : '–');
export const changeClass = (n: number) => (n > 0 ? 'up' : n < 0 ? 'down' : 'same');
export const votesLabel = (n: number | null) => (n == null ? '' : `${n.toLocaleString('en-US')} gems polled`);

/** Each figure's score over the last week, from the world events history, oldest first. */
const stateFile = 'src/data/events/state.json';
const hist = (fs.existsSync(stateFile) ? (JSON.parse(fs.readFileSync(stateFile, 'utf8')).history ?? []) : []) as { t: number; scores: Record<string, number> }[];
export const trend = (slug: string, now: number) => {
  const pts = hist.filter((h) => h.scores[slug] != null).map((h) => h.scores[slug]);
  return pts.length ? [...pts, now] : [now];
};

/** Court colors, used across the Approval Rating page. */
export const COURT_COLOR: Record<string, string> = {
  'alpha-black': '#bdb6d4', 'epsilon-blue': '#5b9dff', 'theta-gold': '#f2c14e', 'saturn-light': '#ff9a4d',
  'maroon-red': '#e0434f', 'nightshade-violet': '#a26cf0', 'bi-colored-kandy': '#ff7ac8',
};
const courtsMap = ((dyn as { courts?: Record<string, string[]> }).courts ?? {}) as Record<string, string[]>;
export const courtOf = (slug: string) => Object.entries(courtsMap).find(([, regs]) => regs.includes(slug))?.[0] ?? null;
export const colorFor = (slug: string) => COURT_COLOR[slug] ?? COURT_COLOR[courtOf(slug) ?? ''] ?? '#ff4fa3';

/** Diamonds with their Grand Regents tucked underneath, for the court cards. */
const regentRows = groups[2].rows;
export const courts = [groups[0], groups[1]].map((g) => ({
  title: g.title,
  rows: g.rows.map((d) => ({ ...d, color: colorFor(d.slug), regents: regentRows.filter((r) => (courtsMap[d.slug] ?? []).includes(r.slug)) })),
}));
export const regentBoard = regentRows.map((r) => ({ ...r, color: colorFor(r.slug), court: courtOf(r.slug) }));

/** A short ticker of the latest log lines. */
export const ticker = (raw.log ?? []).slice(0, 10).map((l) => ({ ...l, change: Number(l.change), person: people.get(l.who) })).filter((l) => l.person);

/** The biggest mover this week, up and down. */
const everyone = groups.flatMap((g) => g.rows);
export const topRiser = [...everyone].sort((a, b) => b.change - a.change)[0] ?? null;
export const topFaller = [...everyone].sort((a, b) => a.change - b.change)[0] ?? null;
