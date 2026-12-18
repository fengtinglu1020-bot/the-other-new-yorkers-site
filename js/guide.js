/**
 * The player guide: "what to do next", worked out from the game's own state.
 *
 * guide(state) lists what is worth doing right now, best first, in the order the brief asks:
 *   1 urgent danger  2 about to be gone  3 a hand-played moment not yet played  4 story and other rats
 *   5 this stage of life  6 places never seen  7 ordinary eating, drinking and resting
 * Every task carries a real action (the same one the scene's buttons send), the thing in the scene to
 * light up, and its words: a name, what is going on, exactly what to click, and what it gives.
 * Nothing here changes the life. A task is only listed when the engine says its action is possible now.
 *
 * goals(state) is the life's milestones: done, the one in progress, and those still locked.
 */
import { options, preview, mateCheck, coveredHere } from './engine.js';
import { PLACES, routesFrom } from './data/places.js';
import { chanceDef, MINI_SPOTS } from './chances.js';
import { spotInfo } from './spots.js';
import { dryReach } from './events.js';
import { stageOf, isMature, ageOf, AGE, seasonal, season, city, dependentLitter, homeOk, home } from './lib.js';

const T = (k, p = {}) => ({ k: `g.${k}`, p });
const placeName = (p) => ({ k: `place.${p}` });

/** The neighbouring places the scene shows as ways out (same rule as the scene). */
function exits(s) {
  const out = [];
  for (const { route, to } of routesFrom(s.rat.at.place)) {
    if (PLACES[to].transit || (route.needs && !s.learned?.[route.needs]) || out.some((x) => x.to === to)) continue;
    out.push({ to, route });
  }
  return out;
}
const visited = (s, p) => (s.mem[p]?.fam ?? 0) >= 1;
const foodAt = (s, p) => seasonal(PLACES[p].food, season(s));
/** A place one night away (or less) the rat can really go to now. */
function reach(s, p) { const pv = preview(s, p); return pv.ok && pv.nights === 1 ? pv : null; }

/** What a chance gives, from its own choices (for "reward"). */
function chanceReward(id) {
  const d = chanceDef(id); if (!d) return T('rw.see');
  const food = Math.max(0, ...d.choices.map((c) => c.gain?.food ?? 0));
  // what the chance is really about first (a ride, a nest, a far place), food after
  if (d.tags.includes('mate')) return T('rw.mate');
  if (d.choices.some((c) => c.ride)) return T('rw.ride');
  if (d.choices.some((c) => c.nestSpot)) return T('rw.nestSpot');
  if (d.choices.some((c) => c.showFar)) return T('rw.far');
  if (d.choices.some((c) => c.learnPlace)) return T('rw.places');
  if (food > 0) return T(d.tags.includes('risk') ? 'rw.foodRisk' : 'rw.food2', { n: food });
  return T('rw.see');
}
const CHANCE_KIND = { N_STRANGER: 'visitor', N_RIVAL: 'rival', N_SCENT: 'scent', N_SLICE: 'pizza', N_TRACKS: 'subway' };
function chanceKind(id) {
  if (CHANCE_KIND[id]) return CHANCE_KIND[id];
  const d = chanceDef(id); const tags = d?.tags ?? [];
  return tags.includes('mate') ? 'scent' : tags.includes('nest') ? 'nest' : tags.includes('travel') ? 'travel' : tags.includes('risk') ? 'risk' : tags.includes('food') ? 'food' : 'other';
}
const ICON = { visitor: '🐀', rival: '⚔️', scent: '💞', pizza: '🍕', subway: '🚇', nest: '🪺', travel: '🧭', risk: '⚡', food: '🍽️', other: '⭐', urgent: '⚠️', explore: '🧭', sniff: '🔍', home: '🏠', rest: '💤', water: '💧', eat: '🍽️', skip: '⏩', family: '🍼', dawn: '🌅', storm: '⛈️', friend: '🐀' };

/** Words for "how long until it starts" of a chance somewhere else. */
const arriveIn = (s, c) => (c.arrive && c.arrive.day > s.day ? T('when.tomorrow') : T('when.tonight'));

