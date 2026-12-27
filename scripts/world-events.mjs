// World events for the Diamond Approval Rating.
// Runs from .github/workflows/world-events.yml (scheduled every hour; a run only rolls once 2 hours have passed):
//   - a small event on most runs,
//   - a medium event every few days,
//   - a weekly report (big event + an update roll for everyone + a new poll) once a week.
// It edits src/data/popularity.yml and src/data/events/state.json, and saves a Discord post in the
// state for the workflow to send after the site is deployed.
//
// On top of that (see src/data/events/dynamics.yml):
//   - gem groups: each figure's score is split across Workers, Soldiers, Aristocrats and Servants,
//   - court ripples: a big week for a Diamond or Regent spills over onto their court,
//   - fatigue: the same event hitting the same gem again within two weeks counts for less,
//   - crises: open problems that cost points every week until a player answers them with a decree,
//   - story arcs: a few events in a row about the same gem, with an ending that depends on their score,
//   - the weekly poll names the issue gems care about most,
//   - Crystal Hour episodes can carry rating changes, like Homeworld Times broadcasts.
//
//   node scripts/world-events.mjs                 one tick (picks the tier by itself)
//   node scripts/world-events.mjs --tier medium   force a tier (small, medium, big)
//   node scripts/world-events.mjs --announce      send the saved Discord post for this run
//   node scripts/world-events.mjs --dry 200       simulate 200 ticks without saving, print a summary
import fs from 'node:fs';
import { load, dump } from 'js-yaml';

const POP = 'src/data/popularity.yml';
const POOL = 'src/data/events/pool.yml';
const STATE = 'src/data/events/state.json';
const DECREES = 'src/data/events/decrees.yml';
const DYN = 'src/data/events/dynamics.yml';
const SITE = 'https://showtimestudiosinc.github.io/Imperious-Wiki';
const HOUR = 3600e3, DAY = 24 * HOUR;
const MEDIUM_EVERY = [2.5 * DAY, 3.5 * DAY]; // "every few days"
const BIG_EVERY = 7 * DAY;
// The weekly report is due on Sunday, Eastern time, from 6 AM on. GitHub often starts
// scheduled runs hours late (on 2026-11-29 the first run after 6 AM Eastern began at
// 12:07 PM, past the old noon cutoff, and the report was missed), so any Sunday run
// from 6 AM on takes it. If a whole week still passes with no report, the next run
// catches up instead of skipping the week.
const BIG_TZ = 'America/New_York';
const RIVAL_DAYS = 21; // how long a feud stays on the rivalry tracker
// Event dates follow Eastern time, so a run late at night in New York isn't filed under the next day.
const dayOf = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: BIG_TZ });
function weeklyDue(now, lastBig) {
  if (now - lastBig >= BIG_EVERY) return true;
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: BIG_TZ, weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(now));
  const day = parts.find((x) => x.type === 'weekday').value;
  const hour = Number(parts.find((x) => x.type === 'hour').value);
  return day === 'Sun' && hour >= 6 && now - lastBig >= 2 * DAY;
}
const LOG_DAYS = 14;
const ACTS_WEIGHT = 0.35; // events where they act themselves come up about a third as often

const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1] ?? true; };

const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
function weighted(items, weight) {
  const ws = items.map(weight);
  let r = Math.random() * ws.reduce((s, w) => s + w, 0);
  for (let i = 0; i < items.length; i++) if ((r -= ws[i]) <= 0) return items[i];
  return items[items.length - 1];
}
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// ── Loading ──────────────────────────────────────────────────────────────────
const pool = load(fs.readFileSync(POOL, 'utf8'));
const dyn = fs.existsSync(DYN) ? load(fs.readFileSync(DYN, 'utf8')) || {} : {};
const GROUPS = dyn.groups || [];
const CRISES = dyn.crises || [];
const ARCS = dyn.arcs || [];
const FATIGUE_DAYS = 14;
const MAX_CRISES = 2, MAX_ARCS = 2;
const loadPop = () => load(fs.readFileSync(POP, 'utf8'));
const loadDecrees = () => (fs.existsSync(DECREES) ? load(fs.readFileSync(DECREES, 'utf8')) || {} : {});
const loadState = () => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {});

const gemNames = fs.readdirSync('src/data/gem-types').flatMap((f) => {
  const g = load(fs.readFileSync('src/data/gem-types/' + f, 'utf8'));
  return g.faction === 'gempire' && /^[345]\./.test(String(g.rank)) && g.kind !== 'fusion' ? [g.name] : [];
});

function people(pop) {
  const out = [];
  for (const [group, rows] of [['deity', pop.deity], ['ruling', pop.ruling], ['regent', pop.regents]]) {
    for (const r of rows) {
      let name = r.name;
      if (!name) {
        const page = `src/data/diamond-pages/${r.slug}.json`, reg = `src/data/regents/${r.slug}.json`;
        if (fs.existsSync(reg)) name = JSON.parse(fs.readFileSync(reg, 'utf8')).name;
        else if (fs.existsSync(page)) name = JSON.parse(fs.readFileSync(page, 'utf8')).name;
      }
      name ||= r.slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') + (group === 'regent' ? '' : ' Diamond');
      const short = name.replace(/^Grand Regent /, '').replace(/ Diamond$/, '').replace(/^(Alpha|Theta|Epsilon|Saturn|Maroon|Nightshade|Omega) .*/, '$1').replace(/^Bi-Colored Kandy$/, 'Kandy');
      out.push({ row: r, group, slug: r.slug, name, short });
    }
  }
  return out;
}

