/**
 * photo.js — Every picture in the game, from the students' art pack (assets/pack/).
 *
 *   • 27 backgrounds, one or more per place, all from a rat's eye height (16:9). Each place has its
 *     own VIEW of one of them (a framing: zoom, focus, where the rat stands). The red steps use one
 *     camera position dry (I02) and flooding (I03), so the water is the only difference.
 *   • The rat is a sprite for its stage of life (pink newborn, furred pup, weanling, adult, pregnant,
 *     old) and for what it is doing: two frames for walking and running, one for sniffing, crouching,
 *     resting, climbing, carrying a pup. Each life's rat has its own fur tone (marks.fur).
 *   • Props come and go with the story: the food the place has (rice, scraps, seeds, the duck tray),
 *     the bin, the lid, the bait box, the boot, the car, the shutter, the train, the ferry, the hawk.
 *   • The cat has its own sequence: it walks in and stands by the tray; then it looks away, or turns
 *     and leaves (and only then does the rat go to the tray), or it crouches and springs.
 * Everything that moves is CSS: "reduce motion" shows the last frame, which is always the outcome.
 */
import { PLACES } from './data/places.js';

const PACK = 'assets/pack/';
const BG = `${PACK}bg/`; const CH = `${PACK}char/`; const PR = `${PACK}prop/`;
/** The frame is 16:9, like the backgrounds: z = 1 shows a background whole. */
const FRAME = 16 / 9;
const BG_ASPECT = 16 / 9;

/**
 * One framing per place: background, zoom, focus (% of the picture), where the rat stands (% of the
 * frame from the left and from the bottom), and a few props that belong to the place.
 */
const VIEWS = {
  lm_shop: { img: 'I01', z: 1, cx: 50, cy: 50, rx: 30, ry: 9 },
  lm_alley: { img: 'alley', z: 1, cx: 50, cy: 50, rx: 26, ry: 14 },
  lm_site: { img: 'M01', z: 1.25, cx: 35, cy: 70, rx: 34, ry: 9, props: ['barrier'] },
  lm_steps: { img: 'I02', z: 1.45, cx: 64, cy: 50, rx: 44, ry: 18 },
  lm_tunnel: { img: 'I02', z: 1, cx: 50, cy: 50, rx: 30, ry: 10 },
  lm_park: { img: 'M02', z: 1, cx: 50, cy: 50, rx: 38, ry: 9 },
  lm_mbe: { img: 'M03', z: 1, cx: 50, cy: 50, rx: 26, ry: 10 },
  mn_wh: { img: 'M04', z: 1, cx: 50, cy: 50, rx: 30, ry: 12 },
  mn_59: { img: 'Q01', z: 1, cx: 50, cy: 50, rx: 32, ry: 8 },
  mn_eh: { img: 'X01', z: 1.25, cx: 20, cy: 60, rx: 30, ry: 10 },
  mn_way1: { img: 'M01', z: 1.2, cx: 75, cy: 65, rx: 40, ry: 9 },
  mn_way2: { img: 'X04', z: 1.2, cx: 30, cy: 65, rx: 40, ry: 9 },
  bk_foot: { img: 'B01', z: 1, cx: 50, cy: 50, rx: 30, ry: 9 },
  bk_water: { img: 'B02', z: 1, cx: 50, cy: 50, rx: 38, ry: 10 },
  bk_high: { img: 'I04', z: 1, cx: 50, cy: 50, rx: 46, ry: 22 },
  bk_gp: { img: 'B04', z: 1, cx: 50, cy: 50, rx: 30, ry: 10 },
  q_dock: { img: 'Q02', z: 1, cx: 50, cy: 50, rx: 46, ry: 8, props: ['crate'] },
  q_wall: { img: 'Q04', z: 1, cx: 50, cy: 50, rx: 30, ry: 9 },
  q_nest: { img: 'Q02', z: 1.5, cx: 82, cy: 82, rx: 40, ry: 10 },
  q_plaza: { img: 'Q03', z: 1, cx: 50, cy: 50, rx: 56, ry: 9 },
  bx_foot: { img: 'X01', z: 1, cx: 50, cy: 50, rx: 40, ry: 10 },
  bx_garden: { img: 'X02', z: 1, cx: 50, cy: 50, rx: 40, ry: 10 },
  bx_yard: { img: 'X04', z: 1, cx: 50, cy: 50, rx: 48, ry: 9, props: ['crate'] },
  bx_nest: { img: 'X03', z: 1.3, cx: 18, cy: 78, rx: 30, ry: 10 },
  sg_term: { img: 'S01', z: 1, cx: 50, cy: 50, rx: 30, ry: 12 },
  sg_slope: { img: 'S03', z: 1, cx: 50, cy: 50, rx: 52, ry: 10 },
  sg_nest: { img: 'S04', z: 1, cx: 50, cy: 50, rx: 40, ry: 12 },
};
/** Special views for special moments. */
const MOMENT = {
  lid: { img: 'alley', z: 1.15, cx: 70, cy: 60, rx: 34, ry: 12 },
  flood: { img: 'I03', z: 1, cx: 50, cy: 50, rx: 30, ry: 22 },
  stepsFlood: { img: 'I03', z: 1.45, cx: 64, cy: 50, rx: 44, ry: 18 },
  nestFlood: { img: 'flooded_nest', z: 1, cx: 50, cy: 50, rx: 38, ry: 26 },
  nest: { img: 'I01', z: 1, cx: 50, cy: 50, rx: 30, ry: 9 },
  ferry: { img: 'S01', z: 1, cx: 50, cy: 50, rx: 24, ry: 12 },
  bridge: { img: 'B01', z: 1.1, cx: 50, cy: 45, rx: 28, ry: 9 },
  subway: { img: 'tile_tunnel', z: 1, cx: 50, cy: 50, rx: 26, ry: 12 },
  dumbo: { img: 'B03', z: 1, cx: 50, cy: 50, rx: 30, ry: 10 },
  stgeorge: { img: 'S02', z: 1, cx: 50, cy: 50, rx: 30, ry: 6 },
};
export const viewOf = (place) => VIEWS[place] ?? null;

