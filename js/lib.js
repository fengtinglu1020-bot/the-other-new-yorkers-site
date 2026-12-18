/**
 * lib.js — The rat's life record and the small rules everything else uses.
 *
 *   state.day        the world date (see world.js); age = day − birth.day
 *   state.rat        body: food, water, energy, health (0–100), injuries, illness, poison
 *   state.mem        memory, stored BY PLACE: a new neighbourhood starts unknown,
 *                    even if it looks like the old one
 *   state.homes      every nest the rat has had, with its own cache and state
 *   state.family     encounters, matings, conceptions, pregnancy and litters, kept apart
 *   state.trail      where the rat was born, passed, sheltered and settled
 *   state.log        what happened: day, place, event, choice, real changes
 */
import { PLACES, ROUTES, ROUTE_BY_ID, routesFrom, seasonal, BIRTH_NESTS } from './data/places.js';
import { buildWorld, cityOf, seasonOf, SCENARIOS } from './world.js';
import { streamFor } from './rng.js';

export const SCHEMA = 'rat-life/1';

/* ------------------------------------------------------------------ ages (days) */
// Sources (Smithsonian's National Zoo, Norway rat): eyes open ~2 weeks, nursing 3–4 weeks,
// then leaving the nest; maturity simplified to ~3 months (male) / ~4 months (female).
export const AGE = {
  eyes: 14, wean: 24, independent: 35,
  mature: { male: 90, female: 120 },
  oldOnset: 420,          // ×frailty: when age starts to weigh (no fixed date of death)
  cap: 1092,              // demo limit: 3 years → "still alive", may continue
  gestation: [22, 24], pupWean: 21, pupIndependent: 35,
};

export const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v)));
export const ageOf = (s) => s.day - s.birth.day;
export const isMature = (s) => ageOf(s) >= AGE.mature[s.rat.sex];

/** Life stage: depends on age only (weaning, independence and maturity are judged separately). */
export function stageOf(s) {
  const a = ageOf(s);
  if (a < AGE.eyes) return 'newborn';
  if (a < AGE.wean) return 'nestling';
  if (a < AGE.independent) return 'weanling';
  if (!isMature(s)) return 'young';
  if (a < AGE.oldOnset * s.rat.frailty) return 'adult';
  return 'old';
}
export const STAGE_ORDER = ['newborn', 'nestling', 'weanling', 'young', 'adult', 'old'];
export const stageAtLeast = (s, st) => STAGE_ORDER.indexOf(stageOf(s)) >= STAGE_ORDER.indexOf(st);
export const isDependent = (s) => ageOf(s) < AGE.wean && s.mother.present;

const _cities = new WeakMap();
export function city(s) {
  let c = _cities.get(s.world);
  if (!c) { c = cityOf(s.world); _cities.set(s.world, c); }
  return c;
}
export const season = (s) => seasonOf(s.day);
export const placeOf = (s) => s.rat.at.place;
export const hood = (s) => PLACES[s.rat.at.place].hood;

