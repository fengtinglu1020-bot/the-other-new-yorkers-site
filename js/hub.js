/**
 * hub.js — The night on the map: the main screen between scenes.
 *
 * The map fills most of the screen. Beside it (under it on a phone): what happened just now,
 * where the rat is and what it can do here, or — when the player taps another place — the way
 * there: path, time, effort, exposure, weather, shelter, the way back, anything closed, and a
 * warning when pups would be left too long. Looking, zooming and cancelling never call the
 * engine's act(); only the buttons that do something do.
 */
import { guideBar } from './guideView.js';
import { mapInfo, options, preview, LOCAL } from './engine.js';
import { chanceDef } from './chances.js';
import { PLACES, HOODS } from './data/places.js';
import { cityMap, areaMap } from './map.js';
import { sceneView, vitalsBar, sceneBar } from './scene.js';
import { carryStrip } from './photo.js';
import { t, getLang } from './i18n.js';

const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const place = (p) => t(`place.${p}`);

/** One note from the engine as a sentence. */
/** One note from the engine as a sentence (Chinese sentences join without spaces). */
export function noteText(n) {
  const out0 = noteText0(n);
  return getLang() === 'zh' ? out0.replace(/([。！？）])\s+/g, '$1') : out0;
}
function noteText0(n) {
  const p = { ...(n.p ?? {}) };
  for (const k of ['place', 'to']) if (p[k] && PLACES[p[k]]) p[k] = place(p[k]);
  if (!p.place && p.to) p.place = p.to;
  if (n.k === 'blocked' || n.k === 'cantGo') p.why = t(`why.${n.p.why}`).replace(/[。.]$/, '');
  let out = n.k.startsWith('find.') ? t(n.k) : t(`note.${n.k}`, p);
  if (['ate', 'ateLittle', 'ateNothing'].includes(n.k) && n.p?.why?.length) out += ` ${n.p.why.map((w) => t(`note.why.${w}`)).join(' ')}`;
  if (n.k === 'settled') { if (n.p.left) out += ` ${t('note.settledPups', { n: n.p.left })}`; if (n.p.oldCache) out += ` ${t('note.settledCache')}`; }
  if (n.k === 'quietShort') out = t('note.quietShort', { n: n.p.n, what: t(`what.${n.p.what}`) });
  if (n.k === 'revisit') {
    out = t(n.p.days > 0 ? 'note.revisit' : 'note.revisitSame', p);
    if (n.p.now <= n.p.then - 3) out += ` ${t('note.revisit.less', p)}`; else if (n.p.now >= n.p.then + 3) out += ` ${t('note.revisit.more', p)}`;
    if (n.p.lid) out += ` ${t('note.revisit.lid')}`;
    if (n.p.known?.length) out += ` ${t('note.revisit.known', { list: n.p.known.map((k) => t(`fs.${k}`)).join(t('death.sep')) })}`;
  }
  if (['here.ate', 'here.carried'].includes(n.k)) out = t(`note.${n.k}`, { ...p, kind: t(`kind.${n.p.kind}`) });
  if (n.k === 'here.bedding') out = t(`note.${n.k}`, { ...p, kind: t(`bed.${n.p.kind}`) });
  if (n.k === 'carried') { if (n.p.dropped) out += ` ${t('note.carriedDrop')}`; if (n.p.left) out += ` ${t('note.carriedLeft', { n: n.p.left })}`; }
  return out;
}

function night(card) {
  const left = card.slots - card.slot;
  const txt = left > 0 ? t('hub.slot', { name: t(`slot.${card.slotName ?? 'dusk'}`), n: card.slot + 1 }) : t('slot.dawn');
  return `<div class="night" role="img" aria-label="${esc(`${t('hub.tonight')}: ${txt}`)}"><span>${esc(t('hub.tonight'))}</span>`
    + `<span class="moons" aria-hidden="true">${Array.from({ length: card.slots }, (_, i) => `<i class="moon${i < card.slot ? ' is-used' : ''}"></i>`).join('')}</span><span class="muted">${esc(txt)}</span></div>`;
}

function tagLine(card) {
  const sex = card.rat?.sex ? ` · ${t(`sex.${card.rat.sex}`)}` : '';
  return `<p class="tag">${esc(t(`hood.${card.hood}`))} · ${esc(t(`boro.${HOODS[card.hood].boro}`))} · ${esc(t(`season.${card.season}`))} · ${esc(t(`stage.${card.stage}`))}${esc(sex)}</p>`;
}

