/**
 * engine.js — How a life moves forward.
 *
 * Two ways time passes, both on the same clock:
 *   • In the nest, before the rat can walk on its own, the days pass by themselves and the
 *     story comes as cards (birth, the first sounds, the first look outside).
 *   • After that the MAP is where the rat lives. Each night has three action slots. Walking a
 *     short route takes one, a long one two, a bridge two or three; foraging, resting, searching
 *     for a nest or watching how a place works take one each. A journey across the city is walked
 *     leg by leg, over several nights if it has to be, and the rat is only ever where it has
 *     really got to. When the slots are used up the night ends where the rat is.
 *     "Live quietly" lets ordinary nights pass on the rat's own routine and stops at the next
 *     thing that matters (a storm, a birth, a locked lid, a cat).
 *
 *   newLife(opts)             → state with the first card
 *   choose(state, id, seq)    → resolves a card's choice; returns a NEW state with a result card
 *   proceed(state, seq)       → from a result card back to the map (or the next card)
 *   act(state, action, seq)   → one action on the map (go, forage, rest, …)
 *   preview(state, to)        → what a trip would cost; pure, never spends anything
 *
 * All functions are pure: they never change the state they are given. `seq` makes a double
 * click harmless: a stale card number is refused.
 */
import { EVENTS, TEXT, MINIS, MINI_OF } from './events.js';
import { dealChances, chanceDef, MINI_SPOTS } from './chances.js';
import {
  AGE, createLife, ageOf, stageOf, isDependent, isMature, city, season, placeOf, body, activeInjury, mobility, know, home, homeOk, injure,
  atHome, trail, moveTo, companionsNear, dependentLitter, knownRoutes, nightlySupply, PLACES, clamp, settle, learned, condition, fam, note, award,
} from './lib.js';
import { ROUTES, ROUTE_BY_ID, HOODS, routesFrom, seasonal, LIVING } from './data/places.js';
import { rollFor } from './rng.js';
import { SCENARIOS, seasonOf as seasonOfDay } from './world.js';
import { titleFor, achievementsAtEnd, deathReport, routeFor } from './endings.js';
import { hereOptions, doHere, commitSpot, rememberSpot, revisit, spotInfo, SLOT_NAMES, HERE_ACTIONS } from './spots.js';

export const SLOTS = 4;   // dusk, night, late night, before dawn
const MIN_GAP = 8;            // days between two ordinary cards while living quietly
const GLUE_AFTER = 60;        // "weeks pass" after this many quiet days
const QUIET_MAX = 45;         // "live quietly" stops after this many nights even if nothing happens
/**
 * No moment of the story is shown more than twice in one life (the feedback: "重复的情节不要超过重复两遍").
 * After two showings an ordinary moment simply stops coming. The few the life cannot go on without
 * (giving birth, carrying pups from the water, the pups leaving, the flood in the nest, finding a mate
 * the player went looking for) still happen, but by themselves: the choice the player made last time,
 * told in one line on the night screen instead of a whole card.
 */
export const MAX_SHOWN = 2;
export const ESSENTIAL = new Set(['D05', 'D06', 'D07I', 'B06N', 'B06', 'B01', 'D04']);
export const shownCount = (s, id) => s.seen.reduce((n, x) => n + (x === id ? 1 : 0), 0);
/** Moments with a predator or a car in them (for Under Cover). */
const DANGER = { has: (id) => /^C0/.test(id) || ['A04', 'A05', 'B03', 'B07', 'B08', 'B10', 'K_DUMBO', 'K_LIC'].includes(id) };
const URGENT = ['D09', 'C05B', 'B06N', 'B06', 'B09', 'D06', 'D05P', 'D05', 'D07', 'D07I', 'B01', 'B04', 'B05', 'B02', 'B08', 'A03', 'C04', 'C05', 'C06', 'C07', 'D08', 'A04', 'C08', 'S_STILL'];
const FIRST_FOOD = { lm: 'A01', bk: 'K_DUMBO', lic: 'K_LIC', mh: 'K_MH', sg: 'K_SG' };
/** The borough's own way of life: the card a rat opens with "Look around" at these nodes. */
export const LOCAL = { lm_alley: 'A02', lm_shop: 'A01', bk_water: 'K_DUMBO', q_dock: 'K_LIC', bx_garden: 'K_MH', sg_term: 'K_SG' };

const clone = (s) => structuredClone(s);

/* =================================================================== public API */

export function newLife(opts) {
  const s = createLife(opts);
  record(s);
  s.night = freshNight(s);
  s.trip = null; s.carry = null; s.notes = [];
  const sc = SCENARIOS[s.mode]?.start;
  return sc ? startFixed(advance(s), sc) : advance(s);
}

/**
 * A fixed save (the classroom's two nights): the weeks before it are played by the ordinary rules
 * with a fixed hand, so the rat has a real past; then the night is set exactly as the brief says —
 * the place, the time left, the body, what it knows, tomorrow's storm — and the first card opens.
 */
function startFixed(s, sc) {
  for (let guard = 0; guard < 800 && !s.ended && s.card; guard += 1) {
    const c = s.card;
    if (c.type === 'map' && !c.intro && onMap(s) && ageOf(s) >= sc.age) break;
    let r;
    if (c.type === 'scene') r = choose(s, c.choices.some((x) => x.id === 'grab') ? 'grab' : c.choices[0].id, c.seq);
    else if (c.type === 'map' && !c.intro) {
      const o = options(s);
      const a = o.skip.ok && ageOf(s) < sc.age - 14 ? { k: 'skip' }
        : !atHome(s) && homeOk(s) && preview(s, home(s).place).ok ? { k: 'go', to: home(s).place }
          : s.rat.food < 45 && o.forage.ok ? { k: 'forage' } : { k: 'sleep' };
      r = act(s, a, c.seq);
      if (!r.ok) r = act(s, { k: 'sleep' }, c.seq);
    } else r = proceed(s, c.seq);
    s = r.state;
  }
  if (s.ended || !onMap(s)) return s;
  const d = s.day;
  // tonight dry and calm, tomorrow one storm, the same for every class
  s.world.events = s.world.events.filter((e) => e.fixed || !['storm', 'rain', 'snow', 'cold', 'heat'].includes(e.type) || e.to < d - 1 || e.from > d + 3);
  s.world.events.push({ type: 'storm', from: d + 1, to: d + 1, fixed: true });
  s.world.events.sort((a, b) => a.from - b.from);
  // the rat: the same body, nothing in its mouth, no injury, the shop nest its home with nothing put away
  Object.assign(s.rat, sc.body, { wet: 0, carried: 0, carriedFrom: null, injuries: [], illness: null, poison: null });
  const h = home(s); h.cache = 0; h.state = 'ok';
  delete s.learned.redSteps;
  for (const m of Object.values(s.mem)) m.exits = (m.exits ?? []).filter((e) => e !== 'dry');
  for (const [p, f] of Object.entries(sc.knows)) { const m = know(s, p, 0); m.fam = Math.max(m.fam ?? 0, f); }
  s.trip = null; s.carry = null; s.chances = []; s.chanceDay = d; s.notes = [];
  moveTo(s, sc.place, 'out');
  s.night = freshNight(s); s.night.used = sc.used; s.night.local[sc.place] = true;
  s.flags.fixedStart = d;
  // the weeks before count only for the first meal; everything else is earned in the two nights
  s.achAt = s.achAt?.first_bite ? { first_bite: s.achAt.first_bite } : {};
  s.achNew = Object.keys(s.achAt); s.achQuiet = [...s.achNew];
  openCard(s, 'TN1', { forced: true, where: sc.place });
  return s;
}

export function choose(s0, choiceId, seq = null) {
  if (!s0?.card || s0.card.type !== 'scene') return { ok: false, error: 'noScene', state: s0 };
  if (seq != null && seq !== s0.card.seq) return { ok: false, error: 'stale', state: s0 };
  const s = clone(s0);
  const def = EVENTS[s.card.ev];
  const x = ctx(s, def, s.card.place);
  const c = availableChoices(s, def, x).find((ch) => ch.id === choiceId);
  if (!c) return { ok: false, error: 'unavailable', state: s0 };

  const before = snap(s);
  if (c.energy) body(s, { energy: -c.energy });
  const out = c.run ? c.run(x) : { k: 'G.hold' };
  if (s.flags.firstFoodDue && FIRST_FOOD[s.birth.hood] === def.id) { s.flags.firstFoodDue = false; s.flags.firstFoodDone = s.day; }
  // a moment the player plays with their own hands: the result comes from playMini()
  if (out.mini) return { ok: true, state: openMini(s, def, c.id, out, before) };
  return { ok: true, state: finishChoice(s, def, c.id, out, before) };
}

/* ------------------------------------------------------------------ minigames (played by hand) */
/** Open a hand-played moment in place of a result card. What it can change is decided here, not by the page. */
function openMini(s, def, choiceId, out, before) {
  const m = MINIS[out.mini];
  // the result card after it is drawn like the question before it (or like the place, from the night screen)
  const art = s.card?.art ?? { scene: PLACES[placeOf(s)].scene, layers: {} }; const time = s.card?.time ?? 'night';
  s.seq += 1;
  s.mini = { game: out.mini, ev: def.id, choice: choiceId, before, day: s.day, params: { ...(m.params ? m.params(s) : {}), ...(out.params ?? {}) } };
  s.card = {
    seq: s.seq, type: 'mini', game: out.mini, ev: def.id, choice: choiceId, day: s.day,
    place: placeOf(s), hood: PLACES[placeOf(s)].hood, season: season(s), stage: stageOf(s), weather: city(s).weather(s.day),
    params: s.mini.params, rat: look(s), seed: `${s.seed}/${s.day}/${out.mini}`, art, time,
  };
  return s;
}
/** Open a hand-played moment straight from the night screen (no question card before it). */
export function openMiniFrom(s, evId, choiceId, extra = {}) {
  const def = EVENTS[evId];
  return openMini(s, def, choiceId, { mini: MINI_OF[evId], params: extra }, snap(s));
}
/**
 * The page reports how the moment went; the engine clamps every number to what the game allows
 * (a result cannot be better than the game could give) and turns it into a result card.
 * `{ auto: true }` lets the moment play itself (dice, as before the minigame existed).
 */
export function playMini(s0, result = {}, seq = null) {
  if (!s0?.card || s0.card.type !== 'mini' || !s0.mini) return { ok: false, error: 'noMini', state: s0 };
  if (seq != null && seq !== s0.card.seq) return { ok: false, error: 'stale', state: s0 };
  const s = clone(s0);
  const m = s.mini; const game = MINIS[m.game]; const def = EVENTS[m.ev];
  const x = ctx(s, def, s.card.place);
  const r = result.auto ? game.auto(x, m.params) : game.clamp(result, m.params);
  const out = game.finish(x, r, m.params);
  s.mini = null;
  s.counts.minis = (s.counts.minis ?? 0) + 1;
  return { ok: true, state: finishChoice(s, def, m.choice, { ...out, played: r }, m.before) };
}

function finishChoice(s, def, choiceId, out, before) {
  const c = { id: choiceId };
  if (out.slots) useSlots(s, out.slots);

  const resultKey = out.k ? (out.k.includes('.') ? out.k : `${def.id}.${out.k}`) : null;
  s.log.push({ day: s.day, place: s.card.place, ev: def.id, choice: c.id, result: resultKey, changes: diff(before, s), age: ageOf(s), key: !!out.key, ...(out.played ? { mini: out.played } : {}) });
  for (const a of out.ach ?? []) award(s, a);
  // a clear danger (a cat, a dog, a hawk, a car) sat out in cover: Under Cover
  if (out.pose === 'hidden' && !out.death && s.rat.health > 0 && ['hide', 'freeze', 'wait', 'under', 'cover', 'duck'].includes(choiceId) && DANGER.has(def.id)) award(s, 'under_cover');
  // a choice that sets off: the walk is real (the slots, the ways still open), and starts after the card
  if (out.go && out.go !== placeOf(s)) {
    const legs = pathTo(s, placeOf(s), out.go, { avoidClosed: true });
    if (legs) s.trip = { target: out.go, legs: legs.map((l) => ({ from: l.from, to: l.to, r: l.route.id })), i: 0, day: s.day, origin: placeOf(s) };
  }

  if (out.death || s.rat.health <= 0) s.ended = { day: s.day, alive: false, cause: out.death ?? lastCause(s), ev: def.id, choice: c.id, direct: !!out.death };
  if (out.stop) s.ended = { day: s.day, alive: true, stopped: true, ev: def.id };

  if (!resultKey) {
    s.card = null;
    if (s.ended) return endCard(s, s.ended.alive ? 'end-title' : 'end-death');
    return afterCard(s);
  }
  s.seq += 1;
  const art = normArt(out, s);
  s.card = {
    seq: s.seq, type: 'result', final: !!s.ended, ev: def.id, choice: c.id, day: s.day,
    place: placeOf(s), hood: PLACES[placeOf(s)].hood, season: season(s), stage: stageOf(s),
    weather: city(s).weather(s.day), time: art.time ?? s.card.time,
    art: { ...art, scene: art.scene ?? s.card.art.scene, variant: art.variant ?? s.card.art.variant },
    rat: look(s), line: { k: resultKey, p: out.p }, why: (out.why ?? []).map((w) => ({ k: w.includes('.') ? w : `${def.id}.${w}` })),
    sound: out.sound ?? null, key: !!out.key || !!s.ended, calm: !!out.calm, ach: out.ach ?? [],
    death: s.ended?.alive === false ? s.ended.cause : null, mini: out.played ? { game: def.id, ...out.played } : null,
  };
  return s;
}

