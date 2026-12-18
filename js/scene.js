/**
 * scene.js — The night as a place you can see and touch.
 *
 * The main screen of the night: the place where the rat is, drawn large (a painting from the
 * reference art where there is one, the drawn scene otherwise), with the rat in it and the things
 * the engine knows about the place laid out where they are:
 *   • the food lying about (a pile as big as spots.js says it is, of the kind it is),
 *   • water, bedding, the nest entrance with its stash and its pups,
 *   • the ways out to the neighbouring places, at the edges, with how long they take,
 *   • people about (feet and shadows, as many as the crowd for this part of the night),
 *   • the part of the night, the weather and the season as light, rain and snow.
 * Clicking a thing opens the two or three actions it allows; the same actions are in the bar
 * below, so the keyboard and the tests reach everything too. Nothing here changes the state:
 * every button goes through the engine (act), like before.
 */
import { PLACES, HOODS, routesFrom } from './data/places.js';
import { options, preview, LOCAL } from './engine.js';
import { chanceDef } from './chances.js';
import { scene as drawScene } from './art.js';
import { t, ageText } from './i18n.js';
import { noteText } from './hub.js';
import { builtNestSvg } from './mini.js';
import { ratFrames, ratImgs, furClass } from './photo.js';

const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const place = (p) => t(`place.${p}`);
const IMG = 'assets/pack/bg/';
const IMG_ASPECT = 16 / 9;

/**
 * Where things are in each painting (% of the painting: x across, y down). px: the part of the
 * painting at the centre of the frame. rat/food/water/bed: where they sit on the ground.
 */
const SPOT = {
  lm_shop: { img: 'I01', px: 40, rat: [40, 86], food: [56, 88], water: [72, 76], bed: [20, 90] },
  lm_alley: { img: 'alley', px: 30, rat: [34, 90], food: [24, 92], water: [48, 88], bed: [10, 88] },
  lm_site: { img: 'M01', px: 30, rat: [40, 90], food: [30, 93], water: [22, 90], bed: [12, 84] },
  lm_steps: { img: 'I02', px: 62, rat: [58, 84], food: [46, 90], water: [20, 82], bed: [70, 64] },
  lm_tunnel: { img: 'I02', px: 30, rat: [36, 86], food: [26, 92], water: [16, 82], bed: [82, 68] },
  lm_park: { img: 'M02', px: 40, rat: [42, 88], food: [30, 84], water: [62, 86], bed: [14, 84] },
  lm_mbe: { img: 'M03', px: 30, rat: [30, 88], food: [40, 92], water: [58, 90], bed: [10, 86] },
  mn_wh: { img: 'M04', px: 30, rat: [30, 90], food: [44, 92], water: [42, 83], bed: [12, 86] },
  mn_59: { img: 'Q01', px: 30, rat: [30, 90], food: [44, 92], water: [60, 88], bed: [16, 88] },
  mn_eh: { img: 'X01', px: 20, rat: [30, 90], food: [40, 92], water: [20, 86], bed: [10, 88] },
  mn_way1: { img: 'M01', px: 70, rat: [56, 90], food: [64, 92], water: [48, 88], bed: [72, 86] },
  mn_way2: { img: 'X04', px: 40, rat: [44, 92], food: [54, 92], water: [36, 94], bed: [26, 90] },
  bk_foot: { img: 'B01', px: 30, rat: [36, 88], food: [46, 92], water: [34, 82], bed: [10, 84] },
  bk_water: { img: 'B02', px: 40, rat: [44, 88], food: [34, 92], water: [70, 76], bed: [20, 84] },
  bk_high: { img: 'I04', px: 60, rat: [56, 72], food: [40, 84], water: [20, 62], bed: [72, 66] },
  bk_gp: { img: 'B04', px: 30, rat: [36, 90], food: [46, 92], water: [56, 86], bed: [12, 88] },
  q_dock: { img: 'Q02', px: 50, rat: [50, 92], food: [58, 94], water: [30, 94], bed: [52, 86] },
  q_wall: { img: 'Q04', px: 30, rat: [36, 90], food: [46, 92], water: [34, 86], bed: [12, 86] },
  q_nest: { img: 'Q02', px: 80, rat: [74, 92], food: [82, 94], water: [66, 94], bed: [90, 90] },
  q_plaza: { img: 'Q03', px: 60, rat: [60, 90], food: [70, 92], water: [42, 86], bed: [86, 82] },
  bx_foot: { img: 'X01', px: 40, rat: [36, 90], food: [46, 92], water: [20, 86], bed: [10, 88] },
  bx_garden: { img: 'X02', px: 40, rat: [40, 92], food: [55, 92], water: [70, 92], bed: [24, 92] },
  bx_yard: { img: 'X04', px: 50, rat: [50, 92], food: [60, 92], water: [40, 94], bed: [30, 90] },
  bx_nest: { img: 'X03', px: 20, rat: [30, 92], food: [44, 94], water: [60, 92], bed: [14, 88] },
  sg_term: { img: 'S01', px: 30, rat: [30, 90], food: [44, 92], water: [52, 86], bed: [14, 88] },
  sg_slope: { img: 'S03', px: 50, rat: [50, 92], food: [62, 92], water: [40, 94], bed: [74, 90] },
  sg_nest: { img: 'S04', px: 40, rat: [40, 90], food: [52, 92], water: [30, 92], bed: [20, 86] },
};
/** The same places in a storm: the nest with water in it, the red steps flooding (one camera position). */
const SPOT_WET = {
  lm_shop: { img: 'flooded_nest', px: 40, rat: [42, 70], food: [56, 72], water: [70, 86], bed: [30, 74] },
  lm_steps: { img: 'I03', px: 62, rat: [62, 60], food: [50, 66], water: [30, 88], bed: [70, 52] },
  lm_tunnel: { img: 'I03', px: 30, rat: [66, 62], food: [56, 66], water: [24, 86], bed: [84, 66] },
};
/** The drawn scenes (no painting yet): one layout for all, the ground across the bottom. */
const DRAWN = { rat: [46, 88], food: [36, 92], water: [58, 92], bed: [24, 91], nest: [70, 80] };

