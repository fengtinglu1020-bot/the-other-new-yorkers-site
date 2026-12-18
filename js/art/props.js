/**
 * props.js — Creatures and things in the rat's world, drawn in the same light as the rat:
 * a cat, a hawk's shadow, a dog, a shoe as tall as a wall, rice, takeout, bins (open, closed,
 * locked), bags, a snap trap, a bait station, water, cement, cones and more.
 */
import { f, rnd, rect, circ, ell, path, stroke, grp, mix } from './kit.js';

/* ------------------------------------------------------------------ animals */
/** A city cat: dark, lean, eyes catching the light. state: watching | pounce | away | shadow */
export function cat(ns, state, x, y, s = 1, light = '#ffc77a') {
  const fur = '#14161c'; const rim = light;
  if (state === 'shadow') return grp(path('M-190,0 C-170,-190 80,-230 190,-140 C230,-100 210,-24 200,0 Z', '#02040a', 'opacity=".82"'), `transform="translate(${x} ${y}) scale(${s})" filter="url(#soft${ns})"`);
  if (state === 'away') return grp(path('M0,0 C8,-46 40,-66 64,-64 C88,-62 98,-42 100,0 Z', fur) + stroke('M94,-6 C120,-12 138,-34 132,-66', fur, 10) + stroke('M4,-30 C14,-54 40,-64 62,-62', rim, 2, 'opacity=".35"'), `transform="translate(${x} ${y}) scale(${s})" opacity=".55" filter="url(#dof${ns})"`);
  if (state === 'pounce') {
    return grp(stroke('M-196,-130 C-250,-170 -280,-230 -260,-290', fur, 14)
      + path('M-170,-110 C-220,-90 -270,-60 -310,-40 L-318,-50 C-278,-76 -232,-106 -192,-132 Z', '#0c0d11') + path('M-150,-104 C-200,-80 -250,-46 -290,-20 L-298,-30 C-258,-60 -212,-94 -172,-122 Z', fur)
      + path('M-200,-120 C-170,-176 -60,-196 40,-180 C100,-172 140,-152 170,-130 C150,-108 100,-98 40,-96 C-40,-94 -140,-90 -190,-100 Z', fur)
      + path('M110,-122 C150,-92 200,-52 250,-20 L262,-10 L250,-2 L236,-12 C188,-44 140,-80 100,-108 Z', '#0c0d11') + path('M140,-120 C180,-84 224,-46 276,-10 L288,0 L274,6 L262,-4 C210,-40 164,-78 124,-106 Z', fur)
      + stroke('M276,2 l10,8 M282,-2 l12,6 M262,6 l6,10', '#e8e2d6', 2)
      + ell(206, -144, 50, 42, fur) + path('M178,-174 L184,-214 L206,-180 Z M214,-180 L238,-210 L242,-170 Z', fur)
      + path('M240,-144 C258,-142 266,-130 256,-120 L232,-120 Z', fur) + path('M236,-122 C246,-112 250,-104 242,-98', 'none', 'stroke="#e8e2d6" stroke-width="2"')
      + ell(220, -152, 8, 5.5, '#d6ee70') + ell(220, -152, 2, 4.6, '#0b0c10') + ell(220, -152, 18, 12, '#d6ee70', `opacity=".3" filter="url(#blur2${ns})"`)
      + stroke('M-190,-118 C-160,-172 -60,-192 40,-178 C100,-170 140,-150 168,-130', rim, 2.6, 'opacity=".55"') + stroke('M164,-176 C180,-190 200,-192 214,-186', rim, 2, 'opacity=".5"')
      + stroke('M-330,-150 l-80,0 M-320,-110 l-100,-4 M-340,-190 l-60,4', '#dfe6ee', 2, 'opacity=".22"'), `transform="translate(${x} ${y}) scale(${s})"`);
  }
  // watching: sitting tall at the end of the alley, the light behind it
  return grp(ell(0, 4, 60, 8, '#000', 'opacity=".45"')
    + path('M-42,0 C-50,-74 -28,-122 0,-128 C28,-122 50,-74 42,0 Z', fur)
    + path('M-28,-140 C-32,-166 -22,-182 -17,-184 L-4,-154 Z M28,-140 C32,-166 22,-182 17,-184 L4,-154 Z', fur)
    + ell(0, -142, 32, 27, fur) + stroke('M-40,-60 C-44,-100 -26,-124 0,-128 C26,-124 44,-100 40,-60', rim, 2.4, 'opacity=".45"')
    + stroke('M-28,-140 C-32,-166 -22,-182 -17,-184', rim, 1.6, 'opacity=".5"') + stroke('M28,-140 C32,-166 22,-182 17,-184', rim, 1.6, 'opacity=".5"')
    + ell(-12, -144, 6.5, 4.4, '#d6ee70') + ell(12, -144, 6.5, 4.4, '#d6ee70') + ell(-12, -144, 1.6, 3.6, '#0b0c10') + ell(12, -144, 1.6, 3.6, '#0b0c10')
    + ell(-12, -144, 14, 10, '#d6ee70', `opacity=".25" filter="url(#blur2${ns})"`) + ell(12, -144, 14, 10, '#d6ee70', `opacity=".25" filter="url(#blur2${ns})"`)
    + stroke('M38,-6 C74,-6 90,-32 80,-64', fur, 12), `transform="translate(${x} ${y}) scale(${s})"`);
}

