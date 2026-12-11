// Approval Stocks: play-money shares in the Diamonds and Grand Regents. Prices are their live
// Approval Rating, which the wiki's world events move every couple of hours.
import { $, esc, store, unlock } from './common';

export type StockRow = { slug: string; name: string; score: number; change: number; trend: number[]; color: string; group: string };
type Hold = Record<string, { shares: number; cost: number }>;

export function initStocks(rows: StockRow[], updated: string) {
  const list = $('st-list'), wallet = $('st-wallet');
  let chips = store.get<number>('stocks-chips', 1000), hold = store.get<Hold>('stocks-hold', {});
  const price = (r: StockRow) => r.score;
  const save = () => { store.set('stocks-chips', chips); store.set('stocks-hold', hold); };
  function spark(pts: number[], color: string) {
    if (pts.length < 2) return '';
    const min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1;
    const d = pts.map((p, i) => `${(i / (pts.length - 1)) * 100},${30 - ((p - min) / span) * 26 - 2}`).join(' ');
    return `<svg viewBox="0 0 100 30" preserveAspectRatio="none"><polyline points="${d}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function render() {
    const worth = chips + rows.reduce((s, r) => s + (hold[r.slug]?.shares ?? 0) * price(r), 0);
    if (worth >= 1200) unlock('st-up');
    wallet.innerHTML = `<div><span>Chips</span><b>${Math.floor(chips)}</b></div><div><span>Total worth</span><b class="${worth >= 1000 ? 'up' : 'down'}">${Math.floor(worth)}</b></div><div><span>Prices as of</span><b>${esc(updated)}</b></div>`;
    let lastGroup = '';
    list.innerHTML = rows.map((r) => {
      const h = hold[r.slug], p = price(r);
      const head = r.group !== lastGroup ? `<h3 class="st-group">${esc(r.group)}</h3>` : ''; lastGroup = r.group;
      const gain = h ? Math.round((p - h.cost) * h.shares) : 0;
      return `${head}<div class="st-row" style="--c:${r.color}"><div class="st-name"><b>${esc(r.name)}</b><span class="${r.change > 0 ? 'up' : r.change < 0 ? 'down' : ''}">${p} ${r.change > 0 ? '▲' + r.change : r.change < 0 ? '▼' + -r.change : '–'}</span></div>
        <div class="st-spark">${spark(r.trend, r.color)}</div>
        <div class="st-own">${h ? `${h.shares} owned · <span class="${gain >= 0 ? 'up' : 'down'}">${gain >= 0 ? '+' : ''}${gain}</span>` : '<span class="dim">None owned</span>'}</div>
        <div class="st-btns"><button type="button" data-buy="${r.slug}" ${chips < p ? 'disabled' : ''}>Buy</button><button type="button" data-sell="${r.slug}" ${h ? '' : 'disabled'}>Sell</button></div></div>`;
    }).join('');
  }
  list.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null; if (!b || b.disabled) return;
    const slug = b.dataset.buy ?? b.dataset.sell!, r = rows.find((x) => x.slug === slug)!; const p = price(r);
    if (b.dataset.buy) {
      if (chips < p) return; chips -= p;
      const h = (hold[slug] ??= { shares: 0, cost: 0 }); h.cost = (h.cost * h.shares + p) / (h.shares + 1); h.shares++;
      unlock('st-buy');
    } else {
      const h = hold[slug]; if (!h) return; chips += p; h.shares--; if (!h.shares) delete hold[slug];
    }
    save(); render();
  });
  $('st-reset').addEventListener('click', () => { if (confirm('Sell everything and start again with 1,000 Chips?')) { chips = 1000; hold = {}; save(); render(); } });
  render();
}
