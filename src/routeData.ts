/**
 * Starlight route middleware. Lore pages drop the left sidebar (the Archive's own header on each page
 * does that job, see src/components/PageTitle.astro), and their Previous / Next links stay inside the
 * page's wing instead of running through the whole sidebar.
 */
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { articles, wings } from './lib/lore';

export const onRequest = defineRouteMiddleware(async (context) => {
  const route = context.locals.starlightRoute;
  const id = route.entry?.id ?? '';
  if (!id.startsWith('lore/')) return;
  route.hasSidebar = false;
  const all = await articles();
  const me = all.find((a) => a.id === id);
  if (!me) return;
  const wing = all.filter((a) => a.wing === me.wing);
  const i = wing.indexOf(me);
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const link = (a: (typeof all)[number] | undefined) => a && ({ type: 'link' as const, label: a.title, href: base + a.href, isCurrent: false, badge: undefined, attrs: {} });
  const w = wings.find((x) => x.id === me.wing);
  route.pagination = {
    prev: link(wing[i - 1]) ?? { type: 'link', label: 'The Archive', href: `${base}/lore/`, isCurrent: false, badge: undefined, attrs: {} },
    next: link(wing[i + 1]) ?? { type: 'link', label: `Back to the Archive${w ? `: ${w.title}` : ''}`, href: `${base}/lore/#${me.wing}`, isCurrent: false, badge: undefined, attrs: {} },
  };
});
