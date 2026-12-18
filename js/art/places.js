/**
 * places.js — The outdoor places, each drawn from a rat's height (the horizon sits low, the
 * city towers): a Lower Manhattan street, an alley behind restaurants, the foot of a shop,
 * red brick steps, a construction site, a park at night, the Great Lawn by day, and a Long
 * Island back yard.
 *
 * Each place takes the scene context `c` and returns
 *   { back, front, G, rat: [x, y, scale], handled: [...layer keys it drew itself] }.
 * Layers it does not draw are drawn generically by art.js.
 */
import { W, H, f, rnd, rect, circ, ell, path, stroke, grp, mix, lamp, bricks, windowLight, Batch } from './kit.js';
import { farCity, perspBricks, perspY, pavement, puddle, fireEscape, windows, pool, leaves, grass, tree, shrub } from './build.js';
import { cat, hawk, dog, bin, bags, takeout, crumbs, pizza, crust, broom, cones, headlights, cement } from './props.js';
import { otherRat, pup } from './rat.js';
import { shreds } from './inside.js';

const sky = (ns) => rect(0, 0, W, H, `url(#sky${ns})`);
const txt = (x, y, s, fill, size, extra = '') => `<text x="${x}" y="${y}" fill="${fill}" font-family="Helvetica Neue, Arial, sans-serif" font-weight="700" font-size="${size}" ${extra}>${s}</text>`;

/* ------------------------------------------------------------------ a city street */
function shopWindow(ns, r, x, y, w, h, { lit, kind = 0, gate = false }) {
  let o = rect(x - 8, y - 8, w + 16, h + 16, '#0a0c10');
  if (gate) {
    o += rect(x, y, w, h, '#4a525c');
    for (let k = 8; k < h; k += 11) o += rect(x, y + k, w, 4, '#353c45');
    o += stroke(`M${x + w * 0.2},${y + h * 0.5} c20,-30 50,-10 70,-30 c10,20 40,10 60,-6`, ['#c25a8a', '#4aa0c0', '#d9b44a'][kind % 3], 7, 'opacity=".55"');
    return o;
  }
  o += rect(x, y, w, h, lit ? '#e8a95a' : '#1a2232');
  if (lit) {
    const G = new Batch();
    for (let k = 0; k < 3; k += 1) { // shelves of goods
      const sy = y + 26 + k * (h - 40) / 3;
      o += rect(x + 8, sy + 22, w - 16, 4, '#5a3a1e');
      for (let i = 0; i < w / 14 - 1; i += 1) { const gy = Math.round(sy + r() * 8); const gh = Math.round(22 - r() * 8); G.add(`fill="${['#b5402e', '#e9d8a8', '#3d6a8a', '#c9a43e', '#6a8a4a'][(r() * 5) | 0]}"`, `M${Math.round(x + 10 + i * 14)} ${gy}h10v${gh}h-10z`); }
    }
    o += G.out('opacity=".75"');
    o += rect(x, y, w, h, '#fff1c8', 'opacity=".12"') + rect(x, y, w * 0.18, h, '#fff', 'opacity=".07"');
    o += rect(x - 40, y - 20, w + 80, h + 60, '#ffb760', `opacity=".16" filter="url(#glow${ns})"`);
  }
  return o + rect(x + w / 2 - 2, y, 4, h, '#0a0c10');
}
function awning(x, y, w, col, col2) {
  let o = path(`M${x},${y} L${x + w},${y} L${x + w + 24},${y + 54} L${x - 24},${y + 54} Z`, col);
  for (let i = 0; i < w / 36; i += 1) o += path(`M${x + i * 36},${y} L${x + i * 36 + 18},${y} L${x + i * 36 + 18 + 24 * ((i * 36) / w - 0.5)},${y + 54} L${x + i * 36 + 24 * ((i * 36) / w - 0.5) - 6},${y + 54} Z`, col2, 'opacity=".6"');
  return o + rect(x - 24, y + 54, w + 48, 8, mix(col, '#000000', 0.4));
}

function street(c) {
  const { ns, lay, dark } = c; const r = rnd(17);
  if (c.li) return suburb(c);
  const lit = dark && !lay.closedWindows;
  let o = sky(ns) + farCity(ns, 31, { y: 40, h: 300, dark, spire: c.hood === 'mid' });
  // across the street: a block of walk-ups, shops on the ground floor
  let b = '';
  const blocks = [[-30, 330, [110, 44, 32]], [300, 260, [150, 128, 104]], [560, 320, [92, 40, 30]], [880, 360, [118, 112, 104]]];
  blocks.forEach(([x, w, base], i) => {
    b += bricks(ns, x, -40, w, 590, { base, seed: 40 + i, bh: 20, bw: 50, vary: 0.35 });
    b += rect(x, -40, w, 590, '#000', 'opacity=".25"') + rect(x, -40, w, 16, '#0a0c10') + rect(x - 6, 370, w + 12, 14, '#20160f');
    b += windows(ns, r, x + 30, 40, Math.floor((w - 40) / 80), 3, { w: 46, h: 64, gx: 34, gy: 46, lit: dark ? 0.38 : 0, dark });
    if (i === 0 || i === 2) b += fireEscape(x + 22, 118, Math.min(w - 50, 230), 3, 110);
    const sx = x + 22; const sw = w - 44;
    b += shopWindow(ns, r, sx, 410, sw, 132, { lit, kind: i, gate: !!lay.closedWindows });
  });
  b += awning(600, 380, 240, '#1d4a33', '#e9e1cf') + awning(910, 380, 300, '#6d1f1f', '#d9cbb0');
  if (lit) b += txt(54, 404, 'OPEN', '#ff4a5a', 26, `opacity=".9" filter="url(#blur2${ns})"`) + txt(54, 404, 'OPEN', '#ffb0b4', 26);
  o += `<g id="bk${ns}">${b}</g>`;
  // the far kerb and the road, compressed by the low eye
  o += rect(0, 546, W, 10, '#5a616c') + rect(0, 556, W, 64, '#14181f');
  if (lit || c.wet) for (const [x, w, col] of [[40, 240, '#ffb760'], [320, 200, '#ffcf7e'], [600, 260, '#ffb760'], [900, 280, '#f6c46e']]) o += rect(x, 560, w, 56, col, `opacity="${c.wet ? 0.22 : 0.08}" filter="url(#blur2${ns})"`);
  if (lay.crossroads) for (let i = 0; i < 12; i += 1) o += path(`M${80 + i * 96},564 L${128 + i * 96},564 L${110 + i * 110},614 L${44 + i * 110},614 Z`, '#d8d2c2', 'opacity=".45"');
  if (lay.cars) {
    for (const [x, col] of [[-40, '#10141b'], [520, '#191d26']]) {
      o += path(`M${x},560 C${x + 20},520 ${x + 90},500 ${x + 170},498 C${x + 250},496 ${x + 300},520 ${x + 380},530 C${x + 410},536 ${x + 420},548 ${x + 420},566 L${x},566 Z`, col)
        + path(`M${x + 110},504 L${x + 250},502 L${x + 290},528 L${x + 96},530 Z`, '#2a3444', 'opacity=".8"') + circ(x + 80, 566, 26, '#050608') + circ(x + 330, 566, 26, '#050608')
        + ell(x + 414, 544, 6, 4, '#ff3b30', 'opacity=".8"');
    }
  }
  if (lay.longStreet) for (let i = 0; i < 6; i += 1) { const t = i / 6; o += ell(640 - 300 * (1 - t), 470 + 70 * t, 22 * (1 - t) + 4, 10 * (1 - t) + 2, '#ffd98c', `opacity="${f(0.8 - t * 0.4)}" filter="url(#blur2${ns})"`); }
  // this side: the kerb edge and the pavement the rat stands on
  o += rect(0, 616, W, 10, '#7d8590') + stroke('M0,616 L1200,616', '#c9ced6', 2, 'opacity=".5"');
  o += pavement(ns, 626, { vx: 640, wet: c.wet });
  if (lay.curb) o += rect(0, 640, W, 46, '#6b737e') + rect(0, 640, W, 6, '#aab1ba') + rect(0, 686, W, 114, '#191d24') + rect(120, 700, 220, 40, '#07090c') + Array.from({ length: 9 }, (_, i) => rect(130 + i * 24, 704, 10, 32, '#2b3038')).join('');
  if (dark) o += lamp(ns, 150, 250, 700) + rect(134, 640, 32, 60, '#0a0c10') + rect(126, 690, 48, 12, '#0a0c10') + pool(ns, 300, 720, 420, 90);
  if (lay.puddle) o += puddle(ns, 520, 730, 250, 34, { refId: `bk${ns}`, mirror: 620, glow: dark ? '#ffc778' : null, reduced: c.reduced });
  if (lay.dryPuddle) o += puddle(ns, 520, 730, 230, 30, { dry: true });
  if (lay.bags) o += bags(ns, 880, 700, c.key) + bags(ns, 1000, 712, c.key) + bags(ns, 940, 690, c.key);
  if (lay.bins) o += bin(ns, 1000, 700, lay.bins === 'empty' ? 'open' : lay.bins, c.key);
  if (lay.lockedLid && !lay.bins) o += bin(ns, 1000, 700, 'locked', c.key);
  if (lay.takeout) o += takeout(ns, lay.takeout === 'spilled');
  if (lay.pizza) o += pizza(ns);
  if (lay.emptyBox) o += path('M840,716 L990,716 L1004,636 L826,636 Z', '#c9b48e') + path('M826,636 L1004,636 L986,612 L842,612 Z', '#b09a72') + path('M842,612 L986,612 L960,590 L866,590 Z', '#d9c6a0') + stroke('M860,680 L980,680', '#8a7454', 2);
  let front = '';
  if (lay.headlights) front += headlights(ns);
  return { back: o, front, G: 626, rat: [640, 752, 0.95], handled: ['bags', 'bins', 'lockedLid', 'takeout', 'pizza', 'emptyBox', 'puddle', 'dryPuddle', 'headlights', 'cars', 'curb', 'crossroads', 'longStreet', 'closedWindows'] };
}