// Alpha Black stays out of public life, so she only gets events that name her or are marked alpha_ok.
// Dante's file is sealed, so he's kept out of public life the same way.
const HIDDEN = ['alpha-black', 'dante'];
const allowed = (p, e) => !HIDDEN.includes(p.slug) || (Array.isArray(e.who) && e.who.includes(p.slug)) || (e.alpha_ok && !e.acts);
function inGroup(p, who) {
  if (!who || who === 'any') return true;
  if (Array.isArray(who)) return who.includes(p.slug);
  if (who === 'diamond') return p.group !== 'regent';
  return p.group === who;
}

// ── Unrest ───────────────────────────────────────────────────────────────────
export const unrestLevel = (u) => (u >= 75 ? 'Boiling' : u >= 50 ? 'Restless' : u >= 25 ? 'Uneasy' : 'Calm');
function unrestTarget(all) {
  const avg = all.reduce((s, p) => s + p.row.score, 0) / all.length;
  return clamp(Math.round((72 - avg) * 3), 0, 100);
}

// ── Gem groups ───────────────────────────────────────────────────────────────
// Each row keeps `groups`: how far each group sits above or below the main score. The offsets always
// average out to 0 (by share), so the main score stays the weighted average of the groups.
const totalShare = () => GROUPS.reduce((a, g) => a + g.share, 0) || 1;
const shareMean = (s) => GROUPS.reduce((a, g) => a + (s[g.id] || 0) * g.share, 0) / totalShare();
const round1 = (n) => Math.round(n * 10) / 10;
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const KEYS = Object.fromEntries(Object.entries(dyn.keywords || {}).map(([g, ws]) => [g, new RegExp(`\\b(${ws.map(esc).join('|')})\\b`, 'i')]));
// Which group a piece of news is really about, from the words in it.
function leanFrom(text, n) {
  const s = {};
  if (!n) return s;
  for (const [g, re] of Object.entries(KEYS)) if (re.test(text || '')) s[g] = Math.sign(n) * Math.max(2, Math.abs(n));
  return s;
}
function shiftGroups(row, lean) {
  if (!GROUPS.length || !lean || !Object.keys(lean).length) return;
  seedGroups(row);
  const m = shareMean(lean);
  for (const g of GROUPS) row.groups[g.id] = (row.groups[g.id] || 0) + (lean[g.id] || 0) - m;
  centerGroups(row);
}
function centerGroups(row) {
  const m = shareMean(row.groups);
  for (const g of GROUPS) row.groups[g.id] = round1(clamp(row.groups[g.id] - m, -30, 30));
}
function seedGroups(row) {
  if (!GROUPS.length || (row.groups && GROUPS.every((g) => typeof row.groups[g.id] === 'number'))) return;
  row.groups = Object.fromEntries(GROUPS.map((g) => [g.id, row.groups?.[g.id] ?? rand(-5, 5)]));
  centerGroups(row);
}
// Groups drift back toward the main score over time (about half the gap closes in a week).
function decayGroups(all) {
  for (const p of all) {
    seedGroups(p.row);
    for (const g of GROUPS) p.row.groups[g.id] = round1(p.row.groups[g.id] * 0.99);
  }
}

// ── Court ripples ────────────────────────────────────────────────────────────
const COURT_OF = {};
for (const [d, regs] of Object.entries(dyn.courts || {})) for (const r of regs) COURT_OF[r] = d;
function ripple(all, p, real, move) {
  if (Math.abs(real) < 3 || !dyn.courts) return;
  const share = dyn.court_share || { regent: 0.4, diamond: 0.25 };
  const tied = p.group === 'regent'
    ? [[COURT_OF[p.slug], share.diamond]]
    : (dyn.courts[p.slug] || []).map((r) => [r, share.regent]);
  for (const [slug, k] of tied) {
    const q = all.find((x) => x.slug === slug);
    const n = Math.trunc(real * k);
    if (!q || !n) continue;
    move(q, n, 'ripple', `${p.short}'s news reached ${q.short}'s side of the court too.`, true, null, true);
  }
}