/* ------------------------------------------------------------------ creating a life */
const FURS = 3;
export function createLife({ seed, mode = 'normal', sex = null }) {
  const scen = SCENARIOS[mode];
  const r = streamFor(seed, mode, 'birth');
  // fixed draw order: changing one birth value never shifts the others
  const drawSex = r.chance(0.5) ? 'female' : 'male';
  const drawDay = r.int(0, 363);
  const hoodRoll = r.next();
  const nestRoll = r.next();
  const litter = r.int(6, 11);
  const fur = r.int(0, FURS - 1);
  const notch = r.pick(['L', 'R', null]);
  const tail = r.chance(0.5);
  const blaze = r.chance(0.35);
  const frailty = Math.round(r.range(0.85, 1.15) * 100) / 100;
  const insulation = r.int(35, 80);
  const crowdedRoll = r.next();

  // most rats in this story are born under Chinatown's shops; some across the water
  const birthHood = scen?.birth.hood ?? (hoodRoll < 0.5 ? 'lm' : hoodRoll < 0.65 ? 'bk' : hoodRoll < 0.77 ? 'lic' : hoodRoll < 0.9 ? 'mh' : 'sg');
  const nests = BIRTH_NESTS[birthHood];
  const nest = scen?.birth.nest ?? nests[Math.floor(nestRoll * nests.length)];
  const day = scen?.birth.day ?? drawDay;
  const finalSex = sex ?? scen?.birth.sex ?? drawSex;
  const world = buildWorld(seed, mode);
  const P = PLACES[nest];
  const birth = {
    day, hood: birthHood, place: nest, litter,
    crowded: litter >= 10 || crowdedRoll < 0.2,
    floodProne: !!P.low && insulation < 55,
    insulation,
  };
  const state = {
    schema: SCHEMA, id: `${seed}-${mode}-${finalSex}`, seed: String(seed), mode, createdAt: Date.now(),
    world, birth, day,
    rat: {
      sex: finalSex, marks: { fur, notch, tail, blaze }, frailty,
      food: 70, water: 70, energy: 80, health: 85, wet: 0,
      injuries: [], illness: null, poison: null,
      at: { place: nest, spot: 'nest' }, homeId: 'h1', carried: 0,
    },
    homes: { h1: { id: 'h1', place: nest, kind: 'birth', since: day, insulation, floodproof: false, cache: 0, state: 'ok', winters: 0 } },
    mother: { present: true, left: null },
    companions: [{ id: 'sib', kind: 'sibling', place: nest, since: day, until: null, n: litter - 1 }],
    mem: { [nest]: { fam: 1, first: day, last: day, exits: [], sched: false, trap: false, bait: false } },
    learned: {},
    family: { encounters: [], matings: [], conceptions: [], pregnancy: null, litters: [] },
    travel: null,
    log: [], trail: [{ day, place: nest, kind: 'born' }],
    counts: { moves: 0, seals: 0, meals: 0, floods: 0, trains: 0, homeVisits: {} },
    flags: {}, cool: {}, once: {}, seen: [], boros: { [{ lm: 'mn', bk: 'bk', lic: 'qn', mh: 'bx', sg: 'si' }[birthHood]]: day },
    lastCard: day, lastWarn: -99, solitudeFrom: null,
    losses: [], card: null, seq: 0, ended: null, achNew: [], firstSense: P.sound,
  };
  return state;
}

/* ------------------------------------------------------------------ body */
/** Change body values; health losses remember their cause (for an honest ending). */
export function body(s, d, cause = null) {
  const r = s.rat;
  for (const k of ['food', 'water', 'energy', 'health']) {
    if (d[k] == null) continue;
    const before = r[k];
    r[k] = clamp(before + d[k]);
    if (k === 'health' && r[k] < before) s.losses.push({ day: s.day, n: before - r[k], cause: cause ?? 'unknown' });
  }
  if (s.losses.length > 40) s.losses.splice(0, s.losses.length - 40);
}
export const condition = (s) => (s.rat.food + s.rat.water + s.rat.health) / 3;
export const activeInjury = (s) => s.rat.injuries.find((i) => i.state !== 'healed') ?? null;
export function injure(s, kind, severity, cause) {
  s.rat.injuries.push({ kind, severity, day: s.day, state: 'fresh', cause });
  body(s, { health: -severity }, cause);
}
/** Speed / reach penalty from injury, age and illness (1 = normal). */
export function mobility(s) {
  let m = 1;
  const inj = activeInjury(s);
  if (inj) m *= inj.state === 'infected' ? 0.6 : 0.75;
  if (stageOf(s) === 'old') m *= 0.8;
  if (s.rat.illness) m *= 0.85;
  if (s.rat.poison?.state === 'sick') m *= 0.6;
  return m;
}

