/**
 * art.js — Original layered SVG scenes, drawn from a rat's height.
 *
 * One function, scene(spec), returns an <svg>. A scene is built in layers:
 *   1. the place for its time of day (js/art/places.js outdoors, js/art/inside.js below ground)
 *   2. things that are really there this time (a locked lid, a trap, water, a cat), drawn by
 *      the place itself when it has a spot for them, otherwise in a sensible generic spot
 *   3. the rat, drawn from its current body (age, marks, wet fur, a limp, grey muzzle)
 *   4. what is close to the camera (a shoe like a wall, rice grains like stones, snow)
 *   5. weather and light on top (rain in two depths, snow, heat; haze, grain, vignette)
 *
 * Because layers are separate, the same doorway can be shown open, shut, sealed with wet
 * cement, flooded or empty. Everything is drawn in code: no photographs, nothing borrowed.
 */
import { W, H, f, rnd, rect, circ, ell, path, stroke, grp, LIGHT, defs, weather, finish, bricks } from './art/kit.js';
import { placeRat, ratFace, otherRat, pup } from './art/rat.js';
import { OUTDOOR } from './art/places.js';
import { INSIDE } from './art/inside.js';
import { BOROUGH } from './art/boroughs.js';
import { perspBricks, puddle, snowBank, leaves, pavement, farCity, pool } from './art/build.js';
import { cat, hawk, dog, shoe, legs, rice, takeout, bin, bags, trap, baitBox, crumbs, pizza, bread, broom, water, cement, headlights } from './art/props.js';
import { BACKDROPS } from './data/backdrops.js';

let uid = 0;
const PLACES = {
  ...OUTDOOR, ...INSIDE,
  bridge: BOROUGH.bridge, ferry: BOROUGH.ferry, waterfront: BOROUGH.waterfront, garden: BOROUGH.garden, slope: BOROUGH.slope,
  // the same kind of place, somewhere else: a loading dock or back yards for an alley, three streets
  alley: (c) => (c.variant === 'dock' ? BOROUGH.dock(c) : c.variant === 'yard' ? BOROUGH.yard(c) : OUTDOOR.alley(c)),
  street: (c) => ({ industrial: BOROUGH.industrial, wall: BOROUGH.longWall, cobbles: BOROUGH.cobbleStreet }[c.variant] ?? OUTDOOR.street)(c),
  backdoor: (c) => OUTDOOR.alley({ ...c, lay: { ...c.lay, doorLight: c.lay.doorLight ?? true } }),
};
const ALIAS = { curb: 'street', garage: 'yard' };
const LI = ['garage', 'compost', 'fence'];
const WET = ['rain', 'storm', 'drizzle'];