// ── One tick ─────────────────────────────────────────────────────────────────
function tick(pop, state, now, forceTier) {
  const all = people(pop);
  state.flags ||= {};
  if (!state.recent || Array.isArray(state.recent)) state.recent = {};
  state.history ||= [{ t: now - BIG_EVERY, scores: Object.fromEntries(all.map((p) => [p.slug, p.row.previous ?? p.row.score])) }];
  if (pop.unrest == null) pop.unrest = unrestTarget(all);
  state.lastMedium ??= now;
  state.lastBig ??= now;
  state.nextMediumGap ??= rand(MEDIUM_EVERY[0], MEDIUM_EVERY[1]);
  state.seen ||= {};
  state.arcs ||= [];
  pop.crises ||= [];
  decayGroups(all);

  let tier = forceTier;
  // Big: the weekly report (due Sunday from 6 AM Eastern, or as a catch-up once a full
  // week has passed). Medium: every few days. Otherwise small.
  if (!tier) tier = weeklyDue(now, state.lastBig) ? 'big' : now - state.lastMedium >= state.nextMediumGap ? 'medium' : 'small';
  if (tier === 'big') state.lastBig = now;
  if (tier === 'medium' || tier === 'big') { state.lastMedium = now; state.nextMediumGap = rand(MEDIUM_EVERY[0], MEDIUM_EVERY[1]); }

  const date = dayOf(now);
  const lines = [];
  const move = (p, n, kind, text, always = true, lean = null, noRipple = false) => {
    const before = p.row.score;
    p.row.score = clamp(before + n, 3, 98);
    const real = p.row.score - before;
    if (real || always) lines.push({ date, who: p.slug, change: real >= 0 ? `+${real}` : `${real}`, kind, text });
    shiftGroups(p.row, lean && Object.keys(lean).length ? lean : leanFrom(text, real));
    if (!noRipple && kind !== 'small' && kind !== 'roll') ripple(all, p, real, move);
    return real;
  };
  const ctx = { pop, state, now, all, move, date, lines };

  // A story arc step that's due takes this run's slot (never the weekly report's).
  if (!forceTier && tier !== 'big') {
    const due = (state.arcs || []).find((a) => a.next <= now);
    if (due) return finishTick(ctx, 'arc', runArc(ctx, due));
  }
  // Now and then a medium slot starts a story arc instead.
  if (tier === 'medium' && !forceTier && state.arcs.length < MAX_ARCS && Math.random() < 0.35) {
    const started = startArc(ctx);
    if (started) return finishTick(ctx, 'arc', started);
  }

  const fits = (e) =>
    e.tier === tier &&
    (e.min_unrest == null || pop.unrest >= e.min_unrest) &&
    (e.max_unrest == null || pop.unrest <= e.max_unrest) &&
    !(state.recent[tier] || []).includes(e.id) &&
    (!e.needs || all.some((p) => (state.flags[e.needs] || []).includes(p.slug))) &&
    all.some((p) => inGroup(p, e.who) && allowed(p, e));
  let options = pool.filter(fits);
  // Follow-ups to a chain come first when one is waiting.
  const followUps = options.filter((e) => e.needs);
  if (followUps.length && Math.random() < 0.6) options = followUps;
  if (!options.length) options = pool.filter((e) => e.tier === tier && !e.needs && e.min_unrest == null && e.max_unrest == null);
  // Keep the overall average near the middle: when gems are doing well, bad news is more likely, and the other way round.
  const avg = all.reduce((s, p) => s + p.row.score, 0) / all.length;
  const lean = (e) => Math.sign(e.change[0] + e.change[1]);
  const ev = weighted(options, (e) => (e.acts ? ACTS_WEIGHT : 1) * Math.exp(-lean(e) * (avg - 58) / 6));
  state.recent[tier] = [ev.id, ...(state.recent[tier] || [])].slice(0, tier === 'small' ? 20 : tier === 'medium' ? 8 : 4);

  const fill = (text, p, other, gem) =>
    text
      .replaceAll('{short}', p.short).replaceAll('{name}', p.name).replaceAll('{other}', other?.short ?? '')
      .replaceAll('{a_gem}', (/^[AEIOU]/i.test(gem) ? 'An ' : 'A ') + gem).replaceAll('{gem}', gem)
      .replace(/(^|\. )a /g, '$1A ').replace(/(^|\. )an /g, '$1An ');
  const gem = pick(gemNames);
  // Good news tends to find gems who are doing badly and bad news finds gems who are doing well,
  // so nobody drifts off to 0 or 100.
  const leaning = (e) => (e.change[0] + e.change[1]) / 2;
  const tilt = (p, sign) => Math.pow(sign >= 0 ? 101 - p.row.score : p.row.score, 1.5);

  let candidates = all.filter((p) => inGroup(p, ev.who) && allowed(p, ev));
  // Gems lying low after a decree don't get random bad news until the next weekly report.
  if (leaning(ev) < 0) {
    const open = candidates.filter((p) => !((state.shield || {})[p.slug] > now));
    if (open.length) candidates = open;
  }
  if (ev.needs) candidates = candidates.filter((p) => (state.flags[ev.needs] || []).includes(p.slug));

  if (tier === 'big') {
    const hit = ev.targets === 'all' ? candidates : [...candidates].sort(() => Math.random() - 0.5).slice(0, ev.targets || 3);
    // The headline goes in the log once, under the first gem it hits, with the others listed after it.
    const changes = hit.map((p) => ({ p, n: rand(ev.change[0], ev.change[1]) }));
    if (ev.opens && hit[0]) openCrisis(ctx, ev.opens, hit[0].slug);
    const real = changes.map(({ p, n }, i) => ({ who: p.slug, change: move(p, n, 'big', i === 0 ? ev.text : `Also part of this week's headline: ${ev.text}`, i === 0) }));
    // Weekly headlines are also kept for good on the timeline, next to the Homeworld Times broadcasts.
    const when = new Date(now).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: BIG_TZ });
    pop.earlier_news = [...(pop.earlier_news || []), { title: `Weekly Report, ${when}`, weekly: true, headline: ev.text, unrest: ev.unrest || 0, changes: real.filter((c) => c.change) }];
    // Decrees from the players, and last week's Reforms paying off.
    for (const l of applyDecrees(state, all, now, move, lines)) pop.earlier_news.at(-1).changes.push(l);
    // Open crises: answered ones pay off, ignored ones cost points. Sometimes a new one opens.
    weeklyCrises(ctx);
    if (pop.crises.length < MAX_CRISES && Math.random() < (pop.unrest >= 45 ? 0.5 : 0.2)) {
      const open = CRISES.filter((c) => !pop.crises.some((x) => x.id === c.id) && (c.min_unrest == null || pop.unrest >= c.min_unrest) && c.id !== 'outer-colonies-dark');
      if (open.length) openCrisis(ctx, pick(open).id);
    }
    // Then the weekly update roll for everyone.
    for (const p of all) {
      const n = weighted([-2, -1, 0, 1, 2], (k) => (k === 0 ? 1.2 : 1) * (k > 0 ? (101 - p.row.score) / 50 : k < 0 ? p.row.score / 50 : 1));
      if (n) move(p, n, 'roll', n > 0 ? 'Their numbers went up a little in this week\'s poll.' : 'Their numbers dipped a little in this week\'s poll.');
    }
    for (const p of all) if (p.row.votes) p.row.votes = Math.max(500, Math.round(p.row.votes * (0.94 + Math.random() * 0.12)));
    const prevIssue = pop.issue;
    pop.issue = topIssue(pop, all, date);
    if (pop.issue) pop.issue.since = prevIssue && prevIssue.text === pop.issue.text ? (prevIssue.since || prevIssue.date) : date;
  } else {
    const p = weighted(candidates, (c) => tilt(c, leaning(ev)));
    let other = null;
    if (ev.other) {
      const others = all.filter((o) => o.slug !== p.slug && !HIDDEN.includes(o.slug));
      if (ev.other_who) other = all.find((o) => o.slug === ev.other_who);
      else if (ev.other_pick === 'close') {
        const same = others.filter((o) => o.group === p.group);
        other = (same.length ? same : others).sort((a, b) => Math.abs(a.row.score - p.row.score) - Math.abs(b.row.score - p.row.score))[0];
      } else other = pick(others);
    }
    const text = fill(ev.text, p, other, gem);
    // Fatigue: the same event about the same gem twice in two weeks counts for half.
    let n = rand(ev.change[0], ev.change[1]);
    const last = state.seen[p.slug]?.[ev.id];
    if (last && now - last < FATIGUE_DAYS * DAY) n = Math.round(n / 2) || Math.sign(n);
    (state.seen[p.slug] ||= {})[ev.id] = now;
    move(p, n, tier, text, true, ev.lean);
    if (other) move(other, rand(ev.other[0], ev.other[1]), tier, `Also part of this: ${text}`, true, ev.lean);
    // Feuds go on the rivalry tracker, so the page can show who comes out ahead in the polls.
    if (other && (ev.rivalry || /feud/.test(ev.id))) {
      const pair = [p.slug, other.slug].sort().join('|');
      pop.rivalries = (pop.rivalries || []).filter((r) => [r.a, r.b].sort().join('|') !== pair);
      pop.rivalries.unshift({ a: p.slug, b: other.slug, text, started: date, a_start: p.row.score, b_start: other.row.score });
      pop.rivalries = pop.rivalries.slice(0, 4);
    }
    if (ev.opens) openCrisis(ctx, ev.opens, p.slug);
    if (ev.sets) state.flags[ev.sets] = [...new Set([...(state.flags[ev.sets] || []), p.slug])];
    if (ev.needs) state.flags[ev.needs] = (state.flags[ev.needs] || []).filter((s) => s !== p.slug);
  }
  for (const k of Object.keys(state.flags)) if (!state.flags[k].length) delete state.flags[k];
  return finishTick(ctx, tier, ev);
}

