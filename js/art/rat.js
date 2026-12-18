/**
 * rat.js — The Norway rat, drawn with anatomy: a high rump and arched back, legs that carry the
 * belly clear of the ground, long pink hind feet, a thick scaled tail, small translucent ears,
 * fur that flows from nose to tail, and a rim of light from the scene's main light.
 *
 * Local coordinates: facing right, ground at y = 0, rump at x ≈ -150, nose at x ≈ 180.
 * Poses: stand sniff crouch shiver limp run eat curl peek carry drag swim hidden none.
 * Stages: newborn and nestling are pups; weanling and young are smaller; old has a grey muzzle.
 */
import { f, rnd, ell, path, stroke, circ, grp, mix, Batch } from './kit.js';

export const FURS = [
  { back: '#33271f', side: '#56432f', belly: '#b7a38b', hair: '#9a8164', dark: '#1d1611' }, // brown agouti
  { back: '#45413c', side: '#69635b', belly: '#c9c2b6', hair: '#8f877c', dark: '#24211d' }, // grey
  { back: '#26201c', side: '#40362f', belly: '#a39380', hair: '#625446', dark: '#14100d' }, // dark
];
const SKIN = '#cfa79b'; const SKIN_D = '#9c756f';
let uid = 0;
/** Rats in the background are drawn without fine fur and without the roughening filter. */
let LITE = false;

const BODY = 'M-146,-38 C-166,-94 -124,-132 -66,-128 C-18,-124 20,-104 50,-82 C64,-72 76,-62 84,-52 C92,-40 88,-28 76,-22 C60,-16 32,-18 4,-19 C-36,-20 -80,-18 -110,-20 C-130,-22 -142,-28 -146,-38 Z';
const HEAD = 'M58,-86 C80,-100 112,-96 136,-78 C152,-66 168,-52 178,-42 C183,-37 182,-31 175,-28 C160,-22 138,-20 118,-22 C98,-24 80,-30 68,-42 C58,-54 52,-74 58,-86 Z';
const THIGH = 'M-136,-50 C-138,-88 -104,-104 -76,-98 C-50,-92 -42,-66 -50,-42 C-58,-24 -88,-20 -110,-24 C-126,-28 -134,-38 -136,-50 Z';
const CURL = 'M-118,-4 C-140,-60 -96,-116 -20,-118 C56,-120 112,-84 118,-34 C120,-12 104,0 70,0 L-90,0 C-106,0 -114,-2 -118,-4 Z';

const q = (v, step) => Math.round(v / step) * step;
function furStrands(r, c, { x0 = -150, x1 = 80, top = (px) => -118 + Math.pow((px + 70) / 150, 2) * 50, bottom = -14, n = 260, dir = -1 } = {}) {
  if (LITE) return '';
  const B = new Batch();
  for (let i = 0; i < n; i += 1) {
    const px = x0 + r() * (x1 - x0); const t0 = top(px); const py = t0 + 4 + r() * Math.max(8, (bottom - t0) * 0.92);
    if (py > bottom) continue;
    const len = 6 + r() * 7; const ang = 0.18 + r() * 0.25;
    B.add(`stroke="${r() < 0.6 ? c.hair : c.dark}" stroke-width="${q(0.8 + r() * 0.8, 0.4)}" opacity="${q(0.18 + r() * 0.3, 0.1).toFixed(1)}"`, `M${f(px)} ${f(py)}q${f(dir * len * 0.5)} ${f(len * 0.05)} ${f(dir * len)} ${f(len * ang)}`);
  }
  return B.out('fill="none" stroke-linecap="round"');
}
function edgeHairs(r, c, { x0 = -146, x1 = 74, top = (px) => -126 + Math.pow((px + 66) / 150, 2) * 52, n = 70 } = {}) {
  if (LITE) return '';
  const B = new Batch();
  for (let i = 0; i < n; i += 1) {
    const px = x0 + r() * (x1 - x0); if (r() < 0.35) continue;
    B.add(`stroke="${r() < 0.5 ? c.back : c.hair}" stroke-width="${q(0.9 + r() * 0.8, 0.4)}" opacity="${q(0.5 + r() * 0.4, 0.1).toFixed(1)}"`, `M${f(px)} ${f(top(px) + 4)}q${f(-2 - r() * 3)} ${f(-2 - r() * 2)} ${f(-4 - r() * 5)} ${f(-1 - r() * 3)}`);
  }
  return B.out('fill="none" stroke-linecap="round"');
}
function tailPath(d, m, w = 1) {
  let o = '';
  for (const [sw, col, dash] of [[15, '#5e4a45', '100 0'], [12, '#8f7570', '92 8'], [8, '#a88a82', '70 30'], [4, '#bfa097', '45 55']]) o += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f(sw * w)}" stroke-linecap="round" pathLength="100" stroke-dasharray="${dash}"/>`;
  o += `<path d="${d}" fill="none" stroke="#5e4440" stroke-width="${f(12 * w)}" opacity=".32" pathLength="100" stroke-dasharray=".35 1.6"/>`;
  if (m.tail) o += `<path d="${d}" fill="none" stroke="#efe2da" stroke-width="${f(5 * w)}" stroke-linecap="round" pathLength="100" stroke-dasharray="0 88 12 0"/>`;
  return o;
}