/** Long Island: low houses, lawns, wires on poles; the sky is darker and has stars. */
function suburb(c) {
  const { ns, lay, dark, r } = c;
  let o = sky(ns);
  if (dark) for (let i = 0; i < 60; i += 1) o += circ(r() * 1200, r() * 380, 0.8 + r() * 1.4, '#f4f6ff', `opacity="${f(0.3 + r() * 0.5)}"`);
  o += grp(tree(ns, r, 120, 520, 360, c.season) + tree(ns, r, 1080, 520, 320, c.season), `filter="url(#far${ns})" opacity=".8"`);
  let b = '';
  for (const [x, w, col] of [[60, 360, '#8d9297'], [520, 300, '#a39a86'], [880, 360, '#7f8a91']]) {
    b += path(`M${x - 20},360 L${x + w / 2},250 L${x + w + 20},360 Z`, '#2a2d33') + rect(x, 360, w, 170, col);
    for (let k = 368; k < 530; k += 12) b += rect(x, k, w, 2, '#000', 'opacity=".14"');
    b += windowLight(ns, x + 40, 400, 70, 60, dark && r() < 0.6) + windowLight(ns, x + w - 110, 400, 70, 60, dark && r() < 0.5);
    b += rect(x + w / 2 - 30, 430, 60, 100, '#3a2a20') + (dark ? ell(x + w / 2 + 40, 430, 8, 8, '#ffd98c') + ell(x + w / 2 + 40, 430, 60, 40, '#ffd98c', `opacity=".2" filter="url(#glow${ns})"`) : '');
  }
  o += `<g id="bk${ns}" filter="url(#dof${ns})">${b}</g>` + rect(0, 528, W, 40, '#2c3a2a') + rect(0, 566, W, 70, '#1a1d22');
  o += rect(70, 120, 10, 450, '#1e1712') + stroke('M0,150 C300,190 900,170 1200,150', '#0c0c0e', 2) + stroke('M0,170 C300,210 900,190 1200,172', '#0c0c0e', 1.6);
  o += pavement(ns, 636, { vx: 640, top: '#3a3f47', bottom: '#15181d', cross: [] }) + rect(0, 632, W, 6, '#5a5f66');
  o += rect(980, 560, 12, 120, '#2a2420') + rect(950, 530, 70, 40, '#3c3f46', 'rx="10"');
  if (lay.puddle) o += puddle(ns, 520, 730, 240, 30, { refId: `bk${ns}`, mirror: 600, reduced: c.reduced });
  if (lay.dryPuddle) o += puddle(ns, 520, 730, 230, 30, { dry: true });
  if (lay.bins || lay.lockedLid) o += bin(ns, 860, 700, lay.lockedLid ? 'locked' : lay.bins === 'empty' ? 'open' : lay.bins ?? 'closed', c.key);
  if (lay.bags) o += bags(ns, 1020, 712, c.key);
  if (lay.emptyBox) o += path('M840,716 L990,716 L1004,636 L826,636 Z', '#c9b48e') + path('M826,636 L1004,636 L986,612 L842,612 Z', '#b09a72');
  return { back: o, front: lay.headlights ? headlights(ns) : '', G: 636, rat: [640, 752, 0.95], handled: ['bins', 'lockedLid', 'bags', 'puddle', 'dryPuddle', 'emptyBox', 'headlights', 'cars', 'crossroads', 'longStreet', 'curb'] };
}