/* ------------------------------------------------------------------ geometry */
const frameAspect = (narrow) => (narrow ? 4 / 3 : 16 / 9);
/** A point on the painting → on the frame (the painting's height fills the frame; it is cropped left and right). */
function toFrame(xi, px, narrow) {
  const k = IMG_ASPECT / frameAspect(narrow); const ox = (k - 1) * px / 100;
  return ((xi / 100) * k - ox) * 100;
}
const pct = (v) => `${Math.max(-10, Math.min(110, v)).toFixed(2)}%`;

/** Which neighbouring places this one leads to, and on which side of the picture they are. */
function exitsOf(state) {
  const here = state.rat.at.place; const P = PLACES[here];
  const out = [];
  const seen = new Set();
  for (const { route, to } of routesFrom(here)) {
    if (seen.has(to) || PLACES[to].transit) continue;
    if (route.needs && !state.learned?.[route.needs]) continue;
    seen.add(to);
    const Q = PLACES[to];
    // direction: within a neighbourhood from the map positions, across from the neighbourhoods' places on the globe
    let dx; let dy;
    if (Q.hood === P.hood) { dx = Q.local[0] - P.local[0]; dy = Q.local[1] - P.local[1]; } else { const a = HOODS[P.hood].geo; const b = HOODS[Q.hood].geo; dx = (b[1] - a[1]) * 80; dy = -(b[0] - a[0]) * 100; }
    out.push({ to, route, side: Math.abs(dx) >= Math.abs(dy) * 0.7 ? (dx < 0 ? 'left' : 'right') : 'back' });
  }
  // spread exits on the same side
  for (const side of ['left', 'right', 'back']) out.filter((e) => e.side === side).forEach((e, i, arr) => { e.i = i; e.n = arr.length; });
  return out;
}