/** The head with eye, ear, nose, whiskers and fine fur; `closed` shuts the eye. */
function headParts(g, c, m, look, light, r, { closed = false, earBack = 0 } = {}) {
  const HF = new Batch();
  for (let i = 0; i < (LITE ? 0 : 70); i += 1) {
    const px = 62 + r() * 100; const py = -88 + (px - 62) * 0.42 + r() * 40;
    if (py > -26 || px + (py + 90) * 0.4 > 178) continue;
    HF.add(`stroke="${r() < 0.6 ? c.hair : c.dark}" opacity="${q(0.2 + r() * 0.3, 0.1).toFixed(1)}"`, `M${f(px)} ${f(py)}l${f(-3 - r() * 4)} 1`);
  }
  const headFur = HF.out('fill="none" stroke-width=".8" stroke-linecap="round"');
  const RF = new Batch();
  for (let i = 0; i < (LITE ? 0 : 22); i += 1) {
    const yy = -88 + i * 3.4 + r() * 2; const xx = 56 + Math.sin(i / 3) * 4 + r() * 6;
    RF.add(`stroke="${r() < 0.7 ? c.side : c.back}" stroke-width="${q(1 + r() * 0.8, 0.4)}" opacity="${q(0.3 + r() * 0.25, 0.1).toFixed(1)}"`, `M${f(xx + 6)} ${f(yy)}q-5 1.5 ${f(-9 - r() * 5)} ${f(3 + r() * 3)}`);
  }
  const ruff = RF.out('fill="none" stroke-linecap="round"');
  const sick = look.sick && !closed;
  const eye = closed || sick
    ? `<path d="M117,-66 q7,${sick ? 2 : 4} 14,0" stroke="#0d0908" stroke-width="2.4" fill="none" stroke-linecap="round"/>${sick ? `<path d="M117,-67 q7,-3 14,0" stroke="${c.dark}" stroke-width="2" fill="none"/>` : ''}`
    : `<ellipse cx="124" cy="-66" rx="7.5" ry="7" fill="url(#${g}eye)"/><ellipse cx="121.5" cy="-69" rx="2.4" ry="2" fill="#fff" opacity=".9"/><ellipse cx="127" cy="-62" rx="1.2" ry="1" fill="${light}" opacity=".6"/><path d="M116,-71 q8,-5 16,-1" stroke="${c.dark}" stroke-width="2" fill="none" opacity=".7"/>`;
  const ear = `<g class="r2-ear" style="transform-origin:90px -86px"><g transform="rotate(${earBack} 88 -86)"><path d="M80,-88 C76,-108 90,-118 102,-113 C112,-108 110,-93 101,-85 C94,-80 85,-82 80,-88 Z" fill="url(#${g}ear)" opacity=".92"/><path d="M80,-88 C76,-108 90,-118 102,-113" fill="none" stroke="${light}" stroke-width="1.6" opacity=".45"/><path d="M86,-90 C86,-102 94,-108 100,-104" fill="none" stroke="#8a5a54" stroke-width="1.4" opacity=".5"/>${m.notch ? '<path d="M96,-116 l4,9 l6,-7 Z" fill="#0b1322"/>' : ''}</g></g>`;
  const nose = `<g class="r2-nose" style="transform-origin:176px -34px"><path d="M170,-42 C178,-42 184,-37 182,-31 C180,-27 174,-27 170,-30 Z" fill="#d48b84"/><circle cx="179" cy="-34" r="1.4" fill="#7a3f3b"/></g><path d="M164,-26 q6,4 12,0" stroke="#7a4b45" stroke-width="1.4" fill="none" opacity=".7"/>`;
  let whisk = '';
  for (const [dx, dy, len, curv] of LITE ? [] : [[0, -6, 78, -12], [2, -2, 90, -4], [1, 2, 84, 7], [-2, 5, 72, 15], [-4, -9, 60, -18], [3, 8, 58, 20]]) {
    whisk += `<path d="M${168 + dx},${-34 + dy} q${f(len * 0.5)},${curv} ${len},${f(curv * 1.4 + dy * 2)}" stroke="#efe5d8" stroke-width=".8" fill="none" opacity=".38"/>`;
    whisk += `<path d="M${164 + dx},${-34 + dy} q${f(-len * 0.12)},${f(curv * 0.2)} ${f(-len * 0.18)},${f(curv * 0.5)}" stroke="#efe5d8" stroke-width=".7" fill="none" opacity=".25"/>`;
  }
  const dots = [[150, -38], [154, -34], [149, -32], [157, -39], [158, -31]].map(([a, b]) => circ(a, b, 0.9, c.dark, 'opacity=".7"')).join('');
  return `<g ${LITE ? '' : `filter="url(#${g}rough)"`}><path d="${HEAD}" fill="url(#${g}h)"/><g clip-path="url(#${g}hclip)">${headFur}${look.old ? '<ellipse cx="158" cy="-38" rx="24" ry="12" fill="#c4bcb2" opacity=".4"/><ellipse cx="124" cy="-60" rx="16" ry="10" fill="#c4bcb2" opacity=".18"/>' : ''}</g>`
    + `<path d="M72,-80 C96,-94 124,-90 146,-72" fill="none" stroke="${light}" stroke-width="2.5" opacity=".35" filter="url(#${g}soft)"/></g>`
    + (m.blaze ? '<ellipse cx="96" cy="-34" rx="12" ry="7" fill="#efe6dc" opacity=".85"/>' : '')
    + dots + eye + ear + nose + ruff + `<g class="r2-whisk" style="transform-origin:166px -34px">${whisk}</g>`;
}