export function proceed(s0, seq = null) {
  if (!s0?.card) return { ok: false, error: 'noCard', state: s0 };
  if (seq != null && seq !== s0.card.seq) return { ok: false, error: 'stale', state: s0 };
  // going on past a hand-played moment = letting it play itself
  if (s0.card.type === 'mini') return playMini(s0, { auto: true }, seq);
  const s = clone(s0);
  const t = s.card.type;
  if (t === 'result') {
    if (s.ended) return { ok: true, state: endCard(s, s.ended.alive ? 'end-title' : 'end-death') };
    s.card = null;
    return { ok: true, state: afterCard(s) };
  }
  if (t === 'end-death') return { ok: true, state: endCard(s, 'end-title') };
  if (t === 'end-title') return { ok: true, state: endCard(s, 'end-map') };
  if (t === 'end-map') return { ok: true, state: endCard(s, 'end-poster') };
  if (t === 'end-poster') return { ok: true, state: endCard(s, 'end-again') };
  if (t === 'map' && s.card.intro) return act(s0, { k: 'begin' }, seq);
  return { ok: false, error: 'noNext', state: s0 };
}

/** The current card plus everything the screen needs (labels stay as text keys). */
export function view(s) {
  return s.card;
}

/* =================================================================== the map: one action at a time */

const freshNight = (s) => ({ day: s.day, used: 0, foraged: 0, rested: 0, local: {}, waited: null, danger: {} });
const slotsLeft = (s) => SLOTS - (s.night?.used ?? 0);
function useSlots(s, n) { s.night.used = Math.min(SLOTS, s.night.used + n); }
export const onMap = (s) => !!s.flags.mapOn && !s.ended;

/** What the rat may do here, now, and why not. Every entry: {ok, why?}. Pure. */
export function options(s) {
  const P = PLACES[placeOf(s)];
  const left = slotsLeft(s);
  const busy = left <= 0 ? 'night' : null;
  const r = s.rat;
  const o = {};
  o.forage = busy ? no(busy) : r.energy < 6 ? no('tired') : yes();
  o.rest = busy ? no(busy) : yes();
  // a nest: a nestable place, and a dry corner found there (or a nest the rat already had there)
  const ownHere = Object.values(s.homes).find((h) => h.place === placeOf(s));
  const sealed = city(s).sealAt(placeOf(s), s.day);
  if (!P.nestable) o.search = no('noNest');
  else if (ownHere?.state === 'ok' || s.mem[placeOf(s)]?.nestSpot) o.search = no('found');
  else o.search = busy ? no(busy) : yes();
  if (homeOk(s) && home(s).place === placeOf(s)) o.settle = no('isHome');
  else if (!P.nestable) o.settle = no('noNest');
  else if (ownHere?.state === 'sealed' || (sealed && sealed.from > (ownHere?.since ?? -1) && !s.mem[placeOf(s)]?.nestSpotAfterSeal)) o.settle = no('sealed');
  else if (!s.mem[placeOf(s)]?.nestSpot && ownHere?.state !== 'ok' && ownHere?.state !== 'left') o.settle = no('searchFirst');
  else if (P.low && (city(s).storm(s.day) || city(s).rain(s.day))) o.settle = no('wet');
  else if (ageOf(s) < AGE.independent) o.settle = no('tooYoung');
  else o.settle = busy ? no(busy) : yes();
  const loc = LOCAL[placeOf(s)];
  if (!loc) o.local = no('none');
  else if (s.night.local[placeOf(s)]) o.local = no('doneTonight');
  else if (loc === 'A01' && learned(s, 'redSteps')) o.local = no('none');
  // the player's own choice to go and look: no cooldown, but there has to be something to do
  else if (!busy && !eligible(s, loc, true, { ignoreCool: true })) o.local = no('quietNow');
  else o.local = busy ? no(busy) : yes();
  o.mate = mateCheck(s);
  const carrySteps = s.carry ? (s.carry.path ?? [s.carry.r]).reduce((a, id) => a + (ROUTE_BY_ID[id]?.steps ?? 1), 0) : 0;
  o.carry = s.carry && placeOf(s) === s.carry.from ? (busy ? no(busy) : carrySteps > left ? no('nightShort') : yes()) : no('none');
  o.sleep = yes();
  o.quiet = s.trip ? no('onTrip') : s.carry ? no('carrying') : yes();
  // tonight's chances (dealt when the night's map opened) and letting the days pass
  o.chances = (s.chances ?? []).filter((c) => c.until >= s.day).map((c) => ({ ...c, here: c.place === placeOf(s), ...(c.place === placeOf(s) ? (busy && busy !== 'night' ? no(busy) : left < 1 ? no('night') : yes()) : (() => {
    const pv = preview(s, c.place);
    if (!pv.ok) return no(pv.why);
    // arriving after it is over is not going for it: say so, before the walk
    if (pv.arrive.day > c.until) return { ...no('tooLate'), nights: pv.nights, steps: pv.steps, arrive: pv.arrive };
    return { ok: true, nights: pv.nights, steps: pv.steps, arrive: pv.arrive };
  })()) }));
  // keep to your routine: only from a nest the rat lives in, with nothing in hand
  // (a dry corner the rat has found here counts as a base too: a temporary shelter or a nest spot)
  const base = atHome(s) || !!(s.mem[placeOf(s)]?.tempSpot || s.mem[placeOf(s)]?.nestSpot);
  o.skip = s.carry ? no('carrying') : s.trip ? no('onTrip') : !base ? no('notHome') : s.rat.food < 30 || s.rat.water < 30 ? no('hungry') : yes();
  o.here = hereOptions(s, { left, busy: busy === 'night' ? null : busy });
  // before dawn with the night used up, away from the nest: where to spend the day
  const dawn = left <= 0 && !atHome(s) && !s.carry && !s.trip && !coveredHere(s);
  o.dawn = dawn ? {
    cover: yes(),
    homeward: !homeOk(s) ? no('noHome') : (() => { const pv = preview(s, home(s).place, { ignoreNight: true }); return pv.ok ? { ok: true, steps: pv.steps, first: pv.legs[0].steps } : no(pv.why); })(),
    shelter: s.mem[placeOf(s)]?.tempSpot ? no('found') : yes(),
  } : null;
  // the next stretch must fit in what is left of the night (a leg never splits across nights)
  const nextLeg = s.trip ? ROUTE_BY_ID[s.trip.legs[s.trip.i]?.r] : null;
  o.continue = s.trip ? (busy ? no(busy) : nextLeg && nextLeg.steps > left ? no('nightShort') : yes()) : no('none');
  return o;
}
const yes = () => ({ ok: true });
const no = (why) => ({ ok: false, why });

/** Can this rat look for a mate here, now? One honest reason when not. */
export function mateCheck(s) {
  if (!isMature(s)) return no('tooYoung');
  if (s.family.pregnancy) return no('pregnant');
  if (dependentLitter(s) && s.rat.sex === 'female') return no('nursing');
  const P = PLACES[placeOf(s)];
  if (!P.colony && !companionsNear(s).length) return no('noRats');
  if (s.rat.energy < 25 || s.rat.health < 45 || condition(s) < 40) return no('rest');
  if (s.night.local.mate) return no('doneTonight');
  if (slotsLeft(s) <= 0) return no('night');
  return yes();
}