function finishTick(ctx, tier, ev) {
  const { pop, state, now, all, date, lines } = ctx;
  // Forget fatigue older than two weeks.
  for (const [slug, m] of Object.entries(state.seen || {})) {
    for (const [id, t] of Object.entries(m)) if (now - t >= FATIGUE_DAYS * DAY) delete m[id];
    if (!Object.keys(m).length) delete state.seen[slug];
  }

  // Unrest follows how the Diamonds are doing overall, plus whatever the event did.
  const target = unrestTarget(all);
  pop.unrest = clamp(Math.round(pop.unrest + (target - pop.unrest) * 0.05 + (ev?.unrest || 0) + (state.pendingUnrest || 0)), 0, 100);
  delete state.pendingUnrest;

  // "Change" on the boards = change over the last 7 days.
  state.history.push({ t: now, scores: Object.fromEntries(all.map((p) => [p.slug, p.row.score])) });
  const weekAgo = [...state.history].reverse().find((h) => h.t <= now - BIG_EVERY) || state.history[0];
  state.history = state.history.filter((h) => h.t >= weekAgo.t);
  // Someone added to the boards after that snapshot is compared to their first recorded score instead.
  const firstSeen = (slug) => state.history.find((h) => h.scores[slug] != null)?.scores[slug];
  for (const p of all) p.row.previous = weekAgo.scores[p.slug] ?? firstSeen(p.slug) ?? p.row.score;

  pop.updated = date;
  pop.log = [...lines, ...(pop.log || [])].filter((l) => now - new Date(l.date).getTime() <= LOG_DAYS * DAY);
  if (pop.rivalries) pop.rivalries = pop.rivalries.filter((r) => now - new Date(r.started).getTime() <= RIVAL_DAYS * DAY);
  return { tier, ev, lines, all, crisisOpened: ctx.opened || [] };
}