function defsFor(g, c, look, light, seed) {
  return `<defs>
    <linearGradient id="${g}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.back}"/><stop offset=".62" stop-color="${c.side}"/><stop offset=".86" stop-color="${c.side}"/><stop offset="1" stop-color="${c.belly}"/></linearGradient>
    <linearGradient id="${g}h" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="${look.old ? mix(c.back, '#9a938b', 0.5) : c.back}"/><stop offset=".6" stop-color="${look.old ? mix(c.side, '#b0a89f', 0.5) : c.side}"/><stop offset="1" stop-color="${c.belly}"/></linearGradient>
    <radialGradient id="${g}t" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${c.side}" stop-opacity=".2"/><stop offset="1" stop-color="${c.dark}" stop-opacity=".7"/></radialGradient>
    <linearGradient id="${g}rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}" stop-opacity=".95"/><stop offset=".45" stop-color="${light}" stop-opacity=".35"/><stop offset=".7" stop-color="${light}" stop-opacity="0"/></linearGradient>
    <radialGradient id="${g}ear" cx=".5" cy=".6" r=".65"><stop offset="0" stop-color="#c98f86"/><stop offset=".6" stop-color="#9a6b64"/><stop offset="1" stop-color="#4e3531"/></radialGradient>
    <radialGradient id="${g}eye" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#3a2a26"/><stop offset=".6" stop-color="#0d0908"/><stop offset="1" stop-color="#000"/></radialGradient>
    <radialGradient id="${g}sh" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <clipPath id="${g}clip"><path d="${BODY}"/><path d="${HEAD}"/></clipPath>
    <clipPath id="${g}hclip"><path d="${HEAD}"/></clipPath>
    <clipPath id="${g}cclip"><path d="${CURL}"/></clipPath>
    <filter id="${g}soft" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="${g}rough" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="${seed}" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter>
  </defs>`;
}

