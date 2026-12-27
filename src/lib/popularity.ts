/** Loads src/data/popularity.yml for the home page screen and the Diamond Approval Rating page. */
import { load } from 'js-yaml';
import fs from 'node:fs';
import { DIAMONDS } from './diamonds';
import { url } from './gems';

type Row = { slug: string; name?: string; score: number; previous?: number; votes?: number; groups?: Record<string, number> };
type News = { title: string; news?: string; link?: string; source?: string; weekly?: boolean; headline?: string; unrest?: number; unrest_text?: string; changes?: { who: string; change: number; text?: string }[] };
type Log = { date: string | Date; who: string; change: number; kind: 'event' | 'roll' | 'small' | 'medium' | 'big' | 'decree' | 'crisis' | 'arc' | 'ripple'; text: string; note?: string };
type Rivalry = { a: string; b: string; text: string; started: string | Date; a_start: number; b_start: number };
type Alert = { level: string; date: string | Date; text: string; hooks: string[] };
type Crisis = { id: string; name: string; text: string; who: string[]; answered: string[]; answers?: string[]; opened: string | Date; weeks?: number };
type Story = { id: string; who: string; story: string[] };
const raw = load(fs.readFileSync('src/data/popularity.yml', 'utf8')) as {
  updated: string | Date; unrest?: number; alert?: Alert; issue?: { text: string; group?: string; crisis?: string; date: string | Date; since?: string | Date }; rivalries?: Rivalry[]; crises?: Crisis[]; stories?: Story[]; earlier_news?: News[]; deity: Row[]; ruling: Row[]; regents: Row[]; log?: Log[];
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
  crises?: { id: string; answers: string[]; weekly_cost?: number[]; max_weeks?: number; answer?: number[]; ignored?: number[]; weekly_unrest?: number }[];
  keywords?: Record<string, string[]>; issue_quotes?: Record<string, { by: string; text: string }[]>;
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
  types?: { id: string; name: string; about: string; cooldown?: number; text?: string; bad_text?: string; follow_text?: string }[]; pending?: { who: string; decree: string; note?: string }[]; players?: Record<string, string[]>;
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
    cost: def?.weekly_cost ?? [-3, -1],
    reward: def?.answer ?? [3, 5],
    ignored: def?.ignored ?? [-5, -3],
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

/** A decree line, split into the in-world part and the player's own note. Older lines had the note glued on. */
const splitDecree = (l: Log): { text: string; note: string | null } => {
  if (l.kind !== 'decree') return { text: l.text, note: null };
  const m = l.text.match(/^Decree, ([^:]+): ([\s\S]*)$/);
  if (!m) return { text: l.text, note: l.note ?? null };
  const t = (decreeFile.types ?? []).find((x) => x.name === m[1]);
  // The script's short name can differ from the page's ("Theta" vs "Theta Gold"), so {short} matches any name.
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const tpl of [t?.text, t?.bad_text, t?.follow_text]) {
    if (!tpl) continue;
    const pat = new RegExp('^' + esc(tpl.replaceAll('{note}', '').trim()).replaceAll(esc('{short}'), '(.+?)'));
    const hit = m[2].match(pat);
    if (hit) return { text: `${m[1]}: ${hit[0]}`, note: l.note ?? (m[2].slice(hit[0].length).trim() || null) };
  }
  return { text: `${m[1]}: ${m[2]}`, note: l.note ?? null };
};