/** Things that can be in any place: drawn where the place did not draw them itself. */
function generic(c, P, done) {
  const { ns, lay, r } = c; const G = Math.max(600, Math.min(700, P.G ?? 640)); const key = P.key ?? c.key;
  const has = (k) => lay[k] && !done.has(k);
  let back = ''; let front = '';
  if (!P.indoor && !done.has('wall') && (lay.wall || lay.trap || lay.bait)) {
    // along the foot of a building: brick, a stone base, a cellar grille, a drainpipe
    const wy = Math.round(G + 30);
    back += bricks(ns, 0, -40, W, wy + 40, { base: [100, 44, 32], seed: 61, bh: 22, bw: 56 }) + rect(0, -40, W, wy + 40, `url(#fadeUp${ns})`, 'opacity=".5"');
    back += rect(0, wy - 24, W, 34, '#5d5952') + rect(0, wy - 24, W, 4, '#8f897e') + rect(140, wy - 230, 320, 180, '#07090c') + Array.from({ length: 9 }, (_, i) => rect(152 + i * 36, wy - 230, 8, 180, '#2a2d33')).join('') + rect(140, wy - 150, 320, 8, '#2a2d33');
    back += rect(1050, -40, 26, wy - 10, '#2a2d33') + rect(1050, -40, 7, wy - 10, '#8a9098', 'opacity=".3"') + path(`M1046,${wy - 50} L1080,${wy - 50} L1100,${wy - 14} L1046,${wy - 14} Z`, '#2a2d33');
    back += pavement(ns, wy + 10, { vx: 600, wet: c.wet }) + (c.dark ? pool(ns, 560, 740, 460, 80) : '');
  }
  if (has('ledge')) back += path('M860,800 L900,660 C940,620 1080,610 1160,640 L1200,660 L1200,800 Z', '#3d3f44') + stroke('M900,660 C940,620 1080,610 1160,640', '#8a8f98', 2, 'opacity=".5"');
  if (has('pipe')) back += rect(60, 0, 46, G + 40, '#4f5357') + rect(60, 0, 10, G + 40, '#9aa0a8', 'opacity=".3"');
  if (has('doorAjar')) back += rect(0, G - 340, 170, 340, '#0c0b0d') + path(`M170,${G - 340} L210,${G - 350} L210,${G} L170,${G} Z`, '#ffd98e', 'opacity=".55"') + path(`M170,${G} L210,${G} L360,800 L160,800 Z`, '#ffd98e', 'opacity=".12"');
  if (has('entranceLight')) back += ell(330, G + 24, 64, 22, '#030403') + ell(330, G + 22, 60, 16, '#ffb760', 'opacity=".35"');
  if (has('cement')) back += cement(lay.cement, 260, G + 6);
  if (has('emptyBox')) back += path(`M840,${G + 76} L990,${G + 76} L1004,${G - 4} L826,${G - 4} Z`, '#c9b48e') + path(`M826,${G - 4} L1004,${G - 4} L986,${G - 28} L842,${G - 28} Z`, '#b09a72');
  if (has('bins') || has('lockedLid')) back += bin(ns, 960, G + 70, lay.lockedLid ? 'locked' : lay.bins === 'empty' ? 'open' : lay.bins, key);
  if (has('bags')) back += bags(ns, 840, G + 72, key);
  if (has('puddle')) back += puddle(ns, 520, 736, 230, 30, { glow: c.dark ? '#ffc778' : null, reduced: c.reduced });
  if (has('dryPuddle')) back += puddle(ns, 520, 736, 220, 28, { dry: true });
  if (has('cache')) back += crumbs(rnd(4), lay.cache === 'small' ? 7 : 18, 120, G + 70, 200, 50);
  if (has('crumbs')) back += crumbs(r, lay.crumbs === 'few' ? 10 : 30, 420, 690, 500, 80);
  if (has('scraps')) back += crumbs(rnd(9), 16, 420, 700, 380, 60);
  if (has('pizza')) back += pizza(ns);
  if (has('bread')) back += bread(ns);
  if (has('takeout')) back += takeout(ns, lay.takeout === 'spilled');
  if (has('picnic')) { let ch = ''; for (let i = 0; i < 6; i += 1) for (let j = 0; j < 3; j += 1) if ((i + j) % 2) ch += rect(i * 60, j * 40, 60, 40, '#b8483a'); back += grp(rect(0, 0, 360, 120, '#f2ece0') + ch, `transform="translate(860 ${G + 40}) skewX(-34) scale(1 .7)"`); }
  if (has('cat')) back += cat(ns, lay.cat === 'pounce' ? 'watching' : lay.cat, 960, G + 60, 0.7, key);
  if (has('mother')) back += lay.mother === 'ahead' ? otherRat(930, G + 64, 0.5, { fur: 1, ns, light: key, dim: 0.35 }) : otherRat(300, 744, 0.7, { fur: 1, ns, light: key, dim: 0.35 });
  if (has('others')) { const n = Math.min(4, lay.others); for (let i = 0; i < n; i += 1) back += otherRat([300, 960, 420, 1060][i], [G + 90, G + 96, G + 60, G + 64][i], [0.5, 0.48, 0.36, 0.36][i], { fur: i % 3, flip: i % 2 === 1, ns, light: key, dim: 0.5 }); }
  if (has('rival')) back += otherRat(960, 754, 0.72, { flip: true, fur: 2, ns, light: key, dim: 0.3, blur: false });
  if (has('stranger')) back += otherRat(1010, 752, 0.68, { flip: true, fur: 2, ns, light: key, dim: 0.25, blur: false });
  const kids = [];
  if (has('siblings')) kids.push([lay.siblings, false]);
  if (has('pups')) kids.push([Math.min(9, lay.pups), !lay.newborn]);
  const ps = lay.young ? 1.3 : 0.95; // weaned pups at the entrance are nearly half grown
  kids.forEach(([n, furred]) => { for (let i = 0; i < n; i += 1) back += pup(800 + (i % 4) * 56 * ps, 744 - Math.floor(i / 4) * 20, ps, furred, {}, { light: key, flip: i % 3 === 0 }); });
  if (has('drip')) back += c.reduced ? '' : `<g class="r2-drip">${ell(880, 300, 3.2, 5, '#bcd3e4', 'opacity=".85"')}</g>` + ell(880, 760, 26, 5, 'none', 'stroke="#9fb6cc" stroke-width="1.2" opacity=".5"');
  // the near layer
  if (has('dog')) front += dog(ns, lay.dog === 'near' ? 'stand' : lay.dog, 300, Math.max(G + 80, 700), key);
  if (has('hawk')) front += hawk(ns, lay.hawk);
  if (has('broom')) front += broom(ns, 300, 790, 22);
  if (has('headlights')) front += headlights(ns);
  if (lay.shoes === 'far' && done.has('shoes:far')) { /* drawn as people by the lawn */ } else if (lay.shoes) front += shoe(ns, lay.shoes, key);
  if (lay.people && !done.has('people')) front += legs(ns, 180, 700);
  return { back, front };
}

