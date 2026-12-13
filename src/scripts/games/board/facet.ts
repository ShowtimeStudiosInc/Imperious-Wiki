// Last Facet: a color-matching card game against three computer players.
//
// Play a card that matches the top card's color, number or symbol. Poof skips the next player, Warp turns the
// direction around, +2 makes the next player draw two and lose their turn. Prisms are wild: you pick the new
// color, and a Prism +4 also makes the next player draw four. Can't play? Draw one card.
// When you get down to one card, press "Last Facet!" or anyone who notices can make you draw two.
// First to empty their hand wins.

import { shell, shuffled, pick, type Level } from './shell';

type Color = 'ruby' | 'sapphire' | 'peridot' | 'citrine';
type Face = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'skip' | 'rev' | 'd2' | 'wild' | 'w4';
interface Card { id: number; c: Color | null; f: Face }
const COLORS: Color[] = ['ruby', 'sapphire', 'peridot', 'citrine'];
const COL: Record<Color, { name: string; hex: string }> = {
  ruby: { name: 'Ruby', hex: '#e0444c' },
  sapphire: { name: 'Sapphire', hex: '#3f7fe0' },
  peridot: { name: 'Peridot', hex: '#4fb85f' },
  citrine: { name: 'Citrine', hex: '#e8b828' },
};
const SYM: Record<Face, string> = { 0: '0', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', skip: '⊘', rev: '⇄', d2: '+2', wild: '✦', w4: '+4' };
const FACE_NAME: Record<string, string> = { skip: 'Poof', rev: 'Warp', d2: '+2', wild: 'Prism', w4: 'Prism +4' };
const cardName = (c: Card) => (c.c ? `${COL[c.c].name} ${FACE_NAME[c.f] ?? c.f}` : FACE_NAME[c.f]);
const isAction = (f: Face) => f === 'skip' || f === 'd2' || f === 'w4';
const STOP = Symbol('stop');

function makeDeck(): Card[] {
  const d: Card[] = [];
  let id = 0;
  for (const c of COLORS) {
    d.push({ id: id++, c, f: '0' });
    for (const f of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'rev', 'd2'] as Face[]) { d.push({ id: id++, c, f }); d.push({ id: id++, c, f }); }
  }
  for (let k = 0; k < 4; k++) { d.push({ id: id++, c: null, f: 'wild' }); d.push({ id: id++, c: null, f: 'w4' }); }
  return shuffled(d);
}

interface Seat { name: string; color: string; ai: boolean; hand: Card[]; called: boolean; lacks: Set<Color> }