/* ------------------------------------------------------------------ an alley */
function alley(c) {
  const { ns, lay, dark, r } = c;
  const vx = 600; const vy = 520; const li = c.li;
  let o = sky(ns);
  // the far end: a street, lit (or a dark wall at dawn)
  const exit = lay.exitLight || lay.cat === 'watching' || lay.cat === 'away';
  let far = rect(450, 300, 300, 290, dark ? (exit ? '#3b4658' : '#1a2232') : '#8a98a6');
  far += rect(470, 330, 60, 80, dark ? '#ffcf7e' : '#c8d2da', `opacity="${dark ? 0.8 : 0.6}"`) + rect(600, 320, 70, 90, dark ? '#f2b064' : '#c8d2da', 'opacity=".6"');
  if (exit) far += ell(600, 560, 200, 60, '#ffd98e', `opacity=".45" filter="url(#glow${ns})"`) + rect(450, 520, 300, 70, '#ffd98e', 'opacity=".25"');
  o += grp(far, `filter="url(#far${ns})"`);
  // the two walls, running to the far end
  const lw = { xn: 0, xf: 470, vx, vy, yTop: -60, yBot: 800 };
  const rw = { xn: 1200, xf: 730, vx, vy, yTop: -60, yBot: 800 };
  let walls = '';
  if (li) {
    walls += path(`M0,-60 L470,${f(perspY(470, -60, 0, vx, vy))} L470,${f(perspY(470, 800, 0, vx, vy))} L0,800 Z`, '#8d8f8c');
    for (let yn = -40; yn < 800; yn += 34) walls += stroke(`M0,${yn} L470,${f(perspY(470, yn, 0, vx, vy))}`, '#5d5f5c', 2.4);
    walls += path(`M1200,-60 L730,${f(perspY(730, -60, 1200, vx, vy))} L730,${f(perspY(730, 800, 1200, vx, vy))} L1200,800 Z`, '#5a4634');
    for (let d = 0; d < 26; d += 1) { const x = vx + (1200 - vx) / (1 + d * 0.11); walls += stroke(`M${f(x)},${f(perspY(x, 120, 1200, vx, vy))} L${f(x)},${f(perspY(x, 800, 1200, vx, vy))}`, '#2f241a', 2); }
  } else {
    walls += perspBricks(ns, { ...lw, seed: 7, base: [112, 44, 32] }) + perspBricks(ns, { ...rw, seed: 9, base: [96, 40, 30], shade: 0.08 });
    // a drainpipe down the right wall, an air conditioner jutting from the left
    walls += rect(1040, -60, 22, 860, '#2a2d33') + rect(1040, -60, 6, 860, '#8a9098', 'opacity=".25"');
    for (const yy of [120, 380, 640]) walls += rect(1034, yy, 34, 10, '#1a1c20');
    // a kitchen vent breathing steam on the left
    walls += path(`M60,120 L160,${f(perspY(160, 120, 0, vx, vy))} L160,${f(perspY(160, 200, 0, vx, vy))} L60,200 Z`, '#2e3236') + stroke('M70,140 L150,148 M70,160 L150,166 M70,180 L150,184', '#15181b', 4);
    if (!c.reduced && dark) walls += `<g class="r2-steam">${ell(150, 90, 60, 40, '#cfd8e2', `opacity=".12" filter="url(#glow${ns})"`)}</g>`;
  }
  // the back door on the left wall, a caged bulb over it
  const dx0 = 140; const dx1 = 260;
  const P = (x, yn) => `${x},${f(perspY(x, yn, 0, vx, vy))}`;
  const open = lay.doorOpen || lay.doorAjar; const glowOn = lay.doorLight !== false && (open || lay.doorLight || dark);
  walls += path(`M${P(dx0 - 14, 370)} L${P(dx1 + 14, 370)} L${P(dx1 + 14, 800)} L${P(dx0 - 14, 800)} Z`, '#2b2622');
  walls += path(`M${P(dx0, 390)} L${P(dx1, 390)} L${P(dx1, 800)} L${P(dx0, 800)} Z`, open ? '#ffcf7e' : '#3a2f28');
  if (open) walls += path(`M${P(dx1, 390)} L${dx1 + (lay.doorAjar ? 30 : 70)},${f(perspY(dx1, 390, 0, vx, vy) - 20)} L${dx1 + (lay.doorAjar ? 30 : 70)},${f(perspY(dx1, 800, 0, vx, vy) + 24)} L${P(dx1, 800)} Z`, '#4a3a2e');
  else walls += stroke(`M${P(dx0 + 12, 600)} L${P(dx0 + 22, 600)}`, '#c9a43e', 4);
  if (glowOn) walls += ell(dx0 + 60, perspY(dx0 + 60, 340, 0, vx, vy), 12, 10, '#ffd98c') + ell(dx0 + 60, perspY(dx0 + 60, 340, 0, vx, vy), 120, 90, '#ffd98c', `opacity=".3" filter="url(#glow${ns})"`);
  // the shutter on the right wall
  if (lay.shutter || lay.papered) {
    const s0 = 1010; const s1 = 830;
    walls += path(`M${s0},${f(perspY(s0, 380, 1200, vx, vy))} L${s1},${f(perspY(s1, 380, 1200, vx, vy))} L${s1},${f(perspY(s1, 800, 1200, vx, vy))} L${s0},${f(perspY(s0, 800, 1200, vx, vy))} Z`, '#59616d');
    for (let yn = 392; yn < 800; yn += 16) walls += stroke(`M${s0},${f(perspY(s0, yn, 1200, vx, vy))} L${s1},${f(perspY(s1, yn, 1200, vx, vy))}`, '#3d444f', 3);
    if (lay.papered) walls += path(`M990,${f(perspY(990, 470, 1200, vx, vy))} L880,${f(perspY(880, 470, 1200, vx, vy))} L880,${f(perspY(880, 640, 1200, vx, vy))} L990,${f(perspY(990, 640, 1200, vx, vy))} Z`, '#ece4d2', 'opacity=".95"') + stroke(`M975,${f(perspY(975, 500, 1200, vx, vy))} L895,${f(perspY(895, 500, 1200, vx, vy))} M975,${f(perspY(975, 540, 1200, vx, vy))} L895,${f(perspY(895, 540, 1200, vx, vy))} M975,${f(perspY(975, 580, 1200, vx, vy))} L920,${f(perspY(920, 580, 1200, vx, vy))}`, '#6a6458', 4);
  }
  o += `<g id="bk${ns}">${walls}</g>`;
  // the ground between the walls: wet asphalt, a drain in the middle
  const gy = perspY(470, 800, 0, vx, vy);
  o += path(`M0,800 L470,${f(gy)} L730,${f(gy)} L1200,800 Z`, '#1f242c') + path(`M0,800 L470,${f(gy)} L730,${f(gy)} L1200,800 Z`, '#000', `filter="url(#grit${ns})" opacity=".55"`);
  o += path(`M0,800 L470,${f(gy)} L730,${f(gy)} L1200,800 Z`, `url(#fadeDown${ns})`, 'opacity=".5" transform="scale(1 -1) translate(0 -1400)"');
  o += ell(600, 700, 50, 12, '#06080a') + stroke('M560,700 L640,700 M570,694 L630,694 M570,706 L630,706', '#2a3038', 3);
  if (open || glowOn) o += path(`M${P(dx1, 800)} L${P(dx0, 800)} L240,800 L620,800 Z`, '#ffcf7e', `opacity="${open ? 0.3 : 0.1}" filter="url(#blur2${ns})"`);
  if (exit || c.wet) o += puddle(ns, 620, 760, 180, 22, { refId: `bk${ns}`, mirror: 600, glow: exit ? '#ffd98e' : null, reduced: c.reduced });
  if (lay.dryPuddle) o += puddle(ns, 620, 760, 180, 22, { dry: true });
  // what is in the alley
  if (lay.bins || lay.lockedLid) o += bin(ns, 860, 712, lay.lockedLid ? 'locked' : lay.bins === 'empty' ? 'open' : lay.bins, c.key) + (lay.bins === 'empty' ? '' : '');
  if (lay.bags) o += bags(ns, 740, 712, c.key) + bags(ns, 1040, 724, c.key);
  if (lay.scraps) o += crumbs(rnd(9), 16, 420, 700, 380, 60);
  if (lay.crust) o += crust();
  if (lay.cat === 'watching') o += cat(ns, 'watching', 600, 586, 0.62, c.key);
  if (lay.cat === 'away') o += cat(ns, 'away', 640, 584, 0.9, c.key);
  if (lay.rival) o += otherRat(930, 752, 0.72, { flip: true, fur: 2, dim: 0.3, ns, light: c.key });
  let front = '';
  if (lay.cat === 'pounce') front += cat(ns, 'pounce', 300, 740, 1.35, c.key);
  if (lay.cat === 'shadow') front += cat(ns, 'shadow', 980, 800, 1.9);
  if (lay.broom) front += broom(ns, 300, 790, 22);
  return { back: o, front, G: gy, rat: [600, 760, 0.95], handled: ['wall', 'bins', 'lockedLid', 'bags', 'scraps', 'crust', 'cat', 'rival', 'broom', 'shutter', 'papered', 'doorOpen', 'doorAjar', 'doorLight', 'exitLight', 'dryPuddle'] };
}

