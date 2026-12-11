// Rogue Run: a short survival run at the Rogue Settlement. Scrounge parts for Cole's communicator
// before the cold, or the Maroon Outpost, gets you.
import { $, esc, unlock, store } from './common';

type S = { day: number; warmth: number; parts: number; trust: number; heat: number; log: string[]; over: '' | 'win' | 'lose' | 'storm' | 'cold' };
type Fx = Partial<Record<'warmth' | 'parts' | 'trust' | 'heat', number>>;
type Choice = { label: string; fx: Fx | (() => Fx); text: string; storm?: boolean };
type Ev = { where: string; text: string; choices: Choice[]; once?: boolean };

const chance = (p: number, yes: Fx, no: Fx) => () => (Math.random() < p ? { ...yes, _ok: 1 } as Fx : no);

const PLACES = [
  { id: 'crater', name: 'Crater Field', text: 'The frozen crater north of camp. Wreckage turns up under the snow.' },
  { id: 'wreck', name: "Cole's Crash Site", text: 'What is left of the ship. Most of the good parts are gone already.' },
  { id: 'guild', name: 'Guild Hall', text: 'The Opal posts jobs here. Work pays in trust, and sometimes parts.' },
  { id: 'outpost', name: 'Outpost Edge', text: "The Maroon Outpost's supply dump. Lots of parts, lots of guards." },
  { id: 'camp', name: 'Rest at Camp', text: 'Warm up by the fire and let the heat die down.' },
];

