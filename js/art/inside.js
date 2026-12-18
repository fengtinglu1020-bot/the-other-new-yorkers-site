/**
 * inside.js — The places under and inside the city: the nest (which looks different in each
 * home: under shop floorboards, in a restaurant's cellar wall, a burrow under park shrubs, beside
 * a boiler, behind a garage shelf), a building's basement, a subway tunnel, a station platform.
 */
import { W, H, f, rnd, rect, circ, ell, path, stroke, grp, mix, bricks, Batch, rot } from './kit.js';
import { farCity, perspY, pavement, puddle, leaves, tree, windows } from './build.js';
import { bin, crumbs, cement } from './props.js';
import { otherRat, pup } from './rat.js';

/* ------------------------------------------------------------------ the nest */
const NEST_STYLE = { lm_shop: 'floor', bk_high: 'wall', q_nest: 'floor', bx_nest: 'boiler', sg_nest: 'burrow' };
const SHRED = ['#8a7a62', '#9c8b70', '#b3a184', '#7a6a54', '#c4b294', '#6e604c'];
/** Shreds of paper, leaves and a thread or two, piled into a mound between y0 and y1. */
export function shreds(r, n, x0, x1, yTop, yBot, light, { bright = 0.0, crown = 0 } = {}) {
  const S = new Batch(); const Lf = new Batch(); const T = new Batch();
  const lv = (v) => Math.max(0, Math.min(1, Math.round(v * 4) / 4));
  for (let i = 0; i < n; i += 1) {
    const t = r(); const x = x0 + t * (x1 - x0);
    const arch = crown ? Math.sin(t * Math.PI) * crown : 0;
    const y = yTop - arch + r() * (yBot - yTop); const a = ((r() - 0.5) * 120) | 0; const k = r();
    const lit = lv(1 - (y - yTop + arch) / (yBot - yTop + arch + 1));
    if (k < 0.62) {
      const col = mix(mix(SHRED[(r() * SHRED.length) | 0], '#000000', 0.18 * (1 - lit)), light, Math.min(1, lit * 0.14 + bright));
      const len = 12 + r() * 20; const [cx, cy] = rot(len / 2, (r() - 0.5) * 10, a); const [ex, ey] = rot(len, (r() - 0.5) * 6, a);
      S.add(`stroke="${col}" stroke-width="${r() < 0.6 ? 4 : 6}"`, `M${f(x)} ${f(y)}q${f(cx)} ${f(cy)} ${f(ex)} ${f(ey)}`);
    } else if (k < 0.9) {
      const sc = 0.9 + r() * 0.7; const P = [[5, -6], [13, -6], [18, 0], [13, 6], [5, 6]].map(([dx, dy]) => rot(dx * sc, dy * sc, a));
      Lf.add(`fill="${mix(['#6d4b2a', '#8a5a2b', '#5a4a2e', '#7a5a34'][(r() * 4) | 0], light, lit * 0.2)}"`, `M${f(x)} ${f(y)}C${f(x + P[0][0])} ${f(y + P[0][1])} ${f(x + P[1][0])} ${f(y + P[1][1])} ${f(x + P[2][0])} ${f(y + P[2][1])}C${f(x + P[3][0])} ${f(y + P[3][1])} ${f(x + P[4][0])} ${f(y + P[4][1])} ${f(x)} ${f(y)}Z`);
    } else {
      T.add(`stroke="${['#5a2e2e', '#2e4a66', '#a08a62'][(r() * 3) | 0]}"`, `M${f(x)} ${f(y)}c8 -5 16 5 26 0`);
    }
  }
  // a bed of fine fibres (torn paper, insulation, grass) under the bigger shreds
  const F = new Batch();
  for (let i = 0; i < n * 2; i += 1) {
    const t = r(); const x = x0 + t * (x1 - x0); const arch = crown ? Math.sin(t * Math.PI) * crown : 0;
    const y = yTop - arch + 6 + r() * (yBot - yTop); const a = ((r() - 0.5) * 140) | 0; const len = 8 + r() * 16;
    const [ex, ey] = rot(len, (r() - 0.5) * 6, a);
    F.add(`stroke="${['#4a3e30', '#5a4c3a', '#6a5a44', '#3a3026'][(r() * 4) | 0]}"`, `M${f(x)} ${f(y)}q${f(ex / 2)} ${f(ey / 2 - 3)} ${f(ex)} ${f(ey)}`);
  }
  return F.out('fill="none" stroke-width="2.2" stroke-linecap="round" opacity=".9"') + S.out('fill="none" stroke-linecap="round" opacity=".82"') + Lf.out() + T.out('fill="none" stroke-width="3" opacity=".6"');
}
function nest(c) {
  const { ns, lay, dark, r } = c;
  const style = NEST_STYLE[c.place] ?? (c.variant === 'garage' ? 'garage' : { lm: 'floor', bk: 'wall', lic: 'floor', mh: 'boiler', sg: 'burrow' }[c.hood] ?? 'burrow');
  const warm = style === 'boiler' || lay.boiler;
  const key = warm ? '#ffb070' : style === 'wall' ? '#ffc890' : dark ? '#e8b878' : '#f0dcc0';
  let o = `<radialGradient id="den${ns}" cx=".5" cy=".7" r=".8"><stop offset="0" stop-color="${warm ? '#4a3222' : '#36281e'}"/><stop offset=".55" stop-color="#1e150f"/><stop offset="1" stop-color="#090605"/></radialGradient>` + rect(0, 0, W, H, `url(#den${ns})`);
  // the walls of this home, kept low enough to show on a wide screen
  if (style === 'floor') {
    // under a shop: floorboards overhead with light in the gaps, joists, an old brick footing
    o += grp(bricks(ns, 0, 330, W, 320, { base: [84, 38, 28], seed: 23, bh: 20, bw: 50 }), 'opacity=".55"');
    o += rect(0, 150, W, 110, '#2a1c12') + rect(0, 150, W, 110, '#000', `filter="url(#tex${ns})" opacity=".6"`);
    for (let x = 0; x < 1200; x += 92) o += rect(x + 90, 150, 3, 110, dark ? '#ffcf7e' : '#fff3d6', `opacity="${dark ? 0.35 : 0.85}"`) + (dark ? '' : path(`M${x + 90},260 L${x + 70},800 L${x + 118},800 L${x + 93},260 Z`, '#fff3d6', 'opacity=".05"'));
    for (const x of [120, 470, 820, 1170]) o += path(`M${x - 40},260 L${x + 40},260 L${x + 30},360 L${x - 30},360 Z`, '#1d140d') + stroke(`M${x - 34},270 L${x - 26},352`, '#5a3e26', 2, 'opacity=".5"');
    o += rect(0, 258, W, 6, '#120c08');
  } else if (style === 'wall') {
    // inside a cellar wall behind a restaurant: brick, a hot-water pipe, kitchen light through a crack
    o += grp(bricks(ns, 0, 160, W, 500, { base: [96, 42, 30], seed: 21, bh: 22, bw: 56 }), 'opacity=".6"') + rect(0, 160, W, 500, `url(#fadeUp${ns})`, 'opacity=".6"');
    o += rect(0, 300, W, 30, '#6a5a48') + rect(0, 300, W, 6, '#c9a46a', 'opacity=".35"') + rect(0, 330, W, 6, '#000', 'opacity=".3"');
    o += path('M300,160 L312,250 L296,300', 'none', `stroke="${dark ? '#ffcf7e' : '#fff3d6'}" stroke-width="4" opacity=".7"`) + ell(304, 230, 60, 80, '#ffcf7e', `opacity=".12" filter="url(#glow${ns})"`);
    o += ell(760, 420, 240, 90, '#3b2a14', 'opacity=".35"');
  } else if (style === 'boiler' || style === 'garage') {
    o += rect(0, 0, W, 660, style === 'garage' ? '#2b2927' : '#2a2119') + rect(0, 0, W, 660, '#000', `filter="url(#tex${ns})" opacity=".5"`);
    for (const y of [250, 316]) o += rect(0, y, W, 36, '#5a5d62') + rect(0, y, W, 8, '#9aa0a8', 'opacity=".35"') + Array.from({ length: 5 }, (_, i) => rect(120 + i * 240, y - 6, 22, 48, '#3e4248')).join('');
    if (style === 'boiler') o += Array.from({ length: 4 }, (_, i) => rect(200 + i * 260, 244, 90, 48, '#d9d2c2', 'rx="10" opacity=".55"')).join('');
    if (style === 'garage') o += rect(0, 420, W, 14, '#6a6d72') + rect(140, 434, 10, 230, '#6a6d72') + rect(1040, 434, 10, 230, '#6a6d72') + rect(200, 364, 180, 56, '#b09a72') + rect(800, 352, 200, 68, '#9a8460') + rect(560, 380, 120, 40, '#7a8a9a');
    if (warm) o += ell(-40, 560, 460, 400, '#ff8b3d', `opacity=".26" filter="url(#glow${ns})"`) + rect(0, 380, 60, 280, '#ff8b3d', 'opacity=".35"');
  } else {
    // a burrow under the shrubs: packed earth, roots, a stone
    o += path('M0,0 L1200,0 L1200,330 C1000,380 860,300 700,350 C520,396 380,310 220,360 C120,392 60,354 0,380 Z', '#120c08');
    for (let i = 0; i < 11; i += 1) { const x = 60 + i * 110 + r() * 40; o += stroke(`M${f(x)},${f(300 + r() * 50)} C${f(x + 10)},${f(400 + r() * 40)} ${f(x - 20)},${f(440 + r() * 60)} ${f(x + 6)},${f(500 + r() * 90)}`, '#3d2a1d', 3 + r() * 5); }
    for (let i = 0; i < 40; i += 1) o += circ(r() * 1200, 380 + r() * 260, 2 + r() * 6, '#2a1d14', 'opacity=".8"');
    o += ell(160, 560, 90, 50, '#3a3632') + stroke('M90,540 C120,520 200,520 230,540', '#6a6460', 2, 'opacity=".5"');
  }
  // the way out, at the back right: light, lamp light, or snow
  const outCol = lay.entranceSnow ? '#d9e4ee' : dark ? '#f2b55c' : '#f4ead8';
  const lit = lay.entranceLight || lay.entranceSnow || lay.lightBeam || !dark;
  o += path('M880,560 C880,450 930,400 990,400 C1050,400 1100,450 1100,560 Z', '#050302');
  if (lit) o += path('M900,560 C900,470 940,424 990,424 C1040,424 1080,470 1080,560 Z', outCol, 'opacity=".55"') + ell(990, 500, 160, 130, outCol, `opacity=".28" filter="url(#glow${ns})"`);
  if (lay.entranceSnow) o += path('M900,560 C930,520 1050,520 1080,560 Z', '#eef3f8') + circ(950, 470, 3, '#fff') + circ(1020, 450, 2.4, '#fff') + circ(1000, 500, 2, '#fff');
  if (lay.lightBeam) o += path('M930,440 L1060,440 L860,800 L420,800 Z', `url(#beam${ns})`, 'opacity=".35"');
  if (lay.leavesBlowing) o += leaves(rnd(4), 10, 860, 400, 260, 160);
  if (lay.draft) o += `<g class="${c.reduced ? '' : 'r2-draft'}" opacity=".35">${stroke('M960,470 q-80,20 -160,0 t-160,0', '#c8d7e6', 3) + stroke('M980,520 q-80,20 -160,0 t-160,0', '#c8d7e6', 3)}</g>`;
  if (lay.pipe && style !== 'boiler' && style !== 'garage') o += rect(0, 380, W, 30, '#4f5357') + rect(0, 380, W, 7, '#9aa0a8', 'opacity=".3"') + rect(1120, 0, 30, 660, '#4f5357');
  if (lay.damp) o += ell(260, 520, 220, 150, '#2f3a30', 'opacity=".55"') + Array.from({ length: 30 }, () => circ(140 + r() * 260, 420 + r() * 200, 2 + r() * 3, '#4a5a44', 'opacity=".6"')).join('');
  if (lay.ledge) o += path('M640,600 L1200,560 L1200,610 L620,650 Z', '#3a2c22') + stroke('M640,600 L1200,560', '#6a5440', 2);
  if (lay.emptyBox) o += path('M60,660 L320,660 L340,470 L40,470 Z', '#9a8460') + path('M40,470 L340,470 L310,440 L70,440 Z', '#b09a72') + stroke('M80,560 L300,560', '#6a5a40', 2);
  o += `<g id="bk${ns}"></g>`;
  // the nest: a bowl of shredded paper and leaves; the rat lies in it, the near rim in front
  const high = lay.bedding === 'high'; const thick = high || lay.bedding === 'thick';
  const rim = high ? 600 : 636;
  o += path(`M-20,800 C40,${rim} 260,${rim - 40} 600,${rim - 36} C940,${rim - 40} 1160,${rim} 1220,800 Z`, '#2e2219');
  o += shreds(r, thick ? 420 : 300, 0, 1200, rim - 30, 760, key, { crown: 30, bright: lay.bedding === 'new' ? 0.18 : 0 });
  o += ell(600, 744, 360, 46, '#120c08', 'opacity=".55"');
  if (lay.emptySpot) o += ell(820, 726, 120, 26, '#080504', 'opacity=".7"');
  if (lay.cache) o += crumbs(rnd(4), lay.cache === 'small' ? 7 : 20, 70, 660, 190, 50) + ell(130, 700, 40, 14, '#a07848') + ell(180, 690, 26, 12, '#b98b52') + (lay.cache === 'small' ? '' : path('M210,700 C220,680 260,680 272,700 Z', '#c99a58'));
  if (lay.mother === true) o += otherRat(320, 738, 0.82, { fur: 0, pose: 'curl', ns, light: key, dim: 0.2, blur: false });
  if (lay.mother === 'leaving' || lay.mother === 'carrying') o += otherRat(940, 556, 0.38, { fur: 1, ns, light: key, dim: 0.45 }) + (lay.mother === 'carrying' ? pup(1010, 540, 0.62, false, {}, { light: key }) : '');
  if (lay.others) { const n = Math.min(4, lay.others); for (let i = 0; i < n; i += 1) o += otherRat([250, 1000, 420, 860][i], [730, 740, 676, 672][i], [0.66, 0.62, 0.44, 0.44][i], { fur: i % 3, flip: i % 2 === 1, pose: i < 2 ? 'curl' : 'stand', ns, light: key, dim: 0.5 }); }
  if (lay.stranger) o += otherRat(1000, 600, 0.5, { flip: true, fur: 2, ns, light: key, dim: 0.25, blur: false });
  // pups huddle beside the rat, inside the bowl
  let kids = '';
  const pile = [];
  if (lay.siblings) for (let i = 0; i < lay.siblings; i += 1) pile.push(false);
  if (lay.pups) for (let i = 0; i < Math.min(9, lay.pups); i += 1) pile.push(!lay.newborn); // newborns: pink and hairless
  const px0 = c.rat?.stage === 'newborn' || c.rat?.stage === 'nestling' ? 700 : 790;
  pile.forEach((furred, i) => { kids += pup(px0 + (i % 5) * 46 + (Math.floor(i / 5) % 2) * 22, 742 - Math.floor(i / 5) * 20 + (i % 2) * 5, 1.0, furred, {}, { light: key, flip: i % 3 === 0 }); });
  o += kids;
  if (warm) o += rect(0, 0, W, H, '#ff9a50', 'opacity=".05"');
  // the near rim of the nest, over the rat's feet
  const front = path('M-20,800 L-20,770 C200,744 420,770 600,764 C800,758 1000,742 1220,768 L1220,800 Z', '#241a12') + shreds(rnd(8), 140, 0, 1200, 762, 800, key, { bright: 0.05 });
  return { back: o, front, G: 650, rat: [600, 752, 0.95], handled: ['bedding', 'cache', 'mother', 'siblings', 'pups', 'others', 'stranger', 'emptySpot', 'entranceLight', 'entranceSnow', 'lightBeam', 'leavesBlowing', 'draft', 'pipe', 'damp', 'ledge', 'emptyBox', 'boiler', 'wall'], indoor: true, key };
}