/* ------------------------------------------------------------------ the foot of a shop */
function shopfront(c) {
  const { ns, lay, dark, r } = c;
  let o = sky(ns);
  o += bricks(ns, 0, -40, W, 700, { base: [104, 42, 30], seed: 5, bh: 22, bw: 56 });
  o += rect(0, -40, W, 700, `url(#fadeUp${ns})`, 'opacity=".5"');
  // pilasters and the sign band
  o += rect(0, 200, 170, 460, '#2a1a14', 'opacity=".5"') + rect(1030, 200, 170, 460, '#2a1a14', 'opacity=".5"') + rect(160, 200, 14, 430, '#000', 'opacity=".35"') + rect(1026, 200, 14, 430, '#000', 'opacity=".35"');
  o += rect(150, 214, 900, 76, '#123a2b') + rect(150, 214, 900, 5, '#c9a43e') + rect(150, 285, 900, 5, '#c9a43e') + rect(150, 214, 900, 76, `url(#fadeUp${ns})`) + rect(170, 228, 860, 48, 'none', 'stroke="#c9a43e" stroke-width="1.5" opacity=".6"');
  if (dark) o += rect(150, 290, 900, 26, '#ffcf7e', `opacity=".16" filter="url(#glow${ns})"`);
  // the window and door behind the shutter
  const sh = lay.shutter ?? (dark ? 'down' : 'up');
  const sy = { up: 310, rising: 410, half: 500, down: 620 }[sh] ?? 620;
  const inside = sh !== 'down' || lay.doorGap;
  o += rect(190, 300, 820, 330, '#0b0c10');
  let shop = rect(200, 310, 800, 310, inside ? '#e8a95a' : '#141a24');
  if (inside) {
    const G = new Batch();
    for (let k = 0; k < 3; k += 1) {
      const yy = 316 + k * 96; shop += rect(220, yy + 60, 760, 6, '#5a3a1e');
      for (let i = 0; i < 52; i += 1) { const gy = Math.round(yy + 18 + r() * 14); const gh = Math.round(42 - r() * 14); G.add(`fill="${['#b5402e', '#e9d8a8', '#3d6a8a', '#c9a43e', '#6a8a4a', '#d96a3a'][(r() * 6) | 0]}"`, `M${Math.round(224 + i * 14.4)} ${gy}h11v${gh}h-11z`); }
    }
    shop += G.out('opacity=".72"');
    shop += rect(200, 310, 800, 310, '#fff1c8', 'opacity=".12"') + rect(560, 310, 120, 310, '#3a2a1c', 'opacity=".35"') + rect(200, 310, 800, 310, `url(#fadeDown${ns})`, 'opacity=".3"');
  }
  o += shop;
  // the shutter, corrugated steel
  o += rect(200, 310, 800, sy - 310, '#646d79');
  for (let k = 318; k < sy; k += 14) o += rect(200, k, 800, 5, '#454d58') + rect(200, k + 5, 800, 2, '#8a939e', 'opacity=".35"');
  o += rect(200, sy - 10, 800, 10, '#2f353d');
  if (sh === 'down') o += stroke('M300,470 c40,-60 100,-20 140,-60 c20,40 80,20 120,-10 M640,540 c30,-30 80,0 120,-30', '#c25a8a', 9, 'opacity=".45"') + stroke('M700,420 l60,40 l40,-50', '#4aa0c0', 8, 'opacity=".4"') + rect(200, 310, 800, sy - 310, `url(#fadeUp${ns})`, 'opacity=".35"');
  if (lay.doorGap) o += rect(200, 604, 800, 16, '#ffd98e', 'opacity=".95"') + rect(200, 600, 800, 40, '#ffd98e', `opacity=".35" filter="url(#glow${ns})"`);
  // the stone base and the crack at its foot: the way in
  o += rect(180, 630, 840, 30, '#5a5650') + rect(180, 630, 840, 4, '#8a857c');
  const crackOpen = lay.crack !== false && !lay.cement;
  if (crackOpen) o += path('M690,660 L752,654 L800,662 L786,676 L708,678 Z', '#020305') + (lay.entranceLight ? ell(745, 668, 50, 14, '#ffb760', 'opacity=".55"') : '');
  if (lay.cement) o += cement(lay.cement, 650, 640);
  o += `<g id="bk${ns}"></g>`;
  // the pavement, and the steel cellar doors set into it
  o += pavement(ns, 660, { vx: 600, wet: c.wet });
  o += path('M140,690 L470,690 L520,800 L40,800 Z', '#3d4148') + path('M300,690 L310,690 L290,800 L276,800 Z', '#1a1d22');
  for (let i = 0; i < 40; i += 1) { const t = r(); const yy = 700 + r() * 96; const xl = 140 - (yy - 690) * 0.9; const xr = 470 + (yy - 690) * 0.45; o += path(`M${f(xl + t * (xr - xl))},${f(yy)} l6,-3 l6,3 l-6,3 Z`, '#8a909a', 'opacity=".35"'); }
  o += stroke('M140,690 L470,690', '#aab1ba', 2, 'opacity=".5"');
  if (sh !== 'down') o += path(`M200,${sy} L1000,${sy} L1180,800 L20,800 Z`, '#ffcf7e', `opacity="${lay.lightBeam ? 0.22 : 0.1}"`);
  if (lay.lightBeam) o += path(`M300,${sy} L900,${sy} L1100,800 L100,800 Z`, `url(#beam${ns})`, 'opacity=".35"');
  if (dark && !inside) o += pool(ns, 940, 740, 380, 70) + rect(1120, 300, 80, 420, '#ffd98c', `opacity=".05" filter="url(#glow${ns})"`);
  if (lay.others) for (let i = 0; i < Math.min(3, lay.others); i += 1) o += otherRat(380 + i * 210, 720 - i * 6, 0.42, { fur: i % 3, flip: i === 1, ns, light: c.key, dim: 0.5 });
  if (lay.pups) for (let i = 0; i < Math.min(8, lay.pups); i += 1) o += pup(700 + (i % 4) * 40, 700 + Math.floor(i / 4) * 16, 0.9, true, {}, { light: c.key });
  if (lay.lockedLid) o += bin(ns, 1030, 730, 'locked', c.key);
  if (lay.dryPuddle) o += puddle(ns, 900, 760, 160, 22, { dry: true });
  return { back: o, front: '', G: 660, rat: c.pose === 'peek' ? [690, 704, 0.7] : [700, 760, 0.92], handled: ['wall', 'shutter', 'doorGap', 'cement', 'crack', 'entranceLight', 'lightBeam', 'others', 'pups', 'lockedLid', 'dryPuddle'] };
}