const legend = () => `<p class="map-legend" aria-hidden="true"><span class="lg-you"></span>${esc(t('map.legend.you'))}<span class="lg-home"></span>${esc(t('map.legend.home'))}<span class="lg-born">★</span>${esc(t('map.legend.born'))}<span class="lg-bridge"></span>${esc(t('map.legend.bridge'))}<span class="lg-ferry"></span>${esc(t('map.legend.ferry'))}<span class="lg-known"></span>${esc(t('map.legend.known'))}<span class="lg-unknown"></span>${esc(t('map.legend.unknown'))}<span class="lg-shut">✕</span>${esc(t('map.legend.shut'))}</p>`;

/** The map part: an area view with the city as a corner minimap, or the whole city. */
function mapPane(state, info, mv, { reduced, narrow, plan }) {
  if (mv.mode === 'city') {
    return `<div class="map-pane is-city">${cityMap(state, { sel: mv.hood, plan, chances: state.chances })}${legend()}`
      + `<button type="button" class="map-chip" data-act="map-area" data-id="${PLACES[state.rat.at.place].hood}">${esc(t('hub.here', { place: place(state.rat.at.place) }))}</button></div>`;
  }
  return `<div class="map-pane">${areaMap(state, info, mv.hood, { sel: mv.sel, walk: mv.walk, reduced, plan, narrow, chances: state.chances })}`
    + `<button type="button" class="minimap" data-act="map-city" aria-label="${esc(t('map.toCity'))}">${cityMap(state, { small: true, sel: mv.hood, chances: state.chances })}<span>${esc(t('map.toCity'))}</span></button>`
    + `<p class="map-where">${esc(t(`hood.${mv.hood}`))}<span> · ${esc(t(`boro.${HOODS[mv.hood].boro}`))}</span></p></div>`;
}