/* ------------------------------------------------------------------ a basement */
function basement(c) {
  const { ns, lay, dark, r } = c;
  if (c.li) return nest({ ...c, place: 'li_garage' });
  let o = rect(0, 0, W, H, '#1a171b');
  // a brick wall painted over long ago, flaking
  o += grp(bricks(ns, 0, 120, W, 520, { base: [88, 80, 72], seed: 33, mortar: '#2a2622', vary: 0.25 }), 'opacity=".9"');
  o += rect(0, 120, W, 260, '#c9bfa8', 'opacity=".28"');
  for (let i = 0; i < 14; i += 1) o += path(`M${f(r() * 1200)},${f(140 + r() * 220)} l${f(20 + r() * 40)},${f(r() * 10)} l${f(-10 - r() * 20)},${f(10 + r() * 14)} Z`, '#4a3c34', 'opacity=".6"');
  o += rect(0, 120, W, 520, `url(#fadeUp${ns})`, 'opacity=".55"');
  // pipes along the ceiling, valves, a light bulb on a cord
  o += rect(0, 0, W, 120, '#121014');
  for (const [y, h] of [[40, 34], [96, 22]]) o += rect(0, y, W, h, '#5a5d62') + rect(0, y, W, 6, '#9aa0a8', 'opacity=".35"') + Array.from({ length: 5 }, (_, i) => rect(100 + i * 260, y - 6, 18, h + 12, '#3e4248')).join('');
  o += circ(820, 46, 14, '#8a2f24') + stroke('M806,46 l28,0 M820,32 l0,28', '#5a1a14', 4);
  o += stroke('M700,120 L700,190', '#111', 2) + ell(700, 200, 11, 14, dark ? '#fff0c8' : '#e8e2d0') + (dark ? ell(700, 210, 220, 160, '#ffe2a0', `opacity=".18" filter="url(#glow${ns})"`) : '');
  // the areaway window, high up: the street at pavement level outside
  o += rect(880, 140, 240, 120, '#0a0c10') + rect(892, 152, 216, 96, dark ? '#16243a' : '#8aa0b4');
  if (dark) o += rect(892, 152, 216, 96, '#ffcf7e', 'opacity=".12"');
  o += rect(892, 196, 216, 5, '#0a0c10') + rect(998, 152, 5, 96, '#0a0c10');
  o += grp(rect(930, 186, 26, 62, '#1d222b') + rect(966, 182, 26, 66, '#262c36'), `filter="url(#blur2${ns})" opacity=".7"`);
  // the boiler: a cast-iron hulk, its fire showing through the door
  o += rect(60, 280, 300, 360, '#2c2a2e', 'rx="24"') + rect(60, 280, 300, 40, '#3c3a40', 'rx="20"') + rect(80, 330, 260, 6, '#1a181c') + rect(80, 520, 260, 6, '#1a181c');
  o += rect(140, 420, 140, 70, '#ff8b3d', 'opacity=".85" rx="8"') + rect(150, 430, 120, 24, '#ffd38a', 'opacity=".6"') + ell(210, 460, 260, 170, '#ff8b3d', `opacity=".2" filter="url(#glow${ns})"`);
  o += rect(180, 0, 60, 280, '#3c3a40') + rect(180, 0, 10, 280, '#6a686e', 'opacity=".4"');
  // a shelf of paint cans; a mop bucket
  o += grp(rect(420, 300, 300, 10, '#4a3a2c') + rect(440, 250, 50, 50, '#8a9aaa') + rect(500, 256, 44, 44, '#b5402e') + rect(560, 248, 56, 52, '#c9bfa8') + rect(640, 258, 46, 42, '#6a8a4a'), `filter="url(#dof${ns})"`);
  o += rect(760, 560, 110, 80, '#d9b33a', 'rx="6"') + rect(840, 420, 8, 160, '#8a6a42');
  // the door to the stairs, ajar and lit
  if (lay.doorAjar) o += rect(420, 330, 160, 310, '#120f14') + path('M580,330 L640,316 L640,640 L580,640 Z', '#ffd98e', 'opacity=".55"') + path('M580,640 L640,640 L760,800 L560,800 Z', '#ffd98e', 'opacity=".15"');
  if (lay.pipe || lay.drip) o += rect(600, 120, 30, 320, '#4b4f56') + rect(600, 120, 8, 320, '#9aa0a8', 'opacity=".3"');
  if (lay.drip) o += `<g class="${c.reduced ? '' : 'r2-drip'}">${ell(615, 460, 4, 6, '#9fc6d8')}</g>` + ell(615, 700, 60, 12, '#2a4a5a', 'opacity=".6"');
  if (lay.entranceLight) o += ell(980, 640, 50, 16, '#ffb760', 'opacity=".5"') + path('M940,640 C950,620 1010,620 1020,640 Z', '#020304');
  if (lay.cement) o += cement(lay.cement, 900, 610);
  o += `<g id="bk${ns}"></g>`;
  // the floor: painted concrete, a drain
  o += rect(0, 640, W, 160, '#3a363a') + rect(0, 640, W, 160, '#000', `filter="url(#grit${ns})" opacity=".55"`) + rect(0, 640, W, 4, '#5a565c') + ell(220, 680, 260, 26, '#ff8b3d', 'opacity=".1"');
  o += ell(520, 730, 30, 10, '#0b0a0c') + stroke('M498,730 L542,730', '#2a282c', 3);
  if (lay.lockedLid) o += bin(ns, 980, 720, 'locked', c.key);
  if (lay.others) { const n = Math.min(3, lay.others); for (let i = 0; i < n; i += 1) o += otherRat([900, 320, 1080][i], [722, 716, 740][i], 0.55, { fur: i, flip: i % 2 === 0, ns, light: c.key, dim: 0.5 }); }
  if (lay.pups) for (let i = 0; i < Math.min(8, lay.pups); i += 1) o += pup(860 + (i % 4) * 42, 720 - Math.floor(i / 4) * 18, 0.9, true, {}, { light: c.key });
  return { back: o, front: '', G: 640, rat: [640, 756, 0.92], handled: ['wall', 'doorAjar', 'pipe', 'drip', 'entranceLight', 'cement', 'lockedLid', 'others', 'pups', 'boiler'], indoor: true, key: '#ffc07a' };
}

