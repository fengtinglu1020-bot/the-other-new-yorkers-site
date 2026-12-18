/**
 * map.js — The five boroughs, on their real shoreline (NYC Planning's borough boundaries).
 *
 * Two views of one map:
 *   city — all five boroughs: the neighbourhoods, the four bridges and the ferry, where the rat
 *          is, its nest, where it was born, the boroughs it has been to
 *   area — a few blocks around one neighbourhood, at true scale: its nodes and the routes
 *          between them, the neighbours across the water, the ways out of view
 *
 * Neighbourhoods sit at their real position; the nodes inside one are spread for play a few
 * hundred metres around it. Used as the main screen at night, as a map to look at from any
 * card (never costs time), and as the review at the end of a life.
 */
import { MINI_SPOTS } from './chances.js';
import { PLACES, ROUTES, HOODS } from './data/places.js';
import { BOROUGHS, proj } from './data/nyc.js';
import { t } from './i18n.js';
import { cityOf } from './world.js';

const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const SPREAD = 0.2; // map units per local unit (20 map units ≈ 1 km)
export const BORO_HOOD = { mn: 'lm', bk: 'bk', qn: 'lic', bx: 'mh', si: 'sg' };
const BORO_LABEL = { mn: [372, 300, -61], bk: [600, 640, 0], qn: [790, 470, 0], bx: [690, 150, 0], si: [215, 680, 0] };
// where each neighbourhood's name sits on the city map: dx, dy, anchor
const HOOD_LABEL = { lm: [-14, 4, 'end'], wh: [-12, 16, 'end'], m59: [-14, 4, 'end'], eh: [-14, 4, 'end'], bk: [14, 18, 'start'], gp: [14, 6, 'start'], lic: [14, 2, 'start'], mh: [14, -4, 'start'], sg: [-14, 6, 'end'] };

/** Where a node is drawn: its own real point, or its neighbourhood's centre plus its local offset. */
export function nodeXY(id) {
  const P = PLACES[id];
  if (P.geo) return proj(...P.geo);
  const c = proj(...HOODS[P.hood].geo);
  return [c[0] + P.local[0] * SPREAD, c[1] + P.local[1] * SPREAD];
}
export const hoodXY = (h) => proj(...HOODS[h].geo);
const hoodOf = (p) => PLACES[p].hood;

/** The centre of the area view for a neighbourhood: the middle of its nodes (transit: the rat itself). */
export function areaCenter(s, hood) {
  if (HOODS[hood].transit) return nodeXY(s && hoodOf(s.rat.at.place) === hood ? s.rat.at.place : Object.keys(PLACES).find((p) => hoodOf(p) === hood));
  const pts = Object.keys(PLACES).filter((p) => hoodOf(p) === hood).map(nodeXY);
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
}

function water(x, y, w, h, step) {
  let o = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#08111c"/>`;
  for (let yy = y + step / 2; yy < y + h; yy += step) o += `<path d="M${x},${yy} q${w / 8},${step * 0.12} ${w / 4},0 t${w / 4},0 t${w / 4},0 t${w / 4},0" fill="none" stroke="#132639" stroke-width="${step * 0.06}" opacity=".7"/>`;
  return o;
}
function land({ lit = null, click = false, grid = false } = {}) {
  return BOROUGHS.map((b) => {
    const on = lit?.[b.id];
    return `<path d="${b.d}" class="boro" fill="${on ? '#26384b' : '#1a2939'}" stroke="#4a627c" stroke-width="${grid ? 0.18 : 1.1}" stroke-linejoin="round"${click ? ` data-act="map-hood" data-id="${BORO_HOOD[b.id]}"` : ''}/>`
      + (grid ? `<path d="${b.d}" fill="url(#streets)" pointer-events="none"/>` : '');
  }).join('');
}
const STREETS = '<defs><pattern id="streets" width="5.4" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(29)"><path d="M0,0 L5.4,0 M0,0 L0,1.6" stroke="#2c4057" stroke-width=".16" fill="none"/></pattern></defs>';