/** A red-tailed hawk: its shadow sliding over the ground, the bird high or low. */
export function hawk(ns, state) {
  if (state === 'gone') return '';
  const low = state === 'low';
  const [bx, by, bs] = low ? [640, 300, 1.4] : [560, 250, 0.75];
  const bird = path('M0,0 C-60,-22 -160,-12 -236,22 C-200,18 -150,20 -120,28 C-160,34 -190,44 -210,58 C-140,44 -70,34 -14,34 L0,52 L14,34 C70,34 140,44 210,58 C190,44 160,34 120,28 C150,20 200,18 236,22 C160,-12 60,-22 0,0 Z', '#1a1c21')
    + path('M-10,48 L0,76 L10,48 Z', '#7a2f1f') + stroke('M-200,20 C-120,-6 -40,-6 0,2 C40,-6 120,-6 200,20', '#e0b98a', 1.4, 'opacity=".35"');
  return ell(low ? 640 : 540, low ? 700 : 690, low ? 260 : 170, low ? 34 : 22, '#03060c', `opacity="${low ? 0.42 : 0.3}" filter="url(#soft${ns})"`)
    + grp(bird, `transform="translate(${bx} ${by}) scale(${bs})" ${low ? '' : `filter="url(#dof${ns})"`}`);
}

