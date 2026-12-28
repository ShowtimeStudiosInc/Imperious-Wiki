// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// SITE and BASE come from the GitHub Action (see .github/workflows/deploy.yml).
// For a custom domain, set SITE to the domain and BASE to "/".
const site = process.env.SITE || 'https://showtimestudiosinc.github.io';
const base = process.env.BASE || '/';

export default defineConfig({
  redirects: { '/popularity': '/approval-rating', '/lore/overview': '/lore/', '/start-here/welcome/': '/start-here/' },
  site,
  base,
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: 'Imperious Authorities',
      description: 'The rulebook and setting wiki for the Imperious Authorities roleplay.',
      logo: { light: './src/assets/logo-dark.png', dark: './src/assets/logo-white.png', alt: 'Imperious Authorities logo' },
      favicon: '/favicon.png',
      customCss: ['./src/styles/starlight.css', './src/styles/seasons.css'],
      components: {
        Footer: './src/components/GlossaryFooter.astro',
        ThemeProvider: './src/components/ThemeProvider.astro',
        ThemeSelect: './src/components/ThemeSelect.astro',
        Header: './src/components/Header.astro',
        PageTitle: './src/components/PageTitle.astro',
      },
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: new URL((base.endsWith('/') ? base : base + '/') + 'images/brand/og-logo.png', site).href } },
        { tag: 'link', attrs: { rel: 'preconnect', href: 'https://fonts.googleapis.com' } },
        { tag: 'link', attrs: { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@400;700&family=Inter:wght@400;500;600&display=swap' } },
      ],
      routeMiddleware: './src/routeData.ts',
      sidebar: [
        { label: 'Start Here', items: [
          { autogenerate: { directory: 'start-here' } },
          { label: 'Templates', link: '/rules/templates/' },
          { label: 'Submission Builder', link: '/gem-builder/' },
        ] },
        { label: 'Gem-Types', link: '/gem-types/' },
        { label: 'Know Your Diamond', link: '/diamonds/' },
        { label: 'Rules', items: [{ autogenerate: { directory: 'rules' } }] },
        {
          label: 'Lore',
          items: [
            { label: 'The Archive', link: '/lore/' },
            { label: 'Timeline', link: '/timeline/' },
            { label: 'Factions', collapsed: false, items: [{ autogenerate: { directory: 'lore/factions' } }] },
            { label: 'Gempire Life', collapsed: false, items: [{ autogenerate: { directory: 'lore/gempire-life' } }] },
            { label: 'How Gems Work', collapsed: false, items: [{ autogenerate: { directory: 'lore/how-gems-work' } }] },
            { label: 'Wildlife & Ships', collapsed: false, items: [{ autogenerate: { directory: 'lore/world' } }] },
            { label: 'Earth', collapsed: false, items: [{ autogenerate: { directory: 'lore/earth' } }] },
            { label: 'Nuggets of Lore', link: '/lore/nuggets/' },
            { label: 'Height Chart', link: '/lore/height-chart/' },
            { label: 'Glossary', link: '/lore/glossary/' },
          ],
        },
        { label: 'World', items: [
          { label: 'Events', link: '/events/' },
          { label: 'Timeline', link: '/timeline/' },
          { label: 'Holovision', link: '/tv/' },
          { label: 'The Homeworld Times', link: '/news/' },
          { label: 'Diamond Approval Rating', link: '/approval-rating/' },
        ] },
      ],
    }),
  ],
});