/** Legs: hind foot (lifted for a limp), near and far forelegs, far hind leg. */
function legs(c, { lift = false, run = false } = {}) {
  if (run) {
    return {
      far: `<path d="M30,-30 C50,-22 74,-14 98,-8 L100,-1 C76,-4 50,-12 26,-20 Z" fill="${c.dark}" opacity=".9"/><path d="M-80,-26 C-110,-20 -140,-14 -168,-12 L-168,-4 C-140,-6 -110,-10 -84,-16 Z" fill="${c.dark}" opacity=".85"/>`,
      near: `<g><path d="M-112,-40 C-136,-30 -166,-18 -200,-8 L-196,2 C-162,-6 -128,-16 -102,-26 Z" fill="${c.side}"/><path d="M-232,-6 C-222,-12 -206,-11 -196,-6 L-198,2 L-232,2 Z" fill="${SKIN}"/></g>`
        + `<path d="M56,-40 C80,-28 110,-16 140,-8 L138,2 C108,-4 78,-14 52,-26 Z" fill="${c.side}"/><path d="M136,-7 C146,-10 158,-8 162,-3 L160,2 L134,2 Z" fill="${SKIN}"/>`,
    };
  }
  const hindUp = lift ? 'transform="translate(10 -16) rotate(-14 -70 -4)"' : '';
  return {
    far: `<path d="M28,-22 C31,-12 33,-6 35,-1 L44,-1 C42,-8 40,-16 38,-24 Z" fill="${c.dark}" opacity=".95"/><path d="M34,-2 C38,-4 47,-3 50,-1 L34,1 Z" fill="#a8857c"/>`
      + `<path d="M-60,-20 C-58,-12 -56,-6 -54,-1 L-46,-1 C-48,-8 -50,-14 -50,-22 Z" fill="${c.dark}" opacity=".9"/><path d="M-56,-2 C-50,-4 -38,-3 -34,-1 L-56,1 Z" fill="#a8857c"/>`,
    near: `<g ${hindUp}><path d="M-112,-26 C-110,-14 -100,-8 -92,-5 L-82,-6 C-88,-12 -94,-22 -92,-32 Z" fill="${c.side}"/>`
      + `<path d="M-100,-6 C-92,-11 -66,-10 -48,-6 C-41,-4 -39,0 -45,1 L-100,1 C-104,0 -104,-4 -100,-6 Z" fill="${SKIN}"/><path d="M-50,-3 l7,1 M-52,0 l8,1" stroke="${SKIN_D}" stroke-width="1.1" fill="none" stroke-linecap="round"/></g>`
      + `<path d="M58,-30 C62,-20 64,-12 68,-3 L78,-3 C76,-12 74,-22 72,-32 Z" fill="${c.side}"/><path d="M62,-26 C64,-20 65,-14 67,-8" stroke="${c.dark}" stroke-width="1.4" fill="none" opacity=".5"/>`
      + `<path d="M66,-4 C72,-7 84,-6 89,-3 C91,-1 90,1 86,1 L66,1 C64,0 64,-3 66,-4 Z" fill="${SKIN}"/><path d="M83,-2 l5,1 M79,-1 l4,1.5" stroke="${SKIN_D}" stroke-width="1" fill="none"/>`,
  };
}