const EVENTS: Record<string, Ev[]> = {
  crater: [
    { where: 'crater', text: 'You find the edge of a panel sticking out of the ice.', choices: [
      { label: 'Dig it out by hand', fx: { parts: 1, warmth: -1 }, text: 'Your hands go numb, but it comes free. A circuit board, still whole.' },
      { label: 'Leave it, it is too cold', fx: {}, text: 'You walk back with nothing but cold ears.' } ] },
    { where: 'crater', text: 'A Geode Tortoise is plodding straight across the crater, right over a spot where metal glints.', choices: [
      { label: 'Wait for it to pass', fx: { warmth: -1, parts: 1 }, text: 'It takes an hour. You nearly freeze, but the part is still there afterwards.' },
      { label: 'Dart in front of it', fx: chance(0.5, { parts: 1 }, { warmth: -2 }), text: 'You go for it.' } ] },
    { where: 'crater', text: 'Neoni is out here too, digging through the snow. She freezes when she sees you.', choices: [
      { label: 'Help her look', fx: { trust: 1, parts: 1, warmth: -1 }, text: 'She finds two parts and hands you one without a word.' },
      { label: 'Leave her be', fx: {}, text: 'She relaxes once you walk off.' } ] },
  ],
  wreck: [
    { where: 'wreck', text: "Stripe is already picking through the wreck, and doesn't look like sharing.", choices: [
      { label: 'Argue with him', fx: chance(0.4, { parts: 1, trust: -1 }, { trust: -1, warmth: -1 }), text: 'It gets loud.' },
      { label: 'Trade him something', fx: { trust: 1 }, text: 'He takes your scarf and lets you search the cockpit. Nothing useful in there, but at least he likes you now.' } ] },
    { where: 'wreck', text: "The ship's power cell is cracked but still faintly warm.", choices: [
      { label: 'Pull it out carefully', fx: chance(0.6, { parts: 2 }, { warmth: -2 }), text: 'You work it loose.' },
      { label: 'Just warm your hands on it', fx: { warmth: 2 }, text: 'Best you have felt all week.' } ] },
    { where: 'wreck', text: 'Cole is here, staring at his ship. He asks how the parts are coming along.', choices: [
      { label: 'Show him what you have', fx: { trust: 2 }, text: 'He looks over what you found and nods. "Good. That is good." He tells you what to look for next.' },
      { label: 'Tell him it is going fine', fx: {}, text: 'He gives you a long look and does not ask again.' } ] },
  ],
  guild: [
    { where: 'guild', text: 'The Opal has a job: haul firewood in from the tree line.', choices: [
      { label: 'Take it', fx: { trust: 2, warmth: -1 }, text: 'Heavy, cold work. The camp notices.' },
      { label: 'Ask for something better', fx: { trust: -1 }, text: 'The Opal is not impressed.' } ] },
    { where: 'guild', text: 'Bellatrix needs someone to run medicine out to a sick Rogue in the old shaft.', choices: [
      { label: 'Run it', fx: { trust: 2, warmth: -1, parts: 1 }, text: 'The Rogue thanks you with a spare relay from his pack.' },
      { label: 'Pass', fx: {}, text: 'Someone else takes it.' } ] },
    { where: 'guild', text: 'A job on the board pays in parts: watch the Outpost and report the guard changes.', choices: [
      { label: 'Take it', fx: { parts: 1, heat: 2 }, text: 'You get the timings. The guards might have seen you, though.' },
      { label: 'Too risky', fx: {}, text: 'You leave it on the board.' } ] },
    { where: 'guild', text: 'A friendly Rogue nobody seems to know well says they can get you all the parts you need. They just need you for a "bigger job" later.', choices: [
      { label: 'Hear them out', fx: { parts: 3 }, text: 'They hand you a bag of parts and a storm-cloud mark scratched into a coin. "We will be in touch."', storm: true },
      { label: 'Walk away', fx: { trust: 1 }, text: 'You tell Chief Nova about them. She thanks you and stares at the fire for a long time.' } ], once: true },
  ],
  outpost: [
    { where: 'outpost', text: 'The supply dump is lightly guarded tonight.', choices: [
      { label: 'Sneak in', fx: chance(0.55, { parts: 2, heat: 2 }, { heat: 4 }), text: 'You slip under the fence.' },
      { label: 'Watch and wait', fx: { warmth: -1, heat: 1 }, text: 'Nothing changes, and you are colder for it.' } ] },
    { where: 'outpost', text: 'A bored Ruby guard spots you and asks what you are doing out here.', choices: [
      { label: 'Say you are lost', fx: chance(0.6, { heat: 1 }, { heat: 3 }), text: 'You try your best lost face.' },
      { label: 'Run', fx: { heat: 2, warmth: -1 }, text: 'You get away, but now they know someone was here.' } ] },
    { where: 'outpost', text: 'A crate fell off a supply sled at the edge of the road.', choices: [
      { label: 'Grab it', fx: { parts: 1, heat: 1 }, text: 'Spare wiring. Perfect.' },
      { label: 'Leave it, it might be a trap', fx: {}, text: 'You will never know.' } ] },
  ],
  camp: [
    { where: 'camp', text: 'Stephany is telling stories by the fire.', choices: [
      { label: 'Sit and listen', fx: { warmth: 2, heat: -2 }, text: '"Doll, you look half frozen." She shoves a cup of something hot at you.' },
      { label: 'Ask her for help', fx: { warmth: 1, heat: -2, trust: 1 }, text: 'She knows a guy. Idris, it turns out, who promises to keep an ear out for parts.' } ] },
    { where: 'camp', text: 'Guy corners you to explain how the Diamonds are behind the cold weather.', choices: [
      { label: 'Nod along', fx: { warmth: 1, heat: -2, trust: 1 }, text: 'An hour later he gives you a bolt he swears is "important". It might be.' },
      { label: 'Make an excuse', fx: { warmth: 1, heat: -2 }, text: 'You get away and warm up somewhere else.' } ] },
    { where: 'camp', text: 'Cove is breaking up an argument over the last blanket.', choices: [
      { label: 'Give up your claim', fx: { trust: 2, heat: -2 }, text: 'Cove thanks you. The camp remembers who backed down.' },
      { label: 'Take the blanket', fx: { warmth: 3, heat: -2, trust: -1 }, text: 'Warm, but people mutter about it.' } ] },
  ],
};

