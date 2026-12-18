/**
 * boroughs.js — The places beyond Chinatown, from a rat's height:
 *   bridge     the Manhattan Bridge arch on Canal St (mouth), the walkway out over the river
 *              (manhattan / queensboro / willis / pulaski, with `span`), the street under an
 *              approach, and DUMBO under the bridge (under)
 *   ferry      the slip at Whitehall or St. George, the orange boat in or leaving, under a bench
 *              on the deck
 *   waterfront the DUMBO waterfront: granite, the river, Manhattan lit across it
 *   garden     a Mott Haven community garden behind its fence
 *   slope      St. George: the steep street up from the terminal, the harbour below
 *   dock, yard (alley variants): a Long Island City loading dock; Mott Haven back yards
 *   industrial, wall, cobbles (street variants): Greenpoint lots; the long wall under the 7 train
 *              in Long Island City; DUMBO's Belgian block
 *
 * Same contract as places.js: each returns { back, front, G, rat, handled }.
 */
import { W, H, f, rnd, rect, circ, ell, path, stroke, grp, mix, lamp, bricks, windowLight, Batch } from './kit.js';
import { farCity, perspBricks, perspY, pavement, puddle, fireEscape, windows, pool, leaves, grass, tree, shrub } from './build.js';
import { bin, bags, crumbs } from './props.js';
import { otherRat } from './rat.js';

const sky = (ns) => rect(0, 0, W, H, `url(#sky${ns})`);
const R = Math.round;

/* ------------------------------------------------------------------ shared pieces */
/** A far shore of towers with lit windows. Returns { svg, lights: [[x, colour, width]] } for reflections. */
function skyline(ns, seed, base, { tall = 1, dark = true, ink = '#0c1424', ink2 = '#131d31', landmark = null, x0 = -30, x1 = 1230 } = {}) {
  const r = rnd(seed); let back = ''; let front = ''; const WB = new Batch(); const lights = [];
  let x = x0;
  while (x < x1) { const w = 40 + r() * 70; const h = (60 + r() * 120) * tall; back += rect(x, base - h - 40 * tall, w, h + 40 * tall, ink2); x += w + 3; }
  x = x0 + 10;
  while (x < x1) {
    const w = 34 + r() * 64; const h = (30 + r() * (r() < 0.2 ? 210 : 110)) * tall; const top = base - h;
    front += rect(x, top, w, h + 4, ink);
    if (r() < 0.2) front += rect(x + w * 0.3, top - 18 * tall, w * 0.4, 18 * tall, ink);
    for (let wy = top + 8; wy < base - 6; wy += 9 * Math.max(0.7, tall)) for (let wx = x + 5; wx < x + w - 6; wx += 8) if (r() < (dark ? 0.36 : 0.1)) WB.add(`fill="${r() < 0.65 ? '#ffd38a' : '#cfe4ff'}" opacity="${dark ? f(0.5 + r() * 0.45) : 0.25}"`, `M${R(wx)} ${R(wy)}h4v5h-4z`);
    if (dark && r() < 0.5) lights.push([x + w / 2, r() < 0.7 ? '#ffcf7e' : '#cfe4ff', w * 0.6]);
    x += w + 2;
  }
  if (landmark === 'tower') { // a tall tapered tower with a light at its tip
    const lx = 700; front += path(`M${lx - 34},${base} L${lx - 22},${base - 300 * tall} L${lx + 22},${base - 300 * tall} L${lx + 34},${base} Z`, ink) + rect(lx - 2, base - 360 * tall, 4, 60 * tall, ink) + circ(lx, base - 362 * tall, 3, '#ff4a4a');
    for (let wy = base - 290 * tall; wy < base - 10; wy += 7) WB.add('fill="#cfe4ff" opacity=".35"', `M${lx - 18} ${R(wy)}h36v1.6h-36z`);
    lights.push([lx, '#cfe4ff', 40]);
  }
  if (landmark === 'spire') { const lx = 380; front += path(`M${lx - 26},${base} L${lx - 26},${base - 220 * tall} L${lx - 12},${base - 250 * tall} L${lx - 4},${base - 330 * tall} L${lx + 4},${base - 330 * tall} L${lx + 12},${base - 250 * tall} L${lx + 26},${base - 220 * tall} L${lx + 26},${base} Z`, ink); WB.add('fill="#ffe2a8" opacity=".55"', `M${lx - 12} ${R(base - 248 * tall)}h24v60h-24z`); lights.push([lx, '#ffe2a8', 30]); }
  const glow = dark ? rect(x0, base - 120 * tall, x1 - x0, 140 * tall, '#ffb760', `opacity=".07" filter="url(#glow${ns})"`) : '';
  return { svg: grp(grp(back, `opacity=".8" filter="url(#far${ns})"`) + grp(front + WB.out() + glow, `filter="url(#dof${ns})"`)), lights };
}

/** Dark water with the far shore's lights drawn down it in broken streaks. */
function river(ns, r, y0, y1, { lights = [], dark = true, reduced = false } = {}) {
  const id = `rv${ns}${R(y0)}`;
  let o = `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark ? '#17283f' : '#6a8299'}"/><stop offset="1" stop-color="${dark ? '#050a12' : '#2b3c4e'}"/></linearGradient>` + rect(0, y0, W, y1 - y0, `url(#${id})`);
  const B = new Batch();
  for (const [x, col, w] of lights) for (let k = 0; k < 10; k += 1) { const yy = y0 + 3 + (k * (y1 - y0)) / 11 + r() * 5; const ww = w * (0.3 + r() * 0.9) * (1 + k * 0.08); B.add(`fill="${col}" opacity="${f(Math.max(0.06, 0.5 - k * 0.045))}"`, `M${R(x - ww / 2 + (r() - 0.5) * w)} ${R(yy)}h${R(ww)}v${f(1.6 + k * 0.5)}h-${R(ww)}z`); }
  o += B.out();
  const C = new Batch();
  for (let i = 0; i < 60; i += 1) { const t = Math.pow(r(), 1.5); const yy = y0 + (y1 - y0) * t; const len = 14 + t * 150; C.add(`stroke="#9fb6cc" stroke-width="${f(0.8 + t * 1.8)}" opacity="${f(0.06 + r() * 0.1)}"`, `M${R(r() * W)} ${R(yy)}h${R(len)}`); }
  o += `<g class="${reduced ? '' : 'waves'}">${C.out('fill="none" stroke-linecap="round"')}</g>`;
  return o;
}

/** Granite or concrete paving the rat stands on, running to a vanishing point. */
function pavers(ns, G, { vx = 600, col = '#3b4048', col2 = '#16191f', joint = '#0c0e12', size = 1 } = {}) {
  let o = pavement(ns, G, { vx, top: col, bottom: col2, joints: joint, cross: [] });
  for (let k = 1; k < 9; k += 1) { const t = k / 9; o += stroke(`M0,${f(G + (800 - G) * t * t)} L1200,${f(G + (800 - G) * t * t)}`, joint, 1.6 + t * 2, 'opacity=".55"'); }
  return o;
}