/* ------------------------------------------------------------------ red brick steps */
function steps(c) {
  const { ns, lay, dark, r } = c;
  let o = sky(ns) + grp(farCity(ns, 41, { y: 120, h: 240, dark }), 'transform="translate(0 30)"');
  let b = '';
  const fac = 'M330,0 L960,0 L960,560 L330,560 Z';
  b += path(fac, '#5a2a20') + `<clipPath id="fac${ns}"><path d="${fac}"/></clipPath><g clip-path="url(#fac${ns})">${bricks(ns, 330, -100, 630, 660, { base: [120, 48, 34], seed: 12, bh: 23, bw: 60 })}</g>`;
  b += rect(330, -90, 630, 92, '#4a2018') + rect(330, 0, 630, 560, `url(#fadeUp${ns})`, 'opacity=".55"');
  // door: recess, panels, warm transom
  b += rect(560, 140, 210, 220, '#1a0f0c') + rect(574, 150, 182, 34, dark ? '#ffcc7a' : '#c8b490', `opacity="${dark ? 0.9 : 0.6}"`);
  if (dark) b += rect(560, 130, 210, 80, '#ffcc7a', `opacity=".35" filter="url(#glow${ns})"`);
  for (let i = 1; i < 6; i += 1) b += rect(574 + i * 30, 150, 3, 34, '#5a3a22');
  for (const x of [584, 672]) b += rect(x, 190, 74, 166, '#2c1914') + rect(x + 12, 202, 50, 62, '#24140f') + rect(x + 12, 276, 50, 70, '#24140f');
  b += circ(662, 280, 4, '#c79a52') + rect(540, 124, 250, 18, '#3b2a24') + rect(532, 116, 266, 10, '#4a362e');
  b += windows(ns, r, 380, 10, 1, 1, { w: 110, h: 90, lit: 0.7, dark }) + windows(ns, r, 810, 10, 1, 1, { w: 110, h: 90, lit: 0.3, dark });
  // the stoop
  const st = [{ y: 360, h: 56, x0: 520, x1: 820, d: 18 }, { y: 416, h: 58, x0: 480, x1: 860, d: 22 }, { y: 474, h: 60, x0: 440, x1: 900, d: 26 }, { y: 534, h: 62, x0: 400, x1: 940, d: 30 }];
  st.forEach((s, k) => {
    b += path(`M${s.x0 - s.d},${s.y} L${s.x1 + s.d},${s.y} L${s.x1},${s.y + 12} L${s.x0},${s.y + 12} Z`, '#c97a5c') + stroke(`M${s.x0 - s.d},${s.y} L${s.x1 + s.d},${s.y}`, '#f0b48c', 2, 'opacity=".7"');
    b += rect(s.x0, s.y + 12, s.x1 - s.x0, s.h - 12, '#7c3324');
    for (let row = 0; row < 2; row += 1) {
      let xx = s.x0 - ((row + k) % 2) * 24;
      while (xx < s.x1) { const w = 50 + r() * 10; const t = 0.8 + r() * 0.4; b += rect(Math.max(s.x0, xx) + 1.5, s.y + 14 + row * 24, Math.max(0, Math.min(w, s.x1 - xx) - 3), 21, `rgb(${Math.round(140 * t)},${Math.round(56 * t)},${Math.round(38 * t)})`, 'rx="1"'); xx += w; }
    }
    b += path(`M${s.x0 - s.d},${s.y} L${s.x0},${s.y + 12} L${s.x0},${s.y + s.h} L${s.x0 - s.d},${s.y + s.h - 10} Z`, '#4e1d15');
    if (lay.chipped && k === 1) {
      b += path(`M${s.x1 - 64},${s.y} L${s.x1 + s.d},${s.y} L${s.x1 + 4},${s.y + 40} L${s.x1 - 22},${s.y + 30} L${s.x1 - 40},${s.y + 12} Z`, '#2a120d');
      b += stroke(`M${s.x1 - 60},${s.y + 2} L${s.x1 - 40},${s.y + 12} L${s.x1 - 22},${s.y + 30} L${s.x1 + 4},${s.y + 40}`, '#b06a50', 2, 'opacity=".7"');
      for (let i = 0; i < 6; i += 1) b += path(`M${s.x1 - 30 + i * 9},${s.y + 50 + (i % 2) * 6} l4,-3 l3,4 Z`, '#8b3a28');
    }
  });
  b += rect(400, 596, 540, 10, '#3a1610');
  b += stroke('M396,600 L516,346 L516,300 M396,600 L396,520', '#0a0a0c', 5);
  for (let i = 0; i < 6; i += 1) { const t = i / 5; b += stroke(`M${f(396 + 120 * t)},${f(600 - 254 * t)} l0,-60`, '#0a0a0c', 5); }
  b += circ(396, 514, 8, '#0a0a0c') + stroke('M396,600 L516,346', '#ffcf8a', 1.5, 'opacity=".35"');
  b += path('M960,600 L1170,600 L1200,660 L990,660 Z', '#07090c') + path('M975,612 L1160,612 L1180,650 L992,650 Z', '#ffae5a', 'opacity=".08"');
  for (let i = 0; i < 11; i += 1) b += stroke(`M${966 + i * 19},600 L${994 + i * 19},660`, '#30363f', 4);
  if (lay.pups) for (let i = 0; i < Math.min(8, lay.pups); i += 1) b += pup(560 + (i % 4) * 46, 470 - Math.floor(i / 4) * 16, 0.85, true, {}, { light: c.key });
  if (lay.others) for (let i = 0; i < Math.min(3, lay.others); i += 1) b += otherRat(520 + i * 130, 412 + i * 58, 0.3, { fur: i, ns, light: c.key, dim: 0.45, blur: false });
  o += `<g id="bk${ns}" transform="translate(0 90)" filter="url(#dof${ns})">${b}</g>`;
  // the sidewalk and puddles holding the stoop
  o += pavement(ns, 650, { vx: 600, top: '#3a4352', bottom: '#151a22', wet: c.wet });
  o += stroke('M0,650 L1200,650', '#5d6b80', 2, 'opacity=".45"');
  if (c.wet || lay.water) o += puddle(ns, 300, 748, 230, 30, { refId: `bk${ns}`, mirror: 700, glow: dark ? '#ffc778' : null, reduced: c.reduced }) + puddle(ns, 1010, 782, 170, 20, { refId: `bk${ns}`, mirror: 700, reduced: c.reduced });
  if (lay.dryPuddle) o += puddle(ns, 300, 748, 220, 28, { dry: true });
  if (dark) o += lamp(ns, 47, 210, 690) + pool(ns, 420, 730, 440, 90);
  if (lay.drip && !c.reduced) o += `<g class="r2-drip"><ellipse cx="872" cy="550" rx="3" ry="5" fill="#bcd3e4" opacity=".8"/></g>`;
  return { back: o, front: '', G: 650, rat: [690, 756, 1], handled: ['wall', 'chipped', 'pups', 'others', 'drip', 'dryPuddle'] };
}