/* ------------------------------------------------------------------ the things in the place */
/** A pile of food as big as the place's food: grains, seeds, scraps… drawn, not described. */
function pileSvg(kind, food, cap, seedStr) {
  let h = 0; for (const ch of seedStr) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { h = (h * 1103515245 + 12345) >>> 0; return h / 4294967296; };
  const n = Math.max(0, Math.min(34, Math.round(food * 0.9)));
  const look = {
    rice: (x, y) => `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="1.3" fill="#f2ead6" transform="rotate(${Math.round(rnd() * 180)} ${x} ${y})"/>`,
    seeds: (x, y) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="1.4" fill="#2c2a26" stroke="#8c836f" stroke-width=".5" transform="rotate(${Math.round(rnd() * 180)} ${x} ${y})"/>`,
    produce: (x, y) => `<circle cx="${x}" cy="${y}" r="${2.4 + rnd() * 1.6}" fill="${rnd() < 0.5 ? '#e0822e' : '#8fae3c'}"/>`,
    garden: (x, y) => `<circle cx="${x}" cy="${y}" r="${2 + rnd() * 1.4}" fill="${rnd() < 0.4 ? '#c43d2e' : '#6d8f3a'}"/>`,
    picnic: (x, y) => `<rect x="${x - 3}" y="${y - 2}" width="${5 + rnd() * 3}" height="${3 + rnd() * 2}" rx="1" fill="#d7a75f" transform="rotate(${Math.round(rnd() * 60 - 30)} ${x} ${y})"/>`,
    scraps: (x, y) => `<path d="M${x - 3},${y} q2,-3 5,-1 q1,2 -1,3 z" fill="${rnd() < 0.5 ? '#b3743d' : '#d9b37a'}"/>`,
    crumbs: (x, y) => `<circle cx="${x}" cy="${y}" r="${1 + rnd() * 1.2}" fill="#d8c294"/>`,
  }[kind] ?? ((x, y) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#d8c294"/>`);
  let g = '';
  for (let i = 0; i < n; i += 1) {
    // a low mound: more in the middle, spilling out at the edges
    const a = rnd() * Math.PI * 2; const r = Math.sqrt(rnd()) * (10 + n * 0.5);
    const x = 50 + Math.cos(a) * r; const y = 30 + Math.sin(a) * r * 0.32 - (1 - r / (10 + n * 0.5)) * Math.min(8, n * 0.25);
    g += look(x, y);
  }
  return `<svg viewBox="0 0 100 40" class="pile-svg" aria-hidden="true"><ellipse cx="50" cy="32" rx="${12 + n * 0.6}" ry="3" fill="#000" opacity=".35"/>${g}</svg>`;
}
function bedSvg(kind, n) {
  const col = { leaves: ['#8a5a2b', '#a8743a', '#6e4a26'], paper: ['#d8d2c2', '#bdb6a4', '#e8e2d4'], cardboard: ['#b08a58', '#9a7646'], insulation: ['#e6c9a8', '#d9b38c'] }[kind] ?? ['#bbb'];
  let g = ''; const m = Math.max(1, Math.min(14, n * 1.4));
  for (let i = 0; i < m; i += 1) {
    const x = 30 + ((i * 37) % 40); const y = 28 - (i % 3) * 3 + ((i * 13) % 5);
    g += kind === 'leaves'
      ? `<path d="M${x},${y} q6,-6 12,0 q-6,5 -12,0 z" fill="${col[i % col.length]}" transform="rotate(${(i * 47) % 180 - 90} ${x + 6} ${y})"/>`
      : `<rect x="${x}" y="${y - 3}" width="${8 + (i % 3) * 2}" height="${5 + (i % 2) * 2}" fill="${col[i % col.length]}" transform="rotate(${(i * 29) % 70 - 35} ${x + 4} ${y})"/>`;
  }
  return `<svg viewBox="0 0 100 40" class="pile-svg" aria-hidden="true"><ellipse cx="52" cy="33" rx="26" ry="3" fill="#000" opacity=".3"/>${g}</svg>`;
}

/* ------------------------------------------------------------------ the scene */
/**
 * The night's main screen. mv.obj: the thing whose actions are open; mv.ex: the way out being
 * looked at (its preview); mv.ratX: where the rat was standing (kept across a re-draw).
 */
