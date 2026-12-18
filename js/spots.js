/**
 * spots.js — Where the rat stands: what is lying about, what it can do, what the place remembers.
 *
 * Every place keeps its own state between visits (s.spots[place]): food lying about, water,
 * bedding, and what this rat has found out there. The same actions work everywhere; what they
 * give depends on the place, the season, the part of the night and what the city did.
 *   • Food taken is gone. It comes back the way that place gets food (the kitchen closing, people
 *     going home, the trucks at the dock) and it goes the way it goes (other rats, pigeons, the
 *     sweepers at dawn).
 *   • What the rat finds by sniffing around stays found: a way through, a water drip, the corner
 *     where the cat waits, the scent of the rats who live here.
 *
 * Pure helpers (`spotNow`, `hereOptions`) never change the state; `commitSpot` and `doHere`
 * do, and are only called by the engine on its own copy.
 */
import { PLACES, seasonal, routesFrom } from './data/places.js';
import {
  city, season, body, know, learn, learned, learnExit, fam, home, homeOk, atHome, ageOf, AGE, isDependent,
  mobility, activeInjury, addCompanion, award,
} from './lib.js';

export const SLOT_NAMES = ['dusk', 'night', 'late', 'dawn'];

/* ------------------------------------------------------------------ what each place is like */
/** People about in each part of the night (0–1): dusk, night, late night, before dawn. */
const CROWD = {
  default: [0.7, 0.45, 0.2, 0.35],
  lm_alley: [0.95, 0.6, 0.2, 0.45], lm_park: [0.8, 0.55, 0.12, 0.3], lm_site: [0.6, 0.2, 0.05, 0.5],
  lm_mbe: [0.9, 0.7, 0.4, 0.6], mn_wh: [0.9, 0.6, 0.3, 0.7], sg_term: [0.85, 0.4, 0.25, 0.75],
  bk_water: [0.9, 0.6, 0.15, 0.3], q_dock: [0.6, 0.5, 0.5, 0.4], bx_garden: [0.5, 0.3, 0.1, 0.25],
  nest: [0, 0, 0, 0.05],
};
/** What food there is (for the words) and roughly how much a place holds and gets back each day. */
const FOOD_KIND = {
  lm_alley: 'rice', lm_park: 'seeds', bk_water: 'picnic', q_dock: 'produce', bx_garden: 'garden', sg_term: 'scraps',
  mn_wh: 'scraps', mn_59: 'scraps', mn_eh: 'scraps', lm_mbe: 'scraps', bk_gp: 'scraps', q_plaza: 'scraps',
};
/** Bedding a rat can carry off: how much can lie about, how much comes back each day. */
const BEDDING = {
  lm_park: { kind: 'leaves', cap: 10, per: 2, fall: 2 }, bx_garden: { kind: 'leaves', cap: 12, per: 3, fall: 1.5 },
  sg_slope: { kind: 'leaves', cap: 8, per: 2, fall: 1.5 }, lm_alley: { kind: 'paper', cap: 6, per: 2 },
  q_wall: { kind: 'paper', cap: 6, per: 1 }, q_dock: { kind: 'cardboard', cap: 8, per: 2 }, lm_site: { kind: 'insulation', cap: 5, per: 1 },
  bk_water: { kind: 'paper', cap: 5, per: 1 }, mn_way1: { kind: 'paper', cap: 4, per: 1 }, mn_way2: { kind: 'paper', cap: 4, per: 1 },
  bk_gp: { kind: 'cardboard', cap: 5, per: 1 }, bx_yard: { kind: 'leaves', cap: 5, per: 1 },
};
/** Something that happens at a set part of the night and puts food down. */
function timed(s, p, c) {
  const P = PLACES[p]; const ssn = season(s);
  if (p === 'lm_alley') {
    if (!c.binLocked(p, s.day)) return { at: 1, key: 'closing', food: Math.round(seasonal(P.food, ssn) * 1.6) };
    return { at: 1, key: s.mem[p]?.sched ? 'lidSched' : 'lidShut', food: s.mem[p]?.sched ? 5 : 0 };
  }
  if (p === 'lm_park') return ssn === 'winter' ? null : { at: 2, key: 'emptied', food: Math.round(seasonal(P.food, ssn) * 1.2) };
  if (p === 'q_dock') return { at: [1, 1, 2, 1][Math.floor(s.day / 91) % 4], key: 'trucks', food: Math.round((P.loading ?? 10) * (c.earlyPickup(p, s.day) ? 0.5 : 1)) };
  if (p === 'bk_water' && (c.picnic(s.day) || c.fair(p, s.day))) return { at: 1, key: 'picnic', food: 18 };
  if (p === 'sg_term') return { at: 3, key: 'lastBoat', food: 6 };
  if (p === 'bx_garden' && ssn !== 'winter') return { at: 2, key: 'gardeners', food: 5 };
  if (['mn_59', 'mn_eh', 'mn_wh'].includes(p)) return { at: 2, key: 'bins', food: 5 };
  return null;
}
/**
 * What there is to find by sniffing around, in order. Each find changes something for good:
 * a flag in the place's memory, a fact, a neighbouring place on the map, a rat you now know.
 */
