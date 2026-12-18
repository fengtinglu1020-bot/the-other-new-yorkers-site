/**
 * app.js — Wires the engine, the screen, sound and saving together.
 *
 * One click = one engine call. The engine returns a new state; app.js saves it, draws the
 * new card (the old one is removed, not stacked), and plays its sound. Looking at My Rat,
 * the map, Why?, settings, achievements or past lives never calls the engine, so it can
 * never cost time. A stale click (double click, a card already answered) is refused by
 * the engine's card number.
 */
import { newLife, choose, proceed, act, ratSheet, playMini, options } from './engine.js';
import { runMini } from './mini.js';
import { targetSelector } from './guideView.js';
import { PLACES } from './data/places.js';
import { EVENTS } from './events.js';
import { distinctLives } from './endings.js';
import { makeSeedString } from './rng.js';
import { setLang, t, achText, getLang, ageText } from './i18n.js';
import * as ui from './ui.js';
import * as store from './storage.js';
import { initAudio, setMuted, play, ambient, bedFor, silence, music } from './audio.js';

// mv: how the night map is being looked at (never saved, never costs time); ov: the same for the map sheet
const app = { state: null, prefs: store.loadPrefs(), overlay: null, mv: null, ov: null, picked: [], busy: false, heardEnd: false, toasts: [] };
const narrow = () => { try { return innerWidth < 640; } catch { return false; } };
const hoodHere = (s) => PLACES[s.rat.at.place].hood;
const freshView = (s, walk = null) => ({ mode: s.card?.intro ? 'city' : 'area', hood: hoodHere(s), sel: null, walk, view: 'scene', obj: null, ex: null, guideSkip: 0, goalsOpen: !!app.goalsOpen, tutorial: tutorialStep(s) });
/** The first three things a new player does are walked through one at a time (skippable). */
function tutorialStep(s) {
  const p = app.prefs?.tutorial;
  if (p === 'done' || !s?.card || s.card.type !== 'map' || s.card.intro) return null;
  return Math.min(2, Math.max(0, +p || 0));
}
/** The key of an action, as the guide names it ("here:eat", "go:lm_alley", "chance:N_SLICE", "skip"…). */
const actionKey = (act, el) => (act === 'go' ? `go:${el.dataset.id}` : act === 'chance' ? `chance:${el.dataset.id}` : el.dataset.k === 'here' ? `here:${el.dataset.a}` : el.dataset.k);
/** Before an action: if it is what the guide suggested, remember it, to say "done" when the night screen comes back. */
function noteGuide(act, el) {
  const g = document.querySelector('#app .guide');
  if (!g || !app.state?.rat || actionKey(act, el) !== g.dataset.guideKey) return;
  const r = app.state.rat;
  app.guidePending = { title: document.querySelector('#g-title')?.textContent ?? '', v: { food: r.food, water: r.water, energy: r.energy, health: r.health } };
}
const VITAL_K = { food: 'rat.food', water: 'rat.water', energy: 'rat.energy', health: 'rat.health' };
function gainText(before, rat) {
  return Object.keys(before).map((k) => [k, Math.round(rat[k] - before[k])]).filter(([, d]) => d !== 0).map(([k, d]) => `${t(VITAL_K[k])} ${d > 0 ? '+' : ''}${d}`).join(' · ');
}
const $ = (sel) => document.querySelector(sel);