const house = (x, y, s, fill) => `<path pointer-events="none" d="M${x - 6 * s},${y + 5 * s} L${x - 6 * s},${y - 1.5 * s} L${x},${y - 7 * s} L${x + 6 * s},${y - 1.5 * s} L${x + 6 * s},${y + 5 * s} Z" fill="${fill}" stroke="#08111c" stroke-width="${s}"/>`;
const star = (x, y, s) => `<path pointer-events="none" d="M${x},${y - 5 * s} L${x + 1.5 * s},${y - 1.5 * s} L${x + 5 * s},${y - 1.5 * s} L${x + 2.2 * s},${y + 1 * s} L${x + 3.2 * s},${y + 4.6 * s} L${x},${y + 2.4 * s} L${x - 3.2 * s},${y + 4.6 * s} L${x - 2.2 * s},${y + 1 * s} L${x - 5 * s},${y - 1.5 * s} L${x - 1.5 * s},${y - 1.5 * s} Z" fill="#e6dccb" stroke="#08111c" stroke-width="${0.6 * s}"/>`;
const ratMark = (s, cls = '') => `<g class="rat-mark${cls}" transform="scale(${s})" pointer-events="none"><circle r="11" fill="#f2b55c" opacity=".22"/><circle r="6.5" fill="#f2b55c" opacity=".35"/><path d="M-6,3 C-6,-3 0,-6 5,-4 C7,-3 8,-1 9,0 C7,2 4,3 0,3 Z M-6,2 C-10,2 -12,5 -15,4" fill="#ffd98e" stroke="#08111c" stroke-width=".9"/><circle cx="4.5" cy="-1.6" r=".9" fill="#08111c"/></g>`;

function routeLine(r, a, b, { w = 1, known = false, plan = false, shut = null } = {}) {
  const cls = `rt rt-${r.mode}${known ? ' is-known' : ' is-unknown'}${plan ? ' is-plan' : ''}${shut ? ' is-shut' : ''}`;
  // a way the rat remembers but cannot use tonight: crossed out where it is cut, with the reason
  if (shut) {
    const mx = (a[0] + b[0]) / 2; const my = (a[1] + b[1]) / 2; const k = 1.6 * w * 2;
    return `<g class="rt-cut"><title>${t(`map.shut.${shut}`)}</title><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="${cls}" stroke-width="${1.4 * w}"/>`
      + `<path d="M${mx - k},${my - k} L${mx + k},${my + k} M${mx + k},${my - k} L${mx - k},${my + k}" class="rt-x" stroke-width="${0.9 * w}"/></g>`;
  }
  if (r.mode === 'ferry') {
    const mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.25; const my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.25;
    return `<path d="M${a[0]},${a[1]} Q${mx},${my} ${b[0]},${b[1]}" class="${cls}" stroke-width="${2.2 * w}"/>`;
  }
  const line = `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="${cls}" stroke-width="${(r.mode === 'bridge' ? 2.6 : 1.4) * w}"/>`;
  if (r.mode !== 'bridge') return line;
  // a bridge: a road with ties across it
  const dx = b[0] - a[0]; const dy = b[1] - a[1]; const L = Math.hypot(dx, dy) || 1; const n = Math.max(2, Math.round(L / (6 * w)));
  let ticks = '';
  for (let i = 1; i < n; i += 1) { const x = a[0] + (dx * i) / n; const y = a[1] + (dy * i) / n; ticks += `M${x - (dy / L) * 2.2 * w},${y + (dx / L) * 2.2 * w} L${x + (dy / L) * 2.2 * w},${y - (dx / L) * 2.2 * w} `; }
  return line + `<path d="${ticks}" class="rt-ties${plan ? ' is-plan' : ''}" stroke-width="${0.5 * w}"/>`;
}
const knownBoth = (s, r) => (s?.walked?.[r.id] != null) || (r.needs && !!s?.learned?.[r.needs]) || ((s?.mem[r.a]?.fam ?? 0) > 0 && (s?.mem[r.b]?.fam ?? 0) > 0);
/** Closed tonight ('flood', 'construction', 'wind'), or null: what the rat remembers is not always open. */
const shutNow = (s, r) => (s?.world ? cityOf(s.world).closed(r, s.day) : null);