/** Cobblestones (Belgian block) in perspective, with an old rail line. */
function cobbles(ns, r, G, { vx = 600, rails = true, wet = false } = {}) {
  let o = rect(0, G, W, 800 - G, '#23262b');
  const B = new Batch();
  for (let row = 0; row < 26; row += 1) {
    const t0 = row / 26; const t1 = (row + 1) / 26; const y0 = G + (800 - G) * t0 * t0; const y1 = G + (800 - G) * t1 * t1; const h = y1 - y0;
    if (h < 1.2) continue;
    const bw = 12 + t1 * 70; let x = -((row * 37) % bw);
    while (x < 1200) { const tone = 36 + r() * 30; B.add(`fill="rgb(${R(tone + 6)},${R(tone + 4)},${R(tone)})"`, `M${f(x + 1.5)} ${f(y0 + 1)}h${f(bw - 3)}v${f(h - 2)}h-${f(bw - 3)}z`); x += bw; }
  }
  o += B.out() + rect(0, G, W, 800 - G, '#000', `filter="url(#grit${ns})" opacity=".35"`);
  if (rails) for (const xn of [420, 560]) o += stroke(`M${f(vx + (xn - vx) * 0.12)},${G} L${xn - 260},800`, '#8e9298', 5, 'opacity=".6"') + stroke(`M${f(vx + (xn - vx) * 0.12)},${G} L${xn - 260},800`, '#cfd4da', 1.4, 'opacity=".4"');
  if (wet) o += rect(0, G, W, 800 - G, '#9fc0dc', 'opacity=".07"');
  return o;
}

/** A crowd from the shins down: trouser legs, shoes, a rolling suitcase, a paper bag; lit from the boat. */
function crowd(ns, r, ground, n = 6, { light = '#ffd9a0' } = {}) {
  let o = '';
  for (let i = 0; i < n; i += 1) {
    const x = 40 + (i * 1120) / n + r() * 70; const s = 0.8 + r() * 0.35; const col = ['#3a4250', '#4a4038', '#2e3644', '#52463e', '#34404a'][i % 5];
    const g = ground + r() * 20; const step = (i % 2 ? 1 : -1) * 14;
    const leg = (dx, tilt) => path(`M${dx},-150 L${dx + 40},-150 L${dx + 38 + tilt},-14 L${dx + 2 + tilt},-14 Z`, col) + path(`M${dx + 30},-150 L${dx + 40},-150 L${dx + 38 + tilt},-14 L${dx + 32 + tilt},-14 Z`, light, 'opacity=".18"')
      + path(`M${dx - 6 + tilt},-16 L${dx + 44 + tilt},-16 C${dx + 64 + tilt},-14 ${dx + 66 + tilt},0 ${dx + 50 + tilt},0 L${dx - 8 + tilt},0 Z`, '#111317');
    o += grp(leg(0, step) + leg(60, -step)
      + (i % 3 === 0 ? rect(130, -120, 66, 104, '#24282e', 'rx="8"') + rect(158, -170, 8, 52, '#888') + circ(140, -10, 8, '#111') + circ(186, -10, 8, '#111') : '')
      + (i % 4 === 2 ? path('M-70,-90 L-20,-90 L-16,-20 L-74,-20 Z', '#b08a5a') + rect(-60, -104, 30, 16, 'none', 'stroke="#8a6a42" stroke-width="3"') : ''), `transform="translate(${f(x)} ${f(g)}) scale(${f(s)})" filter="url(#dof${ns})"`);
  }
  return o + ell(600, ground + 10, 620, 30, '#000', `opacity=".35" filter="url(#soft${ns})"`);
}

/** The orange ferry, side on: hull, rub rail, three decks of lit windows. `s` scales, `x` is its bow. */
function ferryBoat(ns, x, water, s = 1, { dark = true } = {}) {
  const w = 980 * s; const h = 250 * s;
  let o = ell(x + w / 2, water + 6, w * 0.55, 18 * s, '#000', `opacity=".5" filter="url(#soft${ns})"`);
  o += path(`M${x},${water - 40 * s} L${x + w},${water - 40 * s} L${x + w - 30 * s},${water + 20 * s} L${x + 30 * s},${water + 20 * s} Z`, '#c9581c') + rect(x, water - 52 * s, w, 14 * s, '#8a3a14');
  o += rect(x + 30 * s, water - h, w - 60 * s, h - 52 * s, '#e0691f') + rect(x + 30 * s, water - h, w - 60 * s, 12 * s, '#f08a3a');
  const WB = new Batch();
  for (let d = 0; d < 3; d += 1) { const y = water - h + 30 * s + d * 62 * s; for (let k = 0; k < 18; k += 1) WB.add(`fill="${dark ? (k % 5 === 2 ? '#fff3c8' : '#ffd98a') : '#2a3644'}" opacity="${dark ? 0.9 : 0.8}"`, `M${R(x + 60 * s + k * 50 * s)} ${R(y)}h${R(36 * s)}v${R(26 * s)}h-${R(36 * s)}z`); }
  o += WB.out();
  if (dark) o += rect(x, water - h - 20 * s, w, h + 20 * s, '#ffb760', `opacity=".1" filter="url(#glow${ns})"`);
  o += rect(x + w * 0.42, water - h - 70 * s, 70 * s, 70 * s, '#d65c1a') + rect(x + w * 0.42, water - h - 70 * s, 70 * s, 10 * s, '#222');
  return o;
}

/* ------------------------------------------------------------------ bridges */
const STEEL = { manhattan: '#41566c', queensboro: '#4f5358', willis: '#3f5048', pulaski: '#545a52' };

