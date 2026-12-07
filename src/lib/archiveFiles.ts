/**
 * Agency Archive files (src/data/archive-files/*.yml). Seals are decided when
 * the site is built: a seal that has not opened is replaced by a black bar,
 * and its words never reach the page. The site rebuilds every couple of hours,
 * so date seals open on their day.
 */
import { load } from 'js-yaml';
import fs from 'node:fs';
import path from 'node:path';

const DIR = 'src/data/archive-files';

export interface Seal { text?: string; length?: number; opens?: 'manual' | 'date' | 'event'; open?: boolean; date?: string | Date; event?: string }
export type Piece = { kind: 'text'; text: string } | { kind: 'open'; text: string; how: string } | { kind: 'sealed'; length: number };
export interface Addendum { author: string; role: string; paras: Piece[][]; sign: string }
export interface ArchiveFile {
  slug: string; id: string; title: string; alias: string; subject: string; classification: string; aggression: string; containment: string; opened: string; summary: string;
  image: string | null; caption: string;
  sections: { heading: string; paras: Piece[][] }[];
  addenda: Addendum[];
  sealed: number; declassified: number;
}

function happened(): Set<string> {
  const f = path.join(DIR, 'happened.yml');
  if (!fs.existsSync(f)) return new Set();
  const d = load(fs.readFileSync(f, 'utf8')) as { happened?: string[] } | null;
  return new Set((d?.happened ?? []).map(String));
}

const day = (d: string | Date) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));

function isOpen(s: Seal, done: Set<string>, today: string): string | null {
  if (!s.text) return null; // nothing written yet: stays sealed
  if ((s.opens ?? 'manual') === 'manual') return s.open ? 'Declassified' : null;
  if (s.opens === 'date' && s.date && today >= day(s.date)) return `Declassified ${day(s.date)}`;
  if (s.opens === 'event' && s.event && done.has(s.event)) return 'Declassified after the events of the story';
  return null;
}

export function getArchiveFiles(): ArchiveFile[] {
  const done = happened();
  const today = new Date().toISOString().slice(0, 10);
  const files: ArchiveFile[] = [];
  for (const name of fs.readdirSync(DIR).filter((n) => n.endsWith('.yml') && !n.startsWith('_') && n !== 'happened.yml')) {
    const raw = load(fs.readFileSync(path.join(DIR, name), 'utf8')) as any;
    const seals: Record<string, Seal> = raw.seals ?? {};
    let sealed = 0, declassified = 0;
    const para = (p: unknown) => {
        if (typeof p !== 'string') throw new Error(`Archive file ${name}: a paragraph is not plain text. Put quotes around any paragraph that contains ": ".`);
        const out: Piece[] = [];
        for (const part of String(p).split(/(\[\[[a-z0-9-]+\]\])/)) {
          const m = part.match(/^\[\[([a-z0-9-]+)\]\]$/);
          if (!m) { if (part) out.push({ kind: 'text', text: part }); continue; }
          const s = seals[m[1]];
          if (!s) throw new Error(`Archive file ${name}: no seal named "${m[1]}"`);
          const how = isOpen(s, done, today);
          if (how) { declassified++; out.push({ kind: 'open', text: s.text!, how }); }
          else { sealed++; out.push({ kind: 'sealed', length: Math.max(4, Math.min(80, s.length ?? s.text?.length ?? 20)) }); }
        }
        return out;
    };
    const sections = (raw.sections ?? []).map((sec: any) => ({ heading: String(sec.heading ?? ''), paras: (sec.paras ?? []).map(para) }));
    const addenda: Addendum[] = (raw.addenda ?? []).map((a: any) => ({
      author: String(a.author ?? ''), role: String(a.role ?? ''), paras: (a.paras ?? []).map(para), sign: String(a.sign ?? ''),
    }));
    files.push({
      slug: name.replace(/\.yml$/, ''), id: String(raw.id), title: String(raw.title), alias: String(raw.alias ?? ''), subject: String(raw.subject ?? ''),
      classification: String(raw.classification ?? 'Restricted'), aggression: String(raw.aggression ?? ''), containment: String(raw.containment ?? ''), opened: String(raw.opened ?? ''),
      summary: String(raw.summary ?? ''), image: raw.image ? String(raw.image) : null, caption: String(raw.caption ?? 'No Image on File'),
      sections, addenda, sealed, declassified,
    });
  }
  return files.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}