export function sceneView(state, mv, { reduced, narrow }) {
  const c = state.card; const here = state.rat.at.place; const P = PLACES[here];
  const o = options(state); const H = o.here; const sp = c.spot;
  // on a phone the frame is narrower: centre it on where the rat stands, so the rat and what is near it stay in view
  // in a storm the low places change: water in the nest, the red steps flooding (the same camera)
  const wetNow = (state.flags?.nestWet === state.day && here === state.homes[state.rat.homeId]?.place) || (['storm'].includes(c.weather) && ['lm_steps', 'lm_tunnel'].includes(here));
  const S0 = (wetNow && SPOT_WET[here]) || SPOT[here];
  const S = S0 && narrow ? { ...S0, px: Math.max(0, Math.min(100, ((S0.rat[0] / 100) * (IMG_ASPECT / frameAspect(true)) - 0.45) / (IMG_ASPECT / frameAspect(true) - 1) * 100)) } : S0;
  const home = state.rat.homeId && state.homes[state.rat.homeId];
  const atHomeNow = home && home.state === 'ok' && home.place === here && state.rat.at.spot !== 'temp';
  const nestScene = P.scene === 'nest' || (atHomeNow && !S);
  const X = (xi) => (S ? toFrame(xi, S.px, narrow) : xi);
  const pos = (pt) => (pt ? { x: X(pt[0]), y: pt[1] } : null);
  const spots = S ? { rat: pos(S.rat), food: pos(S.food), water: pos(S.water), bed: pos(S.bed) } : { rat: pos(DRAWN.rat), food: pos(DRAWN.food), water: pos(DRAWN.water), bed: pos(DRAWN.bed) };
  if (nestScene) spots.nest = pos(DRAWN.nest);

  // the background: the painting, or the drawn place (with its own layers for nests: pups, bedding, stash)
  const lit = state.family?.litters?.find((l) => l.kin === 'own' && ['nursing', 'weaned'].includes(l.state) && l.alive > 0 && (state.homes[l.homeId]?.place ?? l.place) === here);
  let back;
  if (S) back = `<img class="sc-bg" src="${IMG}${S.img}.webp" alt="" style="object-position:${S.px}% 50%" decoding="async">`;
  else {
    const ins = atHomeNow ? home.insulation : 30;
    back = drawScene({ scene: P.scene, variant: P.variant, time: 'night', season: c.season, weather: c.weather, place: here, hood: P.hood, reduced, empty: true, label: place(here),
      layers: nestScene ? { pups: lit ? Math.min(9, lit.alive) : 0, newborn: lit && state.day - lit.day < 14, bedding: ins >= 75 ? 'high' : ins >= 55 ? 'thick' : undefined, cache: atHomeNow && home.cache > 0 ? Math.min(3, Math.ceil(home.cache / 15)) : 0, ...(state.flags?.nestWet === state.day && atHomeNow ? { water: 2, rain: true } : {}) } : {} });
  }

  // the things in the place, as buttons (open their actions)
  const objs = [];
  const obj = (id, at, inner, label, cls = '') => objs.push(`<button type="button" class="sc-obj sc-${id}${mv.obj === id ? ' is-open' : ''}${cls}" data-act="sc-obj" data-id="${id}" style="left:${pct(at.x)};top:${pct(at.y)}" aria-label="${esc(label)}" aria-expanded="${mv.obj === id}">${inner}</button>`);
  if (sp && !nestScene && sp.food > 0) obj('food', spots.food, pileSvg(sp.kind, sp.food, sp.cap, here), t('sc.food', { kind: t(`kind.${sp.kind}`), n: sp.food }), ` lvl-${sp.level}`);
  if (sp?.water && spots.water) obj('water', spots.water, '<i class="puddle"></i>', t('hub.water'));
  if (sp?.bedKind && sp.bedding > 0 && spots.bed && !nestScene) obj('bed', spots.bed, bedSvg(sp.bedKind, sp.bedding), t('hub.bedding', { kind: t(`bed.${sp.bedKind}`), n: sp.bedding }));
  if (nestScene && atHomeNow) obj('nest', spots.nest, '<i class="nest-mark"></i>', t('sc.nest'));
  // the nest the player built by hand, with the pups living in it
  const built = atHomeNow && home.layout?.length ? `<div class="sc-built" style="left:${(spots.nest ?? pos(DRAWN.nest)).x}%;top:${(spots.nest ?? pos(DRAWN.nest)).y}%" title="${esc(t('sc.built'))}">${builtNestSvg(home.layout, lit ? lit.alive : 0)}</div>` : '';

  // the rat (also a button: sniff, wait, rest)
  const r = state.rat; const stage = c.stage ?? 'adult';
  const ratX = mv.ratX != null && mv.ratAt === here ? mv.ratX : spots.rat.x;
  const look = [
    `st-${stage}`, r.food < 30 ? 'is-thin' : '', r.energy < 25 ? 'is-tired' : '', state.rat.injuries?.some((i) => i.state !== 'healed') ? 'is-limp' : '',
    r.wet > 0 || ['rain', 'storm'].includes(c.weather) ? 'is-wet' : '', r.carried > 0 ? 'has-food' : '', (r.bedding ?? 0) > 0 ? 'has-bed' : '',
    mv.enter ? `enter-${mv.enter}` : '',
  ].filter(Boolean).join(' ');
  const w = { newborn: 10, nestling: 11, weanling: 13, young: 17, adult: 21, old: 21 }[stage] ?? 21;
  const card = state.card ?? {};
  const ratBtn = `<button type="button" class="sc-rat ${furClass(card.rat)} ${look}${mv.obj === 'rat' ? ' is-open' : ''}" data-act="sc-obj" data-id="rat" style="left:${pct(ratX)};top:${pct(spots.rat.y)};width:${w}%" aria-label="${esc(t('sc.rat'))}" aria-expanded="${mv.obj === 'rat'}"><span class="sr-body"><i class="sr-shadow"></i>${ratImgs(ratFrames(card.rat ?? { stage }, mv.enter ? 'walk' : r.injuries?.some((i) => i.state !== 'healed') ? 'limp' : 'stand'))}<i class="sr-mouth"></i></span></button>`;

  // ways out, at the edges
  const exits = exitsOf(state).map((e) => {
    const pv = preview(state, e.to);
    const [lo, span] = narrow ? [14, 64] : [26, 50];
    const style = e.side === 'back' ? `left:${pct(30 + (e.i + 0.5) * (40 / e.n))};top:6%` : `${e.side}:1.2%;top:${pct(lo + (e.i + 0.5) * (span / e.n))}`;
    const closed = pv.why === 'closed' || pv.blocked && !pv.detour;
    const arrow = { left: '←', right: '→', back: '↑' }[e.side];
    const sub = pv.ok ? (pv.nights > 1 ? t('pv.nights', { n: pv.nights }) : t('sc.parts', { n: pv.steps })) : t(`why.${pv.why}`);
    const mode = e.route.bridge ? t(`bridge.${e.route.bridge}`) : e.route.mode === 'ferry' ? t('bridge.ferry') : '';
    return `<button type="button" class="sc-exit side-${e.side}${pv.ok ? '' : ' is-off'}${closed ? ' is-closed' : ''}${mv.ex === e.to ? ' is-open' : ''}" data-act="sc-exit" data-id="${esc(e.to)}" style="${style}"><b>${e.side === 'right' ? '' : `${arrow} `}${esc(place(e.to))}${e.side === 'right' ? ` ${arrow}` : ''}</b><small>${esc(mode ? `${mode} · ${sub}` : sub)}</small></button>`;
  }).join('');

  // the menu of the open thing
  const menu = mv.obj ? objMenu(state, mv.obj, o, sp, mv.obj === 'rat' ? { x: ratX, y: spots.rat.y } : spots[mv.obj] ?? spots.rat) : '';
  const exitPop = mv.ex ? exitMenu(state, mv.ex) : '';

  // light, weather, season, people
  const slot = c.slotName ?? 'dusk';
  const wx = c.weather ?? 'clear';
  const snow = c.season === 'winter' && ['cold', 'snow'].includes(wx) ? '<i class="sc-snow"></i><i class="sc-snowground"></i>' : '';
  const rain = ['rain', 'storm'].includes(wx) && !['lm_tunnel'].includes(here) && !nestScene ? `<i class="sc-rain${wx === 'storm' ? ' is-storm' : ''}"></i><i class="sc-wetground"></i>` : '';
  const crowd = nestScene ? 0 : sp?.crowd >= 0.6 ? 3 : sp?.crowd >= 0.35 ? 2 : sp?.crowd >= 0.2 ? 1 : 0;
  // people about: a shoe and its shadow crossing the foreground, as many as the crowd at this part of the night
  const SHOE = '<svg viewBox="0 0 400 260" aria-hidden="true"><ellipse cx="210" cy="250" rx="190" ry="10" fill="#000" opacity=".45"/><path d="M24,206 C22,176 52,160 104,152 C140,146 172,136 196,112 L214,36 L318,24 L376,32 L384,206 Z" fill="#0d1117"/><path d="M196,112 C172,136 140,146 104,152" stroke="#2a313b" stroke-width="5" fill="none"/><path d="M20,204 L388,204 L388,226 C388,240 378,246 360,246 L52,246 C32,246 20,236 20,222 Z" fill="#454c57"/><path d="M200,124 l40,-10 M208,104 l40,-10 M216,84 l40,-10" stroke="#39414c" stroke-width="6" stroke-linecap="round"/><path d="M214,36 L318,24 L376,32" stroke="rgba(255,220,170,.25)" stroke-width="4" fill="none"/></svg>';
  const feet = Array.from({ length: crowd }, (_, i) => `<i class="sc-feet f${i}" style="animation-delay:${(i * 2.3).toFixed(1)}s">${SHOE}</i>`).join('');
  // the last thing found by sniffing, shown where the rat is
  const lastFind = (c.notes ?? []).map((n) => n.k).find((k) => k.startsWith('find.'));
  const found = lastFind ? `<span class="sc-found" style="left:${pct(Math.min(78, ratX + 4))};top:${pct(spots.rat.y - 30)}"><i>!</i>${esc(t(`fs.${lastFind.split('.').pop()}`))}</span>` : '';
  const sweeper = !nestScene && slot === 'dawn' && S ? '<i class="sc-sweeper"></i>' : '';
  const chanceHere = (o.chances ?? []).find((x) => x.here && x.ok);
  const spark = chanceHere ? `<button type="button" class="sc-chance" data-act="chance" data-id="${esc(chanceHere.id)}" style="${narrow ? 'left:3%;top:4%' : `left:${pct(Math.min(66, ratX + 14))};top:${pct(spots.rat.y - 24)}`}"><i class="sc-ring" aria-hidden="true">!</i><span>${esc(t(`${chanceHere.id}.teaser`))}</span><small>${esc(t('g.tapToSee'))}</small></button>` : '';

  const fg = S?.fg ? `<i class="sc-fg" style="background-image:url(${IMG}${S.img}.jpg);background-position:${S.px}% 50%;clip-path:inset(${S.fg[1]}% ${(100 - X(S.fg[2])).toFixed(2)}% ${100 - S.fg[3]}% ${X(S.fg[0]).toFixed(2)}%)"></i>` : '';
  return `<div class="sc-stage${narrow ? ' is-narrow' : ''}${reduced ? ' is-still' : ''} t-${slot} wx-${wx} ssn-${c.season}${nestScene ? ' is-nest' : ''}${S ? ' is-painted' : ''}" data-place="${esc(here)}">
    <div class="sc-world">${back}${built}${objs.join('')}${ratBtn}${feet}${sweeper}${fg}${rain}${snow}<i class="sc-light"></i></div>
    ${exits}${spark}${found}${menu}${exitPop}
    <p class="sc-where"><b>${esc(place(here))}</b>${home && home.place === here ? ` · ${esc(t('map.home'))}` : ''}</p>
  </div>`;
}

