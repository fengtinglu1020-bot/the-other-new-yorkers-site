/**
 * ui.js — What the player sees: one card at a time.
 *
 * Every card is: a small tag (place · season · life stage), one big picture, one line,
 * and two (sometimes three) short verbs. Numbers never appear on a card. The body shows
 * in the picture (thin, wet, limping, grey muzzle); a single short word (Hungry, Cold,
 * Hurt) appears only when it matters. Everything else waits behind My Rat, the map and
 * Why?, which the player opens on purpose and which never cost time.
 */
import { miniView } from './mini.js';
import { photoScene, placeThumb } from './photo.js';
import { scene, coverArt, portrait } from './art.js';
import { t, titleText, achText, ageText, LANGS, chosenLang, getLang } from './i18n.js';
const getLangSafe = () => getLang();
import { lifeMap } from './map.js';
import { journeyView } from './journey.js';
import { hubView, introView, mapSheetBody } from './hub.js';
import { PLACES } from './data/places.js';
import { ACH_ORDER, EXTRA_ORDER, achProgress, lifeLine, decisiveChoice, familyOutcome, ROUTES } from './endings.js';
import { HOODS } from './data/places.js';

export const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const btn = (act, label, extra = '') => `<button type="button" class="btn" data-act="${act}" ${extra}>${esc(label)}</button>`;