/** The standing body, shared by most poses. */
function standing(g, c, m, look, light, r, opts = {}) {
  const lg = legs(c, opts);
  const wet = look.wet ? `<g stroke="${c.dark}" stroke-width="2.2" stroke-linecap="round" opacity=".8">${[-120, -96, -72, -48, -24, 0, 24].map((xx, i) => `<path d="M${xx},${f(-112 + Math.abs(xx + 50) * 0.2)} l${-3 + (i % 2) * 2},-12"/>`).join('')}</g><path d="${BODY}" fill="#bcd7ee" opacity=".08"/>` : '';
  const belly = look.pregnant ? `<ellipse cx="-30" cy="-22" rx="70" ry="16" fill="${c.side}"/>` : '';
  const tilt = opts.headTilt ?? 0; const drop = opts.headDrop ?? 0;
  return `${opts.noTail ? '' : `<g class="r2-tail" style="transform-origin:-146px -30px">${tailPath(opts.tail ?? 'M-146,-30 C-186,-14 -214,0 -262,2 C-304,4 -336,-2 -372,-16', m)}</g>`}
    ${lg.far}
    <g class="r2-breath" style="transform-origin:-20px 0px">
      <g ${LITE ? '' : `filter="url(#${g}rough)"`}>
        ${belly}<path d="${BODY}" fill="url(#${g}b)"/>
        <path d="${THIGH}" fill="url(#${g}t)" opacity=".38" filter="url(#${g}soft)"/>
        <g clip-path="url(#${g}clip)"><ellipse cx="-70" cy="-112" rx="90" ry="34" fill="${light}" opacity=".16" filter="url(#${g}soft)"/><ellipse cx="-20" cy="-22" rx="140" ry="18" fill="${c.dark}" opacity=".35" filter="url(#${g}soft)"/>
          ${furStrands(r, c)}<path d="M-146,-34 C-110,-22 -40,-22 40,-26 C70,-28 90,-34 100,-40 L100,0 L-150,0 Z" fill="${c.belly}" opacity=".28"/></g>
        ${edgeHairs(r, c)}
        <path d="${BODY}" fill="none" stroke="url(#${g}rim)" stroke-width="3" opacity=".5" filter="url(#${g}soft)"/>
      </g>
      ${lg.near.split('</g>')[0]}</g>
      <g transform="translate(0 ${drop}) rotate(${tilt} 70 -60) translate(70 -60) scale(1.12) translate(-70 60)">${headParts(g, c, m, look, light, r, opts)}${opts.mouth ?? ''}</g>
      ${lg.near.slice(lg.near.indexOf('</g>') + 4)}
      ${wet}
    </g>`;
}

/** A pup: pink and hairless at birth, a grey fuzz with open eyes from about two weeks. */
export function pup(x, y, s, furred, look = {}, { flip = false, light = '#ffc77a' } = {}) {
  const c = FURS[look.marks?.fur ?? 0];
  const skin = furred ? mix(c.side, '#8d8378', 0.4) : '#e9b4ab';
  const dark = furred ? c.back : '#c98b83';
  const id = `pp${++uid}`;
  const body = 'M-34,-4 C-40,-26 -20,-42 6,-42 C30,-42 44,-28 46,-14 C47,-4 40,0 30,0 L-24,0 C-30,0 -33,-2 -34,-4 Z';
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${flip ? -s : s} ${s})" class="pup"><radialGradient id="${id}" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="${shade2(skin, 0.18)}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`
    + ell(4, 1, 44, 6, '#000', 'opacity=".35"')
    + `<path d="M-30,-6 C-46,-2 -52,6 -64,2" fill="none" stroke="${furred ? '#b48d83' : '#e2a49c'}" stroke-width="3" stroke-linecap="round"/>`
    + `<path d="${body}" fill="url(#${id})"/>`
    + (furred ? Array.from({ length: 26 }, (_, i) => `<path d="M${-30 + i * 3},${-30 + Math.sin(i) * 6} l-3,1.2" stroke="${c.hair}" stroke-width=".8" opacity=".5"/>`).join('') : `<path d="M-20,-30 C-6,-40 20,-40 34,-28" fill="none" stroke="#f7d3cc" stroke-width="2" opacity=".6"/>`)
    + ell(28, -28, 6, 5, furred ? '#8a6a64' : '#d99a92')
    + (furred ? ell(37, -22, 2.6, 2.4, '#0d0908') + circ(36.2, -23, 0.8, '#fff') : stroke('M33,-22 q4,1.5 7,0', '#9a5e58', 1.4))
    + ell(46, -15, 2.4, 2, '#d48b84') + ell(-10, -1, 7, 3, SKIN) + ell(26, -1, 5, 2.4, SKIN)
    + stroke(`M${-34},-14 C-20,-${furred ? 40 : 38} 30,-40 42,-20`, light, 1.4, 'opacity=".35"')
    + '</g>';
}
const shade2 = (hex, a) => mix(hex, '#ffffff', a);

/** Another rat in the scene (mother, littermates, a stranger): the same drawing, darker; far ones out of focus.
 *  dim >= .4: a rat in the background (darkened and soft, drawn without fine fur); below: close by, only shaded. */
export function otherRat(x, y, s, { flip = false, fur = 2, pose = 'stand', light = '#ffc77a', dim = 0.55, blur = true, ns = '', lite = null } = {}) {
  const far = dim >= 0.4;
  LITE = lite ?? far; const inner = drawRat({ stage: 'adult', marks: { fur } }, pose, light); LITE = false;
  const fx = ns ? `filter="url(#${far && blur ? 'dimr' : 'shade'}${ns})"` : '';
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${flip ? -s : s} ${s})"><g ${fx}>${inner}</g></g>`;
}