/** Out on the walkway: the deck runs ahead, the river far below, the far shore lit. */
function span(c, v) {
  const { ns, lay, dark, r } = c; const vx = 600; const vy = 430; const steel = STEEL[v] ?? STEEL.manhattan;
  let o = sky(ns);
  const shore = skyline(ns, 70 + v.length, 430, { tall: v === 'queensboro' ? 0.9 : v === 'pulaski' ? 0.45 : 0.6, dark, landmark: v === 'manhattan' ? 'tower' : v === 'queensboro' ? 'spire' : null });
  o += shore.svg + river(ns, r, 430, 560, { lights: shore.lights, dark, reduced: c.reduced });
  // the structure overhead and alongside
  let st = '';
  if (v === 'manhattan') {
    // a steel tower ahead, the main cables sweeping down to the deck, suspenders hanging from them
    st += path('M830,560 L850,40 L900,40 L920,560 Z', steel) + path('M760,560 L790,90 L830,90 L850,560 Z', mix(steel, '#000000', 0.25)) + rect(780, 60, 140, 30, steel) + stroke('M800,120 L900,260 M900,120 L800,260 M800,280 L900,420 M900,280 L800,420', mix(steel, '#ffffff', 0.15), 6);
    st += stroke('M-40,-20 C260,300 520,440 820,70', '#2c3a4a', 9) + stroke('M1240,-10 C1120,110 1000,80 900,70', '#2c3a4a', 9);
    for (let i = 0; i < 16; i += 1) { const t = i / 16; const x = -40 + 860 * t; const y = (1 - t) ** 2 * -20 + 2 * (1 - t) * t * 370 + t * t * 70; st += stroke(`M${f(x)},${f(y)} L${f(x + (vx - x) * 0.05)},${f(560 + (800 - 560) * (1 - t) * 0.5)}`, '#2c3a4a', 1.6 + (1 - t) * 1.6, 'opacity=".8"'); }
  } else if (v === 'queensboro' || v === 'willis') {
    // a truss: steel diagonals on both sides and overhead, running off toward the far end
    const top = v === 'queensboro' ? -40 : 150; const ink = mix(steel, '#000000', 0.15);
    for (const side of [-1, 1]) {
      const xn = side < 0 ? -40 : 1240; let prev = null;
      for (let d = 0; d < 14; d += 1) {
        const k = 1 / (1 + d * 0.45); const x = vx + (xn - vx) * k; const yt = vy + (top - vy) * k; const yb = vy + (800 - vy) * k;
        st += stroke(`M${f(x)},${f(yt)} L${f(x)},${f(yb)}`, ink, Math.max(1.5, 22 * k));
        if (prev) st += stroke(`M${f(prev[0])},${f(prev[1])} L${f(x)},${f(yb - (yb - yt) * 0.15)} M${f(prev[0])},${f(prev[2])} L${f(x)},${f(yt + (yb - yt) * 0.15)}`, ink, Math.max(1, 12 * k), 'opacity=".9"');
        prev = [x, yt, yb];
      }
      st += stroke(`M${xn},${top} L${vx},${vy}`, ink, 18) + stroke(`M${xn},${f(top + 60)} L${vx},${vy}`, ink, 8, 'opacity=".7"');
    }
    if (v === 'queensboro') for (let d = 0; d < 7; d += 1) { const k = 1 / (1 + d * 0.45); st += stroke(`M${f(vx - 640 * k)},${f(vy + (top - vy) * k)} L${f(vx + 640 * k)},${f(vy + (top - vy) * k)}`, ink, 14 * k); }
  } else {
    // Pulaski: low and open, just a rail; gas tanks and sheds on the far side
    st += grp(path('M80,430 L80,370 C80,350 220,350 220,370 L220,430 Z', '#1b222c') + path('M260,430 L260,385 C260,370 360,370 360,385 L360,430 Z', '#161c25') + rect(900, 380, 260, 50, '#1a2029'), `filter="url(#far${ns})"`);
  }
  o += grp(st, `filter="url(#dof${ns})"`);
  // the walkway: boards to the vanishing point, a fence on the river side, lamps along it
  o += path(`M0,800 L${vx - 40},${vy + 130} L${vx + 40},${vy + 130} L1200,800 Z`, '#2b2f36');
  const B = new Batch();
  for (let k = 1; k < 40; k += 1) { const t = 1 / (1 + k * 0.22); const y = vy + 130 + (800 - vy - 130) * t; B.add('stroke="#15181d" stroke-width="2"', `M${f(vx - 40 - (vx - 40) * t)} ${f(y)}L${f(vx + 40 + (1160 - vx) * t)} ${f(y)}`); }
  o += B.out('opacity=".7"') + path(`M0,800 L${vx - 40},${vy + 130} L${vx + 40},${vy + 130} L1200,800 Z`, '#000', `filter="url(#grit${ns})" opacity=".45"`);
  // the fence: posts, a rail, chain-link
  let fence = '';
  for (let d = 0; d < 16; d += 1) { const k = 1 / (1 + d * 0.35); const x = vx + 40 + (1180 - vx - 40) * k; const yb = vy + 130 + (800 - vy - 130) * k; const yt = yb - 330 * k; fence += rect(x - 6 * k, yt, 12 * k, yb - yt, '#1a1d22'); if (d % 3 === 1 && dark) fence += rect(x - 4 * k, yt - 150 * k, 8 * k, 150 * k, '#14171c') + path(`M${f(x - 20 * k)},${f(yt - 150 * k)} L${f(x + 20 * k)},${f(yt - 150 * k)} L${f(x + 12 * k)},${f(yt - 168 * k)} L${f(x - 12 * k)},${f(yt - 168 * k)} Z`, '#14171c') + ell(x, yt - 146 * k, 16 * k, 5 * k, '#ffd98c') + ell(x, yt - 120 * k, 110 * k, 80 * k, '#ffd98c', `opacity=".2" filter="url(#glow${ns})"`) + ell(x - 60 * k, yb + 10 * k, 160 * k, 30 * k, '#ffd98c', 'opacity=".08"'); }
  fence += stroke(`M1180,${800 - 330} L${vx + 40},${vy + 130 - 4}`, '#30353c', 8) + stroke(`M1180,${800 - 160} L${vx + 40},${vy + 128}`, '#30353c', 5);
  fence += `<pattern id="mesh${ns}" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0 L22,0 M0,0 L0,22" stroke="#9aa3ad" stroke-width="1.2" fill="none"/></pattern>` + path(`M1200,470 L${vx + 40},${vy + 126} L${vx + 40},${vy + 130} L1200,800 Z`, `url(#mesh${ns})`, 'opacity=".22"');
  o += fence;
  if (v === 'manhattan') {
    // the subway tracks run beside the walkway, below the rail on the left
    o += path(`M0,560 L${vx - 40},${vy + 128} L${vx - 40},${vy + 134} L0,600 Z`, '#151a21');
    if (lay.train || dark) o += path(`M0,500 L${vx - 60},${vy + 110} L${vx - 60},${vy + 124} L0,560 Z`, '#2b3340') + Array.from({ length: 8 }, (_, i) => { const t = 1 / (1 + i * 0.5); return rect(f(40 + (vx - 120) * (1 - t)), f(510 - (510 - vy - 112) * (1 - t)), f(46 * t), f(22 * t), '#ffe7a8', 'opacity=".75"'); }).join('');
  }
  return { back: o, front: '', G: vy + 130, rat: [600, 760, 0.88], handled: ['span', 'train'] };
}

/** Standing under an approach: the span overhead, a pier, the street lit orange. */
function approach(c, v) {
  const { ns, lay, dark, r } = c; const steel = STEEL[v] ?? '#3f4a56';
  let o = sky(ns) + farCity(ns, 41 + v.length, { y: 170, h: 280, dark });
  o += rect(0, 520, W, 110, '#151920') + pavement(ns, 620, { vx: 520, wet: c.wet });
  // the span sweeps over from the left, high, and comes down to the right
  const deck = 'M-40,120 C300,150 700,230 1240,330 L1240,410 C700,310 300,230 -40,210 Z';
  o += path(deck, mix(steel, '#000000', 0.45)) + stroke('M-40,210 C300,230 700,310 1240,410', mix(steel, '#ffffff', 0.15), 4, 'opacity=".7"');
  const B = new Batch();
  for (let i = 0; i < 30; i += 1) { const x = -40 + i * 44; const y = 120 + ((x + 40) / 1280) ** 1.4 * 210; B.add(`stroke="${steel}" stroke-width="5"`, `M${R(x)} ${R(y + 6)}L${R(x + 22)} ${R(y + 86)}`); }
  o += B.out('opacity=".8"');
  // a pier: riveted steel (or stone at the Manhattan Bridge) taking the weight
  o += path('M880,300 L1000,330 L1040,640 L840,640 Z', mix(steel, '#000000', 0.25)) + stroke('M890,360 L1020,380 M880,440 L1026,460 M870,520 L1032,540', '#0d1015', 5, 'opacity=".6"');
  for (let k = 0; k < 18; k += 1) o += circ(870 + (k % 6) * 30, 400 + Math.floor(k / 6) * 80, 3, '#8a96a3', 'opacity=".4"');
  if (dark) o += lamp(ns, 300, 360, 620, { color: '#ffb35c' }) + pool(ns, 420, 700, 380, 70);
  if (v === 'willis' || v === 'queensboro') o += rect(0, 470, 620, 60, '#0d1520') + river(ns, r, 470, 520, { lights: [[200, '#ffcf7e', 30], [420, '#cfe4ff', 24]], dark, reduced: c.reduced });
  if (lay.cars || dark) o += ell(1100, 600, 60, 14, '#ffe7b0', `opacity=".6" filter="url(#blur2${ns})"`) + ell(1010, 598, 40, 10, '#ffe7b0', `opacity=".45" filter="url(#blur2${ns})"`);
  return { back: o, front: '', G: 620, rat: [560, 752, 0.95], handled: ['cars'] };
}