export function guide(s, { skip = 0, tutorial = false } = {}) {
  const c = s.card; if (!c || c.type !== 'map' || c.intro) return { list: [], pick: null, count: 0 };
  const o = options(s); const here = s.rat.at.place; const r = s.rat;
  const tasks = [];
  const add = (tier, id, task) => { if (!tasks.some((x) => x.id === id)) tasks.push({ tier, id, ...task }); };
  const sp = spotInfo(s, here);
  const homeP = homeOk(s) ? home(s).place : null; const atHome = homeP === here && r.at.spot !== 'temp';
  const H = o.here;
  const fullUp = r.food >= 60 && r.water >= 60 && r.health >= 60;
  // the same ordinary thing twice in a row: offer something else
  const lastTwo = s.log.slice(-2);
  const repeated = lastTwo.length === 2 && lastTwo.every((l) => l.ev === 'HERE' && l.choice === lastTwo[0].choice) ? lastTwo[0].choice : null;
  const hereAct = (a) => ({ act: 'do', k: 'here', a, key: `here:${a}` });
  const objOf = { eat: 'obj:food', carry: 'obj:food', drink: 'obj:water', bedding: 'obj:bed', sniff: 'obj:rat', wait: 'obj:rat', rest: 'obj:rat', stash: 'obj:nest', line: 'obj:nest', build: 'obj:nest' };
  const goAct = (p) => ({ act: 'go', id: p, key: `go:${p}` });
  const goTarget = (p) => (exits(s).some((e) => e.to === p) ? `exit:${p}` : p === homeP ? 'act:home' : null);
  const btn = (k) => ({ k });

  /* ---------- 1. urgent */
  if (o.carry?.ok && s.carry) add(1, 'carry', { icon: ICON.urgent, act: { act: 'do', k: 'carry', key: 'carry' }, target: 'act:carry',
    title: T('t.carry'), situation: T('s.carry', { n: s.carry.left ?? 0 }), how: T('h.button', { btn: btn('g.btn.carry') }), reward: T('rw.carry') });
  if (s.trip && o.continue?.ok) add(1, 'continue', { icon: ICON.travel, act: { act: 'do', k: 'continue', key: 'continue' }, target: 'act:continue',
    title: T('t.continue', { place: placeName(s.trip.target) }), situation: T('s.continue', { place: placeName(s.trip.target) }), how: T('h.continue'), reward: T('rw.arrive', { place: placeName(s.trip.target) }) });
  if (o.dawn) {
    const d = o.dawn;
    if (d.homeward.ok) add(1, 'dawn:homeward', { icon: ICON.dawn, act: { act: 'do', k: 'homeward', key: 'homeward' }, target: 'act:homeward', title: T('t.dawnHome'), situation: T('s.dawn', { place: placeName(here) }), how: T('h.button', { btn: btn('act.homeward') }), reward: T('rw.dawnHome') });
    if (d.shelter.ok) add(1, 'dawn:shelter', { icon: ICON.dawn, act: { act: 'do', k: 'shelter', key: 'shelter' }, target: 'act:shelter', title: T('t.dawnShelter'), situation: T('s.dawn', { place: placeName(here) }), how: T('h.button', { btn: btn('act.shelter') }), reward: T('rw.dawnShelter') });
    if (d.cover.ok) add(1, 'dawn:cover', { icon: ICON.dawn, act: { act: 'do', k: 'cover', key: 'cover' }, target: 'act:cover', title: T('t.dawnCover'), situation: T('s.dawn', { place: placeName(here) }), how: T('h.button', { btn: btn('act.cover') }), reward: T('rw.dawnCover') });
  }
  const hungry = r.food < 30; const thirsty = r.water < 30;
  if (!s.trip && !o.dawn) {
    if (hungry && atHome && H.stash.ok) add(1, 'stash', { icon: ICON.eat, act: hereAct('stash'), target: objOf.stash, title: T('t.hungryStash'), situation: T('s.hungryStash', { food: Math.round(r.food) }), how: T('h.nest', { btn: btn('here.a.stash') }), reward: T('rw.food', { n: H.stash.n }) });
    else if (hungry && H.eat.ok && sp.food > 0) add(1, 'eat', { icon: ICON.eat, act: hereAct('eat'), target: objOf.eat, title: T('t.hungryEat', { kind: { k: `kind.${sp.kind}` } }), situation: T('s.hungryHere', { food: Math.round(r.food), n: sp.food, kind: { k: `kind.${sp.kind}` } }), how: T('h.obj', { thing: { k: `kind.${sp.kind}` }, btn: btn('here.a.eat') }), reward: T('rw.food', { n: H.eat.n }) });
    else if (hungry) {
      const p = exits(s).map((e) => e.to).filter((p) => foodAt(s, p) >= 4 && reach(s, p)).sort((a, z) => visited(s, z) - visited(s, a) || foodAt(s, z) - foodAt(s, a))[0];
      if (p) add(1, `food:${p}`, { icon: ICON.eat, act: goAct(p), target: goTarget(p), title: T('t.hungryGo', { place: placeName(p) }), situation: T('s.hungryGo', { food: Math.round(r.food), place: placeName(p) }), how: T('h.exit', { place: placeName(p) }), reward: T('rw.foodThere') });
    }
    if (thirsty && H.drink.ok) add(1, 'drink', { icon: ICON.water, act: hereAct('drink'), target: objOf.drink, title: T('t.thirsty'), situation: T('s.thirsty', { water: Math.round(r.water) }), how: T('h.water', { btn: btn('here.a.drink') }), reward: T('rw.water', { n: H.drink.n }) });
    else if (thirsty) {
      const p = exits(s).map((e) => e.to).filter((p) => PLACES[p].water && reach(s, p))[0];
      if (p) add(1, `water:${p}`, { icon: ICON.water, act: goAct(p), target: goTarget(p), title: T('t.thirstyGo', { place: placeName(p) }), situation: T('s.thirsty', { water: Math.round(r.water) }), how: T('h.exit', { place: placeName(p) }), reward: T('rw.waterThere') });
    }
    if (r.health < 40 && H.rest.ok && (atHome || coveredHere(s))) add(1, 'rest', { icon: ICON.rest, act: hereAct('rest'), target: objOf.rest, title: T('t.hurt'), situation: T('s.hurt', { health: Math.round(r.health) }), how: T('h.rat', { btn: btn('sc.groom') }), reward: T('rw.rest', { n: H.rest.n }) });
    // the water is already in the nest tonight: dry ground before dawn, by whatever way is still open
    if (s.flags.nestWet === s.day && atHome) {
      const d = dryReach(s);
      if (d && d.steps <= 4 - (s.night.used ?? 0)) {
        const pv = preview(s, d.to); const direct = exits(s).some((e) => e.to === d.to);
        const how = direct || !pv.ok ? T('h.exit', { place: placeName(d.to) }) : T('h.goVia', { place: placeName(d.to), via: placeName(pv.legs[0].to), n: pv.steps });
        add(1, `flood:${d.to}`, { icon: ICON.storm, act: goAct(d.to), target: direct ? goTarget(d.to) : 'guide', title: T('t.floodDry', { place: placeName(d.to) }), situation: T('s.floodDry', { n: d.steps }), how, reward: T('rw.floodDry') });
      }
    }
    // food in the mouth, away from the nest: home with it
    if (!atHome && homeP && r.carried > 0 && !dependentLitter(s) && reach(s, homeP)) add(1, 'food:home', { icon: ICON.eat, act: goAct(homeP), target: goTarget(homeP), title: T('t.foodHome'), situation: T('s.pupsHome', { n: r.carried }), how: T('h.home', { btn: btn('act.home') }), reward: T('rw.foodHome') });
    // a storm coming to a low nest that keeps no water out
    const c2 = city(s); const stormSoon = c2.storm(s.day) || c2.storm(s.day + 1) || c2.storm(s.day + 2);
    if (stormSoon && homeP && PLACES[homeP].low && !home(s).floodproof) {
      if (atHome && H.build.ok) add(1, 'storm:build', { icon: ICON.storm, act: hereAct('build'), target: objOf.build, title: T('t.stormBuild'), situation: T('s.storm'), how: T('h.stormBuild', { btn: btn('here.a.build') }), reward: T('rw.stormBuild') });
      const high = exits(s).map((e) => e.to).find((p) => (PLACES[p].high || PLACES[p].nestable) && !PLACES[p].low && reach(s, p));
      if (high) add(1, `storm:${high}`, { icon: ICON.storm, act: goAct(high), target: goTarget(high), title: T('t.stormHigh', { place: placeName(high) }), situation: T('s.storm'), how: T('h.exit', { place: placeName(high) }), reward: T('rw.stormHigh', { place: placeName(high) }) });
    }
    // the night almost over, away from any shelter: head back now
    if (!atHome && homeP && o.chances && !coveredHere(s) && (s.night.used ?? 0) >= 3) {
      const pv = reach(s, homeP);
      if (pv) add(1, 'dawnSoon', { icon: ICON.dawn, act: goAct(homeP), target: goTarget(homeP), title: T('t.dawnSoon'), situation: T('s.dawnSoon', { place: placeName(here) }), how: T('h.home', { btn: btn('act.home') }), reward: T('rw.dawnHome') });
    }
  }
  if (s.trip || o.dawn || s.carry) return finish(tasks, skip);

  /* ---------- 2–4. chances: about to be gone, hand-played moments, other rats and stories */
  const played = (ev) => s.log.some((l) => l.ev === ev && l.mini && !l.mini.auto);
  const lit0 = dependentLitter(s) || s.family.pregnancy;
  for (const ch of o.chances.filter((x) => x.ok)) {
    const kind = chanceKind(ch.id);
    // the first steps of a new player are never the dangerous ones
    if (tutorial && (chanceDef(ch.id)?.tags.includes('risk') || kind === 'rival')) continue;
    const mini = kind === 'pizza' || kind === 'subway';
    // "about to be gone" outranks a game only when it is special (another rat, a scent, a nest, a way somewhere);
    // an ordinary meal that is gone tomorrow does not
    const special = ['visitor', 'rival', 'scent', 'nest', 'travel'].includes(kind);
    const tier = mini && !played(ch.id) ? 3 : special && ch.until <= s.day ? 2 : special ? 4 : 4.5;
    const act = { act: 'chance', id: ch.id, key: `chance:${ch.id}` };
    const where = ch.here ? null : placeName(ch.place);
    const how = ch.here ? T(mini ? `h.${kind}` : 'h.chanceHere', { teaser: { k: `${ch.id}.teaser`, trim: true } })
      : T(mini ? `h.${kind}Go` : 'h.chanceGo', { place: where, when: arriveIn(s, ch) });
    add(tier, `chance:${ch.id}`, {
      icon: ICON[kind] ?? ICON.other, act, target: ch.here ? 'chance' : 'tonight',
      // an ordinary chance is named by what it is ("The grocer's cat is asleep…"), not by its kind
      title: ['food', 'risk', 'other'].includes(kind) ? T('t.teaser', { teaser: { k: `${ch.id}.teaser`, trim: true } }) : T(`t.k.${kind}`), situation: mini ? T(`s.${kind}`) : T('s.chance', { teaser: { k: `${ch.id}.teaser`, trim: true }, place: placeName(ch.place), last: T(ch.until <= s.day ? 'last.tonight' : 'last.two') }),
      how, reward: mini ? T(`rw.${kind}`) : chanceReward(ch.id), fresh: !s.seen.includes(ch.id),
    });
  }
  // a hand-played moment never played by hand, at a place you know further away: go there (it is waiting)
  for (const [id, kind] of [['N_SLICE', 'pizza'], ['N_TRACKS', 'subway']]) {
    // only while it has never been shown: then it is sure to be there (the second time is up to chance)
    if (tasks.some((x) => x.id === `chance:${id}`) || s.seen.includes(id) || ageOf(s) < AGE.independent || s.carry || lit0) continue;
    const best = Object.keys(MINI_SPOTS[id]).filter((p) => p !== here && s.mem[p] && !chanceDef(id).unless?.(s, p))
      .map((p) => ({ p, pv: preview(s, p) })).filter((x) => x.pv.ok).sort((a, z) => a.pv.nights - z.pv.nights || a.pv.steps - z.pv.steps)[0];
    if (!best) continue;
    const when = best.pv.nights <= 1 ? T('when.tonight') : T('when.nights', { n: best.pv.nights });
    add(3.5, `fun:${id}`, { icon: ICON[kind], act: goAct(best.p), target: goTarget(best.p), title: T(`t.fun.${kind}`, { place: placeName(best.p) }),
      situation: T(`s.fun.${kind}`, { place: placeName(best.p), sign: MINI_SPOTS[id][best.p].sign }), how: T('h.fun', { place: placeName(best.p), when }), reward: T(`rw.${kind}Here`) });
  }
  // build the nest by hand, if never built (or pups are coming)
  if (atHome && H.build.ok) {
    const never = !s.log.some((l) => l.ev === 'H_NEST' && l.mini && !l.mini.auto);
    add(never ? 3 : 5, 'build', { icon: ICON.nest, act: hereAct('build'), target: objOf.build, title: T('t.build'), situation: T(s.family.pregnancy || dependentLitter(s) ? 's.buildPups' : 's.build'), how: T('h.build', { btn: btn('here.a.build') }), reward: T('rw.build') });
  }
  // a mate: grown up and other rats about
  if (o.mate?.ok && !s.family.pregnancy && !dependentLitter(s) && isMature(s)) add(4, 'mate', { icon: ICON.scent, act: { act: 'do', k: 'mate', key: 'mate' }, target: 'obj:rat', title: T('t.mate'), situation: T('s.mate'), how: T('h.rat', { btn: btn('act.mateFind') }), reward: T(r.sex === 'female' ? 'rw.mateF' : 'rw.mateM') });

  /* ---------- 5. this stage of life */
  const lit = dependentLitter(s);
  if (lit && r.sex === 'female') {
    if (!atHome && H.carry.ok && sp.food > 0) add(5, 'pups:carry', { icon: ICON.family, act: hereAct('carry'), target: objOf.carry, title: T('t.pupsFood'), situation: T('s.pups', { n: lit.alive }), how: T('h.obj', { thing: { k: `kind.${sp.kind}` }, btn: btn('here.a.carry') }), reward: T('rw.pupsFood') });
    else if (!atHome && r.carried > 0 && homeP && reach(s, homeP)) add(5, 'pups:home', { icon: ICON.family, act: goAct(homeP), target: goTarget(homeP), title: T('t.pupsHome'), situation: T('s.pupsHome', { n: r.carried }), how: T('h.home', { btn: btn('act.home') }), reward: T('rw.pupsFood') });
    else if (atHome && home(s).cache < 15) {
      const p = exits(s).map((e) => e.to).filter((p) => foodAt(s, p) >= 4 && reach(s, p))[0];
      if (p) add(5, `pups:${p}`, { icon: ICON.family, act: goAct(p), target: goTarget(p), title: T('t.pupsGo', { place: placeName(p) }), situation: T('s.pups', { n: lit.alive }), how: T('h.exit', { place: placeName(p) }), reward: T('rw.pupsFood') });
    }
  }
  if (s.flags.firstBite == null && stageOf(s) !== 'newborn' && stageOf(s) !== 'nestling' && H.eat.ok && sp.food > 0) add(5, 'firstFood', { icon: ICON.eat, act: hereAct('eat'), target: objOf.eat, title: T('t.firstFood'), situation: T('s.firstFood', { kind: { k: `kind.${sp.kind}` } }), how: T('h.obj', { thing: { k: `kind.${sp.kind}` }, btn: btn('here.a.eat') }), reward: T('rw.firstFood') });
  if (!homeP && ageOf(s) >= AGE.independent) {
    if (o.settle?.ok) add(5, 'settle', { icon: ICON.home, act: { act: 'do', k: 'settle', key: 'settle' }, target: 'act:settle', title: T('t.settle', { place: placeName(here) }), situation: T('s.noHome'), how: T('h.button', { btn: btn('act.settle') }), reward: T('rw.settle') });
    else if (o.search?.ok) add(5, 'search', { icon: ICON.home, act: { act: 'do', k: 'search', key: 'search' }, target: 'act:search', title: T('t.search', { place: placeName(here) }), situation: T('s.noHome'), how: T('h.button', { btn: btn('act.search') }), reward: T('rw.search') });
    else {
      const p = exits(s).map((e) => e.to).find((p) => PLACES[p].nestable && reach(s, p));
      if (p) add(5, `nest:${p}`, { icon: ICON.home, act: goAct(p), target: goTarget(p), title: T('t.nestGo', { place: placeName(p) }), situation: T('s.noHome'), how: T('h.exit', { place: placeName(p) }), reward: T('rw.nestGo') });
    }
  }

  /* ---------- 6. places never seen, and what is still hidden here */
  if (!hungry && !thirsty) {
    const fresh = exits(s).filter((e) => !visited(s, e.to)).map((e) => ({ ...e, pv: reach(s, e.to) })).filter((e) => e.pv)
      .sort((a, z) => (PLACES[z.to].hood !== PLACES[here].hood) - (PLACES[a.to].hood !== PLACES[here].hood) || a.pv.steps - z.pv.steps);
    for (const e of fresh.slice(0, 2)) {
      const Q = PLACES[e.to];
      const has = [MINI_SPOTS.N_SLICE[e.to] && !played('N_SLICE') && 'pizza', MINI_SPOTS.N_TRACKS[e.to] && !played('N_TRACKS') && 'subway',
        foodAt(s, e.to) >= 4 && 'food', Q.water && 'water', (Q.shelter || Q.nestable) && 'shelter', Q.colony && 'rats'].filter(Boolean);
      add(6, `explore:${e.to}`, { icon: ICON.explore, act: goAct(e.to), target: `exit:${e.to}`, title: T('t.explore', { place: placeName(e.to) }), situation: T(Q.hood !== PLACES[here].hood ? 's.exploreHood' : 's.explore', { place: placeName(e.to), hood: { k: `hood.${Q.hood}` } }), how: T('h.exit', { place: placeName(e.to) }), reward: T('rw.explore', { list: { list: has.map((x) => ({ k: `g.has.${x}` })) }, n: e.pv.steps }) });
    }
    if (H.sniff.ok && H.sniff.find) add(6, 'sniff', { icon: ICON.sniff, act: hereAct('sniff'), target: objOf.sniff, title: T('t.sniff', { place: placeName(here) }), situation: T('s.sniff', { place: placeName(here) }), how: T('h.rat', { btn: btn('here.a.sniff') }), reward: T(`rw.find.${findKind(H.sniff.find)}`) });
  }

  /* ---------- 7. ordinary: only when it is needed, never the same thing three times */
  const ordinary = (a, task) => { if (a !== repeated) add(7, a, task); };
  if (!fullUp || tasks.length === 0) {
    if (r.food < 70 && H.eat.ok && sp.food > 0 && !atHome) ordinary('eat', { icon: ICON.eat, act: hereAct('eat'), target: objOf.eat, title: T('t.eat', { kind: { k: `kind.${sp.kind}` } }), situation: T('s.eat', { food: Math.round(r.food), n: sp.food, kind: { k: `kind.${sp.kind}` } }), how: T('h.obj', { thing: { k: `kind.${sp.kind}` }, btn: btn('here.a.eat') }), reward: T('rw.food', { n: H.eat.n }) });
    if (r.water < 70 && H.drink.ok) ordinary('drink', { icon: ICON.water, act: hereAct('drink'), target: objOf.drink, title: T('t.drink'), situation: T('s.thirsty', { water: Math.round(r.water) }), how: T('h.water', { btn: btn('here.a.drink') }), reward: T('rw.water', { n: H.drink.n }) });
    if (r.energy < 50 && H.rest.ok) ordinary('rest', { icon: ICON.rest, act: hereAct('rest'), target: objOf.rest, title: T('t.rest'), situation: T('s.tired', { energy: Math.round(r.energy) }), how: T('h.rat', { btn: btn('sc.groom') }), reward: T('rw.rest', { n: H.rest.n }) });
  }
  if (o.skip.ok) add(7, 'skip', { icon: ICON.skip, act: { act: 'do', k: 'skip', key: 'skip' }, target: 'act:skip', title: T('t.skip'), situation: T('s.skip'), how: T('h.button', { btn: btn('act.skip') }), reward: T('rw.skip') });
  else if (homeP && !atHome && reach(s, homeP)) add(7, 'home', { icon: ICON.home, act: goAct(homeP), target: goTarget(homeP), title: T('t.home'), situation: T('s.home', { place: placeName(homeP) }), how: T('h.home', { btn: btn('act.home') }), reward: T('rw.home') });
  if (!tasks.length) add(7, 'pass', { icon: ICON.rest, act: { act: 'do', k: 'pass', key: 'pass' }, target: 'act:pass', title: T('t.pass'), situation: T('s.pass'), how: T('h.button', { btn: btn('act.pass') }), reward: T('rw.pass') });
  return finish(tasks, skip);
}
function findKind(id) {
  if (['gap', 'sideGap', 'stepsWay', 'seam', 'light', 'ways'].includes(id)) return 'way';
  if (['water', 'drip', 'pipe', 'puddle'].includes(id)) return 'water';
  if (['cover', 'hole', 'crate', 'pallet', 'hedge', 'shed'].includes(id)) return 'cover';
  if (['sched', 'schedule', 'bins', 'lid'].includes(id)) return 'sched';
  return 'thing';
}
function finish(tasks, skip) {
  tasks.sort((a, z) => a.tier - z.tier);
  const n = tasks.length;
  return { list: tasks, pick: n ? tasks[((skip % n) + n) % n] : null, count: n };
}