function reducedMotion() {
  if (app.prefs.reduced != null) return !!app.prefs.reduced;
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

/* ------------------------------------------------------------------ drawing */
function render({ sound = true } = {}) {
  const root = $('#app');
  document.documentElement.lang = getLang() === 'zh' ? 'zh-Hans' : 'en';
  document.documentElement.classList.toggle('reduce-motion', reducedMotion());
  document.title = `${t('app.title')} · ${t('app.subtitle')}`;
  const s = app.state;
  if (!s) {
    const current = store.loadCurrent();
    root.innerHTML = ui.coverView({ canResume: !!current, current, lives: store.loadLives().length, noStorage: !store.storageOk(), reduced: reducedMotion() }) + ui.corner(null);
  } else {
    if (!app.mv) app.mv = freshView(s);
    // a game being played is not redrawn (that would restart it): only the sheets above it change
    if (s.card?.type === 'mini' && app.mini?.seq === s.card.seq && root.querySelector('.mini')) { renderOverlay(); return; }
    app.mini?.stop(); app.mini = null;
    root.innerHTML = ui.cardView(s, { reduced: reducedMotion(), mv: app.mv, narrow: narrow(), muted: !!app.prefs.muted }) + ui.corner(s);
    if (s.card?.type === 'mini') {
      const seq = s.card.seq;
      const stop = runMini(root.querySelector('.mini'), s.card, {
        reduced: reducedMotion(), sound: (id) => play(id),
        done: (result) => { if (app.state?.card?.seq !== seq) return; const r = playMini(app.state, result, seq); app.mini = null; if (r.ok) commit(r.state); },
      });
      app.mini = { seq, stop };
    }
    // on the map: footsteps when the rat really walked, squeaks when pups were carried
    if (sound && s.card?.type === 'map') { if (app.mv.walk?.length > 1) play('steps'); if ((s.card.notes ?? []).some((n) => ['carried', 'pupsSafe'].includes(n.k))) setTimeout(() => play('pup'), 400); if ((s.card.notes ?? []).some((n) => n.k === 'stored')) setTimeout(() => play('drop'), 300); }
    app.mv.walk = null; // the walk plays once
    if (sound) cardSound(s.card);
  }
  renderOverlay();
  lightGuide();
  const focus = root.querySelector('[data-main], .btn-main, .act-main:not([aria-disabled]), [autofocus]');
  if (focus && !app.overlay) focus.focus({ preventScroll: true });
}

/** The thing the suggestion is about glows in the scene, with an arrow over it. */
function lightGuide() {
  const g = document.querySelector('#app .guide');
  document.querySelectorAll('#app .is-guided').forEach((el) => el.classList.remove('is-guided'));
  document.querySelector('#app .card')?.classList.toggle('is-tutor', !!g?.classList.contains('is-tutor'));
  const sel = g && targetSelector(g.dataset.guideTarget);
  const el = sel && document.querySelector(sel);
  if (el) { el.classList.add('is-guided'); if (!el.querySelector('.g-arrow')) el.insertAdjacentHTML('beforeend', `<i class="g-arrow" aria-hidden="true"><span>${t('g.nudge')}</span></i>`); }
  idleRestart();
}
/** Ten seconds with nothing done on the night screen: the suggestion gets louder (it never acts by itself). */
function idleRestart() {
  clearTimeout(app.idleT);
  document.querySelector('#app .card')?.classList.remove('is-nudge');
  if (app.state?.card?.type !== 'map') return;
  app.idleT = setTimeout(() => document.querySelector('#app .card')?.classList.add('is-nudge'), 10000);
}

function renderOverlay() {
  const host = $('#overlay');
  const s = app.state;
  let html = '';
  switch (app.overlay) {
    case 'rat': html = ui.ratView(ratSheet(s), s); break;
    case 'journey': html = ui.journeySheet(s); break;
    case 'why': html = ui.whyView(s.card); break;
    case 'map': html = ui.mapView(s, app.ov, { reduced: reducedMotion(), narrow: narrow() }); break;
    case 'settings': html = ui.settingsView(app.prefs, { inLife: !!s }); break;
    case 'ach': html = ui.achView(store.loadBook(), s, store.loadLives()); break;
    case 'lives': {
      const lives = store.loadLives();
      const pair = app.picked.map((id) => lives.find((l) => l.id === id)).filter(Boolean);
      html = ui.livesView(lives, app.picked, pair.length === 2 ? ui.compareView(pair[0], pair[1]) : '');
      break;
    }
    case 'record': html = ui.recordView(s); break;
    case 'note': html = `<div class="sheet" role="dialog" aria-modal="true"><div class="sheet-in"><p>${app.note}</p><div class="choices sheet-actions"><button type="button" class="btn" data-act="close">OK</button></div></div></div>`; break;
    default: html = '';
  }
  host.innerHTML = html;
  host.hidden = !html;
  if (html && !host.contains(document.activeElement)) host.querySelector('.sheet-in button')?.focus({ preventScroll: true });
}

/* ------------------------------------------------------------------ sound */
function cardSound(card) {
  if (!card) return;
  if (card.type === 'end-map') { silence(); return; }
  if (card.type === 'end-death') {
    // the cause's own sound, then a heartbeat that stops
    silence();
    if (card.sound) setTimeout(() => play(card.sound), 250);
    setTimeout(() => play('heartbeat'), 1100); setTimeout(() => play('heartbeat'), 2300);
    return;
  }
  if (card.type === 'end-title') {
    silence();
    // the ending goes quiet, then one sound from this life comes back
    const snd = app.state.title?.scene?.sound;
    setTimeout(() => play(snd), 1600);
    return;
  }
  if (card.type === 'end-again') { music('end'); return; }
  if (card.final) { ambient(null); music(null); setTimeout(() => play(card.sound), 300); return; }
  ambient(bedFor(card));
  play(card.sound);
  for (const x of card.extra ?? []) setTimeout(() => play(x), 700);
  const danger = card.type === 'scene' && EVENTS[card.ev]?.kind === 'urgent' && ['B06', 'C04', 'C05B', 'B09', 'D06', 'C08'].includes(card.ev);
  const hunted = ['C01', 'C02', 'C03', 'B10'].includes(card.ev);
  music(danger || hunted ? 'tense' : card.art?.scene === 'nest' ? 'home' : null);
}

/* ------------------------------------------------------------------ achievements: never during a crisis */
function settleAchievements() {
  const s = app.state; if (!s) return;
  const c = s.card;
  const crisis = c?.type === 'scene' && EVENTS[c.ev]?.kind === 'urgent';
  if (crisis) return;
  const fresh = store.unlock(s.achNew ?? [], s.id, s.achAt ?? {});
  // what a fixed save's earlier weeks earned goes into the book quietly; only what the player does now is announced
  for (const id of fresh) if (!(s.achQuiet ?? []).includes(id)) toast(t('ach.new', { title: achText(id)[0] }));
}
function toast(text) {
  const host = $('#toasts');
  const el = document.createElement('div');
  el.innerHTML = ui.toastView(text);
  host.appendChild(el.firstChild);
  setTimeout(() => host.firstChild?.remove(), 4200);
}

/* ------------------------------------------------------------------ actions */
/** The second click of a double click lands on the NEXT card's button. A new card ignores
 *  clicks for a moment, so one double click can never answer two cards. */
const GUARD_MS = 350;
const tooSoon = () => performance.now() - (app.shownAt ?? -1e9) < GUARD_MS;

function commit(next) {
  app.shownAt = performance.now();
  const prev = app.state?.card?.type;
  const from = app.state?.rat.at.place; const trailLen = app.state?.trail.length ?? 0;
  app.state = next;
  if (next.card?.type === 'map') {
    // the legs just walked, so the map can show the rat moving along them
    const walked = next.rat.at.place !== from && from ? [from, ...next.trail.slice(trailLen).map((p) => p.place)] : null;
    app.mv = freshView(next, walked && walked.filter((p, i) => p !== walked[i - 1]));
    // the scene: how the body changed since the night screen was last seen, where the rat stands, where it came from
    const v = { food: next.rat.food, water: next.rat.water, energy: next.rat.energy, health: next.rat.health };
    if (app.lastVitals) app.mv.delta = Object.fromEntries(Object.keys(v).map((k) => [k, Math.round(v[k] - app.lastVitals[k])]));
    app.lastVitals = v;
    if (app.ratPos?.place === next.rat.at.place && next.rat.at.place === from) { app.mv.ratX = app.ratPos.x; app.mv.ratAt = from; }
    if (from && from !== next.rat.at.place) app.mv.enter = app.enterSide ?? 'left';
    app.enterSide = null;
    // the suggestion just done: say so, with what it gave; the tutorial moves on a step
    if (app.guidePending && !next.card.intro) {
      app.mv.guideDone = { title: app.guidePending.title, gain: gainText(app.guidePending.v, next.rat) };
      app.guidePending = null;
      if (app.prefs.tutorial !== 'done') {
        const step = (+app.prefs.tutorial || 0) + 1;
        app.prefs.tutorial = step >= 3 ? 'done' : step; store.savePrefs(app.prefs);
        if (step >= 3) setTimeout(() => toast(t('g.tutEnd')), 600);
      }
      app.mv.tutorial = tutorialStep(next);
    }
    // events tonight the player has not seen yet: the list opens by itself
    try {
      const ids = options(next).chances.filter((x) => !x.here || !x.ok).map((x) => `${next.day}:${x.id}`);
      app.seenTonight = app.seenTonight ?? new Set();
      app.mv.tonightNew = ids.some((k) => !app.seenTonight.has(k));
      ids.forEach((k) => app.seenTonight.add(k));
    } catch { /* the list is only a convenience */ }
  } else app.mv = null;
  if (next.card?.type === 'end-map' && prev !== 'end-map') {
    const lives = store.recordLife(next);
    // two finished lives that began in different nests or came out differently: Another New Yorker
    if (distinctLives(lives) >= 2 && !(next.achNew ?? []).includes('another_new_yorker')) { next.achNew = [...(next.achNew ?? []), 'another_new_yorker']; (next.achAt ??= {}).another_new_yorker = { day: next.day, place: next.rat.at.place }; }
  }
  if (next.card?.type === 'end-again') store.clearCurrent(); else store.saveCurrent(next);
  render();
  settleAchievements();
}

function start(opts) {
  initAudio(); setMuted(!!app.prefs.muted);
  app.overlay = null; app.picked = [];
  commit(newLife(opts));
}

/** Redraw after looking around the map, keeping the keyboard where the player was. */
function look(inSheet, focusSel) {
  if (inSheet) renderOverlay(); else render({ sound: false });
  const host = inSheet ? $('#overlay') : $('#app');
  host.querySelector(focusSel)?.focus({ preventScroll: true });
}

/**
 * Before an action in the scene: the rat goes to the thing and does it. Only looks; the engine
 * decides the result afterwards. Returns how long to wait before showing the result (0: no scene).
 */
const ACT_TARGET = { eat: 'food', carry: 'food', drink: 'water', bedding: 'bed', stash: 'nest', line: 'nest' };
function playAction(a) {
  const stage = $('#app .sc-stage'); const rat = $('#app .sc-rat');
  if (!stage || !rat || reducedMotion() || globalThis.__ratFast) return 0;
  const target = ACT_TARGET[a] ? $(`#app .sc-${ACT_TARGET[a]}`) : null;
  const sw = stage.getBoundingClientRect().width;
  let x = parseFloat(rat.style.left);
  if (target) {
    // walk over (facing the way it goes), then turn to the thing with its nose at it
    const to = parseFloat(target.style.left) - (rat.getBoundingClientRect().width / sw) * 100 * 0.42;
    if (to < x - 1) { rat.classList.add('face-left'); setTimeout(() => rat.classList.remove('face-left'), 650); }
    x = to;
    rat.style.left = `${x.toFixed(2)}%`;
  }
  app.ratPos = { place: app.state.rat.at.place, x };
  rat.classList.add('is-walking');
  setTimeout(() => { rat.classList.remove('is-walking'); rat.classList.add(`do-${a}`); if (target && ['eat', 'carry', 'bedding'].includes(a)) target.classList.add('is-taking'); }, target ? 650 : 0);
  if (['eat', 'carry'].includes(a)) setTimeout(() => play('chew'), target ? 700 : 50);
  return (target ? 650 : 0) + 900;
}
/** Leaving by a way out of the scene: the rat runs to that edge. */
function playLeave(to) {
  const rat = $('#app .sc-rat'); const exit = $(`#app .sc-exit[data-id="${to}"]`);
  if (!rat || !exit || reducedMotion() || globalThis.__ratFast) return 0;
  const side = exit.classList.contains('side-left') ? 'left' : exit.classList.contains('side-right') ? 'right' : 'back';
  rat.classList.add('is-running', `run-${side}`);
  app.enterSide = side === 'left' ? 'right' : side === 'right' ? 'left' : 'front';
  app.ratPos = null;
  play('steps');
  return 700;
}

/** Life Journey: the crosshair and the day's four values follow the pointer (and the arrow keys). */
function hoverJourney() {
  const svg = $('#overlay .lj-chart'); const tip = $('#overlay .lj-tip'); const h = app.state?.hist;
  if (!svg || !tip || !h) return;
  const n = +svg.dataset.n; const L = +svg.dataset.l; const R = +svg.dataset.r; const a0 = +svg.dataset.a0;
  const cross = svg.querySelector('.lj-cross');
  let cur = n - 1;
  const show = (i) => {
    cur = Math.max(0, Math.min(n - 1, i));
    const x = L + (cur / Math.max(1, n - 1)) * (R - L);
    cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
    const vals = [['food', h.f], ['water', h.w], ['energy', h.e], ['health', h.h]];
    tip.innerHTML = `<b>${ui.esc(ageText(a0 + cur))}</b>${vals.map(([k, a]) => `<span class="lj-tk tk-${k}"><i></i>${ui.esc(t(`rat.${k}`))} ${a[cur] ?? '–'}</span>`).join('')}`;
    tip.hidden = false;
    const box = svg.getBoundingClientRect(); const px = (x / 1000) * box.width;
    tip.style.left = `${Math.min(box.width - 170, Math.max(0, px + 12))}px`;
  };
  const at = (e) => { const box = svg.getBoundingClientRect(); const x = ((e.clientX - box.left) / box.width) * 1000; return Math.round(((x - L) / (R - L)) * (n - 1)); };
  svg.addEventListener('pointermove', (e) => show(at(e)));
  svg.addEventListener('pointerdown', (e) => show(at(e)));
  svg.addEventListener('pointerleave', () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); });
  svg.setAttribute('tabindex', '0');
  svg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { show(cur - 1); e.preventDefault(); } if (e.key === 'ArrowRight') { show(cur + 1); e.preventDefault(); } });
}