export function initRogue() {
  const box = $('rr-box'), stats = $('rr-stats'), logEl = $('rr-log');
  let s: S, used = new Set<string>(), pending: Ev | null = null;
  const NEED = 8, DAYS = 14;
  function newRun() { s = { day: 1, warmth: 5, parts: 0, trust: 3, heat: 0, log: [], over: '' }; used = new Set(); pending = null; s.log.unshift('You arrive at the Rogue Settlement with nothing but a coat. Cole needs 8 parts for his communicator. You have 14 days.'); render(); }
  function apply(fx: Fx & { _ok?: number }) {
    for (const k of ['warmth', 'parts', 'trust', 'heat'] as const) if (fx[k]) (s as any)[k] += fx[k];
    s.warmth = Math.min(6, s.warmth); s.heat = Math.max(0, s.heat); s.trust = Math.max(0, Math.min(10, s.trust));
  }
  function check() {
    if (s.parts >= NEED) { s.over = 'win'; unlock('rr-win'); s.log.unshift(`Cole wires in the last part. The communicator crackles, and a voice from the Frontier answers. You did it on day ${s.day}.`); }
    else if (s.heat >= 10) { s.over = 'lose'; unlock('rr-lose'); s.log.unshift('Maroon Outpost guards march into camp and take you in for questioning. Chief Nova can only watch.'); }
    else if (s.warmth <= 0) { s.over = 'cold'; s.log.unshift('The cold gets you. You poof in the snow, and Bellatrix finds your gem the next morning. Cole has to wait.'); }
    else if (s.day > DAYS) { s.over = 'lose'; s.log.unshift('Two weeks pass. The communicator is still missing parts, and Cole stops asking.'); }
    if (s.over) { const runs = store.get<number>('rogue-runs', 0) + 1; store.set('rogue-runs', runs); if (s.over === 'win') store.set('rogue-wins', store.get<number>('rogue-wins', 0) + 1); }
  }
  function go(place: string) {
    if (s.over || pending) return;
    if (place === 'camp' && Math.random() < 0.4) { s.warmth += 2; s.heat = Math.max(0, s.heat - 2); s.log.unshift(`Day ${s.day}: A slow day at camp. You warm up, and the Outpost forgets about you a little.`); endDay(); return; }
    const pool = EVENTS[place].filter((e) => !(e.once && used.has(e.text)));
    pending = pool[Math.floor(Math.random() * pool.length)];
    render();
  }
  function choose(i: number) {
    if (!pending) return;
    const c = pending.choices[i];
    if (pending.once) used.add(pending.text);
    const fx = (typeof c.fx === 'function' ? c.fx() : c.fx) as Fx & { _ok?: number };
    apply(fx);
    let line = c.text;
    if (typeof c.fx === 'function') line += fx._ok ? ' It works.' : ' It goes badly.';
    s.log.unshift(`Day ${s.day}: ${line}`);
    pending = null;
    if (c.storm) { s.over = 'storm'; unlock('rr-storm'); s.log.unshift('A week later, the friendly Rogue comes back for that "bigger job". They were S.T.O.R.M. all along, and now so are you.'); render(); return; }
    endDay();
  }
  function endDay() {
    s.day++; s.warmth -= 1; if (s.trust >= 7 && Math.random() < 0.3) { s.parts++; s.log.unshift('Someone who trusts you leaves a part outside your door overnight.'); }
    check(); render();
  }
  function bar(v: number, max: number, cls: string) { return `<span class="rr-bar ${cls}">${Array.from({ length: max }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</span>`; }
  function render() {
    stats.innerHTML = `<div><span>Day</span><b>${Math.min(s.day, DAYS)} / ${DAYS}</b></div><div><span>Parts</span><b>${s.parts} / ${NEED}</b></div>
      <div><span>Warmth</span>${bar(s.warmth, 6, 'warm')}</div><div><span>Trust</span>${bar(s.trust, 10, 'trust')}</div><div><span>Outpost heat</span>${bar(s.heat, 10, 'heat')}</div>`;
    if (s.over) {
      const title = { win: 'Signal sent', lose: 'Run over', storm: 'Bad company', cold: 'Frozen out', '': '' }[s.over];
      box.innerHTML = `<div class="rr-end ${s.over}"><h3>${title}</h3><p>${esc(s.log[0])}</p><button type="button" id="rr-again">Start a new run</button>
        <p class="hint">Runs: ${store.get<number>('rogue-runs', 0)} · Wins: ${store.get<number>('rogue-wins', 0)}</p></div>`;
      $('rr-again').addEventListener('click', newRun);
    } else if (pending) {
      box.innerHTML = `<p class="rr-where">${esc(PLACES.find((p) => p.id === pending!.where)!.name)}</p><p class="rr-text">${esc(pending.text)}</p>
        <div class="rr-choices">${pending.choices.map((c, i) => `<button type="button" data-c="${i}">${esc(c.label)}</button>`).join('')}</div>`;
      box.querySelectorAll<HTMLButtonElement>('[data-c]').forEach((b) => b.addEventListener('click', () => choose(Number(b.dataset.c))));
    } else {
      box.innerHTML = `<p class="rr-text">Where do you go today?</p><div class="rr-places">${PLACES.map((p) => `<button type="button" data-p="${p.id}"><b>${p.name}</b><span>${p.text}</span></button>`).join('')}</div>`;
      box.querySelectorAll<HTMLButtonElement>('[data-p]').forEach((b) => b.addEventListener('click', () => go(b.dataset.p!)));
    }
    logEl.innerHTML = s.log.slice(0, 8).map((l) => `<li>${esc(l)}</li>`).join('');
  }
  newRun();
}