// ── Crises ───────────────────────────────────────────────────────────────────
const fillC = (text, names) => (text || '').replaceAll('{short}', names);
const listNames = (ps) => ps.length <= 1 ? (ps[0]?.short ?? '') : `${ps.slice(0, -1).map((p) => p.short).join(', ')} and ${ps.at(-1).short}`;
function openCrisis(ctx, id, hint = null) {
  const { pop, state, all, date } = ctx;
  const c = CRISES.find((x) => x.id === id);
  pop.crises ||= [];
  if (!c || pop.crises.some((x) => x.id === id) || pop.crises.length >= MAX_CRISES) return null;
  let pool2 = all.filter((p) => inGroup(p, c.who) && !HIDDEN.includes(p.slug));
  const order = c.pick === 'lowest' ? (a, b) => a.row.score - b.row.score
    : c.pick === 'workers' ? (a, b) => (a.row.groups?.workers ?? 0) + a.row.score - ((b.row.groups?.workers ?? 0) + b.row.score)
    : () => Math.random() - 0.5;
  pool2 = [...pool2].sort(order);
  const first = hint ? pool2.find((p) => p.slug === hint) : null;
  const chosen = [...(first ? [first] : []), ...pool2.filter((p) => p !== first)].slice(0, c.count || 1);
  if (!chosen.length) return null;
  const entry = { id: c.id, name: c.name, text: fillC(c.text, listNames(chosen)), who: chosen.map((p) => p.slug), answered: [], answers: c.answers, opened: date, weeks: 0 };
  pop.crises.push(entry);
  state.pendingUnrest = (state.pendingUnrest || 0) + (c.open_unrest || 0);
  (ctx.opened ||= []).push(entry);
  return entry;
}
function weeklyCrises(ctx) {
  const { pop, state, all, move, now } = ctx;
  const decreed = state.weekDecrees || [];
  const keep = [];
  for (const cr of pop.crises || []) {
    const c = CRISES.find((x) => x.id === cr.id) || {};
    const answers = cr.answers || c.answers || [];
    cr.weeks = (cr.weeks || 0) + 1;
    for (const slug of cr.who) {
      if (cr.answered.includes(slug)) continue;
      const p = all.find((x) => x.slug === slug);
      if (!p) { cr.answered.push(slug); continue; }
      if (decreed.some((d) => d.who === slug && answers.includes(d.id))) {
        cr.answered.push(slug);
        const r = c.answer || [3, 5];
        move(p, rand(r[0], r[1]), 'crisis', fillC(c.answer_text || `{short} answered ${cr.name}.`, p.short), true, c.lean);
        state.pendingUnrest = (state.pendingUnrest || 0) + (c.answer_unrest || 0);
      } else {
        const r = c.weekly_cost || [-3, -1];
        move(p, rand(r[0], r[1]), 'crisis', `${cr.name} is still open, and gems are waiting on ${p.short}.`, true, c.lean && Object.fromEntries(Object.entries(c.lean).map(([g, v]) => [g, -v])));
      }
    }
    const left = cr.who.filter((s) => !cr.answered.includes(s));
    if (!left.length) {
      ctx.lines.push({ date: ctx.date, who: cr.who[0], change: '+0', kind: 'crisis', text: `${cr.name}: ${c.resolved_text || 'Resolved.'}` });
      continue;
    }
    state.pendingUnrest = (state.pendingUnrest || 0) + (c.weekly_unrest || 0);
    if (cr.weeks >= (c.max_weeks || 3)) {
      for (const slug of left) {
        const p = all.find((x) => x.slug === slug);
        const r = c.ignored || [-5, -3];
        if (p) move(p, rand(r[0], r[1]), 'crisis', fillC(c.ignored_text || `{short} never answered ${cr.name}.`, p.short), true, c.lean && Object.fromEntries(Object.entries(c.lean).map(([g, v]) => [g, -v])));
      }
      continue;
    }
    keep.push(cr);
  }
  pop.crises = keep;
  delete state.weekDecrees;
}

// ── Story arcs ───────────────────────────────────────────────────────────────
function startArc(ctx) {
  const { state, all, now, pop } = ctx;
  const busy = new Set(state.arcs.map((a) => a.slug));
  const recentArcs = state.recentArcs || [];
  const options = ARCS.filter((a) => !recentArcs.includes(a.id) && !state.arcs.some((x) => x.id === a.id));
  if (!options.length) return null;
  const arc = pick(options);
  const who = all.filter((p) => inGroup(p, arc.who) && !HIDDEN.includes(p.slug) && !busy.has(p.slug));
  if (!who.length) return null;
  const p = pick(who);
  const a = { id: arc.id, slug: p.slug, step: 0, next: now, story: [] };
  state.arcs.push(a);
  state.recentArcs = [arc.id, ...recentArcs].slice(0, 4);
  return runArc(ctx, a);
}
function runArc(ctx, a) {
  const { state, all, now, move, pop } = ctx;
  const arc = ARCS.find((x) => x.id === a.id);
  const p = all.find((x) => x.slug === a.slug);
  if (!arc || !p) { state.arcs = state.arcs.filter((x) => x !== a); return { unrest: 0, text: '' }; }
  let step;
  const last = a.step >= arc.steps.length;
  if (!last) step = arc.steps[a.step];
  else step = Math.random() < clamp((p.row.score - 10) / 80, 0.15, 0.9) ? arc.good : arc.bad;
  const text = step.text.replaceAll('{short}', p.short);
  move(p, rand(step.change[0], step.change[1]), 'arc', text, true, step.lean);
  a.story.push(text);
  if (step.opens) openCrisis(ctx, step.opens, p.slug);
  if (last) state.arcs = state.arcs.filter((x) => x !== a);
  else { a.step++; a.next = now + rand(DAY, 2 * DAY); }
  // A public copy for the page.
  pop.stories = state.arcs.map((x) => ({ id: x.id, who: x.slug, story: x.story }));
  return { unrest: step.unrest || 0, text };
}

// ── Weekly issue ─────────────────────────────────────────────────────────────
function topIssue(pop, all, date) {
  const issues = dyn.issues || {};
  if (pop.crises?.length) return { text: pop.crises[0].name, crisis: pop.crises[0].id, date };
  if (pop.unrest >= 60 && issues.storm) return { text: issues.storm, date };
  const rulers = all.filter((p) => p.group !== 'regent');
  let worst = null, low = Infinity;
  for (const g of GROUPS) {
    const avg = rulers.reduce((s, p) => s + p.row.score + (p.row.groups?.[g.id] || 0), 0) / rulers.length;
    if (avg < low) { low = avg; worst = g.id; }
  }
  return worst && issues[worst] ? { text: issues[worst], group: worst, date } : null;
}

