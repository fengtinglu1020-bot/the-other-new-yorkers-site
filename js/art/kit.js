/**
 * kit.js — The drawing toolkit shared by every picture: small SVG helpers, seeded randomness,
 * filters (grain, fur roughness, depth of field, glow), materials (brick, concrete, wood) and
 * the light that lies over a finished scene (lamp pools, haze, rain, grain, vignette).
 *
 * Every function returns an SVG string. Ids are made unique per picture with `ns`, because
 * several pictures can be on the page at once.
 */
export const W = 1200; export const H = 800;

export const f = (n) => Math.round(n * 10) / 10;
export function rnd(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export const rect = (x, y, w, h, fill, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${extra}/>`;
export const circ = (cx, cy, r, fill, extra = '') => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${fill}" ${extra}/>`;
export const ell = (cx, cy, rx, ry, fill, extra = '') => `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" ${extra}/>`;
export const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const stroke = (d, color, w = 2, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
export const line = (x1, y1, x2, y2, color, w = 2, extra = '') => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${color}" stroke-width="${w}" ${extra}/>`;
export const grp = (inner, extra = '') => `<g ${extra}>${inner}</g>`;
/** Many small marks drawn as a few <path>s: marks that share a look share one element. */
export class Batch {
  constructor() { this.m = new Map(); }
  add(attrs, d) { this.m.set(attrs, (this.m.get(attrs) ?? '') + d); return this; }
  out(common = '') { let o = ''; for (const [a, d] of this.m) o += `<path d="${d}" ${common} ${a}/>`; return o; }
}
/** An ellipse as a sub-path, so many can share one <path>. */
export const ellD = (cx, cy, rx, ry) => `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0`;
/** Rotate (dx, dy) by deg degrees. */
export const rot = (dx, dy, deg) => { const a = deg * Math.PI / 180; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; };

/** Mix two #rrggbb colours (t = 0 → a, 1 → b). */
export function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16); const pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('')}`;
}
export const shade = (hex, amt) => (amt >= 0 ? mix(hex, '#ffffff', amt) : mix(hex, '#000000', -amt));

/* ------------------------------------------------------------------ light rigs per time of day */
export const LIGHT = {
  night: { sky: ['#060b16', '#121d33', '#243150'], key: '#ffc778', keyA: 0.55, amb: '#8fa7c8', ground: ['#283244', '#121722'], tint: 'rgba(6,12,28,.22)', grade: 0.0 },
  dusk: { sky: ['#141b34', '#5a3a52', '#c27858'], key: '#ffb46a', keyA: 0.45, amb: '#c79a8a', ground: ['#3a3f4c', '#1e2230'], tint: 'rgba(90,40,40,.10)', grade: 0.0 },
  dawn: { sky: ['#17213d', '#6b5a74', '#e0a184'], key: '#ffcf9a', keyA: 0.4, amb: '#d0b0a8', ground: ['#454c5c', '#232835'], tint: 'rgba(120,70,70,.08)', grade: 0.0 },
  morning: { sky: ['#7d97b0', '#c8cfd3', '#efe2cc'], key: '#fff1d6', keyA: 0.3, amb: '#dfe6ec', ground: ['#7b8792', '#4e5864'], tint: 'rgba(255,236,210,.05)', grade: 0.0 },
  day: { sky: ['#6f95b6', '#a9c3d6', '#dbe6ec'], key: '#fff6e2', keyA: 0.25, amb: '#e6eef4', ground: ['#7d8b96', '#4f5b66'], tint: 'rgba(255,255,255,0)', grade: 0.0 },
};

/* ------------------------------------------------------------------ filters and gradients */
export function defs(ns, L) {
  return `<defs>
  <filter id="grain${ns}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .1"/></feComponentTransfer><feComposite in2="SourceGraphic" operator="in"/></filter>
  <filter id="tex${ns}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".03 .11" numOctaves="4" seed="11" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 -.17" result="a"/><feComposite in="a" in2="SourceGraphic" operator="in"/></filter>
  <filter id="grit${ns}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="3" seed="19" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .7 -.3" result="a"/><feComposite in="a" in2="SourceGraphic" operator="in"/></filter>
  <filter id="dof${ns}" x="-3%" y="-3%" width="106%" height="106%"><feGaussianBlur stdDeviation="1.2"/></filter>
  <filter id="far${ns}" x="-3%" y="-3%" width="106%" height="106%"><feGaussianBlur stdDeviation="2.6"/></filter>
  <filter id="soft${ns}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
  <filter id="blur2${ns}" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter>
  <filter id="shade${ns}"><feColorMatrix type="matrix" values=".72 0 0 0 0  0 .7 0 0 0  0 0 .72 0 0  0 0 0 1 0"/></filter>
  <filter id="dimr${ns}" x="-3%" y="-3%" width="106%" height="106%"><feGaussianBlur stdDeviation="1.2"/><feColorMatrix type="matrix" values=".42 0 0 0 0  0 .42 0 0 0  0 0 .48 0 0  0 0 0 1 0"/></filter>
  <filter id="glow${ns}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="18"/></filter>
  <linearGradient id="sky${ns}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.sky[0]}"/><stop offset=".65" stop-color="${L.sky[1]}"/><stop offset="1" stop-color="${L.sky[2]}"/></linearGradient>
  <linearGradient id="ground${ns}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.ground[0]}"/><stop offset="1" stop-color="${L.ground[1]}"/></linearGradient>
  <linearGradient id="haze${ns}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.amb}" stop-opacity="0"/><stop offset=".5" stop-color="${L.amb}" stop-opacity=".11"/><stop offset="1" stop-color="${L.amb}" stop-opacity="0"/></linearGradient>
  <radialGradient id="vig${ns}" cx=".5" cy=".46" r=".8"><stop offset=".48" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".68"/></radialGradient>
  <radialGradient id="pool${ns}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${L.key}" stop-opacity=".5"/><stop offset="1" stop-color="${L.key}" stop-opacity="0"/></radialGradient>
  <radialGradient id="warm${ns}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb35c" stop-opacity=".55"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient>
  <radialGradient id="cool${ns}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#bcd6f0" stop-opacity=".4"/><stop offset="1" stop-color="#bcd6f0" stop-opacity="0"/></radialGradient>
  <radialGradient id="shadow${ns}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <linearGradient id="fadeDown${ns}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
  <linearGradient id="fadeUp${ns}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>
  <linearGradient id="beam${ns}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98e" stop-opacity=".7"/><stop offset="1" stop-color="#ffd98e" stop-opacity="0"/></linearGradient>
  <linearGradient id="water${ns}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f6f80" stop-opacity=".78"/><stop offset="1" stop-color="#0f2530" stop-opacity=".92"/></linearGradient>
</defs>`;
}

/* ------------------------------------------------------------------ materials */
/** Running-bond brick: every brick a slightly different red; mortar shows between. */
export function bricks(ns, x, y, w, h, { base = [122, 50, 36], bw = 58, bh = 22, seed = 3, mortar = '#2a130e', vary = 0.45 } = {}) {
  const r = rnd(seed); const B = new Batch(); const tones = 8; const R = Math.round;
  for (let row = 0; row * bh < h; row += 1) {
    let xx = x - ((row % 2) * bw) / 2 - r() * 6;
    while (xx < x + w) {
      const bwid = bw * (0.9 + r() * 0.2); const k = Math.min(tones - 1, Math.floor(r() * tones));
      const x0 = Math.max(x, xx + 1.5); const x1 = Math.min(x + w, xx + bwid - 1.5);
      const y0 = y + row * bh + 1.5; const hh = Math.min(bh - 3, y + h - y0);
      if (x1 > x0 && hh > 0) B.add(String(k), `M${R(x0)} ${R(y0)}h${R(x1 - x0)}v${R(hh)}h${-R(x1 - x0)}z`);
      xx += bwid;
    }
  }
  let o = rect(x, y, w, h, mortar);
  for (const [k, d] of B.m) { const t = 1 - vary / 2 + ((Number(k) + 0.5) / tones) * vary; o += `<path d="${d}" fill="#${base.map((c) => Math.min(255, Math.round(c * t)).toString(16).padStart(2, '0')).join('')}"/>`; }
  return o + rect(x, y, w, h, '#000', `filter="url(#tex${ns})"`);
}
/** Poured concrete or pavement: a gradient, a grit texture, a few stains. */
export function concrete(ns, x, y, w, h, top, bottom, seed = 5) {
  const r = rnd(seed); const id = `cc${ns}_${seed}`;
  let o = `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>` + rect(x, y, w, h, `url(#${id})`);
  for (let i = 0; i < 7; i += 1) o += ell(x + r() * w, y + h * (0.2 + r() * 0.8), 30 + r() * 90, 6 + r() * 14, '#000', `opacity="${f(0.06 + r() * 0.08)}"`);
  return o + rect(x, y, w, h, '#000', `filter="url(#grit${ns})" opacity=".55"`);
}
/** Pavement slabs in one-point perspective toward (vx, horizon). */
export function slabs(x0, x1, y, h, vx, color = '#0d121a', n = 9, cross = [0.28, 0.62]) {
  let o = '';
  for (let i = -n; i <= n; i += 1) { const xb = vx + i * 260; const xt = vx + i * 90; o += stroke(`M${f(xt)},${y} L${f(xb)},${y + h}`, color, 2.4, 'opacity=".7"'); }
  for (const t of cross) o += stroke(`M${x0},${f(y + h * t)} L${x1},${f(y + h * t)}`, color, 2.4, 'opacity=".55"');
  return o;
}

/* ------------------------------------------------------------------ light over the scene */
/** A street lamp: post, head, glow, and a warm cone on what is below. */
export function lamp(ns, x, top, ground, { side = 1, color = '#ffd98c' } = {}) {
  return rect(x - 7, top, 14, ground - top, '#0a0c10') + path(`M${x - 26},${top} L${x + 26},${top} L${x + 16},${top - 30} L${x - 16},${top - 30} Z`, '#0a0c10')
    + ell(x, top + 4, 22, 7, color) + ell(x, top + 20, 150, 95, color, `opacity=".22" filter="url(#glow${ns})"`)
    + path(`M${x - 20},${top + 8} L${x + 20},${top + 8} L${x + 180 * side + 220},${ground} L${x - 220 + 180 * side},${ground} Z`, color, `opacity=".07"`);
}
export function windowLight(ns, x, y, w, h, lit = true, color = '#ffcf7e') {
  if (!lit) return rect(x, y, w, h, '#16213a');
  return rect(x, y, w, h, color, 'opacity=".88"') + rect(x + w * 0.1, y + h * 0.1, w * 0.35, h * 0.8, '#fff3d6', 'opacity=".25"') + rect(x - w * 0.6, y - h * 0.5, w * 2.2, h * 2, '#ffb760', `opacity=".13" filter="url(#glow${ns})"`);
}
/** Rain in two depths (far fine streaks, near heavy ones), snow, heat shimmer. */
export function weather(ns, kind, reduced, seed = 21) {
  const r = rnd(seed);
  if (kind === 'rain' || kind === 'storm' || kind === 'drizzle') {
    const nf = kind === 'storm' ? 170 : kind === 'rain' ? 110 : 50; const nn = kind === 'storm' ? 60 : kind === 'rain' ? 34 : 10;
    let far = ''; let near = '';
    for (let i = 0; i < nf; i += 1) far += `<path d="M${f(r() * 1300 - 50)},${f(r() * 860 - 60)} l-6,22"/>`;
    for (let i = 0; i < nn; i += 1) near += `<path d="M${f(r() * 1300 - 50)},${f(r() * 860 - 60)} l-13,46"/>`;
    return `<g class="${reduced ? '' : 'r2-rain-far'}" stroke="#a9bfdc" stroke-width="1.2" opacity=".38">${far}</g><g class="${reduced ? '' : 'r2-rain-near'}" stroke="#d2def0" stroke-width="2.2" opacity=".3">${near}</g>`
      + (kind === 'storm' ? rect(0, 0, W, H, 'rgba(14,22,40,.28)') : '');
  }
  if (kind === 'snow' || kind === 'snow-light') {
    const n = kind === 'snow' ? 90 : 34; let o = '';
    for (let i = 0; i < n; i += 1) { const big = r() < 0.25; o += circ(r() * 1200, r() * 800, big ? 4 + r() * 3 : 1.5 + r() * 2, '#f5f8fc', `opacity="${big ? 0.7 : 0.85}"${big ? ` filter="url(#blur2${ns})"` : ''}`); }
    return `<g class="${reduced ? '' : 'r2-snow'}">${o}</g>` + rect(0, 0, W, H, 'rgba(200,215,235,.07)');
  }
  if (kind === 'cold') return rect(0, 0, W, H, 'rgba(170,200,232,.09)');
  if (kind === 'heat') return `<g class="${reduced ? '' : 'r2-heat'}">${[600, 660, 720].map((y) => stroke(`M0,${y} Q150,${y - 12} 300,${y} T600,${y} T900,${y} T1200,${y}`, 'rgba(255,214,160,.16)', 10)).join('')}</g>` + rect(0, 0, W, H, 'rgba(255,168,90,.08)');
  return '';
}
/** The finishing layer: haze over the horizon, film grain, the time-of-day tint, vignette. */
export function finish(ns, L, { hazeY = 520, indoor = false } = {}) {
  return (indoor ? '' : rect(0, hazeY, W, 220, `url(#haze${ns})`)) + rect(0, 0, W, H, L.tint)
    + rect(0, 0, W, H, '#fff', `filter="url(#grain${ns})"`) + rect(0, 0, W, H, `url(#vig${ns})`);
}
