// Court Tarot: one card a day, read the way Carolina reads them at her stall.
import { $, esc, hash, rng, store, today, unlock, copy } from './common';

const DECK: Array<{ name: string; glyph: string; up: string; down: string }> = [
  { name: 'Diamond', glyph: '◆', up: 'Someone above you is paying attention. Do the work well today, because it will be noticed.', down: 'Someone above you is paying attention, and not in a good way. Keep your head down until it passes.' },
  { name: 'Cubic Zirconia', glyph: '◇', up: 'A message from on high is coming your way. It sounds bigger than it is.', down: 'Someone is speaking for a power they don\'t really have. Check before you obey.' },
  { name: 'Kindergarten', glyph: '⛰', up: 'Something new is growing. Give it time and leave it alone.', down: 'You are draining something to build something else. Make sure it\'s worth it.' },
  { name: 'Injector', glyph: '⚲', up: 'Plant the idea today. It won\'t come out of the wall for a while.', down: 'You planted something in the wrong place. It can still be moved.' },
  { name: 'Pearl', glyph: '○', up: 'A helper who never asks for credit deserves your thanks. You know who.', down: 'Someone is carrying more for you than you realize. Lighten their load.' },
  { name: 'Fusion', glyph: '∞', up: 'Two people working as one will get further than either alone.', down: 'You are too far out of sync with someone close. Talk before it becomes a row.' },
  { name: 'Bubble', glyph: '◌', up: 'Put the problem away safely for now. You\'ll deal with it when you\'re stronger.', down: 'Something you bubbled long ago is about to reform. Be ready.' },
  { name: 'Shatter', glyph: '✕', up: 'An ending clears the way. Let it go.', down: 'You are closer to breaking than you think. Rest.' },
  { name: 'Warp Pad', glyph: '⬡', up: 'A sudden trip, or a sudden change of scene, is good for you.', down: 'You keep going back to the same place expecting it to be different.' },
  { name: 'Reef', glyph: '❀', up: 'Go back to where you learned the basics. There is something there you missed.', down: 'You were taught to serve. You are allowed to want something for yourself.' },
  { name: 'Perfect Cut', glyph: '✦', up: 'Today you are at your best. Use it.', down: 'Trying to be perfect is slowing you down. Done is better.' },
  { name: 'Off-Color', glyph: '◐', up: 'What makes you different is what people will remember.', down: 'Someone is calling you wrong for being different. They are the problem.' },
  { name: 'Star Gauge', glyph: '★', up: 'Your patience is filling up the meter. The big move is close.', down: 'You are spending your energy faster than it comes back.' },
  { name: 'Throne', glyph: '♛', up: 'Step up and lead. Nobody else is going to.', down: 'You are holding onto control that isn\'t helping anyone.' },
  { name: 'Corruption', glyph: '☍', up: 'Something broken can still be brought back. Don\'t give up on it.', down: 'A bad habit is starting to take over. Catch it now.' },
  { name: 'Storm', glyph: '⚡', up: 'Change is coming fast. Ride it instead of fighting it.', down: 'Someone promising freedom has their own plans for you.' },
  { name: 'Agency', glyph: '⟡', up: 'Help is closer than you think, and it might come from somewhere unexpected.', down: 'Someone knows more about your business than you\'d like.' },
  { name: 'Rogue', glyph: '☾', up: 'Going your own way will cost you, and it will be worth it.', down: 'Being alone has stopped being freedom and started being lonely.' },
  { name: 'Ballroom', glyph: '♪', up: 'Show up, dress well, and say yes to the dance.', down: 'One wrong step in front of everyone. Watch your footing tonight.' },
  { name: 'Mausoleum', glyph: '⚱', up: 'Remember someone who is gone. They\'d want you to.', down: 'You\'re keeping something sealed that needs air.' },
  { name: 'Lantern', glyph: '☀', up: 'Good news travels in from far away.', down: 'You are waiting for a light that someone else has to turn on.' },
  { name: 'Leviathan', glyph: '≋', up: 'Something huge is passing by. Stay out of its way and you\'ll be fine.', down: 'You are steering straight into something much bigger than you.' },
];

export function initTarot() {
  const nameIn = $('tr-name') as HTMLInputElement, drawBtn = $('tr-draw'), out = $('tr-card');
  nameIn.value = store.get<string>('tarot-name', '');
  function draw() {
    const who = nameIn.value.trim();
    store.set('tarot-name', who);
    const day = today();
    const r = rng(hash(day + '|' + who.toLowerCase()));
    const card = DECK[Math.floor(r() * DECK.length)], reversed = r() < 0.35;
    out.innerHTML = `<div class="tr-card ${reversed ? 'rev' : ''}"><span class="glyph">${card.glyph}</span><b>${esc(card.name)}</b><i>${reversed ? 'Reversed' : 'Upright'}</i></div>
      <div class="tr-read"><p class="tr-for">${who ? `For ${esc(who)}` : 'For you'}, ${day}</p><p>${esc(reversed ? card.down : card.up)}</p>
      <button type="button" id="tr-copy">Copy for Discord</button><p class="hint">One card a day. It changes at midnight, Homeworld time. A different name draws a different card.</p></div>`;
    $('tr-copy').addEventListener('click', (e) => copy(`⟡ Court Tarot · ${day}\n${who ? who + ' drew' : 'Drew'} ${card.name}${reversed ? ' (Reversed)' : ''}\n> ${reversed ? card.down : card.up}`, e.currentTarget as HTMLElement));
    const days = store.get<string[]>('tarot-days', []);
    if (!days.includes(day)) { days.push(day); store.set('tarot-days', days.slice(-60)); }
    unlock('tr-draw'); if (days.length >= 7) unlock('tr-7');
  }
  drawBtn.addEventListener('click', draw);
  nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') draw(); });
  if (store.get<string[]>('tarot-days', []).includes(today())) draw();
}
