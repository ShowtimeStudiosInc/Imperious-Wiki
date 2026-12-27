/**
 * The What's New page: update log lines from recent commits, in the same format the Discord
 * announcer posts ("<Content> was added at [Place](https://...)"). Read from git at build time,
 * so the deploy checks out enough history (see .github/workflows/deploy.yml).
 */
import { execSync } from 'node:child_process';
import { url } from './gems';

const LINE = /^(.+?) (was|were) (updated|added) at \[([^\]]+)\]\((https?:\/\/[^)\s]+)\)\s*$/;
const LIVE = /^https?:\/\/[^/]+\.github\.io\/Imperious-Wiki\//i;

export interface Change { what: string; verb: 'added' | 'updated'; place: string; href: string }
export interface ChangeDay { date: string; label: string; items: Change[] }

export function recentChanges(days = 45): ChangeDay[] {
  let raw = '';
  try {
    raw = execSync(`git log --since="${days} days ago" --format=%ad%x1f%B%x1e --date=short`, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch { return []; }
  const byDate = new Map<string, Change[]>();
  const seen = new Set<string>();
  for (const rec of raw.split('\x1e')) {
    const [date, body] = rec.trim().split('\x1f');
    if (!date || !body) continue;
    for (const line of body.split('\n')) {
      const t = line.trim().replace(/^[-*]\s*/, '');
      const m = t.match(LINE);
      if (!m || !LIVE.test(m[5]) || seen.has(t)) continue;
      seen.add(t);
      const path = '/' + m[5].replace(LIVE, '');
      if (!byDate.has(date)) byDate.set(date, []);
      byDate.get(date)!.push({ what: m[1], verb: m[3] as 'added' | 'updated', place: m[4], href: url(path) });
    }
  }
  return [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([date, items]) => ({
    date, items: items.reverse(),
    label: new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }),
  }));
}