/** Which picture fits this card (or a place page), if any. */
export function photoFor(card) {
  const ev = card.ev ?? ''; const scene = card.art?.scene; const place = card.place; const L = card.art?.layers ?? {};
  const old = card.stage === 'old' || card.rat?.stage === 'old';
  // the life moments: the nest under the shop, with the litter (sprites), and old age where the rat lives
  // the nest under the Chinatown shop has its own picture; other boroughs' nests use their place's view
  const nestView = VIEWS[place] && PLACES[place]?.hood !== 'lm' ? { view: VIEWS[place], key: place } : { view: MOMENT.nest, key: 'nest' };
  if (['S_BIRTH', 'S_SHUTTER', 'S_CUE'].includes(ev)) return { ...nestView, life: 'birth' };
  if (ev === 'D01') return { ...nestView, life: 'firstlook' };
  if (['D05', 'D05P'].includes(ev) || (scene === 'nest' && L.pups && !L.water)) return { ...nestView, life: 'nursing' };
  if (['D10', 'D11'].includes(ev) || (card.type === 'end-title' && old)) return { view: VIEWS[place] ?? MOMENT.nest, key: VIEWS[place] ? place : 'nest', life: 'old' };
  if (ev === 'A03' || L.lockedLid) return { view: MOMENT.lid, key: 'lid' };
  if (scene === 'nest' && (L.water ?? 0) >= 1) return { view: MOMENT.nestFlood, key: 'nestFlood' };
  if (['B06', 'D06'].includes(ev) && scene !== 'steps') return { view: MOMENT.flood, key: 'flood' };
  // the red steps from one camera position, dry or flooding: the water is the only difference
  if (scene === 'steps' || (place === 'lm_steps' && !ev)) return (L.water ?? 0) >= 2 ? { view: MOMENT.stepsFlood, key: 'lm_steps' } : { view: VIEWS.lm_steps, key: 'lm_steps' };
  if (ev === 'K_FERRY') return { view: MOMENT.ferry, key: 'ferry' };
  if (ev === 'K_BRIDGE') return { view: MOMENT.bridge, key: 'bridge' };
  if (ev === 'B10' || L.train || L.tracks || scene === 'platform' || (scene === 'tunnel' && L.lightAhead && place !== 'lm_tunnel')) return { view: MOMENT.subway, key: 'subway' };
  if (ev === 'K_DUMBO') return { view: MOMENT.dumbo, key: 'dumbo' };
  if (scene === 'nest' && VIEWS[place]?.img !== 'I01' && PLACES[place]?.nestable) return { view: VIEWS[place], key: place };
  if (scene === 'nest') return { view: MOMENT.nest, key: 'nest' };
  if (VIEWS[place]) return { view: VIEWS[place], key: place };
  return null;
}

