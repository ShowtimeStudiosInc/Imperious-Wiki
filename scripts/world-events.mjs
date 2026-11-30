// World events for the Diamond Approval Rating.
// Runs every 3 hours from .github/workflows/world-events.yml:
//   - a small event on most runs,
//   - a medium event every few days,
//   - a weekly report (big event + an update roll for everyone + a new poll) once a week.
// It edits src/data/popularity.yml and src/data/events/state.json, and saves a Discord post in the
// state for the workflow to send after the site is deployed.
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

  let tier = forceTier;
  // Big: the weekly report (due Sunday from 6 AM Eastern, or as a catch-up once a full
  // week has passed). Medium: every few days. Otherwise small.
  if (!tier) tier = weeklyDue(now, state.lastBig) ? 'big' : now - state.lastMedium >= state.nextMediumGap ? 'medium' : 'small';
  if (tier === 'big') state.lastBig = now;
  if (tier === 'medium' || tier === 'big') { state.lastMedium = now; state.nextMediumGap = rand(MEDIUM_EVERY[0], MEDIUM_EVERY[1]); }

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

  const date = new Date(now).toISOString().slice(0, 10);
  const lines = [];
  const move = (p, n, kind, text, always = true) => {
    const before = p.row.score;
    p.row.score = clamp(before + n, 3, 98);
    const real = p.row.score - before;
    if (real || always) lines.push({ date, who: p.slug, change: real >= 0 ? `+${real}` : `${real}`, kind, text });
    return real;
  };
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
    const real = changes.map(({ p, n }, i) => ({ who: p.slug, change: move(p, n, 'big', i === 0 ? ev.text : `Also part of this week's headline: ${ev.text}`, i === 0) }));
    // Weekly headlines are also kept for good on the timeline, next to the Homeworld Times broadcasts.
    const when = new Date(now).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: BIG_TZ });
    pop.earlier_news = [...(pop.earlier_news || []), { title: `Weekly Report, ${when}`, weekly: true, headline: ev.text, unrest: ev.unrest || 0, changes: real.filter((c) => c.change) }];
    // Decrees from the players, and last week's Reforms paying off.
    for (const l of applyDecrees(state, all, now, move)) pop.earlier_news.at(-1).changes.push(l);
    // Then the weekly update roll for everyone.
    for (const p of all) {
      const n = weighted([-2, -1, 0, 1, 2], (k) => (k === 0 ? 1.2 : 1) * (k > 0 ? (101 - p.row.score) / 50 : k < 0 ? p.row.score / 50 : 1));
      if (n) move(p, n, 'roll', n > 0 ? 'Their numbers went up a little in this week\'s poll.' : 'Their numbers dipped a little in this week\'s poll.');
    }
    for (const p of all) if (p.row.votes) p.row.votes = Math.max(500, Math.round(p.row.votes * (0.94 + Math.random() * 0.12)));
  } else {
    const p = weighted(candidates, (c) => tilt(c, leaning(ev)));
    let other = null;
    if (ev.other) {
      other = ev.other_who ? all.find((o) => o.slug === ev.other_who) : pick(all.filter((o) => o.slug !== p.slug && !HIDDEN.includes(o.slug)));
    }
    const text = fill(ev.text, p, other, gem);
    move(p, rand(ev.change[0], ev.change[1]), tier, text);
    if (other) move(other, rand(ev.other[0], ev.other[1]), tier, `Also part of this: ${text}`);
    if (ev.sets) state.flags[ev.sets] = [...new Set([...(state.flags[ev.sets] || []), p.slug])];
    if (ev.needs) state.flags[ev.needs] = (state.flags[ev.needs] || []).filter((s) => s !== p.slug);
  }
  for (const k of Object.keys(state.flags)) if (!state.flags[k].length) delete state.flags[k];

  // Unrest follows how the Diamonds are doing overall, plus whatever the event did.
  const target = unrestTarget(all);
  pop.unrest = clamp(Math.round(pop.unrest + (target - pop.unrest) * 0.05 + (ev.unrest || 0) + (state.pendingUnrest || 0)), 0, 100);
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
  return { tier, ev, lines, all };
}

