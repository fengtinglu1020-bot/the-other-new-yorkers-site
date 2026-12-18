/**
 * build.js — Pieces of the city that several places share: the far skyline with its lit
 * windows and water towers, brick walls drawn in perspective, pavement, puddles that hold
 * a reflection, fire escapes, lamp pools.
 */
import { f, rnd, rect, circ, ell, path, stroke, grp, mix, Batch, rot, ellD } from './kit.js';

/** The far side of the city: two depths of rooftops, water towers, lit windows. Soft focus. */
export function farCity(ns, seed, { y = 150, h = 260, lit = 0.42, dark = true, ink = '#0d1526', ink2 = '#141e33', spire = false } = {}) {
  const r = rnd(seed); let back = ''; let front = ''; const WB = new Batch();
  // back row: tall, pale with distance
  let x = -40;
  while (x < 1240) {
    const w = 70 + r() * 120; const top = y - 60 + r() * 90;
    back += rect(x, top, w, h + 120, ink2);
    if (r() < 0.25) back += rect(x + w * 0.3, top - 30 - r() * 40, w * 0.25, 40, ink2);
    x += w + 4;
  }
  if (spire) back += path(`M820,${y - 150} L826,${y - 230} L832,${y - 150} Z M790,${y - 150} L862,${y - 150} L850,${y - 60} L802,${y - 60} Z`, ink2);
  // front row: lower, darker, with water towers and windows
  x = -30;
  while (x < 1240) {
    const w = 90 + r() * 150; const top = y + 20 + r() * 90;
    front += rect(x, top, w, h, ink);
    if (r() < 0.45) {
      const tx = x + 20 + r() * (w - 70);
      front += rect(tx, top - 46, 40, 34, ink) + path(`M${f(tx - 4)},${f(top - 46)} L${f(tx + 20)},${f(top - 66)} L${f(tx + 44)},${f(top - 46)} Z`, ink)
        + rect(tx + 4, top - 12, 4, 12, ink) + rect(tx + 32, top - 12, 4, 12, ink);
    }
    for (let wy = top + 18; wy < top + h - 20; wy += 30) {
      for (let wx = x + 12; wx < x + w - 18; wx += 26) {
        if (r() < (dark ? lit : 0.15)) WB.add(`fill="${r() < 0.6 ? '#ffcf7e' : '#f0a85a'}" opacity="${dark ? (r() < 0.5 ? 0.65 : 0.9) : 0.25}"`, `M${Math.round(wx)} ${Math.round(wy)}h13v16h-13z`);
      }
    }
    x += w + 6;
  }
  const glow = dark ? rect(0, y + 40, 1200, h, '#ffb760', `opacity=".05" filter="url(#glow${ns})"`) : '';
  return grp(grp(back, `opacity=".85" filter="url(#far${ns})"`) + grp(front + WB.out() + glow, `filter="url(#dof${ns})"`));
}

/**
 * A brick wall in perspective, its courses running to the vanishing point (vx, vy).
 * The near edge is at x = xn between yTop and yBot; the wall ends at x = xf.
 */
export function perspBricks(ns, { xn, xf, vx, vy, yTop, yBot, bh = 34, base = [118, 48, 34], seed = 5, depth = 20, shade = 0.0 } = {}) {
  const r = rnd(seed); const dir = Math.sign(xf - xn);
  const Y = (X, yn) => vy + (yn - vy) * (vx - X) / (vx - xn);
  const X = (d) => vx - (vx - xn) / (1 + d * 0.11);
  let o = path(`M${xn},${yTop} L${xf},${f(Y(xf, yTop))} L${xf},${f(Y(xf, yBot))} L${xn},${yBot} Z`, mix('#000000', `#${base.map((c) => c.toString(16).padStart(2, '0')).join('')}`, 0.22));
  const B = new Batch(); const R = Math.round; const tones = 10;
  let row = 0;
  for (let yn = yTop; yn < yBot; yn += bh, row += 1) {
    const a = yn + 1.6; const b = Math.min(yBot, yn + bh) - 1.6;
    for (let d = (row % 2) * 0.5; d < depth; d += 1) {
      const x0 = X(d) + dir * 1.2; const x1 = X(d + 1) - dir * 1.2;
      if ((x1 - x0) * dir < 1.2) break;
      if ((x0 - xf) * dir > 0) break;
      const xe = (x1 - xf) * dir > 0 ? xf : x1;
      const t = (0.78 + r() * 0.44) * (1 - Math.min(0.6, d / depth) * 0.7 - shade);
      const k = Math.max(0, Math.min(tones - 1, Math.floor(((t - 0.3) / 0.92) * tones)));
      B.add(String(k), `M${R(x0)} ${R(Y(x0, a))}L${R(xe)} ${R(Y(xe, a))}L${R(xe)} ${R(Y(xe, b))}L${R(x0)} ${R(Y(x0, b))}Z`);
    }
  }
  for (const [k, d] of B.m) { const t = 0.3 + ((Number(k) + 0.5) / tones) * 0.92; o += `<path d="${d}" fill="#${base.map((c) => Math.min(255, Math.round(c * t)).toString(16).padStart(2, '0')).join('')}"/>`; }
  return o;
}
/** y on a perspective line from the near edge toward the vanishing point. */
export const perspY = (X, yn, xn, vx, vy) => vy + (yn - vy) * (vx - X) / (vx - xn);

