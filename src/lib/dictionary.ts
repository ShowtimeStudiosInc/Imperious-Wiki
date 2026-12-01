/**
 * The Dictionary: every move, ability, stat line, modifier, status and item type already on the wiki,
 * flattened into one list the Dictionary page can search. Each entry carries `copy`, the text in the
 * server's sheet format, ready to paste into a submission.
 */
import { readFileSync } from 'node:fs';
import { load } from 'js-yaml';
import { getGems, RANKS, url } from './gems';

export type Entry = {
  id: string;
  kind: 'ability' | 'move' | 'stats' | 'modifier' | 'status' | 'weapon' | 'consumable';
  name: string;
  /** Small label above the name: the ability's section, the modifier's kind, the status group. */
  label: string;
  /** Where it comes from: a Gem-Type, an ability, a rules page. */
  from?: string;
  href?: string;
  rank?: string;
  cost?: number | null;
  tags?: string[];
  text: string;
  /** Stat line, when the entry has one. */
  stats?: Record<string, number>;
  copy: string;
};

const S = ['hp', 'atk', 'def', 'spd', 'int', 'mag'] as const;
const plain = (t = '') => t.replace(/<:([A-Za-z_]+):\d+>/g, '').replace(/\s+/g, ' ').trim();
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sp = (c: number | null | undefined) => (c == null ? '' : ` [${c} SP]`);
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);
const statLine = (s: any, sign = false) => S.filter((k) => !sign || s[k]).map((k) => `${k.toUpperCase()} ${sign ? signed(s[k] ?? 0) : s[k] ?? 0}`).join(' · ');
const read = (f: string) => load(readFileSync(process.cwd() + '/src/data/' + f, 'utf8')) as any;

export async function dictionary(): Promise<Entry[]> {
  const out: Entry[] = [];
  const gems = await getGems();

  for (const g of gems) {
    const href = url(`/gem-types/${g.slug}/`);
    const rank = g.rank ? `${g.rank} ${RANKS[g.rank]?.name ?? ''}`.trim() : undefined;
    if (g.stats) {
      out.push({
        id: `stats-${g.slug}`, kind: 'stats', name: g.name, label: 'Stat Line', from: rank ?? 'Gem-Type', href, rank: g.rank ?? undefined,
        text: statLine(g.stats), stats: Object.fromEntries(S.map((k) => [k.toUpperCase(), (g.stats as any)[k]])),
        copy: S.map((k) => `- _\`${k.toUpperCase()}:\`_ ${(g.stats as any)[k]}`).join('\n'),
      });
    }
    for (const a of g.abilities) {
      // Unnamed sections on fusions just point back at a half; they aren't something to copy.
      if (!a.name || a.name === a.section) continue;
      const name = a.name;
      const text = plain(a.text);
      const moveLines = (a.moves || []).map((m) => `> \`${m.name}${sp(m.cost)}\` - ${plain(m.text)}`);
      out.push({
        id: `ab-${g.slug}-${slugify(name)}`, kind: 'ability', name, label: a.section, from: g.name, href, rank: g.rank ?? undefined,
        cost: a.cost, tags: a.tags, text,
        copy: [`- **${name}**${sp(a.cost)}${a.tags?.length ? ` (${a.tags.join(', ')})` : ''} - ${text}`, ...moveLines].join('\n'),
      });
      for (const m of a.moves || []) {
        if (!m.name) continue;
        out.push({
          id: `mv-${g.slug}-${slugify(name)}-${slugify(m.name)}`, kind: 'move', name: m.name, label: 'Move', from: `${g.name} · ${name}`, href, rank: g.rank ?? undefined,
          cost: m.cost, tags: m.tags, text: plain(m.text),
          copy: `\`${m.name}${sp(m.cost)}\` - ${plain(m.text)}`,
        });
      }
    }
  }

  const KIND: Record<string, string> = { era: 'Era Modifier', sole: 'Sole Modifier', mix: 'Analogous Mix', cut: 'Cut Quality' };
  for (const m of read('modifiers.yml') as any[]) {
    const stats = m.stats || {};
    const line = statLine(stats, true);
    out.push({
      id: `mod-${m.slug}`, kind: 'modifier', name: m.name, label: KIND[m.kind] ?? 'Modifier', from: 'Modifiers', href: url(m.kind === 'cut' ? '/lore/how-gems-work/facet-and-cut/' : '/rules/modifiers/'),
      text: [line, m.statsText ? plain(m.statsText) : ''].filter(Boolean).join('. '),
      stats: Object.fromEntries(S.map((k) => [k.toUpperCase(), stats[k] ?? 0])),
      copy: `**${m.name}**${line ? ` (${line})` : ''}`,
    });
    for (const s of m.specials || []) {
      out.push({
        id: `mod-${m.slug}-${slugify(s.name)}`, kind: 'ability', name: s.name, label: 'Modifier Special', from: m.name, href: url('/rules/modifiers/'),
        cost: s.cost, text: plain(s.text), copy: `- **${s.name}**${sp(s.cost)} - ${plain(s.text)}`,
      });
    }
  }

  for (const grp of read('statuses.yml') as any[]) {
    for (const s of grp.items || []) {
      out.push({
        id: `st-${slugify(s.name)}`, kind: 'status', name: s.name, label: grp.group, from: 'Status Effects', href: url('/rules/status-effects/'),
        text: plain(s.text), copy: `**${s.name}:** ${plain(s.text)}`,
      });
    }
  }

  for (const w of read('weapon-types.yml') as any[]) {
    const hits = w.hits[0] === w.hits[1] ? `${w.hits[0]}` : `${w.hits[0]} to ${w.hits[1]}`;
    const text = `${w.examples}. Hits: ${hits}. Damage: ${w.damage} per hit. Hit No. ${w.hit}. Crit No. ${w.crit ?? 'none, shields can\'t crit'}.`;
    out.push({
      id: `wp-${slugify(w.name)}`, kind: 'weapon', name: w.name, label: 'Weapon Type', from: 'Items', href: url('/rules/items/#weapon-types'), text,
      copy: `- *\`Type:\`* ${w.name}\n- *\`Hit Count:\`* ${w.hits[0]}`,
    });
  }

  const CONS = [
    ['Small Healing', 'Heals about 2d4 HP. Healing a Poofed character above 0 HP reforms them right away.'],
    ['Standard Healing', 'Heals about 2d8 HP.'],
    ['Rare Healing', 'Heals about 4d8 HP.'],
    ['Star Points', 'Adds 1 to 3 SP to the party. The party still can\'t hold more than 9 SP.'],
    ['Cure', 'Removes one status, like Frightened or Asleep.'],
    ['Boost', 'A small stat boost, usually +2 to one stat for 2 or 3 turns.'],
  ];
  for (const [name, text] of CONS) {
    out.push({ id: `cn-${slugify(name)}`, kind: 'consumable', name, label: 'Consumable', from: 'Items', href: url('/rules/items/#consumables'), text, copy: `- *\`Usage:\`* ${text}` });
  }

  return out;
}