// ── Decrees ──────────────────────────────────────────────────────────────────
// Player decrees (src/data/events/decrees.yml) take effect with the weekly report. Returns {who, change, text} for the headline.
function applyDecrees(state, all, now, move) {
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
    const text = `Decree, ${t.name}: ${fillD(bad ? t.bad_text : t.text, p, d.note)}`;
    const real = move(p, rand(range[0], range[1]), 'decree', text);
    if (t.unrest) state.pendingUnrest = (state.pendingUnrest || 0) + t.unrest;
    if (t.follow) state.reforms[p.slug] = { follow: t.follow, text: t.follow_text };
    if (t.shield) (state.shield ||= {})[p.slug] = now + BIG_EVERY;
    done.push({ who: p.slug, change: real, text: `Decree: ${t.name}` });
  }
  // Clear the pending list now that it's been applied.
  if ((file.pending || []).length) fs.writeFileSync(DECREES, fs.readFileSync(DECREES, 'utf8').replace(/^pending:[\s\S]*$/m, 'pending: []\n'));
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
  const date = new Date(now).toISOString().slice(0, 10);
  if (calmed) return { level, date, text: 'Unrest has settled back down to Calm. The streets are quiet again, for now.', hooks: [] };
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
function applyNews(pop, state) {
  state.appliedNews ||= [];
  const dir = 'src/data/news';
  if (!fs.existsSync(dir)) return [];
  const done = [];
  const all = people(pop);
  for (const f of fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).sort()) {
    const slug = f.replace(/\.ya?ml$/, '');
    if (state.appliedNews.includes(slug) || (pop.earlier_news || []).some((n) => n.news === slug)) continue;
    const d = load(fs.readFileSync(`${dir}/${f}`, 'utf8')) || {};
    const changes = (d.changes || []).filter((c) => c && c.who && Number(c.change)).map((c) => ({ who: c.who, change: Number(c.change), text: c.text || '' }));
    const unrest = Number(d.unrest || 0);
    state.appliedNews.push(slug);
    if (!changes.length && !unrest) continue;
    for (const c of changes) {
      const p = all.find((x) => x.slug === c.who);
      if (p) p.row.score = clamp(p.row.score + c.change, 3, 98);
    }
    pop.unrest = clamp((pop.unrest ?? 40) + unrest, 0, 100);
    pop.earlier_news = [...(pop.earlier_news || []), { title: d.title || slug, news: slug, source: d.anchor ? `The Homeworld Times, with ${d.anchor}` : 'The Homeworld Times', unrest, unrest_text: d.unrest_text || '', changes }];
    done.push(slug);
  }
  return done;
}

// ── Discord post ─────────────────────────────────────────────────────────────
const arrow = (n) => (n > 0 ? `▲ ${n}` : n < 0 ? `▼ ${-n}` : '–');
function discordPost(pop, result) {
  const { tier, lines, all } = result;
  const byslug = Object.fromEntries(all.map((p) => [p.slug, p]));
  const link = `${SITE}/approval-rating/`;
  const unrest = `Unrest: **${pop.unrest}/100** (${unrestLevel(pop.unrest)})`;
  if (tier === 'medium') {
    const main = lines[0], p = byslug[main.who];
    const extra = lines.slice(1).map((l) => `${byslug[l.who].short} ${l.change}`).join(', ');
    return {
      embeds: [{
        title: 'Gempire News', url: link, color: 0xff4fa3,
        description: `${main.text}\n\n**${p.short}** ${main.change}${extra ? ` · ${extra}` : ''}\n${unrest}`,
      }],
    };
  }
  if (tier === 'big') {
    const head = lines.find((l) => l.kind === 'big');
    const decrees = lines.filter((l) => l.kind === 'decree').map((l) => `◈ ${l.text} (${byslug[l.who].short} ${l.change})`);
    const board = [['Deity Diamonds', pop.deity], ['Ruling Diamonds', pop.ruling], ['Grand Regents', pop.regents]].map(([t, rows]) =>
      `**${t}**\n` + [...rows].sort((a, b) => b.score - a.score).map((r, i) => `${i + 1}. ${byslug[r.slug].short}: ${r.score} (${arrow(r.score - (r.previous ?? r.score))})`).join('\n'));
    return {
      embeds: [{
        title: 'Weekly Approval Report', url: link, color: 0xff4fa3,
        description: `${head.text}${decrees.length ? `\n\n**Decrees**\n${decrees.join('\n')}` : ''}\n\n${board.join('\n\n')}\n\n${unrest}`,
      }],
    };
  }
  return null;
}

// ── Saving ───────────────────────────────────────────────────────────────────
const HEADER = fs.readFileSync(POP, 'utf8').split('\n').filter((l) => l.startsWith('#')).join('\n');
function save(pop, state) {
  const ordered = { updated: pop.updated, unrest: pop.unrest, ...(pop.alert ? { alert: pop.alert } : {}), deity: pop.deity, ruling: pop.ruling, regents: pop.regents, ...(pop.earlier_news ? { earlier_news: pop.earlier_news } : {}), log: pop.log };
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
  const tiers = { small: 0, medium: 0, big: 0 };
  for (let i = 0; i < runs; i++, now += 2 * HOUR) {
    const r = tick(pop, state, now);
    tiers[r.tier]++;
    if (i < 12 || r.tier !== 'small') console.log(new Date(now).toISOString().slice(0, 13), r.tier.padEnd(6), `U${pop.unrest}`, r.lines.filter((l) => l.kind !== 'roll').map((l) => `${l.who} ${l.change}: ${l.text}`).join(' | ').slice(0, 220));
  }
  console.log(tiers, 'unrest', pop.unrest);
  for (const p of people(pop)) console.log(p.short.padEnd(12), p.row.score, 'prev', p.row.previous);
  console.log('log entries', pop.log.length);
} else {
  const pop = loadPop(), state = loadState();
  const applied = applyNews(pop, state);
  if (applied.length) console.log('Applied news:', applied.join(', '));
  // GitHub often runs the 2-hour schedule late or skips runs, so the boards would barely move.
  // Catch up: roll a small event for each missed 2-hour slot since the last run (up to 5), dated when it should have happened.
  const now = Date.now();
  state.lastRun ??= state.history?.at(-1)?.t ?? now;
  const missed = arg('--tier') ? 0 : Math.min(5, Math.floor((now - state.lastRun) / (2 * HOUR)) - 1);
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