/** The two or three actions a thing allows, next to it. */
function objMenu(state, id, o, sp, at) {
  const H = o.here;
  const b = (a, label, opt, sub) => {
    const ok = opt?.ok !== false; const why = !ok && opt?.why && opt.why !== 'none' ? t(`why.${opt.why}`) : '';
    return `<button type="button" class="sc-act${ok ? '' : ' is-off'}" data-act="do" data-k="here" data-a="${a}"${ok ? '' : ' aria-disabled="true"'}><span>${esc(label)}</span><small>${esc(why || sub || '')}</small></button>`;
  };
  const k = (key, label, opt, sub) => {
    const ok = opt?.ok !== false; const why = !ok && opt?.why && opt.why !== 'none' ? t(`why.${opt.why}`) : '';
    return `<button type="button" class="sc-act${ok ? '' : ' is-off'}" data-act="do" data-k="${key}"${ok ? '' : ' aria-disabled="true"'}><span>${esc(label)}</span><small>${esc(why || sub || '')}</small></button>`;
  };
  let items = '';
  let title = '';
  if (id === 'food') { title = t('sc.food', { kind: t(`kind.${sp.kind}`), n: sp.food }); items = b('eat', t('here.a.eat'), H.eat, H.eat.ok ? t('here.s.eat', { n: H.eat.n }) : '') + (H.carry.why === 'isHome' ? '' : b('carry', t('here.a.carry'), H.carry, H.carry.ok ? t('here.s.carry', { n: H.carry.n }) : '')); }
  else if (id === 'water') { title = t('hub.water'); items = b('drink', t('here.a.drink'), H.drink, H.drink.ok ? t('here.s.drink', { n: H.drink.n }) : ''); }
  else if (id === 'bed') { title = t('hub.bedding', { kind: t(`bed.${sp.bedKind}`), n: sp.bedding }); items = b('bedding', t('here.a.bedding'), H.bedding, H.bedding.ok ? t('here.s.bedding', { n: H.bedding.n }) : ''); }
  else if (id === 'nest') {
    title = t('sc.nest');
    items = b('build', t('here.a.build'), H.build, H.build.ok ? t('here.s.build') : '') + b('stash', t('here.a.stash'), H.stash, H.stash.ok ? t('here.s.stash', { n: H.stash.n }) : '') + b('line', t('here.a.line'), H.line, H.line.ok ? t('here.s.line') : '') + b('rest', t('here.a.rest'), H.rest, H.rest.ok ? t('here.s.rest', { n: H.rest.n }) : '')
      + k('skip', t('act.skip'), o.skip, o.skip.ok ? t('act.skipNote') : '');
  } else {
    title = t('sc.rat');
    const way = H.sniff.find && ['gap', 'sideGap', 'stepsWay', 'seam', 'light', 'ways'].includes(H.sniff.find);
    items = b('sniff', t(way ? 'here.a.sniffWay' : 'here.a.sniff'), H.sniff, H.sniff.ok ? t('here.s.sniff') : '')
      + b('wait', H.wait.for ? t(`here.a.waitFor.${H.wait.for}`) : t('here.a.wait'), H.wait, H.wait.ok ? t('here.s.wait') : '')
      + b('rest', t('sc.groom'), H.rest, H.rest.ok ? t('here.s.rest', { n: H.rest.n }) : '')
      // grown up, and other rats here: look for a mate (the engine's own action)
      + (o.mate?.ok ? `<button type="button" class="sc-act" data-act="do" data-k="mate"><span>${esc(t('act.mateFind'))}</span><small>${esc(t('act.mateNote'))}</small></button>` : '');
  }
  const left = at.x > 60;
  return `<div class="sc-menu${left ? ' to-left' : ''}" role="group" aria-label="${esc(title)}" style="${left ? `right:${pct(100 - at.x + 2)}` : `left:${pct(at.x + 2)}`};top:${pct(Math.max(8, at.y - 40))}"><p>${esc(title)}</p>${items}<button type="button" class="sc-close" data-act="sc-obj" data-id="${esc(id)}" aria-label="${esc(t('act.cancel'))}">×</button></div>`;
}