/** Pavement: concrete slabs in perspective, a little darker toward the camera. */
export function pavement(ns, G, { vx = 600, top = '#4c5462', bottom = '#1e232c', joints = '#0e131c', wet = false, cross = [0.35, 0.75] } = {}) {
  const id = `pv${ns}${G}`;
  let o = `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>` + rect(0, G, 1200, 800 - G, `url(#${id})`);
  o += rect(0, G, 1200, 800 - G, '#000', `filter="url(#grit${ns})" opacity=".5"`);
  const h = 800 - G;
  for (const xx of [-900, -600, -300, 0, 300, 600, 900, 1200, 1500, 1800, 2100]) o += stroke(`M${f(vx + (xx - vx) * 0.55)},${G} L${f(vx + (xx - vx) * 1.7)},800`, joints, 2.4, 'opacity=".65"');
  for (const t of cross) o += stroke(`M0,${f(G + h * t * t)} L1200,${f(G + h * t * t)}`, joints, 2.2, 'opacity=".55"');
  const rg = rnd(G * 7 + vx);
  for (let i = 0; i < 26; i += 1) { const y = G + h * (0.15 + rg() * 0.85); const sz = 2 + (y - G) / h * 6; o += ell(rg() * 1200, y, sz * 1.6, sz * 0.7, '#14171c', `opacity="${f(0.35 + rg() * 0.3)}"`); }
  o += stroke(`M${f(200 + rg() * 300)},${f(G + h * 0.5)} l40,10 l30,-6 l50,14 l20,-4`, joints, 1.6, 'opacity=".8"');
  if (wet) o += rect(0, G, 1200, h, '#8fb2d0', 'opacity=".05"');
  return o;
}

/** A puddle that holds a blurred, flipped copy of `refId` (mirrored about y = mirror). */
export function puddle(ns, cx, cy, rx, ry, { refId = null, mirror = 640, glow = null, reduced = false, dry = false } = {}) {
  if (dry) return ell(cx, cy, rx, ry, '#3b332a', 'opacity=".38"') + ell(cx, cy, rx * 0.8, ry * 0.7, 'none', 'stroke="#5a4d3c" stroke-width="2" opacity=".5"') + stroke(`M${cx - rx * 0.5},${cy} l20,-4 l14,6 M${cx + rx * 0.2},${cy + 4} l18,-6`, '#2a2219', 1.6, 'opacity=".7"');
  const cid = `pd${ns}${Math.round(cx)}`;
  let o = `<clipPath id="${cid}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath>` + ell(cx, cy, rx, ry, '#0c121c');
  o += `<g clip-path="url(#${cid})" opacity=".6">`;
  if (refId) o += `<use href="#${refId}" transform="translate(0 ${2 * mirror}) scale(1 -1)" filter="url(#blur2${ns})"/>`;
  if (glow) o += ell(cx - rx * 0.3, cy - ry * 0.2, rx * 0.4, ry * 0.4, glow, `opacity=".55" filter="url(#blur2${ns})"`);
  o += rect(cx - rx, cy - ry, rx * 2, ry * 2, '#4b6d8a', 'opacity=".12"') + '</g>';
  o += ell(cx, cy, rx, ry, 'none', 'stroke="#9fb6cc" stroke-width="1.2" opacity=".25"');
  if (!reduced) o += `<g class="r2-ripple">${ell(cx + rx * 0.2, cy, rx * 0.15, ry * 0.18, 'none', 'stroke="#9fb6cc" stroke-width="1.2" opacity=".5"')}</g>`;
  return o;
}