/** A dog, side on, facing right: a mid-sized mutt in a red collar. state: fence | lunge | stand */
const DOG = { coat: '#6a4c32', dark: '#352519', belly: '#8a6a4a' };
function dogHead(light, open = false) {
  return path('M110,-250 C130,-300 160,-330 200,-336 C236,-342 262,-330 276,-312 C292,-304 320,-298 344,-292 C358,-288 362,-276 354,-266 C340,-256 310,-254 286,-256 C268,-250 250,-236 236,-222 C210,-200 170,-180 140,-176 Z', DOG.coat)
    + (open ? path('M290,-258 C310,-250 336,-236 352,-220 C340,-214 310,-222 284,-238 Z', '#2a1414') + path('M292,-256 L298,-246 L304,-254 M318,-250 L322,-240 L328,-248', '#f2ece0') + path('M300,-244 C316,-236 330,-228 340,-222', 'none', 'stroke="#b0404a" stroke-width="5"') : '')
    + path('M214,-330 C190,-332 174,-310 178,-274 C182,-258 196,-258 204,-274 C212,-296 224,-316 214,-330 Z', DOG.dark)
    + ell(262, -310, 5.5, 4.5, '#140c08') + circ(263.5, -311.5, 1.5, '#fff', 'opacity=".8"') + ell(352, -284, 10, 8, '#111') + circ(349, -287, 2.4, '#fff', 'opacity=".35"')
    + stroke('M120,-260 C140,-310 170,-334 206,-338 C240,-342 266,-328 280,-310 C300,-302 326,-296 346,-292', light, 2.6, 'opacity=".45"')
    + stroke('M146,-196 C160,-210 170,-222 176,-236', '#b0302a', 10) + circ(170, -206, 6, '#e8c04c');
}
function dogBody(light, run = false) {
  const legsFar = run ? path('M90,-150 C130,-120 180,-80 230,-60 L234,-48 C180,-62 120,-96 76,-132 Z', DOG.dark) + path('M-230,-150 C-270,-120 -320,-90 -360,-80 L-362,-68 C-310,-76 -260,-104 -214,-136 Z', DOG.dark)
    : path('M80,-140 L106,-140 L104,-10 L114,0 L84,0 L80,-12 Z', DOG.dark) + path('M-230,-150 C-222,-110 -224,-70 -212,-30 L-204,0 L-178,0 L-186,-40 C-194,-80 -188,-120 -180,-150 Z', DOG.dark);
  const legsNear = run ? path('M120,-140 C160,-100 210,-60 270,-30 L272,-16 C210,-40 150,-80 104,-122 Z', DOG.coat) + path('M-250,-160 C-290,-130 -340,-110 -390,-104 L-392,-90 C-330,-94 -280,-114 -236,-140 Z', DOG.coat)
    : path('M120,-140 L150,-140 L148,-10 L160,0 L124,0 L120,-12 Z', DOG.coat) + path('M-262,-150 C-252,-110 -252,-70 -238,-30 L-228,0 L-198,0 L-206,-40 C-216,-80 -208,-120 -198,-150 Z', DOG.coat);
  return legsFar + stroke(run ? 'M-296,-220 C-350,-230 -390,-250 -420,-270' : 'M-296,-220 C-340,-250 -360,-290 -350,-330', DOG.coat, 18)
    + path('M-300,-200 C-300,-250 -250,-270 -180,-268 L60,-262 C110,-262 140,-250 160,-236 C176,-224 180,-200 176,-180 C170,-150 150,-130 120,-126 L-240,-130 C-280,-134 -300,-160 -300,-200 Z', DOG.coat)
    + path('M-240,-132 C-160,-128 -40,-126 80,-128 C110,-130 140,-140 160,-160 C150,-136 126,-126 100,-124 L-230,-126 Z', DOG.belly, 'opacity=".6"')
    + stroke('M-296,-206 C-290,-250 -244,-268 -180,-266 L60,-260 C110,-260 140,-248 158,-234', light, 2.6, 'opacity=".4"') + legsNear;
}
export function dog(ns, state, x = 300, ground = 640, light = '#ffc77a') {
  if (state === 'fence') {
    // only the head and paws show over the top of the fence
    return grp(dogHead(light) + path('M100,-176 L170,-176 L176,-150 L96,-150 Z', DOG.coat) + ell(124, -160, 20, 11, DOG.dark) + ell(164, -160, 20, 11, DOG.coat), `transform="translate(${x - 120} ${ground + 150}) scale(1.05)"`);
  }
  if (state === 'lunge') return ell(560, 790, 420, 26, '#000', `opacity=".45" filter="url(#soft${ns})"`) + grp(dogBody(light, true) + grp(dogHead(light, true), 'transform="rotate(14 160 -230)"'), `transform="translate(300 ${ground + 30}) rotate(8) scale(1.5)"`);
  return ell(x, ground + 4, 330, 18, '#000', `opacity=".45" filter="url(#soft${ns})"`) + grp(dogBody(light) + grp(dogHead(light), 'transform="rotate(30 150 -220)"'), `transform="translate(${x} ${ground}) scale(1.2)" filter="url(#dof${ns})"`);
}