const ACTIONS = {
  begin: () => start({ seed: makeSeedString(), mode: 'normal' }),
  resume: () => { initAudio(); setMuted(!!app.prefs.muted); const s = store.loadCurrent(); if (s) { app.state = s; render(); } },
  choose: (el) => {
    if (app.busy || tooSoon()) return; app.busy = true;
    // the button carries the number of the card it belongs to: a click on an old card is refused
    const r = choose(app.state, el.dataset.id, el.dataset.seq != null ? +el.dataset.seq : app.state.card.seq);
    app.busy = false;
    if (r.ok) commit(r.state);
  },
  continue: () => {
    if (app.busy || tooSoon()) return; app.busy = true;
    const r = proceed(app.state, app.state.card.seq);
    app.busy = false;
    if (r.ok) commit(r.state);
  },
  why: () => { app.overlay = 'why'; renderOverlay(); },
  'my-rat': () => { app.overlay = 'rat'; renderOverlay(); },
  journey: () => { app.overlay = 'journey'; renderOverlay(); hoverJourney(); },
  map: () => { app.overlay = 'map'; app.ov = { mode: 'area', hood: hoodHere(app.state), sel: app.state.rat.at.place }; renderOverlay(); },
  // one thing done on the map: the engine decides what it costs. In the scene the rat first goes to
  // the thing and does it (a moment of play), then the engine's result is shown.
  do: (el) => {
    if (el.getAttribute('aria-disabled') === 'true') return;
    if (app.busy || tooSoon()) return; app.busy = true;
    noteGuide('do', el);
    const action = el.dataset.a ? { k: el.dataset.k, a: el.dataset.a } : { k: el.dataset.k };
    const run = () => { const r = act(app.state, action, app.state.card?.seq); app.busy = false; if (r.ok) commit(r.state); };
    const ms = action.k === 'here' ? playAction(action.a) : 0;
    if (ms) setTimeout(run, ms); else run();
  },
  'sc-obj': (el) => { const v = app.mv; if (!v) return; v.obj = v.obj === el.dataset.id ? null : el.dataset.id; v.ex = null; look(false, v.obj ? '.sc-menu .sc-act:not(.is-off), .sc-menu .sc-close' : `[data-act="sc-obj"][data-id="${el.dataset.id}"]`); },
  'sc-exit': (el) => { const v = app.mv; if (!v) return; v.ex = v.ex === el.dataset.id ? null : el.dataset.id; v.obj = null; look(false, v.ex ? '.sc-exitmenu .is-main, .sc-exitmenu .sc-close' : `[data-act="sc-exit"][data-id="${el.dataset.id}"]`); },
  // the guide: another suggestion, the life's goals, skipping the tutorial
  'g-other': () => { if (!app.mv) return; app.mv.guideSkip = (app.mv.guideSkip ?? 0) + 1; app.mv.guideDone = null; look(false, '.g-other'); },
  'g-goals': () => { if (!app.mv) return; app.goalsOpen = !app.goalsOpen; app.mv.goalsOpen = app.goalsOpen; look(false, '.g-goals > summary'); },
  'g-tutskip': () => { app.prefs.tutorial = 'done'; store.savePrefs(app.prefs); if (app.mv) app.mv.tutorial = null; look(false, '.g-go'); },
  'view-map': () => { if (!app.mv) return; app.mv.view = 'map'; app.mv.obj = null; app.mv.ex = null; look(false, '.map-toggle'); },
  'view-scene': () => { if (!app.mv) return; app.mv.view = 'scene'; app.mv.sel = null; look(false, '.map-toggle'); },
  chance: (el) => {
    if (el.getAttribute('aria-disabled') === 'true') return;
    if (app.busy || tooSoon()) return; app.busy = true;
    noteGuide('chance', el);
    const r = act(app.state, { k: 'chance', id: el.dataset.id }, app.state.card?.seq);
    app.busy = false;
    if (r.ok) commit(r.state);
  },
  go: (el) => {
    if (el.getAttribute('aria-disabled') === 'true') return;
    if (app.busy || tooSoon()) return; app.busy = true;
    noteGuide('go', el);
    const to = el.dataset.id;
    const run = () => { const r = act(app.state, { k: 'go', to }, app.state.card?.seq); app.busy = false; if (r.ok) commit(r.state); };
    const ms = playLeave(to);
    if (ms) setTimeout(run, ms); else run();
  },
  // looking: select, zoom, back out. Never calls the engine's act().
  'map-sel': (el, inSheet) => {
    const v = inSheet ? app.ov : app.mv; if (!v) return;
    v.sel = el.dataset.id === app.state.rat.at.place && !inSheet ? null : el.dataset.id;
    look(inSheet, `[data-act="go"], [data-act="map-desel"], [data-act="map-sel"][data-id="${el.dataset.id}"]`);
  },
  'map-desel': (el, inSheet) => { const v = inSheet ? app.ov : app.mv; v.sel = null; look(inSheet, '.act-main, .act'); },
  'map-city': (el, inSheet) => { const v = inSheet ? app.ov : app.mv; v.mode = 'city'; look(inSheet, '.map-hood-dot.is-sel, .map-hood-dot'); },
  'map-hood': (el, inSheet) => { const v = inSheet ? app.ov : app.mv; v.mode = 'area'; v.hood = el.dataset.id; look(inSheet, '.map-node'); },
  'map-area': (el, inSheet) => { const v = inSheet ? app.ov : app.mv; v.mode = 'area'; v.hood = el.dataset.id; look(inSheet, '.act-main, .map-node'); },
  settings: () => { app.overlay = 'settings'; renderOverlay(); },
  achievements: () => { app.overlay = 'ach'; renderOverlay(); },
  'ach-info': (el) => { const how = $(`#how-${el.dataset.id}`); if (how) how.hidden = !how.hidden; },
  lives: () => { app.overlay = 'lives'; app.picked = []; renderOverlay(); },
  'life-pick': (el) => { const id = el.dataset.id; app.picked = app.picked.includes(id) ? app.picked.filter((x) => x !== id) : [...app.picked.slice(-1), id]; renderOverlay(); },
  record: () => { app.overlay = 'record'; renderOverlay(); },
  close: () => { app.overlay = null; renderOverlay(); $('#app [data-main], #app .btn-main')?.focus({ preventScroll: true }); },
  'set-lang': (el) => {
    app.prefs.lang = el.dataset.id; store.savePrefs(app.prefs); setLang(app.prefs.lang);
    render({ sound: false });
    if (['ja', 'es'].includes(el.dataset.id)) {
      app.note = el.dataset.id === 'ja' ? '物語の文章は、いまは英語のみです。画面はすべて英語で表示されます。' : 'Por ahora, la historia está solo en inglés. Toda la pantalla se mostrará en inglés.';
      app.overlay = 'note'; renderOverlay();
    }
  },
  'set-sound': (el) => { app.prefs.muted = el.dataset.id === 'off'; store.savePrefs(app.prefs); initAudio(); setMuted(app.prefs.muted); renderOverlay(); },
  'set-motion': (el) => { app.prefs.reduced = el.dataset.id === 'on'; store.savePrefs(app.prefs); render({ sound: false }); },
  scenario: (el) => start({ seed: 'CLASS', mode: el.dataset.id }),
  again: () => start({ seed: makeSeedString(), mode: 'normal' }),
  same: () => { const s = app.state; start({ seed: s.seed, mode: s.mode, sex: s.rat.sex }); },
  home: () => { app.state = null; app.overlay = null; silence(); render(); },
};

