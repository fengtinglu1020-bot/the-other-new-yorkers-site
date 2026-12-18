/**
 * world.js — The city's own calendar.
 *
 * Storms, heat waves, cold snaps, locked bins, construction, sidewalk repairs, traps and
 * picnics are decided ONCE, from the world seed, before the rat is born. They happen on
 * their date whether or not the rat is there, and nothing the player does (or looks at)
 * can move them. That is what makes "Same Start" a fair comparison: the same storm comes
 * on the same night in both lives; only where the rat is, and what it knows, differ.
 *
 * Day 0 is the first day of spring. A year is 364 days: four seasons of 91 days.
 */
import { streamFor, rollFor } from './rng.js';
import { PLACES } from './data/places.js';

export const SEASON_DAYS = 91;
export const YEAR_DAYS = 364;
export const SEASONS = ['spring', 'summer', 'fall', 'winter'];
export const HORIZON = YEAR_DAYS * 5;

export const seasonOf = (day) => SEASONS[Math.floor((((day % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS) / SEASON_DAYS)];
export const yearOf = (day) => Math.floor(day / YEAR_DAYS);
/** First day of the season `k` seasons after day 0 (k may be any integer). */
const seasonStart = (k) => k * SEASON_DAYS;

/** Scenario calendars: fixed dates so a class can replay them. */
export const SCENARIOS = {
  'red-steps': {
    birth: { day: 6, hood: 'lm', nest: 'lm_shop', sex: 'female' },
    // the storm the whole scenario is about: next season (early summer), Lower Manhattan
    // the restaurant behind the shop gets a locking lid when she is grown; her first litter is seven;
    // and a second storm comes on the ninth night of nursing, whenever that is (the same for every class)
    fixed: [
      { type: 'storm', from: 101, to: 101 },
      { type: 'rain', from: 52, to: 53 },
      { type: 'binLock', place: 'lm_alley', from: 170 },
    ],
    litter: 7, nurseStorm: 9,
    quiet: ['seal:lm_shop<400', 'trap:lm_alley<260', 'bait:lm_alley<260'],
  },
  // brief §2: one young rat, one fixed save, played twice. Night one starts at the restaurant's back
  // door with two stretches of dark left (rice on the ground, a chipped brick in the wall); night two
  // is the same storm for both lives. The weeks before it are played by the ordinary rules.
  'two-nights': {
    birth: { day: 100, hood: 'lm', nest: 'lm_shop', sex: 'female' },
    start: { age: 46, place: 'lm_alley', used: 2, body: { food: 55, water: 60, energy: 72, health: 90 }, knows: { lm_alley: 2, lm_park: 1.5, lm_steps: 1 } },
    fixed: [],
    quiet: ['seal:lm_shop<400', 'trap:lm_alley<260', 'bait:lm_alley<260', 'binLock:lm_alley<260', 'restClosed:lm_alley<300', 'construction:lm_site<300'],
  },
  'same-door': {
    birth: { day: 8, hood: 'lm', nest: 'lm_shop', sex: 'male' },
    // the restaurant behind the shop switches to a bin with a locking lid, and keeps it
    fixed: [{ type: 'binLock', place: 'lm_alley', from: 99 }],
    quiet: ['seal:lm_shop<400', 'trap:lm_alley<300', 'bait:lm_alley<300', 'restClosed:lm_alley<300'],
  },
};

/** Build the calendar (plain data, saved with the life). */
export function buildWorld(seed, mode = 'normal') {
  const r = streamFor(seed, 'world');
  const ev = [];
  const scen = SCENARIOS[mode];
  const add = (e) => ev.push(e);

  // ---- weather, season by season
  for (let k = 0; k < HORIZON / SEASON_DAYS; k += 1) {
    const s0 = seasonStart(k);
    const season = SEASONS[k % 4];
    const pickDay = (lo, hi) => s0 + r.int(lo, hi);
    if (season === 'spring') {
      const n = r.int(1, 2);
      for (let i = 0; i < n; i += 1) { const d = pickDay(10, 80); add({ type: 'rain', from: d, to: d + 1 }); }
      if (r.chance(0.35)) { const d = pickDay(30, 85); add({ type: 'storm', from: d, to: d }); }
    } else if (season === 'summer') {
      const h = pickDay(15, 70); add({ type: 'heat', from: h, to: h + r.int(3, 5) });
      if (r.chance(0.5)) { const h2 = pickDay(5, 85); add({ type: 'heat', from: h2, to: h2 + 3 }); }
      const n = r.int(1, 2);
      for (let i = 0; i < n; i += 1) { const d = pickDay(5, 88); add({ type: 'storm', from: d, to: d }); }
    } else if (season === 'fall') {
      if (r.chance(0.6)) { const d = pickDay(5, 70); add({ type: 'storm', from: d, to: d }); }
      add({ type: 'rain', from: pickDay(20, 80), to: 0 });
      ev[ev.length - 1].to = ev[ev.length - 1].from + 1;
      add({ type: 'leafClear', place: 'lm_park', from: pickDay(40, 75), to: s0 + SEASON_DAYS * 2 + 20 });
      add({ type: 'leafClear', place: 'bx_garden', from: pickDay(40, 75), to: s0 + SEASON_DAYS * 2 + 20 });
    } else {
      const c = pickDay(5, 60); add({ type: 'cold', from: c, to: c + r.int(3, 5) });
      if (r.chance(0.6)) { const b = pickDay(20, 85); add({ type: 'snow', from: b, to: b + 1 }); }
    }
  }

  // ---- human decisions about the city (each one a fact with a date and a place)
  add({ type: 'binLock', place: 'lm_alley', from: r.int(70, 420) });
  { const e = r.int(40, 500); add({ type: 'earlyPickup', place: 'q_dock', from: e, to: e + 45 }); }
  { const c = r.int(60, 500); add({ type: 'restClosed', place: 'lm_alley', from: c, to: c + r.int(30, 120) }); }
  { const c = r.int(50, 450); const len = r.int(40, 100);
    add({ type: 'construction', place: 'lm_site', route: 'r_alley_steps', from: c, to: c + len });
    add({ type: 'gap', place: 'lm_site', fact: 'siteGap', from: c + len + 1 }); }
  { const u = r.int(30, 600); add({ type: 'construction', place: 'q_dock', route: 'r_dock_plaza', from: u, to: u + r.int(20, 50) }); }
  const nestable = Object.keys(PLACES).filter((p) => PLACES[p].nestable);
  for (let i = 0, n = r.int(1, 3); i < n; i += 1) {
    add({ type: 'seal', place: r.pick(nestable), from: r.int(80, 900), time: 'morning' });
  }
  const pestPlaces = ['lm_alley', 'lm_park', 'q_dock', 'bk_water', 'bx_nest', 'sg_term', 'sg_nest'];
  for (let i = 0, n = r.int(2, 3); i < n; i += 1) { const f = r.int(40, 700); add({ type: 'trap', place: r.pick(pestPlaces), from: f, to: f + r.int(60, 200) }); }
  for (let i = 0, n = r.int(1, 2); i < n; i += 1) add({ type: 'bait', place: r.pick(pestPlaces), from: r.int(40, 700) });
  add({ type: 'fair', place: 'lm_alley', from: seasonStart(1) + r.int(10, 80), to: 0 });
  ev[ev.length - 1].to = ev[ev.length - 1].from;
  add({ type: 'dog', place: 'sg_slope', from: r.int(0, 300) });
  add({ type: 'fenceGap', place: 'sg_slope', from: r.int(0, 500) });
  add({ type: 'dog', place: 'bx_garden', from: r.int(100, 600) });
  add({ type: 'shopClosed', place: 'lm_shop', from: r.int(500, 1400) });

  // ---- classroom scenarios: replace the calendar items they depend on
  if (scen) {
    for (const f of scen.fixed) {
      const sameKind = (e) => e.type === f.type && (!f.place || e.place === f.place);
      if (f.type === 'binLock') for (let i = ev.length - 1; i >= 0; i -= 1) if (sameKind(ev[i])) ev.splice(i, 1);
      add({ ...f, to: f.to ?? f.from, fixed: true });
    }
    // keep the opening seasons free of anything that would derail the lesson
    for (const q of scen.quiet) {
      const [kind, rest] = q.split(':'); const [place, lim] = rest.split('<');
      for (const e of ev) {
        if (e.type !== kind || e.place !== place || e.from >= +lim) continue;
        const shift = +lim + (e.from % 50) - e.from;
        e.from += shift;
        if (e.to != null) e.to += shift;
      }
    }
    // no other storm in the scenario's first two seasons
    const storm = scen.fixed.find((f) => f.type === 'storm');
    if (storm) for (let i = ev.length - 1; i >= 0; i -= 1) if (ev[i].type === 'storm' && !ev[i].fixed && ev[i].from < storm.from + 60) ev.splice(i, 1);
  }
  ev.sort((a, b) => a.from - b.from);
  return { seed: String(seed), mode, events: ev };
}

/** Query helper around a saved calendar. All functions are pure. */
export function cityOf(world) {
  const E = world.events;
  const active = (type, day, place) => E.find((e) => e.type === type && (!place || e.place === place) && day >= e.from && day <= (e.to ?? Infinity));
  const since = (type, day, place) => E.filter((e) => e.type === type && (!place || e.place === place) && e.from <= day);
  return {
    world,
    season: seasonOf,
    storm: (day) => !!active('storm', day),
    rain: (day) => !!active('rain', day),
    heat: (day) => !!active('heat', day),
    cold: (day) => !!active('cold', day) || !!active('snow', day),
    snow: (day) => !!active('snow', day),
    startOf: (type, day) => E.find((e) => e.type === type && e.from === day),
    /** Weather for the picture and the body: storm > snow > rain > heat > cold > cosmetic. */
    weather(day) {
      if (active('storm', day)) return 'storm';
      if (active('snow', day)) return 'snow';
      if (active('rain', day)) return 'rain';
      if (active('heat', day)) return 'heat';
      if (active('cold', day)) return 'cold';
      const s = seasonOf(day);
      const x = rollFor(world.seed, 'sky', day);
      if (s === 'winter') return x < 0.18 ? 'snow-light' : 'clear';
      if (s === 'spring' || s === 'fall') return x < 0.15 ? 'drizzle' : 'clear';
      return 'clear';
    },
    binLocked: (place, day) => !!since('binLock', day, place).length,
    binLockDay: (place) => E.find((e) => e.type === 'binLock' && e.place === place)?.from ?? null,
    earlyPickup: (place, day) => !!active('earlyPickup', day, place),
    restClosed: (place, day) => !!active('restClosed', day, place),
    fair: (place, day) => !!active('fair', day, place),
    picnic: (day) => seasonOf(day) === 'summer' && day % 7 >= 5,
    leafCleared: (place, day) => !!active('leafClear', day, place),
    construction: (day, place) => E.find((e) => e.type === 'construction' && (!place || e.place === place) && day >= e.from && day <= e.to),
    constructionStart: (day) => E.find((e) => e.type === 'construction' && e.from === day),
    /** A route closed today, and why ('construction' | 'flood'), or null. */
    closed(route, day) {
      const c = E.find((e) => e.type === 'construction' && e.route === route.id && day >= e.from && day <= e.to);
      if (c) return 'construction';
      const storm = active('storm', day) || active('storm', day - 1);
      if (route.mode === 'underground' && storm) return 'flood';
      // a street way at the bottom of the block (the alley behind the shop) goes under too
      if (route.low && storm) return 'flood';
      // the low waterfront goes under in a storm; nobody crosses a bridge in that wind
      if (storm && (route.a === 'bk_water' || route.b === 'bk_water')) return 'flood';
      if (route.mode === 'bridge' && active('storm', day)) return 'wind';
      return null;
    },
    fact(name, day) { return !!E.find((e) => e.fact === name && e.from <= day); },
    /** The latest sealing of entrances at this place on or before `day`. */
    sealAt(place, day) { const list = since('seal', day, place); return list[list.length - 1] ?? null; },
    seals: (place) => E.filter((e) => e.type === 'seal' && e.place === place),
    trap: (place, day) => active('trap', day, place) ?? null,
    bait: (place, day) => since('bait', day, place)[0] ?? null,
    dog: (place, day) => !!since('dog', day, place).length,
    fenceGap: (place, day) => !!since('fenceGap', day, place).length,
    shopOpen: (day) => !since('shopClosed', day, 'lm_shop').length,
    /** How much of a place's usual food is there tonight (1 = normal). */
    foodFactor(place, day) {
      let f = 1;
      if (since('binLock', day, place).length) f *= 0.15;
      if (active('earlyPickup', day, place)) f *= 0.5;
      if (active('restClosed', day, place)) f *= 0.35;
      if (active('construction', day, place)) f *= 0.6;
      if (active('fair', day, place)) f *= 2.5;
      return f;
    },
  };
}