export function act(s0, action, seq = null) {
  if (!s0?.card || s0.card.type !== 'map') return { ok: false, error: 'noMap', state: s0 };
  if (seq != null && seq !== s0.card.seq) return { ok: false, error: 'stale', state: s0 };
  const s = clone(s0);
  s.card = null;
  const k = action?.k;
  const P = PLACES[placeOf(s)];
  if (k === 'begin') {
    // the first night out: the first food of this neighbourhood, as a card
    s.flags.mapOn = s.day;
    s.night ??= freshNight(s);
    const id = FIRST_FOOD[s.birth.hood];
    // the mother leads the way to this neighbourhood's food the first time; it takes part of the night
    const spot = id && EVENTS[id].where ? EVENTS[id].where({ s }) : null;
    if (spot && PLACES[spot] && spot !== placeOf(s)) moveTo(s, spot, 'out');
    s.flags.firstFoodDue = true;
    if (id && eligible(s, id, true)) { useSlots(s, 1); if (spot) s.night.local[spot] = true; openCard(s, id, { forced: true, where: spot ?? placeOf(s) }); return { ok: true, state: s }; }
    s.flags.firstFoodDue = false;
    return { ok: true, state: toMap(s) };
  }
  const opt = options(s);
  const fail = (why) => ({ ok: false, error: why, state: s0 });
  switch (k) {
    case 'go': {
      const to = action.to;
      if (!PLACES[to] || to === placeOf(s)) return fail('here');
      const pv = preview(s0, to);
      if (!pv.ok) return fail(pv.why);
      s.trip = { target: to, legs: pv.legs.map((l) => ({ from: l.from, to: l.to, r: l.route.id })), i: 0, day: s.day, origin: placeOf(s), detour: pv.blocked ? pv.blocked.why : null };
      return { ok: true, state: walk(s) };
    }
    case 'continue':
      if (!opt.continue.ok) return fail(opt.continue.why);
      if (s.trip) delete s.trip.auto; // the player chose to go on: walk on again by itself
      return { ok: true, state: walk(s) };
    case 'stop':
      if (!s.trip) return fail('none');
      s.trip = null; note(s, 'stopped', { place: placeOf(s) });
      return { ok: true, state: toMap(s) };
    case 'forage': {
      if (!opt.forage.ok) return fail(opt.forage.why);
      useSlots(s, 1);
      const got = forageHere(s);
      s.night.foraged += got.food;
      ateHere(s, got.food, got.why);
      note(s, got.food >= 6 ? 'ate' : got.food > 0 ? 'ateLittle' : 'ateNothing', { n: got.food, place: placeOf(s), why: got.why });
      know(s, placeOf(s), 0.5);
      // something may happen while the rat is out in the open
      const id = placeEvent(s);
      if (id) { openCard(s, id, { forced: true, where: placeOf(s) }); return { ok: true, state: s }; }
      return { ok: true, state: endIfDone(s) };
    }
    case 'rest': {
      if (!opt.rest.ok) return fail(opt.rest.why);
      useSlots(s, 1); s.night.rested += 1;
      if (activeInjury(s)) s.flags.restedHurt = s.day;
      const gain = atHome(s) ? 18 : P.shelter || P.nestable ? 12 : 7;
      body(s, { energy: gain });
      note(s, 'rested', { n: gain });
      return { ok: true, state: endIfDone(s) };
    }
    case 'search': {
      if (!opt.search.ok) return fail(opt.search.why);
      useSlots(s, 1); body(s, { energy: -4 });
      const m = know(s, placeOf(s), 0.5);
      const p = 0.45 + 0.12 * Math.min(3, m.fam);
      if (rollFor(s.seed, s.mode, s.day, 'nestSearch', placeOf(s), s.night.used) < p) {
        m.nestSpot = s.day; if (city(s).sealAt(placeOf(s), s.day)) m.nestSpotAfterSeal = true;
        note(s, 'nestFound', { place: placeOf(s) });
      } else note(s, 'nestNotYet', { place: placeOf(s) });
      return { ok: true, state: endIfDone(s) };
    }
    case 'settle': {
      if (!opt.settle.ok) return fail(opt.settle.why);
      useSlots(s, 1);
      const prev = home(s); const lit = dependentLitter(s);
      const h = settle(s, placeOf(s));
      if (h.state !== 'ok') h.state = 'ok';
      if (!s.flags.settledOwn && h.kind !== 'birth') s.flags.settledOwn = s.day;
      // food the rat is carrying goes into the new nest; the old stash stays where it is
      if (s.rat.carried) { h.cache += s.rat.carried; s.rat.carried = 0; }
      note(s, 'settled', { place: placeOf(s), left: lit && lit.homeId !== h.id ? lit.alive : 0, oldCache: prev && prev.id !== h.id ? prev.cache : 0 });
      s.log.push({ day: s.day, place: placeOf(s), ev: 'MAP', choice: 'settle', result: 'map.settled', changes: { home: h.id }, age: ageOf(s), key: true });
      // the first nest of its own: built by hand
      if (!s.flags.builtOnce && !s.flags.noMini) { s.flags.builtOnce = s.day; return { ok: true, state: openMiniFrom(s, 'H_NEST', 'build') }; }
      return { ok: true, state: endIfDone(s) };
    }
    case 'local': {
      if (!opt.local.ok) return fail(opt.local.why);
      s.night.local[placeOf(s)] = true;
      useSlots(s, 1); localDone(s);
      openCard(s, LOCAL[placeOf(s)], { forced: true, where: placeOf(s) });
      return { ok: true, state: s };
    }
    case 'mate': {
      if (!opt.mate.ok) return fail(opt.mate.why);
      s.night.local.mate = true;
      useSlots(s, 1);
      openCard(s, 'D04', { forced: true, where: placeOf(s) });
      return { ok: true, state: s };
    }
    case 'carry': {
      if (!opt.carry.ok) return fail(opt.carry.why);
      return { ok: true, state: carryBatch(s) };
    }
    case 'store': {
      // food carried in the mouth goes into the stash at home, or a little food comes out of it
      if (!atHome(s)) return fail('notHome');
      const h = home(s);
      if (s.rat.carried) storeCarried(s);
      else if (h.cache > 0) { const t = Math.min(h.cache, 12); h.cache -= t; s.rat.carried = t; s.rat.carriedFrom = null; note(s, 'took', { n: t }); }
      else return fail('empty');
      return { ok: true, state: toMap(s) };
    }
    case 'chance': {
      const c = opt.chances.find((x) => x.id === action.id);
      if (!c) return fail('gone');
      if (!c.ok) return fail(c.why);
      s.chances = s.chances.filter((x) => x.id !== c.id);
      if (c.here) { useSlots(s, 1); openCard(s, c.id, { forced: true, where: placeOf(s) }); return { ok: true, state: s }; }
      // somewhere else: walk there; the chance opens on arrival if it is still there
      const pv = preview(s, c.place);
      s.trip = { target: c.place, legs: pv.legs.map((l) => ({ from: l.from, to: l.to, r: l.route.id })), i: 0, day: s.day, origin: placeOf(s), chance: { id: c.id, until: c.until } };
      return { ok: true, state: walk(s) };
    }
    case 'skip':
      if (!opt.skip.ok) return fail(opt.skip.why);
      return { ok: true, state: skipAhead(s) };
    case 'here': {
      const a = action.a; const o = opt.here[a];
      if (!HERE_ACTIONS.includes(a) || !o) return fail('unknown');
      if (!o.ok) return fail(o.why);
      useSlots(s, 1);
      localDone(s);
      if (a === 'build') return { ok: true, state: openMiniFrom(s, 'H_NEST', 'build') };
      const r = doHere(s, a, o);
      if (a === 'eat') ateHere(s, r.note.p?.n ?? 0);
      note(s, r.note.k, { ...r.note.p, place: placeOf(s) });
      s.log.push({ day: s.day, place: placeOf(s), ev: 'HERE', choice: a, result: r.note.k, changes: {}, age: ageOf(s), key: a === 'sniff' });
      // something may happen while the rat is out in the open doing it (once a night per place)
      if (r.risk > 0 && !(s.night.danger ??= {})[placeOf(s)] && rollFor(s.seed, s.mode, s.day, 'hereRisk', placeOf(s), s.night.used, a) < r.risk) {
        const id = placeEvent(s, 1);
        if (id) { s.night.danger[placeOf(s)] = true; openCard(s, id, { forced: true, where: placeOf(s) }); return { ok: true, state: s }; }
      }
      // fast by default: after two idle things (waiting, resting, or the same thing again) the rest goes by
      // itself, to the next moment worth deciding. Things that change the place or what the rat has or
      // knows (eating, drinking, carrying, a find) do not count: the rat stays and the player goes on.
      const idle = a === 'wait' || a === 'rest' || s.night.lastHere === a;
      s.night.lastHere = a;
      if (idle) s.night.ordinary = (s.night.ordinary ?? 0) + 1;
      if (s.night.ordinary >= ORDINARY_PER_NIGHT && !s.card) return { ok: true, state: autoAdvance(s) };
      return { ok: true, state: endIfDone(s) };
    }
    case 'cover': case 'shelter': case 'homeward': {
      if (!opt.dawn) return fail('notDawn');
      if (!opt.dawn[k].ok) return fail(opt.dawn[k].why);
      return { ok: true, state: dawnChoice(s, k) };
    }
    case 'sleep':
      return { ok: true, state: endNight(s) };
    case 'pass': {
      // let the rest of the night go by here: then the dawn question (or, at the nest, the next night)
      if (s.carry) return fail('carrying');
      s.night.used = SLOTS;
      return { ok: true, state: endIfDone(s) };
    }
    case 'quiet':
      if (!opt.quiet.ok) return fail(opt.quiet.why);
      s.flags.quietFrom = s.day;
      return { ok: true, state: endNight(s, true) };
    default:
      return fail('unknown');
  }
}

/** Walk the planned legs while the night allows; stop at anything that needs a decision. */
function walk(s) {
  for (let guard = 0; guard < 20 && s.trip && s.trip.i < s.trip.legs.length; guard += 1) {
    const leg = s.trip.legs[s.trip.i]; const route = ROUTE_BY_ID[leg.r];
    if (placeOf(s) !== leg.from) { s.trip = null; break; }
    const st = legStatus(s, route);
    if (!st.ok) {
      // out of night: sleep where you are and walk on tomorrow (no stop on the map unless something happens)
      if (st.why === 'night' && s.trip.auto !== false && !s.flags.walkedOn) { s.flags.walkedOn = true; return endNight(s, false, { walkOn: true }); }
      // a closed way says closed; the rat's own limits (too young, too tired) say so plainly
      const closedWhy = ['construction', 'flood', 'wind', 'closed'].includes(st.why);
      note(s, st.why === 'night' ? 'nightShort' : closedWhy ? 'blocked' : 'cantGo', { why: st.why, place: placeOf(s), to: leg.to, steps: route.steps });
      if (st.why !== 'night') s.trip = null;
      return toMap(s);
    }
    s.flags.walkedOn = null;
    // a bridge or the ferry: a scene of its own, decided on the spot — the first times. A crossing
    // made twice before is made as usual (a line, no question), unless a storm makes it new again
    const crossed = s.counts.cross?.[route.id] ?? 0;
    const kId = route.mode === 'ferry' ? 'K_FERRY' : 'K_BRIDGE';
    if ((route.mode === 'bridge' || route.mode === 'ferry') && !leg.decided && ((crossed >= 2 && !city(s).storm(s.day)) || shownCount(s, kId) >= MAX_SHOWN)) {
      s.counts.cross = s.counts.cross ?? {};
      walkLeg(s, route, leg.to); s.trip.i += 1;
      s.counts.cross[route.id] = crossed + 1;
      if (route.mode === 'ferry') { s.learned.ferry = s.learned.ferry ?? { day: s.day, place: leg.from }; useSlots(s, 1); }
      note(s, route.mode === 'ferry' ? 'crossFerry' : 'crossBridge', { place: leg.to });
      continue;
    }
    if ((route.mode === 'bridge' || route.mode === 'ferry') && !leg.decided) {
      s.flags.crossing = { r: route.id, to: leg.to, from: leg.from };
      openCard(s, route.mode === 'ferry' ? 'K_FERRY' : 'K_BRIDGE', { forced: true, where: placeOf(s) });
      return s;
    }
    walkLeg(s, route, leg.to);
    s.trip.i += 1;
    const id = legEvent(s, route);
    if (id) { openCard(s, id, { forced: true, where: placeOf(s) }); return s; }
  }
  if (s.trip && s.trip.i >= s.trip.legs.length) {
    const ch = s.trip.chance; arrive(s);
    // the chance that brought the rat here: still there, or gone
    if (ch && s.day <= ch.until && !s.flags.newHood && shownCount(s, ch.id) < MAX_SHOWN) { if (slotsLeft(s) > 0) useSlots(s, 1); openCard(s, ch.id, { forced: true, where: placeOf(s) }); return s; }
    if (ch && s.day <= ch.until) s.flags.pendingChance = ch;
    else if (ch) note(s, 'chanceGone', { place: placeOf(s) });
  }
  // a moment the arrival made (the first food put away): shown before the night goes on
  if (s.flags.moment) { const id = s.flags.moment; s.flags.moment = null; s.notes = (s.notes ?? []).filter((n) => n.k !== 'stored'); openCard(s, id, { forced: true, where: placeOf(s) }); return s; }
  // anything due on arrival (the first dawn somewhere new, a storm)
  const pick = pickCard(s, { now: true });
  if (pick) { openCard(s, pick.id, pick); return s; }
  return endIfDone(s);
}

