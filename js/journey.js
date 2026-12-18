/**
 * journey.js — Life Journey: one rat's life as data, drawn only from what this life recorded.
 *
 *   • summary: days alive, boroughs, places known, distance, wounds, pups, how it ended
 *   • growth timeline: the life stages by age, and the moments that happened on it
 *   • body over time: food, water, energy, health, one point a day (s.hist, recorded by the engine)
 *   • where it went: the city map with the trail it actually walked
 *   • family: each litter, and each pup by what became of it
 * Nothing is estimated or filled in: a life saved before the daily record existed shows the
 * record from the day it began, and says so.
 */
import { AGE, ageOf, stageOf, STAGE_ORDER } from './lib.js';
import { PLACES, HOODS } from './data/places.js';
import { lifeMap } from './map.js';
import { t, ageText } from './i18n.js';

const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** One colour per body measure, the same as the bars at the top of the night (validated on the dark surface). */
export const SERIES = [['food', '#e76624'], ['water', '#338ced'], ['energy', '#d28e05'], ['health', '#e24d8b']];
const KEY = { food: 'f', water: 'w', energy: 'e', health: 'h' };

/* ------------------------------------------------------------------ the numbers */
export function journeyData(s) {
  const own = s.family.litters.filter((l) => l.kin === 'own');
  const age = ageOf(s);
  const visited = Object.keys(s.mem ?? {}).filter((p) => (s.mem[p].fam ?? 0) >= 1 && PLACES[p]);
  return {
    age, born: s.birth.day, day: s.day, ended: s.ended,
    boros: Object.keys(s.boros ?? {}), places: visited.length, km: Math.round((s.counts?.km ?? 0) * 10) / 10,
    wounds: s.rat.injuries?.length ?? 0, moves: s.counts?.moves ?? 0,
    pups: own.reduce((a, l) => a + l.born, 0), raised: own.reduce((a, l) => a + (l.independent ?? 0), 0),
    litters: own, matings: s.family.matings?.length ?? 0, hist: s.hist ?? null,
  };
}

/** Moments on the timeline: from the life's own record only. */
function moments(s) {
  const b = s.birth.day; const out = [];
  const add = (day, k, p = {}) => { if (day != null && day >= b && day <= s.day) out.push({ age: day - b, k, p }); };
  add(b, 'born', { place: s.birth.place });
  if (ageOf(s) >= AGE.eyes) add(b + AGE.eyes, 'eyes');
  if (s.flags?.mapOn) add(s.flags.mapOn, 'firstNight');
  for (const [bo, d] of Object.entries(s.boros ?? {})) if (d > b) add(d, 'boro', { boro: bo });
  for (const tr of s.trail ?? []) if (tr.kind === 'settle') add(tr.day, 'settle', { place: tr.place });
  for (const l of s.family.litters.filter((x) => x.kin === 'own')) { add(l.day, 'litter', { n: l.born }); if (l.floodFrom && l.floodDay != null) add(l.floodDay, 'flood'); }
  if (s.ended) add(s.ended.day, s.ended.alive ? 'end' : 'death', { cause: s.ended.cause });
  return out.sort((a, c) => a.age - c.age);
}