/* ------------------------------------------------------------------ people and their things */
/** A sneaker at rat height: a wall of rubber and laces. far | near | step */
export function shoe(ns, state, light = '#ffc77a') {
  const body = path('M0,0 L0,-70 C0,-120 40,-150 90,-160 L200,-176 C240,-150 300,-110 380,-96 C450,-84 500,-60 506,-20 L506,0 Z', '#2b3442')
    + path('M0,0 L0,-70 C0,-120 40,-150 90,-160 L200,-176 C240,-150 300,-110 380,-96 C450,-84 500,-60 506,-20 L506,0 Z', `url(#fadeUp${ns})`)
    + path('M90,-160 C120,-200 190,-210 230,-186 L200,-176 Z', '#3a4558')
    + [0, 1, 2, 3].map((i) => stroke(`M${150 + i * 34},${-150 + i * 12} L${186 + i * 34},${-168 + i * 12}`, '#d9d4c8', 7)).join('')
    + path('M-6,0 L512,0 L512,-30 C470,-34 420,-36 360,-34 L-6,-30 Z', '#e9e4d8')
    + [30, 90, 150, 210, 270, 330, 390, 450].map((xx) => rect(xx, -10, 26, 10, '#b9b2a4')).join('')
    + stroke('M4,-80 C6,-126 46,-152 92,-160 L200,-176', light, 3, 'opacity=".4"') + path('M-6,0 L512,0 L512,8 L-6,8 Z', '#000', 'opacity=".4"');
  if (state === 'far') return grp(body, `transform="translate(60 640) scale(.45)" filter="url(#dof${ns})"`);
  if (state === 'step') return grp(body, 'transform="translate(300 400) scale(1.25) rotate(-8)"') + ell(560, 770, 300, 26, '#000', `opacity=".4" filter="url(#soft${ns})"`);
  return grp(body, 'transform="translate(-170 780) scale(1.15)"');
}
export function legs(ns, x = 240, ground = 600) {
  return grp(rect(0, -260, 54, 260, '#26303c') + rect(74, -270, 54, 270, '#26303c') + rect(-12, -14, 76, 18, '#0d0f12', 'rx="6"') + rect(62, -14, 76, 18, '#0d0f12', 'rx="6"'), `transform="translate(${x} ${ground})" filter="url(#dof${ns})"`);
}
export function rice(r, n, x, y) {
  // grains to scale: about a thirtieth of the rat's length
  let sh = ''; let g = ''; let hi = '';
  for (let i = 0; i < n * 2; i += 1) {
    const gx = x + (r() - 0.35) * 320; const gy = y + (r() - 0.5) * 60; const a = (r() * 180) | 0;
    sh += ell(gx + 1, gy + 2.4, 7, 2.6, '#000', `transform="rotate(${a} ${f(gx)} ${f(gy)})"`);
    g += ell(gx, gy, 7, 3.4, '#f4eee0', `transform="rotate(${a} ${f(gx)} ${f(gy)})"`); hi += ell(gx - 1.6, gy - 1, 2.6, 1, '#fff', `transform="rotate(${a} ${f(gx)} ${f(gy)})"`);
  }
  return `<g opacity=".3">${sh}</g>${g}${hi}`;
}
export function takeout(ns, spilled) {
  if (spilled) {
    return ell(1010, 760, 160, 18, '#000', `opacity=".4" filter="url(#soft${ns})"`)
      + path('M900,720 L1040,640 L1120,700 L980,780 Z', '#efe9dc') + path('M1040,640 L1120,700 L1130,680 L1050,618 Z', '#d6cfc0') + path('M900,720 L980,780 L960,792 L884,738 Z', '#c4bdae')
      + path('M940,712 L1030,664 L1090,700 L1000,748 Z', '#000', 'opacity=".08"') + stroke('M1060,620 C1110,590 1150,620 1140,660', '#9aa3ad', 5) + path('M1060,700 L1076,692', 'none', 'stroke="#c0392b" stroke-width="10"');
  }
  return grp(path('M0,0 L140,0 L160,-110 L-20,-110 Z', '#efe9dc') + path('M-20,-110 L160,-110 L150,-128 L-10,-128 Z', '#d6cfc0') + stroke('M30,-128 C40,-170 100,-170 110,-128', '#9aa3ad', 4) + path('M0,0 L140,0 L160,-110 L-20,-110 Z', `url(#fadeUp${ns})`), 'transform="translate(880 720)"');
}
/** A wheeled bin. state: closed | open | locked (bar across the lid, a padlock). */
export function bin(ns, x, ground, state = 'closed', light = '#ffc77a') {
  const top = ground - 260;
  let o = ell(x + 85, ground + 4, 120, 12, '#000', `opacity=".5" filter="url(#soft${ns})"`)
    + path(`M${x},${top + 30} L${x + 170},${top + 30} L${x + 160},${ground - 10} L${x + 10},${ground - 10} Z`, '#3d4856')
    + path(`M${x},${top + 30} L${x + 170},${top + 30} L${x + 160},${ground - 10} L${x + 10},${ground - 10} Z`, `url(#fadeUp${ns})`)
    + [40, 85, 130].map((dx) => stroke(`M${x + dx},${top + 50} L${x + dx - 2},${ground - 30}`, '#2c3540', 6)).join('')
    + stroke(`M${x + 4},${top + 34} L${x + 14},${ground - 14}`, light, 2, 'opacity=".35"')
    + circ(x + 30, ground - 8, 16, '#0d0f12') + circ(x + 140, ground - 8, 16, '#0d0f12');
  if (state === 'open') o += path(`M${x - 10},${top + 30} L${x + 180},${top + 30} L${x + 196},${top - 18} L${x + 8},${top - 34} Z`, '#4b5768');
  else o += rect(x - 10, top + 6, 190, 30, '#4b5768', 'rx="8"') + stroke(`M${x - 6},${top + 8} L${x + 176},${top + 8}`, light, 2, 'opacity=".3"');
  if (state === 'locked') {
    o += rect(x - 16, top + 14, 202, 12, '#c6ccd3', 'rx="5"') + stroke(`M${x - 14},${top + 16} L${x + 184},${top + 16}`, '#fff', 2, 'opacity=".5"')
      + rect(x + 70, top + 30, 32, 32, '#d1ad48', 'rx="4"') + stroke(`M${x + 77},${top + 30} C${x + 77},${top + 12} ${x + 95},${top + 12} ${x + 95},${top + 30}`, '#c9a43e', 5)
      + circ(x + 86, top + 44, 4, '#5a4410') + rect(x + 72, top + 32, 8, 28, '#fff3b8', 'opacity=".35"');
  }
  return o;
}
export function bags(ns, x, y, light = '#ffc77a') {
  return ell(x + 66, y + 4, 90, 10, '#000', `opacity=".45" filter="url(#soft${ns})"`)
    + path(`M${x},${y} C${x - 22},${y - 70} ${x + 18},${y - 122} ${x + 62},${y - 118} C${x + 122},${y - 122} ${x + 152},${y - 60} ${x + 132},${y} Z`, '#14171c')
    + path(`M${x + 42},${y - 118} L${x + 50},${y - 144} L${x + 68},${y - 120}`, '#14171c')
    + stroke(`M${x + 12},${y - 60} C${x + 30},${y - 92} ${x + 64},${y - 100} ${x + 92},${y - 86}`, light, 4, 'opacity=".22"')
    + stroke(`M${x + 40},${y - 30} C${x + 60},${y - 50} ${x + 90},${y - 44} ${x + 110},${y - 30}`, '#fff', 3, 'opacity=".08"');
}
/** A wooden snap trap: bait on the trigger, the bar cocked or sprung. */
export function trap(ns, state, x = 820, y = 750) {
  const set = state !== 'sprung';
  return ell(x + 150, y + 6, 200, 16, '#000', `opacity=".5" filter="url(#soft${ns})"`) + grp(
    path('M0,0 L180,0 L184,-16 L4,-16 Z', '#b68a52') + rect(4, -22, 180, 8, '#d3a86c', 'rx="2"') + [40, 80, 120].map((xx) => stroke(`M${xx},-20 l30,0`, '#9a6e3c', 1.2, 'opacity=".6"')).join('')
    + (set ? stroke('M22,-18 C22,-74 162,-74 162,-18', '#a8afb6', 6) + stroke('M30,-22 C40,-60 140,-62 150,-24', '#e5eaee', 2, 'opacity=".5"') + ell(120, -24, 15, 7, '#c4883a') + ell(116, -27, 6, 2.5, '#e8b46a')
      : rect(20, -34, 142, 8, '#a8afb6', 'rx="3"') + stroke('M24,-34 L160,-34', '#e5eaee', 2, 'opacity=".5"'))
    + stroke('M10,-24 L176,-24', '#fff', 1.4, 'opacity=".25"'), `transform="translate(${x} ${y}) scale(1.75)"`);
}
/** A black plastic bait station against the wall. */
export function baitBox(ns, x = 820, y = 750) {
  return ell(x + 150, y + 6, 190, 16, '#000', `opacity=".5" filter="url(#soft${ns})"`) + grp(
    path('M0,0 L190,0 L190,-104 C190,-112 184,-118 176,-118 L14,-118 C6,-118 0,-112 0,-104 Z', '#121316')
    + rect(10, -128, 170, 16, '#1c1e22', 'rx="5"') + ell(150, -40, 20, 18, '#040405') + ell(150, -40, 12, 10, '#000')
    + rect(30, -86, 72, 10, '#26292e', 'rx="2"') + rect(30, -66, 52, 8, '#26292e', 'rx="2"') + stroke('M6,-110 L184,-110', '#8a93a0', 2, 'opacity=".4"')
    + path('M118,-40 L134,-40', 'none', 'stroke="#2d6f42" stroke-width="5" opacity=".6"'), `transform="translate(${x} ${y}) scale(1.6)"`);
}
export function crumbs(r, n = 30, x0 = 380, y0 = 660, w = 520, h = 90) {
  let o = '';
  for (let i = 0; i < n; i += 1) { const x = x0 + r() * w; const y = y0 + r() * h; const s = 4 + r() * 6; o += ell(x + 1, y + 3, s, s * 0.5, '#000', 'opacity=".3"') + circ(x, y, s, r() < 0.5 ? '#e5c48c' : '#cfa66b') + circ(x - s * 0.3, y - s * 0.3, s * 0.35, '#f6e2b8', 'opacity=".7"'); }
  return o;
}
export const pizza = (ns) => ell(880, 712, 130, 14, '#000', `opacity=".4" filter="url(#soft${ns})"`) + path('M760,690 L980,600 L1000,700 Z', '#e9b75a') + path('M760,690 L980,600 L990,620 Z', '#c4743c') + circ(900, 660, 14, '#b5402e') + circ(950, 680, 11, '#b5402e') + circ(860, 672, 6, '#f6e2b8', 'opacity=".6"');
export const bread = (ns) => ell(910, 712, 100, 12, '#000', `opacity=".35" filter="url(#soft${ns})"`) + path('M820,700 C820,650 980,640 1000,690 C990,720 840,726 820,700 Z', '#d9a35a') + stroke('M850,668 L870,690 M900,660 L920,684 M950,662 L966,684', '#b07a3a', 4) + stroke('M830,690 C850,660 960,654 990,684', '#f3d3a0', 2, 'opacity=".5"');
export const crust = () => path('M700,700 C720,680 770,680 790,700 C780,716 720,718 700,700 Z', '#c99a58') + stroke('M706,698 C726,688 766,688 784,698', '#e8c48c', 2, 'opacity=".6"');
export function broom(ns, x, y, rot) {
  return grp(rect(-8, -380, 16, 380, '#8a6a42') + stroke('M-4,-380 L-4,0', '#c9a36a', 2, 'opacity=".5"') + path('M-74,0 L74,0 L52,-64 L-52,-64 Z', '#c9b06a')
    + Array.from({ length: 11 }, (_, i) => stroke(`M${-68 + i * 13.5},0 L${-48 + i * 9.6},-60`, '#a18a4e', 2.4)).join(''), `transform="translate(${x} ${y}) rotate(${rot})" filter="url(#dof${ns})"`);
}
/** Standing water in the scene: level 1 a film, 2 ankle-deep, 3 a flood. */
export function water(ns, level, reduced) {
  if (!level) return '';
  const y = { 1: 720, 2: 660, 3: 580 }[level] ?? 720;
  return grp(rect(0, y, 1200, 800 - y, `url(#water${ns})`) + rect(0, y, 1200, 18, '#9fc4d8', 'opacity=".14"')
    + `<path class="${reduced ? '' : 'waves'}" d="M0,${y} Q75,${y - 9} 150,${y} T300,${y} T450,${y} T600,${y} T750,${y} T900,${y} T1050,${y} T1200,${y}" fill="none" stroke="#cfe6f2" stroke-width="3" opacity=".55"/>`
    + stroke(`M0,${y + 30} Q100,${y + 24} 200,${y + 30} T400,${y + 30} T600,${y + 30} T800,${y + 30} T1000,${y + 30} T1200,${y + 30}`, '#cfe6f2', 1.4, 'opacity=".25"'), 'class="water"');
}
export function cement(state, x0 = 600, y0 = 640) {
  const wet = state === 'wet';
  return path(`M${x0},${y0} C${x0 + 60},${y0 - 8} ${x0 + 160},${y0 - 8} ${x0 + 240},${y0 + 2} L${x0 + 252},${y0 + 52} C${x0 + 160},${y0 + 62} ${x0 + 70},${y0 + 62} ${x0 - 10},${y0 + 52} Z`, wet ? '#8f989f' : '#747c83')
    + (wet ? stroke(`M${x0 + 20},${y0 + 14} C${x0 + 80},${y0 + 6} ${x0 + 160},${y0 + 6} ${x0 + 220},${y0 + 14}`, '#fff', 4, 'opacity=".45"') + stroke(`M${x0 + 40},${y0 + 32} c20,-6 40,-6 60,0`, '#5d656c', 3, 'opacity=".6"')
      : stroke(`M${x0 + 30},${y0 + 20} l24,10 l18,-6 M${x0 + 150},${y0 + 16} l14,14`, '#4d555c', 2, 'opacity=".7"'));
}
export function cones(ns, xs = [300, 860], ground = 720) {
  return xs.map((x) => ell(x + 40, ground + 4, 60, 8, '#000', `opacity=".45" filter="url(#soft${ns})"`) + path(`M${x},${ground} L${x + 34},${ground - 150} L${x + 46},${ground - 150} L${x + 80},${ground} Z`, '#e0642a') + rect(x + 14, ground - 100, 52, 18, '#f3efe5') + rect(x + 24, ground - 140, 32, 12, '#f3efe5') + rect(x - 10, ground - 8, 100, 10, '#2a2c2f')).join('');
}
export function headlights(ns) {
  return ell(1120, 640, 160, 46, '#fff4d6', `opacity=".7" filter="url(#glow${ns})"`) + path('M1200,590 L640,720 L1200,820 Z', '#fff0c8', 'opacity=".16"') + ell(1100, 640, 40, 14, '#fffaf0');
}
export { mix, rnd };