/** Draw the rat in local coordinates. */
export function drawRat(look = {}, pose = 'stand', light = '#ffc77a') {
  const g = `rt${++uid}`;
  const m = look.marks ?? {};
  const c = FURS[m.fur ?? 0] ?? FURS[0];
  const r = rnd(97 + (m.fur ?? 0) * 13 + (pose.length * 7));
  const d = defsFor(g, c, look, light, 7 + (uid % 40));
  const shadow = `<ellipse cx="-20" cy="1" rx="170" ry="12" fill="url(#${g}sh)"/>`;
  switch (pose) {
    case 'none': return '';
    case 'hidden':
      return `${d}<ellipse cx="0" cy="-34" rx="150" ry="44" fill="#03050a" opacity=".78" filter="url(#${g}soft)"/>${ell(118, -58, 5.5, 4.4, '#f4d38a')}${ell(136, -56, 4.2, 3.4, '#f4d38a', 'opacity=".7"')}`;
    case 'curl': {
      // asleep in a ball: tail wrapped round to the nose, head tucked
      const tail = tailPath('M-110,-6 C-150,-2 -150,26 -90,28 C-20,30 60,26 108,10', m, 0.85);
      return `${d}${shadow}<g class="r2-breath" style="transform-origin:0px 0px"><g ${LITE ? '' : `filter="url(#${g}rough)"`}><path d="${CURL}" fill="url(#${g}b)"/>
        <g clip-path="url(#${g}cclip)"><ellipse cx="-40" cy="-100" rx="90" ry="30" fill="${light}" opacity=".16" filter="url(#${g}soft)"/>${furStrands(r, c, { x0: -120, x1: 110, top: (px) => -116 + Math.pow(px / 120, 2) * 70, bottom: -10, n: 240 })}</g>
        ${edgeHairs(r, c, { x0: -116, x1: 100, top: (px) => -122 + Math.pow(px / 118, 2) * 72, n: 60 })}
        <path d="${CURL}" fill="none" stroke="url(#${g}rim)" stroke-width="3" opacity=".45" filter="url(#${g}soft)"/></g>
        <g transform="translate(-40 34) rotate(24 70 -60) scale(.9)">${headParts(g, c, m, look, light, r, { closed: true, earBack: -10 })}</g></g>
        ${tail}<path d="M60,-6 C70,-10 84,-8 88,-3 L64,0 Z" fill="${SKIN}"/>`;
    }
    case 'run': {
      const body = standing(g, c, m, look, light, r, { run: true, headTilt: 6, headDrop: 4, earBack: -26, tail: 'M-146,-40 C-200,-54 -260,-60 -340,-52' });
      return `${d}${shadow}<g transform="translate(0 -14) rotate(-3 0 -60) scale(1.12 .9)">${body}</g>${stroke('M-280,-70 l-70,0 M-260,-40 l-90,0 M-270,-100 l-56,0', '#d9e3ee', 2, 'opacity=".22"')}`;
    }
    case 'crouch':
    case 'shiver': {
      const body = standing(g, c, m, look, light, r, { headTilt: 10, headDrop: 10, earBack: -18, tail: 'M-146,-28 C-196,-18 -250,-6 -300,-6' });
      const shake = pose === 'shiver' ? `<g stroke="#dce8f4" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"><path d="M-170,-90 q-8,6 0,12"/><path d="M-182,-60 q-8,6 0,12"/><path d="M196,-80 q8,6 0,12"/></g>` : '';
      return `${d}${shadow}<g class="${pose === 'shiver' ? 'r2-shiver' : ''}" transform="scale(1.05 .8)">${body}</g>${shake}`;
    }
    case 'eat': {
      // nose down at the food, forepaws holding it on the ground
      const body = standing(g, c, m, look, light, r, { headTilt: 18, headDrop: 16, tail: 'M-146,-28 C-196,-10 -250,0 -320,-2' });
      const food = '<g transform="translate(196 -10)"><ellipse rx="24" ry="11" fill="#d9b06a"/><ellipse cx="4" cy="4" rx="22" ry="8" fill="#000" opacity=".18"/><ellipse cx="-8" cy="-4" rx="8" ry="3" fill="#f3dca8"/><circle cx="14" cy="-2" r="3" fill="#b07a3a"/></g>';
      const paws = `<path d="M150,-14 C162,-12 172,-10 178,-6 L176,0 L148,0 Z" fill="${SKIN}"/>`;
      return `${d}${shadow}${body}${food}${paws}<g class="r2-chew">${stroke('M206,-30 l6,-6 M214,-22 l8,-3', '#f3dca8', 2, 'opacity=".6"')}</g>`;
    }
    case 'carry':
    case 'drag': {
      const item = pose === 'carry'
        ? '<g transform="translate(184 -30)"><path d="M0,-14 C22,-26 54,-20 62,-4 C56,10 24,14 4,6 Z" fill="#d6b27a"/><path d="M6,-6 C22,-14 44,-12 54,-4" fill="none" stroke="#a8814a" stroke-width="2"/></g>'
        : '<g transform="translate(176 -26)"><path d="M0,0 L120,-50 L128,26 Z" fill="#e0b45c"/><path d="M0,0 L120,-50 L126,-36 Z" fill="#c4743c"/><circle cx="66" cy="-6" r="8" fill="#b5402e"/><circle cx="90" cy="8" r="7" fill="#b5402e"/></g>';
      const body = standing(g, c, m, look, light, r, { headTilt: pose === 'drag' ? 8 : 0, headDrop: pose === 'drag' ? 6 : 0 });
      return `${d}${shadow}<g transform="${pose === 'drag' ? 'rotate(-3 -60 0)' : ''}">${body}</g>${item}`;
    }
    case 'peek': {
      const body = standing(g, c, m, look, light, r, { headTilt: -6 });
      return `${d}<linearGradient id="${g}pkg" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="95" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="${g}pk" maskUnits="userSpaceOnUse" x="-420" y="-320" width="840" height="420"><rect x="-420" y="-320" width="840" height="420" fill="url(#${g}pkg)"/></mask><g mask="url(#${g}pk)">${body}</g>`;
    }
    case 'swim': {
      const body = standing(g, c, m, { ...look, wet: true }, light, r, { headTilt: -14 });
      return `${d}<clipPath id="${g}sw"><rect x="-400" y="-300" width="800" height="236"/></clipPath><g clip-path="url(#${g}sw)" transform="translate(0 40)">${body}</g>`
        + stroke('M-200,-24 Q-150,-34 -100,-24 T0,-24 T100,-24 T220,-24', '#d0e4f0', 2.4, 'opacity=".6"') + stroke('M-240,-8 Q-180,-18 -120,-8 T0,-8 T120,-8 T260,-8', '#d0e4f0', 1.6, 'opacity=".35"');
    }
    case 'limp':
      return `${d}${shadow}<g transform="rotate(3 -40 0)">${standing(g, c, m, look, light, r, { lift: true, headDrop: 4 })}</g>`;
    case 'sniff':
      return `${d}${shadow}${standing(g, c, m, look, light, r, { headTilt: -9, lift: !!look.limp })}`;
    default:
      return `${d}${shadow}${standing(g, c, m, look, light, r, { lift: !!look.limp })}`;
  }
}