const FINDS = {
  lm_shop: [{ id: 'pipe', set: 'water' }, { id: 'gap', exit: 'gap' }, { id: 'neighbours', rats: true }],
  lm_alley: [{ id: 'catCorner', set: 'catKnown' }, { id: 'sched', set: 'sched' }, { id: 'drip', set: 'water' }, { id: 'sideGap', know: 'lm_tunnel' }],
  lm_park: [{ id: 'fountain', set: 'water' }, { id: 'bushes', set: 'cover' }, { id: 'scent', rats: true }, { id: 'stepsWay', know: 'lm_steps' }],
  lm_steps: [{ id: 'seam', fact: 'redSteps' }, { id: 'ledge', set: 'cover' }, { id: 'grate', set: 'water' }],
  lm_tunnel: [{ id: 'ledge', set: 'cover' }, { id: 'light', know: 'lm_site' }, { id: 'seam', fact: 'redSteps' }],
};
function findsFor(p) {
  if (FINDS[p]) return FINDS[p];
  const P = PLACES[p]; const out = [{ id: 'ways', ways: true }];
  if (P.water && P.water.amount > 0) out.push({ id: 'water', set: 'water' });
  out.push({ id: 'cover', set: 'cover' });
  if (P.colony) out.push({ id: 'scent', rats: true });
  return out;
}

const crowdOf = (p, slot) => (PLACES[p].nestable && PLACES[p].scene === 'nest' ? CROWD.nest : CROWD[p] ?? CROWD.default)[Math.min(3, slot)];
const capOf = (s, p) => Math.round(Math.max(1, seasonal(PLACES[p].food, season(s))) * 5 + 8);
const refillOf = (s, p) => Math.max(1, seasonal(PLACES[p].food, season(s))) * 2.4 * city(s).foodFactor(p, s.day);
const startOf = (s, p) => Math.round(capOf(s, p) * 0.6);

/* ------------------------------------------------------------------ the place as it is now */
/**
 * The place's state at this moment, worked out from what was stored and the time since. Pure.
 * {food, cap, water, bedding, slot, timed, found[], seen}
 */