// ── Decrees ──────────────────────────────────────────────────────────────────
// Player decrees (src/data/events/decrees.yml) take effect with the weekly report. Returns {who, change, text} for the headline.
function applyDecrees(state, all, now, move, ctxLines = []) {
  const file = loadDecrees();
  const types = Object.fromEntries((file.types || []).map((t) => [t.id, t]));
  const done = [];
  const fillD = (text, p, note) => text.replaceAll('{short}', p.short).replaceAll('{note}', note || '').trim();
  state.reforms ||= {};
  state.decreeUsed ||= {};
  for (const [slug, f] of Object.entries(state.reforms)) {
    const p = all.find((x) => x.slug === slug);
    delete state.reforms[slug];
    if (!p) continue;
    const real = move(p, rand(f.follow[0], f.follow[1]), 'decree', fillD(f.text, p));
    done.push({ who: slug, change: real, text: 'Reform paid off' });
  }
  const seen = new Set();
  for (const d of file.pending || []) {
    const p = all.find((x) => x.slug === d?.who), t = types[d?.decree];
    if (!p || !t || seen.has(p.slug)) { console.log('Skipped decree:', JSON.stringify(d)); continue; }
    const last = state.decreeUsed[p.slug]?.[t.id];
    if (last && now - last < (t.cooldown || 1) * BIG_EVERY - DAY) { console.log(`Skipped decree on cooldown: ${p.slug} ${t.id}`); continue; }
    seen.add(p.slug);
    (state.decreeUsed[p.slug] ||= {})[t.id] = now;
    const bad = t.risk && Math.random() < t.risk;
    const range = bad ? t.bad_change : t.change;
    // The player's note is kept apart from the in-world line, so the page can show it as their own words.
    const text = `Decree, ${t.name}: ${fillD(bad ? t.bad_text : t.text, p, '')}`;
    const mark = ctxLines.length;
    const real = move(p, rand(range[0], range[1]), 'decree', text, true, bad ? null : (dyn.decrees || {})[t.id]);
    const note = (d.note || '').trim();
    if (note) { const line = ctxLines.slice(mark).find((l) => l.who === p.slug && l.kind === 'decree'); if (line) line.note = note; }
    (state.weekDecrees ||= []).push({ who: p.slug, id: t.id });
    if (t.unrest) state.pendingUnrest = (state.pendingUnrest || 0) + t.unrest;
    if (t.follow) state.reforms[p.slug] = { follow: t.follow, text: t.follow_text };
    if (t.shield) (state.shield ||= {})[p.slug] = now + BIG_EVERY;
    done.push({ who: p.slug, change: real, text: `Decree: ${t.name}` });
  }
  // Clear the pending list now that it's been applied.
  // A --dry test run must never clear the real pending decrees.
  if ((file.pending || []).length && !arg('--dry')) fs.writeFileSync(DECREES, fs.readFileSync(DECREES, 'utf8').replace(/^pending:[\s\S]*$/m, 'pending: []\n'));
  return done;
}

// ── Unrest alerts ────────────────────────────────────────────────────────────
// Crossing into Restless (50) or Boiling (75) raises an alert on the page and in Discord, with story hooks
// staff can turn into RP. Falling back to Calm gets its own post.
const DISTRICTS = { 'nightshade-violet': 'District 1', 'maroon-red': 'District 2', 'bi-colored-kandy': 'District 3', 'saturn-light': 'District 4' };
const LEVELS = ['Calm', 'Uneasy', 'Restless', 'Boiling'];
function checkUnrest(pop, state, now) {
  const level = unrestLevel(pop.unrest);
  const prev = state.unrestLevel ?? (LEVELS.indexOf(level) >= 2 ? 'Uneasy' : level);
  state.unrestLevel = level;
  if (LEVELS.indexOf(level) < 2) delete pop.alert;
  const rose = LEVELS.indexOf(level) > LEVELS.indexOf(prev) && LEVELS.indexOf(level) >= 2;
  const calmed = level === 'Calm' && prev !== 'Calm';
  if (!rose && !calmed) return null;
  const date = dayOf(now);
  if (calmed) return { level, date, text: 'Unrest has settled back down to Calm. Gems are back to their normal routines, for now.', hooks: [] };
  const ruling = people(pop).filter((p) => DISTRICTS[p.slug]).sort((a, b) => a.row.score - b.row.score)[0];
  const where = DISTRICTS[ruling.slug], who = ruling.short;
  const hooks = level === 'Boiling'
    ? [
        `Riots have broken out in ${where}. ${who}'s court is struggling to keep order.`,
        'S.T.O.R.M. recruiters are openly signing up gems in the colonies. Their numbers are growing fast.',
        'Curfews are going up across Homeworld. Warp hubs close at nightfall until further notice.',
      ]
    : [
        `Protests are gathering in ${where}, where ${who} is the least trusted of the Ruling Diamonds.`,
        'S.T.O.R.M. leaflets are turning up in warp hubs across Homeworld.',
        'Guard patrols have doubled on Homeworld. Gems are being stopped and questioned more often.',
      ];
  pop.alert = { level, date, text: level === 'Boiling' ? 'Unrest is Boiling. The Gempire is close to breaking point.' : 'Unrest is Restless. Gems are losing patience with the Diamonds.', hooks };
  return pop.alert;
}
function alertEmbed(a) {
  const color = a.level === 'Boiling' ? 0xff4f6a : a.level === 'Restless' ? 0xff9b5c : 0x7fe0a8;
  return { title: `Unrest: ${a.level}`, url: `${SITE}/approval-rating/`, color, description: `${a.text}${a.hooks.length ? '\n\n' + a.hooks.map((h) => `◈ ${h}`).join('\n') : ''}` };
}