const ICON = {
  journey: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3,19 L8,12 L12,15 L17,7 L21,10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3,21 H21" stroke="currentColor" stroke-width="2"/></svg>',
  rat: '<svg viewBox="0 0 40 24" aria-hidden="true"><path d="M3,18 C2,9 12,4 22,6 C27,7 30,9 33,12 C35,13 37,13 38,15 C34,17 28,18 22,18 Z M5,17 C-4,18 -8,22 -14,21" fill="currentColor"/><circle cx="26" cy="8" r="3" fill="currentColor"/></svg>',
  map: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3,5 L9,3 L15,5 L21,3 L21,19 L15,21 L9,19 L3,21 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9,3 L9,19 M15,5 L15,21" stroke="currentColor" stroke-width="2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12,2 L12,5 M12,19 L12,22 M2,12 L5,12 M19,12 L22,12 M4.9,4.9 L7,7 M17,17 L19.1,19.1 M4.9,19.1 L7,17 M17,7 L19.1,4.9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  cue: { hungry: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4,10 L20,10 L18,20 L6,20 Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>', thirsty: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12,3 C16,9 18,12 18,15 A6,6 0 0 1 6,15 C6,12 8,9 12,3 Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>', cold: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12,2 L12,22 M3,7 L21,17 M3,17 L21,7" stroke="currentColor" stroke-width="2"/></svg>', hurt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12,21 C5,15 2,11 4,7 C6,3 11,4 12,8 C13,4 18,3 20,7 C22,11 19,15 12,21 Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>' },
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4,9 L8,9 L13,5 L13,19 L8,15 L4,15 Z" fill="currentColor"/><path d="M16,8 C18,10 18,14 16,16" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
};

export function corner(state) {
  if (!state) return `<nav class="corner" aria-label="${esc(t('ui.settings'))}"><button type="button" class="icon-btn" data-act="settings" aria-label="${esc(t('ui.settings'))}">${ICON.gear}</button></nav>`;
  const ended = state.card?.type?.startsWith('end-');
  return `<nav class="corner" aria-label="${esc(t('ui.settings'))}">`
    + (ended ? '' : `<button type="button" class="icon-btn" data-act="my-rat" aria-label="${esc(t('ui.myRat'))}">${ICON.rat}<span>${esc(t('ui.myRat'))}</span></button>`)
    + (ended ? '' : `<button type="button" class="icon-btn" data-act="map" aria-label="${esc(t('ui.map'))}">${ICON.map}<span>${esc(t('ui.map'))}</span></button>`)
    + `<button type="button" class="icon-btn" data-act="journey" aria-label="${esc(t('lj.title'))}">${ICON.journey}<span>${esc(t('lj.title'))}</span></button>`
    + `<button type="button" class="icon-btn" data-act="settings" aria-label="${esc(t('ui.settings'))}">${ICON.gear}</button></nav>`;
}

/* ------------------------------------------------------------------ cover */
export function coverView({ canResume, noStorage, reduced, current = null, lives = 0 }) {
  // Continue Life says which rat it is and where it stopped: the same identity, the same night
  const c = current; const left = c?.night ? 4 - (c.night.used ?? 0) : null;
  const resumeNote = c ? t('cover.resumeNote', { sex: t(`sex.${c.rat.sex}`), age: ageText(c.day - c.birth.day), place: t(`place.${c.rat.at.place}`), left: left ?? 4 }) : '';
  return `<section class="cover card-enter">
    <figure class="art art-cover">${coverArt(reduced)}
      <figcaption class="cover-title"><h1>${esc(t('app.title'))}</h1><p class="subtitle">${esc(t('app.subtitle'))}</p></figcaption>
    </figure>
    <div class="choices cover-choices">
      ${canResume ? btn('resume', t('cover.resume'), 'autofocus data-quiet="1"') : ''}
      ${btn('begin', t('cover.begin'), canResume ? '' : 'autofocus')}
      ${lives ? btn('lives', t('cover.journal'), 'data-quiet="1"') : ''}
    </div>
    <p class="fine cover-note">${canResume ? `${esc(resumeNote)}<br>` : ''}${esc(t('cover.newNote'))}</p>
    <p class="fine">${ICON.sound}${esc(t('cover.sound'))}</p>
    ${noStorage ? `<p class="fine warn">${esc(t('ui.noStorage'))}</p>` : ''}
  </section>`;
}

/* ------------------------------------------------------------------ the card */
function tag(card) {
  const sex = card.rat?.sex ? ` · ${esc(t(`sex.${card.rat.sex}`))}` : '';
  return `<p class="tag">${esc(t(`hood.${card.hood}`))} · ${esc(t(`season.${card.season}`))} · ${esc(t(`stage.${card.stage}`))}${sex}</p>`;
}
function art(card, reduced, extra = {}) {
  const lineText = card.line ? t(card.line.k, card.line.p) : '';
  // a painted scene from the reference art where there is one; otherwise the drawn scene
  const ph = photoScene(card, { reduced, label: extra.label ?? lineText });
  if (ph) return ph;
  return scene({
    scene: card.art.scene, variant: card.art.variant, time: card.art.time ?? card.time, season: card.season, weather: card.weather,
    layers: card.art.layers, pose: card.art.pose, rat: card.rat, reduced, label: lineText, place: card.place, hood: card.hood, ...extra,
  });
}

export function cardView(state, { reduced, mv, narrow, muted }) {
  const card = state.card;
  if (card.type === 'map') return card.intro ? introView(state, mv, { reduced, narrow }) : hubView(state, mv, { reduced, narrow });
  if (card.type === 'end-map') return endMap(state, reduced);
  if (card.type === 'end-poster') return endPoster(state, reduced);
  if (card.type === 'end-death') return endDeath(state, reduced);
  if (card.type === 'end-title') return endTitle(state, reduced);
  if (card.type === 'end-again') return endAgain(state);
  if (card.type === 'mini') return miniView(state, { reduced });
  const lineText = t(card.line.k, card.line.p);
  const cue = card.cue && card.type === 'scene' ? `<span class="cue cue-${card.cue}">${ICON.cue[card.cue] ?? ''}${esc(t(`cue.${card.cue}`))}</span>` : '';
  const buttons = card.type === 'scene'
    ? card.choices.map((c, i) => `<button type="button" class="btn${i === 0 ? ' btn-main' : ''}" data-act="choose" data-id="${esc(c.id)}" data-seq="${card.seq}"><span class="key" aria-hidden="true">${i + 1}</span>${esc(t(c.label))}</button>`).join('')
    : btn('continue', t('ui.continue'), 'data-main="1"') + (card.why?.length ? btn('why', t('ui.why'), 'data-quiet="1"') : '');
  return `<section class="card card-${card.type}${card.final ? ' card-final' : ''} card-enter" data-seq="${card.seq}" aria-labelledby="line">
    ${tag(card)}
    <figure class="art">${art(card, reduced)}${cue}${muted && card.sound && t(`snd.${card.sound}`) !== `snd.${card.sound}` ? `<span class="snd-cue">${ICON.sound}${esc(t(`snd.${card.sound}`))}</span>` : ''}</figure>
    <p class="line" id="line" aria-live="polite">${esc(lineText)}</p>
    <div class="choices">${buttons}</div>
  </section>`;
}

/** The review: the whole city with this life's trail; boroughs, the choice that mattered, the family. */
function endMap(state, reduced) {
  const age = ageText(state.day - state.birth.day);
  const n = state.counts.moves;
  const line = state.ended?.alive ? t('end.map.alive', { age, n }) : n > 1 ? t('end.map.line', { age, n }) : n === 1 ? t('end.map.line1', { age }) : t('end.map.line0', { age });
  const boros = Object.keys(state.boros ?? {});
  const d = decisiveChoice(state); const fam = familyOutcome(state);
  const choice = d ? `<p><strong>${esc(d.ev === 'MAP' ? t('act.settle') : t(`${d.ev}.${d.choice}`))}</strong><br><span class="muted">${esc(t('end.review.at', { age: ageText(d.age ?? 0), place: t(`place.${d.place}`) }))}</span></p>` : `<p class="muted">${esc(t('end.review.none'))}</p>`;
  const famText = fam.born ? t('end.fam.raised', { born: fam.born, raised: fam.raised }) + (fam.unknown ? ` ${t('end.fam.unknown', { n: fam.unknown })}` : '') : fam.sex === 'male' && fam.mated ? t('end.fam.sired', { n: fam.mated }) : t('end.fam.none');
  return `<section class="card card-hub card-end card-enter" data-seq="${state.card.seq}" aria-labelledby="line">
    <div class="hub-body">
      <figure class="hub-map art-map">${lifeMap(state, reduced)}
        <figcaption class="legend"><span class="lg lg-born"></span>${esc(t('end.legend.born'))}<span class="lg lg-trail"></span>${esc(t('end.legend.pass'))}<span class="lg lg-settle"></span>${esc(t('end.legend.settle'))}</figcaption>
      </figure>
      <aside class="hub-side review">
        <p class="line" id="line">${esc(line)}</p>
        <dl class="review-list">
          <div><dt>${esc(t('end.review.boros'))} · ${esc(t('end.review.of5', { n: boros.length }))}</dt><dd>${esc(boros.map((b) => t(`boro.${b}`)).join(', '))}</dd></div>
          <div><dt>${esc(t('end.review.choice'))}</dt><dd>${choice}</dd></div>
          <div><dt>${esc(t('end.review.family'))}</dt><dd>${esc(famText)}</dd></div>
        </dl>
        <div class="choices">${btn('continue', t('ui.continue'), 'data-main="1"')}${btn('record', t('ui.fullRecord'), 'data-quiet="1"')}</div>
      </aside>
    </div>
  </section>`;
}

/* ------------------------------------------------------------------ the life poster: the route title, the trail, the moments, the family */
const routeText = (id) => { const r = ROUTES[id] ?? ROUTES.city_pup; return r[getLangSafe()] ?? r.en; };
// the moments worth a line on the poster, from the record: the white rat, the hand-played moments, the big choices
const POSTER_EV = ['W1', 'W2', 'W3', 'N_SLICE', 'N_TRACKS', 'H_NEST', 'A01', 'D06', 'D05', 'K_BRIDGE', 'K_FERRY', 'B06', 'D07', 'C01', 'C02', 'N_RIVAL', 'MAP'];
function posterMoments(state) {
  const b = state.birth.day; const out = [];
  for (const l of state.log) {
    if (!l.ev || !POSTER_EV.includes(l.ev) || (l.ev === 'MAP' && l.choice !== 'settle')) continue;
    if (!l.key && !['W1', 'W2', 'W3', 'N_SLICE', 'N_TRACKS', 'H_NEST'].includes(l.ev)) continue;
    const k = `poster.${l.ev}.${l.choice}${l.result ? `.${l.result.split('.').pop()}` : ''}`;
    const k2 = `poster.${l.ev}.${l.choice}`;
    // a bare choice ("Stand your ground") says little on its own: what it answered goes in front of it
    const tz = `${l.ev}.teaser`; const label = t(`${l.ev}.${l.choice}`);
    const text = t(k) !== k ? t(k) : t(k2) !== k2 ? t(k2) : l.ev === 'MAP' ? t('poster.settled', { place: t(`place.${l.place}`) })
      : t(tz) !== tz ? t('poster.pair', { what: t(tz).replace(/[。.]$/, ''), did: label }) : label;
    if (out.some((o) => o.text === text)) continue;
    out.push({ age: l.day - b, text, place: l.place });
  }
  for (const lit of state.family.litters.filter((x) => x.kin === 'own')) out.push({ age: lit.day - b, text: t('poster.litter', { n: lit.born }), place: lit.place });
  out.sort((a, z) => a.age - z.age);
  // at most six, spread over the life: the first, the last, and the ones between
  if (out.length <= 6) return out;
  const pick = [0, out.length - 1]; const step = (out.length - 1) / 5; for (let i = 1; i < 5; i += 1) pick.push(Math.round(i * step));
  return [...new Set(pick)].sort((a, z) => a - z).map((i) => out[i]);
}
function posterWhy(r) {
  const f = r.facts ?? {};
  return t(`poster.why.${r.id}`, { ...f, km: f.km ?? 0 });
}
function endPoster(state, reduced) {
  const r = state.route ?? state.card.route ?? { id: 'city_pup', facts: {} };
  const [name, epi] = routeText(r.id);
  const age = ageText(state.day - state.birth.day);
  const end = state.ended?.alive ? t('poster.alive') : t(`death.cause.${state.ended?.cause ?? 'unknown'}`);
  const fam = familyOutcome(state); const boros = Object.keys(state.boros ?? {});
  const places = new Set(state.trail.map((x) => x.place)).size;
  const km = Math.round((state.counts.km ?? 0) * 10) / 10;
  const ms = posterMoments(state);
  const stat = (n, label) => `<div class="pp-stat"><b>${esc(n)}</b><span>${esc(label)}</span></div>`;
  const born = t(`place.${state.birth.place}`);
  return `<section class="card card-poster card-enter" data-seq="${state.card.seq}" aria-labelledby="pp-name">
    <article class="poster pr-${esc(r.id)}">
      <header class="pp-head">
        <p class="pp-kicker">${esc(t('poster.kicker'))}</p>
        <h2 id="pp-name">${esc(name)}</h2>
        <p class="pp-epi">${esc(epi)}</p>
        <p class="pp-who">${esc(t('poster.who', { sex: t(`sex.${state.rat.sex}`), place: born, age, end }))}</p>
      </header>
      <div class="pp-body">
        <figure class="pp-map">${lifeMap(state, reduced)}<figcaption>${esc(t('poster.trail', { n: places, km }))}</figcaption></figure>
        <div class="pp-side">
          <p class="pp-why">${esc(posterWhy(r))}</p>
          <ol class="pp-moments">${ms.map((m) => `<li><span class="pp-age">${esc(ageText(m.age))}</span><span>${esc(m.text)}</span></li>`).join('') || `<li><span>${esc(t('poster.noMoments'))}</span></li>`}</ol>
          <div class="pp-stats">${stat(ageText(state.day - state.birth.day), t('lj.age'))}${stat(`${boros.length}/5`, t('lj.boros'))}${stat(`${km} km`, t('lj.km'))}${stat(fam.born ? `${fam.raised}/${fam.born}` : '0', t('poster.family'))}</div>
        </div>
      </div>
      <footer class="pp-foot"><span>The Other New Yorkers</span><span>${esc(t('poster.seed', { seed: state.seed }))}</span></footer>
    </article>
    <div class="choices">${btn('continue', t('ui.continue'), 'data-main="1"')}</div>
  </section>`;
}

/** "After the first door closed, your pups grew up in …" — one sentence from this life's own record. */
export function lifeSentence(state) {
  const L = lifeLine(state);
  if (L.full) return t(L.full.k, L.full.p);
  const a = t(L.clause.k, L.clause.p); const b = t(L.out.k, L.out.p);
  return getLangSafe() === 'zh' ? `${a}，${b}。` : `${a}, ${b}.`;
}

function endTitle(state, reduced) {
  const T = state.title; const [title, epi] = titleText(T.id);
  const P = PLACES[T.scene.place] ?? PLACES[state.birth.place];
  const sceneName = T.scene.outside ? (P.outside ?? P.scene) : P.nestable ? (P.outside ?? P.scene) : P.scene;
  const layers = { shutter: T.id === 'morning_shift' ? 'rising' : 'down', ...(T.scene.cement ? { cement: 'dry' } : {}), ...(T.scene.tracks ? { tracks: true, snow: true } : {}), ...(T.id === 'red_steps' ? { chipped: true } : {}) };
  const svg = scene({ scene: sceneName, variant: P.variant, time: T.id === 'morning_shift' ? 'dawn' : 'night', season: T.scene.snow ? 'winter' : state.card.season, weather: T.scene.snow ? 'snow-light' : 'clear', layers, pose: T.empty ? 'none' : 'curl', rat: state.card.rat, reduced, label: `${title}. ${epi}`, place: T.scene.place, hood: P.hood });
  return `<section class="card card-title card-enter" data-seq="${state.card.seq}">
    <figure class="art art-title">${svg}
      <figcaption class="life-title"><h2>${esc(title)}</h2><p>${esc(epi)}</p></figcaption>
    </figure>
    <p class="line life-line" id="line">${esc(lifeSentence(state))}</p>
    <div class="choices late">${btn('continue', t('ui.continue'), 'data-main="1"')}</div>
  </section>`;
}

/* ------------------------------------------------------------------ how it died: an animation, then the facts */
const FX_PARTS = {
  // a shadow with claws comes in from the side
  pounce: '<svg class="dfx-shape" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><path d="M400,300 L262,300 C250,250 252,200 268,170 C276,150 290,136 300,128 L296,84 L318,112 C328,108 340,108 350,111 L366,80 L370,120 C392,130 400,142 400,150 Z" fill="#05070b"/><path d="M300,196 C270,192 230,196 196,206 C182,210 176,222 186,228 C204,236 240,226 276,222 Z" fill="#05070b"/><path d="M190,212 q-14,-6 -18,6 M186,222 q-14,0 -14,12 M194,228 q-10,6 -6,16" stroke="#dfe3e8" stroke-width="2.2" fill="none" stroke-linecap="round"/><ellipse cx="342" cy="138" rx="7" ry="4" fill="#e8c35a"/><ellipse cx="343" cy="138" rx="1.6" ry="3.6" fill="#05070b"/></svg>',
  wings: '<svg class="dfx-shape" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><path d="M200,58 C212,58 220,66 224,76 C270,72 330,74 396,92 L384,102 L394,110 L378,114 L388,124 L370,126 L376,136 L352,134 C320,136 280,140 244,150 L236,176 L250,214 L222,206 L200,226 L178,206 L150,214 L164,176 L156,150 C120,140 80,136 48,134 L24,136 L30,126 L12,124 L22,114 L6,110 L16,102 L4,92 C70,74 130,72 176,76 C180,66 188,58 200,58 Z" fill="#05070b"/><path d="M200,70 l-6,-14 l12,0 Z" fill="#05070b"/></svg>',
  headlights: '<i class="dfx-light l1"></i><i class="dfx-light l2"></i><i class="dfx-flash"></i>',
  snap: '<i class="dfx-flash"></i><i class="dfx-bar"></i>',
  water: '<i class="dfx-water"></i><i class="dfx-bubble b1"></i><i class="dfx-bubble b2"></i><i class="dfx-bubble b3"></i>',
  frost: '<i class="dfx-frost"></i>' + Array.from({ length: 18 }, (_, i) => `<i class="dfx-snow" style="left:${(i * 37) % 100}%;animation-delay:${(i % 6) * 0.35}s"></i>`).join(''),
  shoe: '<svg class="dfx-shape" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice"><path d="M24,206 C22,176 52,160 104,152 C140,146 172,136 196,112 L214,36 L318,24 L376,32 L384,206 Z" fill="#0b0e13"/><path d="M20,204 L388,204 L388,226 C388,240 378,246 360,246 L52,246 C32,246 20,236 20,222 Z" fill="#3b414b"/><path d="M40,246 v-8 M80,246 v-8 M120,246 v-8 M160,246 v-8 M200,246 v-8 M240,246 v-8 M280,246 v-8 M320,246 v-8 M360,246 v-8" stroke="#1a1e25" stroke-width="5"/><path d="M200,124 l40,-10 M208,104 l40,-10 M216,84 l40,-10" stroke="#2a3038" stroke-width="5" stroke-linecap="round"/><path d="M60,186 C120,178 170,166 200,140" stroke="#262b33" stroke-width="3" fill="none"/></svg>',
  red: '<i class="dfx-red"></i>',
  fade: '<i class="dfx-pulse"></i>',
  drain: '<i class="dfx-pulse"></i>',
  fall: '<i class="dfx-pulse"></i>',
  dusk: '<i class="dfx-dusk"></i><i class="dfx-ember"></i>',
};

const deathName = (c) => { const k = `death.c.${c}`; const v = t(k); return v === k ? t('death.c.unknown') : v; };
const woundName = (w) => { const k = `death.wk.${w}`; const v = t(k); return v === k ? t('death.wk.scrape') : v; };

function endDeath(state, reduced) {
  const c = state.card; const R = c.report;
  const svg = art({ ...c, line: null, art: { ...c.art, pose: 'curl' } }, reduced, { label: t(`death.cause.${R.cause}`) });
  const why = [];
  if (R.choice) why.push(t(R.direct ? 'death.choice' : 'death.straw', { choice: t(`${R.choice.ev}.${R.choice.choice}`) }));
  if (R.week.length && !(R.sudden && R.week.length === 1 && R.week[0].cause === R.cause)) why.push(t('death.week', { list: R.week.map((w) => t('death.loss', { what: deathName(w.cause), n: w.n })).join(t('death.sep')) }));
  for (const w of R.wounds) why.push(t('death.wound', { n: w.ago, kind: woundName(w.kind), by: deathName(w.cause) }));
  if (R.body.food < 20) why.push(t('death.food', { n: R.body.food }));
  if (R.body.water < 20) why.push(t('death.water', { n: R.body.water }));
  if (R.body.energy < 12 && !R.sudden) why.push(t('death.tired'));
  if (R.weather.cold) why.push(t('death.cold')); else if (R.weather.storm) why.push(t('death.storm')); else if (R.weather.heat) why.push(t('death.heat'));
  if (R.old) why.push(t('death.old'));
  why.push(t(R.sudden ? 'death.sudden' : 'death.slow'));
  return `<section class="card card-death fx-${R.fx}${reduced ? ' is-still' : ''}" data-seq="${c.seq}" aria-labelledby="death-cause">
    <figure class="art death-art">${svg}<div class="dfx" aria-hidden="true">${FX_PARTS[R.fx] ?? FX_PARTS.fade}</div></figure>
    <div class="death-text">
      <p class="death-kicker">${esc(t('death.title'))}</p>
      <h2 class="death-cause" id="death-cause">${esc(R.lingering ? t('death.lingering', { what: deathName(R.cause) }) : t(`death.cause.${R.cause}`))}</h2>
      ${c.lastLine ? `<p class="line death-last">${esc(t(c.lastLine))}</p>` : ''}
      <ul class="death-why">${why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
      <p class="death-meta">${esc(t('death.meta', { age: ageText(R.age), place: t(`place.${R.place}`), hood: t(`hood.${PLACES[R.place].hood}`) }))}</p>
    </div>
    <div class="choices death-go">${btn('continue', t('ui.continue'), 'data-main="1"')}</div>
  </section>`;
}

function endAgain(state) {
  const [title] = titleText(state.title.id);
  return `<section class="card card-again card-enter" data-seq="${state.card.seq}">
    <h2 class="again-title">${esc(title)}</h2>
    <div class="choices again">
      ${btn('again', t('end.again'), 'data-main="1"')}
      ${btn('same', t('end.same'))}
      ${btn('achievements', t('end.achievements'), 'data-quiet="1"')}
      ${btn('lives', t('end.lives'), 'data-quiet="1"')}
    </div>
    <p class="fine">${esc(t('end.sameNote'))}</p>
  </section>`;
}

/* ------------------------------------------------------------------ overlays */
const sheet = (title, body, extra = '') => `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}" ${extra}><div class="sheet-in"><h2>${esc(title)}</h2>${body}<div class="choices sheet-actions">${btn('close', t('ui.close'))}</div></div></div>`;
const level = (v) => t(`lvl.${v <= 5 ? 0 : v < 30 ? 1 : v < 55 ? 2 : v < 85 ? 3 : 4}`);
const bar = (v) => `<span class="bar" aria-hidden="true"><span style="width:${Math.max(3, v)}%"></span></span>`;

export function ratView(sh, state) {
  const row = (k, v, b = '') => `<div class="row"><dt>${esc(t(k))}</dt><dd>${b}${esc(v)}</dd></div>`;
  const body = [];
  if (sh.injury) body.push(t(`body.injury.${sh.injury}`));
  if (sh.illness) body.push(t(`body.illness.${sh.illness}`));
  if (sh.poison && t(`body.poison.${sh.poison}`)) body.push(t(`body.poison.${sh.poison}`));
  const home = sh.home ? (sh.home.temp ? t('home.temp') : sh.home.state === 'sealed' ? t('home.sealed') : t(`place.${sh.home.place}`)) : t('home.none');
  return sheet(t('rat.title'), `<figure class="mini-art">${portrait(state.card?.rat)}</figure><dl class="ratsheet">
    ${row('rat.sex', t(`sex.${sh.sex}`))}
    ${row('rat.age', ageText(sh.age))}
    ${row('rat.stage', t(`stage.${sh.stage}`))}
    ${row('rat.mature', sh.mature ? t('rat.yes') : t('rat.notYet'))}
    ${row('rat.food', level(sh.food), bar(sh.food))}
    ${row('rat.water', level(sh.water), bar(sh.water))}
    ${row('rat.energy', level(sh.energy), bar(sh.energy))}
    ${row('rat.health', level(sh.health), bar(sh.health))}
    ${row('rat.body', body.length ? body.join(' · ') : t('body.fine'))}
    ${row('rat.home', home)}
    ${sh.home && sh.home.state === 'ok' && !sh.home.temp ? row('home.warm', level(sh.home.insulation), bar(sh.home.insulation)) + row('home.cache', level(Math.min(100, sh.home.cache * 2))) : ''}
    ${row('rat.company', sh.companions > 1 ? t('company.some', { n: sh.companions }) : sh.companions === 1 ? t('company.one') : t('company.none'))}
    ${row('rat.here', t(`place.${sh.here}`))}
    ${row('rat.boros', sh.boros.length ? sh.boros.map((b) => t(`boro.${b}`)).join(', ') : '—')}
    ${sh.carried ? row('rat.carried', t('rat.carriedYes')) : ''}
  </dl>
  <h3>${esc(t('rat.family'))}</h3>${familyBlock(sh)}<p class="next"><strong>${esc(t('rat.next'))}</strong> ${esc(t(`next.${sh.next ?? 'none'}`))}</p>`);
}

/** Family as the engine counts it: who depends on you now and where, everyone born, everyone raised. */
function familyBlock(sh) {
  const f = sh.family; const lines = [];
  if (sh.pregnant) lines.push(t('family.due', { n: Math.max(0, sh.dueIn) }));
  // once there has been a litter, the four counts always show (they stay after the pups have gone)
  if (f.born) {
    lines.push(t('family.born', { n: f.born }));
    lines.push(t('family.still', { n: f.dependent }));
    for (const w of f.where) lines.push(`· ${t('family.at', { n: w.n, place: t(`place.${w.place}`) })}`);
    lines.push(t('family.raised', { n: f.raised }));
    lines.push(t('family.lostUnknown', { n: f.unknown + (f.lost ?? 0) }));
  }
  if (!f.born && f.mated && !sh.pregnant) lines.push(sh.sex === 'male' ? t('family.sired', { n: f.mated }) : t('family.mated', { n: f.mated }));
  if (!lines.length) lines.push(t('family.none'));
  return `<ul class="plain family">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
}

export function journeySheet(state) {
  return sheet(t('lj.title'), journeyView(state), 'data-wide="1"');
}

export function whyView(card) {
  return sheet(t('ui.why'), `<ul class="plain">${(card.why ?? []).map((w) => `<li>${esc(t(w.k))}</li>`).join('')}</ul>`);
}

export function mapView(state, mv, opts) {
  return sheet(t('map.title'), mapSheetBody(state, mv, opts), 'data-wide="1"');
}

export function settingsView(prefs, { inLife }) {
  const langs = LANGS.map((l) => `<button type="button" class="chip${chosenLang() === l.id ? ' is-on' : ''}" data-act="set-lang" data-id="${l.id}" aria-pressed="${chosenLang() === l.id}">${esc(l.name)}${l.full ? '' : ' <small>(EN)</small>'}</button>`).join('');
  const note = LANGS.find((l) => l.id === chosenLang() && !l.full);
  return sheet(t('set.title'), `
    <h3>${esc(t('set.language'))}</h3><div class="chips">${langs}</div>
    ${note ? `<p class="fine">${esc(note.note)}</p>` : ''}
    <h3>${esc(t('set.sound'))}</h3><div class="chips"><button type="button" class="chip${!prefs.muted ? ' is-on' : ''}" data-act="set-sound" data-id="on" aria-pressed="${!prefs.muted}">${esc(t('set.on'))}</button><button type="button" class="chip${prefs.muted ? ' is-on' : ''}" data-act="set-sound" data-id="off" aria-pressed="${prefs.muted}">${esc(t('set.off'))}</button></div>
    <h3>${esc(t('set.motion'))}</h3><div class="chips"><button type="button" class="chip${prefs.reduced ? ' is-on' : ''}" data-act="set-motion" data-id="on" aria-pressed="${!!prefs.reduced}">${esc(t('set.on'))}</button><button type="button" class="chip${!prefs.reduced ? ' is-on' : ''}" data-act="set-motion" data-id="off" aria-pressed="${!prefs.reduced}">${esc(t('set.off'))}</button></div>
    <h3>${esc(t('set.scenarios'))}</h3>
    <div class="scen"><button type="button" class="btn" data-act="scenario" data-id="two-nights">${esc(t('set.twoNights'))}</button><p class="fine">${esc(t('set.twoNightsNote'))}</p></div>
    <div class="scen"><button type="button" class="btn" data-act="scenario" data-id="red-steps">${esc(t('set.redSteps'))}</button><p class="fine">${esc(t('set.redStepsNote'))}</p></div>
    <div class="scen"><button type="button" class="btn" data-act="scenario" data-id="same-door">${esc(t('set.sameDoor'))}</button><p class="fine">${esc(t('set.sameDoorNote'))}</p></div>
    <div class="chips">${btn('achievements', t('set.achievements'), 'data-quiet="1"')}${btn('lives', t('set.lives'), 'data-quiet="1"')}${inLife ? btn('home', t('set.home'), 'data-quiet="1"') : ''}</div>
  `);
}

export function achView(book, s = null, lives = []) {
  const card = (id) => {
    const [title, how] = achText(id); const got = book[id];
    const prog = !got ? achProgress(id, s, lives) : null;
    const where = got?.place ? t('ach.where', { place: t(`place.${got.place}`) }) : '';
    const sub = got ? where : prog && prog.n > 0 ? t('ach.progress', { n: prog.n, of: prog.of }) : '';
    return `<li class="ach${got ? ' is-got' : ''}"><button type="button" class="ach-card" data-act="ach-info" data-id="${id}" aria-label="${esc(title)}">${achBadge(id, !!got)}<span class="ach-name">${esc(title)}</span>${sub ? `<span class="ach-sub">${esc(sub)}</span>` : ''}</button><p class="ach-how" id="how-${id}" hidden>${esc(how)}</p></li>`;
  };
  const n = ACH_ORDER.filter((id) => book[id]).length;
  const extra = EXTRA_ORDER.filter((id) => book[id]);
  return sheet(t('ach.title'), `<p class="fine">${esc(t('ach.count', { n, of: ACH_ORDER.length }))}</p><ul class="ach-grid">${ACH_ORDER.map(card).join('')}</ul>`
    + (extra.length ? `<h3>${esc(t('ach.extra'))}</h3><ul class="ach-grid">${extra.map(card).join('')}</ul>` : ''), 'data-wide="1"');
}
function achBadge(id, got) {
  const shapes = {
    first_bite: '<ellipse cx="30" cy="34" rx="12" ry="6"/><ellipse cx="44" cy="30" rx="10" ry="5"/>',
    above_waterline: '<rect x="14" y="40" width="40" height="8"/><rect x="22" y="30" width="32" height="8"/><rect x="30" y="20" width="24" height="8"/><path d="M8,52 Q20,46 32,52 T56,52" fill="none" stroke-width="3"/>',
    after_closing: '<rect x="18" y="12" width="28" height="40"/><circle cx="40" cy="34" r="2"/>',
    new_address: '<path d="M14,48 L14,28 L32,14 L50,28 L50,48 Z"/>',
    out_of_the_cold: '<path d="M32,10 L32,54 M14,20 L50,44 M14,44 L50,20" fill="none" stroke-width="4"/>',
    all_grown_up: '<circle cx="20" cy="36" r="7"/><circle cx="34" cy="36" r="7"/><circle cx="48" cy="36" r="7"/>',
    home_again: '<path d="M14,48 L14,28 L32,14 L50,28 L50,48 Z"/><path d="M24,48 L24,36 L40,36 L40,48" fill="#0d1a28"/>',
    old_neighbor: '<circle cx="32" cy="32" r="18" fill="none" stroke-width="4"/><path d="M32,20 L32,32 L42,38" fill="none" stroke-width="4"/>',
    across_the_water: '<path d="M6,40 C20,14 44,14 58,40" fill="none" stroke-width="4"/><path d="M6,40 L58,40" stroke-width="4"/><path d="M18,40 L18,26 M32,40 L32,20 M46,40 L46,26" stroke-width="3"/><path d="M4,52 Q16,46 28,52 T52,52" fill="none" stroke-width="3"/>',
    white_friend: '<ellipse cx="24" cy="38" rx="12" ry="7"/><ellipse cx="42" cy="34" rx="12" ry="7" fill="#f4f1ea" stroke="currentColor" stroke-width="2"/><path d="M14,52 L50,52" fill="none" stroke-width="3"/>',
    nest_builder: '<path d="M8,40 C16,56 48,56 56,40 Z"/><path d="M14,40 C22,30 42,30 50,40" fill="none" stroke-width="3"/>',
    subway_runner: '<rect x="10" y="14" width="44" height="30" rx="8"/><circle cx="22" cy="50" r="4"/><circle cx="42" cy="50" r="4"/><path d="M4,58 L60,58" stroke-width="3"/>',
    pizza_rat: '<path d="M12,14 L54,22 L22,56 Z"/><circle cx="28" cy="26" r="3.5" fill="none" stroke-width="2.5"/><circle cx="38" cy="34" r="3" fill="none" stroke-width="2.5"/><circle cx="26" cy="40" r="3" fill="none" stroke-width="2.5"/><path d="M8,58 h14 v-6 h14 v-6 h14" fill="none" stroke-width="3"/>',
    ferry_rat: '<path d="M8,40 L56,40 L50,50 L14,50 Z"/><rect x="16" y="28" width="32" height="12"/><rect x="28" y="18" width="8" height="10"/><path d="M4,56 Q16,50 28,56 T52,56" fill="none" stroke-width="3"/>',
    five_boroughs: '<circle cx="32" cy="14" r="6"/><circle cx="14" cy="28" r="6"/><circle cx="50" cy="28" r="6"/><circle cx="20" cy="48" r="6"/><circle cx="44" cy="48" r="6"/>',
    still_here: '<path d="M12,46 C12,24 52,24 52,46" fill="none" stroke-width="4"/><circle cx="32" cy="22" r="6"/>',
    save_a_bite: '<path d="M10,44 C18,58 46,58 54,44 Z"/><ellipse cx="26" cy="42" rx="4" ry="2"/><ellipse cx="34" cy="40" rx="4" ry="2"/><ellipse cx="40" cy="43" rx="4" ry="2"/>',
    warmer_bed: '<path d="M8,44 C16,56 48,56 56,44 Z"/><path d="M22,32 q4,-8 0,-16 M32,32 q4,-8 0,-16 M42,32 q4,-8 0,-16" fill="none" stroke-width="3"/>',
    home_before_dawn: '<path d="M14,50 L14,32 L32,18 L50,32 L50,50 Z"/><path d="M4,58 L60,58" stroke-width="3"/><circle cx="52" cy="14" r="6" fill="none" stroke-width="3"/>',
    fresh_water: '<path d="M32,8 C22,26 18,34 18,40 a14,14 0 0 0 28,0 C46,34 42,26 32,8 Z"/>',
    gap_in_the_wall: '<rect x="8" y="10" width="20" height="44"/><rect x="36" y="10" width="20" height="44"/><path d="M28,36 L36,36" stroke-width="3"/>',
    red_brick_secret: '<rect x="10" y="40" width="44" height="12"/><rect x="18" y="26" width="36" height="12"/><path d="M26,14 L54,14 L54,24 L34,24 Z"/>',
    different_door: '<rect x="8" y="14" width="20" height="38" fill="none" stroke-width="3"/><rect x="36" y="14" width="20" height="38"/><circle cx="50" cy="34" r="2" fill="#0d1a28"/>',
    long_way_round: '<path d="M10,48 C10,14 54,14 54,48" fill="none" stroke-width="4"/><path d="M26,48 L38,48" stroke-width="4" stroke-dasharray="3 3"/>',
    under_cover: '<path d="M6,40 L32,16 L58,40 Z"/><ellipse cx="32" cy="46" rx="10" ry="5"/>',
    back_on_my_feet: '<path d="M14,50 L28,30 L36,38 L50,16" fill="none" stroke-width="4"/><circle cx="50" cy="16" r="4"/>',
    old_shortcut: '<path d="M8,52 C24,52 24,20 56,14" fill="none" stroke-width="4" stroke-dasharray="6 4"/><circle cx="12" cy="52" r="4"/>',
    familiar_scent: '<ellipse cx="22" cy="40" rx="11" ry="7"/><ellipse cx="44" cy="40" rx="11" ry="7"/><path d="M28,24 q4,-6 8,0 q4,6 8,0" fill="none" stroke-width="3"/>',
    room_at_the_fence: '<path d="M10,14 L10,54 M22,14 L22,54 M34,14 L34,54 M4,26 L40,26 M4,42 L40,42" stroke-width="3" fill="none"/><path d="M46,50 C52,40 52,26 58,18" fill="none" stroke-width="4"/>',
    one_more_trip: '<circle cx="18" cy="38" r="7"/><circle cx="44" cy="38" r="7"/><path d="M10,24 C24,12 40,12 54,24" fill="none" stroke-width="3"/><path d="M48,20 L54,24 L48,28" fill="none" stroke-width="3"/>',
    life_on_this_block: '<rect x="8" y="24" width="14" height="30"/><rect x="25" y="14" width="14" height="40"/><rect x="42" y="28" width="14" height="26"/>',
    another_new_yorker: '<ellipse cx="22" cy="38" rx="12" ry="7"/><ellipse cx="44" cy="30" rx="12" ry="7" fill="none" stroke-width="3"/>',
  }[id] ?? '';
  return `<svg class="badge" viewBox="0 0 64 64" aria-hidden="true"><g fill="${got ? '#f2b55c' : '#3a4a5c'}" stroke="${got ? '#f2b55c' : '#3a4a5c'}">${shapes}</g></svg>`;
}

export function livesView(lives, picked, compare) {
  if (!lives.length) return sheet(t('lives.title'), `<p>${esc(t('lives.empty'))}</p>`);
  const list = lives.map((l) => {
    const [title] = titleText(l.title ?? 'still');
    const on = picked.includes(l.id);
    const nr = t('ui.notRecorded');
    const mode = l.mode !== 'normal' ? ` · ${t({ 'red-steps': 'set.redSteps', 'two-nights': 'set.twoNights' }[l.mode] ?? 'set.sameDoor')}` : '';
    const facts = `${l.sex ? t(`sex.${l.sex}`) : nr} · ${l.age != null ? ageText(l.age) : nr} · ${t('lives.born', { place: l.birth?.place ? t(`place.${l.birth.place}`) : nr })}${mode}`;
    const route = l.route ? routeText(l.route)[0] : null;
    const review = l.review ? reviewText(l.review) : '';
    const scene = l.scene ? t('lives.scene', { what: l.scene.choice ? t(`${l.scene.ev}.${l.scene.choice}`) : t(`place.${l.scene.place}`), place: t(`place.${l.scene.place}`), age: l.scene.day != null && l.birth?.day != null ? ageText(l.scene.day - l.birth.day) : '' }) : '';
    return `<li><button type="button" class="life${on ? ' is-on' : ''}" data-act="life-pick" data-id="${esc(l.id)}" aria-pressed="${on}">${l.scene?.place ? placeThumb(l.scene.place) : ''}<span class="life-text"><strong>${esc(title)}${route ? ` · ${esc(route)}` : ''}</strong><span>${esc(facts)}</span>${scene ? `<span class="life-scene">${esc(scene)}</span>` : ''}${review ? `<em class="life-review">${esc(review)}</em>` : ''}</span></button></li>`;
  }).join('');
  return sheet(t('lives.title'), `<p class="fine">${esc(t('lives.pick'))}</p><ul class="lives">${list}</ul>${compare ?? ''}`, 'data-wide="1"');
}
/** The one line looking back, from a finished life's stored record. */
function reviewText(L) {
  if (L.full) return t(L.full.k, L.full.p);
  const a = t(L.clause.k, L.clause.p); const b = t(L.out.k, L.out.p);
  return getLangSafe() === 'zh' ? `${a}，${b}。` : `${a}, ${b}.`;
}

export function compareView(a, b) {
  const nr = t('ui.notRecorded');
  a = { log: [], trail: [], ...a }; b = { log: [], trail: [], ...b };
  const sameStart = !!a.seed && a.seed === b.seed && a.mode === b.mode && a.sex === b.sex;
  let diverge = t('lives.noDiverge');
  if (sameStart) {
    const n = Math.min(a.log.length, b.log.length);
    for (let i = 0; i < n; i += 1) {
      const x = a.log[i]; const y = b.log[i];
      if (x.ev !== y.ev || x.choice !== y.choice) {
        const lab = (l) => (l.choice ? t(`${l.ev}.${l.choice}`) : t(l.result));
        diverge = t('lives.diverge', { age: x.age != null ? ageText(x.age) : nr, a: lab(x), b: lab(y) });
        break;
      }
    }
  }
  const col = (l) => { const [title] = titleText(l.title ?? 'still'); return `<div class="cmp-col"><h3>${esc(title)}</h3><dl><div class="row"><dt>${esc(t('lives.age'))}</dt><dd>${esc(l.age != null ? ageText(l.age) : nr)}</dd></div><div class="row"><dt>${esc(t('lives.moves'))}</dt><dd>${esc(l.moves ?? nr)}</dd></div><div class="row"><dt>${esc(t('lives.cause'))}</dt><dd>${esc(t(`cause.${l.ended?.alive ? 'alive' : l.ended?.cause ?? 'unknown'}`))}</dd></div></dl><ol class="trail">${l.trail.filter((p) => p.kind !== 'pass').slice(0, 10).map((p) => `<li>${esc(t(`end.legend.${p.kind === 'born' ? 'born' : p.kind}`))}: ${esc(t(`place.${p.place}`))}</li>`).join('')}</ol></div>`; };
  return `<div class="compare"><p class="diverge">${esc(sameStart ? `${t('lives.same')} — ${diverge}` : diverge)}</p><div class="cmp-cols">${col(a)}${col(b)}</div><p class="fine">${esc(t('lives.note'))}</p></div>`;
}

export function recordView(state) {
  const items = state.log.filter((l) => l.result).map((l) => `<li><span class="muted">${esc(ageText(l.age ?? 0))} · ${esc(t(`place.${l.place}`))}</span> ${esc(t(l.result))}</li>`).join('');
  return sheet(t('record.title'), `<ol class="record">${items}</ol>`, 'data-wide="1"');
}

export const toastView = (text) => `<div class="toast" role="status">${esc(text)}</div>`;
export { ICON };