export function spotNow(s, p) {
  const P = PLACES[p]; const c = city(s);
  const st = s.spots?.[p];
  const now = Math.min(4, s.night?.used ?? 0);
  const cap = capOf(s, p);
  let food = st ? st.food : startOf(s, p);
  let bedding = st ? st.bedding : (BEDDING[p] ? Math.round(BEDDING[p].cap * 0.6) : 0);
  let done = st?.timedDone ?? null; let from = st ? st.slot : now;
  if (st && st.day < s.day) {
    // the days in between: swept or picked over, then what the place gets back
    const d = Math.min(7, s.day - st.day);
    if ((P.cover?.[season(s)] ?? P.cover ?? 0.5) < 0.6) food = Math.min(food, Math.round(cap * 0.3));
    food = Math.min(cap, Math.round(food + refillOf(s, p) * d));
    const B = BEDDING[p];
    if (B) bedding = Math.min(B.cap, Math.round(bedding + B.per * d * (season(s) === 'fall' ? B.fall ?? 1 : 1)));
    done = null; from = 0;
  }
  // food left lying out shrinks a little every part of the night (pigeons, other rats)
  for (let i = from; i < now; i += 1) food -= Math.ceil(food * 0.08);
  const tm = timed(s, p, c);
  let arrived = null;
  if (tm && now >= tm.at && done !== s.day) { food = Math.min(cap + tm.food, food + tm.food); arrived = tm.key; }
  const rain = c.rain(s.day) || c.storm(s.day) || c.rain(s.day - 1);
  const ssn = season(s);
  const src = P.water && P.water.amount > 0 && !(P.water.off ?? []).includes(ssn) ? P.water.amount : 0;
  const known = !!s.mem[p]?.water;
  const water = P.scene === 'nest' && !P.water ? 0 : Math.round(src * (known ? 6 : 3) + (rain && P.scene !== 'nest' ? 20 : 0));
  return {
    food: Math.max(0, Math.round(food)), cap, bedding, water, slot: now, timed: tm, arrived, done: arrived ? s.day : done,
    kind: FOOD_KIND[p] ?? 'crumbs', bedKind: BEDDING[p]?.kind ?? null, crowd: crowdOf(p, now),
    found: st?.found ?? [], seen: st?.seen ?? null, finds: findsFor(p),
  };
}
/** Write the place's current state back (engine copy only). */
export function commitSpot(s, p) {
  const n = spotNow(s, p);
  s.spots ??= {};
  const st = (s.spots[p] ??= { found: [] });
  Object.assign(st, { food: n.food, bedding: n.bedding, day: s.day, slot: n.slot, timedDone: n.done });
  return st;
}
/** Remember how the place looked when the rat was last here (for the next visit). */
export function rememberSpot(s, p) {
  const st = commitSpot(s, p);
  st.seen = { day: s.day, food: st.food, locked: city(s).binLocked(p, s.day), site: !!city(s).fact?.('siteGap', s.day) };
}

/** What changed since the last visit, in a few facts. Pure. */
export function revisit(s, p) {
  const st = s.spots?.[p]; if (!st?.seen) return null;
  const n = spotNow(s, p);
  const out = { days: s.day - st.seen.day, then: st.seen.food, now: n.food };
  if (city(s).binLocked(p, s.day) && !st.seen.locked) out.lid = true;
  // the same night: only worth a line if something is different
  if (out.days <= 0 && Math.abs(out.now - out.then) < 3 && !out.lid) return null;
  out.known = (st.found ?? []).slice(-3);
  return out;
}

/* ------------------------------------------------------------------ what the rat can do here */
const can = (n = 0) => ({ ok: true, n });
const cant = (why) => ({ ok: false, why });