/** Canal Street: the Manhattan Bridge's stone arch and colonnade, Chinatown's signs beside it. */
function bridgeMouth(c) {
  const { ns, lay, dark, r } = c;
  let o = sky(ns) + farCity(ns, 55, { y: 150, h: 300, dark });
  // the arch: two massive piers, a vault, columns curving away on both sides
  const stone = dark ? '#6d6a62' : '#b4ad9e'; const stone2 = mix(stone, '#000000', 0.35);
  o += path('M260,620 L260,250 C260,90 940,90 940,250 L940,620 L840,620 L840,270 C840,160 360,160 360,270 L360,620 Z', stone);
  o += path('M360,620 L360,270 C360,160 840,160 840,270 L840,620 Z', '#06080c');
  o += rect(230, 200, 740, 26, stone2) + rect(240, 120, 720, 26, stone2, 'opacity=".7"');
  for (const x of [262, 300, 900, 938]) o += rect(x - 10, 240, 20, 380, stone2, 'opacity=".55"');
  for (let k = 0; k < 7; k += 1) { const t = k / 7; for (const s of [-1, 1]) { const x = 600 + s * (380 + t * 260); o += rect(x - 12 + s * 8, 300 + t * 40, 24 - t * 6, 320 - t * 40, stone, `opacity="${f(0.8 - t * 0.4)}"`); } }
  // through the arch: the ramp lit, a far traffic light
  o += path('M380,620 L520,400 L680,400 L820,620 Z', '#1a1e26') + (dark ? ell(600, 420, 120, 40, '#ffd98e', `opacity=".35" filter="url(#glow${ns})"`) + circ(660, 380, 5, lay.redLight ? '#ff3b30' : '#46e07a') : '');
  // Chinatown at the side: vertical signs, a lit window
  const sign = (x, y, h, col, ch) => rect(x, y, 46, h, '#120d0b') + rect(x + 4, y + 4, 38, h - 8, col, 'opacity=".9"') + ch.map((t, i) => `<text x="${x + 23}" y="${y + 38 + i * 44}" text-anchor="middle" font-family="'Songti SC','Noto Serif SC',serif" font-weight="700" font-size="30" fill="#fff3c8">${t}</text>`).join('') + (dark ? rect(x - 30, y, 106, h, col, `opacity=".22" filter="url(#glow${ns})"`) : '');
  o += sign(80, 230, 230, '#b3261e', ['茶', '餐', '廳']) + sign(1080, 260, 190, '#d8a21c', ['麵', '家']);
  o += rect(0, 610, W, 14, '#6a6f78') + pavement(ns, 622, { vx: 600, wet: c.wet });
  if (dark) o += pool(ns, 600, 700, 420, 70);
  return { back: o, front: '', G: 622, rat: [560, 752, 0.95], handled: ['redLight'] };
}

/** DUMBO under the bridge: the deck like a sky of steel, a granite tower base, cobbles, the river wind. */
function underBridge(c) {
  const { ns, lay, dark, r } = c; const vx = 640; const vy = 330;
  let o = sky(ns);
  const shore = skyline(ns, 77, 470, { tall: 0.8, dark, landmark: 'tower' });
  o += shore.svg + river(ns, r, 470, 560, { lights: shore.lights, dark, reduced: c.reduced });
  // the deck overhead: cross-beams running away toward the far shore, lit from below
  o += path(`M-40,-40 L1240,-40 L1240,150 L${vx + 40},${vy} L${vx - 40},${vy} L-40,170 Z`, '#10151c');
  for (let d = 0; d < 18; d += 1) {
    const k = 1 / (1 + d * 0.32); const yb = vy + (-40 - vy) * k; const xl = vx + (-40 - vx) * k; const xr = vx + (1240 - vx) * k;
    o += path(`M${f(xl)},${f(yb + 170 * k)} L${f(xr)},${f(yb + 190 * k)} L${f(xr)},${f(yb + 190 * k + 26 * k)} L${f(xl)},${f(yb + 170 * k + 26 * k)} Z`, '#263140') + stroke(`M${f(xl)},${f(yb + 170 * k + 26 * k)} L${f(xr)},${f(yb + 190 * k + 26 * k)}`, '#5a6d82', Math.max(1, 3 * k), 'opacity=".7"');
  }
  for (const xn of [-40, 300, 900, 1240]) o += stroke(`M${xn},${xn < vx ? 170 : 150} L${vx + (xn - vx) * 0.02},${vy}`, '#34414f', 10, 'opacity=".9"');
  if (dark) o += ell(560, 200, 300, 90, '#ffcf7e', `opacity=".1" filter="url(#glow${ns})"`);
  // the granite base of the tower, left, block by block; warehouse brick, right
  let gr = path('M-20,60 L300,110 L300,650 L-20,660 Z', dark ? '#3e3b36' : '#8a8478');
  for (let row = 0; row < 11; row += 1) { const y0 = 70 + row * 54; gr += stroke(`M-20,${y0} L300,${f(y0 + 50 - row * 4.5)}`, '#171512', 4, 'opacity=".85"') + stroke(`M-20,${y0 + 3} L300,${f(y0 + 53 - row * 4.5)}`, '#8a8274', 1.2, 'opacity=".25"'); for (let k = 0; k < 4; k += 1) { const x = -20 + ((row % 2) * 40) + k * 90; gr += stroke(`M${x},${f(y0 + (x + 20) * (50 - row * 4.5) / 320)} l0,54`, '#2a2824', 2, 'opacity=".5"'); } }
  gr += rect(-20, 60, 320, 600, '#000', `filter="url(#tex${ns})" opacity=".35"`) + path('M240,100 L300,110 L300,650 L240,652 Z', '#000', 'opacity=".35"');
  if (dark) gr += path('M300,110 L300,650 L-20,660 L-20,60 Z', '#ffcf7e', 'opacity=".05"');
  o += gr;
  o += grp(bricks(ns, 1000, 150, 240, 490, { base: [110, 46, 34], seed: 81, bh: 18, bw: 44 }), 'opacity=".9"') + rect(1000, 150, 240, 490, `url(#fadeUp${ns})`, 'opacity=".6"') + rect(990, 150, 14, 490, '#000', 'opacity=".4"');
  if (dark) o += windowLight(ns, 1050, 240, 60, 80, true) + windowLight(ns, 1140, 380, 60, 80, r() < 0.5);
  o += cobbles(ns, r, 560, { vx, wet: c.wet });
  if (dark) o += lamp(ns, 860, 330, 560, { side: -1 }) + pool(ns, 760, 680, 380, 70);
  if (lay.truck) {
    // a food truck closing up: boxy, a half-rolled shutter with warm light under it, a grease bin by the wheel
    o += rect(560, 430, 420, 190, '#c9b28a') + rect(560, 430, 420, 26, '#a8875a') + rect(600, 470, 300, 90, '#2a1d14') + rect(600, 470, 300, 46, '#8a8a80');
    for (let k = 0; k < 6; k += 1) o += rect(600, 470 + k * 8, 300, 3, '#6a6a62');
    o += rect(600, 516, 300, 44, '#ffcf7e', 'opacity=".85"') + (dark ? rect(560, 500, 420, 160, '#ffcf7e', `opacity=".14" filter="url(#glow${ns})"`) : '');
    o += rect(560, 620, 420, 18, '#1a1a1a') + circ(640, 640, 30, '#0b0b0c') + circ(900, 640, 30, '#0b0b0c') + circ(640, 640, 12, '#444') + circ(900, 640, 12, '#444');
    o += rect(990, 590, 56, 64, '#3a3f45', 'rx="4"') + rect(986, 584, 64, 10, '#2a2e33') + ell(1018, 590, 24, 4, '#6a5a2a', 'opacity=".8"');
  }
  // the wind off the river: paper and grit driven across
  let front = '';
  if (!c.reduced) front += `<g class="r2-draft">${stroke('M900,640 q60,-10 120,4 M940,680 q70,-12 150,2 M860,600 q50,-6 90,2', '#d9e2ea', 2, 'opacity=".35"')}${path('M1010,628 l26,-6 l6,16 l-24,6 Z', '#e8e1d0', 'opacity=".7"')}</g>`;
  else front += stroke('M900,640 q60,-10 120,4 M940,680 q70,-12 150,2', '#d9e2ea', 2, 'opacity=".25"');
  return { back: o, front, G: 560, rat: [580, 752, 0.95], handled: [] };
}