export function initFacet(root: HTMLElement) {
  const sh = shell(root, 'facet', { levelLabel: 'Opponents' });
  sh.board.innerHTML = '<div class="fa-table"></div>';
  const table = sh.board.querySelector<HTMLElement>('.fa-table')!;

  let seats: Seat[] = [];
  let draw: Card[] = [], discard: Card[] = [];
  let color: Color = 'ruby', dir = 1, cur = 0, gid = 0, over = false;
  let phase: 'play' | 'drawn' | 'color' | 'wait' | 'over' = 'wait';
  let drawn: Card | null = null, pendingWild: Card | null = null;
  let catchable = -1, log: string[] = [], result = '';

  const wait = (ms: number) => new Promise<void>((res, rej) => { const g = gid; setTimeout(() => (g === gid ? res() : rej(STOP)), ms); });
  const run = (f: () => Promise<void>) => { f().catch((e) => { if (e !== STOP) throw e; }); };
  const note = (t: string) => { log.unshift(t); log = log.slice(0, 8); };
  const top = () => discard[discard.length - 1];
  const playable = (c: Card) => c.c === null || c.c === color || c.f === top().f;
  const step = (from: number, n = 1) => (((from + dir * n) % 4) + 4) % 4;

  function takeCards(pi: number, n: number): Card[] {
    const s = seats[pi], got: Card[] = [];
    for (let k = 0; k < n; k++) {
      if (!draw.length) {
        if (discard.length <= 1) break;
        const keep = discard.pop()!;
        draw = shuffled(discard); discard = [keep];
      }
      const c = draw.pop()!;
      s.hand.push(c); got.push(c);
    }
    if (s.hand.length !== 1) s.called = false;
    if (pi === 0) sortHand();
    return got;
  }
  function sortHand() {
    const order = (c: Card) => (c.c ? COLORS.indexOf(c.c) : 4) * 20 + Object.keys(SYM).indexOf(c.f);
    seats[0].hand.sort((a, b) => order(a) - order(b));
  }

  // ---------- computer choices ----------
  function bestColor(pi: number): Color {
    const lv = sh.level(), hand = seats[pi].hand, nxt = seats[step(pi)];
    if (lv === 0) return pick(COLORS);
    const score = (c: Color) => hand.filter((h) => h.c === c).length * 3 + (lv === 2 && nxt.lacks.has(c) ? 4 : 0) + Math.random() * 0.5;
    return COLORS.reduce((a, b) => (score(b) > score(a) ? b : a));
  }
  function chooseCard(pi: number, legal: Card[]): Card {
    const lv = sh.level(), hand = seats[pi].hand;
    if (lv === 0) return pick(legal);
    const nextN = seats[step(pi)].hand.length, prevN = seats[step(pi, -1)].hand.length;
    const nxt = seats[step(pi)];
    const score = (c: Card) => {
      let s = Math.random();
      const after = c.c ?? bestColor(pi);
      s += hand.filter((h) => h !== c && h.c === after).length * 3;
      if (isAction(c.f)) s += nextN <= 2 ? 50 : 4;
      if (c.f === 'd2' || c.f === 'w4') s += nextN <= 2 ? 10 : 0;
      if (c.c === null) s += hand.length <= 2 ? 10 : -30;
      if (c.f === 'w4') s -= hand.length <= 2 ? 0 : 10;
      if (lv === 2) {
        if (nxt.lacks.has(after)) s += 15;
        if (c.f === 'rev') s += prevN > nextN ? 8 : -4;
        if (/\d/.test(c.f)) s += Number(c.f) / 10; // dump high numbers first
      }
      return s;
    };
    return legal.reduce((a, b) => (score(b) > score(a) ? b : a));
  }

  // ---------- playing ----------
  async function play(pi: number, card: Card, chosen?: Color) {
    const s = seats[pi];
    s.hand.splice(s.hand.indexOf(card), 1);
    discard.push(card);
    color = card.c ?? chosen ?? bestColor(pi);
    if (card.c) s.lacks.delete(card.c);
    catchable = -1;
    note(`${s.name} played ${cardName(card)}${card.c ? '' : `, choosing ${COL[color].name}`}.`);
    phase = 'wait'; drawn = null;
    render();
    if (!s.hand.length) { finish(pi); return; }
    if (s.hand.length === 1) {
      if (s.ai) {
        if (Math.random() < [0.6, 0.85, 1][sh.level()]) { s.called = true; note(`${s.name}: "Last Facet!"`); }
        else catchable = pi;
      } else if (!s.called) {
        await wait(600);
        const catcher = [1, 2, 3].find(() => Math.random() < [0.35, 0.65, 0.9][sh.level()]);
        if (catcher) { note(`${seats[catcher].name} caught you without calling Last Facet. Draw 2.`); takeCards(0, 2); }
      }
      render();
    }
    let skip = false;
    if (card.f === 'rev') dir = -dir;
    if (card.f === 'skip') { skip = true; note(`${seats[step(pi)].name} is skipped.`); }
    if (card.f === 'd2' || card.f === 'w4') {
      const n = card.f === 'd2' ? 2 : 4, t = step(pi);
      takeCards(t, n); skip = true;
      note(`${seats[t].name} draws ${n} and is skipped.`);
    }
    cur = step(pi, skip ? 2 : 1);
    render();
    await wait(seats[cur].ai ? 750 : 250);
    turn();
  }

  function turn() {
    if (over) return;
    if (seats[cur].ai) run(() => aiTurn(cur));
    else { phase = 'play'; render(); }
  }

  async function aiTurn(pi: number) {
    const s = seats[pi], lv = sh.level();
    if (catchable >= 0 && catchable !== pi && seats[catchable].hand.length === 1 && Math.random() < [0.1, 0.3, 0.6][lv]) {
      note(`${s.name} caught ${seats[catchable].name} without calling Last Facet. Draw 2.`);
      takeCards(catchable, 2); catchable = -1; render(); await wait(500);
    }
    const legal = s.hand.filter(playable);
    if (legal.length) { await play(pi, chooseCard(pi, legal)); return; }
    s.lacks.add(color);
    const got = takeCards(pi, 1)[0];
    note(`${s.name} drew a card.`);
    render();
    await wait(500);
    if (got && playable(got) && (lv > 0 || Math.random() < 0.8)) { await play(pi, got); return; }
    cur = step(pi);
    await wait(seats[cur].ai ? 500 : 150);
    turn();
  }

  function finish(pi: number) {
    over = true; phase = 'over';
    if (pi === 0) { result = 'You played your last card. You win!'; sh.end('win'); }
    else { result = `${seats[pi].name} played their last card and wins.`; sh.end('loss'); }
    render();
  }

  // ---------- drawing ----------
  function cardHtml(c: Card, cls = '', attrs = '') {
    const bg = c.c ? COL[c.c].hex : '#1b1830';
    return `<button type="button" class="fa-card ${c.c ? '' : 'wild'} ${cls}" style="--cc:${bg}" ${attrs} aria-label="${cardName(c)}"><i>${SYM[c.f]}</i><b>${SYM[c.f]}</b><i class="br">${SYM[c.f]}</i></button>`;
  }
  function render() {
    const you = seats[0];
    const opps = [1, 2, 3].map((k) => {
      const s = seats[k];
      const backs = '<span class="fa-back"></span>'.repeat(Math.min(s.hand.length, 12));
      return `<div class="fa-opp ${cur === k && !over ? 'turn' : ''}" style="--pc:${s.color}">
        <span class="fa-name">${s.name} <small>${s.hand.length} card${s.hand.length === 1 ? '' : 's'}</small></span>
        <span class="fa-backs">${backs}</span>
        ${s.called && s.hand.length === 1 ? '<span class="fa-call">Last Facet!</span>' : ''}
        ${catchable === k && s.hand.length === 1 ? `<button type="button" class="bg-btn fa-catch" data-catch="${k}">Catch ${s.name}!</button>` : ''}
      </div>`;
    }).join('');
    const myTurn = cur === 0 && !over;
    const hand = you.hand.map((c) => {
      const can = myTurn && (phase === 'play' ? playable(c) : phase === 'drawn' && c === drawn);
      return cardHtml(c, can ? 'can' : myTurn && phase !== 'wait' ? 'dim' : '', `data-card="${c.id}" ${can ? '' : 'tabindex="-1"'}`);
    }).join('');
    let ctrl = '';
    if (phase === 'color') ctrl = `<span>Pick a color:</span>${COLORS.map((c) => `<button type="button" class="fa-pick" data-color="${c}" style="--cc:${COL[c].hex}">${COL[c].name}</button>`).join('')}`;
    else if (phase === 'drawn') ctrl = '<button type="button" class="bg-btn" data-act="keep">Keep it and pass</button>';
    if (myTurn && (phase === 'play' || phase === 'drawn') && you.hand.length === 2 && !you.called) ctrl += ' <button type="button" class="bg-btn fa-lf" data-act="call">Last Facet!</button>';
    if (you.called && you.hand.length <= 2) ctrl += ' <span class="fa-call">You called Last Facet!</span>';
    table.innerHTML = `
      <div class="fa-opps">${opps}</div>
      <div class="fa-mid">
        <button type="button" class="fa-deck ${myTurn && phase === 'play' ? 'can' : ''}" data-act="draw" aria-label="Draw a card"><span>${draw.length}</span></button>
        ${top() ? cardHtml(top(), 'fa-top', 'tabindex="-1"') : ''}
        <div class="fa-now"><span class="fa-swatch" style="--cc:${COL[color].hex}"></span>${COL[color].name}<span class="fa-dir">${dir === 1 ? '↻' : '↺'}</span></div>
      </div>
      <div class="fa-ctrl">${ctrl}</div>
      <div class="fa-hand ${cur === 0 && !over ? 'turn' : ''}">${hand}</div>`;
    sh.side.innerHTML = `
      <h3>What happened</h3>
      <ol class="co-log">${log.map((l) => `<li>${l}</li>`).join('')}</ol>
      <details class="co-rules" open><summary>How to play</summary>
        <p>Match the top card's color, number or symbol. Prisms (✦) match anything and you pick the new color.</p>
        <p><b>⊘ Poof</b> skips the next player. <b>⇄ Warp</b> turns the play direction around. <b>+2</b> makes the next player draw two and miss their turn. <b>Prism +4</b> is a Prism that also makes the next player draw four and miss their turn.</p>
        <p>Can't play, or don't want to? Tap the deck to draw one card. If it fits, you can play it right away.</p>
        <p>When you have two cards and are about to play one, press <b>Last Facet!</b> If you forget, the others can catch you and you draw two. Catch them back the same way.</p>
        <p>First to play their last card wins.</p>
      </details>`;
    if (over) sh.say(result);
    else if (cur === 0) sh.say(phase === 'color' ? 'Pick the new color.' : phase === 'drawn' ? 'You drew a card that fits. Play it or keep it.' : `Your turn. Play a ${COL[color].name} card or a ${SYM[top().f]}, or draw.`);
    else sh.say(`${seats[cur].name} is playing.`);
  }

  table.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-card],[data-act],[data-color],[data-catch]');
    if (!t || over) return;
    const you = seats[0];
    if (t.dataset.catch) {
      const k = Number(t.dataset.catch);
      if (catchable === k && seats[k].hand.length === 1) { note(`You caught ${seats[k].name}! They draw 2.`); takeCards(k, 2); catchable = -1; render(); }
      return;
    }
    if (cur !== 0) return;
    if (t.dataset.act === 'call') { you.called = true; note('You: "Last Facet!"'); render(); return; }
    if (t.dataset.color && phase === 'color' && pendingWild) { const c = pendingWild; pendingWild = null; run(() => play(0, c, t.dataset.color as Color)); return; }
    if (t.dataset.act === 'draw' && phase === 'play') {
      if (you.hand.some(playable) === false) you.lacks.add(color);
      drawn = takeCards(0, 1)[0] ?? null;
      note('You drew a card.');
      if (drawn && playable(drawn)) { phase = 'drawn'; render(); }
      else { drawn = null; phase = 'wait'; cur = step(0); render(); run(async () => { await wait(600); turn(); }); }
      return;
    }
    if (t.dataset.act === 'keep' && phase === 'drawn') { drawn = null; phase = 'wait'; cur = step(0); note('You kept the card.'); render(); run(async () => { await wait(600); turn(); }); return; }
    if (t.dataset.card) {
      const c = you.hand.find((h) => h.id === Number(t.dataset.card));
      if (!c) return;
      const ok = phase === 'play' ? playable(c) : phase === 'drawn' && c === drawn;
      if (!ok) return;
      if (c.c === null) { pendingWild = c; phase = 'color'; render(); return; }
      run(() => play(0, c));
    }
  });

  function newGame() {
    gid++; over = false; result = ''; catchable = -1; drawn = null; pendingWild = null; dir = 1; cur = 0;
    seats = [
      { name: 'You', color: '#f2cd6a', ai: false },
      { name: 'Agate', color: '#ff8a5c', ai: true },
      { name: 'Jasper', color: '#e05a4a', ai: true },
      { name: 'Zircon', color: '#6fd0ff', ai: true },
    ].map((s) => ({ ...s, hand: [], called: false, lacks: new Set<Color>() }));
    draw = makeDeck(); discard = [];
    for (let k = 0; k < 7; k++) for (let p = 0; p < 4; p++) seats[p].hand.push(draw.pop()!);
    sortHand();
    // The first face-up card is always a number card.
    let first = draw.pop()!;
    while (!/\d/.test(first.f)) { draw.unshift(first); first = draw.pop()!; }
    discard.push(first); color = first.c!;
    log = [`The first card is ${cardName(first)}. You go first.`];
    phase = 'play';
    render();
  }
  sh.onNew(newGame);
  newGame();
}

export type { Level };
