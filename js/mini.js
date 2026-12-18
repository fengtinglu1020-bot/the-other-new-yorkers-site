/**
 * Hand-played moments: the Pizza Challenge, the Subway Escape, Build Your Nest.
 *
 * The engine opens a card of type 'mini' with the game and what it allows (params). This module
 * draws the game and runs it; when it ends it reports what happened (`done(result)`), and the
 * engine clamps that report and decides the outcome. Nothing here changes the life directly.
 *
 * Every game:  pointer (mouse or touch) and keyboard controls; a start screen that explains the
 * controls; a "let it play itself" button (the moment resolved by dice, as before).
 */
import { t } from './i18n.js';
import { NEST_ITEMS, NEST_SLOTS, nestScore } from './events.js';

const RAT = 'assets/pack/char/rat_step_a.webp';
const RUN = 'assets/pack/char/rat_run_b.webp';
const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** A small seeded random (the same moment plays the same way if replayed). */
function rng(seedText) {
  let h = 2166136261; for (let i = 0; i < seedText.length; i += 1) { h ^= seedText.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h += 0x6D2B79F5; let x = h; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

/* =================================================================== the shell */
export function miniView(state, { reduced = false } = {}) {
  const c = state.card; const g = c.game;
  const body = g === 'pizza' ? pizzaSvg(c) : g === 'subway' ? subwaySvg(c) : nestHtml(c);
  const pad = g === 'subway'
    ? `<div class="mini-pad" aria-hidden="true"><button type="button" data-k="ArrowLeft" tabindex="-1">←</button><button type="button" data-k="ArrowUp" tabindex="-1">↑</button><button type="button" data-k="ArrowDown" tabindex="-1">↓</button><button type="button" data-k="ArrowRight" tabindex="-1">→</button></div>`
    : g === 'pizza' ? `<div class="mini-pad is-pizza" aria-hidden="true"><button type="button" class="pad-hold" data-k="hold" tabindex="-1">${esc(t('mini.pizza.hold'))}</button><button type="button" class="pad-turn" data-k="ArrowLeft" tabindex="-1">${esc(t('mini.pizza.turnBtn'))}</button></div>` : '';
  const meters = g === 'nest' ? '' : `<div class="mini-hud" aria-live="polite"><span class="hud-a"></span><span class="hud-b"></span><span class="hud-msg"></span></div>`;
  return `<section class="mini mini-${g}${reduced ? ' is-reduced' : ''}" data-game="${g}" aria-label="${esc(t(`mini.${g}.title`))}">
    <header class="mini-head"><p class="mini-kicker">${esc(t('mini.kicker'))}</p><h2>${esc(t(`mini.${g}.title`))}</h2><p class="mini-how">${esc(t(`mini.${g}.how`))}</p></header>
    <div class="mini-stage">${body}${g === 'nest' ? '' : `<div class="mini-start"><p>${esc(t(`mini.${g}.keys`))}</p><button type="button" class="btn btn-main mini-go" data-mini="go" autofocus>${esc(t('mini.start'))}</button></div>`}</div>
    ${meters}${pad}
    <div class="mini-foot">${g === 'nest' ? `<button type="button" class="btn btn-main" data-mini="done">${esc(t('mini.nest.done'))}</button>` : ''}${g === 'subway' ? `<button type="button" class="btn" data-mini="back">${esc(t('mini.subway.back'))}</button>` : ''}<button type="button" class="btn btn-quiet" data-mini="auto">${esc(t('mini.auto'))}</button></div>
  </section>`;
}

/**
 * Run the game in `el`. `done(result)` is called once. Returns stop() (called when the page redraws).
 */
export function runMini(el, card, { reduced = false, done, sound = () => {} }) {
  let finished = false;
  const finish = (r) => { if (finished) return; finished = true; stop(); setTimeout(() => done(r), r.auto ? 0 : 900); };
  const game = card.game === 'pizza' ? pizzaGame(el, card, { finish, sound, reduced })
    : card.game === 'subway' ? subwayGame(el, card, { finish, sound, reduced }) : nestGame(el, card, { finish, sound });
  const onClick = (e) => {
    const b = e.target.closest('[data-mini]'); if (!b) return;
    e.preventDefault();
    const m = b.dataset.mini;
    if (m === 'auto') { finished = true; stop(); done({ auto: true }); }
    else if (m === 'go') game.go?.();
    else game.button?.(m);
  };
  el.addEventListener('click', onClick);
  function stop() { game.stop?.(); el.removeEventListener('click', onClick); }
  return stop;
}

/** The frame loop: dt in seconds, paused when the tab is hidden. */
function loop(step) {
  let last = performance.now(); let id = 0; let on = true;
  const tick = (now) => { if (!on) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt); id = requestAnimationFrame(tick); };
  id = requestAnimationFrame(tick);
  return () => { on = false; cancelAnimationFrame(id); };
}
/** Keys and on-screen pad buttons, both as held/pressed keys. */
function keys(el, { press = () => {}, release = () => {} }) {
  const held = new Set();
  const down = (k) => { if (!held.has(k)) { held.add(k); press(k); } };
  const up = (k) => { if (held.has(k)) { held.delete(k); release(k); } };
  const kd = (e) => {
    if (e.target.closest?.('input, textarea')) return;
    const k = e.key === ' ' ? 'Space' : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(k)) { e.preventDefault(); down(norm(k)); }
  };
  const ku = (e) => { const k = e.key === ' ' ? 'Space' : e.key; up(norm(k)); };
  const norm = (k) => ({ w: 'ArrowUp', W: 'ArrowUp', s: 'ArrowDown', S: 'ArrowDown', a: 'ArrowLeft', A: 'ArrowLeft', d: 'ArrowRight', D: 'ArrowRight' }[k] ?? k);
  const pd = (e) => { const b = e.target.closest('.mini-pad [data-k]'); if (!b) return; e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('is-down'); down(b.dataset.k); };
  const pu = (e) => { const b = e.target.closest('.mini-pad [data-k]'); el.querySelectorAll('.mini-pad .is-down').forEach((x) => x.classList.remove('is-down')); if (b) up(b.dataset.k); else for (const k of [...held]) if (k === 'hold' || k.startsWith('Arrow')) up(k); };
  document.addEventListener('keydown', kd); document.addEventListener('keyup', ku);
  el.addEventListener('pointerdown', pd); el.addEventListener('pointerup', pu); el.addEventListener('pointercancel', pu);
  return { held, off: () => { document.removeEventListener('keydown', kd); document.removeEventListener('keyup', ku); el.removeEventListener('pointerdown', pd); el.removeEventListener('pointerup', pu); el.removeEventListener('pointercancel', pu); } };
}
function hud(el, a, b, msg, tone = '') {
  const h = el.querySelector('.mini-hud'); if (!h) return;
  h.querySelector('.hud-a').textContent = a; h.querySelector('.hud-b').textContent = b;
  const m = h.querySelector('.hud-msg'); if (m.textContent !== msg) { m.textContent = msg; m.className = `hud-msg${tone ? ` is-${tone}` : ''}`; }
}
const started = (el) => { el.querySelector('.mini-start')?.remove(); el.classList.add('is-on'); el.querySelector('.mini-stage')?.focus?.(); };