const actBtn = (k, label, o, { main = false, sub = '', a = null, cls = '' } = {}) => {
  const ok = o?.ok !== false;
  const why = !ok && o?.why && o.why !== 'none' ? t(`why.${o.why}`) : '';
  return `<button type="button" class="act${main ? ' act-main' : ''}${cls ? ` ${cls}` : ''}${ok ? '' : ' is-off'}" data-act="do" data-k="${k}"${a ? ` data-a="${a}"` : ''}${ok ? '' : ' aria-disabled="true"'}><span class="act-l">${esc(label)}</span>${why ? `<small>${esc(why)}</small>` : sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
};

/** What the rat can do where it stands: the place's food, water, bedding, what is coming, what it knows. */
const WAYS = ['gap', 'sideGap', 'stepsWay', 'seam', 'light', 'ways'];
function herePlace(state, o) {
  const c = state.card; const sp = c.spot; if (!sp) return '';
  const H = o.here; const r = state.rat;
  const line = [sp.food > 1 ? t('hub.pile', { kind: t(`kind.${sp.kind}`), n: sp.food }) : t('hub.pileNone')];
  if (sp.water) line.push(t('hub.water'));
  if (sp.bedKind && sp.bedding > 0) line.push(t('hub.bedding', { kind: t(`bed.${sp.bedKind}`), n: sp.bedding }));
  const mouth = r.carried > 0 ? t('hub.mouthFood', { n: r.carried }) : (r.bedding ?? 0) > 0 ? t('hub.mouthBed', { n: r.bedding }) : null;
  const home = H.line.why !== 'notHome';
  const btns = [];
  const add = (a, label, sub, show = true) => { if (show) btns.push(actBtn('here', label, H[a], { a, sub, cls: `here-${a}` })); };
  add('eat', t('here.a.eat'), H.eat.ok ? t('here.s.eat', { n: H.eat.n }) : '');
  if (home) add('build', t('here.a.build'), H.build.ok ? t('here.s.build') : '', H.build.ok);
  if (home) add('stash', t('here.a.stash'), H.stash.ok ? t('here.s.stash', { n: H.stash.n }) : '');
  else add('carry', t('here.a.carry'), H.carry.ok ? t('here.s.carry', { n: H.carry.n }) : '', H.carry.ok || H.carry.why === 'mouthFull');
  add('drink', t('here.a.drink'), H.drink.ok ? t('here.s.drink', { n: H.drink.n }) : '', H.drink.ok || sp.water);
  const sniffWay = H.sniff.find && WAYS.includes(H.sniff.find);
  add('sniff', t(sniffWay ? 'here.a.sniffWay' : 'here.a.sniff'), H.sniff.ok ? t('here.s.sniff') : '', H.sniff.ok || sp.found.length > 0);
  add('wait', H.wait.for ? t(`here.a.waitFor.${H.wait.for}`) : t('here.a.wait'), H.wait.ok ? t('here.s.wait') : '', H.wait.ok);
  if (home) add('line', t('here.a.line'), H.line.ok ? t('here.s.line') : '', H.line.ok || (r.bedding ?? 0) > 0);
  else add('bedding', t('here.a.bedding'), H.bedding.ok ? t('here.s.bedding', { n: H.bedding.n }) : '', H.bedding.ok);
  add('rest', t('here.a.rest'), H.rest.ok ? t('here.s.rest', { n: H.rest.n }) : '', H.rest.ok);
  const crowd = sp.crowd >= 0.6 ? 2 : sp.crowd >= 0.25 ? 1 : 0;
  return `<section class="here-now" aria-label="${esc(t('hub.here'))}"><h3>${esc(t('hub.here'))} <span class="muted">· ${esc(t(`hub.crowd.${crowd}`))}</span></h3>
    <p class="spotline">${line.map((x) => `<span>${esc(x)}</span>`).join('')}${mouth ? `<span class="mouth">${esc(t('hub.mouth', { what: mouth }))}</span>` : ''}</p>
    ${sp.coming ? `<p class="coming">${esc(t(`hub.coming.${sp.coming.key}`))}</p>` : ''}
    <div class="acts acts-here">${btns.join('')}</div>
    ${sp.found.length ? `<p class="fine left found">${esc(t('hub.found', { list: sp.found.map((f) => t(`fs.${f}`)).join(t('death.sep')) }))}</p>` : ''}</section>`;
}

/** Before dawn away from the nest: where to spend the day. */
function dawnPanel(state, o) {
  const d = o.dawn; if (!d) return '';
  const P = PLACES[state.rat.at.place]; const m = state.mem[state.rat.at.place] ?? {};
  const cov = typeof P.cover === 'number' ? P.cover : P.cover?.[state.card.season] ?? 0.4;
  const covered = P.shelter || P.nestable || m.cover || m.tempSpot || cov >= 0.6;
  return `<section class="dawn-now"><p class="hub-status">${esc(t('hub.dawn'))}</p><div class="acts">`
    + actBtn('cover', t('act.cover'), d.cover, { sub: t(covered ? 'act.coverOk' : 'act.coverPoor') })
    + actBtn('homeward', t('act.homeward'), d.homeward, { sub: d.homeward.ok ? t(d.homeward.first <= 1 ? 'act.homewardNow' : 'act.homewardLater') : '' })
    + actBtn('shelter', t('act.shelter'), d.shelter, { sub: d.shelter.ok ? t('act.shelterSub') : '' })
    + '</div></section>';
}

const arriveWhen = (state, a) => { const d = a.day - state.day; return d <= 0 ? t('pv.when.0') : d === 1 ? t('pv.when.1') : t('pv.when.n', { n: d }); };

/** One of tonight's chances as a button: what's there, where, how far, what's at stake. */
function chanceBtn(state, c) {
  const def = chanceDef(c.id);
  const when = (a) => t('ch.arrive', { when: arriveWhen(state, a), slot: t(`slot.${a.name}`) });
  const where = c.here ? t('ch.here') : c.arrive ? (c.ok ? when(c.arrive) : `${when(c.arrive)} · ${t(`why.${c.why}`)}`) : t(`why.${c.why}`);
  const lasts = c.until > state.day ? t('ch.lasts2') : t('ch.lasts1');
  const tags = def.tags.filter((g) => ['food', 'risk', 'nest', 'mate', 'travel'].includes(g)).map((g) => `<i class="tag-${g}">${esc(t(`tag.${g}`))}</i>`).join('');
  return `<button type="button" class="chance${c.here ? ' is-here' : ''}${c.ok ? '' : ' is-off'}" data-act="${c.here ? 'chance' : 'map-sel'}" data-id="${esc(c.here ? c.id : c.place)}"${c.ok ? '' : ' aria-disabled="true"'}>
    <span class="ch-tease">${esc(t(`${c.id}.teaser`))}</span>
    <span class="ch-meta"><b>${esc(place(c.place))}</b> · ${esc(where)} · ${esc(lasts)}</span><span class="ch-tags">${tags}</span></button>`;
}

function herePanel(state, info, o) {
  const c = state.card; const here = state.rat.at.place; const P = PLACES[here]; const i = info[here];
  const facts = [i.home && t('map.home'), i.nestSpot && !i.home && t('map.nestSpot'), !i.home && i.shelter && t('map.shelter'), i.colony && t('map.colony'), i.cache > 0 && t('map.stash'), i.pups && t('map.pups', { n: i.pups })].filter(Boolean);
  let top = '';
  if (c.trip) {
    top += `<p class="hub-status">${esc(t('hub.trip', { place: place(c.trip.target) }))}</p><div class="acts acts-2">`
      + actBtn('continue', t('act.continue', { place: place(c.trip.next ?? c.trip.target) }), o.continue, { main: true })
      + actBtn('stop', t('act.stop'), { ok: true }) + '</div>';
  }
  if (c.carry) {
    top += `<p class="hub-status">${esc(t('hub.carry', { place: place(c.carry.to), done: c.carry.done, left: c.carry.left }))}</p><div class="acts">`
      + actBtn('carry', t('act.carry', { n: c.carry.left }), o.carry, { main: true }) + '</div>';
  }
  if (c.dawn) {
    return `<div class="hub-here"><h2>${esc(place(here))}</h2>${facts.length ? `<p class="facts">${facts.map((f) => `<span>${esc(f)}</span>`).join('')}</p>` : ''}${dawnPanel(state, o)}</div>`;
  }
  // tonight: what is happening, here and across the water
  const ch = o.chances;
  const chances = !c.trip && !c.carry ? `<section class="tonight" aria-label="${esc(t('hub.chances'))}"><h3>${esc(t('hub.chances'))}</h3>${ch.length ? ch.map((x) => chanceBtn(state, x)).join('') : `<p class="fine left">${esc(t('hub.noChance'))}</p>`}</section>` : '';
  // the rest only when it means something: a nest to claim here, the way home
  const list = [];
  if (P.nestable && !i.home && i.nestSpot) list.push(actBtn('settle', t('act.settle'), o.settle));
  else if (P.nestable && !i.home && o.search.ok) list.push(actBtn('search', t('act.search'), o.search));
  const h = state.rat.homeId && state.homes[state.rat.homeId];
  if (h && h.state === 'ok' && h.place !== here && !c.trip && !c.carry) {
    const pv = preview(state, h.place);
    list.push(`<button type="button" class="act${pv.ok ? '' : ' is-off'}" data-act="go" data-id="${esc(h.place)}"${pv.ok ? '' : ' aria-disabled="true"'}><span class="act-l">${esc(t('act.home'))}</span><small>${esc(pv.ok ? (pv.nights > 1 ? t('pv.nights', { n: pv.nights }) : t('pv.tonight', { n: pv.steps, left: pv.left })) : t(`why.${pv.why}`))}</small></button>`);
  }
  return `<div class="hub-here"><h2>${esc(place(here))}</h2>${facts.length ? `<p class="facts">${facts.map((f) => `<span>${esc(f)}</span>`).join('')}</p>` : ''}
    ${top}${c.trip || c.carry ? '' : herePlace(state, o)}${chances}${list.length ? `<div class="acts">${list.join('')}</div>` : ''}
    <div class="acts acts-end">${o.skip.ok || ['notHome', 'hungry'].includes(o.skip.why) ? actBtn('skip', t('act.skip'), o.skip, { sub: o.skip.ok ? t('act.skipNote') : '' }) : ''}${c.trip || c.carry ? '' : actBtn('pass', t('act.pass'), { ok: true }, { cls: 'act-ghost', sub: t(state.rat.at.place === (state.homes[state.rat.homeId]?.place) ? 'act.passHome' : 'act.passAway') })}</div></div>`;
}

const lvl = (v, cuts) => cuts.findIndex((c) => v < c) < 0 ? cuts.length : cuts.findIndex((c) => v < c);

export function previewPanel(state, sel, pv) {
  const head = `<h2>${esc(t('hub.goTitle', { place: place(sel) }))}</h2><p class="facts"><span>${esc(t(`hood.${PLACES[sel].hood}`))} · ${esc(t(`boro.${HOODS[PLACES[sel].hood].boro}`))}</span></p>`;
  const back = `<button type="button" class="act act-ghost" data-act="map-desel"><span class="act-l">${esc(t('act.cancel'))}</span></button>`;
  if (!pv.legs) return `<div class="hub-go">${head}<p class="why-no">${esc(t(`why.${pv.why}`))}</p><div class="acts">${back}</div></div>`;
  const row = (k, v, cls = '') => `<div class="row${cls}"><dt>${esc(t(k))}</dt><dd>${v}</dd></div>`;
  const way = `<ol class="pv-way"><li>${esc(place(pv.legs[0].from))}</li>${pv.legs.map((l) => `<li class="leg-${l.mode}"><span>${esc(place(l.to))}</span><small>${esc(l.route.bridge ? t(`bridge.${l.route.bridge}`) : l.mode === 'ferry' ? t('bridge.ferry') : t(`mode.${l.mode}`))}</small></li>`).join('')}</ol>`;
  const time = pv.nights > 1 ? t('pv.nights', { n: pv.nights }) : t('pv.tonight', { n: pv.steps, left: pv.left });
  const eff = lvl(pv.energy, [10, 20, 32]);
  const exp = lvl(pv.exposure, [0.25, 0.6]);
  const warn = [];
  if (pv.blocked) {
    warn.push(t('pv.blocked', { from: place(pv.blocked.from), to: place(pv.blocked.to), why: t(`why.${pv.blocked.why}`) }));
    warn.push(pv.detour ? t('pv.alt', { n: pv.steps, via: pv.legs.slice(0, -1).map((l) => place(l.to)).join(', ') || place(pv.to) }) : `${t('pv.noAlt')} ${t(`pv.wait.${pv.waitUntil}`)}`);
  }
  if (pv.pups) warn.push(t('pv.pups', { n: pv.pups.n, place: place(pv.pups.at), r: pv.pups.roundTrip }));
  if (pv.dueIn != null && pv.dueIn <= 10) warn.push(t('pv.due', { n: Math.max(0, pv.dueIn) }));
  if (pv.short) warn.push(t('pv.short'));
  const ch0 = (state.chances ?? []).find((x) => x.place === sel && x.until >= state.day);
  const late = ch0 && pv.arrive && pv.arrive.day > ch0.until;
  const ch = late ? null : ch0;
  if (late) warn.unshift(t('why.tooLate'));
  const go = pv.ok
    ? (ch ? `<button type="button" class="act act-main" data-act="chance" data-id="${esc(ch.id)}"><span class="act-l">${esc(t('act.goChance'))}</span><small>${esc(time)}</small></button>`
      : `<button type="button" class="act act-main" data-act="go" data-id="${esc(sel)}"><span class="act-l">${esc(t('act.go'))}</span><small>${esc(time)}</small></button>`)
    : '';
  const noGo = pv.ok ? '' : `<p class="why-no">${esc(t(`why.${pv.why}`))}</p>`;
  const tease = ch0 ? `<p class="hub-status">${esc(t(`${ch0.id}.teaser`))} <span class="muted">${esc(ch0.until > state.day ? t('ch.lasts2') : t('ch.lasts1'))}</span></p>` : '';
  return `<div class="hub-go">${head}${tease}${noGo}${way}
    <dl class="pv">${row('pv.time', esc(time))}${pv.arrive ? row('pv.arrive', esc(t('pv.arriveAt', { when: arriveWhen(state, pv.arrive), slot: t(`slot.${pv.arrive.name}`) }))) : ''}${row('pv.effort', esc(t(`pv.effort.${eff}`)))}${row('pv.exposure', esc(t(`pv.exp.${exp}`)))}${row('pv.weather', esc(t(`pv.wx.${pv.weather ?? 'clear'}`)))}${row('pv.shelter', esc(pv.shelters.length ? pv.shelters.slice(0, 3).map(place).join(', ') + (pv.shelters.length > 3 ? ` +${pv.shelters.length - 3}` : '') : t('pv.none')))}${row('pv.back', esc(pv.home ? (pv.home.none ? t('pv.homeNone') : t(pv.home.fits ? 'pv.homeFits' : 'pv.homeLate', { n: pv.home.steps, left: pv.home.left, via: pv.home.via.map((p) => place(p)).join(', ') })) : t(pv.back ? 'pv.backYes' : 'pv.backNo')))}</dl>
    ${warn.length ? `<ul class="pv-warn">${warn.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
    <div class="acts${pv.ok ? ' acts-2' : ''}">${go}${back}</div></div>`;
}

/** The night hub card. `mv` = {mode:'area'|'city', hood, sel, walk}. */
export function hubView(state, mv, opts) {
  // the night is a place you see first; the city map is one click away (and where long trips are planned)
  if (mv.view !== 'map') return sceneHub(state, mv, opts);
  return mapHub(state, mv, opts);
}

/** The night as a scene: body above, the place in the middle, what happened and what to do below. */
function sceneHub(state, mv, { reduced, narrow }) {
  const c = state.card; const o = options(state); const info = mapInfo(state);
  const { notes, chips } = sceneBar(state, o);
  const wx = c.weather ?? 'clear';
  let bottom = '';
  if (c.dawn) bottom = dawnPanel(state, o);
  else if (c.trip || c.carry) {
    if (c.trip) bottom += `<p class="hub-status">${esc(t('hub.trip', { place: place(c.trip.target) }))}</p><div class="acts acts-2">${actBtn('continue', t('act.continue', { place: place(c.trip.next ?? c.trip.target) }), o.continue, { main: true })}${actBtn('stop', t('act.stop'), { ok: true })}</div>`;
    if (c.carry) bottom += `<p class="hub-status">${esc(t('hub.carry', { place: place(c.carry.to), done: c.carry.done, left: c.carry.left }))}</p><div class="acts">${actBtn('carry', t('act.carry', { n: c.carry.left }), o.carry, { main: true })}</div>`;
  } else {
    const ch = o.chances.filter((x) => !x.here || !x.ok);
    const here = state.rat.at.place; const P = PLACES[here]; const i = info[here];
    const extra = [];
    if (P.nestable && !i.home && i.nestSpot) extra.push(actBtn('settle', t('act.settle'), o.settle));
    else if (P.nestable && !i.home && o.search.ok) extra.push(actBtn('search', t('act.search'), o.search));
    // the way home, from anywhere (the scene's ways out only show the next places)
    const h = state.rat.homeId && state.homes[state.rat.homeId];
    if (h && h.state === 'ok' && h.place !== here) {
      const pv = preview(state, h.place);
      extra.push(`<button type="button" class="act${pv.ok ? '' : ' is-off'}" data-act="go" data-id="${esc(h.place)}"${pv.ok ? '' : ' aria-disabled="true"'}><span class="act-l">${esc(t('act.home'))}</span><small>${esc(pv.ok ? (pv.nights > 1 ? t('pv.nights', { n: pv.nights }) : t('pv.tonight', { n: pv.steps, left: pv.left })) : t(`why.${pv.why}`))}</small></button>`);
    }
    bottom = `<div class="chips" role="group" aria-label="${esc(t('hub.here'))}">${chips}</div>
      ${ch.length ? `<details class="sc-tonight"${mv.tonight || mv.tonightNew ? ' open' : ''}><summary>${esc(t('g.tonight', { n: ch.length }))}${mv.tonightNew ? ` <i class="g-new">${esc(t('g.tonightNew'))}</i>` : ''}</summary><div class="tonight">${ch.map((x) => chanceBtn(state, x)).join('')}</div></details>` : ''}
      <div class="acts acts-end">${extra.join('')}${o.skip.ok || ['notHome', 'hungry'].includes(o.skip.why) ? actBtn('skip', t('act.skip'), o.skip, { sub: o.skip.ok ? t('act.skipNote') : '' }) : ''}${actBtn('pass', t('act.pass'), { ok: true }, { cls: 'act-ghost', sub: t(here === (state.homes[state.rat.homeId]?.place) ? 'act.passHome' : 'act.passAway') })}</div>`;
  }
  return `<section class="card card-hub card-scene card-enter" data-seq="${c.seq}" aria-label="${esc(place(state.rat.at.place))}">
    <header class="sc-head">${vitalsBar(state, mv.delta)}
      <div class="sc-meta">${tagLine(c)}${night(c)}<span class="wx-chip wx-${wx}">${esc(t(`pv.wx.${['rain', 'storm', 'cold', 'heat'].includes(wx) ? wx : 'clear'}`))}</span>
      <button type="button" class="map-toggle" data-act="view-map">${esc(t('sc.toMap'))}</button></div></header>
    ${guideBar(state, mv, { tutorial: mv.tutorial ?? null, done: mv.guideDone ?? null })}
    <figure class="sc-figure">${sceneView(state, mv, { reduced, narrow })}</figure>
    ${state.carry ? carryStrip(state, { reduced, t }) : ''}
    <div class="sc-bottom">${notes.length ? `<ul class="notes sc-notes" aria-live="polite">${notes.slice(-3).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}${bottom}</div>
  </section>`;
}

function mapHub(state, mv, { reduced, narrow }) {
  const c = state.card;
  const info = mapInfo(state);
  const pv = mv.sel && mv.sel !== state.rat.at.place ? preview(state, mv.sel) : null;
  const notes = (c.notes ?? []).map(noteText).filter(Boolean);
  const side = pv ? previewPanel(state, mv.sel, pv) : herePanel(state, info, options(state));
  return `<section class="card card-hub card-enter" data-seq="${c.seq}" aria-label="${esc(t('map.title'))}">
    <header class="hub-head">${tagLine(c)}${night(c)}<button type="button" class="map-toggle" data-act="view-scene">${esc(t('sc.toScene', { place: place(state.rat.at.place) }))}</button></header>
    ${c.trip || c.carry || c.dawn ? '' : guideBar(state, mv, { tutorial: null, done: mv.guideDone ?? null })}
    <div class="hub-body">
      <figure class="hub-map">${mapPane(state, info, mv, { reduced, narrow, plan: pv?.ok ? pv : null })}</figure>
      <aside class="hub-side">
        ${notes.length ? `<ul class="notes" aria-live="polite">${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        ${side}
      </aside>
    </div>
  </section>`;
}

/** The first night out: the whole city, where you were born, and one button. */
export function introView(state, mv, { reduced, narrow }) {
  const c = state.card;
  const info = mapInfo(state);
  const hood = PLACES[state.birth.place].hood;
  const pane = mv.mode === 'area' ? mapPane(state, info, mv, { reduced, narrow }) : `<div class="map-pane is-city">${cityMap(state, { sel: hood })}${legend()}</div>`;
  return `<section class="card card-hub card-intro card-enter" data-seq="${c.seq}" aria-labelledby="line">
    <header class="hub-head">${tagLine(c)}</header>
    <div class="hub-body">
      <figure class="hub-map">${pane}</figure>
      <aside class="hub-side">
        <p class="line" id="line">${esc(t('map.intro.line', { hood: t(`hood.${hood}`) }))}</p>
        <div class="acts"><button type="button" class="act act-main" data-act="do" data-k="begin" data-main="1"><span class="act-l">${esc(t('map.intro.go'))}</span></button></div>
        <p class="fine left">${esc(t('map.intro.note'))}</p>
      </aside>
    </div>
  </section>`;
}

/** The map opened from any card: look around, nothing else. */
export function mapSheetBody(state, mv, { reduced, narrow }) {
  const info = mapInfo(state);
  let detail = `<p class="fine left">${esc(t('map.look'))}</p>`;
  if (mv.sel && PLACES[mv.sel]) {
    const i = info[mv.sel];
    const facts = [i.here && t('map.here'), i.home && t('map.home'), i.oldHome && t('map.oldHome'), i.birth && t('map.birth'), i.nestSpot && t('map.nestSpot'), i.shelter && t('map.shelter'), i.colony && t('map.colony'), i.cache > 0 && t('map.stash'), i.pups && t('map.pups', { n: i.pups }), !i.visited && !i.here && t('map.unknown')].filter(Boolean);
    detail = `<div class="map-detail" aria-live="polite"><h3>${esc(place(mv.sel))}</h3><p class="facts">${facts.map((f) => `<span>${esc(f)}</span>`).join('')}</p></div>`;
  }
  const boros = Object.keys(state.boros ?? {}).length;
  return `<div class="map-layout"><figure class="hub-map">${mapPane(state, info, mv, { reduced, narrow })}</figure><div class="map-side">${detail}<p class="fine left">${esc(t('map.boros', { n: boros }))}</p></div></div>`;
}