/* ------------------------------------------------------------------ the rat */
/** The rat's motion for a pose (event cards). */
const POSE = {
  stand: 'walk', look: 'walk', peek: 'peek', sniff: 'sniff', eat: 'eat', drag: 'drag', carry: 'carry', carryfood: 'carryfood', run: 'flee',
  limp: 'limp', curl: 'rest', shiver: 'shiver', crouch: 'crouch', hidden: 'hidden', rest: 'rest', climb: 'climb', swim: 'swim', none: null,
};
/** The rat's motion for a place action (place pages). */
const ACT = {
  eat: 'eat', stash: 'eat', carry: 'carryfood', drink: 'drink', sniff: 'sniff', wait: 'wait', bedding: 'drag', rest: 'rest', line: 'drag',
  cover: 'crouch', shelter: 'hidden', arrive: 'walk', chance: 'walk', settle: 'rest', search: 'sniff',
};
/**
 * The sprite frames for this rat doing this: [frame] or [frameA, frameB] (a two-step cycle).
 * Stage first (a newborn cannot run), then motion.
 */
export function ratFrames(rat = {}, motion = 'walk') {
  const st = rat.stage ?? 'adult';
  if (st === 'newborn') return ['newborn'];
  if (st === 'nestling') return [motion === 'rest' ? 'eyes_closed' : 'eyes_open'];
  if (st === 'weanling') return [['flee', 'run', 'swim'].includes(motion) ? 'weaned_run' : motion === 'rest' ? 'eyes_closed' : 'weaned_step'];
  if (motion === 'rest') return ['rat_rest'];
  if (['hidden', 'crouch', 'shiver', 'swim'].includes(motion)) return ['rat_low'];
  if (st === 'old') return [motion === 'climb' ? 'rat_climb' : 'elder'];
  if (motion === 'totray') return ['rat_step_a', 'rat_step_b', 'rat_sniff'];
  if (motion === 'dashfed') return ['rat_run_a', 'rat_run_b', 'rat_sniff'];
  if (['tohole', 'slink'].includes(motion)) return ['rat_low'];
  if (['bolt', 'balk', 'dashout'].includes(motion)) return ['rat_run_a', 'rat_run_b'];
  if (motion === 'limphole') return ['rat_step_a', 'rat_step_b'];
  if (motion === 'stayup') return ['rat_low', 'rat_alert'];
  if (motion === 'carry') return ['mother_carry'];
  if (rat.pregnant && ['walk', 'wait', 'peek', 'limp'].includes(motion)) return ['expecting'];
  if (['flee', 'run'].includes(motion)) return ['rat_run_a', 'rat_run_b'];
  if (['sniff', 'eat', 'drink'].includes(motion)) return ['rat_sniff'];
  if (['peek', 'wait'].includes(motion)) return ['rat_alert'];
  if (motion === 'climb') return ['rat_climb'];
  return ['rat_step_a', 'rat_step_b'];
}
/** The frames as images: the second one swaps with the first while the rat moves. */
export function ratImgs(frames) {
  return frames.map((f, i) => `<img class="f${i + 1}${frames.length > 1 ? ' has2' : ''}" src="${CH}${f}.webp" alt="" decoding="async">`).join('');
}
/** Each life's own fur: three tones from the same painting. */
export const furClass = (rat) => `fur-${rat?.marks?.fur ?? 0}`;