// ── News broadcasts ──────────────────────────────────────────────────────────
// A broadcast in src/data/news with `changes` or `unrest` is applied once, on the next run after it's
// published, and added to the Approval Rating's "From The Homeworld Times" list.
// Crystal Hour episodes (src/data/tv/episodes/<show>/<slug>.yml) work the same way, with their own link.
function broadcastFiles() {
  const out = [];
  if (fs.existsSync('src/data/news')) for (const f of fs.readdirSync('src/data/news').filter((f) => /\.ya?ml$/.test(f)).sort()) out.push({ key: f.replace(/\.ya?ml$/, ''), path: `src/data/news/${f}`, news: f.replace(/\.ya?ml$/, '') });
  const tv = 'src/data/tv/episodes';
  if (fs.existsSync(tv)) for (const show of fs.readdirSync(tv).sort()) {
    if (!fs.statSync(`${tv}/${show}`).isDirectory()) continue;
    for (const f of fs.readdirSync(`${tv}/${show}`).filter((f) => /\.ya?ml$/.test(f)).sort()) {
      const slug = f.replace(/\.ya?ml$/, '');
      out.push({ key: `tv:${show}/${slug}`, path: `${tv}/${show}/${f}`, link: `tv/${show}/${slug}`, show });
    }
  }
  return out;
}
function applyNews(pop, state) {
  state.appliedNews ||= [];
  const done = [];
  const all = people(pop);
  for (const b of broadcastFiles()) {
    const slug = b.key;
    if (state.appliedNews.includes(slug) || (pop.earlier_news || []).some((n) => (n.news && n.news === b.news) || (n.link && n.link === b.link))) continue;
    // Episodes published before this was added never carried changes, so they're only marked as seen.
    const d = load(fs.readFileSync(b.path, 'utf8')) || {};
    const changes = (d.changes || []).filter((c) => c && c.who && Number(c.change)).map((c) => ({ who: c.who, change: Number(c.change), text: c.text || '' }));
    const unrest = Number(d.unrest || 0);
    state.appliedNews.push(slug);
    if (!changes.length && !unrest) continue;
    for (const c of changes) {
      const p = all.find((x) => x.slug === c.who);
      if (!p) continue;
      const before = p.row.score;
      p.row.score = clamp(p.row.score + c.change, 3, 98);
      shiftGroups(p.row, leanFrom(c.text, p.row.score - before));
    }
    pop.unrest = clamp((pop.unrest ?? 40) + unrest, 0, 100);
    const source = b.show ? `${d.show_name || 'The Crystal Hour'}${d.host ? `, with ${d.host}` : ''}` : d.anchor ? `The Homeworld Times, with ${d.anchor}` : 'The Homeworld Times';
    pop.earlier_news = [...(pop.earlier_news || []), { title: d.title || slug, ...(b.news ? { news: b.news } : { link: b.link }), source, unrest, unrest_text: d.unrest_text || '', changes }];
    done.push(slug);
  }
  return done;
}

// ── Discord post ─────────────────────────────────────────────────────────────
const decreeName = (id) => (loadDecrees().types || []).find((t) => t.id === id)?.name ?? id;
const arrow = (n) => (n > 0 ? `▲ ${n}` : n < 0 ? `▼ ${-n}` : '–');
function discordPost(pop, result) {
  const { tier, lines, all } = result;
  const byslug = Object.fromEntries(all.map((p) => [p.slug, p]));
  const link = `${SITE}/approval-rating/`;
  const unrest = `Unrest: **${pop.unrest}/100** (${unrestLevel(pop.unrest)})`;
  const crisisEmbeds = (result.crisisOpened || []).map((c) => ({
    title: `Crisis: ${c.name}`, url: link, color: 0xff9b5c,
    description: `${c.text}\n\n**Must answer:** ${c.who.map((s) => byslug[s]?.short ?? s).join(', ')}\n**Answered by the decrees:** ${(c.answers || []).map((a) => decreeName(a)).join(' or ')}\nUntil they answer, it costs them points every weekly report.`,
  }));
  const withCrises = (post) => (crisisEmbeds.length ? { embeds: [...(post?.embeds || []), ...crisisEmbeds] } : post);
  if (tier === 'arc') {
    const main = lines.find((l) => l.kind === 'arc');
    if (!main) return withCrises(null);
    const p = byslug[main.who];
    const extra = lines.filter((l) => l !== main && l.kind !== 'roll').map((l) => `${byslug[l.who].short} ${l.change}`).join(', ');
    return withCrises({ embeds: [{ title: 'Gempire News', url: link, color: 0xff4fa3, description: `${main.text}\n\n**${p.short}** ${main.change}${extra ? ` · ${extra}` : ''}\n${unrest}` }] });
  }
  if (tier === 'medium') {
    const main = lines.find((l) => l.kind === 'medium') || lines[0], p = byslug[main.who];
    const extra = lines.slice(1).map((l) => `${byslug[l.who].short} ${l.change}`).join(', ');
    return withCrises({
      embeds: [{
        title: 'Gempire News', url: link, color: 0xff4fa3,
        description: `${main.text}\n\n**${p.short}** ${main.change}${extra ? ` · ${extra}` : ''}\n${unrest}`,
      }],
    });
  }
  if (tier === 'big') {
    const head = lines.find((l) => l.kind === 'big');
    const decrees = lines.filter((l) => l.kind === 'decree').map((l) => `◈ ${l.text} (${byslug[l.who].short} ${l.change})`);
    const crises = lines.filter((l) => l.kind === 'crisis').map((l) => `◈ ${l.text} (${byslug[l.who].short} ${l.change})`);
    const open = (pop.crises || []).map((c) => `◈ ${c.name}: waiting on ${c.who.filter((s) => !c.answered.includes(s)).map((s) => byslug[s]?.short ?? s).join(', ')}`);
    const board = [['Deity Diamonds', pop.deity], ['Ruling Diamonds', pop.ruling], ['Grand Regents', pop.regents]].map(([t, rows]) =>
      `**${t}**\n` + [...rows].sort((a, b) => b.score - a.score).map((r, i) => `${i + 1}. ${byslug[r.slug].short}: ${r.score} (${arrow(r.score - (r.previous ?? r.score))})`).join('\n'));
    const issue = pop.issue ? `\n\n**Top issue in this week's poll:** ${pop.issue.text}` : '';
    return withCrises({
      embeds: [{
        title: 'Weekly Approval Report', url: link, color: 0xff4fa3,
        description: `${head.text}${decrees.length ? `\n\n**Decrees**\n${decrees.join('\n')}` : ''}${crises.length ? `\n\n**Crises**\n${crises.join('\n')}` : ''}${open.length ? `\n\n**Still open**\n${open.join('\n')}` : ''}${issue}\n\n${board.join('\n\n')}\n\n${unrest}`.slice(0, 4000),
      }],
    });
  }
  return withCrises(null);
}

