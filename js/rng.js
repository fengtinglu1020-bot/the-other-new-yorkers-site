/**
 * random.js — Seeded, reproducible random numbers.
 *
 * Why not Math.random()? Math.random() cannot be replayed. A seeded generator
 * produces the exact same sequence every time it starts from the same seed, so
 * "same seed + same birth + same actions" always produces the same life.
 *
 * Algorithm: mulberry32, a tiny 32-bit generator. Its whole internal state is a
 * single integer, which makes it easy to save in localStorage and resume later.
 */

/** Turn any text seed (e.g. "HUDSON-4821") into a 32-bit unsigned integer. */
export function hashSeed(text) {
  const str = String(text);
  let h = 2166136261 >>> 0; // FNV-1a offset basis
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Create a human-readable seed for a brand-new life.
 * This is the ONLY place Math.random() touches gameplay, and it only picks the
 * seed. Everything after that is reproducible from the seed itself.
 */
export function makeSeedString() {
  const words = ['HUDSON', 'BRONX', 'PROSPECT', 'BATTERY', 'INWOOD', 'ASTORIA',
    'RIVERSIDE', 'BOWERY', 'FLATBUSH', 'GOWANUS', 'HARLEM', 'CANAL', 'MERCER', 'PELHAM'];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(Math.random() * 9000) + 1000;
  return `${word}-${num}`;
}

/** A small class wrapping the mulberry32 generator. */
export class SeededRandom {
  /** @param {number} state 32-bit integer state (use hashSeed() to get one). */
  constructor(state) {
    this.state = state >>> 0;
  }

  /** Next float in [0, 1). Advances the internal state by one step. */
  next() {
    this.state = (this.state + 0x6D2B79F5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer between min and max, inclusive. */
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Float between min and max. */
  range(min, max) {
    return min + this.next() * (max - min);
  }

  /** True with probability p (0–1). */
  chance(p) {
    return this.next() < p;
  }

  /** Pick one element of an array uniformly. */
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  /**
   * Weighted random choice.
   * @param {Array<{item:any, weight:number}>} entries
   * Entries with weight <= 0 can never be chosen.
   */
  weighted(entries) {
    const valid = entries.filter((e) => e.weight > 0);
    const total = valid.reduce((sum, e) => sum + e.weight, 0);
    if (total <= 0) return null;
    let roll = this.next() * total;
    for (const e of valid) {
      roll -= e.weight;
      if (roll < 0) return e.item;
    }
    return valid[valid.length - 1].item; // floating-point safety net
  }

  /** Weighted choice from an object like {spring: 2, summer: 1}. */
  weightedKey(weights) {
    return this.weighted(Object.entries(weights).map(([item, weight]) => ({ item, weight })));
  }
}

/**
 * A roll that depends only on what it is about, never on how many rolls came before.
 * rollFor(seed, day, 'B06', 'swim') is the same number however many cards, map views or
 * menus the player opened first — so "Same Start" keeps the same storm, and an extra
 * look at the map cannot change an outcome.
 */
export function rollFor(...parts) {
  return new SeededRandom(hashSeed(parts.join('|'))).next();
}

/** A generator for one named stream (e.g. the city calendar of one world). */
export function streamFor(...parts) {
  return new SeededRandom(hashSeed(parts.join('|')));
}