/** One leg actually walked: time, strength, a little of the food being carried. */
export function walkLeg(s, route, to) {
  // the first time the rat sets foot in a neighbourhood where rats live: a dawn card, once
  const hd = PLACES[to].hood;
  if (LIVING.includes(hd) && !Object.keys(s.mem).some((p) => PLACES[p].hood === hd && (s.mem[p].fam ?? 0) > 0)) s.flags.newHood = { hood: hd, day: s.day };
  rememberSpot(s, placeOf(s));
  useSlots(s, route.steps);
  const eat = Math.min(s.rat.carried, route.long ? 4 : 0); s.rat.carried -= eat;
  body(s, { energy: -Math.round(route.energy / mobility(s)), food: -Math.round(route.steps * 1.5) + eat });
  s.counts.km = (s.counts.km ?? 0) + legKm(placeOf(s), to, route.steps);
  moveTo(s, to, 'out');
  const seenWay = (s.walked ??= {})[route.id];
  if (seenWay == null) s.walked[route.id] = s.day;
  // a shortcut found (the gap the builders left), walked for real
  if (route.needs && route.needs !== 'redSteps') award(s, 'gap_in_the_wall', to);
  // old now, on a way first walked young
  if (stageOf(s) === 'old' && seenWay != null && seenWay - s.birth.day < AGE.oldOnset * 0.6) award(s, 'old_shortcut', to);
  // healed after resting while hurt: the walk that was hard is ordinary again
  if (s.flags.backOnFeet != null && !activeInjury(s)) { award(s, 'back_on_my_feet', to); s.flags.backOnFeet = null; }
  // the red-step gap, walked for real the first time: Red Brick Secret
  if (route.needs === 'redSteps' && !s.achAt?.red_brick_secret) award(s, 'red_brick_secret', 'lm_steps');
  s.counts.legs = (s.counts.legs ?? 0) + 1;
  if (route.mode === 'bridge') { s.counts.bridges = (s.counts.bridges ?? 0) + 1; (s.flags.crossed ??= {})[route.bridge] = s.day; }
  if (route.mode === 'ferry') s.counts.ferries = (s.counts.ferries ?? 0) + 1;
  visitBoro(s);
}
/** Carried somewhere without walking (a bus hold, the late ferry): the place, the borough, the first dawn. */
/** Roughly how far a stretch is: across neighbourhoods by their places on the globe, within one by its steps. */
export function legKm(from, to, steps = 1) {
  const a = HOODS[PLACES[from].hood].geo; const b = HOODS[PLACES[to].hood].geo;
  if (PLACES[from].hood === PLACES[to].hood || !a || !b) return 0.15 * steps;
  const R = 6371; const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad; const dLon = (b[1] - a[1]) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
export function rideTo(s, to, how) {
  s.counts.km = (s.counts.km ?? 0) + legKm(placeOf(s), to);
  const hd = PLACES[to].hood;
  if (LIVING.includes(hd) && !Object.keys(s.mem).some((p) => PLACES[p].hood === hd && (s.mem[p].fam ?? 0) > 0)) s.flags.newHood = { hood: hd, day: s.day };
  moveTo(s, to, 'out');
  if (how === 'ferry') s.counts.ferries = (s.counts.ferries ?? 0) + 1;
  s.trip = null;
  visitBoro(s);
}
/** Something done in a place (not just passing through): counts for its borough. */
export function localDone(s) {
  const p = placeOf(s); const b = HOODS[PLACES[p].hood].boro;
  if (!b) return;
  s.localBoros ??= {};
  if (s.localBoros[b] == null) s.localBoros[b] = s.day;
  if (b !== HOODS[s.birth.hood].boro) award(s, 'across_the_water', p);
  if (Object.keys(s.localBoros).length >= 5) award(s, 'five_boroughs', p);
}
function visitBoro(s) {
  const b = HOODS[PLACES[placeOf(s)].hood].boro;
  s.boros ??= {};
  if (!s.boros[b]) { s.boros[b] = s.day; s.trail.push({ day: s.day, place: placeOf(s), kind: 'boro' });  }
}

/** Food in the mouth goes into the nest's stash. Food the rat found itself, put away the first time: Save a Bite. */
function storeCarried(s) {
  const h = home(s); const n = s.rat.carried; const from = s.rat.carriedFrom;
  h.cache += n; note(s, 'stored', { n }); s.rat.carried = 0; s.rat.carriedFrom = null;
  if (from && from !== h.place && !s.achAt?.save_a_bite) { award(s, 'save_a_bite', h.place); s.flags.moment = 'A_STASH'; }
}
function arrive(s) {
  const t = s.trip; s.trip = null;
  const p = placeOf(s);
  const first = (s.mem[p]?.visits ?? 0) === 0;
  const m = know(s, p, 0.5); m.visits = (m.visits ?? 0) + 1;
  if (homeOk(s) && home(s).place === p) {
    s.rat.at = { place: p, spot: 'nest' };
    if (s.rat.carried) storeCarried(s);
    note(s, 'home', { place: p });
  } else note(s, first ? 'arrivedNew' : 'arrived', { place: p, from: t?.origin });
  if (t?.detour && t.target === p) award(s, 'long_way_round', p);
  if (homeOk(s) && home(s).place === p && t && t.origin !== p && slotsLeft(s) <= 1) award(s, 'home_before_dawn', p);
  // out of a flooding nest and onto dry ground; by a high way the rat had found before: Above the Waterline
  if (s.flags.nestWet === s.day && PLACES[p].high && t) {
    note(s, 'dryNow', { place: p });
    const byHigh = t.legs.some((l) => { const n = ROUTE_BY_ID[l.r]?.needs; return n && s.learned[n] && s.learned[n].day < s.day; });
    if (byHigh) award(s, 'above_waterline', p);
  }
  const rv = revisit(s, p);
  if (rv) note(s, 'revisit', { place: p, ...rv });
  // hungry, food here, few people about: the rat eats without being asked
  autoEat(s, p);
}
function autoEat(s, p) {
  if (s.rat.food >= 45 || !onMap(s)) return;
  const st = commitSpot(s, p); const n = spotInfo(s, p);
  // the hungrier, the more people it will put up with (a starving rat eats in front of anyone)
  if (n.food < 3 || n.crowd >= (s.rat.food < 25 ? 0.75 : 0.6)) return;
  const k = Math.min(st.food, 22, 100 - Math.round(s.rat.food));
  if (k <= 0) return;
  st.food -= k; body(s, { food: k }); s.counts.meals += 1;
  ateHere(s, k);
  note(s, 'autoAte', { n: k, place: p, kind: n.kind });
}

/** Is this leg walkable now? {ok} or {ok:false, why}. */
export function legStatus(s, route, { ignoreNight = false, homeward = false } = {}) {
  const c = city(s).closed(route, s.day);
  if (c) return { ok: false, why: c };
  if (route.needs && !learned(s, route.needs) && !(route.needs === 'siteGap' && city(s).fact('siteGap', s.day))) return { ok: false, why: 'unknown' };
  if (isDependent(s) || ageOf(s) < AGE.wean) return { ok: false, why: 'tooYoung' };
  // a young rat does not set off far from home; it may always walk back to it
  if (route.long && !homeward && !(s.trip && homeOk(s) && s.trip.target === home(s).place) && !isMature(s) && ageOf(s) < AGE.independent + 20) return { ok: false, why: 'tooYoungFar' };
  if (s.rat.energy < Math.round(route.energy / mobility(s)) * 0.8) return { ok: false, why: 'tired' };
  if (!ignoreNight && route.steps > slotsLeft(s)) return { ok: false, why: 'night' };
  return { ok: true };
}

/** Shortest way by night slots through routes this rat can see. Closed routes are avoided when `avoidClosed`. */
export function pathTo(s, from, to, { avoidClosed = false } = {}) {
  const dist = { [from]: 0 }; const prev = {}; const done = new Set();
  for (let guard = 0; guard < 200; guard += 1) {
    let u = null;
    for (const [n, d] of Object.entries(dist)) if (!done.has(n) && (u == null || d < dist[u])) u = n;
    if (u == null || u === to) break;
    done.add(u);
    for (const { route, to: v } of routesFrom(u)) {
      if (route.needs && !learned(s, route.needs) && !(route.needs === 'siteGap' && city(s).fact('siteGap', s.day))) continue;
      if (avoidClosed && city(s).closed(route, s.day)) continue;
      const d = dist[u] + route.steps + (route.mode === 'open' ? 0.2 : 0);
      if (dist[v] == null || d < dist[v]) { dist[v] = d; prev[v] = { u, route }; }
    }
  }
  if (dist[to] == null) return null;
  const legs = [];
  for (let n = to; prev[n]; n = prev[n].u) legs.unshift({ from: prev[n].u, to: n, route: prev[n].route });
  return legs;
}

/**
 * Everything the player sees before setting off. Pure: looking costs nothing.
 * {ok, why, legs[], steps, nights, energy, exposure, weather, shelters[], back, blocked, alt, pups}
 */
export function preview(s, to, { ignoreNight = false } = {}) {
  const here = placeOf(s);
  if (!PLACES[to]) return { ok: false, why: 'unknown' };
  if (to === here) return { ok: false, why: 'here' };
  if (isDependent(s) || ageOf(s) < AGE.wean || !onMap(s)) return { ok: false, why: 'tooYoung' };
  const direct = pathTo(s, here, to);
  if (!direct) return { ok: false, why: 'noWay' };
  const c = city(s);
  // a closed leg: take the detour if there is one, otherwise say when it opens
  let legs = direct; let blocked = null;
  const shut = direct.find((l) => c.closed(l.route, s.day));
  if (shut) {
    blocked = { from: shut.from, to: shut.to, why: c.closed(shut.route, s.day) };
    const alt = pathTo(s, here, to, { avoidClosed: true });
    if (alt) legs = alt;
  }
  const out = { ok: true, to, legs: legs.map((l) => ({ ...l, steps: l.route.steps, mode: l.route.mode, closed: c.closed(l.route, s.day) })) };
  out.steps = legs.reduce((a, l) => a + l.route.steps, 0);
  // nights: the slots left tonight first, then whole nights; a leg never splits across nights
  let nights = 1; let left = ignoreNight ? SLOTS : slotsLeft(s);
  for (const l of legs) { if (l.route.steps > left) { nights += 1; left = SLOTS; } left -= l.route.steps; }
  out.nights = nights;
  // the night and the part of the night you would get there
  out.arrive = { day: s.day + nights - 1, slot: SLOTS - left, name: SLOT_NAMES[Math.min(SLOTS - 1, SLOTS - left)] };
  out.left = slotsLeft(s);
  out.energy = legs.reduce((a, l) => a + Math.round(l.route.energy / mobility(s)), 0);
  out.exposure = Math.min(1, legs.reduce((a, l) => a + ({ open: 0.25, bridge: 0.3, street: 0.1, ferry: 0.15, covered: 0.03, underground: 0.08 }[l.route.mode] ?? 0.1) * l.route.steps, 0) / 3);
  out.weather = c.storm(s.day) ? 'storm' : c.rain(s.day) ? 'rain' : c.cold(s.day) ? 'cold' : c.heat(s.day) ? 'heat' : null;
  out.shelters = legs.map((l) => l.to).filter((p) => p !== to && (PLACES[p].shelter || PLACES[p].nestable));
  out.back = !!pathTo(s, to, here);
  // the way home from there, by the ways open tonight, and whether it fits in what is left of the night
  if (homeOk(s) && home(s).place !== to) {
    const hl = pathTo(s, to, home(s).place, { avoidClosed: true });
    if (hl) {
      const steps = hl.reduce((a, l) => a + l.route.steps, 0);
      out.home = { steps, via: hl.length > 1 ? hl.slice(0, -1).map((l) => l.to) : [], fits: nights === 1 && steps <= left, left };
    } else out.home = { none: true };
  }
  out.crossings = legs.filter((l) => ['bridge', 'ferry'].includes(l.route.mode)).map((l) => l.route.bridge ?? 'ferry');
  if (blocked) {
    out.blocked = blocked;
    out.detour = legs !== direct;
    out.waitUntil = blocked.why === 'flood' || blocked.why === 'wind' ? 'afterStorm' : 'construction';
    if (!out.detour) { out.ok = false; out.why = 'closed'; }
  }
  // every stretch, not just the first: a young rat must not set off on a way it cannot finish
  const homeward = homeOk(s) && to === home(s).place;
  for (const l of legs) {
    const st = legStatus(s, l.route, { ignoreNight: true, homeward });
    if (out.ok && !st.ok && st.why !== 'night' && !(st.why === 'tired' && l !== legs[0]) && !['construction', 'flood', 'wind'].includes(st.why)) { out.ok = false; out.why = st.why; break; }
  }
  if (out.energy > s.rat.energy + 25 * (out.nights - 1)) out.short = true;
  const lit = dependentLitter(s);
  if (lit) out.pups = { n: lit.alive, at: s.homes[lit.homeId]?.place ?? lit.place, roundTrip: out.nights * 2 };
  if (s.family.pregnancy) out.dueIn = s.family.pregnancy.due - s.day;
  return out;
}

/** Food found in one slot here, now. Timing matters where the place has a rhythm. */
/**
 * A meal, as the record of the life sees it: where the rat eats this night, a food source that failed
 * (and the next one found somewhere else), a kitchen's hours known and used.
 */
function ateHere(s, n, why = []) {
  const p = placeOf(s); const c = city(s);
  if (n >= 6) s.night.ateHood = PLACES[p].hood;
  const failed = why.includes('locked') || c.restClosed(p, s.day) || (PLACES[p].loading && c.earlyPickup(p, s.day));
  if (failed && n < 6) s.flags.foodLost = p;
  else if (n >= 6 && s.flags.foodLost && s.flags.foodLost !== p) { award(s, 'different_door', p); s.flags.foodLost = null; }
  if (n > 0 && (why.includes('sched') || why.includes('window'))) award(s, 'after_closing', p);
}
function forageHere(s) {
  const p = placeOf(s); const P = PLACES[p]; const c = city(s); const ssn = season(s);
  const f = fam(s, p);
  const skill = f >= 3 ? 1 : f >= 2 ? 0.85 : f >= 1 ? 0.7 : 0.45;
  let food = seasonal(P.food, ssn) * c.foodFactor(p, s.day);
  const why = [];
  const slot = s.night.used - 1; // the slot just begun (0, 1, 2)
  // a locked lid: only a rat that knows the kitchen's hours still catches scraps at the door
  if (c.binLocked(p, s.day)) { if (s.mem[p]?.sched) { food *= 2.3; why.push('sched'); } else why.push('locked'); }
  // Long Island City: the loading dock is worth it in one slot only (the one after the trucks)
  if (P.loading) {
    const win = loadingSlot(s);
    if (slot === win) { food += P.loading * (c.earlyPickup(p, s.day) ? 0.5 : 1); why.push('window'); }
    else if (slot < win) why.push('early');
    else why.push('late');
  }
  // DUMBO: after an event on the waterfront, scraps everywhere — far from cover
  if (P.picnic && (c.picnic(s.day) || c.fair(p, s.day))) { food += P.picnic * 0.6; why.push('event'); }
  // St. George: the ferry crowds come and go at the start and end of the night
  if (p === 'sg_term') { if (slot === 1) { food *= 0.4; why.push('quiet'); } else why.push('crowd'); }
  if (c.storm(s.day) && !P.shelter) food *= 0.5;
  const n = Math.round(Math.min(16, food * skill * mobility(s)) + (food > 0 ? 1 : 0));
  body(s, { food: n });
  const w = P.water && !(P.water.off ?? []).includes(ssn) ? Math.min(12, P.water.amount * 1.5) : 2;
  body(s, { water: w + (c.rain(s.day) || c.storm(s.day) ? 6 : 0) });
  s.counts.meals += n > 0 ? 1 : 0;
  return { food: n, why };
}
/** The loading dock's rhythm for this night (0 early, 1 midnight, 2 before dawn); the same all season. */
export const loadingSlot = (s) => [1, 1, 2, 1][Math.floor(s.day / 91) % 4];

/** While foraging somewhere: a moment that belongs to this place, sometimes. */
function placeEvent(s, force = 0) {
  const p = placeOf(s);
  const chance = force || 0.2 + (s.night.foraged > 0 ? 0.05 : 0);
  if (rollFor(s.seed, s.mode, s.day, 'placeEv', p, s.night.used) >= chance) return null;
  const pool = [];
  for (const def of Object.values(EVENTS)) {
    if (!['local', 'urgent', 'echo'].includes(def.kind) || def.mapOnly === false) continue;
    if (!def.placeEvent) continue;
    if (!eligible(s, def.id, true)) continue;
    const x = ctx(s, def); const where = def.where ? def.where(x) : p;
    if (where !== p) continue;
    x.where = where;
    const w = def.weight ? def.weight(x) : 1;
    if (w > 0) pool.push([def.id, w]);
  }
  if (!pool.length) return null;
  const total = pool.reduce((a, [, w]) => a + w, 0);
  let roll = rollFor(s.seed, s.mode, s.day, 'placeWhich', p, s.night.used) * total;
  for (const [id, w] of pool) { roll -= w; if (roll <= 0) return id; }
  return pool[0][0];
}

/** Something on the way: only dangers that belong to this kind of route and place. */
function legEvent(s, route) {
  const id = legEvent0(s, route);
  return id && shownCount(s, id) < MAX_SHOWN ? id : null;
}
function legEvent0(s, route) {
  const p = placeOf(s); const P = PLACES[p];
  const roll = rollFor(s.seed, s.mode, s.day, 'leg', route.id, s.night.used);
  const chance = { street: 0.1, underground: 0.12, open: 0.14, covered: 0.04 }[route.mode] ?? 0;
  if (roll >= chance) return null;
  if (route.mode === 'underground') { s.flags.B10_v = 'train'; return 'B10'; }
  const pick = rollFor(s.seed, s.mode, s.day, 'legWhich', route.id);
  if (route.mode === 'open' && (P.risks.hawk ?? 0) > 0 && pick < 0.4) return 'C02';
  if (route.mode === 'open' && (P.risks.dog ?? 0) > 0 && pick < 0.7) return 'C03';
  if ((P.risks.traffic ?? 0) > 0.2 && pick > 0.6) { s.flags.B10_v = 'street'; return 'B10'; }
  if ((P.risks.cat ?? 0) > 0) return 'C01';
  return null;
}

/** Pups carried from a flooding nest: one slot per batch; the water keeps rising behind. */
function carryBatch(s) {
  const c = s.carry; const lit = s.family.litters.find((l) => l.id === c.lit);
  if (!lit || lit.alive <= 0) { s.carry = null; return toMap(s); }
  // one pup at a time in the mouth, there and back: two pups per batch; a two-stretch way takes twice the night
  const path = (c.path ?? [c.r]).map((id) => ROUTE_BY_ID[id]);
  const steps = path.reduce((a, r) => a + r.steps, 0);
  useSlots(s, steps);
  const n = Math.min(2, c.left);
  body(s, { energy: -Math.round((path.reduce((a, r) => a + r.energy, 0) * 2) / mobility(s)) });
  // an exposed way can cost a pup on the way
  let dropped = 0;
  const exposed = path.some((r) => r.mode === 'open') ? 0.2 : path.some((r) => r.mode === 'street') ? 0.08 : 0;
  if (exposed && rollFor(s.seed, s.mode, s.day, 'carryDrop', c.done) < exposed) dropped = 1;
  c.left -= n; c.done += n - dropped; lit.moved = (lit.moved ?? 0) + n - dropped; lit.unknown += dropped;
  // behind, the water: each pup still in the nest may be swept away while the rat is gone
  let swept = 0;
  for (let i = 0; i < c.left; i += 1) if (rollFor(s.seed, s.mode, s.day, 'swept', c.done, i) < 0.08) swept += 1;
  c.left -= swept; lit.unknown += swept;
  lit.alive = c.left + c.done;
  note(s, 'carried', { n: n - dropped, left: c.left, done: c.done, swept, dropped, to: c.to });
  c.batches = (c.batches ?? 0) + 1;
  if (c.batches >= 2 && c.done >= 2) award(s, 'one_more_trip', c.to);
  if (c.left <= 0) finishCarry(s);
  return endIfDone(s);
}
export function finishCarry(s) {
  const c = s.carry; if (!c) return;
  const lit = s.family.litters.find((l) => l.id === c.lit);
  s.carry = null;
  if (!lit) return;
  // the pups now live where they were carried: a nest if one can be made there, a refuge otherwise
  const dest = c.to;
  lit.floodFrom = c.from; lit.floodTo = dest; lit.floodDay = c.day; lit.floodHigh = !!(PLACES[dest].high || (PLACES[dest].nestable && !PLACES[dest].low));
  const own = Object.values(s.homes).find((h) => h.place === dest && h.state === 'ok');
  if (PLACES[dest].nestable) { const h = own ?? settle(s, dest); lit.homeId = h.id; }
  else { lit.homeId = null; s.rat.at = { place: dest, spot: 'temp' }; }
  lit.place = dest;
  // pups still in the old nest when the carrying stops are not seen again: unknown, never silently dropped
  if (c.left > 0) { lit.unknown += c.left; c.left = 0; }
  lit.alive = c.done; if (lit.alive <= 0) { lit.state = 'closed'; lit.end = 'flood'; }
  note(s, 'pupsSafe', { n: c.done, place: dest });
}

function endIfDone(s) {
  if (s.card) return s;
  if (s.flags.autoSkip != null) { const d = s.flags.autoSkip; s.flags.autoSkip = null; if (d === s.day && optionsSkipOk(s)) return skipAhead(s); }
  // night used up: at the nest the day simply comes; under cover the rat stays; only in the open the player picks
  if (slotsLeft(s) <= 0 && !s.carry && (atHome(s) || s.trip || !onMap(s))) return endNight(s);
  if (slotsLeft(s) <= 0 && !s.carry && coveredHere(s)) { note(s, 'dawn.cover', { place: placeOf(s) }); return endNight(s, false, { spot: 'temp' }); }
  // carrying pups: if the next batch no longer fits in this night, the night ends (the water keeps rising)
  if (s.carry && (s.carry.path ?? [s.carry.r]).reduce((a, id) => a + (ROUTE_BY_ID[id]?.steps ?? 1), 0) > slotsLeft(s)) return endNight(s);
  return toMap(s);
}

/** How many ordinary place actions a night before the night carries on by itself. */
export const ORDINARY_PER_NIGHT = 2;
/**
 * The rest of the night (and the ordinary days after it) goes by itself: from a base, the routine
 * runs to the next thing worth deciding; away from one, the night ends and the day is spent under
 * cover (or the player is asked, where there is no cover).
 */
function autoAdvance(s) {
  note(s, 'autoOn');
  if (optionsSkipOk(s)) return skipAhead(s);
  // away from the nest: head back (the routine runs once it is there), else the night simply ends
  if (homeOk(s) && !s.carry && !s.trip && s.rat.food >= 30 && s.rat.water >= 30) {
    const pv = preview(s, home(s).place);
    if (pv.ok && pv.nights === 1) {
      s.trip = { target: home(s).place, legs: pv.legs.map((l) => ({ from: l.from, to: l.to, r: l.route.id })), i: 0, day: s.day, origin: placeOf(s) };
      s.flags.autoSkip = s.day;
      return walk(s);
    }
  }
  s.night.used = SLOTS;
  return endIfDone(s);
}
const optionsSkipOk = (s) => {
  const base = atHome(s) || !!(s.mem[placeOf(s)]?.tempSpot || s.mem[placeOf(s)]?.nestSpot);
  return base && !s.carry && !s.trip && s.rat.food >= 30 && s.rat.water >= 30;
};
/** Away at dawn: where there is cover the rat simply stays; only an exposed place asks. */
export function coveredHere(s) {
  const p = placeOf(s); const P = PLACES[p]; const m = s.mem[p] ?? {};
  return !!(P.shelter || P.nestable || m.cover || m.tempSpot || m.nestSpot || (typeof P.cover === 'number' ? P.cover : P.cover?.[season(s)] ?? 0) >= 0.6);
}

/** Before dawn, away from the nest: stay under cover, head toward the nest, or find a corner. */
function dawnChoice(s, k) {
  const p = placeOf(s); const P = PLACES[p]; const m = know(s, p, 0);
  const covered = P.shelter || P.nestable || m.cover || m.tempSpot || (typeof P.cover === 'number' ? P.cover : P.cover?.[season(s)] ?? 0) >= 0.6;
  if (k === 'cover') { note(s, covered ? 'dawn.cover' : 'dawn.coverPoor', { place: p }); return endNight(s, false, { spot: covered ? 'temp' : 'out' }); }
  if (k === 'shelter') {
    const pr = 0.35 + 0.45 * (typeof P.cover === 'number' ? P.cover : P.cover?.[season(s)] ?? 0.4) + 0.08 * Math.min(3, fam(s, p));
    body(s, { energy: -4 });
    if (rollFor(s.seed, s.mode, s.day, 'dawnShelter', p) < pr) { m.tempSpot = s.day; note(s, 'dawn.shelter', { place: p }); return endNight(s, false, { spot: 'temp' }); }
    note(s, 'dawn.shelterNo', { place: p });
    return endNight(s, false, { spot: covered ? 'temp' : 'out' });
  }
  // toward the nest: one short stretch in the grey light now, the rest from dusk tomorrow
  const pv = preview(s, home(s).place, { ignoreNight: true });
  s.trip = { target: home(s).place, legs: pv.legs.map((l) => ({ from: l.from, to: l.to, r: l.route.id })), i: 0, day: s.day, origin: p };
  const first = pv.legs[0].route;
  if (first.steps <= 1 && first.mode !== 'bridge' && first.mode !== 'ferry') {
    rememberSpot(s, p);
    walkLeg(s, first, pv.legs[0].to); s.trip.i += 1;
    // daylight is coming: a little more exposed than at night
    if (rollFor(s.seed, s.mode, s.day, 'dawnWalk') < 0.06 * (1 + (PLACES[placeOf(s)].risks?.people ?? 0))) { injure(s, 'bruise', 6, 'people'); note(s, 'dawn.walkHurt'); }
    if (s.trip.i >= s.trip.legs.length) { arrive(s); return endNight(s); }
    note(s, 'dawn.toward', { place: placeOf(s), to: home(s).place });
  } else note(s, 'dawn.towardLater', { to: home(s).place });
  const P2 = PLACES[placeOf(s)];
  return endNight(s, false, { walkOn: true, spot: P2.shelter || P2.nestable || s.mem[placeOf(s)]?.cover ? 'temp' : 'out' });
}

/** The night ends where the rat is. Then the day passes on the city's calendar. */
function endNight(s, quiet = false, { walkOn = false, spot = null } = {}) {
  s.card = null;
  // the rat sleeps where it is: in its nest, under some shelter, or in the open
  const p = placeOf(s); const P = PLACES[p];
  if (onMap(s)) rememberSpot(s, p);
  if (homeOk(s) && home(s).place === p) {
    s.rat.at = { place: p, spot: 'nest' };
    const h = home(s);
    if (h.kind !== 'birth') award(s, 'new_address', p);
    // a cold snap slept through somewhere warm: Out of the Cold
    if (city(s).cold(s.day) && h.insulation >= 50) award(s, 'out_of_the_cold', p);
    // a season turned while living on this block, and the rat still eats here and comes home here
    if (s.night?.ateHood === PLACES[p].hood && season(s) !== seasonOfDay(h.since) && s.day - h.since >= 30) award(s, 'life_on_this_block', p);
  } else {
    s.rat.at = { place: p, spot: spot ?? (P.shelter || P.nestable || s.mem[p]?.nestSpot || s.mem[p]?.tempSpot ? 'temp' : 'out') };
    if (city(s).cold(s.day) && s.rat.at.spot === 'temp' && P.warm) award(s, 'out_of_the_cold', p);
  }
  // a day in the open: little sleep, and people about
  if (s.rat.at.spot === 'out' && onMap(s)) {
    if (rollFor(s.seed, s.mode, s.day, 'dayOut', p) < 0.08 + 0.1 * Math.min(1, P.risks?.people ?? 0)) { injure(s, 'bruise', 7, 'people'); note(s, 'dawn.outHurt', { place: p }); }
  }
  if (s.rat.at.spot === 'temp') trail(s, p, 'temp');
  // arriving somewhere is news for that night only
  s.notes = (s.notes ?? []).filter((n) => !['home', 'revisit', 'arrived', 'arrivedNew'].includes(n.k));
  // the night spent in a nest the water came into: cold, wet, and the stash gone soft
  if (s.flags.nestWet === s.day && homeOk(s) && home(s).place === p) {
    const h = home(s); body(s, { health: -8, energy: -6 }, 'flood'); s.rat.wet = 3;
    note(s, 'nestSoaked', { n: h.cache }); h.cache = 0;
  }
  if (s.carry) {
    // pups left behind in a flooding nest overnight: the water decides
    const c = s.carry; const lit = s.family.litters.find((l) => l.id === c.lit);
    if (lit) { let lost = 0; for (let i = 0; i < c.left; i += 1) if (rollFor(s.seed, s.mode, s.day, 'nightWater', i) < 0.45) lost += 1; c.left -= lost; lit.unknown += lost; lit.alive = c.left + c.done; if (lost) note(s, 'swept', { n: lost }); }
    if (c.left <= 0 || c.day < s.day - 1) finishCarry(s);
  }
  const used = s.night.used;
  s.day += 1;
  dayTick(s, { used: quiet ? 0 : used, map: !quiet });
  s.night = freshNight(s);
  if (s.rat.health <= 0) { finalFromBody(s); return s; }
  if (quiet) return advance(s, { quiet: true });
  const pick = pickCard(s, { night: true });
  if (pick) { openCard(s, pick.id, pick); return s; }
  if (walkOn && s.trip) return walk(s);
  return toMap(s);
}

function toMap(s) {
  if (s.ended) return s;
  s.flags.skipTo = null; s.flags.skipFrom = null;
  if (s.chanceDay !== s.day && onMap(s)) { s.chanceDay = s.day; s.chances = dealTonight(s); }
  s.seq += 1;
  const P = PLACES[placeOf(s)];
  if (onMap(s)) commitSpot(s, placeOf(s));
  s.card = {
    seq: s.seq, type: 'map', day: s.day, place: placeOf(s), hood: P.hood, season: season(s), stage: stageOf(s),
    weather: city(s).weather(s.day), slot: s.night.used, slots: SLOTS, slotName: SLOT_NAMES[Math.min(SLOTS - 1, s.night.used)],
    dawn: s.night.used >= SLOTS && !atHome(s) && !s.carry && !s.trip && !coveredHere(s), spot: onMap(s) ? spotInfo(s) : null, rat: look(s), notes: s.notes ?? [],
    trip: s.trip ? { target: s.trip.target, next: s.trip.legs[s.trip.i]?.to ?? null } : null,
    carry: s.carry ? { ...s.carry } : null, cue: cueFor(s),
  };
  s.notes = [];
  return s;
}

/** Tonight's chances, as the engine sees the city tonight. */
function dealTonight(s) {
  const here = placeOf(s); const c = city(s);
  const kept = (s.chances ?? []).filter((x) => x.until >= s.day && shownCount(s, x.id) < MAX_SHOWN); // a two-night chance is still there
  const lit = dependentLitter(s);
  const fresh = dealChances(s, {
    here, season: season(s), rain: c.rain(s.day) || c.storm(s.day), mature: isMature(s), homePlace: homeOk(s) ? home(s).place : null,
    canMate: mateCheck(s).ok || mateCheck(s).why === 'noRats' || mateCheck(s).why === 'night',
    roam: isMature(s) && !lit && !s.family.pregnancy,
    nightsTo: (p) => (p === here ? 0 : (() => { const pv = preview(s, p); return pv.ok ? pv.nights : 9; })()),
    okHere: (ch, p) => eligible(s, ch.id, true, { ignoreCool: true }) && (p === here || preview(s, p).ok),
  });
  // never offer something the rat cannot reach before it is over (last night's too: the rat may have changed)
  const reach = (f) => f.place === here || (() => { const pv = preview(s, f.place); return pv.ok && pv.arrive.day <= f.until; })();
  const out = kept.filter(reach);
  // a hand-played moment never played by hand: at its place (or a night away) it is there, every time,
  // until the player has played it once (so "go there for the pizza" is never a promise broken)
  for (const id of Object.keys(MINI_SPOTS)) {
    if (out.some((o) => o.id === id) || s.seen.includes(id)) continue;
    const def = chanceDef(id); if (!eligible(s, id, true, { ignoreCool: true })) continue;
    const spots = Object.keys(MINI_SPOTS[id]).filter((p) => !(def.unless && def.unless(s, p)) && !out.some((o) => o.place === p));
    const p = spots.find((x) => x === here) ?? spots.find((x) => (s.mem[x]?.fam ?? 0) > 0 && (() => { const pv = preview(s, x); return pv.ok && pv.nights === 1; })());
    if (p) out.unshift({ id, place: p, until: s.day + def.nights - 1, sure: true });
  }
  for (const f of fresh) if (out.length < 3 && !out.some((o) => o.id === f.id || o.place === f.place) && reach(f)) out.push(f);
  // old age goes quietly: one thing close by, on about half the nights (the brief: old age about a minute)
  if (stageOf(s) === 'old') return rollFor(s.seed, s.mode, s.day, 'oldQuiet') < 0.5 ? out.filter((f) => f.place === here || (preview(s, f.place).nights ?? 9) <= 1).slice(0, 1) : [];
  return out;
}

/** A moment the life needs, met twice already: it happens the way the player chose last time, said in one line. */
function againCard(s, id, pick) {
  openCard(s, id, { ...pick, real: true });
  const card = s.card; if (!card || card.type !== 'scene') return s;
  const ids = card.choices.filter((c) => !c.disabled).map((c) => c.id);
  const last = [...s.log].reverse().find((l) => l.ev === id && ids.includes(l.choice))?.choice;
  const r = choose(s, last ?? ids[0], card.seq);
  if (!r.ok) return s; // show the card after all
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, r.state);
  // a death is shown as a death; anything else becomes a line on the next night screen
  if (s.card?.type === 'result' && !s.ended) {
    const line = s.card.line;
    if (line) note(s, 'again', { text: line });
    const r2 = proceed(s, s.card.seq);
    if (r2.ok) { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, r2.state); }
  }
  return s;
}