/** The season, when an event asks for it to show: snow lying, leaves down, blossom, a heavy summer. */
function seasonal(c, indoor) {
  const r = rnd(13);
  if (c.season === 'winter') return indoor ? rect(0, 0, W, H, '#a8c4e0', 'opacity=".07"') : snowBank(744);
  if (c.season === 'fall') return leaves(r, 40, 0, 660, 1200, 140);
  if (c.season === 'spring') return leaves(r, 30, 0, 640, 1200, 160, ['#f2c6d2', '#e6b8c4', '#fff0f4']);
  return rect(0, 0, W, H, '#ffb070', 'opacity=".04"');
}

/**
 * spec: { scene, variant, time, season, weather, layers, pose, rat (look), empty, reduced,
 *         label, fit, focus, seed, place, hood }
 */
export function scene(spec = {}) {
  const ns = `s${(uid += 1)}`;
  const name0 = spec.scene ?? 'street';
  const name = ALIAS[name0] ?? name0;
  const lay = { ...(spec.layers ?? {}) };
  let time = spec.time ?? 'night';
  if (lay.dawn && time === 'night') time = 'dawn';
  const L = LIGHT[time] ?? LIGHT.night;
  const dark = ['night', 'dusk', 'dawn'].includes(time);
  let wx = spec.weather ?? 'clear';
  if (lay.rain && !WET.includes(wx)) wx = 'rain';
  if (lay.heat) wx = 'heat';
  const variant = spec.variant ?? (name0 === 'garage' ? 'garage' : null);
  const look = spec.rat ?? {};
  const pose = spec.empty ? 'none' : spec.pose ?? 'stand';
  const c = {
    ns, L, time, dark, lay, r: rnd((spec.seed ?? 5) + name.length * 31), variant, li: LI.includes(variant) || spec.hood === 'li',
    place: spec.place ?? null, hood: spec.hood ?? null, season: spec.season ?? 'fall', wx, reduced: !!spec.reduced, key: L.key, pose, rat: look,
    wet: WET.includes(wx) || !!lay.puddle || (lay.water ?? 0) > 0,
  };
  let P = (PLACES[name] ?? PLACES.street)(c);
  // along a wall outdoors (a trap, a bait box, or the way along it): the foot of the wall fills the view
  if (!P.indoor && !(P.handled ?? []).includes('wall') && (lay.wall || lay.trap || lay.bait)) P = { ...P, back: rect(0, 0, W, H, `url(#sky${ns})`), front: '', handled: [] };
  const key = P.key ?? L.key;
  const indoor = !!P.indoor;
  const done = new Set(P.handled ?? []);
  let body = P.back;
  // an optional picture over the drawn background (js/data/backdrops.js); the drawing is the fallback
  const pic = BACKDROPS[`${name}:${variant}`] ?? BACKDROPS[name];
  if (pic) body += `<image href="${String(pic).replace(/"/g, '')}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMax slice"/>`;
  const g = generic(c, P, done);
  body += g.back;
  if (lay.trap) body += trap(ns, lay.trap, 790, 762);
  if (lay.bait) body += baitBox(ns, 800, 762) + (lay.bait === 'open' ? crumbs(rnd(3), 8, 820, 740, 120, 20) : '');
  body += water(ns, lay.water ?? 0, c.reduced);
  // the rat: from a hole when it peeks, low in the water when it swims
  const [rx, ry0, rs] = P.rat;
  const ry = pose === 'swim' ? Math.min(ry0, 720) : ry0;
  if (pose === 'peek') {
    // the rat's head comes out of a dark opening; its body fades into the dark behind
    const hx = rx + 30 * rs; const hy = ry - 52 * rs;
    body += ell(hx, hy + 6 * rs, 96 * rs, 74 * rs, '#020304', `filter="url(#blur2${ns})"`) + ell(hx + 10 * rs, ry + 2, 120 * rs, 16 * rs, '#000', 'opacity=".45"');
  }
  // the chipped brick low in the alley wall, and the dry gap beside it climbing out of sight (the way up)
  if (lay.chipped && name === 'alley') {
    const bx = 930; const by = 548;
    body += path(`M${bx + 70},${by + 26} L${bx + 70},${by - 200} Q${bx + 74},${by - 214} ${bx + 92},${by - 214} L${bx + 96},${by + 26} Z`, '#06080b', 'opacity=".88"');
    body += path(`M${bx},${by} h52 l22,14 v18 h-74 Z`, '#8a3b2a') + stroke(`M${bx + 52},${by} l22,14`, '#d9846a', 2, 'opacity=".8"');
    body += rect(bx, by, 74, 4, '#b4573f', 'opacity=".7"') + path(`M${bx + 56},${by - 2} l9,4 l-6,3 Z`, '#5e2418');
    body += stroke(`M${bx + 82},${by - 40} v-140`, '#ffd08a', 2, 'opacity=".22"');
  }
  body += placeRat(look, pose, rx, ry, rs, { light: key });
  if (lay.rice) body += rice(rnd(7), lay.rice === 'few' ? 6 : 26, 880, 760);
  body += P.front + g.front;
  if (lay.tracks) for (let i = 0; i < 9; i += 1) body += ell(160 + i * 110, 744 + (i % 2) * 22, 11, 6, '#7d8ea2', 'opacity=".5"') + ell(150 + i * 110, 736 + (i % 2) * 22, 4, 3, '#7d8ea2', 'opacity=".5"');
  if (lay.seasonal) body += seasonal(c, indoor);
  if (!indoor && (lay.snow || (c.season === 'winter' && wx.startsWith('snow')))) body += snowBank(748);
  // weather does not fall indoors (but the cold, the damp and the dark get in)
  if (!indoor) body += weather(ns, wx, c.reduced);
  else if (WET.includes(wx) && name !== 'platform') body += c.reduced ? '' : `<g class="r2-drip">${ell(420, 260, 3, 5, '#bcd3e4', 'opacity=".8"')}${ell(980, 320, 3, 5, '#bcd3e4', 'opacity=".7"')}</g>`;
  else if (wx === 'cold' || wx.startsWith('snow')) body += rect(0, 0, W, H, '#a8c4e0', 'opacity=".08"');
  else if (wx === 'heat') body += rect(0, 0, W, H, '#ff9a50', 'opacity=".06"');
  body += finish(ns, L, { hazeY: (P.G ?? 640) - 140, indoor });
  const label = String(spec.label ?? '').replace(/[<&"]/g, '');
  // on a narrow screen the picture is cropped: keep the thing that matters in view
  const focus = spec.focus ?? ((name === 'tunnel' && lay.chipped) || lay.trap || lay.bait ? 'right' : null);
  const fit = spec.fit ?? ({ right: 'xMaxYMax slice', left: 'xMinYMax slice' }[focus] ?? 'xMidYMax slice');
  return `<svg class="scene scene-${name}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="${fit}" role="img" aria-label="${label}">${defs(ns, L)}${body}</svg>`;
}

/** Kept for older callers: the rat alone at the old scale. */
export function ratSVG(look = {}, pose = 'stand', x = 600, y = 640, scale = 1, flip = false) {
  return placeRat(look, pose, x, y, scale / 1.8, { flip });
}

/** The cover: at pavement level, a shop shutter almost shut; a rat looks out from under it. */
export function coverArt(reduced = false) {
  const ns = `c${(uid += 1)}`; const L = LIGHT.night; const r = rnd(3);
  let o = rect(0, 0, W, H, `url(#sky${ns})`) + farCity(ns, 12, { y: 40, h: 260 });
  o += bricks(ns, 0, -40, W, 680, { base: [104, 42, 30], seed: 5, bh: 22, bw: 56 }) + rect(0, -40, W, 680, `url(#fadeUp${ns})`, 'opacity=".55"');
  o += rect(140, 226, 920, 72, '#123a2b') + rect(140, 226, 920, 5, '#c9a43e') + rect(140, 293, 920, 5, '#c9a43e') + rect(160, 238, 880, 48, 'none', 'stroke="#c9a43e" stroke-width="1.5" opacity=".6"') + rect(140, 226, 920, 72, `url(#fadeUp${ns})`);
  o += rect(170, 300, 860, 320, '#0b0c10');
  // light inside the shop, glimpsed through the gap
  o += rect(180, 520, 840, 92, '#ffcf7e') + rect(180, 520, 840, 92, '#ffb35c', 'opacity=".35"');
  for (let i = 0; i < 40; i += 1) o += rect(190 + i * 21, 560 + r() * 10, 14, 52 - r() * 14, ['#b5402e', '#e9d8a8', '#3d6a8a', '#c9a43e'][(r() * 4) | 0], 'opacity=".35"');
  // the shutter, down to just above the pavement
  o += rect(180, 310, 840, 240, '#646d79');
  for (let k = 318; k < 548; k += 14) o += rect(180, k, 840, 5, '#454d58') + rect(180, k + 5, 840, 2, '#8a939e', 'opacity=".35"');
  o += stroke('M300,450 c40,-60 100,-20 140,-60 c20,40 80,20 120,-10 M640,500 c30,-30 80,0 120,-30', '#c25a8a', 9, 'opacity=".4"') + rect(180, 310, 840, 240, `url(#fadeUp${ns})`, 'opacity=".35"');
  o += rect(180, 548, 840, 64, '#ffd98e', `opacity=".22" filter="url(#glow${ns})"`);
  // the pavement, wet, holding the light
  o += pavement(ns, 612, { vx: 600, top: '#3a4352', bottom: '#12161d', wet: true });
  o += path('M180,612 L1020,612 L1180,800 L20,800 Z', '#ffcf7e', 'opacity=".14"') + ell(600, 690, 320, 46, '#ffcf7e', `opacity=".16" filter="url(#blur2${ns})"`);
  o += `<g class="${reduced ? '' : 'r2-ripple'}">${ell(880, 744, 60, 8, 'none', 'stroke="#9fb6cc" stroke-width="1.2" opacity=".4"')}</g>`;
  // the rat's head out under the shutter, its ears still behind the edge
  o += ell(600, 664, 120, 16, '#000', 'opacity=".45"');
  o += `<clipPath id="gap${ns}"><rect x="180" y="548" width="840" height="252"/></clipPath><g clip-path="url(#gap${ns})">${grp(ratFace(600, 612, 1.3, 0, '#ffc77a'), reduced ? '' : 'class="r2-peer"')}</g>`;
  o += rect(180, 536, 840, 14, '#2f353d') + rect(180, 548, 840, 3, '#000', 'opacity=".5"');
  o += weather(ns, 'drizzle', reduced, 5) + finish(ns, L, { hazeY: 480 });
  return `<svg class="scene scene-cover${reduced ? '' : ' breathe'}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="A shop shutter at night, seen from the pavement. A rat looks out from under it.">${defs(ns, L)}${o}</svg>`;
}

/** A small portrait for My Rat: the body as it is now. */
export function portrait(look = {}) {
  const ns = `p${(uid += 1)}`;
  const pose = look.limp ? 'limp' : look.sick || look.tired ? 'crouch' : 'stand';
  const small = look.stage === 'newborn' || look.stage === 'nestling';
  return `<svg class="scene portrait" viewBox="0 0 720 260" preserveAspectRatio="xMidYMid meet" role="img" aria-label=""><defs><radialGradient id="pt${ns}" cx=".5" cy=".62" r=".7"><stop offset="0" stop-color="#3b2a20"/><stop offset="1" stop-color="#100b09"/></radialGradient></defs><rect width="720" height="260" fill="url(#pt${ns})"/><ellipse cx="380" cy="238" rx="280" ry="18" fill="#000" opacity=".35"/>${placeRat(look, pose, small ? 360 : 440, 240, small ? 1.5 : 0.78, { light: '#ffc77a' })}</svg>`;
}