function bridge(c) {
  const v = c.variant ?? 'manhattan';
  if (v === 'under') return underBridge(c);
  if (v === 'mouth') return bridgeMouth(c);
  if (c.lay.span || ['manhattan', 'pulaski'].includes(v) && c.lay.span !== false) return span(c, v);
  return approach(c, v);
}

/* ------------------------------------------------------------------ the ferry */
function ferry(c) {
  const { ns, lay, dark, r } = c; const v = c.variant ?? 'whitehall';
  if (v === 'deck') return deck(c);
  let o = sky(ns);
  const far = skyline(ns, v === 'stgeorge' ? 91 : 93, 420, { tall: v === 'stgeorge' ? 0.9 : 0.4, dark, landmark: v === 'stgeorge' ? 'tower' : null });
  o += far.svg + river(ns, r, 420, 620, { lights: far.lights, dark, reduced: c.reduced });
  // the slip: timber fender racks either side, the boat in it (or pulling out, or gone)
  const boat = lay.boat ?? true;
  if (boat === 'leaving') o += ferryBoat(ns, 520, 470, 0.42, { dark }) + stroke('M500,480 C420,500 300,520 120,560', '#e8f0f6', 3, 'opacity=".25"');
  else if (boat) o += ferryBoat(ns, 120, 600, 1, { dark });
  for (const x of [40, 1100]) { o += rect(x, 300, 60, 320, '#2a2018'); for (let k = 0; k < 6; k += 1) o += rect(x - 6, 320 + k * 50, 72, 10, '#3a2c20'); }
  // the terminal floor at the gangway: steel plate, yellow edge, the gate
  o += rect(0, 612, W, 12, '#c9a43e') + rect(0, 624, W, 176, '#2c3036') + rect(0, 624, W, 176, '#000', `filter="url(#grit${ns})" opacity=".45"`);
  for (let k = 0; k < 10; k += 1) o += stroke(`M${k * 140 - 60},800 L${560 + k * 10},624`, '#1a1d22', 2, 'opacity=".6"');
  o += rect(0, 0, W, 60, '#101418') + (dark ? Array.from({ length: 5 }, (_, i) => rect(80 + i * 240, 44, 140, 8, '#eaf2ff') + rect(60 + i * 240, 40, 180, 60, '#eaf2ff', `opacity=".15" filter="url(#glow${ns})"`)).join('') : '');
  if (lay.people) o += crowd(ns, r, 640, 6);
  if (lay.crumbs) o += crumbs(rnd(5), 26, 300, 680, 600, 80);
  return { back: o, front: lay.people && dark ? rect(0, 600, W, 200, '#eaf2ff', 'opacity=".04"') : '', G: 624, rat: [620, 760, 0.92], handled: ['boat', 'people', 'crumbs'] };
}

/** Under a bench on the deck: the slats overhead, the cabin floor, the harbour going by. */
function deck(c) {
  const { ns, lay, dark, r } = c;
  let o = sky(ns);
  const far = skyline(ns, 95, 380, { tall: 0.7, dark, landmark: 'tower', x0: 200, x1: 1230 });
  o += far.svg + river(ns, r, 380, 560, { lights: far.lights, dark, reduced: c.reduced });
  // a small statue on its island, far off, a light at the torch
  o += grp(rect(120, 360, 40, 20, '#1b2836') + path('M132,360 L134,316 L142,300 L150,316 L148,360 Z', '#3a6a62') + stroke('M146,304 L156,284', '#3a6a62', 4) + circ(157, 282, 3, '#ffe2a8'), `filter="url(#far${ns})"`);
  // the cabin: windows framing the view, the rail outside
  o += rect(0, 150, W, 40, '#d9d2c4') + rect(0, 540, W, 40, '#c9c2b4') + Array.from({ length: 7 }, (_, i) => rect(i * 200 - 20, 150, 40, 430, '#cfc8b9')).join('');
  o += rect(0, 580, W, 220, '#5b5448') + rect(0, 580, W, 220, '#000', `filter="url(#grit${ns})" opacity=".35"`);
  for (let k = 0; k < 12; k += 1) o += stroke(`M${k * 120 - 300},800 L${300 + k * 60},580`, '#3d382f', 2, 'opacity=".6"');
  if (dark) o += rect(0, 0, W, 150, '#fff3d6', 'opacity=".05"') + ell(600, 600, 500, 60, '#fff3d6', 'opacity=".06"');
  // the bench: slats across the top of the view, two cast legs
  const front = rect(-20, 0, 1240, 60, '#a5643a') + rect(-20, 64, 1240, 40, '#8f5430') + rect(-20, 108, 1240, 30, '#7a4628') + rect(-20, 138, 1240, 10, '#000', 'opacity=".4"')
    + path('M150,140 L190,140 L230,800 L120,800 Z', '#2a2d33') + path('M1000,140 L1040,140 L1090,800 L980,800 Z', '#2a2d33');
  return { back: o, front, G: 580, rat: [600, 756, 0.9], handled: ['boat'] };
}