/** A fire escape on a flat facade: landings, railings, ladders. */
export function fireEscape(x, y, w, floors, fh, ink = '#07080b', light = '#ffc77a') {
  let o = '';
  for (let i = 0; i < floors; i += 1) {
    const yy = y + i * fh;
    o += rect(x, yy, w, 6, ink) + rect(x, yy - 34, w, 3, ink);
    for (let k = 0; k <= w; k += 14) o += rect(x + k, yy - 34, 2, 34, ink);
    o += stroke(`M${x + 12},${yy - 2} L${x + w - 18},${yy + fh - 8}`, ink, 4);
    for (let k = 1; k < 8; k += 1) o += stroke(`M${f(x + 12 + (w - 30) * k / 8)},${f(yy + (fh - 6) * k / 8)} l10,0`, ink, 2);
    o += stroke(`M${x},${yy} L${x + w},${yy}`, light, 1.2, 'opacity=".25"');
  }
  return o;
}

/** A row of windows on a facade. `lit` is the share that are lit (at night). */
export function windows(ns, r, x, y, cols, rows, { w = 46, h = 70, gx = 34, gy = 46, lit = 0.4, dark = true, frame = '#0b0d12', sill = '#8a7f72' } = {}) {
  let o = '';
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const wx = x + i * (w + gx); const wy = y + j * (h + gy); const on = dark && r() < lit;
      o += rect(wx - 4, wy - 4, w + 8, h + 8, frame);
      o += on ? rect(wx, wy, w, h, r() < 0.5 ? '#ffcf7e' : '#f2b064', 'opacity=".9"') + rect(wx, wy, w, h * 0.4, '#fff1c8', 'opacity=".25"') + rect(wx + w * 0.55, wy, w * 0.45, h, '#000', 'opacity=".18"')
        : rect(wx, wy, w, h, dark ? '#141d2e' : '#55687a') + rect(wx, wy, w, h, '#fff', `opacity="${dark ? 0.03 : 0.12}"`);
      o += rect(wx - 2, wy + h / 2 - 1.5, w + 4, 3, frame) + rect(wx - 6, wy + h + 4, w + 12, 5, sill, 'opacity=".7"');
    }
  }
  return o;
}

/** A warm pool of light on the ground. */
export const pool = (ns, cx, cy, rx, ry, op = 1) => ell(cx, cy, rx, ry, `url(#pool${ns})`, `opacity="${op}"`);