/** Place the rat (or pups for the youngest) in a scene. Scale 1 ≈ 330 px nose-to-rump. */
export function placeRat(look = {}, pose = 'stand', x = 600, y = 700, s = 1, { flip = false, light = '#ffc77a' } = {}) {
  if (pose === 'none') return '';
  const st = look.stage ?? 'adult';
  if (st === 'newborn') return pup(x, y, s * 1.25, false, look, { light });
  if (st === 'nestling' && ['curl', 'shiver', 'stand', 'peek', 'crouch', 'sniff'].includes(pose)) return pup(x, y, s * 1.45, true, look, { light });
  const size = { weanling: 0.6, young: 0.8, adult: 1, old: 0.97 }[st] ?? 1;
  const thin = look.thin ? 0.93 : 1;
  const sc = s * size;
  return `<g class="rat2" transform="translate(${f(x)} ${f(y)}) scale(${f(flip ? -sc : sc)} ${f(sc * thin)})">${drawRat(look, pose, light)}</g>`;
}

/** A rat's face from the front, peeking from under a door (the cover). */
export function ratFace(x, y, s, fur = 0, light = '#ffc77a') {
  const c = FURS[fur]; const id = `rf${++uid}`;
  return `<g transform="translate(${x} ${y}) scale(${s})"><defs><radialGradient id="${id}" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="${c.side}"/><stop offset=".7" stop-color="${c.back}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient>
    <radialGradient id="${id}e" cx=".5" cy=".6" r=".65"><stop offset="0" stop-color="#c98f86"/><stop offset=".7" stop-color="#9a6b64"/><stop offset="1" stop-color="#4e3531"/></radialGradient></defs>`
    + ell(-50, -62, 26, 28, `url(#${id}e)`) + ell(50, -62, 26, 28, `url(#${id}e)`) + stroke('M-74,-70 C-70,-92 -40,-96 -28,-80', light, 2, 'opacity=".4"') + stroke('M74,-70 C70,-92 40,-96 28,-80', light, 2, 'opacity=".4"')
    + path('M-62,-36 C-64,-84 64,-84 62,-36 C58,-2 26,28 0,36 C-26,28 -58,-2 -62,-36 Z', `url(#${id})`)
    + Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI; const rx = Math.cos(a) * 50; const ry = -40 - Math.sin(a) * 30; return `<path d="M${f(rx)},${f(ry)} l${f(rx * 0.06)},${f(4)}" stroke="${c.hair}" stroke-width="1" opacity=".45"/>`; }).join('')
    + path('M-26,8 C-12,24 12,24 26,8 C18,32 -18,32 -26,8 Z', c.belly, 'opacity=".75"')
    + ell(-25, -28, 8, 8.5, '#0d0908') + ell(25, -28, 8, 8.5, '#0d0908') + ell(-22.5, -31, 2.6, 2.4, '#fff') + ell(27.5, -31, 2.6, 2.4, '#fff') + ell(-27, -24, 1.4, 1.2, light, 'opacity=".7"') + ell(23, -24, 1.4, 1.2, light, 'opacity=".7"')
    + path('M-9,18 C-6,12 6,12 9,18 C7,25 -7,25 -9,18 Z', '#d48b84')
    + [-1, 1].map((dd) => [0, 7, 14, 20].map((k) => `<path d="M${dd * 12},${f(20 + k / 5)} q${dd * 40},${f(-8 + k / 2)} ${dd * (78 + k)},${f(-4 + k)}" stroke="#efe5d8" stroke-width="1" fill="none" opacity=".45"/>`).join('')).join('')
    + ell(-36, 46, 16, 8, SKIN) + ell(36, 46, 16, 8, SKIN) + '</g>';
}
export { grp };