/* ------------------------------------------------------------------ memory, by place */
export function know(s, place, add = 1) {
  const m = s.mem[place] ?? (s.mem[place] = { fam: 0, first: s.day, last: s.day, exits: [], sched: false, trap: false, bait: false });
  m.fam = Math.min(5, m.fam + add);
  m.last = s.day;
  return m;
}
export const fam = (s, place) => s.mem[place]?.fam ?? 0;
export const knowsExit = (s, place, exit) => !!s.mem[place]?.exits.includes(exit);
export function learnExit(s, place, exit) { const m = know(s, place, 0); if (!m.exits.includes(exit)) m.exits.push(exit); }
/** An achievement earned: once per life, with the day and the place it actually happened. */
export function award(s, id, place = null) {
  s.achNew ??= [];
  if (!s.achNew.includes(id)) s.achNew.push(id);
  s.achAt ??= {};
  if (!s.achAt[id]) s.achAt[id] = { day: s.day, place: place ?? s.rat.at.place };
}
export function learn(s, fact) { if (!s.learned[fact]) s.learned[fact] = { day: s.day, place: placeOf(s) }; }
export const learned = (s, fact) => !!s.learned[fact];

/* ------------------------------------------------------------------ homes */
export const home = (s) => (s.rat.homeId ? s.homes[s.rat.homeId] : null);
export const homeOk = (s) => { const h = home(s); return !!h && h.state === 'ok'; };
export const atHome = (s) => homeOk(s) && placeOf(s) === home(s).place && s.rat.at.spot !== 'temp';
export function newHome(s, place, kind = 'own') {
  const id = `h${Object.keys(s.homes).length + 1}`;
  s.homes[id] = { id, place, kind, since: s.day, insulation: PLACES[place].warm ? 60 : 35, floodproof: false, cache: 0, state: 'ok', winters: 0 };
  return s.homes[id];
}
/** Settle: only this counts as moving house. A temporary corner never does. */
export function settle(s, place, kind = 'own') {
  const prev = home(s);
  // settling where its own nest still stands is just going home
  if (prev && prev.state === 'ok' && prev.place === place) { s.rat.at = { place, spot: 'nest' }; know(s, place, 1); return prev; }
  const old = Object.values(s.homes).find((h) => h.place === place && h.state === 'ok' && h.id !== prev?.id);
  const h = old ?? newHome(s, place, kind);
  if (prev && prev.id !== h.id && prev.state === 'ok') prev.state = 'left';
  if (old) old.since = s.day;
  s.rat.homeId = h.id;
  s.rat.at = { place, spot: 'nest' };
  // a move is a new nest, or an old one taken up again; settling back into the same nest is not
  if (!prev || prev.id !== h.id) { s.counts.moves += 1; s.trail.push({ day: s.day, place, kind: 'settle' }); }
  know(s, place, 1);
  return h;
}

/* ------------------------------------------------------------------ companions */
/** Companions really nearby: where the rat is, or at its nest when the rat is in the same neighbourhood. */
export const companionsNear = (s) => s.companions.filter((c) => !c.until && (c.place === placeOf(s) || (c.place === home(s)?.place && PLACES[c.place].hood === PLACES[placeOf(s)].hood)));
export const hasCompanions = (s) => companionsNear(s).length > 0;
export function loseCompanions(s, kind) { for (const c of s.companions) if (!c.until && (!kind || c.kind === kind)) c.until = s.day; }
export function addCompanion(s, kind, place = placeOf(s)) {
  const c = { id: `${kind}${s.companions.length + 1}`, kind, place, since: s.day, until: null };
  s.companions.push(c);
  s.solitudeFrom = null;
  return c;
}
export const ownLitters = (s) => s.family.litters.filter((l) => l.kin === 'own');
export const dependentLitter = (s) => s.family.litters.find((l) => l.kin === 'own' && ['nursing', 'weaned'].includes(l.state) && l.alive > 0) ?? null;

/* ------------------------------------------------------------------ notes for the map (what just happened) */
export const note = (s, k, p = {}) => { (s.notes ??= []).push({ k, p }); };

/* ------------------------------------------------------------------ trail and log */
export function trail(s, place, kind) {
  const last = s.trail[s.trail.length - 1];
  if (last && last.place === place && last.kind === kind) return;
  s.trail.push({ day: s.day, place, kind });
}
export function moveTo(s, place, spot = 'out') {
  if (placeOf(s) !== place) trail(s, place, 'pass');
  s.rat.at = { place, spot };
  know(s, place, 0.5);
}