/* ------------------------------------------------------------------ the DUMBO waterfront */
function waterfront(c) {
  const { ns, lay, dark, r } = c;
  let o = sky(ns);
  const shore = skyline(ns, 61, 440, { tall: 1, dark, landmark: 'tower' });
  o += shore.svg + river(ns, r, 440, 600, { lights: shore.lights, dark, reduced: c.reduced });
  // the Manhattan Bridge comes over from the right, high
  o += path('M1240,40 C1050,120 900,200 760,260 L760,276 C900,218 1060,140 1240,62 Z', '#1a2230') + stroke('M1240,62 C1060,140 900,218 760,276', '#5b708a', 3);
  o += path('M1080,0 L1110,0 L1120,330 L1070,330 Z', '#232d3c') + path('M1040,0 L1060,0 L1066,330 L1032,330 Z', '#1c2532');
  for (let i = 0; i < 10; i += 1) o += circ(1240 - i * 52, 58 + i * 23, 2.5, '#ffe7b0', dark ? 'opacity=".8"' : 'opacity="0"');
  // the edge: a rail, the granite blocks, a lamp, benches
  o += rect(0, 596, W, 10, '#5d636b') + Array.from({ length: 14 }, (_, i) => rect(i * 90, 540, 6, 58, '#1b1e23')).join('') + stroke('M0,546 L1200,546', '#2c3036', 5);
  o += pavers(ns, 606, { vx: 600, col: dark ? '#4a4d52' : '#8f9095', col2: '#1a1c20' });
  o += grp(path('M120,560 L330,560 L330,590 L120,590 Z', '#2b2622') + rect(130, 590, 10, 24, '#111') + rect(310, 590, 10, 24, '#111') + rect(120, 520, 210, 12, '#2b2622'), `filter="url(#dof${ns})"`);
  if (dark) o += lamp(ns, 960, 300, 606) + pool(ns, 840, 690, 360, 70);
  if (lay.picnic) {
    // a bench by the rail with half a wedding cake left on it, a paper plate, frosting on the granite
    o += rect(760, 600, 300, 18, '#4a3a2c') + rect(760, 572, 300, 14, '#5a4636') + rect(780, 618, 12, 70, '#1a1a1a') + rect(1030, 618, 12, 70, '#1a1a1a');
    o += ell(900, 598, 70, 10, '#f2efe8') + path('M850,596 L850,540 Q900,528 950,540 L950,596 Z', '#f7f2ea') + path('M866,540 L866,506 Q900,498 934,506 L934,540 Z', '#fbf7f0') + path('M900,596 L900,506 L934,506 L934,540 L950,540 L950,596 Z', '#e9dccb');
    o += Array.from({ length: 6 }, (_, i) => circ(858 + i * 17, 542, 4, '#f2c6c8')).join('') + circ(900, 500, 6, '#f2c6c8') + (c.dark ? ell(900, 560, 120, 60, '#fff3d6', `opacity=".12" filter="url(#glow${ns})"`) : '');
    o += ell(700, 700, 22, 6, '#f7f2ea', 'opacity=".85"') + ell(640, 724, 14, 4, '#f7f2ea', 'opacity=".7"');
  }
  return { back: o, front: '', G: 606, rat: [560, 752, 0.95], handled: ['picnic'] };
}

/* ------------------------------------------------------------------ a Mott Haven community garden */
function garden(c) {
  const { ns, lay, dark, r } = c; const season = c.season;
  let o = sky(ns);
  // tenements around the block, fire escapes, a few windows lit
  for (const [x, w, base] of [[-20, 360, [118, 52, 38]], [330, 300, [140, 120, 98]], [620, 320, [104, 46, 34]], [930, 300, [126, 70, 52]]]) {
    o += bricks(ns, x, 40, w, 470, { base, seed: x + 7, bh: 18, bw: 46 }) + rect(x, 40, w, 470, '#000', 'opacity=".3"');
    o += windows(ns, r, x + 26, 80, Math.floor((w - 30) / 74), 4, { w: 40, h: 56, gx: 34, gy: 46, lit: dark ? 0.35 : 0, dark });
    if (x % 2 === 0) o += fireEscape(x + 30, 110, w - 80, 3, 100);
  }
  o = grp(o, `filter="url(#dof${ns})"`);
  // the garden: a painted shed with string lights, raised beds, poles of beans, sunflowers in summer
  let g = rect(0, 500, W, 130, '#2a2a1e');
  g += path('M760,500 L760,380 L870,330 L980,380 L980,500 Z', '#3a8a86') + path('M750,384 L870,322 L990,384', 'none', 'stroke="#8a3a2a" stroke-width="16"') + rect(840, 420, 54, 80, '#6a3a2a');
  if (dark) for (let i = 0; i < 18; i += 1) { const x = 600 + i * 30; const y = 300 + Math.sin(i / 2.5) * 14 + i * 2; g += circ(x, y, 3, ['#ffd98e', '#ff9a7a', '#9adfa0'][i % 3]) + circ(x, y, 12, '#ffd98e', `opacity=".18" filter="url(#blur2${ns})"`); }
  if (dark) g += stroke('M600,300 C700,330 820,320 1110,340', '#222', 1.5);
  for (const [x, w] of [[60, 220], [320, 240], [590, 140]]) g += rect(x, 560, w, 46, '#5a3e28') + rect(x, 556, w, 8, '#7a5838') + grass(rnd(x), 30, x + 6, x + w - 6, 558, season === 'winter' ? 10 : 34, { dry: season === 'winter' || season === 'fall' });
  for (let i = 0; i < 6; i += 1) { const x = 90 + i * 38; g += stroke(`M${x},560 L${x + 8},380`, '#6a5a3e', 3) + (season === 'winter' ? '' : Array.from({ length: 6 }, (_, k) => ell(x + 4 + (k % 2 ? 8 : -6), 400 + k * 26, 10, 6, '#3f6a32')).join('')); }
  if (season === 'summer') for (const x of [360, 420, 500]) g += stroke(`M${x},560 L${x + 6},360`, '#4a6a2a', 4) + circ(x + 6, 352, 20, '#e6b430') + circ(x + 6, 352, 8, '#4a2a14');
  o += grp(g, `filter="url(#dof${ns})"`);
  // the fence the rat runs along: chain-link on posts, a gap at the bottom where the dirt is dug out
  o += rect(0, 628, W, 172, '#2e2a22') + rect(0, 628, W, 172, '#000', `filter="url(#grit${ns})" opacity=".5"`);
  o += `<pattern id="link${ns}" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0 L26,0 M0,0 L0,26" stroke="#aab2bb" stroke-width="1.6" fill="none"/></pattern>` + rect(0, 250, W, 390, `url(#link${ns})`, 'opacity=".32"');
  for (const x of [40, 420, 800, 1180]) o += rect(x - 7, 240, 14, 400, '#7d858e') + rect(x - 7, 240, 4, 400, '#c0c7cf', 'opacity=".4"');
  o += stroke('M0,250 L1200,250', '#8d959e', 6);
  if (dark) o += lamp(ns, 1120, 140, 628, { side: -1, color: '#ffb35c' });
  o += path('M620,640 C640,614 700,612 720,640 Z', '#0f0c08');
  if (season === 'fall') o += leaves(r, 30, 0, 660, 1200, 120);
  return { back: o, front: '', G: 628, rat: [600, 756, 0.95], handled: ['fence'] };
}