/** Every place action, with whether it can be done now and roughly how much it gives. Pure. */
export function hereOptions(s, { left, busy }) {
  const p = s.rat.at.place; const P = PLACES[p]; const r = s.rat; const n = spotNow(s, p);
  const o = {};
  const young = isDependent(s) || ageOf(s) < AGE.wean;
  const home_ = atHome(s);
  const block = busy ? cant(busy) : left <= 0 ? cant('night') : null;
  o.eat = block ?? (n.food < 2 ? cant('noFood') : r.food >= 95 ? cant('full') : can(Math.min(n.food, 28, 100 - r.food)));
  o.carry = home_ ? cant('isHome') : block ?? (young ? cant('tooYoung') : (r.bedding ?? 0) > 0 ? cant('mouthFull') : r.carried >= 20 ? cant('mouthFull') : n.food < 3 ? cant('noFood') : can(Math.min(n.food, 20 - r.carried, 14)));
  o.drink = block ?? (n.water <= 0 ? cant('noWater') : r.water >= 95 ? cant('full') : can(Math.min(40, n.water, 100 - r.water)));
  const next = n.finds.find((f) => !n.found.includes(f.id));
  o.sniff = block ?? (young ? cant('tooYoung') : !next ? cant('known') : can());
  if (next) o.sniff.find = next.id;
  o.wait = block ?? (left < 2 ? cant('night') : can());
  if (n.timed && n.slot < n.timed.at) o.wait.for = n.timed.key;
  o.bedding = home_ ? cant('isHome') : block ?? (!n.bedKind ? cant('none') : young ? cant('tooYoung') : r.carried > 0 ? cant('mouthFull') : (r.bedding ?? 0) >= 8 ? cant('mouthFull') : n.bedding < 1 ? cant('noBedding') : can(Math.min(n.bedding, 8 - (r.bedding ?? 0), 4)));
  o.bedding.kind = n.bedKind;
  const covered = home_ || r.at.spot === 'temp' || P.shelter || P.nestable || s.mem[p]?.cover;
  // resting works anywhere, less well out in the open
  o.rest = block ?? (r.energy >= 95 && !activeInjury(s) ? cant('rested') : can(home_ ? 18 : covered ? 12 : 6));
  // at the nest: line it, eat from the stash
  const h = homeOk(s) ? home(s) : null;
  o.line = !home_ ? cant('notHome') : block ?? ((r.bedding ?? 0) <= 0 ? cant('noBedding') : h.insulation >= 100 ? cant('full') : can(r.bedding));
  o.stash = !home_ ? cant('notHome') : block ?? (h.cache <= 0 ? cant('empty') : r.food >= 95 ? cant('full') : can(Math.min(h.cache, 24, 100 - r.food)));
  // build the nest by hand (a minigame): once a month, or again when pups are coming
  const fresh = h?.built != null && s.day - h.built < 30 && !(s.family.pregnancy && h.built < s.family.pregnancy.since);
  o.build = !home_ ? cant('notHome') : block ?? (young ? cant('tooYoung') : fresh ? cant('builtRecently') : can());
  return o;
}
export const HERE_ACTIONS = ['eat', 'carry', 'drink', 'sniff', 'wait', 'bedding', 'rest', 'line', 'stash', 'build'];
/** Actions that are done out in the open, where something can happen. */
export const OUTDOOR = ['eat', 'carry', 'drink', 'sniff', 'bedding'];

/**
 * Do one place action (engine copy). Returns {note:{k,p}, risk} where risk is the chance that
 * something happens while the rat is at it (the engine rolls it and opens the card).
 */