/* ------------------------------------------------------------------ props */
/** Props from a card's layers. */
function propsOf(L, card) {
  const p = new Set();
  const has = (...k) => k.some((x) => L[x]);
  if (has('crumbs', 'rice', 'scraps', 'crust', 'pizza', 'picnic', 'takeout', 'food')) p.add('crumbs');
  if (has('bags', 'bins')) p.add('bin');
  if (has('others', 'stranger', 'young', 'siblings')) p.add('other');
  if (has('rival')) p.add('rival');
  if (has('white')) p.add('white');
  if (has('gang')) p.add('gang');
  if (has('can')) p.add('can');
  if (has('cat')) p.add('cat');
  if (has('dog')) p.add('dog');
  if (has('hawk')) p.add('hawk');
  if (has('shoes', 'people', 'broom')) p.add('feet');
  if (has('trap')) p.add('trap');
  if (has('bait')) p.add('bait');
  if (has('headlights', 'cars', 'truck')) p.add('cars');
  if (has('shutter')) p.add('shutter');
  if (has('boat')) p.add('boat');
  if (has('train', 'tracks')) p.add('train');
  if (has('bedding', 'leavesBlowing')) p.add('leaves');
  if (has('cache')) p.add('stash');
  if (has('chipped')) p.add('brick');
  if (has('pups', 'newborn')) p.add('pups');
  if (has('drip', 'puddle')) p.add('drip');
  if (has('fence', 'plywood', 'cement')) p.add('barrier');
  if (has('entranceLight', 'doorLight', 'dockLight', 'exitLight', 'lightBeam', 'lightAhead', 'doorOpen', 'doorAjar')) p.add('light');
  if (has('dawn')) p.add('dawn');
  if (has('snow', 'entranceSnow')) p.add('snow');
  return p;
}
/** What food looks like here: the rice and the duck tray in Chinatown, seeds in the park, fish on the water. */
function foodOf(card) {
  const P = PLACES[card.place] ?? {};
  if (/FISH/.test(card.ev ?? '')) return 'scraps';
  if (/MAHJONG|SEED/.test(card.ev ?? '')) return 'seeds';
  if (card.place === 'lm_park' || P.hood === 'sg' && card.place === 'sg_slope') return 'seeds';
  if (['bk_water', 'q_dock', 'mn_wh', 'sg_term', 'bk_gp'].includes(card.place)) return 'scraps';
  return 'rice';
}
const img = (name, cls, style, dir = PR) => `<img class="${cls}" src="${dir}${name}.webp" alt="" decoding="async" style="${style}">`;

const SIZE = { newborn: 9, nestling: 10, weanling: 13, young: 16, adult: 20, old: 20 };
const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const pct = (v) => `${(+v).toFixed(2)}%`;

/** Where the background sits in the 16:9 frame for a view (all %). */
function stageBox(v) {
  const W = (BG_ASPECT / FRAME) * v.z * 100; const H = v.z * 100;
  const left = Math.min(0, Math.max(100 - W, 50 - (v.cx * W) / 100));
  const top = Math.min(0, Math.max(100 - H, 50 - (v.cy * H) / 100));
  return { W, H, left, top, css: `left:${pct(left)};top:${pct(top)};width:${pct(W)};height:${pct(H)}` };
}

/**
 * The cat scenes, keyed to what really happened on the card (its result line). The last frame of
 * each mode is its outcome, so with motion reduced the picture still says what happened.
 *   N_DUCK (the roast-duck tray by the kitchen door): the cat walks in and stands by the tray; the
 *     dark gap under the step is where a rat can get to.
 *     wait_win  — the cat turns round and walks off; only then does the rat go to the tray and lick it
 *     wait_miss — dawn: the cat is gone and so is the tray
 *     dash_win  — the rat dashes in and gets a mouthful while the cat stands there
 *     dash_lose — the cat leaps across; the rat turns back to the gap; the tray untouched
 *     dash_die  — the cat leaps onto the rat
 *     leave_win — the rat slips back into the gap; the cat and the full tray stay
 *   C01 (a cat by the only way out): it walks in and sits; then it looks away (the rat slips into the
 *     gap), turns and leaves (the rat waits, then stands), or crouches and springs (the rat bolts).
 */