/** Fallen leaves, scattered (autumn), or a few (other seasons). */
export function leaves(r, n, x0, y0, w, h, cols = ['#a4682d', '#8a5a2b', '#c47a32', '#6d4b2a']) {
  const B = new Batch(); const V = new Batch();
  for (let i = 0; i < n; i += 1) {
    const x = x0 + r() * w; const y = y0 + r() * h; const a = (r() * 180) | 0; const s = 0.7 + r() * 0.6;
    const P = [[6, -8], [16, -8], [22, 0], [16, 8], [6, 8]].map(([dx, dy]) => rot(dx * s, dy * s, a));
    B.add(`fill="${cols[(r() * cols.length) | 0]}"`, `M${f(x)} ${f(y)}C${f(x + P[0][0])} ${f(y + P[0][1])} ${f(x + P[1][0])} ${f(y + P[1][1])} ${f(x + P[2][0])} ${f(y + P[2][1])}C${f(x + P[3][0])} ${f(y + P[3][1])} ${f(x + P[4][0])} ${f(y + P[4][1])} ${f(x)} ${f(y)}Z`);
    V.add('stroke="#3a2414"', `M${f(x)} ${f(y)}l${f(P[2][0])} ${f(P[2][1])}`);
  }
  return B.out() + V.out('fill="none" stroke-width=".8" opacity=".5"');
}
/** Grass blades along the ground. */
export function grass(r, n, x0, x1, y, h, { col = '#3d6a35', col2 = '#2c4f28', dry = false } = {}) {
  const B = new Batch();
  for (let i = 0; i < n; i += 1) {
    const x = x0 + r() * (x1 - x0); const hh = h * (0.5 + r() * 0.7); const lean = (r() - 0.5) * 24;
    B.add(`stroke="${dry ? '#7a6a44' : r() < 0.5 ? col : col2}" stroke-width="${r() < 0.5 ? 3.5 : 5.5}"`, `M${f(x)} ${y}C${f(x + lean * 0.3)} ${f(y - hh * 0.5)} ${f(x + lean * 0.7)} ${f(y - hh * 0.8)} ${f(x + lean)} ${f(y - hh)}`);
  }
  return B.out('fill="none" stroke-linecap="round"');
}
/** A tree: trunk and branches; a canopy of leaf clusters for the season, bare twigs in winter. */
export function tree(ns, r, x, ground, h, season, { ink = '#15110e', leaf = null, blur = '', light = '#ffc77a' } = {}) {
  const LEAF = { spring: ['#4d7a3c', '#6c9a4c', '#e6b8c4'], summer: ['#1f3b22', '#2d5230', '#244527'], fall: ['#8a4f22', '#b0662a', '#6d4019'], winter: null };
  const lc = leaf ?? (season in LEAF ? LEAF[season] : LEAF.summer);
  let o = path(`M${x - 22},${ground} C${x - 12},${ground - h * 0.4} ${x - 8},${ground - h * 0.6} ${x - 6},${ground - h * 0.75} L${x + 6},${ground - h * 0.75} C${x + 8},${ground - h * 0.6} ${x + 12},${ground - h * 0.4} ${x + 22},${ground} Z`, ink);
  const ends = [];
  for (let i = 0; i < 7; i += 1) {
    const by = ground - h * (0.45 + i * 0.07); const dir = i % 2 ? 1 : -1; const len = h * (0.36 - i * 0.03);
    const ex = x + dir * len; const ey = by - len * 0.75; ends.push([ex, ey, dir]);
    o += stroke(`M${x},${f(by)} C${f(x + dir * len * 0.4)},${f(by - len * 0.3)} ${f(x + dir * len * 0.7)},${f(by - len * 0.5)} ${f(ex)},${f(ey)}`, ink, Math.max(2, 9 - i));
  }
  if (!lc) {
    for (const [ex, ey, dir] of ends) for (let k = 0; k < 4; k += 1) o += stroke(`M${f(ex)},${f(ey)} l${f(dir * (10 + r() * 30))},${f(-14 - r() * 30)}`, ink, 1.4);
    return grp(o, blur ? `filter="url(#${blur}${ns})"` : '');
  }
  const cx = x; const cy = ground - h * 0.8; const rx = h * 0.44; const ry = h * 0.3;
  o += ell(cx, cy + ry * 0.15, rx * 0.92, ry * 0.85, mix(lc[0], '#000000', 0.5));
  const B = new Batch();
  for (let i = 0; i < 90; i += 1) {
    const a = r() * Math.PI * 2; const d = Math.sqrt(r()); const px = cx + Math.cos(a) * rx * d; const py = cy + Math.sin(a) * ry * d;
    const top = Math.round((1 - (py - (cy - ry)) / (2 * ry)) * 3) / 3;
    B.add(`fill="${mix(mix(lc[(r() * lc.length) | 0], '#000000', 0.35 * (1 - top)), light, top * 0.12)}"`, ellD(px, py, 14 + r() * 18, 10 + r() * 12));
  }
  o += B.out('opacity=".9"');
  return grp(o, blur ? `filter="url(#${blur}${ns})"` : '');
}
/** A shrub: a dark mound covered in small leaf clusters, lighter where the light falls. */
export function shrub(r, x, y, w, h, cols = ['#1c3a1f', '#244a26', '#163018'], light = '#ffc77a') {
  let o = path(`M${x - w / 2},${y} C${x - w / 2},${y - h * 0.9} ${x - w * 0.2},${y - h} ${x},${y - h} C${x + w * 0.2},${y - h} ${x + w / 2},${y - h * 0.9} ${x + w / 2},${y} Z`, mix(cols[0], '#000000', 0.45));
  const B = new Batch();
  for (let i = 0; i < Math.round(w / 5); i += 1) {
    const t = r(); const px = x - w / 2 + t * w; const ty = y - h * Math.sin(t * Math.PI) * (0.75 + r() * 0.25); const py = ty + r() * (y - ty);
    const top = Math.round((1 - (py - (y - h)) / h) * 3) / 3;
    B.add(`fill="${mix(mix(cols[(r() * cols.length) | 0], '#000000', 0.3 * (1 - top)), light, top * 0.1)}"`, ellD(px, py, 10 + r() * 14, 7 + r() * 9));
  }
  return o + B.out();
}

/** Snow lying along the bottom of a scene and on ledges. */
export const snowBank = (y = 740) => path(`M0,800 L0,${y} C200,${y - 20} 400,${y + 6} 600,${y - 10} C800,${y - 24} 1000,${y} 1200,${y - 16} L1200,800 Z`, '#e3ebf2')
  + stroke(`M0,${y} C200,${y - 20} 400,${y + 6} 600,${y - 10} C800,${y - 24} 1000,${y} 1200,${y - 16}`, '#ffffff', 3, 'opacity=".7"') + path(`M0,800 L0,${y + 30} C300,${y + 20} 900,${y + 30} 1200,${y + 14} L1200,800 Z`, '#9fb2c8', 'opacity=".35"');

export { f, rnd, rect, circ, ell, path, stroke, grp, mix };