/** The whole city: five boroughs, the neighbourhoods as dots, the rat, its nest, its birthplace. */
export function cityMap(s, { sel = null, trail = false, small = false, plan = null, chances = null } = {}) {
  const pv = new Set((plan?.legs ?? []).map((l) => l.route.id));
  const lit = small ? null : s?.boros;
  let o = water(-700, -200, 2400, 1400, 26) + land({ lit, click: !small });
  for (const r of ROUTES) if (r.long) o += routeLine(r, nodeXY(r.a), nodeXY(r.b), { w: small ? 2.2 : 1.2, known: knownBoth(s, r), plan: pv.has(r.id) });
  if (!small) for (const [b, [x, y, rot]] of Object.entries(BORO_LABEL)) o += `<text x="${x}" y="${y}" class="map-boro${s?.boros?.[b] ? ' is-lit' : ''}" text-anchor="middle"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}>${esc(t(`boro.${b}`))}</text>`;
  for (const [h, H] of Object.entries(HOODS)) {
    if (H.transit) continue;
    const [x, y] = hoodXY(h);
    const been = s ? Object.keys(s.mem).some((p) => hoodOf(p) === h && s.mem[p].fam > 0) : false;
    const r = (H.deep ? 6.5 : 4.5) * (small ? 1.8 : 1);
    o += `<g class="map-hood-dot${sel === h ? ' is-sel' : ''}"${small ? '' : ` data-act="map-hood" data-id="${h}" tabindex="0" role="button" aria-label="${esc(t(`hood.${h}`))}"`}>`
      + (small ? '' : `<circle cx="${x}" cy="${y}" r="${r + 12}" fill="transparent"/>`)
      + `<circle cx="${x}" cy="${y}" r="${r}" fill="${been ? '#9cc0dc' : '#41586f'}" stroke="${sel === h ? '#fff' : '#08111c'}" stroke-width="${small ? 2.5 : 1.6}"/>`;
    if (!small) { const [dx, dy, an] = HOOD_LABEL[h]; o += `<text x="${x + dx}" y="${y + dy}" class="map-label" text-anchor="${an}">${esc(t(`hood.${h}`))}</text>`; }
    o += '</g>';
  }
  if (trail && s) o += lifeTrail(s);
  // tonight's chances: a warm pulse over their neighbourhood
  for (const c of (chances ?? []).filter((x) => x.until >= s.day)) { const [x, y] = HOODS[hoodOf(c.place)].transit ? nodeXY(c.place) : hoodXY(hoodOf(c.place)); o += `<g class="pin" pointer-events="none"><circle cx="${x}" cy="${y}" r="${small ? 22 : 15}" class="pin-glow"/><circle cx="${x}" cy="${y}" r="${small ? 9 : 6}" class="pin-dot"/></g>`; }
  if (s) {
    const [bx, by] = hoodXY(hoodOf(s.birth.place));
    o += star(bx + 9, by - 10, small ? 2.6 : 1.7);
    const h = s.rat.homeId && s.homes[s.rat.homeId];
    if (h && h.state === 'ok') { const [hx, hy] = hoodXY(hoodOf(h.place)); o += house(hx - 10, hy - 11, small ? 2.4 : 1.5, '#e6dccb'); }
    if (!trail || !s.ended) { const here = s.rat.at.place; const [rx, ry] = HOODS[hoodOf(here)].transit ? nodeXY(here) : hoodXY(hoodOf(here)); o += `<g transform="translate(${rx} ${ry})">${ratMark(small ? 2.4 : 1.4)}</g>`; }
  }
  const vb = small ? '120 120 760 820' : '110 105 800 600';
  return `<svg class="city-map${small ? ' is-small' : ''}" viewBox="${vb}" preserveAspectRatio="xMidYMid meet" role="${small ? 'presentation' : 'img'}" aria-label="${esc(t('map.city'))}">${o}</svg>`;
}