const HOLE = { x: 7, y: 29 };
function catPlan(card, L, rx, ry, w) {
  const k = card.line?.k ?? ''; const duck = card.ev === 'N_DUCK'; const res = card.type === 'result';
  let mode; let rat;
  if (!res) { mode = 'watch'; rat = 'wait'; }
  else if (duck) {
    if (/wait_win$/.test(k)) { mode = 'leave'; rat = 'totray'; }
    else if (/wait_miss$/.test(k)) { mode = 'gone'; rat = 'rest'; }
    else if (/dash_win$/.test(k)) { mode = 'stand'; rat = 'dashfed'; }
    else if (/dash_lose$/.test(k)) { mode = 'block'; rat = 'balk'; }
    else if (/dash_die$/.test(k)) { mode = 'caught'; rat = 'dashout'; }
    else { mode = 'stand'; rat = 'tohole'; }
  } else if (/r_unseen$/.test(k)) { mode = 'look'; rat = 'tohole'; }
  else if (/r_left$/.test(k)) { mode = 'leave'; rat = 'stayup'; }
  else if (/r_escape$/.test(k)) { mode = 'spring'; rat = 'bolt'; }
  else if (/r_hurt$/.test(k)) { mode = 'spring'; rat = 'limphole'; }
  else if (/r_caught$/.test(k)) { mode = 'caught'; rat = 'dashout'; }
  else { mode = L.cat === 'pounce' ? 'spring' : L.cat === 'shadow' ? 'caught' : 'look'; rat = 'tohole'; }
  const tx = 44; const cw = w * 1.95;
  const tray = duck ? `<span class="ph-tray${['leave', 'stand'].includes(mode) && ['totray', 'dashfed'].includes(rat) ? ` is-licked${rat === 'dashfed' ? ' is-quick' : ''}` : ''}${mode === 'gone' ? ' is-taken' : ''}" style="left:${pct(tx)};bottom:${pct(ry - 1.5)};width:${pct(w * 1.8)}">${img('duck_tray', 't-full', '')}${img('duck_tray_less', 't-less', '')}</span>` : '';
  const cat = mode === 'gone' ? '' : `<span class="ph-cat3 c-${mode}" style="left:${pct((duck ? tx : 40) + w * 1.35)};bottom:${pct(ry - 1)};width:${pct(cw)}">`
    + `<span class="c-walker">${img('cat_step_a', 'c-w1', '', CH)}${img('cat_step_b', 'c-w2', '', CH)}</span>`
    + `${img('cat_alert', 'c-stand', '', CH)}${img('cat_crouch', 'c-crouch', '', CH)}${img('cat_stalk', 'c-leap', '', CH)}</span>`;
  // the gap under the step: lit a little while the cat is there, so the way to safety is readable
  const hole = mode !== 'gone' ? `<i class="ph-hole" style="left:${pct(HOLE.x - 3)};bottom:${pct(HOLE.y - 2)}"></i>` : '';
  // where the rat starts and where it ends (inline: the end; --sx/--sy: the start)
  const start = { x: rx, y: ry };
  const end = { totray: { x: tx - w * 0.55, y: ry }, dashfed: { x: tx - w * 0.55, y: ry }, tohole: HOLE, limphole: HOLE, bolt: HOLE, balk: HOLE, dashout: { x: tx - w * 0.9, y: ry } }[rat] ?? start;
  return { tray, cat, hole, mode, rat, start, end };
}

/**
 * The picture as HTML, or null (use the drawn scene).
 * opts.act — what the player just did on a place page (eat, drink, sniff, wait, carry, arrive …)
 */