function onClick(e) {
  const el = e.target.closest('[data-act]');
  if (!el) {
    if (e.target.classList?.contains('sheet')) ACTIONS.close();
    return;
  }
  const fn = ACTIONS[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  if (e.detail > 1 && ['choose', 'continue', 'do', 'go', 'chance'].includes(el.dataset.act)) return; // 2nd click of a double click
  fn(el, !!el.closest('#overlay'));
}
function onKey(e) {
  if (e.key === 'Escape' && app.overlay) { ACTIONS.close(); return; }
  // map nodes are SVG groups: Enter and Space press them like buttons
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-act], text[data-act], path[data-act]')) { e.preventDefault(); ACTIONS[e.target.dataset.act]?.(e.target, !!e.target.closest('#overlay')); return; }
  if (app.overlay) return;
  const c = app.state?.card;
  if (c?.type === 'scene' && /^[1-3]$/.test(e.key)) {
    const b = document.querySelectorAll('#app [data-act="choose"]')[+e.key - 1];
    if (b) { e.preventDefault(); ACTIONS.choose(b); }
  }
  if (c?.type === 'map' && e.key === 'Escape' && app.mv?.sel) { ACTIONS['map-desel'](null, false); }
}

export function boot() {
  setLang(app.prefs.lang ?? 'en');
  if (!store.storageOk()) document.documentElement.classList.add('no-storage');
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => { if (app.state?.card?.type === 'map') idleRestart(); }, { passive: true });
  render();
  // test hook (no visible entry): lets automated checks read and drive the same code a player uses
  globalThis.__RAT__ = { app, ACTIONS, store, start };
}