/** Looking at a way out: how long, when you would arrive, how exposed, and Go. */
function exitMenu(state, to) {
  const pv = preview(state, to);
  const ch = (state.chances ?? []).find((x) => x.place === to && x.until >= state.day);
  const late = ch && pv.arrive && pv.arrive.day > ch.until;
  const rows = [];
  if (pv.ok) {
    rows.push(pv.nights > 1 ? t('pv.nights', { n: pv.nights }) : t('pv.tonight', { n: pv.steps, left: pv.left }));
    if (pv.arrive) rows.push(`${t('pv.arrive')}: ${t('pv.arriveAt', { when: pv.arrive.day === state.day ? t('pv.when.0') : pv.arrive.day === state.day + 1 ? t('pv.when.1') : t('pv.when.n', { n: pv.arrive.day - state.day }), slot: t(`slot.${pv.arrive.name}`) })}`);
    rows.push(`${t('pv.exposure')}: ${t(`pv.exp.${pv.exposure < 0.25 ? 0 : pv.exposure < 0.6 ? 1 : 2}`)}`);
    if (pv.pups) rows.push(t('pv.pups', { n: pv.pups.n, place: place(pv.pups.at), r: pv.pups.roundTrip }));
    if (pv.blocked) rows.push(t('pv.blocked', { from: place(pv.blocked.from), to: place(pv.blocked.to), why: t(`why.${pv.blocked.why}`) }));
  } else rows.push(t(`why.${pv.why}`));
  if (ch && !late) rows.unshift(t(`${ch.id}.teaser`));
  if (late) rows.push(t('why.tooLate'));
  const go = pv.ok ? (ch && !late ? `<button type="button" class="sc-act is-main" data-act="chance" data-id="${esc(ch.id)}"><span>${esc(t('act.goChance'))}</span></button>` : `<button type="button" class="sc-act is-main" data-act="go" data-id="${esc(to)}"><span>${esc(t('act.go'))}</span></button>`) : '';
  return `<div class="sc-menu sc-exitmenu" role="group" aria-label="${esc(t('hub.goTitle', { place: place(to) }))}"><p>${esc(t('hub.goTitle', { place: place(to) }))}</p><ul>${rows.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${go}<button type="button" class="sc-close" data-act="sc-exit" data-id="${esc(to)}" aria-label="${esc(t('act.cancel'))}">×</button></div>`;
}