/* ------------------------------------------------------------------ a construction site */
function site(c) {
  const { ns, lay, dark, r } = c;
  let o = sky(ns);
  // the building going up behind: a concrete frame, netting, a crane
  let up = rect(260, -80, 700, 420, '#2c3036') + rect(260, -80, 700, 420, '#000', 'opacity=".2"');
  for (let k = 0; k < 6; k += 1) up += rect(250, -60 + k * 70, 720, 12, '#5a5f66');
  for (let k = 0; k < 8; k += 1) up += rect(270 + k * 92, -80, 14, 420, '#4a4f56');
  up += rect(260, -80, 700, 420, '#2b5a7a', 'opacity=".18"');
  up += stroke('M1040,340 L1040,-40 M1040,-30 L620,-30 M1040,-30 L1160,-30 M1040,-80 L640,-30 M1040,-80 L1160,-30', '#c9a43e', 6, 'opacity=".6"') + rect(1020, -30, 40, 380, 'none', 'stroke="#c9a43e" stroke-width="4" opacity=".4"');
  if (dark) up += ell(1040, -36, 5, 5, '#ff3b30');
  o += grp(up, `filter="url(#far${ns})"`);
  // the sidewalk shed: green posts, a deck, bare bulbs strung under it
  let shed = rect(0, 220, W, 30, '#1f3a2c') + rect(0, 250, W, 10, '#142a20');
  for (let x = 40; x < 1200; x += 220) shed += rect(x, 250, 20, 420, '#24453a') + rect(x - 6, 660, 32, 12, '#162a22') + stroke(`M${x + 20},270 L${x + 110},250 M${x},270 L${x - 90},250`, '#24453a', 6);
  if (dark) for (let x = 90; x < 1200; x += 110) shed += ell(x, 270, 6, 8, '#fff0c8') + ell(x, 280, 60, 40, '#ffe2a0', `opacity=".2" filter="url(#glow${ns})"`);
  // the wall of the site: plywood hoarding, or a chain-link fence
  let wall = '';
  if (lay.newFence) {
    wall += rect(0, 300, W, 360, '#1a1c20') + grp(rect(80, 520, 260, 130, '#c9a43e') + rect(120, 470, 140, 60, '#c9a43e') + circ(130, 650, 30, '#111') + circ(300, 650, 30, '#111') + stroke('M340,540 L480,420 L560,440', '#c9a43e', 14), `filter="url(#dof${ns})" opacity=".55"`);
    for (let i = -20; i < 60; i += 1) wall += stroke(`M${i * 26},300 L${i * 26 + 360},660`, '#8d97a1', 1.6, 'opacity=".55"') + stroke(`M${i * 26 + 360},300 L${i * 26},660`, '#8d97a1', 1.6, 'opacity=".55"');
    wall += rect(0, 296, W, 8, '#8d97a1') + rect(0, 300, W, 360, `url(#fadeUp${ns})`, 'opacity=".35"');
    if (lay.gapLight) wall += path('M620,660 C640,620 700,612 740,660 Z', '#ffcf7e', 'opacity=".9"') + ell(680, 650, 110, 30, '#ffcf7e', `opacity=".35" filter="url(#glow${ns})"`);
  } else {
    for (let x = 0; x < 1200; x += 240) wall += rect(x, 300, 238, 360, mix('#1d2d4a', '#243552', r())) + rect(x, 300, 238, 360, '#000', `filter="url(#tex${ns})" opacity=".5"`);
    for (const [x, y, w, h, col] of [[290, 330, 150, 210, '#c9a43e'], [450, 340, 150, 210, '#c9a43e'], [880, 470, 140, 170, '#d96a3a'], [1030, 480, 140, 170, '#3a7a9a']]) {
      wall += rect(x, y, w, h, col, 'opacity=".85"') + rect(x + 14, y + 20, w - 28, h * 0.45, '#1a1a1a', 'opacity=".55"') + rect(x + 14, y + h * 0.62, w - 40, 10, '#1a1a1a', 'opacity=".5"') + rect(x + 14, y + h * 0.72, w - 60, 8, '#1a1a1a', 'opacity=".4"');
      wall += path(`M${x + w - 40},${y + h} L${x + w},${y + h - 50} L${x + w},${y + h} Z`, '#1d2d4a') + rect(x, y, w, h, '#000', `filter="url(#tex${ns})" opacity=".35"`);
    }
    for (const [x, y] of [[40, 400], [640, 380], [80, 560], [660, 560]]) wall += txt(x, y, 'POST NO BILLS', '#d9d4c8', 22, 'opacity=".5" letter-spacing="2"');
    wall += rect(0, 300, W, 360, `url(#fadeUp${ns})`, 'opacity=".4"');
  }
  if (lay.hoarding) wall += Array.from({ length: 24 }, (_, i) => path(`M${i * 52},470 L${i * 52 + 26},470 L${i * 52 + 40},484 L${i * 52 + 14},484 Z`, i % 2 ? '#e7c44a' : '#111')).join('');
  o += `<g id="bk${ns}">${wall}${shed}</g>`;
  o += pavement(ns, 660, { vx: 620, top: '#4d4b47', bottom: '#1d1c1a', wet: c.wet });
  for (let i = 0; i < 40; i += 1) o += circ(r() * 1200, 680 + r() * 110, 2 + r() * 4, '#8a857c', 'opacity=".45"');
  o += path('M760,700 C820,690 940,694 1000,706 L1010,730 C940,738 820,736 750,726 Z', '#6e6a62', 'opacity=".55"');
  if (c.wet) o += puddle(ns, 380, 750, 200, 24, { refId: `bk${ns}`, mirror: 660, glow: dark ? '#ffe2a0' : null, reduced: c.reduced });
  if (lay.dryPuddle) o += puddle(ns, 380, 750, 200, 24, { dry: true });
  if (lay.cones) o += cones(ns, [250, 900], 730);
  return { back: o, front: '', G: 660, rat: [640, 760, 0.92], handled: ['wall', 'newFence', 'gapLight', 'hoarding', 'cones', 'dryPuddle'] };
}