export interface Chip { who: string; person: Person; change: number }
export interface LogEvent { who: string; person: Person; change: number; kind: string; text: string; note: string | null; also: Chip[]; spill: Chip[]; whos: string[] }
const same = (p: Person, src?: string) => !!src && (p.short === src || p.short.split(' ')[0] === src);
const ALSO = /^Also part of (?:this week's headline|this): ([\s\S]*)$/;
/** One day's log lines folded into events: a headline lists everyone it hit, court news sits under the news that caused it, and the weekly roll is one row. */
const fold = (items: Log[]): LogEvent[] => {
  const out: LogEvent[] = [];
  let roll: LogEvent | null = null;
  for (const l of items) {
    const person = people.get(l.who);
    if (!person) continue;
    const chip = { who: l.who, person, change: Number(l.change) };
    if (l.kind === 'roll') {
      if (!roll) { roll = { who: '', person: { slug: '', name: 'Weekly poll', short: 'Weekly poll', href: null }, change: 0, kind: 'roll', text: '', note: null, also: [], spill: [], whos: [] }; out.push(roll); }
      roll.also.push(chip); roll.whos.push(l.who); continue;
    }
    const also = l.text.match(ALSO);
    if (also) {
      const host = out.find((e) => e.text === also[1]);
      if (host) { host.also.push(chip); host.whos.push(l.who); continue; }
    }
    if (l.kind === 'ripple') {
      const src = l.text.match(/^(.+?)'s news reached/)?.[1];
      const host = [...out].reverse().find((e) => e.kind !== 'roll' && (same(e.person, src) || e.also.some((c) => same(c.person, src))));
      if (host) { host.spill.push(chip); host.whos.push(l.who); continue; }
    }
    const { text, note } = splitDecree({ ...l, text: also ? also[1] : l.text });
    out.push({ who: l.who, person, change: chip.change, kind: l.kind, text, note, also: [], spill: [], whos: [l.who] });
  }
  for (const e of out) if (e.kind === 'roll') e.also.sort((a, b) => b.change - a.change);
  return out;
};

/** Log grouped by date and folded into events, newest first. */
export const logDays = (() => {
  const byDate = new Map<string, Log[]>();
  for (const l of raw.log ?? []) {
    const key = new Date(l.date).toISOString().slice(0, 10);
    if (!byDate.has(key)) byDate.set(key, []);
    byDate.get(key)!.push(l);
  }
  return [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([k, items]) => ({ key: k, date: fmt(k), events: fold(items) }));
})();
/** Everyone who shows up in the log, for the filter buttons. */
export const logPeople = [...new Set(logDays.flatMap((d) => d.events.flatMap((e) => e.whos)))].map((s) => people.get(s)!).filter(Boolean);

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
export const ticker = logDays.flatMap((d) => d.events).filter((e) => e.kind !== 'roll').slice(0, 10).map((e) => ({ ...e, change: e.change }));

/** The biggest mover this week, up and down. */
const everyone = groups.flatMap((g) => g.rows);
export const topRiser = [...everyone].sort((a, b) => b.change - a.change)[0] ?? null;
export const topFaller = [...everyone].sort((a, b) => a.change - b.change)[0] ?? null;

/** For each ruler, the latest news that explains their best and worst group, when the log has one. */
const kw = dyn.keywords ?? {};
const recentFor = (slug: string) => logDays.flatMap((d) => d.events).filter((e) => e.whos.includes(slug) && e.kind !== 'roll');
const changeOf = (e: LogEvent, slug: string) => (e.who === slug ? e.change : [...e.also, ...e.spill].find((c) => c.who === slug)?.change ?? 0);
const touches = (e: LogEvent, g: string, sign: number) => {
  if (e.kind === 'decree') {
    const id = (decreeFile.types ?? []).find((t) => e.text.startsWith(`${t.name}:`))?.id;
    const v = id ? dyn.decrees?.[id]?.[g] ?? 0 : 0;
    if (v) return Math.sign(v) === sign;
  }
  return (kw[g] ?? []).some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(e.text));
};
export const groupReasons = (s: Standing) => {
  const sorted = [...s.groups].sort((a, b) => b.value - a.value);
  const best = sorted[0], worst = sorted.at(-1);
  const find = (g: { id: string; name: string; value: number } | undefined, sign: number) => {
    if (!g || Math.abs(g.value - s.score) < 2) return null;
    const e = recentFor(s.slug).find((x) => Math.sign(changeOf(x, s.slug)) === sign && touches(x, g.id, sign));
    return e ? { group: g.name, text: e.text } : null;
  };
  return { best: find(best, 1), worst: find(worst, -1) };
};

/** The top issue: how long it has led the poll, who it hurts, and one gem's words about it. */
export const issueInfo = (() => {
  const i = raw.issue;
  if (!i) return null;
  const since = new Date(i.since ?? i.date).getTime();
  const weeks = Math.max(1, Math.floor((new Date(raw.updated).getTime() - since) / (7 * 864e5)) + 1);
  const crisis = (raw.crises ?? []).find((c) => c.id === i.crisis || c.name === i.text);
  let hurting: Person[] = [];
  if (crisis) hurting = crisis.who.filter((w) => !crisis.answered.includes(w)).map((w) => people.get(w)!).filter(Boolean);
  else if (i.group) hurting = [...groups[0].rows, ...groups[1].rows].map((r) => ({ r, v: r.groups.find((g) => g.id === i.group)?.value ?? r.score })).sort((a, b) => a.v - b.v).slice(0, 3).map((x) => people.get(x.r.slug)!);
  const key = crisis?.id ?? i.crisis ?? (i.group ?? (/S\.T\.O\.R\.M/.test(i.text) ? 'storm' : ''));
  const quotes = dyn.issue_quotes?.[key] ?? [];
  const wk = Math.floor(new Date(raw.updated).getTime() / (7 * 864e5));
  return { weeks, hurting, hurtLabel: crisis ? 'Still waiting on' : 'Hurting most', quote: quotes.length ? quotes[wk % quotes.length] : null };
})();

/** Feuds on the tracker, with how each side has done in the polls since it started. */
export const rivalries = (raw.rivalries ?? []).map((r) => {
  const now = new Map(everyone.map((e) => [e.slug, e.score]));
  const a = people.get(r.a), b = people.get(r.b);
  if (!a || !b) return null;
  const da = (now.get(r.a) ?? r.a_start) - r.a_start, db = (now.get(r.b) ?? r.b_start) - r.b_start;
  return { a, b, da, db, text: r.text, started: fmt(r.started), ahead: da === db ? null : da > db ? a : b, gap: Math.abs(da - db) };
}).filter(Boolean) as { a: Person; b: Person; da: number; db: number; text: string; started: string; ahead: Person | null; gap: number }[];

/** The latest weekly report, for the front page block. */
export const frontPage = (() => {
  const w = [...(raw.earlier_news ?? [])].reverse().find((n) => n.weekly);
  if (!w) return null;
  return { title: w.title, headline: w.headline ?? '', changes: (w.changes ?? []).map((c) => ({ who: c.who, person: people.get(c.who)!, change: Number(c.change), text: c.text ?? '' })).filter((c) => c.person) };
})();

/** Rulers with a player who haven't announced a decree for the next weekly report. */
export const decreeMissing = Object.entries(decreeFile.players ?? {})
  .filter(([slug, ids]) => (ids ?? []).length > 0 && !(decreeFile.pending ?? []).some((d) => d.who === slug))
  .map(([slug]) => people.get(slug)!).filter(Boolean);

/** One ruler's standing for the small Approval box on their own page. */
export const approvalFor = (slug: string) => {
  const s = everyone.find((e) => e.slug === slug);
  if (!s) return null;
  const rank = [...everyone].filter((e) => groups.find((g) => g.rows.includes(s))?.rows.includes(e)).sort((a, b) => b.score - a.score).findIndex((e) => e.slug === slug) + 1;
  const board = groups.find((g) => g.rows.includes(s))!;
  const latest = logDays.flatMap((d) => d.events.map((e) => ({ ...e, date: d.date }))).find((e) => e.kind !== 'roll' && e.whos.includes(slug));
  const mine = latest ? (latest.who === slug ? latest.change : [...latest.also, ...latest.spill].find((c) => c.who === slug)?.change ?? 0) : 0;
  return { score: s.score, change: s.change, trend: trend(slug, s.score), rank, of: board.rows.length, board: board.title, latest: latest ? { text: latest.text, date: latest.date, change: mine } : null };
};
