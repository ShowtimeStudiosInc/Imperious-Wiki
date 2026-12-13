// The shared frame every board game sits in: opponent level, a New game button, your record,
// a status line, the board, and a side panel for extra controls.

import { store, unlock } from '../common';

export type Level = 0 | 1 | 2;
export const LEVELS = ['Easy', 'Normal', 'Hard'] as const;

export interface Shell {
  root: HTMLElement;
  board: HTMLElement;
  side: HTMLElement;
  say(text: string): void;
  level(): Level;
  onNew(f: () => void): void;
  /** Record the end of a game and unlock achievements. */
  end(result: 'win' | 'loss' | 'draw'): void;
  /** Run the computer's move after a short pause, so you can see it happen. */
  think(f: () => void, ms?: number): void;
}

export function shell(root: HTMLElement, key: string, opts: { levelLabel?: string } = {}): Shell {
  root.innerHTML = `
    <div class="bg-bar">
      <label>${opts.levelLabel ?? 'Opponent'} <select class="bg-level">${LEVELS.map((l, i) => `<option value="${i}">${l}</option>`).join('')}</select></label>
      <button type="button" class="bg-new">New game</button>
      <span class="bg-score"></span>
    </div>
    <p class="bg-status" aria-live="polite"></p>
    <div class="bg-wrap"><div class="bg-board"></div><div class="bg-side"></div></div>`;
  const sel = root.querySelector<HTMLSelectElement>('.bg-level')!;
  const status = root.querySelector<HTMLElement>('.bg-status')!;
  const scoreEl = root.querySelector<HTMLElement>('.bg-score')!;
  const rec = store.get(`bg-${key}`, { w: 0, l: 0, d: 0, level: 1 });
  sel.value = String(rec.level ?? 1);
  const showScore = () => { scoreEl.textContent = `Wins ${rec.w} · Losses ${rec.l} · Draws ${rec.d}`; };
  showScore();
  let newFn = () => {};
  let timer = 0;
  sel.addEventListener('change', () => { rec.level = Number(sel.value); store.set(`bg-${key}`, rec); newFn(); });
  root.querySelector('.bg-new')!.addEventListener('click', () => { clearTimeout(timer); newFn(); });
  return {
    root,
    board: root.querySelector('.bg-board')!,
    side: root.querySelector('.bg-side')!,
    say: (t) => { status.textContent = t; },
    level: () => Number(sel.value) as Level,
    onNew: (f) => { newFn = () => { clearTimeout(timer); f(); }; },
    end(result) {
      if (result === 'win') rec.w++; else if (result === 'loss') rec.l++; else rec.d++;
      store.set(`bg-${key}`, rec); showScore();
      if (result === 'win') { unlock('bg-first'); if (Number(sel.value) === 2) unlock(`bg-${key}-hard`); }
    },
    think(f, ms = 380) { clearTimeout(timer); timer = window.setTimeout(f, ms); },
  };
}

/** Pick one item from a list at random. */
export const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
/** Shuffle a copy of a list. */
export function shuffled<T>(a: T[]): T[] { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