/* ------------------------------------------------------------------ St. George: up the slope */
function slope(c) {
  const { ns, lay, dark, r } = c;
  let o = sky(ns);
  // below and behind: the harbour, a ferry crossing, Manhattan small and bright
  const far = skyline(ns, 97, 380, { tall: 0.5, dark, landmark: 'tower', x0: -30, x1: 620 });
  o += far.svg + river(ns, r, 380, 520, { lights: far.lights, dark, reduced: c.reduced });
  if (dark) o += grp(ferryBoat(ns, 300, 470, 0.14, { dark }), `filter="url(#far${ns})"`);
  // the hill: rising to the right, wooden houses stepping up it, porch lights
  o += path('M0,520 L380,520 C620,430 860,300 1240,150 L1240,800 L0,800 Z', '#1b2219');
  for (const [x, y, w, col] of [[560, 360, 150, '#7a8a96'], [740, 270, 170, '#a08a6a'], [940, 170, 180, '#6a7e6a']]) {
    o += path(`M${x - 10},${y} L${x + w / 2},${y - 70} L${x + w + 10},${y} Z`, '#2a2622') + rect(x, y, w, 140, col, 'opacity=".9"');
    for (let k = y + 8; k < y + 140; k += 10) o += rect(x, k, w, 1.5, '#000', 'opacity=".2"');
    o += windowLight(ns, x + 20, y + 30, 40, 46, dark && r() < 0.7) + windowLight(ns, x + w - 60, y + 30, 40, 46, dark && r() < 0.5) + (dark ? circ(x + w / 2, y + 96, 5, '#ffd98c') + circ(x + w / 2, y + 96, 26, '#ffd98c', `opacity=".25" filter="url(#blur2${ns})"`) : '');
  }
  o = grp(o, '');
  // the stepped sidewalk: concrete steps climbing to the right, a stone retaining wall beside
  o += path('M0,640 L1200,420 L1200,470 L0,690 Z', '#5a5a52');
  for (let k = 0; k < 14; k += 1) { const x = k * 92; const y = 640 - k * 18.3; o += rect(x, y, 92, 12, '#8a8a80') + rect(x, y + 12, 92, 6, '#3a3a34'); }
  o += path('M0,690 L1200,470 L1200,800 L0,800 Z', '#2a2b2e') + path('M0,690 L1200,470 L1200,800 L0,800 Z', '#000', `filter="url(#grit${ns})" opacity=".5"`);
  for (let k = 0; k < 7; k += 1) o += stroke(`M0,${720 + k * 14} L1200,${500 + k * 44}`, '#1a1b1e', 2, 'opacity=".5"');
  if (dark) o += lamp(ns, 300, 380, 640) + pool(ns, 420, 700, 340, 60);
  if (lay.fenceGap || lay.dog) o += rect(980, 400, 220, 6, '#6a5a44') + Array.from({ length: 8 }, (_, i) => rect(984 + i * 28, 400, 8, 110, '#6a5a44')).join('') + (lay.fenceGap ? rect(1068, 470, 30, 40, '#0a0b0c') : '');
  return { back: o, front: '', G: 690, rat: [560, 748, 0.92], handled: ['fenceGap'] };
}

/* ------------------------------------------------------------------ Long Island City: the loading dock */
function dock(c) {
  const { ns, lay, dark, r } = c;
  let o = sky(ns);
  // glass towers over the warehouses
  const towers = (x, w, h) => rect(x, 400 - h, w, h, '#101826') + Array.from({ length: Math.floor(h / 14) }, (_, k) => rect(x + 4, 404 - h + k * 14, w - 8, 3, dark ? '#9cc6ff' : '#5a6a7a', `opacity="${dark ? f(0.15 + r() * 0.35) : 0.3}"`)).join('');
  o += grp(towers(140, 90, 330) + towers(260, 70, 250) + towers(780, 110, 380) + towers(930, 70, 220) + (dark ? circ(835, 16, 4, '#ff4a4a') : ''), `filter="url(#far${ns})"`);
  // the warehouse wall and the dock: a concrete platform, bumpers, a roll-up door lit inside
  o += rect(0, 300, W, 260, '#3a3c40') + Array.from({ length: 12 }, (_, i) => rect(i * 100, 300, 2, 260, '#000', 'opacity=".25"')).join('');
  const lit = lay.dockLight || dark;
  o += rect(420, 340, 330, 220, lit ? '#f2f0dc' : '#22262c') + Array.from({ length: 6 }, (_, i) => rect(420, 340 + i * 10, 330, 5, '#8a8a80')).join('');
  if (lit) o += rect(440, 420, 80, 140, '#b8a27a') + rect(530, 450, 60, 110, '#a8926a') + rect(600, 410, 70, 150, '#c2ac84') + path('M420,560 L750,560 L900,800 L280,800 Z', '#fffbe6', `opacity=".18" filter="url(#blur2${ns})"`) + rect(380, 300, 410, 300, '#fffbe6', `opacity=".12" filter="url(#glow${ns})"`);
  o += rect(0, 556, W, 70, '#6a6a66') + rect(0, 556, W, 8, '#9a9a94') + rect(0, 626, W, 10, '#000', 'opacity=".4"');
  for (const x of [380, 780, 1100]) o += rect(x, 566, 34, 54, '#111', 'rx="4"');
  // a trailer backed in at the left, its tail lights on
  o += rect(-20, 330, 330, 250, '#d8d6d0') + rect(-20, 330, 330, 250, '#000', 'opacity=".25"') + rect(-20, 580, 330, 24, '#1a1a1a') + circ(40, 640, 30, '#0b0b0c') + circ(250, 640, 30, '#0b0b0c') + rect(280, 520, 14, 28, '#ff3b30', dark ? '' : 'opacity=".5"') + (dark ? ell(287, 534, 30, 24, '#ff3b30', `opacity=".35" filter="url(#blur2${ns})"`) : '');
  // pallets and boxes along the dock
  o += rect(820, 510, 120, 46, '#8a6a42') + rect(830, 470, 100, 40, '#b0905e') + rect(960, 520, 90, 36, '#7a5a3a');
  o += pavement(ns, 636, { vx: 600, top: '#3c4148', bottom: '#16191e', wet: c.wet });
  if (lay.bags) o += bags(ns, 900, 710, c.key) + bags(ns, 1020, 720, c.key);
  return { back: o, front: '', G: 636, rat: [600, 756, 0.95], handled: ['dockLight', 'bags'] };
}

/* ------------------------------------------------------------------ Mott Haven: back yards */
function yard(c) {
  const { ns, lay, dark, r } = c;
  let o = sky(ns);
  o += grp(bricks(ns, -20, 20, 640, 520, { base: [116, 50, 36], seed: 33, bh: 18, bw: 46 }) + rect(-20, 20, 640, 520, '#000', 'opacity=".35"') + windows(ns, r, 20, 60, 7, 4, { w: 40, h: 56, gx: 34, gy: 50, lit: dark ? 0.3 : 0, dark }) + fireEscape(60, 90, 360, 3, 110)
    + bricks(ns, 620, 80, 600, 460, { base: [140, 118, 96], seed: 35, bh: 18, bw: 46 }) + rect(620, 80, 600, 460, '#000', 'opacity=".3"') + windows(ns, r, 660, 120, 6, 4, { w: 40, h: 56, gx: 40, gy: 46, lit: dark ? 0.3 : 0, dark }), `filter="url(#dof${ns})"`);
  o += stroke('M0,200 C300,240 700,230 1200,190', '#111', 1.5) + rect(200, 222, 40, 50, '#c9c2b4', 'opacity=".7"') + rect(380, 230, 60, 70, '#8a3a3a', 'opacity=".7"') + rect(700, 228, 46, 58, '#3a5a7a', 'opacity=".7"');
  // board fences between the yards, a gap at the bottom of one
  for (let i = 0; i < 14; i += 1) o += rect(i * 90, 430, 84, 200, i % 2 ? '#4a3a2c' : '#55443a') + rect(i * 90, 430, 84, 6, '#000', 'opacity=".3"');
  o += path('M640,632 C650,604 710,604 720,632 Z', '#0b0907');
  o += rect(0, 628, W, 172, '#2a2620') + rect(0, 628, W, 172, '#000', `filter="url(#grit${ns})" opacity=".5"`) + grass(r, 60, 0, 1200, 640, 30, { dry: c.season === 'winter' });
  o += ell(940, 690, 70, 24, '#121212') + ell(940, 684, 50, 14, '#2a2a2a') + rect(220, 650, 50, 60, '#6a7e8a', 'rx="4"');
  if (dark) o += windowLight(ns, 300, 470, 0, 0, false) + pool(ns, 600, 700, 380, 60, 0.6);
  return { back: o, front: '', G: 628, rat: [560, 756, 0.95], handled: [] };
}