/* ------------------------------------------------------------------ routes */
/** Routes from here that this rat can see (a hidden route needs the memory it names). */
export function knownRoutes(s, from = placeOf(s)) {
  return routesFrom(from).filter(({ route }) => !route.needs || learned(s, route.needs) || (route.needs === 'siteGap' && city(s).fact('siteGap', s.day)));
}
/** Is this route usable right now? Returns {ok, why}. */
export function routeStatus(s, route) {
  const c = city(s).closed(route, s.day);
  if (c) return { ok: false, why: c };
  if (route.needs === 'siteGap' && !city(s).fact('siteGap', s.day)) return { ok: false, why: 'closed' };
  if (isDependent(s) || ageOf(s) < AGE.wean) return { ok: false, why: 'tooYoung' };
  if (s.rat.energy < Math.min(route.energy, 40) * (1 / mobility(s)) * 0.6) return { ok: false, why: 'tired' };
  return { ok: true };
}
/** Shortest path (by legs) between places through routes the rat can see; ignores today's closures.
 *  `longModes` limits which kinds of route may carry the long part of a journey (street / underground);
 *  `avoid` leaves out whole kinds of route. */
export function findPath(s, from, to, { allowHidden = false, longModes = null, avoid = [] } = {}) {
  const prev = { [from]: null };
  const q = [from];
  while (q.length) {
    const p = q.shift();
    if (p === to) break;
    for (const { route, to: n } of routesFrom(p)) {
      if (prev[n] !== undefined) continue;
      if (route.needs && !allowHidden && !learned(s, route.needs)) continue;
      if (avoid.includes(route.mode)) continue;
      if (longModes && route.long && !longModes.includes(route.mode)) continue;
      prev[n] = { p, route };
      q.push(n);
    }
  }
  if (prev[to] === undefined) return null;
  const legs = [];
  for (let n = to; prev[n]; n = prev[n].p) legs.unshift({ from: prev[n].p, to: n, route: prev[n].route });
  return legs;
}

/* ------------------------------------------------------------------ food and water around the base */
/** Food a rat can find tonight in the places it knows around its base. */
export function nightlySupply(s) {
  const base = s.rat.at.spot === 'temp' || !homeOk(s) ? placeOf(s) : home(s).place;
  const c = city(s);
  const ssn = season(s);
  // a night's range: the base, its neighbours, and their neighbours (farther = less of the night left)
  const open = (from) => knownRoutes(s, from).filter(({ route }) => !c.closed(route, s.day) && !route.long && route.mode !== 'commuter').map((x) => x.to);
  const dist = new Map([[base, 0]]);
  for (const p of open(base)) if (!dist.has(p)) dist.set(p, 1);
  for (const p of [...dist.keys()].filter((q) => dist.get(q) === 1)) for (const q of open(p)) if (!dist.has(q)) dist.set(q, 2);
  const places = new Set(dist.keys());
  let food = 0;
  let water = 0;
  for (const p of places) {
    const P = PLACES[p];
    const f = fam(s, p);
    if (f < 1 && p !== base) continue;
    const skill = (f >= 3 ? 1 : f >= 2 ? 0.85 : f >= 1 ? 0.65 : 0.4) * (dist.get(p) === 2 ? 0.6 : 1);
    // behind a locked lid, a rat that knows the kitchen's hours still catches some scraps at the door
    const lockedButKnown = c.binLocked(p, s.day) && s.mem[p]?.sched ? 2.3 : 1;
    let pf = seasonal(P.food, ssn) * c.foodFactor(p, s.day) * lockedButKnown;
    if (P.picnic && c.picnic(s.day)) pf += P.picnic * 0.4;
    food += pf * skill;
    if (P.water && !(P.water.off ?? []).includes(ssn)) water += P.water.amount * (f >= 1 ? 1 : 0.5);
  }
  if (c.rain(s.day) || c.storm(s.day)) water += 8;
  if (c.heat(s.day)) water *= 0.6;
  const m = mobility(s);
  return { food: food * m, water: water * m, places: [...places] };
}
export { PLACES, ROUTES, ROUTE_BY_ID, seasonal };