/* =================================================================== Pizza Challenge */
// A switchback subway staircase in side view: the first flight goes down to the right, the landing,
// then the second flight goes back down to the left. Hold to drag; at the landing turn; let go when
// feet come down the stairs (you hide under the slice) — moving while they pass gets you kicked.
const P1 = { x0: 70, y0: 96, x1: 560, steps: 6, h: 19 };
const LAND = { x0: 560, x1: 700, y: 96 + 6 * 19 };
const P2 = { x0: 640, x1: 150, y0: LAND.y, steps: 6, h: 19 };
function pizzaPos(u) {
  if (u <= 45) { const k = u / 45; const i = Math.min(P1.steps - 1, Math.floor(k * P1.steps)); return { x: P1.x0 + k * (P1.x1 - P1.x0), y: P1.y0 + i * P1.h, dir: 1 }; }
  if (u <= 55) { const k = (u - 45) / 10; return { x: LAND.x0 + k * (LAND.x1 - 40 - LAND.x0), y: LAND.y, dir: 1 }; }
  const k = (u - 55) / 45; const i = Math.min(P2.steps, Math.floor(k * P2.steps) + 1);
  return { x: P2.x0 + k * (P2.x1 - P2.x0), y: P2.y0 + i * P2.h, dir: -1 };
}
function stairs() {
  const out = [];
  // flight 1
  for (let i = 0; i < P1.steps; i += 1) { const x = P1.x0 + (i * (P1.x1 - P1.x0)) / P1.steps; const y = P1.y0 + i * P1.h + 22; out.push(`<rect x="${x - 6}" y="${y}" width="${(P1.x1 - P1.x0) / P1.steps + 6}" height="${400 - y}" class="pz-step"/><rect x="${x - 6}" y="${y}" width="${(P1.x1 - P1.x0) / P1.steps + 6}" height="4" class="pz-nose"/>`); }
  // landing and the wall it turns at
  out.push(`<rect x="${LAND.x0}" y="${LAND.y + 22}" width="${LAND.x1 - LAND.x0 + 100}" height="14" class="pz-step"/><rect x="${LAND.x0}" y="${LAND.y + 22}" width="${LAND.x1 - LAND.x0 + 100}" height="4" class="pz-nose"/>`);
  // flight 2 (in front, going back down to the left)
  for (let i = 0; i < P2.steps; i += 1) { const w = (P2.x0 - P2.x1) / P2.steps; const x = P2.x0 - (i + 1) * w; const y = P2.y0 + (i + 1) * P2.h + 22; out.push(`<rect x="${x}" y="${y}" width="${w + 6}" height="${400 - y}" class="pz-step is-near"/><rect x="${x}" y="${y}" width="${w + 6}" height="4" class="pz-nose"/>`); }
  out.push(`<rect x="0" y="${P2.y0 + P2.steps * P2.h + 22}" width="${P2.x1 + 6}" height="80" class="pz-step is-near"/>`);
  return out.join('');
}
function pizzaSvg(c) {
  const tiles = [];
  for (let y = 0; y < 400; y += 22) for (let x = (y / 22) % 2 ? -18 : 0; x < 800; x += 36) tiles.push(`<rect x="${x}" y="${y}" width="34" height="20" rx="2"/>`);
  return `<svg class="mini-svg" viewBox="0 0 800 400" role="img" aria-label="${esc(t('mini.pizza.title'))}">
    <defs><linearGradient id="pz-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6a8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe6a8" stop-opacity="0"/></linearGradient></defs>
    <rect width="800" height="400" class="pz-wall"/><g class="pz-tiles">${tiles.join('')}</g>
    <rect x="40" y="18" width="250" height="34" class="pz-band"/><text x="165" y="42" class="pz-sign">${esc(c.params?.sign ?? 'Subway')}</text>
    <rect x="0" y="0" width="160" height="120" fill="url(#pz-light)"/>
    <path d="M70,60 L560,${LAND.y - 14} L760,${LAND.y - 14}" class="pz-rail"/>
    <g class="pz-stairs">${stairs()}</g>
    <g class="pz-goal"><rect x="12" y="${P2.y0 + P2.steps * P2.h - 10}" width="96" height="32" rx="4"/><text x="60" y="${P2.y0 + P2.steps * P2.h + 11}">${esc(t('mini.pizza.goal'))}</text></g>
    <g class="pz-turn" opacity="0"><circle cx="${LAND.x1 - 20}" cy="${LAND.y - 40}" r="26"/><path d="M${LAND.x1 - 8},${LAND.y - 40} h-24 m10,-10 l-10,10 l10,10"/></g>
    <g class="pz-feet" opacity="0"><ellipse cx="0" cy="0" rx="34" ry="11"/><ellipse cx="44" cy="-26" rx="34" ry="11"/><rect x="-14" y="-150" width="30" height="150" rx="10"/><rect x="30" y="-176" width="30" height="150" rx="10"/></g>
    <g class="pz-shadow" opacity="0"><ellipse cx="110" cy="90" rx="90" ry="16"/></g>
    <g class="pz-actors">
      <g class="pz-white" opacity="${c.params?.ally ? 1 : 0}"><image href="${RAT}" x="-34" y="-30" width="64" height="30" class="pz-ratimg is-white"/></g>
      <g class="pz-slice"><path d="M0,-4 L-74,-30 L-70,8 Z" class="pz-crust"/><path d="M-6,-4 L-66,-24 L-63,3 Z" class="pz-cheese"/><circle cx="-36" cy="-12" r="4" class="pz-pep"/><circle cx="-52" cy="-6" r="3.5" class="pz-pep"/><circle cx="-48" cy="-19" r="3" class="pz-pep"/></g>
      <g class="pz-rat"><image href="${RAT}" x="-30" y="-30" width="66" height="31" class="pz-ratimg"/></g>
    </g>
    <text x="400" y="200" class="pz-flash" opacity="0"></text>
  </svg>`;
}
function pizzaGame(el, card, { finish, sound, reduced }) {
  const p = card.params ?? {}; const R = rng(card.seed ?? 'pizza');
  const S = { u: 0, got: 1, caught: 0, hid: 0, turned: false, time: 0, holding: false, on: false, bump: 0 };
  const speed = p.ally ? 12.5 : 8.6;
  // people coming down: when the warning starts (s), then they pass
  const passes = []; let tt = 3.2 + R() * 2;
  for (let i = 0; i < (p.people ?? 3) + 2; i += 1) { passes.push({ at: tt, done: false }); tt += 4.8 + R() * 4.2; }
  const WARN = 1.4; const PASS = 1.15;
  const $ = (q) => el.querySelector(q);
  const rat = $('.pz-rat'); const slice = $('.pz-slice'); const white = $('.pz-white'); const feet = $('.pz-feet'); const shadow = $('.pz-shadow'); const turn = $('.pz-turn'); const flash = $('.pz-flash');
  let flashT = 0;
  const say = (text, tone) => { flash.textContent = text; flash.setAttribute('class', `pz-flash is-${tone}`); flashT = 1.1; };
  const draw = () => {
    const q = pizzaPos(S.u); const dir = S.turned ? -1 : q.dir;
    const hide = !S.holding && S.on;
    const Z = 1.7; const sz = Z * (0.55 + 0.45 * S.got);
    rat.setAttribute('transform', `translate(${q.x},${q.y + 22}) scale(${dir * Z},${Z})${hide ? ' scale(1,.8)' : ''}`);
    slice.setAttribute('transform', `translate(${q.x - dir * 40},${q.y + 22}) scale(${dir * sz},${sz})`);
    white.setAttribute('transform', `translate(${q.x - dir * 176},${q.y + 22}) scale(${dir * Z * 0.9},${Z * 0.9})`);
    turn.setAttribute('opacity', S.u >= 53 && !S.turned ? '1' : '0');
  };
  const kb = keys(el, {
    press: (k) => {
      if (!S.on) { if (k === 'Space' || k === 'hold') go(); return; }
      if (k === 'ArrowLeft' && S.u >= 50 && !S.turned) { S.turned = true; sound('scrape'); say(t('mini.pizza.turned'), 'good'); }
      if (k === 'ArrowLeft' && S.u < 50) say(t('mini.pizza.notYet'), 'warn');
    },
  });
  // holding the mouse/finger on the stage also drags
  const stage = el.querySelector('.mini-stage');
  const sd = (e) => { if (!S.on || e.target.closest('button')) return; S.stageHold = true; stage.setPointerCapture?.(e.pointerId); };
  const su = () => { S.stageHold = false; };
  stage.addEventListener('pointerdown', sd); stage.addEventListener('pointerup', su); stage.addEventListener('pointercancel', su); stage.addEventListener('pointerleave', su);
  let stopLoop = null;
  function go() {
    if (S.on) return; S.on = true; started(el);
    stopLoop = loop(step);
  }
  function step(dt) {
    S.time += dt;
    // after the turn the stairs go left, so holding ← drags too (the same key that turned it)
    S.holding = S.stageHold || kb.held.has('Space') || kb.held.has('ArrowRight') || kb.held.has('ArrowDown') || kb.held.has('hold') || (S.turned && kb.held.has('ArrowLeft'));
    // the turn: at the landing the stairs go back the other way
    const atWall = S.u >= 55 && !S.turned;
    if (S.holding && !atWall) S.u = Math.min(100, S.u + speed * dt);
    if (S.holding && atWall) { S.bump += dt; if (S.bump > 0.5) { S.bump = 0; S.got = Math.max(0, S.got - 0.04); say(t('mini.pizza.wall'), 'warn'); sound('scrape'); } }
    // people
    let warn = false; let passing = false;
    for (const ps of passes) {
      const d = S.time - ps.at;
      if (d >= 0 && d < WARN) { warn = true; if (!ps.warned) { ps.warned = true; sound('steps'); } }
      if (d >= WARN && d < WARN + PASS) {
        passing = true;
        const k = (d - WARN) / PASS; const q = pizzaPos(Math.max(0, S.u - 12 + k * 26));
        feet.setAttribute('transform', `translate(${q.x - 20},${q.y + 20})`);
        if (S.holding && !ps.hit) { ps.hit = true; S.caught += 1; S.got = Math.max(0, S.got - 0.2); S.u = Math.max(0, S.u - 5); say(t('mini.pizza.kicked'), 'bad'); sound('squeak'); }
      }
      if (d >= WARN + PASS && !ps.done) { ps.done = true; if (!ps.hit) { S.hid += 1; say(t('mini.pizza.hid'), 'good'); } }
    }
    feet.setAttribute('opacity', passing ? '1' : '0');
    shadow.setAttribute('opacity', warn ? String(0.25 + 0.5 * ((S.time * 3) % 1)) : '0');
    if (flashT > 0) { flashT -= dt; flash.setAttribute('opacity', String(clamp(flashT * 2, 0, 1))); }
    draw();
    const left = Math.max(0, Math.ceil(45 - S.time));
    hud(el, t('mini.pizza.hudGot', { n: Math.round(S.got * 100) }), t('mini.pizza.hudTime', { n: left }), warn || passing ? t('mini.pizza.feet') : S.u >= 53 && !S.turned ? t('mini.pizza.turn') : S.holding ? t('mini.pizza.dragging') : t('mini.pizza.hiding'), warn || passing ? 'bad' : '');
    if (S.u >= 100) { say(t('mini.pizza.made'), 'good'); sound('chew'); finish({ got: S.got, caught: S.caught, hid: S.hid, done: true }); }
    else if (S.time >= 45) { say(t('mini.pizza.late'), 'warn'); finish({ got: S.got * (S.u / 100), caught: S.caught, hid: S.hid, done: false }); }
  }
  draw();
  hud(el, t('mini.pizza.hudGot', { n: 100 }), t('mini.pizza.hudTime', { n: 45 }), '');
  return {
    go,
    stop: () => { stopLoop?.(); kb.off(); stage.removeEventListener('pointerdown', sd); stage.removeEventListener('pointerup', su); stage.removeEventListener('pointercancel', su); stage.removeEventListener('pointerleave', su); },
  };
}