/** After a result card: something else due right now, or back to the map. */
function afterCard(s) {
  if (!onMap(s)) return advance(s);
  if (s.ended) return s;
  if (s.trip && s.flags.crossingDone) { s.flags.crossingDone = null; return walk(s); }
  // after a chance the rat is still there, with the rest of the night (no jump home)
  if (s.flags.chanceDone) s.flags.chanceDone = null;
  if (s.trip && s.trip.auto !== false && placeOf(s) === s.trip.legs[s.trip.i]?.from && slotsLeft(s) > 0 && !s.flags.newHood) { const due = pickCard(s, { now: true }); if (due) { openCard(s, due.id, due); return s; } return walk(s); }
  if (s.flags.pendingChance) { const ch = s.flags.pendingChance; s.flags.pendingChance = null; if (s.day <= ch.until && chanceDef(ch.id) && shownCount(s, ch.id) < MAX_SHOWN) { openCard(s, ch.id, { forced: true, where: placeOf(s) }); return s; } }
  const pick = pickCard(s, { now: true });
  if (pick) { openCard(s, pick.id, pick); return s; }
  return endIfDone(s);
}

/* =================================================================== time */

/**
 * After a chance, or when the player lets the days pass: the night ends and days go by on their
 * own (eating and drinking near home as a rat does) until the next night worth playing, or until
 * something happens. How far depends on what is at stake: pups or a due date bring it closer.
 */