/* ------------------------------------------------------------------ the life's goals */
const INDEP = 'indep'; const ADULT = 'adult';
const MILESTONES = [
  { id: 'leave', done: (s) => s.flags.mapOn != null, open: () => true },
  { id: 'food', done: (s) => s.flags.firstBite != null, open: (s) => ageOf(s) >= AGE.eyes },
  { id: 'home', lock: INDEP, done: (s) => s.flags.settledOwn != null || Object.values(s.homes).some((h) => h.kind !== 'birth' && h.state === 'ok'), open: (s) => ageOf(s) >= AGE.independent },
  { id: 'friend', lock: INDEP, done: (s) => s.companions.some((c) => ['colony', 'neighbour'].includes(c.kind)) || !!s.story?.white?.ally, open: (s) => ageOf(s) >= AGE.independent },
  { id: 'boro', lock: INDEP, done: (s) => Object.keys(s.boros ?? {}).length > 1, open: (s) => ageOf(s) >= AGE.independent },
  { id: 'mini', lock: INDEP, done: (s) => s.log.some((l) => l.mini && !l.mini.auto), open: (s) => ageOf(s) >= AGE.independent },
  { id: 'mate', lock: ADULT, done: (s) => (s.family.matings?.length ?? 0) > 0 || !!s.family.pregnancy || s.family.litters.some((l) => l.kin === 'own') || s.companions.some((c) => c.kind === 'mate'), open: (s) => isMature(s) },
  { id: 'pups', lock: ADULT, done: (s) => s.family.litters.some((l) => l.kin === 'own' && (l.independent ?? 0) > 0), open: (s) => isMature(s) },
  { id: 'winter', lock: INDEP, done: (s) => s.flags.firstWinterDone != null, open: (s) => ageOf(s) >= AGE.independent },
  { id: 'old', lock: ADULT, done: (s) => stageOf(s) === 'old', open: (s) => isMature(s) },
];
export function goals(s) {
  let current = false;
  return MILESTONES.map((m) => {
    if (m.done(s)) return { id: m.id, state: 'done' };
    if (m.open(s) && !current) { current = true; return { id: m.id, state: 'now' }; }
    return m.open(s) ? { id: m.id, state: 'next' } : { id: m.id, state: 'locked', lock: m.lock ?? INDEP };
  });
}