export function photoScene(card, { reduced = false, label = '', act = null } = {}) {
  const pick = photoFor(card); if (!pick) return null;
  const L = card.art?.layers ?? {};
  const weather = card.weather;
  const v = pick.view; const box = stageBox(v);
  const underground = ['I01', 'I02', 'I03', 'flooded_nest', 'tile_tunnel', 'I04'].includes(v.img);
  const rain = !underground && (L.rain || weather === 'rain' || weather === 'storm') ? `<i class="ph-rain${weather === 'storm' ? ' is-storm' : ''}"></i>` : '';
  const snow = !underground && (L.snow || weather === 'snow') ? '<i class="ph-snow"></i>' : '';
  const still = reduced ? ' is-still' : '';
  const motion0 = act ? ACT[act] ?? 'walk' : POSE[card.art?.pose ?? 'stand'] ?? 'walk';
  const props = propsOf(L, card);
  for (const x of v.props ?? []) props.add(x);
  if (act === 'eat' || act === 'carry' || act === 'stash') props.add('crumbs');
  // a result where the rat eats: the food is there, in front of it (what it is depends on the place and the card)
  if (!act && card.type === 'result' && motion0 === 'eat') props.add('crumbs');
  if (act === 'drink') props.add('drip');
  if (act === 'bedding' || act === 'line') props.add('leaves');
  if (act === 'wait') props.add('feet');
  if (act === 'sniff') props.add('glow');
  const stage = card.rat?.stage ?? card.stage ?? 'adult';
  const w = Math.min(34, (SIZE[stage] ?? 20) * Math.pow(v.z, 0.55));
  // on the red steps in a flood the rat stands up on the dry steps, above the waterline
  const upSteps = pick.key === 'lm_steps' && (L.water ?? 0) >= 2;
  let rx = upSteps ? v.rx + 10 : v.rx; let ry = upSteps ? v.ry + 20 : v.ry;
  const at = (dx, dy = 0) => `left:${pct(rx + dx)};bottom:${pct(ry + dy)}`;
  const bg = `<div class="ph-stage" style="${box.css}"><img class="ph-bg" src="${BG}${v.img}.webp" alt="" decoding="async"></div>`;
  const brick = props.has('brick') && v.img === 'alley' ? `<i class="ph-brick" style="left:21%;top:49%"><i></i></i>` : '';

  // the life moments: mother and litter in the nest, the first look out, old age
  let life = '';
  if (pick.life === 'birth' || pick.life === 'nursing') {
    const n = Math.max(3, Math.min(8, L.pups ?? 6));
    const pupImg = pick.life === 'birth' || L.newborn ? 'newborn' : 'pup';
    const pups = Array.from({ length: n }, (_, i) => img(pupImg, 'ph-pupi', `left:${pct(36 + (i % 4) * 7 + (i > 3 ? 3 : 0))};bottom:${pct(8 + (i > 3 ? 4 : 0))};width:${pct(8.5)};transform:${i % 2 ? 'scaleX(-1)' : 'none'}`, CH)).join('');
    life = img('mother_lie', `ph-mother ${furClass(card.rat)}`, `left:${pct(20)};bottom:${pct(7)};width:${pct(26)}`, CH) + pups;
  }

  // the cat scenes replace the rat's own walk-in
  let catHtml = ''; let motion = motion0; let catRat = null;
  if (props.has('cat') || card.ev === 'N_DUCK' || card.ev === 'C01') {
    const c = catPlan(card, L, rx, ry, w);
    catHtml = c.hole + c.tray + c.cat; catRat = c;
    motion = c.rat;
    props.delete('crumbs');
  }
  const ground = [];
  if (props.has('crumbs') && !props.has('cat')) ground.push(img(foodOf(card), 'ph-food', `${at(w * 0.95, -0.5)};width:${pct(w * 0.42)}`));
  if (props.has('stash')) ground.push(img('rice', 'ph-stashi', `${at(-w * 0.62, -0.5)};width:${pct(w * (0.5 + 0.15 * Math.min(3, +L.cache || 1)))}`));
  if (props.has('drip')) ground.push(`<i class="ph-puddle" style="${at(w * 0.85, -1)};width:${pct(w * 0.5)}"><i></i><i></i></i>`);
  if (props.has('leaves')) ground.push(img('bedding', 'ph-bed', `${at(-w * 0.45, -1)};width:${pct(w * 0.7)}`));
  if (props.has('bin')) ground.push(img('bin', 'ph-bin', `${at(w * 1.35, -1)};width:${pct(w * 0.55)}`));
  if (props.has('crate')) ground.push(img('crate', 'ph-crate', `right:${pct(4)};bottom:${pct(Math.max(2, ry - 3))};width:${pct(11)}`));
  if (props.has('barrier')) ground.push(img('barrier', 'ph-barrier', `right:${pct(3)};bottom:${pct(Math.max(2, ry - 4))};width:${pct(30)}`));
  if (props.has('trap')) ground.push(`<i class="ph-trap" style="${at(w * 1.1, 0)};width:${pct(w * 0.55)}"></i>`);
  if (props.has('bait')) ground.push(img('bait_box', 'ph-baitbox', `${at(w * 1.15, -1)};width:${pct(w * 0.6)}`));
  if (props.has('pups') && !life) ground.push(Array.from({ length: Math.max(2, Math.min(5, L.pups ?? 3)) }, (_, i) => img('pup', 'ph-pupi', `${at(-w * 0.55 + i * w * 0.22, -0.5 + (i % 2))};width:${pct(w * 0.32)}`, CH)).join(''));
  if (props.has('glow')) ground.push(`<i class="ph-glow" style="${at(w * 1.3, 4)}"></i>`);
  if (L.lockedLid || card.ev === 'A03') ground.push(img('lid', 'ph-lidi', `left:${pct(66)};bottom:${pct(ry + 2)};width:${pct(14)}`));
  // the rat (not in a life moment that already shows the mother)
  const frames = motion ? ratFrames(card.rat ?? { stage }, motion) : [];
  const carryPup = motion === 'carry' ? img('pup_carried', 'ph-pupc', '', CH) : '';
  const bite = motion === 'carryfood' ? '<i class="ph-bite"></i>' : '';
  const ratPos = catRat ? `left:${pct(catRat.end.x)};bottom:${pct(catRat.end.y)};--sx:${pct(catRat.start.x)};--sy:${pct(catRat.start.y)};--mx:${pct((catRat.start.x + 44) / 2)}` : at(0);
  const rat = motion && !life ? `<span class="ph-rat m-${motion} st-${stage} ${furClass(card.rat)}" style="${ratPos};width:${pct(w)}"><i class="ph-shadow"></i>${ratImgs(frames)}${carryPup}${bite}</span>` : '';
  const other = props.has('other') || props.has('rival') ? `<span class="ph-other${props.has('rival') ? ' is-rival' : ''}" style="right:${pct(Math.max(4, 100 - rx - w * 2.6))};bottom:${pct(ry)};width:${pct(w * 0.95)}">${ratImgs([props.has('rival') ? 'rat_alert' : 'rat_sniff'])}</span>` : '';
  // the white rat (the same painting, whitened); a gang of three; the litter basket the rat fell into
  const wpose = typeof L.white === 'string' ? L.white : 'stand';
  const canL = rx + w * 0.08; const canW = w * 0.85; const canH = 2 * 1.15 * canW;
  const white = props.has('white') ? (props.has('can')
    ? `<span class="ph-other is-white w-${esc(wpose)}" style="left:${pct(canL + canW * 0.35)};bottom:${pct(ry + canH - 2)};width:${pct(w * 0.8)}">${ratImgs(['rat_alert'])}</span>`
    : `<span class="ph-other is-white w-${esc(wpose)}" style="right:${pct(Math.max(4, 100 - rx - w * 2.6))};bottom:${pct(ry)};width:${pct(w * 0.95)}">${ratImgs(['rat_sniff'])}</span>`) : '';
  const gang = props.has('gang') ? [0, 1, 2].map((i) => `<span class="ph-other is-rival is-gang" style="left:${pct(Math.min(92, canL + canW + w * (0.15 + i * 0.55)))};bottom:${pct(ry + i * 1.6)};width:${pct(w * 0.85)}">${ratImgs(['rat_alert'])}</span>`).join('') : '';
  const can = props.has('can') ? `<i class="ph-can" style="left:${pct(canL)};bottom:${pct(Math.max(0, ry - 2))};width:${pct(canW)}"><i></i></i>` : '';
  const air = [];
  if (props.has('dog')) air.push('<i class="ph-dog"></i>');
  if (props.has('hawk')) air.push(img('hawk', 'ph-hawki', '', CH));
  if (props.has('feet')) air.push(img('boot', `ph-boot${act === 'wait' ? ' is-leaving' : ''}`, ''));
  if (props.has('cars')) air.push(img(L.truck ? 'truck' : 'car', 'ph-cari', ''));
  if (props.has('shutter')) air.push(img('shutter', 'ph-shutteri', ''));
  if (props.has('boat') && v.img !== 'S01') air.push(img('ferry', 'ph-ferryi', ''));
  if (props.has('train')) air.push(img('train', 'ph-traini', ''));
  if (props.has('light')) air.push('<i class="ph-light"></i>');
  if (props.has('dawn') || act === 'cover' || act === 'shelter') air.push('<i class="ph-dawn"></i>');
  if (act === 'wait') air.push('<i class="ph-time"></i>');
  if (act === 'rest') air.push('<i class="ph-dim"></i>');
  if (pick.life === 'firstlook') air.push('<i class="ph-light"></i>');
  const water = L.water ? `<i class="ph-water w${Math.min(3, L.water)}"></i>` : '';
  const oldRest = pick.life === 'old' ? img('elder', `ph-elder ${furClass(card.rat)}`, `left:${pct(rx)};bottom:${pct(ry)};width:${pct(w)}`, CH) : '';
  return `<div class="photo is-street v-${esc(pick.key)}${pick.life ? ` is-life l-${pick.life}` : ''}${act ? ` a-${act}` : ''}${still}" role="img" aria-label="${esc(label)}">`
    + `${bg}${brick}${life}${ground.join('')}${catHtml}${other}${gang}${pick.life === 'old' ? oldRest : rat}${can}${white}${water}${air.join('')}${rain}${snow}<i class="ph-grade"></i></div>`;
}