function skipDays(s) {
  if (s.trip || s.carry) return 1;
  const r = rollFor(s.seed, s.mode, s.day, 'skip');
  if (dependentLitter(s)) return 5;
  if (s.family.pregnancy) return Math.max(1, Math.min(12, s.family.pregnancy.due - s.day - 3));
  if (!isMature(s)) return 8 + Math.floor(r * 5);
  // old age passes faster: fewer nights worth playing, as the body slows (the brief: about a minute)
  if (stageOf(s) === 'old') return 80 + Math.floor(r * 30);
  return 36 + Math.floor(r * 16);
}
function skipAhead(s) {
  const n = skipDays(s);
  s.flags.skipTo = s.day + n; s.flags.skipFrom = s.day;
  return endNight(s, n > 1);
}

/** Days pass by themselves: in the nest before the rat can walk, and when living quietly. */
function advance(s, { quiet = false } = {}) {
  const from = s.day;
  for (let guard = 0; guard < 3000; guard += 1) {
    if (s.ended) return s;
    // the first night out: the city map opens
    if (!onMap(s) && ageOf(s) >= AGE.wean && !s.flags.mapIntro) { s.flags.mapIntro = s.day; return mapIntro(s); }
    const pick = pickCard(s, { quiet: quiet || !onMap(s) });
    if (pick) { openCard(s, pick.id, pick); return s; }
    if (quiet && s.day >= (s.flags.skipTo ?? from + QUIET_MAX)) { note(s, 'quietEnd', { n: s.day - (s.flags.skipFrom ?? from) }); return toMap(s); }
    // the routine is not feeding the rat: stop and let the player see to it (food, water)
    if (quiet && onMap(s) && s.day > from && (s.rat.food < 25 || s.rat.water < 25)) { note(s, 'quietShort', { n: s.day - (s.flags.skipFrom ?? from), what: s.rat.food < 25 ? 'food' : 'water' }); return toMap(s); }
    s.day += 1;
    s.night = freshNight(s);
    dayTick(s);
    if (s.rat.health <= 0) { finalFromBody(s); return s; }
  }
  // "weeks pass" has been said twice: now the weeks just pass
  if (shownCount(s, 'G01') >= MAX_SHOWN && onMap(s)) { note(s, 'quietEnd', { n: s.day - (s.flags.skipFrom ?? from) }); return toMap(s); }
  openCard(s, 'G01', { id: 'G01' });
  return s;
}
function mapIntro(s) {
  s.seq += 1;
  s.card = { seq: s.seq, type: 'map', intro: true, day: s.day, place: placeOf(s), hood: PLACES[placeOf(s)].hood, season: season(s), stage: stageOf(s), weather: city(s).weather(s.day), slot: 0, slots: SLOTS, rat: look(s), notes: [], trip: null, carry: null };
  return s;
}

/** One day of the record the Life Journey page draws from (food, water, energy, health; where). */
function record(s) {
  const h = (s.hist ??= { d0: s.day, f: [], w: [], e: [], h: [], at: [] });
  const r = s.rat;
  // (a day already recorded is replaced, never added twice)
  const i = s.day - h.d0;
  if (i < 0) return;
  h.f[i] = Math.round(r.food); h.w[i] = Math.round(r.water); h.e[i] = Math.round(r.energy); h.h[i] = Math.round(r.health);
  const last = h.at[h.at.length - 1];
  if (!last || last[1] !== r.at.place) h.at.push([s.day, r.at.place]);
  // the first winter lived through (for the life's goals)
  if (season(s) === 'winter') s.flags.sawWinter = s.flags.sawWinter ?? s.day;
  else if (season(s) === 'spring' && s.flags.sawWinter != null) s.flags.firstWinterDone = s.flags.firstWinterDone ?? s.day;
}
function dayTick(s, night = null) {
  dayTick0(s, night);
  record(s);
}
function dayTick0(s, night = null) {
  const r = s.rat; const c = city(s); const age = ageOf(s);
  if (s.day % 364 === 0) springBookkeeping(s);
  if (age >= AGE.independent && s.mother.present) { s.mother.present = false; s.mother.left = s.day; }

  if (age < AGE.wean && s.mother.present) {
    // nursed: the mother brings warmth and milk; the nest decides how cold the nights are
    r.food = clamp(Math.max(r.food, 72)); r.water = clamp(Math.max(r.water, 72)); body(s, { energy: 25 });
    const h = home(s);
    let d = 2;
    if ((season(s) === 'winter' || c.cold(s.day)) && (h?.insulation ?? 0) < 50) d -= 3;
    if (s.birth.crowded) d -= 1;
    body(s, { health: d }, 'cold');
    if (r.health < 30) r.health = 30;
    return;
  }

  if (!night?.map) {
    // a routine night: a borrowed corner is for a few days; with a home in this neighbourhood, the rat goes back
    if (r.at.spot === 'temp' || r.at.spot === 'out') {
      s.flags.tempSince = s.flags.tempSince ?? s.day;
      if (homeOk(s) && PLACES[home(s).place].hood === PLACES[r.at.place].hood && (s.day - s.flags.tempSince >= 2 || r.at.spot === 'out')) { r.at = { place: home(s).place, spot: 'nest' }; s.flags.tempSince = null; }
      else if (r.at.spot === 'out') r.at = { place: r.at.place, spot: 'temp' };
    } else s.flags.tempSince = null;
  }
  forageNight(s, night);
  bodyTick(s, night);
}

