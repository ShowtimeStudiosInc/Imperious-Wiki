/** The Archive: Lore pages grouped into wings (src/data/lore-wings.yml). Used by /lore/, the Lore page title, and the route middleware. */
import fs from 'node:fs';
import { load } from 'js-yaml';
import { getCollection } from 'astro:content';

export type Wing = { id: string; dir?: string; title: string; blurb: string; color: string; icon: string; pages?: string[]; extras?: { title: string; href: string; description: string; minutes?: number }[] };
export type Article = { id: string; href: string; title: string; description: string; minutes: number; wing: string; order: number };

const raw = load(fs.readFileSync('src/data/lore-wings.yml', 'utf8')) as { wings: Wing[]; first_reads: string[] };
export const wings = raw.wings;
export const firstReads = raw.first_reads;

let cache: Article[] | null = null;
export async function articles(): Promise<Article[]> {
  if (cache) return cache;
  const docs = await getCollection('docs', (e) => e.id.startsWith('lore/') && e.id !== 'lore/overview');
  cache = docs.map((e) => {
    const wing = wings.find((w) => w.pages?.includes(e.id)) ?? wings.find((w) => w.dir && e.id.startsWith(`lore/${w.dir}/`));
    const words = (e.body ?? '').split(/\s+/).length;
    return {
      id: e.id, href: `/${e.id}/`, title: e.data.title, description: e.data.description ?? '',
      minutes: Math.max(1, Math.round(words / 220)), wing: wing?.id ?? 'reference',
      order: wing?.pages ? wing.pages.indexOf(e.id) : (e.data.sidebar as any)?.order ?? 99,
    };
  }).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  for (const w of wings) for (const x of w.extras ?? []) cache.push({ id: `extra:${x.href}`, href: x.href, title: x.title, description: x.description, minutes: x.minutes ?? 2, wing: w.id, order: 98 });
  return cache;
}

export const ICONS: Record<string, string> = {
  factions: '<path d="M8 4v18"/><path d="M8 5h11l-2.5 4L19 13H8"/>',
  life: '<path d="M12 3l2.4 4.8 5.3.8-3.8 3.7.9 5.3L12 15.1 7.2 17.6l.9-5.3L4.3 8.6l5.3-.8z"/>',
  gems: '<path d="M6 4h12l4 6-10 11L2 10z"/><path d="M2 10h20M9 4l3 6 3-6M12 21 9 10M12 21l3-11"/>',
  world: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  desk: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/>',
};
