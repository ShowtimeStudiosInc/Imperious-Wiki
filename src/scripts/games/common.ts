// Shared helpers for the Break Room: saving, gem art, daily seeds, and achievements.

const BASE = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
export const gemImg = (slug: string) => `${BASE}/images/gemstones/${slug}.svg`;
export const pageUrl = (path: string) => `${BASE}${path}`;

export const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem('gx-' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem('gx-' + k, JSON.stringify(v)); } catch {} },
};

export const $ = (id: string) => document.getElementById(id)!;
export const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
export const fmt = (n: number): string => {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 100) return (Math.floor(n * 10) / 10).toString();
  if (n < 1e4) return Math.floor(n).toLocaleString('en-US');
  const k = Math.floor(Math.log10(n) / 3);
  return k < SUFFIX.length ? (n / Math.pow(1000, k)).toFixed(2) + SUFFIX[k] : n.toExponential(2).replace('+', '');
};

/** Seeded random numbers, so a daily board or card is the same for everyone. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** Today's date in the Gempire's home time zone (US Eastern), as YYYY-MM-DD. */
export function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }

export async function copy(text: string, btn?: HTMLElement) {
  try { await navigator.clipboard.writeText(text); if (btn) { const o = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = o), 1500); } } catch {}
}

// ---------- Achievements ----------
export type Ach = { id: string; game: string; name: string; text: string };
export const ACHIEVEMENTS: Ach[] = [
  { id: 'sim-first', game: 'Kindergarten Simulator', name: 'First Light', text: 'Grow your first gem.' },
  { id: 'sim-50', game: 'Kindergarten Simulator', name: 'Full Canyon', text: 'Have 50 gems working at once.' },
  { id: 'sim-perfect', game: 'Kindergarten Simulator', name: 'Highly Praised', text: 'Grow a Perfect Cut.' },
  { id: 'sim-sapphire', game: 'Kindergarten Simulator', name: 'Saw It Coming', text: 'Grow a Sapphire.' },
  { id: 'sim-planet', game: 'Kindergarten Simulator', name: 'Moving On', text: 'Spend your first planet.' },
  { id: 'sim-planet5', game: 'Kindergarten Simulator', name: 'Colonizer', text: 'Spend 5 planets.' },
  { id: 'sim-million', game: 'Kindergarten Simulator', name: 'Essence Baron', text: 'Hold 1,000,000 Essence at once.' },
  { id: 'sim-billion', game: 'Kindergarten Simulator', name: 'Essence Magnate', text: 'Hold 1 billion Essence at once.' },
  { id: 'sim-pearl', game: 'Kindergarten Simulator', name: 'Special Delivery', text: 'Catch a Wandering Pearl.' },
  { id: 'sim-research', game: 'Kindergarten Simulator', name: 'Well Read', text: 'Finish 15 research projects on one planet.' },
  { id: 'sim-100inj', game: 'Kindergarten Simulator', name: 'Pincushion', text: 'Have 100 injectors in one cliff.' },
  { id: 'sim-drill', game: 'Kindergarten Simulator', name: 'Sore Arms', text: 'Drill the cliff 500 times.' },
  { id: 'sim-high', game: 'Kindergarten Simulator', name: 'High Command', text: 'Grow a Hessonite or a Rutile.' },
  { id: 'sim-planet25', game: 'Kindergarten Simulator', name: 'Empire Builder', text: 'Spend 25 planets in one run.' },
  { id: 'sim-seal', game: 'Kindergarten Simulator', name: 'Sealed and Delivered', text: 'Earn a Diamond Seal.' },
  { id: 'sv-win', game: 'Kindergarten Survey', name: 'Site Cleared', text: 'Clear any survey.' },
  { id: 'sv-big', game: 'Kindergarten Survey', name: 'Whole Planet', text: 'Clear a Whole Planet survey.' },
  { id: 'sv-fast', game: 'Kindergarten Survey', name: 'Speed Surveyor', text: 'Clear a Canyon Wall in under 90 seconds.' },
  { id: 'sv-daily', game: 'Kindergarten Survey', name: 'Daily Duty', text: 'Clear a Daily Survey.' },
  { id: 'fu-agate', game: 'Fusion Ladder', name: 'Officer Material', text: 'Fuse an Agate.' },
  { id: 'fu-sapphire', game: 'Fusion Ladder', name: 'Blue Blood', text: 'Fuse a Sapphire.' },
  { id: 'fu-cz', game: 'Fusion Ladder', name: 'Grand Regent', text: 'Fuse a Cubic Zirconia.' },
  { id: 'fu-diamond', game: 'Fusion Ladder', name: 'Diamond', text: 'Fuse a Diamond.' },
  { id: 'mt-win', game: 'Facet Match', name: 'Sharp Eye', text: 'Clear a Facet Match board.' },
  { id: 'mt-12', game: 'Facet Match', name: 'Perfect Recall', text: 'Clear a board in 12 moves or fewer.' },
  { id: 'fd-fuse', game: 'Fusion Dance', name: 'In Sync', text: 'Finish a dance and fuse.' },
  { id: 'fd-perfect', game: 'Fusion Dance', name: 'Ballroom Star', text: 'Finish a dance with 90% or better.' },
  { id: 'fd-caught', game: 'Fusion Dance', name: 'Breach of Protocol', text: 'Get broken up by the court Agates.' },
  { id: 'bk-60', game: 'Bubble Keeper', name: 'Night Watch', text: 'Last 60 seconds in the Mausoleum.' },
  { id: 'bk-180', game: 'Bubble Keeper', name: 'Head Morganite', text: 'Last 3 minutes in the Mausoleum.' },
  { id: 'qz-10', game: 'Name That Gem', name: 'Gem Scholar', text: 'Get 10 right in a row.' },
  { id: 'qz-25', game: 'Name That Gem', name: 'Walking Archive', text: 'Get 25 right in a row.' },
  { id: 'tr-draw', game: 'Court Tarot', name: 'Seen the Cards', text: 'Draw your first daily card.' },
  { id: 'tr-7', game: 'Court Tarot', name: 'Regular', text: 'Draw cards on 7 different days.' },
  { id: 'st-buy', game: 'Approval Stocks', name: 'Investor', text: 'Buy your first shares.' },
  { id: 'st-up', game: 'Approval Stocks', name: 'In the Green', text: 'Get your total worth past 1,200 Chips.' },
  { id: 'rr-win', game: 'Rogue Run', name: 'Signal Sent', text: 'Build the communicator and call for help.' },
  { id: 'rr-lose', game: 'Rogue Run', name: 'Taken In', text: 'Get caught by the Maroon Outpost.' },
  { id: 'rr-storm', game: 'Rogue Run', name: 'Bad Company', text: 'Join up with the S.T.O.R.M. recruiter.' },
  { id: 'wr-first', game: 'Warp Runner', name: 'Warp Ready', text: 'Clear your first level of Warp Runner.' },
  { id: 'wr-all', game: 'Warp Runner', name: 'Colony Hopper', text: 'Clear every level of Warp Runner.' },
  { id: 'wr-big', game: 'Warp Runner', name: 'Shard Hunter', text: 'Find every big shard in Warp Runner.' },
  { id: 'af-first', game: 'ACT or FIGHT', name: 'One Down', text: 'Get past your first gem in ACT or FIGHT.' },
  { id: 'af-done', game: 'ACT or FIGHT', name: 'Out of Homeworld', text: 'Reach the warp pad in ACT or FIGHT.' },
  { id: 'af-kind', game: 'ACT or FIGHT', name: 'Nobody Poofed', text: 'Reach the warp pad without poofing anyone.' },
  { id: 'cp-day', game: 'Checkpoint', name: 'On Watch', text: 'Finish a day at the Checkpoint.' },
  { id: 'cp-perfect', game: 'Checkpoint', name: 'Not One Citation', text: 'Finish a Checkpoint day with no citations.' },
  { id: 'cp-all', game: 'Checkpoint', name: 'Full Week', text: 'Finish all five days at the Checkpoint.' },
  { id: 'du-first', game: 'Gem Duel', name: 'First Spar', text: 'Win a Gem Duel match.' },
  { id: 'du-champ', game: 'Gem Duel', name: 'Top of the Ladder', text: 'Beat The Officers in Gem Duel.' },
  { id: 'du-quartz', game: 'Gem Duel', name: 'Front Line Only', text: 'Beat The Officers with a team of only Quartz soldiers.' },
  { id: 'rim-boss', game: 'Rim Defense', name: 'Storm Breaker', text: 'Shoot down a S.T.O.R.M. Gunship.' },
  { id: 'rim-ten', game: 'Rim Defense', name: 'Still Flying', text: 'Reach wave 10 in Rim Defense.' },
  { id: 'rim-score', game: 'Rim Defense', name: 'Ace of the Rim', text: 'Score 25,000 in Rim Defense.' },
  { id: 'pp-clear', game: 'Pearl Patrol', name: 'Spotless', text: 'Clean a whole floor in Pearl Patrol.' },
  { id: 'pp-four', game: 'Pearl Patrol', name: 'Back to Your Posts', text: 'Send all four guards to their posts with one portrait.' },
  { id: 'pp-score', game: 'Pearl Patrol', name: 'Head Housekeeper', text: 'Score 10,000 in Pearl Patrol.' },
  { id: 'fd-chain3', game: 'Fusion Drop', name: 'Chain Reaction', text: 'Make a 3 chain in Fusion Drop.' },
  { id: 'fd-chain5', game: 'Fusion Drop', name: 'Kindergarten Cascade', text: 'Make a 5 chain in Fusion Drop.' },
  { id: 'fd-score', game: 'Fusion Drop', name: 'Fusion Expert', text: 'Score 20,000 in Fusion Drop.' },
  { id: 'bg-first', game: 'Board Games', name: 'Good Game', text: 'Win any board game against the computer.' },
  { id: 'bg-chess-hard', game: 'Board Games', name: 'Checkmate, S.T.O.R.M.', text: 'Beat the Hard computer at Court Chess.' },
  { id: 'bg-checkers-hard', game: 'Board Games', name: 'Clean Sweep', text: 'Beat the Hard computer at Shard Checkers.' },
  { id: 'bg-four-hard', game: 'Board Games', name: 'Four Rubies', text: 'Beat the Hard computer at Gem Drop.' },
  { id: 'bg-reversi-hard', game: 'Board Games', name: 'All That Shines', text: 'Beat the Hard computer at Shine.' },
  { id: 'bg-mancala-hard', game: 'Board Games', name: 'Full Kindergarten', text: 'Beat the Hard computer at Shard Holes.' },
  { id: 'bg-fleet-hard', game: 'Board Games', name: 'Admiral', text: 'Beat the Hard computer at Fleet Hunt.' },
  { id: 'bg-colony-hard', game: 'Board Games', name: 'Charter Approved', text: 'Beat the Hard Overseers at Colony Charter.' },
  { id: 'bg-holdings-hard', game: 'Board Games', name: 'Hostile Takeover', text: 'Beat the Hard Overseers at Court Holdings.' },
  { id: 'bg-facet-hard', game: 'Board Games', name: 'Empty Hands', text: 'Win a game of Last Facet against Hard opponents.' },
];
let toastEl: HTMLElement | null = null;
const listeners: Array<() => void> = [];
export function onAch(fn: () => void) { listeners.push(fn); }
export function unlocked(): Record<string, string> { return store.get<Record<string, string>>('ach', {}); }
export function unlock(id: string) {
  const got = unlocked();
  if (got[id]) return;
  const a = ACHIEVEMENTS.find((x) => x.id === id); if (!a) return;
  got[id] = today(); store.set('ach', got);
  if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'gx-toast'; document.body.append(toastEl); }
  toastEl.innerHTML = `<span>Achievement</span><b>${esc(a.name)}</b><i>${esc(a.text)}</i>`;
  toastEl.classList.add('on');
  setTimeout(() => toastEl?.classList.remove('on'), 3500);
  listeners.forEach((f) => f());
}