/* ------------------------------------------------------------------ the park at night */
function parkLamp(ns, x, top, ground, dark) {
  let o = rect(x - 6, top, 12, ground - top, '#111410') + rect(x - 12, ground - 30, 24, 30, '#111410') + rect(x - 10, top - 10, 20, 14, '#111410');
  o += path(`M${x - 22},${top - 10} C${x - 26},${top - 58} ${x + 26},${top - 58} ${x + 22},${top - 10} Z`, dark ? '#ffe7b0' : '#cfd6d0', `opacity="${dark ? 0.95 : 0.6}"`) + path(`M${x - 10},${top - 60} L${x + 10},${top - 60} L${x},${top - 72} Z`, '#111410');
  if (dark) o += ell(x, top - 34, 170, 130, '#ffd98c', `opacity=".26" filter="url(#glow${ns})"`);
  return o;
}
function park(c) {
  const { ns, lay, dark, r, season } = c;
  let o = sky(ns);
  o += grp(farCity(ns, 77, { y: 360, h: 140, dark, lit: 0.45 }), `opacity=".6" filter="url(#far${ns})"`);
  // trees across the meadow, then a bank of shrubs
  const trees = tree(ns, r, 560, 540, 340, season, { blur: 'far', light: c.key }) + tree(ns, r, 180, 590, 600, season, { blur: 'dof', light: c.key }) + tree(ns, r, 1030, 590, 640, season, { blur: 'dof', light: c.key });
  o += trees;
  o += path('M0,540 C200,520 400,536 600,528 C800,520 1000,536 1200,526 L1200,800 L0,800 Z', lay.leavesCleared ? '#2f3424' : season === 'winter' ? '#3a4044' : '#22361f');
  o += parkLamp(ns, 860, 330, 660, dark);
  // a bench beside the path
  o += grp(rect(920, 560, 220, 10, '#5a3e26') + rect(920, 574, 220, 10, '#5a3e26') + rect(920, 520, 220, 10, '#5a3e26') + rect(920, 536, 220, 10, '#5a3e26') + rect(930, 520, 10, 120, '#111410') + rect(1120, 520, 10, 120, '#111410'), `filter="url(#dof${ns})"`);
  // the path: hexagonal pavers, curving off between the trees
  o += path('M380,800 C460,700 620,620 760,600 C860,588 1000,590 1200,600 L1200,660 C1000,650 880,652 800,664 C680,684 600,740 560,800 Z', '#2d3036');
  for (let i = 0; i < 40; i += 1) { const t = r(); const x = 560 + t * 640; const y = 610 + (1 - t) * 160 + r() * 30; o += path(`M${f(x)},${f(y)} l10,-5 l10,5 l0,8 l-10,5 l-10,-5 Z`, 'none', 'stroke="#1a1c20" stroke-width="1.4" opacity=".7"'); }
  if (dark) o += pool(ns, 840, 650, 300, 70);
  if (lay.fence) for (let i = 0; i < 16; i += 1) o += path(`M${480 + i * 46},${f(700 - i * 6)} C${480 + i * 46},${f(670 - i * 6)} ${520 + i * 46},${f(670 - i * 6)} ${520 + i * 46},${f(700 - i * 6)}`, 'none', 'stroke="#0d0f0c" stroke-width="4"');
  // shrubs, and the hole under them
  if (lay.hedgeCut) o += Array.from({ length: 18 }, (_, i) => stroke(`M${30 + i * 26},640 L${40 + i * 26 + (r() - 0.5) * 20},${f(560 + r() * 40)}`, '#4c3a2a', 5)).join('');
  else { const sc = season === 'winter' ? ['#2e332e', '#3a3f38', '#262a26'] : season === 'fall' ? ['#3a3a1c', '#5a4a22', '#2a3418'] : ['#1c3a1f', '#244a26', '#163018']; o += shrub(r, 220, 680, 560, 190, sc, c.key) + (lay.bushes ? shrub(r, 660, 690, 520, 230, sc, c.key) : ''); }
  o += ell(300, 676, 64, 22, '#030403') + (lay.entranceLight ? ell(300, 674, 60, 18, '#ffb760', 'opacity=".35"') : '');
  o += `<g id="bk${ns}"></g>`;
  if (lay.ledge) o += path('M840,800 L880,640 C920,600 1060,590 1140,620 L1200,640 L1200,800 Z', '#3d3f44') + stroke('M880,640 C920,600 1060,590 1140,620', '#8a8f98', 2, 'opacity=".5"') + stroke('M900,700 L1000,670 M960,760 L1100,700', '#25272b', 3);
  if (lay.pipe) o += ell(90, 700, 80, 70, '#5a5d62') + ell(90, 700, 58, 50, '#050607');
  // the ground: leaves (in autumn, or unless they were raked), grass
  if (lay.leavesCleared) for (let i = 0; i < 18; i += 1) o += stroke(`M${i * 70},${700 + (i % 3) * 30} l60,-6`, '#46412f', 2, 'opacity=".6"');
  else o += leaves(r, season === 'fall' || lay.fallLeaves ? 70 : 14, 0, 640, 1200, 160);
  o += grass(r, 50, 0, 1200, 800, 70, { dry: season === 'winter' || lay.leavesCleared });
  if (lay.cement) o += cement(lay.cement, 280, 650);
  let front = '';
  if (lay.hawk) front += hawk(ns, lay.hawk);
  if (lay.dog) front += dog(ns, lay.dog, 280, 700, c.key);
  return { back: o, front, G: 640, rat: [640, 760, 0.92], handled: ['bushes', 'fence', 'hedgeCut', 'leavesCleared', 'fallLeaves', 'hawk', 'dog', 'ledge', 'pipe', 'entranceLight', 'cement'] };
}

/* ------------------------------------------------------------------ the Great Lawn, by day */
function lawn(c) {
  const { ns, lay, dark, r, season } = c;
  let o = sky(ns);
  // the skyline over the trees, then the tree line
  o += grp(farCity(ns, 91, { y: 230, h: 220, dark, lit: 0.5, ink: dark ? '#0d1526' : '#7d8c9a', ink2: dark ? '#141e33' : '#94a3b0' }), 'opacity=".9"');
  for (let i = 0; i < 14; i += 1) o += ell(i * 92, 470 + r() * 20, 80 + r() * 40, 50 + r() * 20, season === 'winter' ? '#4a4c4a' : season === 'fall' ? mix('#7a4a22', '#2d4b2a', r()) : '#2d4b2a', `filter="url(#far${ns})"`);
  // a ballfield backstop far off
  o += grp(stroke('M820,470 C840,420 960,420 980,470', '#3a3f44', 3) + Array.from({ length: 9 }, (_, i) => stroke(`M${830 + i * 18},${470 - Math.sin(i / 8 * Math.PI) * 40} L${830 + i * 18},480`, '#3a3f44', 1.4)).join(''), `filter="url(#dof${ns})"`);
  const g1 = season === 'winter' ? '#6a6f5a' : '#5d8a44'; const g2 = season === 'winter' ? '#454a3c' : '#36612c';
  o += `<linearGradient id="lg${ns}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g1}"/><stop offset="1" stop-color="${g2}"/></linearGradient>` + path('M0,490 C300,476 900,476 1200,490 L1200,800 L0,800 Z', `url(#lg${ns})`);
  for (let i = 0; i < 10; i += 1) o += stroke(`M0,${520 + i * 28} C400,${512 + i * 28} 800,${512 + i * 28} 1200,${520 + i * 28}`, '#000', 6, 'opacity=".04"');
  if (lay.picnic) {
    let ch = ''; for (let i = 0; i < 10; i += 1) for (let j = 0; j < 4; j += 1) if ((i + j) % 2) ch += rect(i * 60, j * 40, 60, 40, '#b8483a');
    const px = lay.picnic === 'edge' ? 760 : 300;
    o += grp(rect(0, 0, 600, 160, '#f2ece0') + ch + rect(0, 0, 600, 160, `url(#fadeUp${ns})`, 'opacity=".3"'), `transform="translate(${px} 560) skewX(-34) scale(1 .7)"`);
    o += grp(rect(0, 0, 120, 70, '#8a5a2e') + path('M0,0 C20,-50 100,-50 120,0', 'none', 'stroke="#5a3a1e" stroke-width="8"'), `transform="translate(${px + 200} 560)"`);
  }
  o += `<g id="bk${ns}"></g>`;
  if (lay.crumbs) o += crumbs(r, lay.crumbs === 'few' ? 10 : 34, 420, 680, 520, 80);
  if (lay.people || lay.shoes === 'far') o += grp(rect(0, -300, 56, 300, '#2b3441') + rect(76, -310, 56, 310, '#3a4558') + rect(-10, -14, 76, 18, '#e9e4d8', 'rx="8"') + rect(66, -14, 76, 18, '#e9e4d8', 'rx="8"'), `transform="translate(170 640)" filter="url(#dof${ns})"`);
  o += grass(r, 90, 0, 1200, 800, 90, { col: season === 'winter' ? '#6a6a50' : '#4d7a3c', col2: season === 'winter' ? '#5a5a44' : '#3d6a35' });
  let front = grass(rnd(5), 26, 0, 1200, 820, 150, { col: '#3d6a35', col2: '#2d5228', dry: season === 'winter' });
  if (lay.dog) front += dog(ns, lay.dog, 300, 700, c.key);
  if (lay.broom) front += broom(ns, 1000, 790, -14);
  return { back: o, front, G: 520, rat: [600, 762, 0.9], handled: ['picnic', 'crumbs', 'people', 'dog', 'broom', 'shoes:far'] };
}

