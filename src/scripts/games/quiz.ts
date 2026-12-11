// Name That Gem: pick the right Gem-Type from its gemstone or a line of its job.
import { $, esc, gemImg, store, unlock } from './common';

export type QuizGem = { slug: string; name: string; art: boolean; role: string };

export function initQuiz(gems: QuizGem[]) {
  const box = $('qz-box'), streakEl = $('qz-streak'), bestEl = $('qz-best');
  let streak = 0, best = store.get<number>('quiz-best', 0), lock = false;
  const withArt = gems.filter((g) => g.art), withRole = gems.filter((g) => g.role.length > 40);
  function show() {
    streakEl.textContent = String(streak); bestEl.textContent = String(best);
    const byArt = Math.random() < 0.55 && withArt.length > 4;
    const pool = byArt ? withArt : withRole;
    const answer = pool[Math.floor(Math.random() * pool.length)];
    const others = [...gems].filter((g) => g.name !== answer.name).sort(() => Math.random() - 0.5).slice(0, 3);
    const options = [answer, ...others].sort(() => Math.random() - 0.5);
    // Hide the gem's own name inside its job line.
    const role = answer.role.replace(new RegExp(answer.name.replace(/[^a-z ]/gi, '').split(' ')[0] + '\\w*', 'gi'), '____');
    box.innerHTML = `${byArt ? `<img class="qz-art" src="${gemImg(answer.slug)}" alt="Mystery gemstone" />` : `<blockquote class="qz-role">${esc(role.slice(0, 260))}${role.length > 260 ? '…' : ''}</blockquote>`}
      <p class="qz-q">${byArt ? 'Which Gem-Type has this gemstone?' : 'Which Gem-Type does this job?'}</p>
      <div class="qz-opts">${options.map((o) => `<button type="button" data-n="${esc(o.name)}">${esc(o.name)}</button>`).join('')}</div>`;
    lock = false;
    box.querySelectorAll<HTMLButtonElement>('.qz-opts button').forEach((b) => b.addEventListener('click', () => {
      if (lock) return; lock = true;
      const right = b.dataset.n === answer.name;
      b.classList.add(right ? 'right' : 'wrong');
      box.querySelectorAll<HTMLButtonElement>('.qz-opts button').forEach((x) => { if (x.dataset.n === answer.name) x.classList.add('right'); });
      if (right) { streak++; if (streak > best) { best = streak; store.set('quiz-best', best); } if (streak >= 10) unlock('qz-10'); if (streak >= 25) unlock('qz-25'); }
      else streak = 0;
      setTimeout(show, right ? 700 : 1600);
    }));
  }
  show();
}
