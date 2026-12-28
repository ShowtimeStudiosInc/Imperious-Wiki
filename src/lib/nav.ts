/** Astrid, the server's combat bot, has its own website for characters, items and abilities. */
export const ASTRID_URL = 'https://project-astrid-production.up.railway.app/';

/** The Discord server invite, for the Join button in the top bar and on the home page. */
export const DISCORD_INVITE_URL = 'https://discord.gg/GQk56aysJA';

/** The wiki's main menu. `short` is shown instead of `label` on narrow screens.
 * Every top bar (site pages, Rules/Lore docs, Diamond and Regent pages) reads this list.
 * `children` makes a dropdown under that item. */
export const NAV: { href: string; label: string; short?: string; key: string; children?: { href: string; label: string; key: string }[] }[] = [
  { href: '/start-here/', label: 'Start Here', key: 'start' },
  { href: '/gem-types/', label: 'Gem-Types', key: 'gem-types' },
  { href: '/diamonds/', label: 'Diamonds', key: 'diamonds' },
  { href: '/rules/overview/', label: 'Rules', key: 'rules' },
  { href: '/lore/', label: 'Lore', key: 'lore' },
  { href: '/events/', label: 'World', key: 'world', children: [
    { href: '/events/', label: 'Events', key: 'events' },
    { href: '/timeline/', label: 'Timeline', key: 'timeline' },
    { href: '/tv/', label: 'Holovision', key: 'tv' },
    { href: '/news/', label: 'The Homeworld Times', key: 'news' },
    { href: '/approval-rating/', label: 'Diamond Approval Rating', key: 'approval' },
  ] },
  { href: '/gem-builder/', label: 'Submission Builder', short: 'Builder', key: 'builder' },
];

/** Which menu item a page belongs to, from its path. */
export function navKey(pathname: string): string | undefined {
  const p = pathname.toLowerCase();
  if (p.includes('/gem-builder/') || p.includes('/skills/') && !p.includes('/rules/')) return 'builder';
  if (p.includes('/gem-types/') || p.includes('/gem/') || p.includes('/abilities/')) return 'gem-types';
  if (p.includes('/diamonds/') || p.includes('/regents/')) return 'diamonds';
  if (p.includes('/start-here/')) return 'start';
  if (p.includes('/rules/')) return 'rules';
  if (p.includes('/lore/')) return 'lore';
  if (p.includes('/events/') || p.includes('/timeline/') || p.includes('/tv/') || p.includes('/news/') || p.includes('/approval-rating/')) return 'world';
  if (p.includes('/gem-builder/') || p.includes('/workshop/') || p.includes('/dictionary/')) return 'builder';
  return undefined;
}