function lifeTrail(s) {
  const pts = []; let last = null;
  for (const p of s.trail) {
    const xy = HOODS[hoodOf(p.place)].transit ? nodeXY(p.place) : hoodXY(hoodOf(p.place));
    const k = xy.join(); if (k === last) continue; last = k; pts.push(xy);
  }
  if (pts.length < 2) return '';
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  return `<path d="${d}" fill="none" stroke="#f2b55c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" opacity=".85" class="life-trail"/>`
    + s.trail.filter((p) => ['settle', 'born'].includes(p.kind)).map((p) => { const [x, y] = hoodXY(hoodOf(p.place)); return `<circle cx="${x}" cy="${y}" r="5.5" fill="${p.kind === 'settle' ? '#e6dccb' : '#f2b55c'}" stroke="#08111c" stroke-width="1.4"/>`; }).join('');
}

/**
 * A few blocks around one neighbourhood. `info` is engine.mapInfo(); `sel` the selected node;
 * `walk` the nodes just walked through (drawn as the rat moving); `plan` a preview to highlight.
 */
export function areaMap(s, info, hood, { sel = null, walk = null, reduced = false, plan = null, narrow = false, chances = null } = {}) {
  const [cx, cy] = areaCenter(s, hood);
  const vw = narrow ? 46 : 64; const vh = narrow ? 40 : 46;
  const x0 = cx - vw / 2; const y0 = cy - vh / 2; const pad = 2.4;
  const inView = ([x, y]) => x > x0 + pad && x < x0 + vw - pad && y > y0 + pad && y < y0 + vh - pad;
  const pv = new Set((plan?.legs ?? []).map((l) => l.route.id));
  const ids = Object.keys(PLACES).filter((p) => inView(nodeXY(p)));
  const shown = new Set(ids);
  let o = STREETS + water(x0 - 2, y0 - 2, vw + 4, vh + 4, 3) + land({ grid: true, lit: s?.boros });
  let exits = ''; const out = new Set(); const ends = [];
  for (const r of ROUTES) {
    const ina = shown.has(r.a); const inb = shown.has(r.b);
    if (!ina && !inb) continue;
    if (info.$hidden?.has(r.id)) continue;
    const a = nodeXY(r.a); const b = nodeXY(r.b);
    if (ina && inb) { o += routeLine(r, a, b, { w: 0.3, known: knownBoth(s, r), plan: pv.has(r.id), shut: shutNow(s, r) }); continue; }
    // a way out of view: drawn to the edge, labelled with where it goes
    const inside = ina ? a : b; const to = ina ? r.b : r.a; const other = ina ? b : a;
    if (out.has(to) && !pv.has(r.id)) continue; // one way out per place
    out.add(to);
    const dx = other[0] - inside[0]; const dy = other[1] - inside[1];
    let k = 1;
    for (const [lim, d, base] of [[x0 + pad, dx, inside[0]], [x0 + vw - pad, dx, inside[0]], [y0 + pad, dy, inside[1]], [y0 + vh - pad, dy, inside[1]]]) { if (d) { const kk = (lim - base) / d; if (kk > 0 && kk < k) k = kk; } }
    const end = [inside[0] + dx * k, inside[1] + dy * k];
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const right = end[0] > cx; const lx = end[0] + (right ? -1.6 : 1.6);
    const near = ends.filter((e) => Math.hypot(e[0] - end[0], e[1] - end[1]) < 4).length; ends.push(end);
    const ly = end[1] + (end[1] > cy ? -1.4 - near * 1.5 : 2.4 + near * 1.5);
    exits += `<g class="map-exit${sel === to ? ' is-sel' : ''}" data-act="map-sel" data-id="${to}" role="button" tabindex="0" aria-label="${esc(`${t(`place.${to}`)} · ${t(`hood.${hoodOf(to)}`)}`)}">`
      + routeLine(r, inside, end, { w: 0.3, known: knownBoth(s, r), plan: pv.has(r.id), shut: shutNow(s, r) })
      + `<circle cx="${end[0]}" cy="${end[1]}" r="1.5" fill="#08111c" stroke="#9cc0dc" stroke-width=".25"/>`
      + `<path d="M-.5,-.8 L.6,0 L-.5,.8" fill="none" stroke="#efe6d6" stroke-width=".3" transform="translate(${end[0]} ${end[1]}) rotate(${ang})"/>`
      + `<text x="${lx}" y="${ly}" class="map-exit-label" text-anchor="${right ? 'end' : 'start'}">${esc(t(`hood.${hoodOf(to)}`))}</text></g>`;
  }
  o += exits;
  for (const id of ids) {
    const [x, y] = nodeXY(id); const i = info[id];
    const fill = i.here ? '#f2b55c' : i.home ? '#e6dccb' : i.visited ? '#9cc0dc' : '#41586f';
    const ring = i.visited || i.here ? '' : ' stroke-dasharray=".5 .4"';
    o += `<g class="map-node${sel === id ? ' is-sel' : ''}${i.visited || i.here ? '' : ' is-new'}" data-act="map-sel" data-id="${id}" tabindex="0" role="button" aria-label="${esc(t(`place.${id}`))}">`
      + `<circle cx="${x}" cy="${y}" r="3" fill="transparent"/>`
      + (sel === id ? `<circle cx="${x}" cy="${y}" r="2.1" fill="none" stroke="#fff" stroke-width=".3"/>` : '')
      + `<circle cx="${x}" cy="${y}" r="${i.here ? 1.25 : 1.05}" fill="${fill}" stroke="#08111c" stroke-width=".32"${ring}/>`
      + (i.home ? house(x, y - 2.5, 0.2, '#e6dccb') : i.oldHome ? house(x, y - 2.5, 0.16, '#5a6a7a') : '')
      + (i.birth ? star(x + 1.9, y - 1.9, 0.17) : '')
      + (i.pups ? Array.from({ length: Math.min(i.pups, 9) }, (_, k) => `<circle cx="${x - 1.6 + k * 0.42}" cy="${y + 1.9}" r=".24" fill="#f0a9ab"/>`).join('') : '')
      + (i.cache > 0 ? `<rect x="${x + 1.1}" y="${y + 0.7}" width=".7" height=".7" fill="#e2b84f" stroke="#08111c" stroke-width=".12"/>` : '')
      + (i.nestSpot && !i.home ? `<circle cx="${x - 1.4}" cy="${y - 1.3}" r=".36" fill="#e6dccb"/>` : '')
      // where the hand-played moments are: pizza at the subway stairs, the crack across the tracks
      + [MINI_SPOTS.N_SLICE[id] && '🍕', MINI_SPOTS.N_TRACKS[id] && '🚇'].filter(Boolean).map((e, k) => `<text x="${x + 1.5 + k * 2.4}" y="${y - 1.2}" class="map-fun">${e}</text>`).join('')
      + `<text x="${x}" y="${y + (i.pups ? 3.7 : 3.1)}" class="map-label${i.visited || i.here ? '' : ' is-dim'}" text-anchor="middle">${esc(t(`place.${id}`))}</text>`
      + '</g>';
  }
  // tonight's chances: a warm pulse on their place
  for (const c of (chances ?? []).filter((x) => x.until >= s.day && shown.has(x.place))) { const [x, y] = nodeXY(c.place); o += `<g class="pin" pointer-events="none"><circle cx="${x}" cy="${y}" r="3.4" class="pin-glow"/><circle cx="${x}" cy="${y}" r="1.5" class="pin-dot"/></g>`; }
  // the rat, walking the legs it really walked
  const here = s.rat.at.place;
  if (shown.has(here)) {
    const [x, y] = nodeXY(here);
    const pts = (walk ?? []).filter((p) => shown.has(p)).map(nodeXY);
    if (pts.length > 1 && !reduced) {
      const d = pts.map((p, k) => `${k ? 'L' : 'M'}${(p[0] - x).toFixed(2)},${(p[1] - y).toFixed(2)}`).join('');
      const dur = Math.min(2.4, 0.7 * (pts.length - 1));
      o += `<g transform="translate(${x} ${y})"><g>${ratMark(0.2, ' is-walking')}<animateMotion dur="${dur}s" path="${d}" fill="freeze"/></g></g>`;
    } else o += `<g transform="translate(${x} ${y - 0.1})">${ratMark(0.2)}</g>`;
  }
  return `<svg class="area-map" viewBox="${x0.toFixed(2)} ${y0.toFixed(2)} ${vw} ${vh}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(t(`hood.${hood}`))}">${o}</svg>`;
}

/** The ending review: the whole city, with this life's trail. */
export const lifeMap = (s) => cityMap(s, { trail: true });