function forageNight(s, night) {
  const r = s.rat; const c = city(s);
  const h = homeOk(s) ? home(s) : null;
  const preg = !!s.family.pregnancy;
  const nursing = s.family.litters.some((l) => l.kin === 'own' && l.state === 'nursing' && l.alive > 0);
  const cold = (season(s) === 'winter' || c.cold(s.day)) && (!h || h.insulation < 50 || r.wet > 0);
  const metab = 6 + (preg ? 2 : 0) + (nursing ? 6 : 0) + (cold ? 2 : 0) + (stageOf(s) === 'old' ? 1 : 0);
  // the slots not used by the player go to the rat's own rounds near where it is
  // (at least half of them happen anyway: playing a night out adds to the rat's own rounds, never replaces them)
  const share = night?.map ? Math.max(0.5, (SLOTS - night.used) / SLOTS) : 1;
  const sup = nightlySupply(s);
  const scraps = 3;
  let gain = Math.min(sup.food + scraps, 16) * (r.energy < 15 ? 0.5 : 1) * share;
  if (ageOf(s) < AGE.independent && s.mother.present) gain += 8; // the mother still shares food for a while
  r.food = clamp(r.food - metab + gain);
  // rats get much of their water from food, and a city has drips and puddles everywhere
  const hot = c.heat(s.day);
  // (a rat anywhere finds some: a dripping AC unit, a gutter, a puddle by a hydrant)
  r.water = clamp(r.water - (hot ? 16 : 8) + (hot ? 3 : 7) + Math.min(sup.water, 14) * share + gain * (hot ? 0.25 : 0.35));
  if (r.food < 35 && h && atHome(s) && h.cache > 0) { const t = Math.min(h.cache, 12); h.cache -= t; r.food = clamp(r.food + t); }
  if (r.food < 30 && r.carried > 0) { const t = Math.min(r.carried, 10); r.carried -= t; r.food = clamp(r.food + t); }
  // a day's sleep: best in the nest, fair in a borrowed corner, poor in the open (but never a loss on its own)
  const rest = atHome(s) ? 16 + h.insulation / 10 : r.at.spot === 'temp' ? 16 : 13;
  if (h && atHome(s) && r.energy > 30 && h.insulation < 50) h.insulation = Math.min(50, h.insulation + 0.5);
  body(s, { energy: rest - 6 - (activeInjury(s) ? 2 : 0) - (night?.map ? Math.round(night.used / 2) : 0) });
  if ((c.rain(s.day) || c.storm(s.day)) && !atHome(s) && r.at.spot !== 'temp') r.wet = Math.max(r.wet, 1);
}

function bodyTick(s, night) {
  const r = s.rat; const c = city(s); const h = homeOk(s) ? home(s) : null; const age = ageOf(s);
  const winterish = season(s) === 'winter' || c.cold(s.day);
  let hurt = 0;
  if (r.food < 15) { body(s, { health: r.food === 0 ? -7 : -4 }, 'hunger'); hurt += 1; }
  if (r.water < 15) { body(s, { health: r.water === 0 ? -9 : -5 }, 'thirst'); hurt += 1; }
  const exposed = !h || r.at.spot === 'out' || r.wet > 0;
  if (c.cold(s.day) && (exposed || h.insulation < 45)) { body(s, { health: exposed || h.insulation < 30 ? -6 : -3 }, 'cold'); hurt += 1; }
  else if (season(s) === 'winter' && (exposed || h.insulation < 25)) { body(s, { health: -2 }, 'cold'); hurt += 1; }
  if (r.at.spot === 'out' && night?.map) { body(s, { energy: -6 }); if (winterish) { body(s, { health: -3 }, 'cold'); hurt += 1; } }
  for (const inj of r.injuries) {
    if (inj.state === 'healed') continue;
    const days = s.day - inj.day;
    if (inj.state === 'fresh') {
      if (rollFor(s.seed, s.mode, s.day, 'infect', inj.day) < ((r.wet > 0 || r.energy < 20 || !h) ? 0.04 : 0.01)) { inj.state = 'infected'; inj.carded = false; }
      else if (days >= 3) inj.state = 'healing';
    } else if (inj.state === 'healing' && days >= Math.max(6, inj.severity / 2)) { inj.state = 'healed'; if (s.flags.restedHurt) { s.flags.backOnFeet = s.day; s.flags.restedHurt = null; } }
    else if (inj.state === 'infected') {
      body(s, { health: -2 }, 'injury'); hurt += 1;
      if (atHome(s) && r.wet === 0 && rollFor(s.seed, s.mode, s.day, 'clear', inj.day) < 0.04) inj.state = 'healing';
    }
  }
  if (!r.illness) {
    const p = 0.0007 + (r.wet > 0 ? 0.006 : 0) + (winterish && (!h || h.insulation < 40) ? 0.004 : 0) + (stageOf(s) === 'old' ? 0.002 : 0);
    if (age > AGE.wean && rollFor(s.seed, s.mode, s.day, 'ill') < p) r.illness = { kind: 'resp', day: s.day, trend: 0, carded: false };
  } else {
    if (r.illness.trend > 0) { body(s, { health: -3 }, 'illness'); hurt += 1; }
    const x = rollFor(s.seed, s.mode, s.day, 'illcourse');
    if (x < (r.illness.trend < 0 ? 0.08 : 0.04)) r.illness = null;
    else if (x > 0.985 - (r.wet > 0 ? 0.03 : 0)) r.illness.trend = 1;
  }
  if (r.poison?.state === 'recovering') { if (s.day >= r.poison.until) r.poison = null; else { body(s, { health: -1 }, 'poison'); } }
  const onset = AGE.oldOnset * r.frailty;
  if (age > onset) {
    const past = age - onset;
    if (rollFor(s.seed, s.mode, s.day, 'age') < 0.006 * (1 + past / 90) ** 1.3) {
      body(s, { health: -Math.round((10 + 10 * rollFor(s.seed, s.mode, s.day, 'ageDmg')) * (1 + past / 120)), energy: -10 }, 'age');
      s.flags.lastSetback = s.day;
    }
  }
  const deepOld = age > AGE.oldOnset * r.frailty + 120;
  if (!hurt && r.food >= 35 && r.water >= 35) body(s, { health: deepOld ? s.day % 2 : stageOf(s) === 'old' || r.illness ? (s.day % 2 ? 1 : 2) : 3 });
  if (r.wet > 0) { r.wet -= 1; s.flags.lastWet = s.day; }
  pupsTick(s);
  if (companionsNear(s).length) {
    if (stageOf(s) === 'old' && season(s) === 'winter' && homeOk(s) && s.flags.longAlone) s.flags.sharedOldWinter = s.flags.sharedOldWinter ?? s.day;
    s.solitudeFrom = null;
  } else if (s.solitudeFrom == null) s.solitudeFrom = s.day;
  if (s.solitudeFrom != null && s.day - s.solitudeFrom >= 120 && ageOf(s) > AGE.independent) s.flags.longAlone = s.flags.longAlone ?? s.day;
}

/** The pups grow on the same clock: eyes open, leave the nest, are weaned, go their own way. */
function pupsTick(s) {
  const r = s.rat; const c = city(s); const winterish = season(s) === 'winter' || c.cold(s.day);
  for (const lit of s.family.litters) {
    if (lit.kin !== 'own' || !['nursing', 'weaned'].includes(lit.state) || lit.alive <= 0) continue;
    const lh = s.homes[lit.homeId];
    const where = lh?.place ?? lit.place;
    const away = placeOf(s) !== where; // the mother slept somewhere else tonight
    let p = lit.state === 'nursing' ? 0.003 : 0.0015;
    if (lit.state === 'nursing' && r.sex === 'female') {
      if (r.food < 30) p += 0.02;
      if (away) p += 0.06 + (s.day - (lit.lastFed ?? s.day) > 1 ? 0.1 : 0);
      else lit.lastFed = s.day;
      if (!lh || lh.state !== 'ok') p += 0.04;
      if (winterish && (lh?.insulation ?? 0) < 40) p += 0.01;
      if (lit.coCare) p -= 0.002;
      if ((lh?.safety ?? 0) >= 60) p -= 0.002; // a nest built with a hidden way in
    }
    if (s.carry?.lit === lit.id) p = 0; // counted by the carrying itself
    let lost = 0;
    for (let i = 0; i < lit.alive; i += 1) if (rollFor(s.seed, s.mode, s.day, 'pup', lit.id, i) < p) lost += 1;
    lit.alive -= lost; lit.lost += lost;
    const age = s.day - lit.day;
    if (age >= AGE.eyes && !lit.eyes) lit.eyes = s.day;
    if (lit.state === 'nursing' && age >= AGE.pupWean) lit.state = 'weaned';
    if (lit.alive <= 0) { lit.state = 'closed'; lit.end = lit.end ?? 'lost'; }
  }
}

function springBookkeeping(s) {
  const h = homeOk(s) ? home(s) : null;
  if (h && h.since <= s.day - 91) h.winters += 1;
  if (s.solitudeFrom != null && s.solitudeFrom <= s.day - 91 && ageOf(s) > 91) { s.counts.wintersAlone = (s.counts.wintersAlone ?? 0) + 1; s.flags.lastWinterAlone = s.day; }
}

/* =================================================================== choosing the next card */

/**
 * quiet: ordinary days passing on their own (living quietly, or before the rat can walk)
 * night: a new night has begun on the map (urgent things, and now and then a moment)
 * now:   right after a card (only what is due at once)
 */
const STORY = ['W1', 'W2', 'W3'];
function pickCard(s, { quiet = false, night = false } = {}) {
  if (s.ended) return null;
  const age = ageOf(s);
  for (const id of ['S_BIRTH', 'S_CUE', 'S_SHUTTER', 'D01']) if (!s.seen.includes(id) && eligible(s, id)) return { id };
  if (!s.seen.includes('D02') && eligible(s, 'D02')) return { id: 'D02' };
  for (const id of URGENT) if (eligible(s, id)) return { id };
  // the white rat's story is a thread through the life, not a lucky roll: each part comes when it is due
  if (!s.trip && !s.carry) for (const id of STORY) if (!s.seen.includes(id) && eligible(s, id)) return { id };
  if (!quiet && !night) return null;
  if (s.trip || s.carry) return null;
  const gap = s.day - s.lastCard;
  if (gap >= (night ? MIN_GAP + 4 : MIN_GAP) && !isDependent(s) && onMap(s)) {
    const p = ({ weanling: 0.08, young: 0.045, adult: 0.028, old: 0.017 }[stageOf(s)] ?? 0.04) * (night ? 0.6 : 1);
    if (rollFor(s.seed, s.mode, s.day, 'moment') < p) {
      const pool = [];
      for (const def of Object.values(EVENTS)) {
        if (!['local', 'echo'].includes(def.kind)) continue;
        if (!eligible(s, def.id)) continue;
        const x = ctx(s, def); x.where = def.where ? def.where(x) : placeOf(s);
        let w = def.weight ? def.weight(x) : 1;
        if (def.kind === 'echo') w *= 1.5;
        if (s.seen[s.seen.length - 1] === def.id) w *= 0.2;
        if (w > 0) pool.push([def.id, w]);
      }
      if (pool.length) {
        const total = pool.reduce((a, [, w]) => a + w, 0);
        let roll = rollFor(s.seed, s.mode, s.day, 'which') * total;
        for (const [id, w] of pool) { roll -= w; if (roll <= 0) return { id }; }
      }
    }
  }
  if (quiet && gap >= GLUE_AFTER && age > AGE.independent && shownCount(s, 'G01') < MAX_SHOWN) return { id: 'G01' };
  return null;
}

function eligible(s, id, ignoreRange = false, { ignoreCool = false } = {}) {
  const def = EVENTS[id];
  if (!def) return false;
  if (def.once && s.seen.includes(id)) return false;
  if (!ESSENTIAL.has(id) && shownCount(s, id) >= MAX_SHOWN) return false;
  if (s.cool[id] === s.day) return false; // never the same moment twice in one day
  if (!ignoreCool && def.cool && s.cool[id] != null && s.day - s.cool[id] < def.cool) return false;
  if (!def.when) return false;
  const x = ctx(s, def);
  try {
    x.where = def.where ? def.where(x) : placeOf(s);
    if (!x.where || !PLACES[x.where]) return false;
    if (['local', 'echo'].includes(def.kind) && !ignoreRange && !inRange(s, x.where)) return false;
    // on the night map the player decides where the rat goes: nothing happens somewhere else
    // (an emergency may reach one short step away: the water coming up the drain into the nest)
    if (onMap(s) && !ignoreRange && x.where !== placeOf(s) && !(def.reach && routesFrom(placeOf(s)).some(({ route, to }) => to === x.where && !route.long))) return false;
    if (!def.when(x)) return false;
    // a card the rat can do nothing about (every choice needs strength it hasn't got) is not shown,
    // unless it is an emergency: then "wait it out" is the honest answer
    if (def.kind !== 'urgent') { const ch = availableChoices(s, def, x); if (ch.length === 1 && ch[0].id === 'hold') return false; }
    return true;
  } catch (e) {
    if (typeof process !== 'undefined' && process.env?.RAT_DEBUG) console.error('when()', id, e);
    return false;
  }
}

/** Places the rat reaches on an ordinary night: where it is and up to two short hops it knows. */
function inRange(s, place) {
  const base = s.rat.at.spot === 'temp' || s.rat.at.spot === 'out' || !homeOk(s) ? placeOf(s) : home(s).place;
  if (place === base || place === placeOf(s)) return true;
  const c = city(s);
  const one = knownRoutes(s, base).filter(({ route }) => !route.long && !c.closed(route, s.day)).map((r) => r.to);
  if (one.includes(place)) return true;
  return one.some((p) => knownRoutes(s, p).some(({ route, to }) => to === place && !route.long && !c.closed(route, s.day)));
}