/* =================================================================== Subway Escape */
// Seen from above: the platform at the bottom, the tracks across, the tiled wall at the top with
// a crack in it. Each track has a train now and then: first its light at the tunnel mouth and the
// rumble, then it comes. Hop across (↑ ↓), move along (← →), reach the crack.
const SW = { w: 800, top: 56, laneH: 74, plat: 70 };
function subwayLayout(c) {
  const lanes = c.params?.lanes ?? 3;
  const h = SW.top + lanes * SW.laneH + SW.plat;
  // never straight above the start: the rat has to move along as well as across
  const r = rng((c.seed ?? '') + 'crack')(); const crack = r < 0.5 ? 90 + r * 2 * 160 : 550 + (r - 0.5) * 2 * 160;
  return { lanes, h, crack };
}
const laneY = (L, row) => (row >= L.lanes ? SW.top / 2 + 6 : row < 0 ? SW.top + L.lanes * SW.laneH + SW.plat / 2 : SW.top + (L.lanes - 1 - row) * SW.laneH + SW.laneH / 2);
function subwaySvg(c) {
  const L = subwayLayout(c);
  const tiles = []; for (let x = 0; x < 800; x += 40) tiles.push(`<rect x="${x + 1}" y="2" width="38" height="${SW.top - 14}" rx="2"/>`);
  const lanes = [];
  for (let i = 0; i < L.lanes; i += 1) {
    const y = SW.top + i * SW.laneH;
    const ties = []; for (let x = 6; x < 800; x += 26) ties.push(`<rect x="${x}" y="${y + 10}" width="12" height="${SW.laneH - 20}"/>`);
    lanes.push(`<g class="sw-lane" data-lane="${L.lanes - 1 - i}"><rect x="0" y="${y}" width="800" height="${SW.laneH}" class="sw-bed"/><g class="sw-ties">${ties.join('')}</g><rect x="0" y="${y + 20}" width="800" height="5" class="sw-rail"/><rect x="0" y="${y + SW.laneH - 25}" width="800" height="5" class="sw-rail"/><rect class="sw-glow" x="0" y="${y + 4}" width="160" height="${SW.laneH - 8}" opacity="0"/><g class="sw-train" opacity="0"><rect x="0" y="${y + 9}" width="380" height="${SW.laneH - 18}" rx="10"/><g class="sw-win">${[0, 1, 2, 3, 4, 5, 6].map((k) => `<rect x="${24 + k * 50}" y="${y + 20}" width="34" height="${SW.laneH - 42}" rx="3"/>`).join('')}</g></g></g>`);
  }
  return `<svg class="mini-svg" viewBox="0 0 800 ${L.h}" role="img" aria-label="${esc(t('mini.subway.title'))}">
    <rect width="800" height="${L.h}" class="sw-dark"/>
    <g class="sw-wall"><rect width="800" height="${SW.top}" class="sw-wallbg"/><g class="sw-tiles">${tiles.join('')}</g><rect x="0" y="${SW.top - 12}" width="800" height="12" class="sw-ledge"/><path d="M${L.crack - 10},${SW.top - 12} l6,-16 l-4,-10 l8,-12 l6,12 l-3,10 l9,16 Z" class="sw-crack"/><text x="${L.crack}" y="${SW.top - 34}" class="sw-cracklabel" text-anchor="middle">${esc(t('mini.subway.crack'))}</text></g>
    ${lanes.join('')}
    <g class="sw-platform"><rect x="0" y="${SW.top + L.lanes * SW.laneH}" width="800" height="${SW.plat}" class="sw-plat"/><rect x="0" y="${SW.top + L.lanes * SW.laneH}" width="800" height="10" class="sw-edge"/></g>
    <g class="sw-rat"><image href="${RUN}" x="-30" y="-14" width="60" height="28" class="sw-ratimg" transform="rotate(-90)"/></g>
    <text x="400" y="${L.h / 2}" class="pz-flash" opacity="0"></text>
  </svg>`;
}
function subwayGame(el, card, { finish, sound }) {
  const L = subwayLayout(card); const R = rng(card.seed ?? 'subway');
  const S = { row: -1, x: 400, hits: 0, on: false, t: 0, hop: 0, inv: 0, from: -1 };
  const $ = (q) => el.querySelector(q);
  const rat = $('.sw-rat'); const flash = $('.pz-flash');
  let flashT = 0;
  const say = (text, tone) => { flash.textContent = text; flash.setAttribute('class', `pz-flash is-${tone}`); flashT = 1.2; };
  // a train per lane, now and then: warning (light + rumble), then it crosses
  const WARN = 1.6; const CROSS = 0.95;
  const lanes = Array.from({ length: L.lanes }, (_, i) => ({ i, dir: i % 2 ? -1 : 1, next: 1.2 + i * 0.9 + R() * 1.6, phase: 'idle', k: 0, g: el.querySelector(`.sw-lane[data-lane="${i}"]`) }));
  const draw = () => {
    const y = laneY(L, S.row); const y0 = laneY(L, S.from);
    const k = S.hop > 0 ? 1 - S.hop / 0.22 : 1; const yy = y0 + (y - y0) * k; const lift = S.hop > 0 ? Math.sin(k * Math.PI) * 8 : 0;
    rat.setAttribute('transform', `translate(${S.x},${yy - lift}) scale(${1.6 * (1 + lift / 40)})`);
    rat.classList.toggle('is-hurt', S.inv > 0);
  };
  const hop = (d) => {
    if (!S.on || S.hop > 0) return;
    const to = clamp(S.row + d, -1, L.lanes);
    if (to === S.row) return;
    S.from = S.row; S.row = to; S.hop = 0.22; sound('paw');
    if (S.row === L.lanes && Math.abs(S.x - L.crack) < 34) win();
  };
  const kb = keys(el, {
    press: (k) => {
      if (!S.on) { if (k === 'Space' || k === 'ArrowUp') go(); return; }
      if (k === 'ArrowUp') hop(1); if (k === 'ArrowDown') hop(-1);
    },
  });
  // tap above or below the rat to hop (phones)
  const stage = el.querySelector('.mini-stage');
  const tap = (e) => {
    if (!S.on || e.target.closest('button')) return;
    const box = stage.querySelector('svg').getBoundingClientRect(); const sy = ((e.clientY - box.top) / box.height) * L.h; const sx = ((e.clientX - box.left) / box.width) * 800;
    const ry = laneY(L, S.row);
    if (Math.abs(sy - ry) > 26) hop(sy < ry ? 1 : -1); else S.target = sx;
  };
  stage.addEventListener('pointerdown', tap);
  let stopLoop = null;
  function go() { if (S.on) return; S.on = true; started(el); stopLoop = loop(step); }
  function win() { S.on = false; say(t('mini.subway.made'), 'good'); sound('scrape'); finish({ reached: true, hits: S.hits }); }
  function step(dt) {
    if (!S.on) return;
    S.t += dt; if (S.hop > 0) S.hop = Math.max(0, S.hop - dt); if (S.inv > 0) S.inv -= dt;
    const mv = (kb.held.has('ArrowLeft') ? -1 : 0) + (kb.held.has('ArrowRight') ? 1 : 0);
    if (mv) { S.x = clamp(S.x + mv * 230 * dt, 24, 776); S.target = null; }
    else if (S.target != null) { const d = S.target - S.x; S.x += Math.sign(d) * Math.min(Math.abs(d), 230 * dt); if (Math.abs(d) < 2) S.target = null; }
    if (S.row === L.lanes && Math.abs(S.x - L.crack) < 34 && S.hop <= 0) { win(); return; }
    let rumble = false;
    for (const ln of lanes) {
      if (ln.phase === 'idle' && S.t >= ln.next) { ln.phase = 'warn'; ln.k = 0; ln.dir = R() < 0.5 ? 1 : -1; sound('train'); }
      const glow = ln.g.querySelector('.sw-glow'); const tr = ln.g.querySelector('.sw-train');
      if (ln.phase === 'warn') {
        ln.k += dt; rumble = true;
        glow.setAttribute('x', ln.dir > 0 ? '0' : '640'); glow.setAttribute('opacity', String(0.2 + 0.6 * (ln.k / WARN)));
        ln.g.classList.add('is-rumble');
        if (ln.k >= WARN) { ln.phase = 'cross'; ln.k = 0; }
      } else if (ln.phase === 'cross') {
        ln.k += dt; const k = ln.k / CROSS;
        const x = ln.dir > 0 ? -400 + k * 1600 : 1200 - k * 1600 - 380;
        tr.setAttribute('transform', `translate(${x},0)`); tr.setAttribute('opacity', '1'); glow.setAttribute('opacity', '0');
        // hit: the rat is in this lane where the train is
        if (S.row === ln.i && S.hop <= 0.08 && S.inv <= 0 && S.x > x - 10 && S.x < x + 390) {
          S.hits += 1; S.inv = 1.2; S.from = S.row; S.row = -1; S.hop = 0.22; say(t(S.hits >= 3 ? 'mini.subway.dead' : 'mini.subway.hit'), 'bad'); sound('squeak');
          if (S.hits >= 3) { S.on = false; finish({ reached: false, hits: S.hits }); return; }
        }
        if (k >= 1) { ln.phase = 'idle'; ln.next = S.t + 1.4 + R() * 2.8; tr.setAttribute('opacity', '0'); ln.g.classList.remove('is-rumble'); }
      }
    }
    if (flashT > 0) { flashT -= dt; flash.setAttribute('opacity', String(clamp(flashT * 2, 0, 1))); }
    draw();
    const where = S.row < 0 ? t('mini.subway.onPlat') : S.row >= L.lanes ? (Math.abs(S.x - L.crack) < 34 ? t('mini.subway.atCrack') : t('mini.subway.ledge')) : t('mini.subway.onTrack', { n: S.row + 1 });
    hud(el, t('mini.subway.hudHits', { n: 3 - S.hits }), where, rumble ? t('mini.subway.rumble') : '', rumble ? 'bad' : '');
  }
  draw();
  hud(el, t('mini.subway.hudHits', { n: 3 }), t('mini.subway.onPlat'), '');
  return {
    go,
    button: (m) => { if (m === 'back') { if (S.row >= 0 && S.on) { say(t('mini.subway.backFirst'), 'warn'); return; } S.on = false; finish({ reached: false, hits: S.hits, back: true }); } },
    stop: () => { stopLoop?.(); kb.off(); stage.removeEventListener('pointerdown', tap); },
  };
}