/* ------------------------------------------------------------------ street variants */
function industrial(c) {
  const { ns, lay, dark, r } = c;
  let o = sky(ns);
  // gas tanks and sheds, the Pulaski ramp rising at the back, sodium light
  o += grp(path('M80,470 L80,330 C80,300 300,300 300,330 L300,470 Z', '#1d232c') + path('M330,470 L330,360 C330,340 480,340 480,360 L480,470 Z', '#181e27') + path('M640,460 L1240,300 L1240,330 L640,480 Z', '#151b24') + Array.from({ length: 8 }, (_, i) => rect(700 + i * 70, 460 - i * 19, 8, 60, '#151b24')).join(''), `filter="url(#far${ns})"`);
  o += rect(0, 440, W, 160, '#2b2f33') + Array.from({ length: 24 }, (_, i) => rect(i * 50, 440, 2, 160, '#000', 'opacity=".35"')).join('') + rect(0, 440, W, 10, '#4a5056');
  o += `<pattern id="link${ns}" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0 L24,0 M0,0 L0,24" stroke="#aab2bb" stroke-width="1.4" fill="none"/></pattern>` + rect(0, 470, W, 160, `url(#link${ns})`, 'opacity=".3"') + stroke('M0,470 L1200,470', '#8d959e', 4);
  for (const x of [100, 500, 900]) o += rect(x - 5, 460, 10, 170, '#7d858e');
  o += grass(r, 50, 0, 1200, 628, 40, { dry: true });
  o += pavement(ns, 630, { vx: 600, top: '#3a3f46', bottom: '#15181c', wet: c.wet });
  if (dark) o += lamp(ns, 760, 230, 630, { color: '#ffa94a' }) + pool(ns, 760, 700, 400, 70) + rect(0, 0, W, H, '#ff9a3a', 'opacity=".04"');
  return { back: o, front: '', G: 630, rat: [560, 752, 0.95], handled: [] };
}

function longWall(c) {
  const { ns, lay, dark, r } = c; const vx = 760; const vy = 470;
  let o = sky(ns) + farCity(ns, 63, { y: 230, h: 220, dark });
  // the elevated tracks overhead, a lit train crossing
  o += rect(0, 80, W, 40, '#161a20') + Array.from({ length: 9 }, (_, i) => path(`M${i * 150},120 L${i * 150 + 20},120 L${i * 150 + 30},470 L${i * 150 - 10},470 Z`, '#14181e')).join('') + stroke('M0,120 L1200,120', '#2a3038', 6);
  if (dark || lay.train) o += rect(80, 40, 900, 40, '#3a4350') + Array.from({ length: 16 }, (_, i) => rect(100 + i * 54, 48, 34, 20, '#ffe7a8', 'opacity=".85"')).join('') + rect(60, 20, 960, 80, '#ffe7a8', `opacity=".12" filter="url(#glow${ns})"`);
  // the wall: long, concrete, painted over and over, running away to the left
  o += path(`M0,180 L${vx},${f(vy - 40)} L${vx},${vy} L0,700 Z`, '#46484b') + path(`M0,180 L${vx},${f(vy - 40)} L${vx},${vy} L0,700 Z`, '#000', `filter="url(#tex${ns})" opacity=".4"`);
  const tags = ['#c43a5a', '#2f8ab8', '#d8b030', '#3aa86a', '#8a4ac0', '#e06a2a'];
  const wy = (x, t) => 180 + (vy - 40 - 180) * (x / vx) + t * ((700 + (vy - 700) * (x / vx)) - (180 + (vy - 40 - 180) * (x / vx)));
  for (let i = 0; i < 7; i += 1) {
    const x0 = 10 + i * 100 * (1 - i * 0.06); const x1 = x0 + 90 * (1 - i * 0.08);
    o += path(`M${f(x0)},${f(wy(x0, 0.3))} L${f(x1)},${f(wy(x1, 0.3))} L${f(x1)},${f(wy(x1, 0.82))} L${f(x0)},${f(wy(x0, 0.82))} Z`, tags[i % 6], 'opacity=".55"');
    o += stroke(`M${f(x0 + 10)},${f(wy(x0 + 10, 0.5))} C${f(x0 + 30)},${f(wy(x0 + 30, 0.3))} ${f(x1 - 30)},${f(wy(x1 - 30, 0.75))} ${f(x1 - 8)},${f(wy(x1 - 8, 0.45))}`, i % 2 ? '#f2f0e8' : '#14161a', 6 * (1 - i * 0.1), 'opacity=".75"');
  }
  o += pavement(ns, 640, { vx, wet: c.wet }) + path(`M0,700 L${vx},${vy} L${vx},${vy + 6} L0,720 Z`, '#2a2c2e');
  if (dark) o += lamp(ns, 1060, 280, 640, { side: -1 }) + pool(ns, 900, 710, 360, 70);
  return { back: o, front: '', G: 640, rat: [520, 752, 0.95], handled: ['train', 'wall'] };
}

function cobbleStreet(c) {
  const { ns, lay, dark, r } = c; const vx = 600; const vy = 500;
  let o = sky(ns);
  // the bridge tower framed at the end of the street
  o += grp(path('M520,40 L540,40 L548,470 L512,470 Z M660,40 L680,40 L688,470 L652,470 Z', '#2b3646') + rect(512, 60, 176, 24, '#2b3646') + rect(512, 200, 176, 16, '#2b3646') + stroke('M-40,300 C200,420 420,120 530,60 M680,60 C800,120 1000,420 1240,300', '#2b3646', 5), `filter="url(#far${ns})"`);
  o += river(ns, r, 470, 500, { lights: [[600, '#ffcf7e', 40]], dark, reduced: c.reduced });
  // the Belgian block, then the warehouse walls on both sides, running to the river
  o += cobbles(ns, r, 500, { vx, wet: c.wet });
  o += perspBricks(ns, { xn: 0, xf: 470, vx, vy, yTop: -60, yBot: 800, seed: 17, base: [120, 52, 36] }) + perspBricks(ns, { xn: 1200, xf: 730, vx, vy, yTop: -60, yBot: 800, seed: 19, base: [104, 44, 32], shade: 0.08 });
  if (dark) o += windowLight(ns, 80, 140, 70, 110, true) + windowLight(ns, 1060, 200, 60, 100, r() < 0.6);
  if (dark) o += lamp(ns, 1000, 320, 640, { side: -1 }) + pool(ns, 800, 700, 340, 70);
  return { back: o, front: '', G: 500, rat: [600, 756, 0.95], handled: [] };
}

export const BOROUGH = { bridge, ferry, waterfront, garden, slope, dock, yard, industrial, longWall, cobbleStreet };
