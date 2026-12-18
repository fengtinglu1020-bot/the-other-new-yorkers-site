/**
 * storage.js — Saving in the browser, and surviving without it.
 *
 * Four keys, all prefixed "rat-life/1/" so the earlier multi-species version's saves are
 * left untouched: the life in progress (with the exact card on screen), finished lives,
 * the achievement book (kept across lives) and preferences. If the browser refuses storage
 * (private mode, blocked site data), everything still works in memory and the cover says
 * that this life will not be kept.
 */
import { ACH_RENAMED, routeFor, lifeLine, decisiveChoice } from './endings.js';
import { SCHEMA } from './lib.js';

const P = 'rat-life/1/';
const K = { current: `${P}current`, lives: `${P}lives`, ach: `${P}achievements`, prefs: `${P}prefs` };
const memory = {};
let ok = (() => { try { const k = `${P}probe`; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch { return false; } })();

export const storageOk = () => ok;
export function forceNoStorage() { ok = false; }

function read(key, fallback) {
  if (!ok) return key in memory ? structuredClone(memory[key]) : fallback;
  try { const raw = localStorage.getItem(key); return raw == null ? fallback : JSON.parse(raw); } catch { return fallback; }
}
function write(key, value) {
  if (!ok) { memory[key] = structuredClone(value); return true; }
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { ok = false; memory[key] = structuredClone(value); return false; }
}

/** The life in progress, including the card being looked at (so a refresh shows the same card). */
export function saveCurrent(s) { return write(K.current, s); }
export function loadCurrent() {
  const s = read(K.current, null);
  if (!s || s.schema !== SCHEMA || !s.card || !s.rat || !s.world) return null;
  if (s.card.type === 'end-again') return null; // a finished life is not resumed
  return s;
}
export function clearCurrent() { if (!ok) delete memory[K.current]; else try { localStorage.removeItem(K.current); } catch { /* ignore */ } }

/** Finished lives: a summary plus the record needed to compare two lives. Newest first, 20 kept. */
export function recordLife(s) {
  const lives = read(K.lives, []);
  if (lives.some((l) => l.id === lifeKey(s))) return lives;
  lives.unshift({
    id: lifeKey(s), seed: s.seed, mode: s.mode, sex: s.rat.sex, birth: s.birth, ended: s.ended, title: s.title?.id,
    age: s.day - s.birth.day, moves: s.counts.moves, trail: s.trail, log: s.log.map(({ day, place, ev, choice, result, age }) => ({ day, place, ev, choice, result, age })),
    // for the Life Journal: the route this life took, the moment it turned on, one line looking back
    route: routeFor(s).id, review: lifeLine(s), scene: (({ day, place, ev, choice } = {}) => (ev ? { day, place, ev, choice } : null))(decisiveChoice(s) ?? {}),
    boros: Object.keys(s.boros ?? {}).length, ach: Object.keys(s.achAt ?? {}),
    finishedAt: Date.now(),
  });
  write(K.lives, lives.slice(0, 20));
  return lives;
}
const lifeKey = (s) => `${s.seed}|${s.mode}|${s.rat.sex}|${s.createdAt}`;
export const loadLives = () => read(K.lives, []);

/** The achievement book: each one unlocks once, across lives. Returns the newly unlocked ids. */
/** Into the book (kept across lives): the first time only, with the life, the day and the place it happened. */
export function unlock(ids, lifeId, where = {}) {
  const book = loadBook();
  const fresh = [];
  for (const id of ids) if (!book[id]) { book[id] = { at: Date.now(), life: lifeId, ...(where[id] ? { day: where[id].day, place: where[id].place } : {}) }; fresh.push(id); }
  if (fresh.length) write(K.ach, book);
  return fresh;
}
/** The book, with ids from earlier versions read as their new names. */
export function loadBook() {
  const book = read(K.ach, {});
  for (const [old, now] of Object.entries(ACH_RENAMED)) if (book[old]) { if (!book[now]) book[now] = book[old]; delete book[old]; }
  return book;
}

export const loadPrefs = () => ({ lang: 'en', muted: false, reduced: null, ...read(K.prefs, {}) });
export const savePrefs = (p) => write(K.prefs, p);