/* =================================================================== Build Your Nest */
const SLOT_BOX = { // in the hollow's own 400×260 drawing
  roof: [70, 22, 260, 44], wallL: [22, 70, 58, 130], wallR: [320, 70, 58, 130], floor: [80, 196, 120, 42], floor2: [200, 196, 120, 42], door: [340, 200, 56, 52],
};
const ITEM_ICON = {
  tissue: '<path d="M6,26 C6,10 14,6 22,10 C30,4 38,10 36,20 C42,26 36,34 28,32 C22,38 10,36 6,26 Z" fill="#f4f1ea" stroke="#9aa3ad" stroke-width="1.5"/>',
  leaves: '<path d="M6,30 C10,12 26,6 38,8 C36,22 24,34 6,30 Z" fill="#b8742c"/><path d="M8,29 L34,10" stroke="#6b3f12" stroke-width="1.5"/>',
  cloth: '<path d="M4,12 L38,8 L40,30 L6,34 Z" fill="#c2475a"/><path d="M4,18 L39,14 M5,24 L40,20" stroke="#8c2a3a" stroke-width="1.5"/>',
  paper: '<rect x="6" y="8" width="30" height="26" fill="#d9d2c0" transform="rotate(-6 21 21)"/><path d="M10,14 h20 M10,19 h20 M10,24 h14" stroke="#8a8478" stroke-width="1.5" transform="rotate(-6 21 21)"/>',
  plastic: '<path d="M8,10 C20,4 30,6 36,12 L32,34 C22,38 14,36 8,32 Z" fill="#9fd3e8" fill-opacity=".75" stroke="#4d8fae" stroke-width="1.5"/>',
  cardboard: '<rect x="5" y="10" width="34" height="24" fill="#b98a55"/><path d="M5,16 h34 M5,22 h34 M5,28 h34" stroke="#8a6232" stroke-width="1"/>',
};
const icon = (item, w = 36) => `<svg viewBox="0 0 44 40" width="${w}" height="${(w * 40) / 44}" aria-hidden="true">${ITEM_ICON[item] ?? ''}</svg>`;
function nestHtml(c) {
  const p = c.params ?? {};
  const slots = NEST_SLOTS.map((sl) => { const [x, y, w, h] = SLOT_BOX[sl]; return `<button type="button" class="nb-slot" data-slot="${sl}" style="left:${(x / 400) * 100}%;top:${(y / 260) * 100}%;width:${(w / 400) * 100}%;height:${(h / 260) * 100}%" aria-label="${esc(t(`mini.nest.slot.${sl}`))}"><span class="nb-slotname">${esc(t(`mini.nest.slot.${sl}`))}</span></button>`; }).join('');
  const items = (p.items ?? []).map((it, i) => `<button type="button" class="nb-item" data-i="${i}" data-item="${it}" aria-label="${esc(t(`mini.nest.item.${it}`))}">${icon(it)}<span>${esc(t(`mini.nest.item.${it}`))}</span><small>${esc(itemHint(it))}</small></button>`).join('');
  return `<div class="nb">
    <div class="nb-hollow">
      <svg viewBox="0 0 400 260" class="nb-svg" aria-hidden="true">
        <path d="M14,250 C4,150 20,40 120,16 C200,0 300,8 360,40 C398,70 400,160 392,250 Z" class="nb-earth"/>
        <path d="M30,240 C24,160 40,70 130,44 C200,28 290,36 340,64 C372,88 376,170 372,240 Z" class="nb-hole"/>
        <path d="M340,196 C352,190 372,190 394,200 L400,256 L340,256 Z" class="nb-door"/>
        ${p.pups ? '<g class="nb-pups"><ellipse cx="170" cy="212" rx="14" ry="8"/><ellipse cx="196" cy="216" rx="13" ry="7"/><ellipse cx="220" cy="210" rx="14" ry="8"/></g>' : ''}
      </svg>
      <div class="nb-placed"></div>
      ${slots}
    </div>
    <div class="nb-side">
      <div class="nb-meters">${['warm', 'dry', 'safe'].map((k) => `<div class="nb-meter m-${k}"><span>${esc(t(`mini.nest.${k}`))}</span><i><b></b></i><em>0</em></div>`).join('')}</div>
      <p class="nb-tip">${esc(t(p.pups ? 'mini.nest.pups' : 'mini.nest.tip'))}</p>
      <div class="nb-tray" role="list">${items}</div>
    </div>
  </div>`;
}
function itemHint(it) {
  const b = NEST_ITEMS[it]; if (!b) return '';
  const best = Object.entries({ warm: b.warm, dry: b.dry, safe: b.safe }).sort((a, z) => z[1] - a[1])[0][0];
  return t(`mini.nest.good.${best}`);
}
function nestGame(el, card, { finish, sound }) {
  const p = card.params ?? {};
  const placed = {}; // slot -> item index
  let picked = null; let drag = null;
  const $ = (q) => el.querySelector(q);
  const update = () => {
    const layout = Object.entries(placed).map(([slot, i]) => ({ slot, item: p.items[i] }));
    const sc = nestScore(layout);
    for (const k of ['warm', 'dry', 'safe']) { const m = $(`.nb-meter.m-${k}`); m.querySelector('b').style.width = `${sc[k]}%`; m.querySelector('em').textContent = sc[k]; }
    // the placed things, drawn in the hollow
    $('.nb-placed').innerHTML = Object.entries(placed).map(([sl, i]) => { const [x, y, w, h] = SLOT_BOX[sl]; return `<span class="nb-thing it-${p.items[i]}" style="left:${(x / 400) * 100}%;top:${(y / 260) * 100}%;width:${(w / 400) * 100}%;height:${(h / 260) * 100}%">${icon(p.items[i], 40).replace('<svg ', '<svg preserveAspectRatio="none" ')}</span>`; }).join('');
    el.querySelectorAll('.nb-item').forEach((b) => { const used = Object.values(placed).includes(+b.dataset.i); b.classList.toggle('is-used', used); b.disabled = used; b.classList.toggle('is-picked', picked === +b.dataset.i); });
    el.querySelectorAll('.nb-slot').forEach((b) => { b.classList.toggle('is-full', placed[b.dataset.slot] != null); b.classList.toggle('is-ready', picked != null); });
  };
  const put = (slot, i) => {
    if (i == null) return;
    for (const [s2, j] of Object.entries(placed)) if (j === i) delete placed[s2];
    placed[slot] = i; picked = null; sound('leaves'); update();
  };
  const onClick = (e) => {
    const it = e.target.closest('.nb-item'); const sl = e.target.closest('.nb-slot');
    if (it && !it.disabled) { picked = picked === +it.dataset.i ? null : +it.dataset.i; update(); return; }
    if (sl) {
      if (picked != null) put(sl.dataset.slot, picked);
      else if (placed[sl.dataset.slot] != null) { delete placed[sl.dataset.slot]; update(); }
    }
  };
  // drag with the mouse or a finger: a ghost follows, dropped on a slot it lands there
  const onDown = (e) => {
    const it = e.target.closest('.nb-item'); if (!it || it.disabled || e.button > 0) return;
    drag = { i: +it.dataset.i, x0: e.clientX, y0: e.clientY, ghost: null, id: e.pointerId };
  };
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) {
      drag.ghost = document.createElement('div'); drag.ghost.className = 'nb-ghost'; drag.ghost.innerHTML = icon(p.items[drag.i], 54); document.body.appendChild(drag.ghost);
      picked = drag.i; update();
    }
    if (drag.ghost) {
      e.preventDefault();
      drag.ghost.style.transform = `translate(${e.clientX - 27}px,${e.clientY - 25}px)`;
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.nb-slot');
      el.querySelectorAll('.nb-slot.is-over').forEach((b) => b.classList.remove('is-over')); over?.classList.add('is-over');
    }
  };
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.ghost) {
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.nb-slot');
      drag.ghost.remove(); el.querySelectorAll('.nb-slot.is-over').forEach((b) => b.classList.remove('is-over'));
      if (over) put(over.dataset.slot, drag.i); else { picked = null; update(); }
      drag.moved = true;
      // the click that follows a drag is not a pick
      const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      el.addEventListener('click', swallow, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', swallow, { capture: true }), 50);
    }
    drag = null;
  };
  el.addEventListener('click', onClick); el.addEventListener('pointerdown', onDown);
  document.addEventListener('pointermove', onMove, { passive: false }); document.addEventListener('pointerup', onUp);
  update();
  return {
    button: (m) => { if (m === 'done') { const layout = Object.entries(placed).map(([slot, i]) => ({ slot, item: p.items[i] })); sound('leaves'); el.classList.add('is-done'); finish({ layout }); } },
    stop: () => { el.removeEventListener('click', onClick); el.removeEventListener('pointerdown', onDown); document.removeEventListener('pointermove', onMove); document.removeEventListener('pointerup', onUp); document.querySelectorAll('.nb-ghost').forEach((g) => g.remove()); },
  };
}

/** The nest as the player built it (for the night screen at home): the same hollow, what went where, the pups in it. */
export function builtNestSvg(layout = [], pups = 0) {
  const things = layout.map(({ slot, item }) => { const b = SLOT_BOX[slot]; if (!b || !ITEM_ICON[item]) return ''; const [x, y, w, h] = b; return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 44 40" preserveAspectRatio="none">${ITEM_ICON[item]}</svg>`; }).join('');
  const n = Math.min(6, pups); const pupG = n ? `<g class="nb-pups">${Array.from({ length: n }, (_, i) => `<ellipse cx="${150 + i * 22}" cy="${206 + (i % 2) * 6}" rx="13" ry="7.5"/>`).join('')}</g>` : '';
  return `<svg viewBox="0 0 400 260" class="sc-builtsvg" aria-hidden="true"><path d="M14,250 C4,150 20,40 120,16 C200,0 300,8 360,40 C398,70 400,160 392,250 Z" class="nb-earth"/><path d="M30,240 C24,160 40,70 130,44 C200,28 290,36 340,64 C372,88 376,170 372,240 Z" class="nb-hole"/><path d="M340,196 C352,190 372,190 394,200 L400,256 L340,256 Z" class="nb-door"/>${things}${pupG}</svg>`;
}