/* ------------------------------------------------------------------ a subway tunnel */
function tunnel(c) {
  const { ns, lay, r } = c;
  const vx = 600; const vy = 430;
  const ahead = lay.lightAhead;
  let o = rect(0, 0, W, H, '#070b0c');
  // the far end: a dark point, or light coming (a station, a train)
  o += ell(vx, vy, 140, 110, ahead ? '#e8e2c0' : '#14201f', `filter="url(#glow${ns})" opacity="${ahead ? 0.85 : 0.6}"`);
  if (ahead) o += ell(vx, vy, 40, 30, '#fffbe8');
  // ceiling beams and the column line, receding
  for (let d = 0; d < 14; d += 1) {
    const k = 1 / (1 + d * 0.32); const xl = vx - 640 * k; const xr = vx + 640 * k; const yt = vy - 470 * k; const yb = vy + 370 * k;
    o += rect(xl, yt, xr - xl, 18 * k + 2, '#1a2224', `opacity="${f(0.9 - d * 0.05)}"`);
    const cx = vx - 300 * k; o += rect(cx - 16 * k, yt, 32 * k, yb - yt, '#121a1b', `opacity="${f(0.95 - d * 0.05)}"`) + rect(cx - 16 * k, yt, 5 * k, yb - yt, ahead ? '#c8c2a0' : '#3a4a48', `opacity="${f(0.3 * k)}"`);
    if (d % 3 === 1) o += ell(xr - 30 * k, vy - 120 * k, 8 * k + 1, 6 * k + 1, '#ffd27a', `opacity="${f(0.8 - d * 0.04)}"`) + ell(xr - 30 * k, vy - 120 * k, 70 * k, 50 * k, '#ffd27a', `opacity="${f(0.18 - d * 0.01)}" filter="url(#glow${ns})"`);
  }
  // the right wall: cables in trays, a signal
  for (const yy of [250, 290, 326]) o += path(`M1200,${yy - 8} L${vx + 40},${f(perspY(vx + 40, yy - 8, 1200, vx, vy))} L${vx + 40},${f(perspY(vx + 40, yy + 8, 1200, vx, vy))} L1200,${yy + 8} Z`, '#0d1213') + stroke(`M1200,${yy - 8} L${vx + 40},${f(perspY(vx + 40, yy - 8, 1200, vx, vy))}`, '#3a4646', 1.2, 'opacity=".6"');
  o += rect(980, 320, 50, 110, '#0b0e0f', 'rx="8"') + circ(1005, 350, 12, ahead ? '#3a1210' : '#ff3b30') + circ(1005, 390, 12, ahead ? '#5aff8a' : '#0f2216');
  o += ell(1005, ahead ? 390 : 350, 50, 50, ahead ? '#5aff8a' : '#ff3b30', `opacity=".25" filter="url(#glow${ns})"`);
  if (lay.pipe) o += path(`M1200,180 L${vx + 30},${f(perspY(vx + 30, 180, 1200, vx, vy))} L${vx + 30},${f(perspY(vx + 30, 220, 1200, vx, vy))} L1200,240 Z`, '#3f4c4e');
  o += `<g id="bk${ns}"></g>`;
  // the track bed: ballast, ties, two rails catching the light, the covered third rail
  o += path(`M0,800 L${vx - 60},${vy + 20} L${vx + 60},${vy + 20} L1200,800 Z`, '#141a1a') + path(`M0,800 L${vx - 60},${vy + 20} L${vx + 60},${vy + 20} L1200,800 Z`, '#000', `filter="url(#grit${ns})" opacity=".7"`);
  for (let d = 0; d < 26; d += 1) {
    const k = 1 / (1 + d * 0.26); const y = vy + 20 + 360 * k; const hw = 420 * k;
    if (y < vy + 24) break;
    o += path(`M${f(vx - hw)},${f(y)} L${f(vx + hw)},${f(y)} L${f(vx + hw * 0.98)},${f(y - 14 * k)} L${f(vx - hw * 0.98)},${f(y - 14 * k)} Z`, '#2a2018');
  }
  const rail = (x0) => path(`M${x0 - 8},800 L${vx + (x0 - vx) * 0.06 - 1},${vy + 22} L${vx + (x0 - vx) * 0.06 + 1},${vy + 22} L${x0 + 8},800 Z`, '#3a3a3a') + stroke(`M${x0},796 L${vx + (x0 - vx) * 0.06},${vy + 22}`, ahead ? '#f0ead0' : '#9aa0a0', 2.4, 'opacity=".75"');
  o += rail(330) + rail(870);
  o += path(`M1200,700 L${vx + 80},${vy + 20} L${vx + 84},${vy + 16} L1200,670 Z`, '#c9a43e', 'opacity=".45"');
  if (lay.ledge) o += path(`M1200,560 L${vx + 120},${f(perspY(vx + 120, 560, 1200, vx, vy))} L${vx + 120},${f(perspY(vx + 120, 600, 1200, vx, vy))} L1200,610 Z`, '#2c3a3a') + stroke(`M1200,560 L${vx + 120},${f(perspY(vx + 120, 560, 1200, vx, vy))}`, '#6a7a7a', 2);
  if (lay.chipped) o += grp(rect(0, 0, 260, 54, '#c45a3e') + rect(-40, 54, 300, 54, '#a8452f') + rect(-80, 108, 340, 60, '#c45a3e') + rect(0, 0, 260, 8, '#e08a6a') + path('M210,0 L260,0 L260,36 Z', '#070b0c'), 'transform="translate(980 520)"');
  if (lay.others) { const n = Math.min(4, lay.others); for (let i = 0; i < n; i += 1) { const x = 470 + i * 80; const y = 520 + (i % 2) * 14; o += otherRat(x, y, 0.16, { fur: 2, flip: i % 2 === 1, ns, light: '#ffd27a', dim: 0.7 }) + ell(x + (i % 2 ? -18 : 18), y - 10, 2.4, 1.8, '#ffd27a'); } }
  return { back: o, front: '', G: vy + 20, rat: [600, 768, 0.9], handled: ['wall', 'lightAhead', 'pipe', 'ledge', 'chipped', 'others'], indoor: true, key: ahead ? '#f4f0dc' : '#e8c27a' };
}