// ── Saving ───────────────────────────────────────────────────────────────────
const HEADER = fs.readFileSync(POP, 'utf8').split('\n').filter((l) => l.startsWith('#')).join('\n');
function save(pop, state) {
  const ordered = { updated: pop.updated, unrest: pop.unrest, ...(pop.alert ? { alert: pop.alert } : {}), ...(pop.issue ? { issue: pop.issue } : {}), crises: pop.crises || [], stories: pop.stories || [], deity: pop.deity, ruling: pop.ruling, regents: pop.regents, ...(pop.rivalries?.length ? { rivalries: pop.rivalries } : {}), ...(pop.earlier_news ? { earlier_news: pop.earlier_news } : {}), log: pop.log };
  fs.writeFileSync(POP, HEADER + '\n' + dump(ordered, { lineWidth: -1, quotingType: '"' }).replace(/^(\s+change: )'([+-]?\d+)'/gm, '$1$2'));
  fs.writeFileSync(STATE, JSON.stringify(state, null, 1) + '\n');
}

// ── Main ─────────────────────────────────────────────────────────────────────
if (arg('--announce')) {
  const state = loadState();
  const url = process.env.DISCORD_WEBHOOK_URL;
  const post = state.post;
  if (!url || !post || String(post.run) !== String(process.env.GITHUB_RUN_ID)) { console.log('Nothing to post.'); process.exit(0); }
  const res = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'Imperious Wiki', allowed_mentions: { parse: [] }, embeds: post.embeds }),
  });
  console.log('Discord:', res.status);
} else if (arg('--dry')) {
  const runs = Number(arg('--dry')) || 200;
  const pop = loadPop(), state = loadState();
  let now = Date.now();
  const tiers = { small: 0, medium: 0, big: 0, arc: 0 };
  for (let i = 0; i < runs; i++, now += 2 * HOUR) {
    const r = tick(pop, state, now);
    tiers[r.tier]++;
    if (i < 12 || r.tier !== 'small') console.log(new Date(now).toISOString().slice(0, 13), r.tier.padEnd(6), `U${pop.unrest}`, r.lines.filter((l) => l.kind !== 'roll').map((l) => `${l.who} ${l.change}: ${l.text}`).join(' | ').slice(0, 220));
  }
  console.log(tiers, 'unrest', pop.unrest);
  for (const p of people(pop)) console.log(p.short.padEnd(12), p.row.score, 'prev', p.row.previous);
  console.log("log entries", pop.log.length); console.log(JSON.stringify({issue: pop.issue, crises: pop.crises, stories: pop.stories, g: pop.ruling.map(r=>[r.slug, r.score, r.groups])}, null, 0));
} else {
  const pop = loadPop(), state = loadState();
  const applied = applyNews(pop, state);
  if (applied.length) console.log('Applied news:', applied.join(', '));
  // GitHub often runs scheduled workflows late or skips them (on 2026-12-01 to 02 it went 15 hours
  // without a run), so the workflow is scheduled every hour and a run only rolls once 2 hours have passed.
  // Catch up: roll a small event for each missed 2-hour slot since the last run (up to a full day's worth),
  // dated when it should have happened, so nights and skipped runs still fill the board.
  const now = Date.now();
  state.lastRun ??= state.history?.at(-1)?.t ?? now;
  if (!arg('--tier') && now - state.lastRun < 110 * 60e3) {
    console.log('Less than 2 hours since the last roll. Nothing to do.');
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'tier=skip\nannounce=false\n');
    process.exit(0);
  }
  const missed = arg('--tier') ? 0 : Math.min(11, Math.floor((now - state.lastRun) / (2 * HOUR)) - 1);
  const caught = [];
  for (let k = missed; k >= 1; k--) caught.push(tick(pop, state, now - k * 2 * HOUR, 'small'));
  if (caught.length) console.log(`Caught up ${caught.length} missed small event(s).`);
  const result = tick(pop, state, now, arg('--tier'));
  state.lastRun = now;
  for (const k of Object.keys(state.shield || {})) if (state.shield[k] <= now) delete state.shield[k];
  let post = discordPost(pop, result);
  const alert = checkUnrest(pop, state, now);
  if (alert) post = { embeds: [...(post?.embeds || []), alertEmbed(alert)] };
  state.post = post ? { run: process.env.GITHUB_RUN_ID || 'local', ...post } : null;
  save(pop, state);
  const out = process.env.GITHUB_OUTPUT;
  if (out) fs.appendFileSync(out, `tier=${result.tier}\nannounce=${post ? 'true' : 'false'}\n`);
  console.log(result.tier, result.lines.map((l) => `${l.who} ${l.change}: ${l.text}`).join('\n'));
}