/** A small picture of a place (for choosing where to go). */
export function placeThumb(place) {
  const v = VIEWS[place]; if (!v) return '';
  const box = stageBox(v);
  return `<span class="thumb"><span class="ph-stage" style="${box.css}"><img class="ph-bg" src="${BG}${v.img}.webp" alt="" loading="lazy" decoding="async"></span></span>`;
}

/**
 * Carrying pups out of a flooding nest (the place page, while the move lasts): the wet nest and the
 * dry place side by side, the counts in each, and the mother carrying one pup at a time across —
 * as many crossings as pups this batch moved. The pups are drawn where the record says they are.
 */
export function carryStrip(state, { reduced = false, t: tr = (k) => k } = {}) {
  const c = state.carry; if (!c) return '';
  const lit = state.family.litters.find((l) => l.id === c.lit); if (!lit) return '';
  const last = [...(state.card?.notes ?? [])].reverse().find((n) => n.k === 'carried');
  const moved = last ? Math.max(0, last.p.n) : 0;
  // a pup carried this batch appears on the dry side when the mother puts it down (one crossing each)
  const pups = (n, x0, y0, wet) => Array.from({ length: n }, (_, i) => {
    const k = i - (n - moved); const put = !wet && k >= 0 ? `;animation-delay:${(0.3 + k * 1.6 + 1.2).toFixed(1)}s` : '';
    return img('pup', `cs-pup${wet ? ' is-wet' : ''}${put ? ' is-put' : ''}`, `left:${pct(x0 + (i % 4) * 9)};bottom:${pct(y0 + Math.floor(i / 4) * 9)};width:${pct(11)}${put}`, CH);
  }).join('');
  const toImg = VIEWS[c.to]?.img ?? 'I02';
  const trips = Array.from({ length: moved }, (_, i) => `<span class="cs-mother" style="animation-delay:${(0.3 + i * 1.6).toFixed(1)}s">${img('mother_carry', '', '', CH)}${img('pup_carried', 'cs-held', '', CH)}</span>`).join('');
  return `<div class="carry-strip${reduced ? ' is-still' : ''}" role="img" aria-label="${esc(tr('carry.aria', { done: c.done, left: c.left }))}">
    <div class="cs-side is-wet"><img class="cs-bg" src="${BG}flooded_nest.webp" alt=""><i class="cs-water"></i>${pups(c.left, 22, 22, true)}<b class="cs-n">${esc(tr('carry.left', { n: c.left }))}</b></div>
    <div class="cs-way">${trips}<span class="cs-arrow" aria-hidden="true">→</span></div>
    <div class="cs-side is-dry"><img class="cs-bg" src="${BG}${toImg}.webp" alt="">${pups(c.done, 30, 20, false)}<b class="cs-n">${esc(tr('carry.done', { n: c.done }))}</b></div>
  </div>`;
}