/* ------------------------------------------------------------------ a Long Island back yard */
function yard(c) {
  const { ns, lay, dark, r, variant, season } = c;
  if (variant === 'garage') return garage(c);
  let o = sky(ns);
  if (dark) for (let i = 0; i < 80; i += 1) o += circ(r() * 1200, r() * 420, 0.8 + r() * 1.4, '#f4f6ff', `opacity="${f(0.3 + r() * 0.5)}"`);
  o += grp(tree(ns, r, 1060, 470, 420, season), `filter="url(#far${ns})"`);
  // the house: siding, a lit kitchen window, the back door and its porch light
  let hs = path('M-20,300 L360,170 L740,300 Z', '#2a2d33') + rect(0, 300, 720, 260, '#9aa0a3');
  for (let k = 308; k < 560; k += 13) hs += rect(0, k, 720, 2, '#000', 'opacity=".16"');
  hs += windowLight(ns, 90, 350, 140, 100, dark) + rect(90, 398, 140, 4, '#2a2d33') + rect(158, 350, 4, 100, '#2a2d33');
  hs += rect(430, 360, 90, 200, '#5a4636') + rect(440, 372, 70, 60, dark ? '#ffcf7e' : '#c8d2da', 'opacity=".6"');
  if (dark) hs += ell(560, 360, 9, 9, '#ffe2a0') + ell(560, 380, 140, 100, '#ffd98c', `opacity=".25" filter="url(#glow${ns})"`);
  o += grp(hs, `filter="url(#dof${ns})"`);
  // the fence: cedar boards
  const fx = variant === 'fence' ? 0 : 720;
  let fence = '';
  for (let x = fx; x < 1200; x += 34) fence += rect(x, 380, 32, 210, mix('#6b5240', '#806450', r())) + path(`M${x},380 L${x + 16},368 L${x + 32},380 Z`, '#5a4434');
  fence += rect(fx, 430, 1200 - fx, 10, '#4a3828') + rect(fx, 540, 1200 - fx, 10, '#4a3828') + rect(fx, 380, 1200 - fx, 210, `url(#fadeUp${ns})`, 'opacity=".45"');
  if (lay.fenceGap || variant === 'fence') fence += path('M820,590 L820,520 C840,500 880,500 900,520 L900,590 Z', '#050505') + (lay.fenceGap ? ell(860, 580, 40, 14, '#ffb760', 'opacity=".3"') : '');
  o += `<g id="bk${ns}">${fence}</g>`;
  // the lawn, and what a yard has: a grill, a hose, the compost bin
  o += rect(0, 580, W, 220, season === 'winter' ? '#4a5048' : '#2f4a2a') + grass(r, 70, 0, 1200, 800, 80, { col: season === 'winter' ? '#6a6a50' : '#3d6a35', dry: season === 'winter' });
  o += grp(rect(260, 470, 120, 70, '#1a1b1e', 'rx="20"') + rect(274, 540, 8, 60, '#1a1b1e') + rect(358, 540, 8, 60, '#1a1b1e'), `filter="url(#dof${ns})"`);
  o += stroke('M80,640 C140,620 200,660 160,690 C120,720 220,740 280,720', '#2f6a3a', 6);
  if (variant === 'compost' || lay.compost) o += rect(820, 470, 250, 220, '#1c201a', 'rx="10"') + rect(806, 450, 278, 30, '#2a3026', 'rx="8"') + Array.from({ length: 6 }, (_, i) => rect(834 + i * 38, 486, 16, 190, '#141812', 'rx="3"')).join('') + crumbs(rnd(5), 12, 760, 690, 340, 40) + leaves(rnd(6), 12, 760, 690, 340, 50, ['#7a6a44', '#a4682d', '#5a4a2e']);
  let front = '';
  if (lay.dog) front += dog(ns, lay.dog, 360, lay.dog === 'fence' ? 470 : 690, c.key);
  return { back: o, front, G: 590, rat: [600, 760, 0.92], handled: ['fenceGap', 'compost', 'dog'] };
}
function garage(c) {
  const { ns, lay, dark, r } = c;
  let o = rect(0, 0, W, H, '#1c1b1a') + rect(0, 0, W, 620, '#3a3734');
  for (let x = 0; x < 1200; x += 120) o += rect(x, 0, 4, 620, '#2a2826');
  // the garage door's bottom edge, a line of light under it
  o += rect(560, 120, 640, 500, '#4a4744');
  for (let k = 0; k < 4; k += 1) o += rect(560, 130 + k * 124, 640, 6, '#2b2926');
  o += rect(560, 612, 640, 8, dark ? '#ffcf7e' : '#dfe6ec', `opacity="${dark ? 0.7 : 0.9}"`) + rect(560, 600, 640, 40, '#ffcf7e', `opacity="${dark ? 0.25 : 0.1}" filter="url(#glow${ns})"`);
  // steel shelving, boxes, paint cans, a tyre
  let sh = rect(40, 100, 12, 520, '#5a5d62') + rect(470, 100, 12, 520, '#5a5d62');
  for (const y of [180, 330, 480]) sh += rect(40, y, 442, 10, '#6a6d72');
  for (let i = 0; i < 9; i += 1) { const x = 60 + (i % 3) * 136; const y = [130, 270, 420][Math.floor(i / 3)]; sh += rect(x, y, 120, y === 130 ? 50 : 60, mix('#b09a72', '#8a7454', r())) + stroke(`M${x + 10},${y + 18} L${x + 70},${y + 18}`, '#5a4a30', 3); }
  o += grp(sh, `filter="url(#dof${ns})"`) + ell(240, 690, 90, 34, '#0b0b0c') + ell(240, 690, 48, 18, '#1f1f20');
  o += rect(1000, 560, 46, 60, '#7a8a9a') + rect(1060, 570, 40, 50, '#9a4a3a');
  o += `<g id="bk${ns}"></g>`;
  o += rect(0, 620, W, 180, '#4a4744') + rect(0, 620, W, 180, '#000', `filter="url(#grit${ns})" opacity=".55"`) + ell(640, 700, 260, 40, '#2a2826', 'opacity=".5"');
  o += path('M200,800 C240,700 420,680 620,684 C820,680 980,700 1020,800 Z', '#2a221a') + shreds(rnd(19), 260, 220, 1000, 690, 790, '#ffd8a0', { crown: 26 });
  for (let i = 0; i < 14; i += 1) { const x = 260 + r() * 680; const y = 700 + r() * 70; o += ell(x, y, 26 + r() * 20, 12 + r() * 8, '#e7a6a8', 'opacity=".55"'); }
  if (lay.boiler) o += rect(860, 380, 120, 240, '#c9ccd0', 'rx="40"') + rect(890, 560, 60, 20, '#ff8b3d', 'opacity=".8"') + ell(920, 580, 160, 90, '#ff8b3d', `opacity=".16" filter="url(#glow${ns})"`);
  if (dark) o += ell(600, 60, 30, 10, '#e8f0ff', 'opacity=".2"');
  const front = path('M180,800 L180,782 C400,762 820,762 1040,782 L1040,800 Z', '#241c15') + shreds(rnd(23), 90, 200, 1020, 776, 800, '#ffd8a0');
  return { back: o, front, G: 620, rat: [620, 760, 0.92], handled: ['boiler', 'wall'], indoor: true, key: '#ffd8a0' };
}

export const OUTDOOR = { street, alley, shopfront, steps, site, park, lawn, yard };
export { txt };