/* ------------------------------------------------------------------ the bars above and below */
const VITALS = [
  ['food', '<path d="M4 14c0-5 4-9 8-9s8 4 8 9v4H4z" fill="currentColor"/>'],
  ['water', '<path d="M12 3c4 5 7 8.5 7 12a7 7 0 0 1-14 0c0-3.5 3-7 7-12z" fill="currentColor"/>'],
  ['energy', '<path d="M13 2 5 14h6l-1 8 8-12h-6z" fill="currentColor"/>'],
  ['health', '<path d="M12 20s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 5.8-8 11-8 11z" fill="currentColor"/>'],
];
/** Food, water, energy, health: always in view; a change since the last action floats beside the bar. */
export function vitalsBar(state, delta) {
  const r = state.rat;
  return `<div class="vitals" role="group" aria-label="${esc(t('rat.body'))}">${VITALS.map(([k, icon]) => {
    const v = Math.round(r[k]); const d = delta?.[k] ?? 0;
    const lvl = v < 25 ? 'is-low' : v < 50 ? 'is-mid' : '';
    return `<div class="vital v-${k} ${lvl}" title="${esc(t(`rat.${k}`))}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span class="v-name">${esc(t(`rat.${k}`))}</span><span class="v-track" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${esc(t(`rat.${k}`))}"><i style="width:${v}%"></i></span><b>${v}</b>${d ? `<em class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</em>` : ''}</div>`;
  }).join('')}</div>`;
}