/* ------------------------------------------------------------------ the page */
export function journeyView(s) {
  const D = journeyData(s);
  const tile = (n, label, sub = '') => `<div class="lj-tile"><b>${esc(n)}</b><span>${esc(label)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
  const ending = D.ended ? (D.ended.alive ? t('lj.alive') : t(`death.cause.${D.ended.cause}`)) : t('lj.living');
  const tiles = [
    tile(ageText(D.age), t('lj.age'), t(`stage.${stageOf(s)}`)),
    tile(`${D.boros.length}/5`, t('lj.boros'), D.boros.map((b) => t(`boro.${b}`)).join(t('death.sep'))),
    tile(D.places, t('lj.places')),
    tile(`${D.km} km`, t('lj.km')),
    tile(D.wounds, t('lj.wounds')),
    tile(D.pups ? `${D.raised}/${D.pups}` : '0', t('lj.pups'), D.pups ? t('lj.pupsSub') : ''),
    tile(ending, t('lj.ending')),
  ].join('');
  return `<div class="lj">
    <p class="fine left">${esc(t('lj.intro'))}</p>
    <div class="lj-tiles">${tiles}</div>
    <section class="lj-sec"><h3>${esc(t('lj.timeline'))}</h3>${timelineSvg(s)}</section>
    <section class="lj-sec"><h3>${esc(t('lj.body'))}</h3>${bodyChart(s, D)}</section>
    <div class="lj-two">
      <section class="lj-sec"><h3>${esc(t('lj.where'))}</h3><figure class="hub-map art-map lj-map">${lifeMap(s)}</figure><p class="fine left">${esc(t('lj.whereNote', { n: D.places, km: D.km }))}</p></section>
      <section class="lj-sec"><h3>${esc(t('lj.family'))}</h3>${familyTree(s, D)}</section>
    </div>
  </div>`;
}

/** The stages as a band along the age axis, with what happened on it. */
function timelineSvg(s) {
  const W = 1000; const H = 134; const L = 10; const R = 990;
  const total = Math.max(ageOf(s), 60);
  const x = (a) => L + (a / total) * (R - L);
  const frail = s.rat.frailty ?? 1;
  const bounds = { newborn: 0, nestling: AGE.eyes, weanling: AGE.wean, young: AGE.independent, adult: AGE.mature[s.rat.sex], old: Math.round(AGE.oldOnset * frail) };
  const shade = ['#2a3a52', '#30435d', '#364c68', '#3d5674', '#456080', '#4f6a88'];
  let g = '';
  STAGE_ORDER.forEach((st, i) => {
    const a0 = bounds[st]; const a1 = i + 1 < STAGE_ORDER.length ? bounds[STAGE_ORDER[i + 1]] : Infinity;
    if (a0 > total) return;
    const x0 = x(a0); const x1 = x(Math.min(a1, total));
    g += `<rect x="${x0.toFixed(1)}" y="56" width="${Math.max(0, x1 - x0 - 2).toFixed(1)}" height="26" rx="4" fill="${shade[i]}"><title>${esc(t(`stage.${st}`))}</title></rect>`;
    if (x1 - x0 > 56) g += `<text x="${(x0 + 6).toFixed(1)}" y="73" class="lj-st">${esc(t(`stage.${st}`))}</text>`;
  });
  // the moments: each label goes in the first of four rows (two above the band, two below) where it fits
  const M = moments(s);
  const ROWS = [{ y: 40, ty: 32, dot: 54 }, { y: 104, ty: 108, dot: 84 }, { y: 22, ty: 14, dot: 54 }, { y: 120, ty: 126, dot: 84 }];
  const used = ROWS.map(() => []);
  const wide = (txt) => [...txt].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 12.5 : 6.8), 0) + 10;
  M.forEach((m) => {
    const mx = x(m.age);
    const label = t(`lj.m.${m.k}`, { ...m.p, place: m.p.place ? t(`place.${m.p.place}`) : '', boro: m.p.boro ? t(`boro.${m.p.boro}`) : '', cause: m.p.cause ? t(`death.c.${m.p.cause}`) : '' });
    const w = wide(label); const anchor = mx > W - w / 2 - 12 ? 'end' : mx < w / 2 + 12 ? 'start' : 'middle';
    const span = anchor === 'end' ? [mx - w, mx] : anchor === 'start' ? [mx, mx + w] : [mx - w / 2, mx + w / 2];
    let r = ROWS.findIndex((_, i) => used[i].every(([a, b]) => span[1] < a || span[0] > b));
    if (r < 0) r = 3;
    used[r].push(span);
    const R0 = ROWS[r]; const up = R0.dot === 54;
    g += `<g class="lj-mo${m.k === 'death' ? ' is-death' : ''}"><line x1="${mx.toFixed(1)}" x2="${mx.toFixed(1)}" y1="${up ? R0.ty + 4 : R0.dot}" y2="${up ? R0.dot : R0.ty - 12}"/><circle cx="${mx.toFixed(1)}" cy="${R0.dot}" r="4"/><text x="${mx.toFixed(1)}" y="${R0.ty}" text-anchor="${anchor}">${esc(label)}</text><title>${esc(`${label} · ${ageText(m.age)}`)}</title></g>`;
  });
  return `<div class="lj-scroll"><svg class="lj-timeline" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('lj.timeline'))}">${g}</svg></div>
    <ul class="lj-list">${M.map((m) => `<li><b>${esc(ageText(m.age))}</b> ${esc(t(`lj.m.${m.k}`, { ...m.p, place: m.p.place ? t(`place.${m.p.place}`) : '', boro: m.p.boro ? t(`boro.${m.p.boro}`) : '', cause: m.p.cause ? t(`death.c.${m.p.cause}`) : '' }))}</li>`).join('')}</ul>`;
}

/** Food, water, energy, health per day: four lines on one 0–100 axis, named at their ends; hover reads a day. */
function bodyChart(s, D) {
  const h = D.hist;
  if (!h || h.f.length < 2) return `<p class="fine left">${esc(t('lj.noRecord'))}</p>`;
  const W = 1000; const H = 300; const L = 40; const R = 900; const T = 14; const B = 262;
  const n = h.f.length; const a0 = h.d0 - s.birth.day;
  const x = (i) => L + (i / Math.max(1, n - 1)) * (R - L);
  const y = (v) => B - (v / 100) * (B - T);
  let grid = '';
  for (const v of [0, 25, 50, 75, 100]) grid += `<line class="lj-grid" x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}"/><text class="lj-ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  // the age axis: a few ticks in months
  const months = Math.floor((a0 + n) / 30);
  const step = months > 18 ? 6 : months > 8 ? 3 : 1;
  for (let m = 0; m <= months; m += step) { const i = m * 30 - a0; if (i < 0 || i >= n) continue; grid += `<text class="lj-ax" x="${x(i)}" y="${B + 18}" text-anchor="middle">${esc(t('lj.month', { n: m }))}</text>`; }
  // lines (gaps where a day has no record stay gaps)
  const lines = SERIES.map(([k, col]) => {
    const arr = h[KEY[k]]; let d = ''; let pen = false;
    for (let i = 0; i < n; i += 1) { const v = arr[i]; if (v == null) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; }
    return `<path class="lj-line" d="${d}" stroke="${col}"/>`;
  }).join('');
  // direct labels at the ends, nudged apart so they never sit on each other
  const ends = SERIES.map(([k, col]) => { const arr = h[KEY[k]]; let i = n - 1; while (i > 0 && arr[i] == null) i -= 1; return { k, col, v: arr[i], y: y(arr[i] ?? 0) }; }).sort((a, c) => a.y - c.y);
  for (let i = 1; i < ends.length; i += 1) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  const labels = ends.map((e) => `<circle cx="${R}" cy="${y(e.v ?? 0)}" r="4" fill="${e.col}" stroke="#0f1824" stroke-width="2"/><text class="lj-end" x="${R + 10}" y="${e.y + 4}">${esc(t(`rat.${e.k}`))} ${e.v ?? ''}</text>`).join('');
  const legend = SERIES.map(([k, col]) => `<span><i style="background:${col}"></i>${esc(t(`rat.${k}`))}</span>`).join('');
  // the table view: one row a week
  const rows = [];
  for (let i = 0; i < n; i += 7) rows.push(`<tr><td>${esc(ageText(a0 + i))}</td>${SERIES.map(([k]) => `<td>${h[KEY[k]][i] ?? '–'}</td>`).join('')}</tr>`);
  const startNote = a0 > 0 ? `<p class="fine left">${esc(t('lj.recordFrom', { age: ageText(a0) }))}</p>` : '';
  return `<div class="lj-legend" aria-hidden="true">${legend}</div>
    <div class="lj-chartwrap"><svg class="lj-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('lj.body'))}" data-n="${n}" data-l="${L}" data-r="${R}" data-a0="${a0}">${grid}${lines}${labels}
      <line class="lj-cross" x1="0" x2="0" y1="${T}" y2="${B}" visibility="hidden"/><rect class="lj-hit" x="${L}" y="${T}" width="${R - L}" height="${B - T}" fill="transparent"/></svg>
      <div class="lj-tip" hidden></div></div>${startNote}
    <details class="lj-table"><summary>${esc(t('lj.table'))}</summary><div class="lj-scroll"><table><thead><tr><th>${esc(t('lj.age'))}</th>${SERIES.map(([k]) => `<th>${esc(t(`rat.${k}`))}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div></details>`;
}

/** You, each litter, each pup by what became of it. */
function familyTree(s, D) {
  if (!D.litters.length) return `<p class="fine left">${esc(D.matings ? t('lj.noLitterMated', { n: D.matings }) : t('lj.noLitter'))}</p>`;
  const W = 460; const rowH = 74; const H = 60 + D.litters.length * rowH;
  let g = `<g class="lj-you"><circle cx="40" cy="30" r="16"/><text x="64" y="35">${esc(t('lj.you', { sex: t(`sex.${s.rat.sex}`) }))}${D.matings ? esc(` · ${t('lj.mated', { n: D.matings })}`) : ''}</text></g>`;
  D.litters.forEach((l, i) => {
    const cy = 78 + i * rowH;
    g += `<path class="lj-edge" d="M40,46 V${cy} H70"/>`;
    g += `<text class="lj-lit" x="76" y="${cy - 8}">${esc(t('lj.litter', { n: l.born, age: ageText(l.day - s.birth.day), place: t(`place.${l.floodFrom ?? l.place}`) }))}</text>`;
    const kinds = [['raised', l.independent ?? 0], ['still', l.state === 'closed' ? 0 : l.alive ?? 0], ['lost', l.lost ?? 0], ['unknown', l.unknown ?? 0]];
    let k = 0;
    for (const [kind, num] of kinds) for (let j = 0; j < num; j += 1) { const cx = 84 + (k % 16) * 22; const yy = cy + 12 + Math.floor(k / 16) * 20; g += `<circle class="pup pup-${kind}" cx="${cx}" cy="${yy}" r="7"><title>${esc(t(`lj.pup.${kind}`))}</title></circle>`; k += 1; }
  });
  const legend = ['raised', 'still', 'lost', 'unknown'].map((k) => `<span><svg viewBox="0 0 16 16" aria-hidden="true"><circle class="pup pup-${k}" cx="8" cy="8" r="6"/></svg>${esc(t(`lj.pup.${k}`))}</span>`).join('');
  return `<svg class="lj-tree" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('lj.family'))}">${g}</svg><div class="lj-legend lj-pups">${legend}</div>`;
}
