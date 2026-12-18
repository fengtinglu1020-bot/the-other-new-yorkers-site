/**
 * The "What to do next" bar between the body bars and the scene, and the life's goals.
 * Drawn from guide(state); its button sends the very same action as the thing it points at.
 */
import { guide, goals } from './guide.js';
import { preview } from './engine.js';
import { t } from './i18n.js';

const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
/** A text node from the guide: { k, p }, where a parameter may itself be a node or { list: [nodes] }. */
export function say(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  const p = {};
  for (const [k, v] of Object.entries(node.p ?? {})) {
    if (v && typeof v === 'object' && Array.isArray(v.list)) p[k] = v.list.map(say).join(t('death.sep'));
    else if (v && typeof v === 'object' && v.k) p[k] = v.trim ? say(v).replace(/[。.！!？?]+$/, '') : say(v);
    else p[k] = v;
  }
  return t(node.k, p);
}
/** The button's data attributes: exactly what the scene's own buttons send. */
function actAttrs(a) {
  if (a.act === 'go') return `data-act="go" data-id="${esc(a.id)}"`;
  if (a.act === 'chance') return `data-act="chance" data-id="${esc(a.id)}"`;
  return `data-act="do" data-k="${esc(a.k)}"${a.a ? ` data-a="${esc(a.a)}"` : ''}`;
}
/** A short verb for the button: the place, the challenge, or the button the "how" names. */
function goLabel(task) {
  const a = task.act;
  if (a.act === 'go') return t('g.goPlace', { place: t(`place.${a.id}`) });
  if (a.act === 'chance') return task.tier === 3 ? t('g.goChallenge') : task.target === 'chance' ? t('g.goLook') : t('g.goThere');
  const b = task.how?.p?.btn; return b ? say(b) : t('g.go');
}
/** The selector of the thing in the scene a task points at (lit up by the page). */
export function targetSelector(target) {
  if (!target) return null;
  if (target === 'chance') return '#app .sc-chance';
  if (target === 'tonight') return '#app .sc-tonight > summary';
  const [kind, id] = target.split(':');
  if (kind === 'obj') return id === 'rat' ? '#app .sc-rat' : `#app .sc-obj[data-id="${id}"]`;
  if (kind === 'exit') return `#app .sc-exit[data-id="${id}"]`;
  if (kind === 'act') return id === 'home' ? '#app .sc-bottom .act[data-act="go"]' : `#app .sc-bottom .act[data-k="${id}"]`;
  return null;
}

export function guideBar(state, mv, { tutorial = null, done = null } = {}) {
  const g = guide(state, { skip: mv.guideSkip ?? 0, tutorial: tutorial != null });
  const task = g.pick;
  const G = goals(state); const nDone = G.filter((x) => x.state === 'done').length;
  const goalList = G.map((x) => `<li class="gl-${x.state}"><i aria-hidden="true">${{ done: '✓', now: '●', next: '○', locked: '🔒' }[x.state]}</i><span><b>${esc(t(`g.goal.${x.id}`))}</b><small>${esc(t(x.state === 'locked' ? `g.goalState.locked.${x.lock}` : `g.goalState.${x.state}`))}${x.state === 'now' && x.id !== 'leave' ? ` · ${esc(t(`g.goalHint.${x.id}`))}` : ''}</small></span></li>`).join('');
  const goalsBox = `<details class="g-goals"${mv.goalsOpen ? ' open' : ''}><summary data-act="g-goals">${esc(t('g.goals'))} · ${nDone}/${G.length}</summary><ol class="g-timeline">${goalList}</ol></details>`;
  const tut = tutorial != null ? `<span class="g-tut">${esc(t('g.tut', { i: tutorial + 1 }))}<button type="button" class="g-tutskip" data-act="g-tutskip">${esc(t('g.tutSkip'))}</button></span>` : '';
  const doneLine = done ? `<p class="g-done" role="status"><b>✓ ${esc(t('g.done', { title: done.title }))}</b>${done.gain ? ` <span>${esc(done.gain)}</span>` : ''}</p>` : '';
  const second = task && tutorial == null ? secondFor(state, g, task, mv.guideSkip ?? 0) : null;
  if (!task) return `<section class="guide is-empty">${doneLine}<div class="g-top"><h2 class="g-head">${esc(t('g.head'))}</h2>${goalsBox}</div></section>`;
  return `<section class="guide${tutorial != null ? ' is-tutor' : ''}" aria-labelledby="g-title" data-guide-key="${esc(task.act.key)}" data-guide-target="${esc(task.target ?? '')}">
    ${doneLine}
    <div class="g-top"><h2 class="g-head">${esc(t('g.head'))}</h2>${tut}${goalsBox}</div>
    <div class="g-card t${Math.floor(task.tier)}">
      <span class="g-icon" aria-hidden="true">${task.icon ?? '⭐'}</span>
      <div class="g-text">
        <h3 id="g-title">${esc(say(task.title))}</h3>
        <p class="g-sit">${esc(say(task.situation))}</p>
        <p class="g-how"><b>${esc(t('g.label.how'))}</b> ${esc(say(task.how))}</p>
        <p class="g-rw"><b>${esc(t('g.label.reward'))}</b> ${esc(say(task.reward))}</p>
      </div>
      <div class="g-btns">
        <button type="button" class="btn btn-main g-go" ${actAttrs(task.act)} data-guide="1">${esc(goLabel(task))}</button>
        ${g.count > 2 ? `<button type="button" class="btn btn-quiet g-other" data-act="g-other">${esc(t('g.other'))} <small>${esc(t('g.of', { i: ((mv.guideSkip ?? 0) % g.count) + 1, n: g.count }))}</small></button>` : ''}
      </div>
    </div>
    ${second ? `<div class="g-card g-second t${Math.floor(second.tier)}">
      <span class="g-icon" aria-hidden="true">${second.icon ?? '⭐'}</span>
      <div class="g-text"><h3>${esc(say(second.title))}</h3><p class="g-sit">${esc(say(second.situation))}</p></div>
      <div class="g-btns"><button type="button" class="btn g-go2" ${actAttrs(second.act)} data-guide="2">${esc(goLabel(second))}</button></div>
    </div>` : ''}
  </section>`;
}
/**
 * The second thing for tonight, shown beside the first (the brief: at most two at once, both possible
 * before dawn): the next suggestion after the first that fits in what is left of the night.
 */
function secondFor(state, g, task, skip) {
  const n = g.list.length;
  for (let k = 1; k < n; k += 1) {
    const x = g.list[(((skip + k) % n) + n) % n];
    if (x.id === task.id || x.act?.key === task.act?.key) continue;
    if (x.act?.act === 'go') { const pv = preview(state, x.act.id); if (!pv.ok || pv.nights > 1) continue; }
    return x;
  }
  return null;
}