/** Under the picture: the latest thing that happened, and every action as a button. */
export function sceneBar(state, o) {
  const c = state.card; const H = o.here;
  const notes = (c.notes ?? []).map(noteText).filter(Boolean);
  const b = (a, label, opt, sub = '') => `<button type="button" class="chip-act${opt?.ok === false ? ' is-off' : ''}" data-act="do" data-k="here" data-a="${a}"${opt?.ok === false ? ' aria-disabled="true"' : ''} title="${esc(opt?.ok === false && opt.why ? t(`why.${opt.why}`) : sub)}">${esc(label)}</button>`;
  const homeNow = H.line.why !== 'notHome';
  // only what matters now: no "drink" when not thirsty, no "eat" when full, nothing that cannot be done here
  const r = state.rat; const need = (opt) => opt?.ok;
  const chips = [
    r.food < 85 && need(H.eat) ? b('eat', t('here.a.eat'), H.eat) : '',
    homeNow ? (r.food < 85 && need(H.stash) ? b('stash', t('here.a.stash'), H.stash) : '') : need(H.carry) ? b('carry', t('here.a.carry'), H.carry) : '',
    r.water < 70 && need(H.drink) ? b('drink', t('here.a.drink'), H.drink) : '',
    need(H.sniff) ? b('sniff', t('here.a.sniff'), H.sniff) : '', need(H.wait) ? b('wait', H.wait.for ? t(`here.a.waitFor.${H.wait.for}`) : t('here.a.wait'), H.wait) : '',
    homeNow ? (need(H.line) ? b('line', t('here.a.line'), H.line) : '') : need(H.bedding) ? b('bedding', t('here.a.bedding'), H.bedding) : '',
    homeNow && need(H.build) ? b('build', t('here.a.build'), H.build) : '',
    r.energy < 60 && need(H.rest) ? b('rest', t('sc.groom'), H.rest) : '',
  ].join('');
  return { notes, chips };
}