/* ------------------------------------------------------------------ a station platform */
const BAND = { lm_station: ['#8a3324', '#d9a441'], ues_station: ['#2f6a4a', '#e0c766'], uws_station: ['#2f4f7a', '#d9a441'], penn: ['#6a2f2a', '#c9c3b6'] };
function platform(c) {
  const { ns, lay, dark, r } = c;
  if (lay.small || c.place === 'li_station') return liPlatform(c);
  const [band, band2] = BAND[c.place] ?? BAND.lm_station; const big = c.place === 'penn';
  let o = rect(0, 0, W, H, '#11171d');
  // the far wall: white tile, a mosaic band, a name tablet
  let wall = rect(0, 140, W, 400, '#d8d4c6');
  for (let y = 140; y < 540; y += 18) wall += rect(0, y, W, 1.4, '#9a978c', 'opacity=".5"');
  for (let x = 0; x < 1200; x += 36) wall += rect(x, 140, 1.4, 400, '#9a978c', 'opacity=".4"');
  wall += rect(0, 140, W, 400, '#000', `filter="url(#tex${ns})" opacity=".35"`);
  wall += rect(0, 250, W, 40, band) + rect(0, 250, W, 5, band2) + rect(0, 285, W, 5, band2);
  for (let x = 20; x < 1200; x += 60) wall += path(`M${x},262 l12,8 l-12,8 l-12,-8 Z`, band2, 'opacity=".7"');
  for (const x of [150, 720]) wall += rect(x, 330, 300, 90, band) + rect(x + 10, 340, 280, 70, band2, 'opacity=".25"') + rect(x, 330, 300, 90, 'none', `stroke="${band2}" stroke-width="5"`);
  wall += rect(0, 140, W, 400, `url(#fadeUp${ns})`, 'opacity=".45"');
  // ceiling, fluorescent tubes
  o += rect(0, 0, W, 150, big ? '#1c1f24' : '#232a30');
  for (let x = 60; x < 1200; x += 260) o += rect(x, 96, 160, 10, '#f2fbf0') + rect(x - 60, 80, 280, 50, '#e8f4e8', `opacity=".18" filter="url(#glow${ns})"`);
  o += `<g id="bk${ns}">${wall}</g>`;
  // the track pit between us and the wall
  o += rect(0, 540, W, 90, '#07090b') + rect(0, 556, W, 8, '#4a4a48') + rect(0, 600, W, 10, '#4a4a48') + stroke('M0,556 L1200,556 M0,600 L1200,600', '#b8b8b0', 1.6, 'opacity=".5"');
  // the train, if there is one: from a rat's height, a steel wall with a lit doorway
  if (lay.train === 'doors' || lay.train === true || lay.commuter) {
    const lirr = !!lay.commuter; const open = lay.train !== false;
    let t = rect(-20, -60, 1240, 696, lirr ? '#b9bfc4' : '#9aa3ab');
    for (let x = -20; x < 1220; x += 9) t += rect(x, -60, 3, 696, '#fff', 'opacity=".07"') + rect(x + 3, -60, 2, 696, '#000', 'opacity=".06"');
    t += rect(-20, -60, 1240, 696, `url(#fadeDown${ns})`, 'opacity=".35"') + rect(-20, 560, 1240, 76, '#5a6168') + rect(-20, 560, 1240, 4, '#c9ccd0', 'opacity=".5"');
    if (lirr) t += rect(-20, 470, 1240, 18, '#2f3a8a') + rect(-20, 492, 1240, 7, '#7a3aa0');
    else t += rect(-20, 120, 1240, 8, '#2a2e32', 'opacity=".5"');
    for (const x of [-10, 900]) t += rect(x, 110, 300, 240, '#0d1116') + rect(x + 10, 120, 280, 220, '#ffeec8', 'opacity=".85"') + rect(x + 10, 120, 280, 220, '#fff', 'opacity=".15"') + rect(x + 10, 230, 280, 6, '#0d1116') + grp(rect(x + 60, 190, 50, 150, '#2a2e34') + ell(x + 85, 180, 22, 26, '#2a2e34') + rect(x + 170, 200, 54, 140, '#3a3e44') + ell(x + 197, 188, 22, 26, '#3a3e44'), `filter="url(#blur2${ns})" opacity=".55"`);
    // the doorway: steel leaves slid back, warm light, a pole, under the seats, a pair of shoes
    t += rect(380, -60, 440, 696, '#1d2126');
    if (open) {
      t += rect(400, -60, 400, 700, '#fff3d6') + rect(400, -60, 400, 700, '#f2c47a', 'opacity=".22"');
      t += path('M400,560 L800,560 L760,480 L440,480 Z', '#b9b4a8') + path('M400,560 L800,560 L760,480 L440,480 Z', '#000', `filter="url(#grit${ns})" opacity=".3"`);
      t += rect(440, 380, 320, 100, '#e8dcc0') + rect(440, 380, 320, 46, lirr ? '#5a3a6a' : '#e0802a', 'opacity=".9"') + rect(450, 426, 300, 54, '#2a2e34', 'opacity=".25"');
      t += grp(rect(520, 330, 30, 150, '#2b3441') + rect(560, 330, 30, 150, '#2b3441') + rect(506, 470, 48, 14, '#111', 'rx="6"') + rect(552, 470, 48, 14, '#111', 'rx="6"'), `filter="url(#blur2${ns})" opacity=".75"`);
      t += rect(596, -60, 12, 620, '#d9dde0') + rect(596, -60, 4, 620, '#fff', 'opacity=".6"');
    }
    t += rect(380, -60, 22, 696, '#7a838b') + rect(798, -60, 22, 696, '#7a838b') + rect(392, -60, 8, 696, '#111', 'opacity=".55"') + rect(800, -60, 8, 696, '#111', 'opacity=".55"');
    o += t + rect(-20, 630, 1240, 8, '#030405');
    if (open) o += path('M400,644 L800,644 L960,800 L240,800 Z', '#fff3d6', 'opacity=".16"');
  }
  if (lay.train === 'leaving') {
    let t = '';
    for (let i = 0; i < 18; i += 1) t += rect(-40, 190 + i * 24, 1280, 14, i % 5 === 2 ? '#fff0c8' : '#9aa3ab', `opacity="${i % 5 === 2 ? 0.5 : 0.35}"`);
    o += grp(t, `filter="url(#far${ns})"`);
  }
  // the platform edge, yellow tactile strip, worn concrete; steel columns
  o += rect(0, 628, W, 16, '#9a978c') + rect(0, 644, W, 20, '#e2c24a') + Array.from({ length: 80 }, (_, i) => circ(8 + i * 15, 654, 2.6, '#b8961e')).join('');
  o += pavement(ns, 664, { vx: 600, top: '#55555a', bottom: '#202024', joints: '#1a1a1e', cross: [0.4] });
  for (let i = 0; i < 26; i += 1) o += ell(r() * 1200, 680 + r() * 110, 6 + r() * 8, 3 + r() * 3, '#1e1e22', 'opacity=".6"');
  for (const x of big ? [60, 380, 820, 1140] : [120, 1080]) o += rect(x - 22, 0, 44, 664, big ? '#2f4f7a' : '#2b3a32') + rect(x - 22, 0, 8, 664, '#fff', 'opacity=".08"') + rect(x - 30, 0, 60, 18, '#1a1f24') + rect(x - 30, 650, 60, 14, '#1a1f24');
  if (big && !lay.train && !lay.commuter) o += grp(rect(280, 470, 46, 190, '#26303c') + rect(340, 476, 46, 184, '#3a3040') + rect(900, 480, 46, 180, '#2a3a2c') + rect(960, 474, 46, 186, '#26303c'), `filter="url(#far${ns})" opacity=".8"`);
  return { back: o, front: '', G: 664, rat: [600, 762, 0.9], handled: ['train', 'commuter', 'small'], indoor: true, key: '#e8f0dc' };
}
function liPlatform(c) {
  const { ns, lay, dark, r, season } = c;
  let o = rect(0, 0, W, H, `url(#sky${ns})`);
  if (dark) for (let i = 0; i < 60; i += 1) o += circ(r() * 1200, r() * 360, 0.8 + r() * 1.3, '#f4f6ff', `opacity="${f(0.3 + r() * 0.5)}"`);
  o += grp(tree(ns, r, 160, 520, 360, season) + tree(ns, r, 420, 520, 300, season) + tree(ns, r, 980, 520, 380, season), `filter="url(#far${ns})" opacity=".85"`);
  // the canopy over the far platform, sodium lights
  let far = rect(0, 380, W, 16, '#2a2d33') + rect(0, 520, W, 40, '#6a6a66');
  for (let x = 40; x < 1200; x += 200) far += rect(x, 396, 10, 124, '#2a2d33');
  if (dark) for (let x = 140; x < 1200; x += 200) far += ell(x, 400, 6, 5, '#ffd98c') + ell(x, 430, 80, 50, '#ffd98c', `opacity=".25" filter="url(#glow${ns})"`);
  o += `<g id="bk${ns}" filter="url(#dof${ns})">${far}</g>`;
  o += rect(0, 560, W, 70, '#1a1714');
  for (let i = 0; i < 60; i += 1) o += circ(r() * 1200, 566 + r() * 60, 2 + r() * 3, '#3a3530');
  o += rect(0, 576, W, 6, '#5a5550') + rect(0, 606, W, 8, '#5a5550');
  if (lay.commuter || lay.train) {
    let t = rect(-20, 250, 1240, 380, '#c3c8cc') + rect(-20, 470, 1240, 14, '#3b3f9a') + rect(-20, 488, 1240, 6, '#7a3aa0');
    for (const x of [60, 880]) t += rect(x, 300, 220, 130, dark ? '#ffeec8' : '#9ab0c4', 'opacity=".85"');
    t += rect(420, 290, 340, 340, lay.train === false ? '#7a838b' : '#fff3d6') + rect(400, 280, 20, 350, '#7a838b') + rect(760, 280, 20, 350, '#7a838b');
    o += grp(t, `filter="url(#dof${ns})"`);
  }
  o += rect(0, 628, W, 14, '#9a978c') + rect(0, 642, W, 18, '#e2c24a');
  o += pavement(ns, 660, { vx: 600, top: '#5a5a58', bottom: '#222220', cross: [0.45] });
  if (season === 'winter') o += path('M0,800 L0,770 C300,756 900,770 1200,760 L1200,800 Z', '#dfe7ee');
  return { back: o, front: '', G: 660, rat: [600, 762, 0.9], handled: ['train', 'commuter', 'small'], key: dark ? '#ffd98c' : '#fff6e2' };
}

export const INSIDE = { nest, basement, tunnel, platform };