function ctx(s, def, where = null) {
  const place = where ?? placeOf(s);
  return {
    s, c: city(s), ev: def, day: s.day, season: season(s), stage: stageOf(s), age: ageOf(s),
    place, where: place, hood: PLACES[placeOf(s)].hood,
    atBase: !s.trip && !isDependent(s) && (atHome(s) || s.rat.at.spot === 'temp' || !homeOk(s) || onMap(s)),
    roll: (tag) => rollFor(s.seed, s.mode, s.day, def.id, tag, s.night?.used ?? 0),
  };
}

/** The choices this rat can really take here. Unknown routes are hidden; a choice that
 *  costs more strength than the rat has is swapped for its lighter alternative. */
export function availableChoices(s, def, x) {
  const out = [];
  for (const c of def.choices) {
    if (c.hidden) continue;
    if (c.when && !c.when(x)) continue;
    if (c.energy && c.energy > s.rat.energy) {
      const alt = c.alt && def.choices.find((a) => a.id === c.alt);
      if (alt && (!alt.when || alt.when(x))) out.push(alt);
      continue;
    }
    out.push(c);
  }
  if (out.length < 2) {
    for (const c of def.choices) {
      if (!c.hidden || out.includes(c) || (c.when && !c.when(x)) || (c.energy && c.energy > s.rat.energy)) continue;
      out.push(c);
      if (out.length >= 2) break;
    }
  }
  if (!out.length) out.push({ id: 'hold', label: 'hold', run: () => ({ k: 'G.hold' }) });
  return out.slice(0, 3);
}

function openCard(s, id, pick = {}) {
  if (ESSENTIAL.has(id) && !pick.real && shownCount(s, id) >= MAX_SHOWN) return againCard(s, id, pick);
  const def = EVENTS[id];
  const x = ctx(s, def);
  if (!pick.forced) x.where = def.where ? def.where(x) : placeOf(s);
  else x.where = pick.where ?? placeOf(s);
  // a card about a place nearby happens there: the rat goes there for it (a short hop, on foot)
  if (x.where !== placeOf(s) && !s.trip) moveTo(s, x.where, 'out');
  x.place = placeOf(s); x.hood = PLACES[placeOf(s)].hood;
  const o = def.open ? def.open(x) : {};
  x.place = placeOf(s); x.hood = PLACES[placeOf(s)].hood;
  s.seen.push(id); s.cool[id] = s.day; s.lastCard = s.day;
  s.seq += 1;
  const art = normArt(o, s);
  const choices = availableChoices(s, def, x).map((c) => ({ id: c.id, label: c.label === 'continue' || c.label === 'hold' ? `ui.${c.label}` : `${id}.${c.label}` }));
  s.card = {
    seq: s.seq, type: 'scene', ev: id, forced: !!pick.forced, day: s.day,
    place: placeOf(s), hood: x.hood, season: season(s), stage: stageOf(s),
    weather: city(s).weather(s.day), time: o.time ?? 'night',
    art: { ...art, scene: art.scene ?? sceneFor(s) },
    rat: look(s), line: { k: `${id}.${o.line}`, p: o.p }, sound: o.sound ?? null, extra: o.extra ?? [],
    ambient: o.ambient ?? null, cue: o.cue ?? cueFor(s), choices,
  };
  if (!s.firstCardSense) s.firstCardSense = o.sound ?? s.firstSense;
}

function normArt(o, s) {
  const a = o.art ?? {};
  return { scene: a.scene ?? null, variant: a.variant ?? PLACES[placeOf(s)].variant ?? null, layers: { ...(a.layers ?? {}) }, pose: o.pose ?? a.pose ?? 'stand', time: a.time ?? o.time ?? null, spot: a.spot ?? null };
}

export function sceneFor(s) {
  const P = PLACES[placeOf(s)];
  if (P.nestable && ['nest'].includes(s.rat.at.spot)) return 'nest';
  if (P.nestable) return P.outside ?? P.scene;
  return P.scene;
}

/** What the rat looks like right now: the picture shows the body, not numbers. */
export function look(s) {
  const r = s.rat; const inj = activeInjury(s);
  return {
    stage: stageOf(s), sex: r.sex, marks: r.marks, wet: r.wet > 0, limp: !!inj, infected: inj?.state === 'infected',
    thin: r.food < 30, old: stageOf(s) === 'old', sick: !!r.illness || r.poison?.state === 'sick', tired: r.energy < 20,
    pregnant: !!s.family.pregnancy && s.day - s.family.pregnancy.since > 10,
  };
}
export function cueFor(s) {
  const r = s.rat; const c = city(s);
  if (activeInjury(s) && activeInjury(s).severity >= 12) return 'hurt';
  if (r.water < 30) return 'thirsty';
  if (r.food < 30) return 'hungry';
  if ((season(s) === 'winter' || c.cold(s.day)) && (!homeOk(s) || home(s).insulation < 40)) return 'cold';
  return null;
}

/* =================================================================== endings */

function lastCause(s) {
  const recent = s.losses.filter((l) => l.day >= s.day - 6);
  if (!recent.length) return s.losses[s.losses.length - 1]?.cause ?? 'unknown';
  const by = {};
  for (const l of recent) by[l.cause] = (by[l.cause] ?? 0) + l.n;
  const last = recent[recent.length - 1];
  if (last.n >= 15) return last.cause;
  return Object.entries(by).sort((a, b) => b[1] - a[1])[0][0];
}

function finalFromBody(s) {
  const cause = lastCause(s);
  s.ended = { day: s.day, alive: false, cause, ev: null, choice: null };
  s.seq += 1;
  s.log.push({ day: s.day, place: placeOf(s), ev: 'F', choice: null, result: `F.${TEXT[`F.${cause}`] ? cause : 'unknown'}`, changes: {}, age: ageOf(s) });
  s.card = {
    seq: s.seq, type: 'result', final: true, ev: 'F', day: s.day, place: placeOf(s), hood: PLACES[placeOf(s)].hood,
    season: season(s), stage: stageOf(s), weather: city(s).weather(s.day), time: 'night',
    art: { scene: sceneFor(s), layers: {}, pose: 'curl' }, rat: look(s),
    line: { k: `F.${TEXT[`F.${cause}`] ? cause : 'unknown'}` }, why: [], sound: null, key: true, death: cause,
  };
}

function endCard(s, type) {
  const prev = s.card;
  s.seq += 1;
  if (!s.title) {
    if (s.ended && !s.ended.alive) orphanLitters(s);
    s.title = titleFor(s);
    s.route = routeFor(s);
    for (const a of achievementsAtEnd(s)) if (!s.achNew.includes(a)) s.achNew.push(a);
  }
  s.card = { seq: s.seq, type, day: s.day, place: placeOf(s), hood: PLACES[placeOf(s)].hood, season: season(s), stage: stageOf(s), title: s.title, route: s.route, rat: look(s) };
  if (type === 'end-death') {
    // the last picture again, then how it ended: the scene of the final moment, the report from the record
    const fin = [...s.log].reverse().find((l) => l.ev === (s.ended.ev ?? 'F'));
    s.card.report = deathReport(s);
    s.card.art = prev?.art ? { ...prev.art } : { scene: sceneFor(s) };
    s.card.weather = prev?.weather ?? city(s).weather(s.day);
    s.card.time = prev?.time ?? 'night';
    s.card.sound = { pounce: 'paw', wings: 'hawk', headlights: 'car', snap: 'snap', water: 'flood', frost: 'wind', shoe: 'steps', fall: 'scrape' }[s.card.report.fx] ?? null;
    s.card.lastLine = fin?.result ?? null;
  }
  return s;
}

/** When a parent dies, pups that were not yet independent are neither "lost" nor "raised":
 *  nobody saw what became of them, so they are recorded as unknown. A pregnancy simply ends. */
function orphanLitters(s) {
  for (const lit of s.family.litters) {
    if (lit.kin !== 'own' || !['nursing', 'weaned'].includes(lit.state) || lit.alive <= 0) continue;
    lit.unknown += lit.alive; lit.alive = 0; lit.state = 'closed'; lit.end = 'parentDied';
  }
  if (s.family.pregnancy) { s.family.pregnancy.endedDay = s.day; s.family.endedPregnancy = s.family.pregnancy; s.family.pregnancy = null; }
  s.carry = null;
}

/* =================================================================== bookkeeping helpers */

function snap(s) { const r = s.rat; return { food: r.food, water: r.water, energy: r.energy, health: r.health, place: placeOf(s), home: s.rat.homeId, cache: home(s)?.cache ?? 0 }; }
function diff(a, s) {
  const b = snap(s); const d = {};
  for (const k of ['food', 'water', 'energy', 'health', 'cache']) if (b[k] !== a[k]) d[k] = b[k] - a[k];
  if (b.place !== a.place) d.place = b.place;
  if (b.home !== a.home) d.home = b.home;
  return d;
}

/* =================================================================== the map (viewing never costs time) */

/** Every node, as the map shows it. Pure. */
export function mapInfo(s) {
  const here = placeOf(s);
  const out = {};
  for (const [id, P] of Object.entries(PLACES)) {
    const m = s.mem[id];
    out[id] = {
      id, hood: P.hood, boro: HOODS[P.hood].boro, known: (m?.fam ?? 0) >= 0.5, fam: m?.fam ?? 0, visited: (m?.visits ?? 0) > 0 || (m?.fam ?? 0) >= 1,
      here: id === here, home: homeOk(s) && home(s).place === id, oldHome: Object.values(s.homes).some((h) => h.place === id && h.state !== 'ok'),
      birth: s.birth.place === id, nestable: !!P.nestable, nestSpot: !!m?.nestSpot, shelter: !!P.shelter,
      cache: Object.values(s.homes).filter((h) => h.place === id).reduce((a, h) => a + h.cache, 0),
      pups: s.family.litters.filter((l) => l.kin === 'own' && ['nursing', 'weaned'].includes(l.state) && l.alive > 0 && (s.homes[l.homeId]?.place ?? l.place) === id).reduce((a, l) => a + l.alive, 0),
      local: !!LOCAL[id], colony: !!P.colony,
    };
  }
  // routes this rat can't see yet (a way it hasn't learned)
  Object.defineProperty(out, '$hidden', { value: new Set(ROUTES.filter((r) => r.needs && !learned(s, r.needs) && !(r.needs === 'siteGap' && city(s).fact('siteGap', s.day))).map((r) => r.id)), enumerable: false });
  return out;
}

/** My Rat: shown only when the player asks. */
export function ratSheet(s) {
  const r = s.rat;
  const h = home(s);
  const lit = dependentLitter(s);
  let next = null;
  if (s.family.pregnancy) next = 'pregnant';
  else if (lit) next = 'pups';
  else if (r.water < 35) next = 'water';
  else if (r.food < 35) next = 'food';
  else if (activeInjury(s)) next = 'injury';
  else if (!homeOk(s)) next = 'nest';
  else if (season(s) === 'fall' && h.insulation < 60) next = 'winter';
  const own = s.family.litters.filter((l) => l.kin === 'own');
  const dependent = own.filter((l) => ['nursing', 'weaned'].includes(l.state) && l.alive > 0);
  return {
    sex: r.sex, age: ageOf(s), stage: stageOf(s), food: r.food, water: r.water, energy: r.energy, health: r.health,
    injury: activeInjury(s)?.state ?? null, illness: r.illness ? (r.illness.trend > 0 ? 'worse' : 'yes') : null, poison: r.poison?.state ?? null,
    home: h ? { place: h.place, state: h.state, insulation: h.insulation, cache: h.cache, temp: r.at.spot !== 'nest' } : null,
    here: placeOf(s), carried: r.carried,
    companions: companionsNear(s).reduce((a, c) => a + (c.n ?? 1), 0), litter: lit ? { alive: lit.alive, state: lit.state } : null,
    family: {
      dependent: dependent.reduce((a, l) => a + l.alive, 0),
      where: dependent.map((l) => ({ n: l.alive, place: s.homes[l.homeId]?.place ?? l.place, state: l.state })),
      born: own.reduce((a, l) => a + l.born, 0),
      raised: own.reduce((a, l) => a + (l.independent ?? 0), 0),
      unknown: own.reduce((a, l) => a + (l.unknown ?? 0), 0),
      lost: own.reduce((a, l) => a + (l.lost ?? 0), 0),
      litters: own.length,
      mated: s.family.matings.length,
      sired: r.sex === 'male' ? s.family.matings.length : null,
    },
    pregnant: !!s.family.pregnancy, dueIn: s.family.pregnancy ? s.family.pregnancy.due - s.day : null, mature: ageOf(s) >= AGE.mature[r.sex], next,
    boros: Object.keys(s.boros ?? {}),
  };
}

/** For the automated tests only: the internal steps, so a test can set up one exact moment. */
export const _internal = { advance, pickCard, eligible, openCard, dayTick, inRange, toMap, endNight, walk };
export { LIVING, ROUTES };