export function doHere(s, a, o) {
  const p = s.rat.at.place; const P = PLACES[p]; const r = s.rat;
  commitSpot(s, p);
  const st = s.spots[p];
  const m = know(s, p, 0.3);
  let res;
  switch (a) {
    case 'eat': {
      // only what is still there (a little goes while the night moves on)
      const k = Math.max(0, Math.min(o.n, st.food)); st.food -= k; body(s, { food: k }); s.counts.meals += 1;
      res = { k: 'here.ate', p: { n: k, left: st.food, kind: kindOf(p) } }; break;
    }
    case 'carry': {
      const k = Math.max(0, Math.min(o.n, st.food)); st.food -= k; r.carried += k; if (k) r.carriedFrom = s.rat.at.place;
      res = { k: 'here.carried', p: { n: k, left: st.food, kind: kindOf(p), total: r.carried } }; break;
    }
    case 'drink': {
      body(s, { water: o.n });
      // water found away from the nest the rat was born in, and drunk there: Fresh Water
      if (p !== s.birth.place && o.n > 0) award(s, 'fresh_water', p);
      res = { k: 'here.drank', p: { n: o.n } }; break;
    }
    case 'sniff': {
      const f = findsFor(p).find((x) => x.id === o.find);
      st.found.push(f.id);
      if (f.set) m[f.set] = s.day;
      if (f.exit) learnExit(s, p, f.exit);
      if (f.fact) { learn(s, f.fact); if (f.fact === 'redSteps') { learnExit(s, 'lm_steps', 'dry'); know(s, 'lm_steps', 1); } }
      if (f.know) know(s, f.know, 0.6);
      if (f.ways) for (const { to } of routesFrom(p)) if (!PLACES[to].transit) know(s, to, 0.4);
      // a scent the rat already knows, met again on another night: A Familiar Scent
      if (f.rats && s.companions.some((c) => !c.until && c.place === p && ['neighbour', 'colony'].includes(c.kind) && c.since < s.day)) award(s, 'familiar_scent', p);
      if (f.rats) { m.rats = s.day; if (!s.companions.some((c) => !c.until && c.place === p && c.kind === 'neighbour')) addCompanion(s, 'neighbour', p); }
      body(s, { energy: -3 });
      res = { k: `find.${FINDS[p] ? p : 'any'}.${f.id}`, p: {} }; break;
    }
    case 'wait': {
      body(s, { energy: 3 });
      s.night.waited = (s.night.used ?? 0) + 1; // the next part of the night, in cover
      res = { k: o.for ? `here.waitFor.${o.for}` : 'here.waited', p: {} }; break;
    }
    case 'bedding': {
      const k = Math.max(0, Math.min(o.n, st.bedding)); st.bedding -= k; r.bedding = (r.bedding ?? 0) + k;
      res = { k: 'here.bedding', p: { n: k, kind: o.kind } }; break;
    }
    case 'rest': {
      body(s, { energy: o.n, health: activeInjury(s) ? 3 : 1 });
      const inj = activeInjury(s); if (inj && inj.state === 'fresh') inj.rested = (inj.rested ?? 0) + 1;
      res = { k: 'here.rested', p: { n: o.n } }; break;
    }
    case 'line': {
      const h = home(s); const add = r.bedding * 3; h.insulation = Math.min(100, h.insulation + add); h.lined = (h.lined ?? 0) + r.bedding; r.bedding = 0;
      if (add > 0) award(s, 'warmer_bed', h.place);
      res = { k: 'here.lined', p: { n: add, now: h.insulation } }; break;
    }
    case 'stash': {
      const h = home(s); h.cache -= o.n; body(s, { food: o.n });
      res = { k: 'here.stashAte', p: { n: o.n, left: h.cache } }; break;
    }
    default: return null;
  }
  // the risk of being out in the open doing it: who is about at this part of the night
  let risk = 0;
  if (OUTDOOR.includes(a)) {
    const R = Object.values(P.risks ?? {}).reduce((x, v) => x + v, 0);
    risk = (0.02 + 0.2 * crowdOf(p, Math.max(0, (s.night.used ?? 1) - 1)) * Math.min(1, R)) / Math.max(0.6, mobility(s));
    if (m.cover || s.night.waited === s.night.used) risk *= 0.6;
    if (p === 'lm_alley' && m.catKnown) risk *= 0.75;
    if (fam(s, p) >= 2) risk *= 0.8;
  }
  return { note: res, risk };
}
const kindOf = (p) => FOOD_KIND[p] ?? 'crumbs';

/** How the place looks right now, for the screen: food, water, bedding, what is coming, what you know. Pure. */
export function spotInfo(s, p = s.rat.at.place) {
  const n = spotNow(s, p);
  const lvl = n.food <= 1 ? 0 : n.food < n.cap * 0.25 ? 1 : n.food < n.cap * 0.6 ? 2 : 3;
  return {
    food: n.food, cap: n.cap, level: lvl, kind: n.kind, water: n.water > 0, bedding: n.bedKind ? n.bedding : null, bedKind: n.bedKind,
    crowd: n.crowd, coming: n.timed && n.slot < n.timed.at ? { key: n.timed.key, at: n.timed.at } : null, arrived: n.arrived,
    found: n.found, findsLeft: n.finds.filter((f) => !n.found.includes(f.id)).length,
  };
}

/** Food that turned up here (a chance, a spill): it lies here until eaten, carried or picked over. */
export function dropFood(s, p, n) {
  if (n <= 0) return 0;
  const st = commitSpot(s, p); st.food += Math.round(n);
  return st.food;
}
