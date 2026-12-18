/**
 * events.js — Every moment a rat can live through, one card each.
 *
 * An event has:
 *   when(ctx)        entry conditions: age, body, the actual place, the date's weather,
 *                    things that really exist there (a lock, a trap), and past experience
 *   open(ctx)        where it happens and what the card shows (scene layers, sound, one line)
 *   choices[]        2–3 short verbs; `when` hides a choice the rat could not know or do
 *   run(ctx, roll)   what really happens: body changes, memory, home, family, log
 *
 * Text lives next to the rule that uses it (`text: { key: [English, 中文] }`), so a card
 * can never say something the rule did not do. ctx.roll(tag) depends only on the seed,
 * the date, the event and the tag — never on how many cards were seen before.
 *
 * Categories follow the brief: A food/water/shelter, B weather/city/people,
 * C predators/accidents/body, D group/family/moving/time. S = life milestones.
 */
import {
  AGE, ageOf, stageOf, stageAtLeast, isDependent, isMature, city, season, placeOf, hood, body, injure, mobility,
  activeInjury, know, fam, knowsExit, learnExit, learn, learned, home, homeOk, atHome, settle, newHome, trail, moveTo,
  hasCompanions, companionsNear, addCompanion, loseCompanions, dependentLitter, knownRoutes, routeStatus, findPath,
  nightlySupply, PLACES, ROUTE_BY_ID, seasonal, clamp, condition, note, award,
} from './lib.js';
import { has, routesFrom, HOODS, LIVING } from './data/places.js';
import { SCENARIOS } from './world.js';
import { walkLeg, finishCarry, rideTo, SLOTS, pathTo } from './engine.js';
import { defineChances, CHANCE_IDS, MINI_SPOTS } from './chances.js';
import { dropFood } from './spots.js';

export const TEXT = {};
export const EVENTS = {};
const ev = (def) => {
  for (const [k, v] of Object.entries(def.text ?? {})) TEXT[`${def.id}.${k}`] = { en: v[0], zh: v[1] };
  def.choices = def.choices ?? [{ id: 'continue', label: 'continue' }];
  EVENTS[def.id] = def;
};
const O = (k, extra = {}) => ({ k, ...extra });
const nestPlaces = (s, hd) => Object.keys(PLACES).filter((p) => PLACES[p].nestable && PLACES[p].hood === hd);
const knownWater = (s) => Object.keys(s.mem).filter((p) => s.mem[p].fam >= 1 && PLACES[p].water && ['drip', 'pipe'].includes(PLACES[p].water.kind) && PLACES[p].hood === hood(s));
const foodPlacesNear = (s) => knownRoutes(s).map((x) => x.to).filter((p) => seasonal(PLACES[p].food, season(s)) >= 4);
const isWarmSeason = (s) => ['spring', 'summer'].includes(season(s));
const cache = (s) => home(s)?.cache ?? 0;

/* ===================================================================== S — milestones */

ev({
  id: 'S_BIRTH', cat: 'S', kind: 'story', once: true,
  text: {
    nestle: ['Nestle closer', '往里拱'], edge: ['Feel for the nest edge', '摸摸窝的边'],
    r_nestle: ['Your littermates are warm against your side. You push in deeper.', '兄弟姐妹暖暖地贴在你身边。你往里拱得更深。'],
    r_edge: ['Paper, then cold brick, then a thin draft: somewhere low by the drain, the nest has a second gap.', '先是纸，再是冰凉的砖，然后是一丝冷风：窝底靠排水口的地方，还有第二道缝。'],
    why_edge: ['A newborn cannot see, but it can remember a draft. That gap will still be there when you can walk.', '新生的小鼠看不见，但记得住一丝风。等你能走路时，那道缝还在。'],
    lm_shop_f: ['Born beneath a shop in Chinatown: a daughter, one of {n}.', '你出生在唐人街一家小店的地板下，是这窝 {n} 只里的一只小母鼠。'],
    lm_shop_m: ['Born beneath a shop in Chinatown: a son, one of {n}.', '你出生在唐人街一家小店的地板下，是这窝 {n} 只里的一只小公鼠。'],
    bk_high_f: ['Born in a dry gap above the DUMBO streets, under the bridge\'s roar: a daughter, one of {n}.', '你出生在 DUMBO 街道上方一道干燥的缝隙里，头顶是大桥的轰鸣，是这窝 {n} 只里的一只小母鼠。'],
    bk_high_m: ['Born in a dry gap above the DUMBO streets, under the bridge\'s roar: a son, one of {n}.', '你出生在 DUMBO 街道上方一道干燥的缝隙里，头顶是大桥的轰鸣，是这窝 {n} 只里的一只小公鼠。'],
    q_nest_f: ['Born behind a quiet wall in Long Island City, where the trains go by: a daughter, one of {n}.', '你出生在长岛市一堵安静的墙后面，旁边列车不停驶过，是这窝 {n} 只里的一只小母鼠。'],
    q_nest_m: ['Born behind a quiet wall in Long Island City, where the trains go by: a son, one of {n}.', '你出生在长岛市一堵安静的墙后面，旁边列车不停驶过，是这窝 {n} 只里的一只小公鼠。'],
    bx_nest_f: ['Born beside a warm boiler in Mott Haven: a daughter, one of {n}.', '你出生在莫特黑文一台暖烘烘的锅炉旁，是这窝 {n} 只里的一只小母鼠。'],
    bx_nest_m: ['Born beside a warm boiler in Mott Haven: a son, one of {n}.', '你出生在莫特黑文一台暖烘烘的锅炉旁，是这窝 {n} 只里的一只小公鼠。'],
    sg_nest_f: ['Born in a garage up the hill from the St. George ferry: a daughter, one of {n}.', '你出生在圣乔治渡轮码头上坡的一间车库里，是这窝 {n} 只里的一只小母鼠。'],
    sg_nest_m: ['Born in a garage up the hill from the St. George ferry: a son, one of {n}.', '你出生在圣乔治渡轮码头上坡的一间车库里，是这窝 {n} 只里的一只小公鼠。'],
  },
  when: (x) => ageOf(x.s) === 0,
  open: (x) => ({ time: 'night', line: `${x.s.birth.place}_${x.s.rat.sex === 'female' ? 'f' : 'm'}`, p: { n: x.s.birth.litter }, art: { layers: { mother: true, siblings: Math.min(x.s.birth.litter - 1, 6) }, pose: 'curl' }, sound: x.s.firstSense, extra: ['squeak'] }),
  choices: [
    { id: 'nestle', label: 'nestle', run: (x) => { body(x.s, { health: 3, energy: 5 }); x.s.flags.pupStart = 'nestle'; return O('r_nestle', { art: { layers: { mother: true, siblings: Math.min(x.s.birth.litter - 1, 8) } }, pose: 'curl', calm: true }); } },
    { id: 'edge', label: 'edge', run: (x) => {
      // a blind pup's nose at the edge of the nest: paper, brick, a draft from the gap by the drain
      x.s.flags.pupStart = 'edge'; learnExit(x.s, x.s.birth.place, 'gap');
      if (x.s.birth.place === 'lm_shop') { x.s.spots ??= {}; (x.s.spots.lm_shop ??= { found: [] }).found.push('gap'); }
      return O('r_edge', { art: { layers: { mother: true, siblings: Math.min(x.s.birth.litter - 1, 8) } }, pose: 'sniff', calm: true, why: ['why_edge'] });
    } },
  ],
});

ev({
  id: 'S_SHUTTER', cat: 'S', kind: 'story', once: true,
  text: {
    line: ['Every morning at six, the shutter rolls up above you.', '每天早上六点，头顶的卷帘门哗啦升起。'],
  },
  when: (x) => x.s.birth.place === 'lm_shop' && ageOf(x.s) >= 6 && x.c.shopOpen(x.day),
  open: () => ({ time: 'dawn', line: 'line', art: { layers: { mother: true, siblings: 4, shutter: 'rising', lightBeam: true }, pose: 'curl' }, sound: 'shutter' }),
  choices: [{ id: 'continue', label: 'continue', run: (x) => { learn(x.s, 'shopSchedule'); return O(null, { calm: true }); } }],
});

ev({
  id: 'S_CUE', cat: 'S', kind: 'story', once: true,
  text: {
    line: ['You\'re still too small to stay warm alone.', '你还太小，自己暖不了身子。'],
    crowded: ['Too many bodies, not enough warmth. You\'re still too small to stay warm alone.', '窝里挤满了兄弟姐妹，暖意却不够。你还太小，自己暖不了身子。'],
  },
  when: (x) => ageOf(x.s) >= 3 && ageOf(x.s) < AGE.eyes,
  open: (x) => ({ time: 'night', line: x.s.birth.crowded ? 'crowded' : 'line', art: { layers: { siblings: 5 }, pose: 'shiver' }, cue: 'cold', sound: 'wind' }),
  choices: [{ id: 'continue', label: 'continue', run: () => O(null, { calm: true }) }],
});

/* ------------------------------------------------------------------ D01 */
ev({
  id: 'D01', cat: 'D', kind: 'story', once: true,
  text: {
    line: ['Your mother slips outside as the last footsteps fade.', '最后的脚步声远去，妈妈悄悄溜出了窝。'],
    follow: ['Follow to the opening', '跟她到洞口'],
    stay: ['Stay in the nest', '留在窝里取暖'],
    r_follow: ['At the entrance, the street smells of rain and frying oil.', '在洞口，街上飘来雨水和油烟的味道。'],
    r_stay: ['You press into the pile of your brothers and sisters.', '你钻进兄弟姐妹挤成的那一团里。'],
  },
  when: (x) => ageOf(x.s) >= AGE.eyes && ageOf(x.s) < AGE.wean && x.s.mother.present,
  open: () => ({ time: 'night', line: 'line', art: { layers: { mother: 'leaving', siblings: 5, entranceLight: true }, pose: 'peek' }, sound: 'steps' }),
  choices: [
    { id: 'follow', label: 'follow', run: (x) => {
      learnExit(x.s, x.s.birth.place, 'entrance'); know(x.s, x.s.birth.place, 1); learn(x.s, 'followedMother');
      return O('r_follow', { art: { scene: PLACES[x.s.birth.place].outside ?? PLACES[x.s.birth.place].scene, layers: { mother: 'ahead', entranceLight: true }, pose: 'peek', spot: 'entrance' }, sound: 'steps', calm: true });
    } },
    { id: 'stay', label: 'stay', run: (x) => { body(x.s, { health: 4, energy: 6 }); learn(x.s, 'littermates'); return O('r_stay', { art: { layers: { siblings: 6 }, pose: 'curl' }, sound: 'squeak', calm: true }); } },
  ],
});

/* ===================================================================== A — food, water, shelter */

ev({
  id: 'A01', cat: 'A', kind: 'local', cool: 70, first: ['lm'],
  text: {
    line: ['The rice is close, and the wall leads uphill.', '米饭就在眼前，墙一直通向高处。'],
    grab: ['Eat the rice', '抓起米饭'],
    wall: ['Follow the wall', '沿着墙走'],
    r_first: ['For the first time, you\'ve found dinner on your own.', '第一次，你自己找到了晚饭。'],
    r_grab: ['You eat fast, cheeks full, and you\'re gone.', '你狼吞虎咽，塞满腮帮子，转身就跑。'],
    r_kicked: ['A shoe skids past. You bolt, still chewing.', '一只鞋擦身而过，你嘴里还嚼着就逃了。'],
    r_wall_steps: ['You go hungry, but the red steps lead to dry ground.', '你饿着肚子，但红砖台阶通向了干燥的地方。'],
    r_wall: ['You go hungry, but you learn where this wall leads.', '你饿着肚子，却摸清了这堵墙通向哪里。'],
    why_steps: ['You found the chipped red step and the dry ground above the drain.', '你发现了缺角的红砖台阶，和排水口上方的干地。'],
    why_meal: ['A meal fills you tonight. It won\'t carry you into summer.', '这一顿让你今晚吃饱，却撑不到夏天。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && (x.atBase || x.s.flags.firstFoodDue) && x.hood === 'lm' && (x.s.flags.firstFoodDue || !learned(x.s, 'redSteps') || x.roll('again') < 0.5),
  where: () => 'lm_alley',
  weight: () => 2,
  open: (x) => ({ time: 'dusk', line: 'line', art: { layers: { rice: true, takeout: 'spilled', shoes: 'near' }, pose: 'sniff' }, sound: 'rice' }),
  choices: [
    { id: 'grab', label: 'grab', energy: 2, run: (x) => {
      const first = !x.s.flags.firstBite;
      body(x.s, { food: 30, water: 4 });
      x.s.counts.meals += 1; x.s.flags.firstBite = x.s.flags.firstBite ?? x.day;
      know(x.s, x.place, 1);
      if (x.roll('kick') < 0.08 / mobility(x.s)) { injure(x.s, 'bruise', 6, 'people'); return O('r_kicked', { art: { layers: { rice: true, shoes: 'step' }, pose: 'run' }, sound: 'chew', ach: first ? ['first_bite'] : [] }); }
      return O(first ? 'r_first' : 'r_grab', { art: { layers: { rice: 'few', shoes: 'far' }, pose: 'eat' }, sound: 'chew', ach: first ? ['first_bite'] : [], why: ['why_meal'], calm: true });
    } },
    { id: 'wall', label: 'wall', energy: 4, run: (x) => {
      body(x.s, { food: -5 });
      if (x.hood === 'lm') {
        learn(x.s, 'redSteps'); learnExit(x.s, 'lm_steps', 'dry'); know(x.s, 'lm_steps', 1.5);
        return O('r_wall_steps', { art: { scene: 'steps', layers: { chipped: true, drip: true }, pose: 'sniff' }, sound: 'drip', why: ['why_steps'], key: true });
      }
      const next = foodPlacesNear(x.s).find((p) => fam(x.s, p) < 1) ?? x.place;
      know(x.s, next, 1);
      return O('r_wall', { art: { layers: { wall: true }, pose: 'sniff' }, sound: 'steps' });
    } },
  ],
});

/* ---- the two-nights start (brief §2): the same rat, the same rice, the same brick, two nights */
ev({
  id: 'TN1', cat: 'A', kind: 'scripted',
  text: {
    line: ['A grain of rice by the back door. Above it, a brick with a corner gone. Two stretches of dark are left.', '后门边有一口米。上面墙上，有块砖缺了个角。离天亮还剩两段时间。'],
    carry: ['Carry the rice home', '把米叼回窝'],
    wall: ['Check the gap by the chipped brick', '沿墙去看缺角砖旁的高口'],
    r_carry: ['The rice is in your mouth. Now it has to get home.', '米叼在嘴里了。现在得把它带回窝。'],
    r_wall: ['Behind the chipped brick a dry gap runs up the wall to the red steps, and down the other side to your nest.', '缺角砖后面有道干的缝，顺着墙通到红台阶，另一头下到你的窝。'],
    why_carry: ['Food in the nest is food for a night you cannot go out.', '窝里的粮，是留给出不了门的那一晚的。'],
    why_wall: ['Your map now has a way that stays above the water.', '你的地图上多了一条不会被水淹的路。'],
  },
  when: () => false,
  open: () => ({ time: 'night', line: 'line', art: { scene: 'alley', layers: { rice: 'few', chipped: true, takeout: 'spilled' } }, pose: 'sniff', sound: 'rice' }),
  choices: [
    { id: 'carry', label: 'carry', energy: 1, run: (x) => {
      x.s.rat.carried += 18; x.s.rat.carriedFrom = x.place;
      return O('r_carry', { slots: 1, art: { layers: { rice: false } }, pose: 'carryfood', why: ['why_carry'], key: true, calm: true });
    } },
    { id: 'wall', label: 'wall', energy: 3, run: (x) => {
      learn(x.s, 'redSteps'); learnExit(x.s, 'lm_steps', 'dry'); know(x.s, 'lm_steps', 1);
      moveTo(x.s, 'lm_steps', 'out');
      return O('r_wall', { slots: 1, art: { scene: 'steps', layers: { chipped: true, water: 0 } }, pose: 'sniff', why: ['why_wall'], key: true, sound: 'drip' });
    } },
  ],
});
/** Own food carried home and put away: the nest shows it, then the night goes on. */
ev({
  id: 'A_STASH', cat: 'A', kind: 'scripted',
  text: {
    line: ['You push the food to the back of the nest. Tonight it is a mouthful. On a night you cannot go out, it is dinner.', '你把吃的推到窝的最里面。今晚它只是一口；出不了门的那一晚，它就是晚饭。'],
  },
  when: () => false,
  open: (x) => ({ time: 'dawn', line: 'line', art: { scene: 'nest', layers: { cache: Math.min(3, Math.max(1, Math.ceil((homeOk(x.s) ? home(x.s).cache : 0) / 15))) } }, pose: 'stand', sound: 'drop' }),
  choices: [{ id: 'ok', label: 'continue', run: () => ({ k: null }) }],
});

/**
 * A storm at a low nest, at dusk, with the rat at home: the water comes in at the nest mouth.
 * Getting out is a real walk on the map — the slots it takes, the ways still open — to dry ground.
 */
export function dryReach(s) {
  const here = placeOf(s); let best = null;
  for (const p of Object.keys(PLACES)) {
    if (p === here || !PLACES[p].high || PLACES[p].hood !== PLACES[here].hood) continue;
    const legs = pathTo(s, here, p, { avoidClosed: true });
    if (!legs) continue;
    const steps = legs.reduce((a, l) => a + l.route.steps, 0);
    if (steps > SLOTS) continue;
    if (!best || steps < best.steps) best = { to: p, steps, high: legs.some((l) => l.route.needs && learned(s, l.route.needs)) };
  }
  return best;
}
ev({
  id: 'B06N', cat: 'B', kind: 'urgent',
  text: {
    line: ['Rain all day. Now water is coming in at the nest mouth, and the low way to the alley is already under.', '下了一整天雨。现在水从窝口漫进来，通往后巷的低路已经淹了。'],
    high: ['Take the high way you found', '走你认得的那条高路'],
    eat: ['Eat your stash first', '先把存粮吃了'],
    ground: ['Go the long way round on the street', '从地面绕远路走'],
    stay: ['Stay in the nest', '待在窝里'],
    r_high: ['You go up through the gap. The water stays below you.', '你钻进墙缝往上爬，水留在了脚下。'],
    r_eat: ['You eat what you saved. The water is at your feet now.', '你吃掉了存下的粮。水已经漫到脚边。'],
    r_ground: ['The short way is under water. You go the long way round.', '近路淹了，你绕远路走。'],
    r_stay: ['You curl up as high as the nest goes. The water keeps coming.', '你缩到窝里最高的地方。水还在往里灌。'],
    why_stay: ['A nest that floods is cold and wet till morning, and the stash goes soft.', '进了水的窝一直湿冷到天亮，存粮也会泡烂。'],
  },
  when: (x) => x.c.storm(x.day) && !x.s.flags[`B06_${x.day}`] && !isDependent(x.s) && stageAtLeast(x.s, 'weanling') && !x.s.travel && !x.s.trip && !x.s.carry
    && !dependentLitter(x.s) && homeOk(x.s) && placeOf(x.s) === home(x.s).place && PLACES[home(x.s).place].low
    && (x.s.night?.used ?? 0) === 0 && dryReach(x.s) != null,
  where: (x) => placeOf(x.s),
  open: (x) => {
    x.s.flags[`B06_${x.day}`] = 1; x.s.flags.nestWet = x.day; x.s.counts.floods += 1; x.s.flags.lastWet = x.day;
    const cache = homeOk(x.s) ? home(x.s).cache : 0;
    return { time: 'dusk', line: 'line', art: { scene: 'nest', layers: { water: 2, rain: true, exitLight: true, cache: cache > 0 ? Math.min(3, Math.ceil(cache / 15)) : 0, chipped: learned(x.s, 'redSteps') } }, pose: 'stand', sound: 'flood', ambient: 'storm' };
  },
  choices: [
    { id: 'high', label: 'high', energy: 3, when: (x) => dryReach(x.s)?.high, run: (x) => {
      const d = dryReach(x.s);
      return O('r_high', { go: d.to, art: { scene: 'steps', layers: { chipped: true, water: 2, rain: true } }, pose: 'run', sound: 'drip', key: true });
    } },
    { id: 'eat', label: 'eat', energy: 0, when: (x) => homeOk(x.s) && home(x.s).cache > 0, run: (x) => {
      const h = home(x.s); const k = Math.min(h.cache, 40); h.cache -= k;
      body(x.s, { food: k }); x.s.counts.meals += 1;
      return O('r_eat', { slots: 1, art: { layers: { water: 2, rain: true, cache: 0 } }, pose: 'eat', calm: true });
    } },
    { id: 'ground', label: 'ground', energy: 6, when: (x) => !dryReach(x.s)?.high, run: (x) => {
      const d = dryReach(x.s);
      return O('r_ground', { go: d.to, art: { scene: 'park', layers: { rain: true } }, pose: 'run', sound: 'steps' });
    } },
    { id: 'stay', label: 'stay', energy: 0, run: () => O('r_stay', { slots: SLOTS, art: { layers: { water: 2, rain: true } }, pose: 'shiver', why: ['why_stay'], sound: 'flood' }) },
  ],
});

ev({
  id: 'A02', cat: 'A', kind: 'local', cool: 45,
  text: {
    line: ['A shutter rattles down. The kitchen lights go out one by one.', '卷帘门哗啦落下，后厨的灯一盏盏熄了。'],
    line_known: ['You know this sound: the shutter, then the bags.', '你认得这个声音：先是卷帘门，然后是垃圾袋。'],
    wait: ['Wait for the staff to leave', '等店员离开'],
    next: ['Try the next place', '先去下一家'],
    r_ok_first: ['The bags come out warm. For the first time, you\'ve found dinner on your own.', '垃圾袋还温着。第一次，你自己找到了晚饭。'],
    r_ok: ['Bags out, door shut. Dinner is where the sound said.', '袋子扔出来，门关上。晚饭就在声音说的地方。'],
    r_regular: ['You were already waiting when the door opened.', '门开的时候，你早已等在那里。'],
    r_empty: ['The truck came early. The bags are gone.', '垃圾车来早了，袋子都没了。'],
    r_next: ['Two doors down, a smaller meal and a longer walk.', '隔两家店，饭少些，路远些。'],
    r_next_first: ['Two doors down, a smaller meal. Still, the first one you found yourself.', '隔两家店，饭少些。可这是你第一次自己找到的饭。'],
    why_sched: ['You have learned this kitchen\'s closing time.', '你记住了这家后厨的打烊时间。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && x.hood === 'lm' && (x.atBase || x.s.flags.firstFoodDue) && !x.c.binLocked('lm_alley', x.day),
  where: () => 'lm_alley',
  weight: (x) => (x.s.mem[x.where]?.sched ? 2 : 1),
  open: (x) => ({ time: 'night', line: x.s.mem[x.where]?.sched ? 'line_known' : 'line', art: { scene: 'alley', layers: { shutter: 'down', bins: 'open', doorLight: true }, pose: 'peek' }, sound: 'shutter' }),
  choices: [
    { id: 'wait', label: 'wait', energy: 2, run: (x) => {
      const knew = !!x.s.mem[x.place]?.sched;
      const first = !x.s.flags.firstBite;
      const p = x.c.earlyPickup(x.place, x.day) ? 0.25 : 0.82;
      know(x.s, x.place, 1); x.s.mem[x.place].sched = true;
      if (x.roll('bags') < p) {
        body(x.s, { food: 30, water: 5 }); x.s.counts.meals += 1; x.s.flags.firstBite = x.s.flags.firstBite ?? x.day;
        const ach = [first && 'first_bite', knew && 'after_closing'].filter(Boolean);
        return O(first ? 'r_ok_first' : knew ? 'r_regular' : 'r_ok', { art: { scene: 'alley', layers: { shutter: 'down', bags: true, doorLight: false }, pose: 'eat' }, sound: 'chew', ach, why: ['why_sched'], calm: true });
      }
      body(x.s, { food: -3 });
      return O('r_empty', { art: { scene: 'alley', layers: { shutter: 'down', bins: 'empty' }, pose: 'sniff' }, sound: 'truck', why: ['why_sched'] });
    } },
    { id: 'next', label: 'next', energy: 6, run: (x) => {
      body(x.s, { food: 12 }); const n = foodPlacesNear(x.s).find((p) => p !== x.place) ?? x.place; know(x.s, n, 1);
      const first = !x.s.flags.firstBite; x.s.flags.firstBite = x.s.flags.firstBite ?? x.day; x.s.counts.meals += 1;
      return O(first ? 'r_next_first' : 'r_next', { art: { scene: 'street', layers: { bags: true }, pose: 'eat' }, sound: 'chew', ach: first ? ['first_bite'] : [], calm: true });
    } },
  ],
});

ev({
  id: 'A03', cat: 'A', kind: 'urgent',
  text: {
    lock: ['The shutter rattles as always. The lid is locked now.', '卷帘门照常响起，桶盖却上了锁。'],
    early: ['The truck came early. The curb is already bare.', '垃圾车提前来了，路边已经空了。'],
    closed: ['Paper covers the restaurant window. No smell tonight.', '餐馆的窗贴上了纸。今晚闻不到饭香。'],
    wait: ['Check under the door', '守在后门'],
    find: ['Find another source', '另找食物'],
    r_scraps: ['A cook tosses scraps by the door. You were ready.', '厨师把剩菜倒在门边。你早有准备。'],
    r_nothing: ['You wait until dawn. The lid never opens.', '你一直等到天亮，桶盖始终没开。'],
    r_find: ['Two blocks over, bags nobody has locked.', '隔两条街，有人没锁的垃圾袋。'],
    r_find_none: ['Every lid on this block is locked. You come back with nothing.', '这条街的桶盖都锁上了。你空手而归。'],
    why_lock: ['A locked lid stays locked. The old supply will not come back.', '上了锁的桶盖不会再打开，旧的食物来源不会回来了。'],
    why_early: ['The early pickups will stop, but not tonight.', '提前清运总会结束，但不是今晚。'],
    why_staff: ['You know when the staff come out. That still works.', '你知道店员什么时候出来。这一招还管用。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && !x.s.trip && !!a03(x) && inHood(x, a03(x) === 'early' ? 'q_dock' : 'lm_alley'),
  where: (x) => (a03(x) === 'early' ? 'q_dock' : 'lm_alley'),
  open: (x) => {
    const v = a03(x);
    x.s.flags.A03_v = v; x.s.flags.foodLost = 'lm_alley';
    if (v === 'lock') x.s.flags.A03_lock = x.day;
    if (v === 'early') x.s.flags[`A03_early_${x.c.world.events.find((e) => e.type === 'earlyPickup').from}`] = x.day;
    if (v === 'closed') x.s.flags.A03_closed = x.day;
    return { time: 'night', line: v, art: { scene: v === 'early' ? 'street' : 'alley', layers: { shutter: 'down', lockedLid: v === 'lock', bins: v === 'early' ? 'empty' : 'closed', papered: v === 'closed' }, pose: 'sniff' }, sound: v === 'lock' ? 'shutter' : 'truck', extra: v === 'lock' ? ['lid'] : [] };
  },
  choices: [
    { id: 'wait', label: 'wait', energy: 6, run: (x) => {
      const v = x.s.flags.A03_v;
      if (v === 'lock' && x.s.mem.lm_alley?.sched && x.roll('scraps') < 0.55) {
        body(x.s, { food: 16 });
        return O('r_scraps', { art: { scene: 'alley', layers: { lockedLid: true, doorOpen: true, scraps: true }, pose: 'eat' }, sound: 'chew', ach: ['after_closing'], why: ['why_staff'] });
      }
      body(x.s, { food: -4 });
      x.s.flags.sourceLost = x.s.flags.sourceLost ?? (v === 'lock' ? x.day : undefined);
      return O('r_nothing', { art: { scene: 'alley', layers: { lockedLid: v === 'lock', shutter: 'down', dawn: true }, pose: 'crouch' }, why: [v === 'lock' ? 'why_lock' : 'why_early'], key: true });
    } },
    { id: 'find', label: 'find', energy: 8, run: (x) => {
      const options = knownRoutes(x.s).map((r) => r.to).concat(routesFrom(x.place).map((r) => r.to)).filter((p) => p !== x.place && x.c.foodFactor(p, x.day) >= 0.5 && seasonal(PLACES[p].food, season(x.s)) >= 4);
      if (x.s.flags.A03_v === 'lock') x.s.flags.sourceLost = x.s.flags.sourceLost ?? x.day;
      if (!options.length) { body(x.s, { food: -4 }); return O('r_find_none', { pose: 'crouch', why: [x.s.flags.A03_v === 'lock' ? 'why_lock' : 'why_early'] }); }
      const p = options[Math.floor(x.roll('which') * options.length)];
      know(x.s, p, 2); body(x.s, { food: 10 });
      return O('r_find', { art: { scene: PLACES[p].scene, layers: { bags: true } }, pose: 'eat', sound: 'chew', why: [x.s.flags.A03_v === 'lock' ? 'why_lock' : 'why_early'], key: true });
    } },
  ],
});

/** Which of the three ways a food source fails has happened, if the rat would notice it. */
function a03(x) {
  const s = x.s; const c = x.c;
  if (c.binLocked('lm_alley', x.day) && fam(s, 'lm_alley') >= 1 && !s.flags.A03_lock) return 'lock';
  const ep = c.world.events.find((e) => e.type === 'earlyPickup');
  if (c.earlyPickup('q_dock', x.day) && fam(s, 'q_dock') >= 1 && !s.flags[`A03_early_${ep?.from}`]) return 'early';
  if (c.restClosed('lm_alley', x.day) && fam(s, 'lm_alley') >= 1 && !s.flags.A03_closed) return 'closed';
  return null;
}
/** The rat is in the same neighbourhood as this place (news travels only as far as the rat does). */
const inHood = (x, p) => PLACES[p].hood === x.hood;

ev({
  id: 'A04', cat: 'A', kind: 'urgent', cool: 20,
  text: {
    line: ['The heat has dried the puddles. Your mouth is dry.', '高温晒干了水洼，你口干舌燥。'],
    drip: ['Go to the familiar drip', '去熟悉的滴水处'],
    open_: ['Risk the open', '冒险去开阔地'],
    night: ['Wait for night', '等到天黑'],
    r_drip: ['Cool water, just where you remembered it.', '凉水就在你记得的地方。'],
    r_open: ['You drink from a hydrant puddle in full daylight.', '你在大白天喝消防栓边的积水。'],
    r_open_scare: ['You drink, then a dog\'s nose finds you. You run wet.', '你刚喝上水，一只狗的鼻子就凑过来了。你湿淋淋地逃开。'],
    r_night: ['After dark, a few drops under an air conditioner.', '天黑后，空调下面滴着几滴水。'],
    why_water: ['Water only counts where it really is.', '只有真正存在的水源才算数。'],
  },
  // the second day of a heat wave dries the puddles; a thirsty rat in any summer heat feels it too
  when: (x) => !isDependent(x.s) && !x.s.travel && stageAtLeast(x.s, 'weanling')
    && ((x.c.heat(x.day) && x.c.heat(x.day - 1) && x.s.rat.water < 80) || (x.s.rat.water < 38 && x.season === 'summer')),
  open: () => ({ time: 'day', line: 'line', art: { layers: { heat: true, dryPuddle: true }, pose: 'crouch' }, cue: 'thirsty', sound: 'wind' }),
  choices: [
    { id: 'drip', label: 'drip', energy: 4, when: (x) => knownWater(x.s).length > 0, run: (x) => {
      const p = knownWater(x.s)[0]; body(x.s, { water: 45, food: -4 }); know(x.s, p, 0.5);
      return O('r_drip', { art: { scene: PLACES[p].scene === 'nest' ? 'basement' : PLACES[p].scene, layers: { drip: true } }, pose: 'eat', sound: 'drip', why: ['why_water'], calm: true });
    } },
    { id: 'open_', label: 'open_', energy: 5, run: (x) => {
      body(x.s, { water: 35 });
      if (x.roll('dog') < 0.18) { body(x.s, { energy: -10 }); x.s.rat.wet = 2; return O('r_open_scare', { art: { scene: 'street', layers: { puddle: true, dog: 'near' } }, pose: 'run', sound: 'bark' }); }
      return O('r_open', { art: { scene: 'street', layers: { puddle: true, heat: true } }, pose: 'eat', sound: 'drip' });
    } },
    { id: 'night', label: 'night', when: (x) => knownWater(x.s).length === 0, run: (x) => { body(x.s, { water: 15, energy: 4 }); return O('r_night', { art: { scene: 'street', time: 'night', layers: { drip: true } }, pose: 'eat', sound: 'drip' }); } },
  ],
});

ev({
  id: 'A05', cat: 'A', kind: 'local', cool: 50,
  text: {
    line: ['A slice of pizza bigger than your head lies by the curb.', '路边躺着一块比你脑袋还大的披萨。'],
    line_bread: ['Half a loaf rolls off a picnic blanket into the grass.', '半条面包从野餐布上滚进了草丛。'],
    eat: ['Eat it here', '就地吃'],
    drag: ['Drag it home', '拖回窝里'],
    drop: ['Drop it and run', '丢下就跑'],
    r_eat_first: ['For the first time, you\'ve found dinner on your own. A huge one.', '第一次，你自己找到了晚饭，还是一大顿。'],
    r_eat: ['You eat until you can barely move.', '你一直吃到几乎走不动。'],
    r_drag: ['You haul it home. It will keep for a few nights.', '你把它拖回窝。够吃好几晚。'],
    r_drag_drop: ['Footsteps. You drop it halfway and run.', '有脚步声。你拖到一半丢下就跑。'],
    r_drop: ['You let it go and slip under a car.', '你放下它，钻到车底下。'],
    why_cache: ['Food only reaches the stash if you carry it there.', '食物只有真的拖回去才算进储粮。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && x.atBase && ['lm', 'bk', 'lic'].includes(x.hood),
  where: (x) => ({ bk: 'bk_water', lic: 'q_dock' }[x.hood] ?? 'lm_alley'),
  open: (x) => ({ time: x.hood === 'bk' ? 'dusk' : 'night', line: x.hood === 'bk' ? 'line_bread' : 'line', art: { scene: x.hood === 'bk' ? 'waterfront' : 'street', layers: x.hood === 'bk' ? { bread: true, picnic: 'edge' } : { pizza: true, shoes: 'far' } }, pose: 'sniff', sound: x.hood === 'bk' ? 'water' : 'steps' }),
  choices: [
    { id: 'eat', label: 'eat', energy: 2, run: (x) => {
      const first = !x.s.flags.firstBite; x.s.flags.firstBite = x.s.flags.firstBite ?? x.day; x.s.counts.meals += 1;
      body(x.s, { food: 40, water: 4 }); know(x.s, x.place, 1);
      return O(first ? 'r_eat_first' : 'r_eat', { pose: 'eat', sound: 'chew', ach: first ? ['first_bite'] : [], calm: true });
    } },
    { id: 'drag', label: 'drag', energy: 8, when: (x) => homeOk(x.s) && PLACES[home(x.s).place].hood === x.hood && !isDependent(x.s), slots: 1, run: (x) => {
      know(x.s, x.place, 1);
      if (x.roll('drop') < 0.25 / mobility(x.s)) { body(x.s, { food: 6 }); return O('r_drag_drop', { pose: 'run', sound: 'steps', why: ['why_cache'] }); }
      home(x.s).cache += 30; x.s.flags.cacheDay = x.day;
      return O('r_drag', { art: { scene: 'nest', layers: { cache: true } }, pose: 'drag', sound: 'steps', why: ['why_cache'], calm: true });
    } },
    { id: 'drop', label: 'drop', when: (x) => (PLACES[x.place].risks.people ?? 0) >= 0.5, run: () => O('r_drop', { pose: 'crouch' }) },
  ],
});

ev({
  id: 'A06', cat: 'A', kind: 'echo', cool: 30,
  text: {
    damp: ['Back in the nest, your stash is damp and smells sour.', '回到窝里，你的存粮受了潮，发酸了。'],
    taken: ['Back in the nest, half your stash is gone. Someone found it.', '回到窝里，存粮少了一半。有人找到了它。'],
    whole: ['Back in the nest, your stash is still there, dry and whole.', '回到窝里，存粮还在，干燥完好。'],
    eat: ['Eat from the stash', '吃存粮'],
    out: ['Go out for fresh food', '出去找新鲜的'],
    r_eat: ['You eat some of what you saved. There\'s less left now.', '你吃掉了一部分存粮。剩下的更少了。'],
    r_eat_sick: ['The damp food turns your stomach.', '受潮的食物让你肚子难受。'],
    r_out: ['You leave the stash for harder nights.', '你把存粮留给更难熬的夜晚。'],
    why_finite: ['A stash is only as big as what you put in it.', '存粮只有你放进去的那么多。'],
  },
  when: (x) => atHome(x.s) && cache(x.s) >= 10 && x.day - (x.s.flags.cacheDay ?? x.day) >= 8,
  open: (x) => {
    const h = home(x.s);
    let v = 'whole';
    if ((x.s.flags.lastWet ?? -99) >= (x.s.flags.cacheDay ?? 0) && !h.floodproof) v = 'damp';
    else if (hasCompanions(x.s) && x.roll('taken') < 0.3) v = 'taken';
    if (v === 'damp') h.cache = Math.round(h.cache * 0.5);
    if (v === 'taken') h.cache = Math.round(h.cache * 0.5);
    x.s.flags.A06_v = v; x.s.flags.cacheDay = x.day;
    return { time: 'dawn', line: v, art: { scene: 'nest', layers: { cache: v === 'whole' ? true : 'small', damp: v === 'damp' } }, pose: 'sniff', sound: 'drip' };
  },
  choices: [
    { id: 'eat', label: 'eat', run: (x) => {
      const h = home(x.s); const take = Math.min(h.cache, 30); h.cache -= take; body(x.s, { food: take });
      if (x.s.flags.A06_v === 'damp' && x.roll('sick') < 0.25) { body(x.s, { health: -6 }, 'illness'); return O('r_eat_sick', { pose: 'crouch', why: ['why_finite'] }); }
      return O('r_eat', { art: { scene: 'nest', layers: { cache: h.cache > 0 ? 'small' : false } }, pose: 'eat', sound: 'chew', why: ['why_finite'], calm: true });
    } },
    { id: 'out', label: 'out', energy: 6, run: (x) => { body(x.s, { food: 12 }); return O('r_out', { art: { scene: 'street' }, pose: 'run', calm: true }); } },
  ],
});

ev({
  id: 'A07', cat: 'A', kind: 'local', cool: 300,
  text: {
    line: ['Dry leaves and paper scraps blow past. The nest feels drafty.', '干树叶和碎纸片被风吹过，窝里漏风。'],
    fix: ['Reinforce the nest', '加固巢穴'],
    forage: ['Forage before dawn', '趁天没亮去找吃的'],
    r_fix: ['You drag in leaves and paper until the draft stops.', '你一趟趟拖回树叶和纸片，直到风不再钻进来。'],
    r_forage: ['You eat well tonight. The draft is still there.', '今晚你吃得不错，可窝里还是漏风。'],
    why_fix: ['A thicker nest keeps the cold out. It won\'t stop a flood or a cement truck.', '厚实的窝能挡住寒冷，挡不住洪水和水泥车。'],
  },
  when: (x) => atHome(x.s) && !isDependent(x.s) && x.season === 'fall' && (home(x.s).insulation < 65) && stageAtLeast(x.s, 'weanling'),
  weight: () => 3,
  open: () => ({ time: 'night', line: 'line', art: { scene: 'nest', layers: { leavesBlowing: true, draft: true } }, pose: 'shiver', sound: 'wind' }),
  choices: [
    { id: 'fix', label: 'fix', energy: 10, run: (x) => { const h = home(x.s); h.insulation = clamp(h.insulation + 30); x.s.flags.reinforced = x.day; body(x.s, { food: -4 }); return O('r_fix', { art: { scene: 'nest', layers: { bedding: 'thick' } }, pose: 'drag', sound: 'leaves', why: ['why_fix'], key: true }); } },
    { id: 'forage', label: 'forage', energy: 5, run: (x) => { body(x.s, { food: 15 }); return O('r_forage', { art: { scene: 'street', time: 'dawn' }, pose: 'eat', sound: 'chew' }); } },
  ],
});

ev({
  id: 'A08', cat: 'A', kind: 'local', cool: 25,
  text: {
    line: ['Dawn is coming. Home is a walk away; a basement door is ajar.', '天快亮了。家还有一段路，一扇地下室的门虚掩着。'],
    line_away: ['Dawn is coming, and you have no nest here.', '天快亮了，这里没有你的窝。'],
    home_: ['Go home to rest', '回家休息'],
    borrow: ['Borrow a corner for now', '临时借宿'],
    settle: ['Try to make it home', '试着在这里安家'],
    r_home: ['Home. You sleep through the noise of the day.', '回到家。你在白天的喧闹里睡着了。'],
    r_borrow: ['A borrowed corner. Not yours yet.', '一个借来的角落，还不是你的。'],
    r_settle: ['You drag in paper and claim the corner. This is home now.', '你拖来纸片，占下这个角落。这里现在是家了。'],
    r_settle_fail: ['Another rat already lives here. It makes that clear.', '这里早有别的鼠住着，它把这一点表达得很清楚。'],
    why_temp: ['A borrowed corner is not a new address.', '借宿的角落不算新住址。'],
  },
  when: (x) => !isDependent(x.s) && !x.s.travel && stageAtLeast(x.s, 'young') && (x.s.rat.at.spot === 'temp' || !homeOk(x.s) || (x.atBase && nestPlaces(x.s, x.hood).some((p) => p !== home(x.s)?.place && fam(x.s, p) >= 1))),
  where: (x) => (x.s.rat.at.spot === 'temp' || !homeOk(x.s) ? x.place : nestPlaces(x.s, x.hood).find((p) => p !== home(x.s)?.place && fam(x.s, p) >= 1) ?? x.place),
  weight: (x) => (x.s.rat.at.spot === 'temp' || !homeOk(x.s) ? 6 : 1),
  open: (x) => ({ time: 'dawn', line: homeOk(x.s) && home(x.s).place !== x.where ? 'line' : 'line_away', art: { scene: PLACES[x.where].nestable ? 'basement' : PLACES[x.where].scene, layers: { doorAjar: true, dawn: true } }, pose: 'peek', sound: 'steps' }),
  choices: [
    { id: 'home_', label: 'home_', energy: 4, when: (x) => homeOk(x.s) && home(x.s).place !== x.place && !!findPath(x.s, x.place, home(x.s).place) && PLACES[home(x.s).place].hood === x.hood, run: (x) => {
      x.s.rat.at = { place: home(x.s).place, spot: 'nest' }; body(x.s, { energy: 15 });
      return O('r_home', { art: { scene: 'nest' }, pose: 'curl', calm: true });
    } },
    { id: 'borrow', label: 'borrow', run: (x) => { x.s.rat.at = { place: x.place, spot: 'temp' }; trail(x.s, x.place, 'temp'); body(x.s, { energy: 10 }); return O('r_borrow', { pose: 'curl', why: ['why_temp'] }); } },
    { id: 'settle', label: 'settle', energy: 6, when: (x) => PLACES[x.place].nestable, run: (x) => {
      if (x.roll('owner') < 0.15) { x.s.rat.at = { place: x.place, spot: 'temp' }; trail(x.s, x.place, 'temp'); return O('r_settle_fail', { pose: 'run', sound: 'squeak' }); }
      const first = !x.s.flags.settledOwn; settle(x.s, x.place); x.s.flags.settledOwn = x.s.flags.settledOwn ?? x.day;
      return O('r_settle', { art: { scene: 'nest', layers: { bedding: 'new' } }, pose: 'drag', ach: first ? ['new_address'] : [], key: true });
    } },
  ],
});

/* ===================================================================== B — weather, city, people */

ev({
  id: 'B01', cat: 'B', kind: 'urgent',
  text: {
    carried: ['Water seeps in. Your mother carries you, one by one, somewhere drier.', '水渗了进来。妈妈把你们一个个叼到更干的地方。'],
    line: ['After the rain, water creeps along the floor of your nest.', '雨后，水顺着窝底慢慢漫进来。'],
    exits: ['Check the exits', '查看出口'],
    bedding: ['Move the bedding higher', '把干草移到高处'],
    r_carried: ['Your mother chose the new spot. You were just carried.', '新的位置是妈妈选的，你只是被叼了过去。'],
    r_exits: ['You find a pipe that climbs above the waterline.', '你找到一根高出水面的管子。'],
    r_exits_known: ['The pipe is still there. You test every grip on the way up.', '那根管子还在。你一路往上，把每个抓手都试了一遍。'],
    r_bedding: ['Your bedding sits high and dry now.', '你的铺垫现在又高又干。'],
    why_exit: ['If the water comes back, you know a way up.', '水再来的时候，你知道往哪儿爬。'],
    why_bed: ['A raised nest loses less to the next flood.', '垫高的窝，下次进水损失更小。'],
  },
  when: (x) => (x.c.startOf('rain', x.day) || x.c.startOf('storm', x.day - 1)) && homeOk(x.s) && PLACES[home(x.s).place].low && placeOf(x.s) === home(x.s).place && !home(x.s).floodproof && !x.s.flags[`B01_${x.day}`],
  open: (x) => { x.s.flags[`B01_${x.day}`] = 1; x.s.flags.lastWet = x.day; return ({ time: 'night', line: isDependent(x.s) ? 'carried' : 'line', art: { scene: 'nest', layers: { water: 1, rain: true, ...(isDependent(x.s) ? { mother: 'carrying', siblings: 3 } : {}) } }, pose: isDependent(x.s) ? 'curl' : 'sniff', sound: 'drip', ambient: 'rain' }); },
  choices: [
    { id: 'continue', label: 'continue', when: (x) => isDependent(x.s), run: (x) => { home(x.s).floodproof = true; x.s.log.push({ day: x.day, kind: 'carried', place: placeOf(x.s) }); return O('r_carried', { pose: 'curl', calm: true }); } },
    { id: 'exits', label: 'exits', energy: 4, when: (x) => !isDependent(x.s), run: (x) => { const knew = knowsExit(x.s, home(x.s).place, 'high'); learnExit(x.s, home(x.s).place, 'high'); know(x.s, home(x.s).place, 1); return O(knew ? 'r_exits_known' : 'r_exits', { art: { layers: { pipe: true, water: 1 } }, pose: 'sniff', why: ['why_exit'], key: true }); } },
    { id: 'bedding', label: 'bedding', energy: 6, when: (x) => !isDependent(x.s), run: (x) => { home(x.s).floodproof = true; home(x.s).insulation = clamp(home(x.s).insulation - 5); return O('r_bedding', { art: { layers: { bedding: 'high' } }, pose: 'drag', why: ['why_bed'], key: true }); } },
  ],
});

ev({
  id: 'B02', cat: 'B', kind: 'urgent', cool: 80,
  text: {
    line: ['The pavement is too hot to touch. Even the shade is warm.', '路面烫得碰不得，连阴凉处都是热的。'],
    shade: ['Stay in the shade', '留在阴凉处'],
    dusk: ['Go out at dusk', '傍晚再出门'],
    r_shade: ['You wait out the heat, thirsty but safe.', '你熬过了热浪，口渴，但安全。'],
    r_dusk: ['At dusk the street cools, and the bags come out.', '傍晚街道凉下来，垃圾袋也被扔了出来。'],
    r_dusk_late: ['By dusk the truck has already been. You drink, at least.', '等到傍晚，垃圾车已经来过了。至少你喝上了水。'],
  },
  when: (x) => !!x.c.startOf('heat', x.day) && !isDependent(x.s) && !x.s.travel,
  open: () => ({ time: 'day', line: 'line', art: { layers: { heat: true }, scene: 'street' }, pose: 'crouch', sound: 'wind', ambient: 'heat' }),
  choices: [
    { id: 'shade', label: 'shade', run: (x) => { body(x.s, { water: -10, energy: 6, food: -4 }); return O('r_shade', { art: { scene: 'nest' }, pose: 'curl', calm: true }); } },
    { id: 'dusk', label: 'dusk', energy: 5, run: (x) => {
      const water = knownWater(x.s).length ? 15 : 6;
      if (x.c.earlyPickup('q_dock', x.day) && x.hood === 'lic') { body(x.s, { water, food: 3 }); return O('r_dusk_late', { art: { scene: 'street', time: 'dusk', layers: { bins: 'empty' } }, pose: 'sniff', sound: 'truck' }); }
      body(x.s, { water, food: 14 }); return O('r_dusk', { art: { scene: 'street', time: 'dusk', layers: { bags: true } }, pose: 'eat', sound: 'chew', calm: true });
    } },
  ],
});

ev({
  id: 'B03', cat: 'B', kind: 'local', cool: 25,
  text: {
    line: ['The blankets fold up. Crumbs everywhere, people still near.', '野餐布收起来了，到处是碎屑，人还没走远。'],
    line_fair: ['The street fair packs up. Paper plates, people still near.', '街头集市在收摊，满地纸盘，人还没散。'],
    grab: ['Grab food before cleanup', '赶在清扫前取食'],
    wait: ['Wait for the footsteps to fade', '等脚步声散去'],
    r_grab: ['Crumbs, cheese, a whole cracker.', '碎屑、奶酪，还有一整块饼干。'],
    r_grab_dog: ['A dog lunges. You keep half a sandwich and a sore leg.', '一只狗扑过来。你保住了半个三明治，腿也挨了一下。'],
    r_wait: ['When it\'s quiet, there\'s still enough.', '等安静下来，剩下的还够吃。'],
    r_wait_clean: ['The cleaners got there first.', '清洁工先到了一步。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && !x.s.trip && ((x.hood === 'bk' && x.c.picnic(x.day) && fam(x.s, 'bk_water') >= 1) || (x.hood === 'lm' && x.c.fair('lm_alley', x.day))),
  where: (x) => (x.hood === 'bk' ? 'bk_water' : 'lm_alley'),
  weight: () => 3,
  open: (x) => ({ time: 'dusk', line: x.hood === 'bk' ? 'line' : 'line_fair', art: { scene: x.hood === 'bk' ? 'waterfront' : 'street', layers: { picnic: true, crumbs: true, shoes: 'far' } }, pose: 'peek', sound: 'crowd' }),
  choices: [
    { id: 'grab', label: 'grab', energy: 6, run: (x) => {
      know(x.s, x.place, 1);
      if (x.roll('dog') < (PLACES[x.place].risks.dog ?? 0.1) * 0.7) { body(x.s, { food: 15 }); injure(x.s, 'nip', 10, 'dog'); return O('r_grab_dog', { art: { layers: { dog: 'lunge' } }, pose: 'run', sound: 'bark' }); }
      body(x.s, { food: 30 }); return O('r_grab', { art: { layers: { crumbs: true } }, pose: 'eat', sound: 'chew', calm: true });
    } },
    { id: 'wait', label: 'wait', run: (x) => {
      if (x.roll('clean') < 0.5) { body(x.s, { food: -2 }); return O('r_wait_clean', { art: { layers: { broom: true } }, pose: 'crouch', sound: 'broom' }); }
      body(x.s, { food: 18 }); return O('r_wait', { art: { layers: { crumbs: 'few' }, time: 'night' }, pose: 'eat', sound: 'chew', calm: true });
    } },
  ],
});

ev({
  id: 'B04', cat: 'B', kind: 'urgent',
  text: {
    line: ['The leaf piles are gone. The hedge is cut to bare sticks.', '落叶堆不见了，绿篱被剪成了光秃秃的枝条。'],
    switch_: ['Switch to other cover', '换个掩体'],
    fence: ['Go around by the fence', '沿着围栏绕行'],
    r_switch: ['You move your paths under the parked cars.', '你把路线挪到了停着的车底下。'],
    r_fence: ['Along the fence: slower, but hidden.', '沿着围栏走，慢一些，但藏得住。'],
    why_cover: ['The shortcut is exposed until new green grows in spring.', '这条近路要等春天长出新叶，才会重新有遮蔽。'],
  },
  when: (x) => { const e = x.s.world.events.find((v) => v.type === 'leafClear' && v.from === x.day); return !!e && PLACES[e.place].hood === x.hood && fam(x.s, e.place) >= 1 && !x.s.trip && !isDependent(x.s); },
  where: (x) => x.s.world.events.find((v) => v.type === 'leafClear' && v.from === x.day)?.place ?? null,
  open: () => ({ time: 'day', line: 'line', art: { scene: 'park', layers: { leavesCleared: true, hedgeCut: true } }, pose: 'crouch', sound: 'leafblower' }),
  choices: [
    { id: 'switch_', label: 'switch_', energy: 4, run: (x) => { for (const p of nestPlaces(x.s, x.hood)) know(x.s, p, 1); learn(x.s, 'carCover'); return O('r_switch', { art: { scene: 'street', layers: { cars: true } }, pose: 'run', why: ['why_cover'], key: true }); } },
    { id: 'fence', label: 'fence', energy: 7, run: (x) => { learn(x.s, 'parkFence'); return O('r_fence', { art: { scene: 'park', layers: { fence: true, leavesCleared: true } }, pose: 'sniff', why: ['why_cover'], key: true }); } },
  ],
});

ev({
  id: 'B05', cat: 'B', kind: 'urgent', cool: 60,
  text: {
    line: ['Snow piles against the entrance. The city goes quiet.', '雪堆到了洞口，整座城市安静下来。'],
    stay: ['Stay in on your stash', '靠存粮守窝'],
    move: ['Move to a warmer basement', '搬到暖和的地下室'],
    r_proof: ['The walls you packed in the fall hold the cold out.', '秋天你塞进去的那些树叶，把寒气挡在了外面。'],
    r_stay: ['You curl up and wait it out.', '你蜷成一团，熬过去。'],
    r_cold: ['Cold seeps in. You shiver through every night of it.', '寒气渗进来，你每一夜都在发抖。'],
    r_hungry: ['There\'s nothing stored. Staying warm costs you meals.', '没有存粮。为了保暖，你只能挨饿。'],
    r_move: ['Through the snow to the warm pipes. A borrowed corner.', '穿过雪地，来到暖管旁。一个借来的角落。'],
    dig: ['Dig for food in the snow', '去雪里刨吃的'],
    r_dig: ['You dig scraps out of the snow. Your feet go numb.', '你从雪里刨出些碎屑，脚冻得发麻。'],
    why_insul: ['How thick the nest is decides how cold the night is.', '窝有多厚，夜就有多冷。'],
    why_stash: ['What you stored before decides what you eat now.', '之前存了多少，现在就能吃多少。'],
  },
  when: (x) => !!x.c.startOf('cold', x.day) && !isDependent(x.s) && !x.s.travel && stageAtLeast(x.s, 'weanling'),
  open: () => ({ time: 'night', line: 'line', art: { scene: 'nest', layers: { snow: true, entranceSnow: true } }, pose: 'shiver', sound: 'wind', ambient: 'snow' }),
  choices: [
    { id: 'stay', label: 'stay', when: (x) => homeOk(x.s), run: (x) => {
      const h = home(x.s); const why = ['why_insul'];
      const food = Math.min(h.cache, 25); h.cache -= food; if (food) why.push('why_stash');
      body(x.s, { food: food - 12, energy: 8 });
      if (h.insulation >= 60) {
        body(x.s, { health: -3 }, 'cold');
        const proof = (x.s.flags.reinforced ?? -999) > x.day - 200;
        return O(food ? (proof ? 'r_proof' : 'r_stay') : 'r_hungry', { art: { scene: 'nest', layers: { bedding: 'thick', snow: true, cache: food ? 'small' : false } }, pose: 'curl', ach: proof ? ['out_of_the_cold'] : [], why, key: proof });
      }
      body(x.s, { health: h.insulation < 40 ? -16 : -9 }, 'cold');
      return O(food ? 'r_cold' : 'r_hungry', { art: { scene: 'nest', layers: { snow: true, draft: true } }, pose: 'shiver', why });
    } },
    { id: 'move', label: 'move', energy: 15, when: (x) => nestPlaces(x.s, x.hood).some((p) => PLACES[p].warm && p !== home(x.s)?.place), run: (x) => {
      const p = nestPlaces(x.s, x.hood).find((q) => PLACES[q].warm && q !== home(x.s)?.place);
      body(x.s, { health: -5 }, 'cold'); moveTo(x.s, p, 'temp'); trail(x.s, p, 'temp'); know(x.s, p, 1);
      return O('r_move', { art: { scene: 'basement', layers: { boiler: true } }, pose: 'curl', sound: 'boiler', why: ['why_insul'] });
    } },
    { id: 'dig', label: 'dig', energy: 8, hidden: true, run: (x) => {
      body(x.s, { food: 12, health: -6 }, 'cold'); x.s.rat.wet = Math.max(x.s.rat.wet, 1);
      return O('r_dig', { art: { scene: 'street', layers: { snow: true } }, pose: 'sniff', sound: 'wind', why: ['why_stash'] });
    } },
  ],
});

ev({
  id: 'B06', cat: 'B', kind: 'urgent', reach: true, // the water comes up the drain into the nest
  text: {
    line: ['Water rushes into the tunnel behind you.', '水从你身后灌进了隧道。'],
    line_burrow: ['Rain pours into the burrow. The water is rising fast.', '雨水灌进地洞，水位涨得很快。'],
    steps: ['Take the red steps', '走红砖台阶'],
    pipe: ['Climb the pipe you found', '爬上你找到的那根管子'],
    follow: ['Follow the others', '跟着同伴'],
    swim: ['Swim toward the light', '游向亮处'],
    cling: ['Cling to the floating trash', '抓住漂着的垃圾'],
    r_steps: ['You remember the broken step just before the water reaches it.', '水漫上来之前，你想起了那级缺角的台阶。'],
    uphill: ['Run uphill to the dry place you found', '往高处跑，去你找到的干燥处'],
    r_uphill: ['Uphill, out of the water, to the dry corner you found on a quiet night.', '你往高处跑，离开积水，钻进那个你在某个平静夜晚找到的干燥角落。'],
    why_uphill: ['The extra steps you took to find a dry place pay off tonight.', '当初为了找干燥处多走的那几步，今晚派上了用场。'],
    r_pipe: ['Up the pipe, above the waterline, just as you checked it.', '顺着管子爬到水面之上，和你之前查看过的一样。'],
    r_follow: ['You squeeze through after the others, soaked and shaking.', '你跟着同伴挤过门缝，浑身湿透，直发抖。'],
    r_follow_bad: ['The current takes you past the gap. You crawl out far downstream.', '水流把你冲过了那道缝。你在下游很远的地方爬了出来。'],
    r_swim: ['You reach the ledge with barely enough strength to pull yourself up.', '你游到边沿，几乎没剩力气把自己拽上去。'],
    r_swim_hurt: ['The water slams you into the wall before the ledge.', '还没到边沿，水就把你砸向了墙。'],
    r_cling: ['The trash drifts against a grate. You climb out.', '垃圾漂到了格栅边，你爬了出去。'],
    r_drown: ['The water is faster than you.', '水比你快。'],
    why_steps: ['You learned the red steps the night you went hungry.', '那晚你没吃上饭，却认识了红砖台阶。'],
    why_pipe: ['You checked the exits after the spring rain.', '春雨之后，你查看过出口。'],
    why_tired: ['You were already tired, and the water was cold.', '你本来就累，水又冷。'],
    why_nest: ['Your nest sits high. This water never reached it.', '你的窝在高处，这次的水没淹到它。'],
    why_nestlost: ['The flood ruined your nest and soaked the stash.', '洪水毁了你的窝，泡烂了存粮。'],
  },
  when: (x) => x.c.storm(x.day) && !x.s.flags[`B06_${x.day}`] && !isDependent(x.s) && stageAtLeast(x.s, 'weanling') && !x.s.travel
    && (PLACES[placeOf(x.s)].low || (homeOk(x.s) && PLACES[home(x.s).place].low && PLACES[home(x.s).place].hood === x.hood)),
  // in Chinatown the water comes through the drain tunnel — unless the rat checked its own
  // burrow's high exit after a spring rain: then the storm finds it at home, where that exit is
  where: (x) => {
    const h = homeOk(x.s) ? home(x.s) : null;
    const prepared = h && PLACES[h.place].low && PLACES[h.place].hood === x.hood && knowsExit(x.s, h.place, 'high');
    if (x.hood === 'lm' && !prepared) return 'lm_tunnel';
    return h && PLACES[h.place].low && PLACES[h.place].hood === x.hood ? h.place : placeOf(x.s);
  },
  open: (x) => {
    x.s.flags[`B06_${x.day}`] = 1; x.s.counts.floods += 1; x.s.flags.lastWet = x.day;
    const tunnel = x.where === 'lm_tunnel';
    return { time: 'night', line: tunnel ? 'line' : 'line_burrow', art: { scene: tunnel ? 'tunnel' : ['park', 'waterfront', 'garden'].includes(PLACES[x.where].scene) ? PLACES[x.where].scene : 'nest', layers: { water: 2, rain: true, lightAhead: tunnel, others: hasCompanions(x.s) ? 3 : 0, chipped: tunnel && learned(x.s, 'redSteps') } }, pose: 'run', sound: 'flood', ambient: 'storm' };
  },
  choices: [
    { id: 'steps', label: 'steps', energy: 5, when: (x) => learned(x.s, 'redSteps') && x.hood === 'lm', run: (x) => {
      body(x.s, { energy: -2 }); moveTo(x.s, 'lm_steps', 'out'); x.s.flags.escapedViaSteps = x.day;
      return finishFlood(x, 'r_steps', { art: { scene: 'steps', layers: { chipped: true, water: 1, rain: true } }, pose: 'stand', why: ['why_steps'], ach: ['above_waterline'], key: true, sound: 'drip' });
    } },
    { id: 'uphill', label: 'uphill', energy: 8, when: (x) => !(learned(x.s, 'redSteps') && x.hood === 'lm') && highNear(x) != null, run: (x) => {
      const p = highNear(x); body(x.s, { energy: -2 }); moveTo(x.s, p, 'temp'); x.s.flags.escapedUphill = x.day;
      return finishFlood(x, 'r_uphill', { art: { scene: PLACES[p].nestable ? 'nest' : PLACES[p].scene, layers: { rain: true, bedding: 'high' } }, pose: 'stand', why: ['why_uphill'], ach: ['above_waterline'], key: true, sound: 'drip' });
    } },
    { id: 'pipe', label: 'pipe', energy: 6, when: (x) => homeOk(x.s) && x.place === home(x.s).place && knowsExit(x.s, home(x.s).place, 'high'), run: (x) => {
      x.s.flags.escapedViaPipe = x.day;
      return finishFlood(x, 'r_pipe', { art: { layers: { pipe: true, water: 2 } }, pose: 'stand', why: ['why_pipe'], ach: ['above_waterline'], key: true, sound: 'drip' });
    } },
    { id: 'follow', label: 'follow', energy: 12, when: (x) => hasCompanions(x.s) || x.place === 'lm_tunnel', run: (x) => {
      x.s.rat.wet = 3;
      if (x.roll('current') < 0.15 / mobility(x.s)) { body(x.s, { health: -20, energy: -10 }, 'flood'); if (x.s.rat.health <= 0) return O('r_drown', { death: 'flood', art: { layers: { water: 3 } }, pose: 'none', sound: 'flood' }); return finishFlood(x, 'r_follow_bad', { art: { layers: { water: 2 } }, pose: 'shiver' }); }
      body(x.s, { health: -5 }, 'flood');
      if (x.roll('share') < 0.5) { x.s.flags.sharedDryNest = x.day; if (!x.s.companions.some((c) => c.kind === 'colony' && !c.until)) addCompanion(x.s, 'colony'); }
      return finishFlood(x, 'r_follow', { art: { scene: 'shopfront', layers: { others: 3, rain: true, doorGap: true } }, pose: 'shiver', sound: 'drip', key: true });
    } },
    { id: 'swim', label: 'swim', energy: 25, alt: 'cling', when: (x) => !(learned(x.s, 'redSteps') && x.hood === 'lm') && !(homeOk(x.s) && knowsExit(x.s, home(x.s).place, 'high')), run: (x) => swim(x, 0) },
    { id: 'cling', label: 'cling', energy: 0, hidden: true, when: (x) => !(learned(x.s, 'redSteps') && x.hood === 'lm'), run: (x) => swim(x, 0.12, 'r_cling') },
  ],
});
/** A dry, high place the rat knows, one short walk from here (the DUMBO nest uphill, the St. George slope). */
function highNear(x) {
  const opts = routesFrom(placeOf(x.s)).filter(({ route, to }) => !route.long && !x.c.closed(route, x.day) && (PLACES[to].high || (PLACES[to].nestable && !PLACES[to].low)) && fam(x.s, to) >= 1);
  return opts[0]?.to ?? null;
}
function swim(x, extra, okKey = 'r_swim') {
  x.s.rat.wet = 3;
  const s = x.s;
  const pFail = 0.12 + extra + (s.rat.energy < 40 ? 0.25 : 0) + (activeInjury(s) ? 0.15 : 0) + (stageOf(s) === 'old' ? 0.1 : 0);
  if (x.roll('swim') < pFail) {
    body(s, { health: -45, energy: -20 }, 'flood');
    if (s.rat.health <= 0) return O('r_drown', { death: 'flood', art: { layers: { water: 3 } }, pose: 'none', sound: 'flood', why: ['why_tired'] });
    return finishFlood(x, 'r_swim_hurt', { art: { layers: { water: 2 } }, pose: 'limp', why: ['why_tired'] });
  }
  body(s, { energy: -15, health: -8 }, 'flood');
  return finishFlood(x, okKey, { art: { layers: { water: 2, ledge: true } }, pose: 'shiver', key: true, sound: 'drip' });
}
/** Whatever the escape, the nest pays for where it was built. */
function finishFlood(x, key, out) {
  const h = home(x.s); const why = out.why ?? [];
  if (h && h.state === 'ok' && PLACES[h.place].low && PLACES[h.place].hood === x.hood) {
    // the classroom's nursing storm is the big one: dry bedding does not keep this water out
    if (h.floodproof && x.s.flags.nurseStorm !== x.day) { h.cache = Math.round(h.cache * 0.6); }
    else {
      h.insulation = clamp(h.insulation - 30); h.cache = 0; why.push('why_nestlost');
      if (dependentLitter(x.s)) x.s.flags.litterDanger = x.day;
    }
  } else if (h && h.state === 'ok') why.push('why_nest');
  return O(key, { ...out, why });
}

ev({
  id: 'B07', cat: 'B', kind: 'local', cool: 30,
  text: {
    line: ['A back door bangs open. A broom scrapes toward you.', '后门砰地打开，一把扫帚朝你刮过来。'],
    drop: ['Drop the food and hide', '弃食躲藏'],
    carry: ['Carry it around the corner', '叼着食物绕路'],
    r_drop: ['You let it go and flatten behind the bin.', '你松开嘴，贴在垃圾桶后面一动不动。'],
    r_carry: ['You round the corner, the crust still in your teeth.', '你绕过墙角，面包皮还叼在嘴里。'],
    r_hit: ['The broom clips you. You limp away with nothing.', '扫帚扫中了你。你一瘸一拐地逃走，什么也没带走。'],
    why_chase: ['Running costs strength only when someone really chases you.', '只有真的被追，逃跑才耗体力。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && x.atBase && ['lic', 'lm'].includes(x.hood),
  where: (x) => (x.hood === 'lic' ? 'q_dock' : 'lm_alley'),
  placeEvent: true,
  open: () => ({ time: 'night', line: 'line', art: { scene: 'alley', layers: { doorOpen: true, broom: true, crust: true } }, pose: 'carry', sound: 'broom' }),
  choices: [
    { id: 'drop', label: 'drop', run: () => O('r_drop', { art: { layers: { crust: true } }, pose: 'hidden', calm: true }) },
    { id: 'carry', label: 'carry', run: (x) => {
      if (x.roll('chase') < 0.45) {
        body(x.s, { energy: -12 });
        if (x.roll('hit') < 0.3 / mobility(x.s)) { injure(x.s, 'bruise', 12, 'people'); return O('r_hit', { pose: 'limp', sound: 'broom', why: ['why_chase'] }); }
      }
      body(x.s, { food: 15 }); return O('r_carry', { pose: 'carry', sound: 'steps', why: ['why_chase'] });
    } },
  ],
});

ev({
  id: 'B08', cat: 'B', kind: 'urgent',
  text: {
    line: ['A plywood wall stands where your path used to be.', '你走惯的路上，竖起了一道胶合板墙。'],
    gap: ['The plywood wall is gone. Under the new fence, there\'s a gap.', '胶合板墙拆了。新围栏底下有一道缝。'],
    street: ['Go around by the street', '绕到街上'],
    under: ['Explore underground', '探索地下'],
    back: ['Turn back', '折返'],
    take: ['Try the new gap', '试试新缝隙'],
    leave: ['Leave it', '不管它'],
    r_street: ['The long way, past the headlights.', '绕远路，从车灯旁边经过。'],
    r_street_near: ['A tire hisses past, close enough to feel.', '一个轮胎擦着你嘶嘶滚过，近得能感觉到风。'],
    r_under: ['Under the street, the drain goes the same way.', '在街道下面，排水管通往同一个方向。'],
    r_back: ['You turn back. That way is closed for now.', '你折返了。那条路暂时不通。'],
    r_take: ['The gap leads straight back to the shop. A new shortcut.', '这道缝直通小店。一条新的近路。'],
    r_leave: ['You keep to the paths you know.', '你还是走熟悉的路。'],
    why_closed: ['The route stays closed until the work is done.', '施工结束之前，这条路一直不通。'],
    why_new: ['When the work ended, the city left a new opening.', '施工结束后，城市留下了一个新的口子。'],
  },
  when: (x) => {
    if (x.s.travel || isDependent(x.s) || !stageAtLeast(x.s, 'weanling')) return false;
    const st = x.c.constructionStart(x.day);
    if (st && fam(x.s, ROUTE_BY_ID[st.route].a) >= 1 && fam(x.s, ROUTE_BY_ID[st.route].b) >= 1) return true;
    return x.hood === 'lm' && x.c.fact('siteGap', x.day) && fam(x.s, 'lm_site') >= 1 && !learned(x.s, 'siteGap') && !x.s.flags.B08_gap;
  },
  where: (x) => (x.c.constructionStart(x.day) ? x.c.constructionStart(x.day).place : 'lm_site'),
  open: (x) => {
    const gap = !x.c.constructionStart(x.day);
    x.s.flags.B08_v = gap ? 'gap' : 'line';
    if (gap) x.s.flags.B08_gap = x.day;
    return { time: 'night', line: gap ? 'gap' : 'line', art: { scene: 'site', layers: gap ? { newFence: true, gapLight: true } : { hoarding: true, cones: true } }, pose: 'sniff', sound: gap ? 'steps' : 'drill' };
  },
  choices: [
    { id: 'street', label: 'street', energy: 8, when: (x) => x.s.flags.B08_v === 'line', run: (x) => {
      if (x.roll('car') < 0.12) { body(x.s, { energy: -6 }); return O('r_street_near', { art: { scene: 'street', layers: { headlights: true } }, pose: 'run', sound: 'car', why: ['why_closed'] }); }
      return O('r_street', { art: { scene: 'street', layers: { headlights: true } }, pose: 'run', why: ['why_closed'] });
    } },
    { id: 'under', label: 'under', energy: 6, when: (x) => x.s.flags.B08_v === 'line' && x.hood === 'lm', run: (x) => { know(x.s, 'lm_tunnel', 1.5); return O('r_under', { art: { scene: 'tunnel' }, pose: 'sniff', sound: 'drip', why: ['why_closed'], key: true }); } },
    { id: 'back', label: 'back', when: (x) => x.s.flags.B08_v === 'line', run: () => O('r_back', { pose: 'crouch', why: ['why_closed'] }) },
    { id: 'take', label: 'take', energy: 3, when: (x) => x.s.flags.B08_v === 'gap', run: (x) => { learn(x.s, 'siteGap'); know(x.s, 'lm_site', 1); return O('r_take', { art: { scene: 'site', layers: { newFence: true } }, pose: 'run', why: ['why_new'], key: true }); } },
    { id: 'leave', label: 'leave', when: (x) => x.s.flags.B08_v === 'gap', run: () => O('r_leave', { pose: 'sniff', calm: true }) },
  ],
});

ev({
  id: 'B09', cat: 'B', kind: 'urgent',
  text: {
    line: ['Where the crack used to be, the cement is still wet.', '原来那道缝的地方，水泥还没干。'],
    others: ['Find your companions', '先找同伴'],
    search: ['Look for a new nest now', '马上找新窝'],
    r_others: ['The others found a gap behind the pipes. You squeeze in beside them.', '同伴在管子后面找到一道缝。你挤到了它们身边。'],
    r_alone: ['Nobody is left nearby. You hide under a stoop for the day.', '附近谁也不在了。你在台阶底下躲了一整天。'],
    r_search: ['You start searching before the street wakes up.', '趁街道还没醒，你开始找新窝。'],
    wait: ['Wait by the cement', '守在水泥旁边'],
    r_wait: ['You wait by the cement until dark. Nothing opens.', '你在水泥旁守到天黑，什么也没打开。'],
    why_sealed: ['The entrance, the stash inside and the nest are all behind the cement now.', '入口、里面的存粮和窝，现在都封在水泥后面了。'],
    why_pups: ['Your pups were inside. You don\'t know what happened to them.', '你的幼崽还在里面。你不知道它们怎么样了。'],
  },
  when: (x) => {
    const h = home(x.s); if (!h || h.state !== 'ok' || x.s.travel) return false;
    const seal = x.c.sealAt(h.place, x.day);
    return !!seal && seal.from > h.since && !x.s.flags[`B09_${h.id}`];
  },
  where: (x) => home(x.s).place,
  open: (x) => {
    const h = home(x.s); const seal = x.c.sealAt(h.place, x.day);
    x.s.flags[`B09_${h.id}`] = x.day;
    h.state = 'sealed'; h.sealedAt = { day: seal.from, time: seal.time, found: x.day }; h.cacheLost = h.cache; h.cache = 0;
    x.s.counts.seals += 1;
    const lit = dependentLitter(x.s);
    if (lit && lit.homeId === h.id) { lit.unknown += lit.alive; lit.alive = 0; lit.state = 'closed'; lit.end = 'sealed'; x.s.flags.B09_pups = 1; } else x.s.flags.B09_pups = 0;
    x.s.rat.at = { place: h.place, spot: 'out' };
    return { time: 'morning', line: 'line', art: { scene: PLACES[h.place].outside ?? 'shopfront', layers: { cement: 'wet', crack: false } }, pose: 'sniff', sound: 'scrape' };
  },
  choices: [
    { id: 'others', label: 'others', when: (x) => x.s.companions.some((c) => !c.until && PLACES[c.place]?.hood === x.hood), run: (x) => {
      const why = ['why_sealed', ...(x.s.flags.B09_pups ? ['why_pups'] : [])];
      const alt = nestPlaces(x.s, x.hood).find((p) => p !== placeOf(x.s)) ?? null;
      if (alt && x.roll('others') < 0.8) { settle(x.s, alt, 'shared'); for (const c of x.s.companions) if (!c.until && PLACES[c.place]?.hood === x.hood) c.place = alt; return O('r_others', { art: { scene: 'basement', layers: { others: 2, pipe: true } }, pose: 'curl', why, key: true }); }
      x.s.rat.at = { place: placeOf(x.s), spot: 'temp' }; trail(x.s, placeOf(x.s), 'temp');
      return O('r_alone', { art: { scene: 'steps' }, pose: 'crouch', why, key: true });
    } },
    { id: 'wait', label: 'wait', hidden: true, run: (x) => {
      x.s.flags.homeless = x.day; x.s.rat.at = { place: placeOf(x.s), spot: 'temp' }; trail(x.s, placeOf(x.s), 'temp'); body(x.s, { food: -6 });
      return O('r_wait', { art: { scene: PLACES[placeOf(x.s)].outside ?? 'shopfront', layers: { cement: 'dry' } }, pose: 'crouch', why: ['why_sealed', ...(x.s.flags.B09_pups ? ['why_pups'] : [])] });
    } },
    { id: 'search', label: 'search', energy: 6, run: (x) => {
      x.s.flags.homeless = x.day; x.s.rat.at = { place: placeOf(x.s), spot: 'temp' }; trail(x.s, placeOf(x.s), 'temp');
      return O('r_search', { art: { scene: 'street', time: 'morning' }, pose: 'run', why: ['why_sealed', ...(x.s.flags.B09_pups ? ['why_pups'] : [])], key: true });
    } },
  ],
});

ev({
  id: 'B10', cat: 'B', kind: 'travel',
  text: {
    train: ['The tunnel trembles. Headlights fill it from wall to wall.', '隧道在颤动，车灯把它从这头照到那头。'],
    street: ['Headlights swing around the corner as you reach the curb.', '你刚到路边，车灯就从拐角扫了过来。'],
    wait: ['Press into the wall and wait', '贴紧墙等它过去'],
    back: ['Turn back', '折返'],
    run: ['Run for the next gap', '冲向下一个缺口'],
    dash: ['Dash across', '冲过去'],
    r_wait: ['It roars past. The air settles. You go on, a little later than you meant to.', '它轰鸣而过，风停下来。你继续赶路，比原计划晚了一点。'],
    r_back: ['You head back the way you came.', '你沿原路往回走。'],
    r_run: ['You reach the gap as the wind of the train hits the wall.', '列车带起的风撞上墙壁时，你已经钻进了缺口。'],
    r_run_hurt: ['The rush of air throws you against the rail. You limp on.', '气浪把你甩到铁轨上。你一瘸一拐地继续走。'],
    r_dash: ['You make the far curb as the tires go by.', '轮胎滚过的时候，你已经冲到了对面的路沿。'],
    r_hit: ['The car is there before you are.', '车比你先到。'],
    r_clip: ['Something clips your tail. You make it, limping.', '什么东西擦到了你的尾巴。你一瘸一拐地过去了。'],
    why_wait: ['Waiting costs part of the night. Running costs nothing, unless it goes wrong.', '等待要花掉一部分夜晚。冲过去什么也不花，除非出了岔子。'],
    why_street: ['Cars are only a danger where you are actually on the street.', '只有真的在街上，车才会构成危险。'],
  },
  when: () => false, // only on a walked leg (see the engine's legEvent)
  open: (x) => {
    const v = x.s.flags.B10_v;
    return { time: 'night', line: v, art: { scene: v === 'street' ? 'street' : 'tunnel', layers: v === 'street' ? { headlights: true, curb: true } : { lightAhead: true } }, pose: 'crouch', sound: v === 'street' ? 'car' : 'train' };
  },
  choices: [
    { id: 'wait', label: 'wait', run: (x) => O('r_wait', { slots: 1, art: { layers: x.s.flags.B10_v === 'street' ? { headlights: false } : { lightAhead: false } }, pose: 'stand', why: [x.s.flags.B10_v === 'street' ? 'why_street' : 'why_wait'] }) },
    { id: 'back', label: 'back', when: (x) => !!x.s.trip, run: (x) => { turnBack(x.s); return O('r_back', { pose: 'run' }); } },
    { id: 'run', label: 'run', when: (x) => x.s.flags.B10_v !== 'street', run: (x) => {
      if (!x.s.flags.noMini) return { mini: 'subway', params: { lanes: 2, short: true } };
      if (x.roll('rush') < 0.12 / mobility(x.s)) { injure(x.s, 'bruise', 12, 'train'); return O('r_run_hurt', { pose: 'limp', sound: 'train', why: ['why_wait'] }); }
      return O('r_run', { art: { layers: { lightAhead: false } }, pose: 'run', sound: 'train', why: ['why_wait'] });
    } },
    { id: 'dash', label: 'dash', when: (x) => x.s.flags.B10_v === 'street', run: (x) => {
      const p = 0.1 / mobility(x.s);
      const r = x.roll('car');
      if (r < p * 0.45) { body(x.s, { health: -100 }, 'traffic'); return O('r_hit', { death: 'traffic', art: { layers: { headlights: true } }, pose: 'none', sound: 'car' }); }
      if (r < p) { injure(x.s, 'tail', 18, 'traffic'); return O('r_clip', { pose: 'limp', sound: 'car', why: ['why_street'] }); }
      return O('r_dash', { pose: 'run', sound: 'car', why: ['why_street'] });
    } },
  ],
});
/** Turning back: the trip becomes the way back to where this journey started, leg by leg. */
export function turnBack(s) {
  const t = s.trip; if (!t) return;
  const done = t.legs.slice(0, t.i).reverse().map((l) => ({ from: l.to, to: l.from, r: l.r }));
  s.trip = done.length ? { target: t.origin, legs: done, i: 0, day: s.day, origin: placeOf(s), back: true } : null;
}

/* ===================================================================== C — predators, accidents, body */

ev({
  id: 'C01', cat: 'C', kind: 'local', cool: 35,
  text: {
    line: ['A cat sits at the end of the alley, watching the only way out.', '一只猫坐在巷子尽头，盯着唯一的出口。'],
    hide: ['Hide against the wall', '贴墙躲藏'],
    run: ['Drop the food and run', '丢下食物逃跑'],
    wait: ['Wait it out', '等它走'],
    r_unseen: ['The cat looks away. You slip along the wall.', '猫转开了头。你沿着墙溜走了。'],
    r_left: ['After a long time, the cat gets bored, turns round and walks off.', '过了很久，猫觉得无聊，转身走开了。'],
    r_escape: ['A rush of paws. You make the gap with a whisker to spare.', '一阵爪子扑来。你差一根胡须的距离钻进了缝。'],
    r_hurt: ['Claws catch your flank. You get away, bleeding.', '爪子划过你的侧腹。你逃掉了，在流血。'],
    r_caught: ['The cat is faster tonight.', '今晚，猫更快。'],
    why_seen: ['Seeing a cat costs nothing. Being chased does.', '看见猫不会受伤，被追才会。'],
    why_slow: ['Injured, tired or old, you are slower than you were.', '受伤、疲惫或年老，让你比从前慢。'],
    why_know: ['You know this alley\'s gaps by heart.', '你对这条巷子的每道缝都了如指掌。'],
    why_learned: ['This cat has chased you here before. It knows which gap you run for.', '这只猫在这里追过你，它知道你会往哪道缝跑。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && !isDependent(x.s) && (x.atBase || x.s.travel) && (PLACES[x.where]?.risks.cat ?? 0) > 0,
  where: (x) => (x.s.travel ? placeOf(x.s) : (knownRoutes(x.s).map((r) => r.to).concat(placeOf(x.s)).find((p) => (PLACES[p].risks.cat ?? 0) > 0.1) ?? placeOf(x.s))),
  weight: (x) => (PLACES[x.where]?.risks.cat ?? 0) * 9 * (x.s.mem[x.where]?.catAvoid ? 0.5 : 1),
  placeEvent: true,
  open: () => ({ time: 'night', line: 'line', art: { scene: 'alley', layers: { cat: 'watching', exitLight: true } }, pose: 'crouch', sound: 'paw' }),
  choices: [
    // pressed to the wall, a spotted rat is already next to a gap
    { id: 'hide', label: 'hide', run: (x) => cat(x, 0.18 + 0.35 * (1 - seasonal(PLACES[x.place].cover, x.season)), 0.14) },
    { id: 'run', label: 'run', energy: 8, run: (x) => { body(x.s, { food: -6 }); return cat(x, 1, 0.12, 'r_unseen', true); } },
    { id: 'wait', label: 'wait', run: (x) => { body(x.s, { food: -4, energy: -3 }); return cat(x, 0.22, 0, 'r_left'); } },
  ],
});
/** Another place with food one short, open way from here, that the rat knows (for going round a rival). */
function aroundTo(x) {
  if (!x.s.night || x.s.night.used >= SLOTS) return null;
  const ways = routesFrom(placeOf(x.s)).filter(({ route, to }) => route.steps === 1 && !route.long && !x.c.closed(route, x.day) && (!route.needs || learned(x.s, route.needs))
    && fam(x.s, to) >= 1 && !PLACES[to].transit).map(({ to }) => to);
  // the next place with food first; otherwise any known place round the edge
  return ways.sort((a, b) => seasonal(PLACES[b].food, x.season) - seasonal(PLACES[a].food, x.season))[0] ?? null;
}
function cat(x, pDetect, escBonus = 0, safeKey = 'r_unseen', bolted = false) {
  const s = x.s; know(s, x.place, 0.5); s.mem[x.place].catAvoid = true;
  if (x.roll('detect') >= pDetect) return O(safeKey, { art: { layers: { cat: 'away' } }, pose: 'hidden', why: ['why_seen'], calm: true });
  const famBonus = fam(s, x.place) >= 3 ? 0.08 : 0;
  // a cat that has chased you here before waits by the gap you used last time
  // (it learns from rats that bolt past it, not from ones that only got spotted)
  const chased = s.mem[x.place].chased ?? 0; if (bolted) s.mem[x.place].chased = chased + 1;
  const pEscape = Math.max(0.2, Math.min(0.85, 0.62 * mobility(s) + escBonus + famBonus - 0.12 * chased));
  body(s, { energy: -10 });
  const why = [famBonus ? 'why_know' : null, mobility(s) < 1 ? 'why_slow' : null, chased ? 'why_learned' : null].filter(Boolean);
  if (x.roll('escape') < pEscape) return O('r_escape', { art: { layers: { cat: 'pounce' } }, pose: 'run', sound: 'paw', why, key: true });
  const pCaught = (s.rat.health < 35 || stageOf(s) === 'old' || s.rat.energy < 15 || activeInjury(s) ? 0.75 : 0.5);
  if (x.roll('caught') < pCaught) { body(s, { health: -100 }, 'cat'); return O('r_caught', { death: 'cat', art: { layers: { cat: 'shadow' } }, pose: 'none', sound: 'paw', why }); }
  injure(s, 'bite', 20, 'cat');
  return O('r_hurt', { art: { layers: { cat: 'away' } }, pose: 'limp', sound: 'paw', why, key: true });
}

ev({
  id: 'C02', cat: 'C', kind: 'local', cool: 30,
  text: {
    line: ['A shadow slides across the grass. Something is circling above.', '一道影子掠过草地，有什么在头顶盘旋。'],
    back: ['Back into the bushes', '退回灌木'],
    dash: ['Dash for the next cover', '冲向另一处遮蔽'],
    r_safe: ['Under the leaves, the shadow passes.', '叶子底下，影子掠了过去。'],
    r_exposed: ['The bushes are bare. You press flat and the shadow passes, slowly.', '灌木光秃秃的。你贴在地上，影子慢慢掠过。'],
    r_dash: ['You reach the bench as the shadow drops behind you.', '影子在你身后落下时，你冲到了长椅下。'],
    r_talon: ['Talons rake your back. You tear free into the hedge.', '爪子划过你的背。你挣脱着钻进了绿篱。'],
    r_taken: ['The shadow drops, and the grass is empty.', '影子落下，草地上空无一物。'],
    why_cover: ['How much cover is left decides how visible you are.', '剩下多少遮蔽，决定了你有多显眼。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && x.atBase && !!openPlace(x),
  where: (x) => openPlace(x),
  weight: (x) => (x.c.leafCleared(x.where, x.day) ? 3.5 : 1.6),
  placeEvent: true,
  open: (x) => ({ time: 'day', line: 'line', art: { scene: PLACES[x.where].scene, layers: { hawk: 'shadow' } }, pose: 'crouch', sound: 'hawk' }),
  choices: [
    { id: 'back', label: 'back', run: (x) => {
      const cover = seasonal(PLACES[x.place].cover, x.season) * (x.c.leafCleared(x.place, x.day) ? 0.4 : 1);
      if (cover >= 0.5) return O('r_safe', { art: { layers: { hawk: 'gone', bushes: true } }, pose: 'hidden', why: ['why_cover'], calm: true });
      return hawk(x, 0.35 * (1 - cover), 'r_exposed');
    } },
    { id: 'dash', label: 'dash', energy: 8, run: (x) => hawk(x, 0.22 / mobility(x.s), 'r_dash') },
  ],
});
/** A park, a garden or the waterfront: here, or one the rat knows in this neighbourhood. */
const OPEN = ['lm_park', 'bx_garden', 'bk_water'];
function openPlace(x) {
  if (OPEN.includes(placeOf(x.s))) return placeOf(x.s);
  return OPEN.find((p) => PLACES[p].hood === x.hood && fam(x.s, p) >= 1) ?? null;
}
function hawk(x, p, okKey) {
  if (x.roll('hawk') >= p) return O(okKey, { art: { layers: { hawk: 'gone' } }, pose: okKey === 'r_dash' ? 'run' : 'hidden', why: ['why_cover'] });
  if (x.roll('taken') < (x.s.rat.health < 40 || stageOf(x.s) === 'old' ? 0.55 : 0.32)) { body(x.s, { health: -100 }, 'hawk'); return O('r_taken', { death: 'hawk', art: { layers: { hawk: 'low' } }, pose: 'none', sound: 'hawk' }); }
  injure(x.s, 'talon', 22, 'hawk'); return O('r_talon', { art: { layers: { hawk: 'gone' } }, pose: 'limp', sound: 'hawk', why: ['why_cover'], key: true });
}

ev({
  id: 'C03', cat: 'C', kind: 'local', cool: 30,
  text: {
    line: ['A tag jingles. Behind the fence, a dog has caught your smell.', '狗牌叮当作响。围栏那边，一只狗闻到了你的味道。'],
    line_park: ['A dog off its leash comes nose-first through the grass.', '一只没拴绳的狗把鼻子贴着草地冲了过来。'],
    leave: ['Leave the food', '放弃食物'],
    gap: ['Slip out through the gap you know', '从熟悉的缝退开'],
    freeze: ['Freeze under the deck', '在木平台下一动不动'],
    r_leave: ['You leave the compost to the dog\'s barking.', '你把堆肥箱留给了狗叫声。'],
    r_gap: ['Through the gap and gone. The dog is still at the fence.', '钻过缝就没影了，狗还在围栏那边。'],
    r_freeze: ['The fence holds. The dog barks itself out.', '围栏挡住了它。狗叫累了。'],
    r_chased: ['The gate is open. The dog is through it, and you run.', '门开着，狗冲了过来，你拼命跑。'],
    r_bitten: ['Teeth close on your leg, then let go.', '牙齿咬住你的腿，又松开了。'],
    why_fence: ['Whether the fence is whole decides whether the dog can follow.', '围栏完不完好，决定了狗能不能追过来。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && x.atBase && (x.hood === 'sg' || !!openPlace(x)),
  where: (x) => (x.hood === 'sg' ? 'sg_slope' : openPlace(x)),
  weight: (x) => (x.c.dog(x.where, x.day) ? 4 : 0.8),
  placeEvent: true,
  open: (x) => ({ time: 'night', line: x.hood === 'sg' ? 'line' : 'line_park', art: { scene: PLACES[x.where].scene, variant: x.hood === 'sg' ? 'fence' : undefined, layers: { dog: x.hood === 'sg' ? 'fence' : 'near', fenceGap: x.c.fenceGap('sg_slope', x.day) } }, pose: 'crouch', sound: x.hood === 'sg' ? 'tag' : 'bark' }),
  choices: [
    { id: 'leave', label: 'leave', run: (x) => { body(x.s, { food: -5 }); return O('r_leave', { pose: 'run', sound: 'bark', why: ['why_fence'] }); } },
    { id: 'gap', label: 'gap', when: (x) => x.hood === 'sg' && knowsExit(x.s, 'sg_slope', 'gap'), run: (x) => { body(x.s, { food: 5 }); return O('r_gap', { art: { layers: { fenceGap: true } }, pose: 'run', why: ['why_fence'], calm: true }); } },
    { id: 'freeze', label: 'freeze', run: (x) => {
      const reachable = x.hood !== 'sg' || x.c.fenceGap('sg_slope', x.day);
      if (x.hood === 'sg') learnExit(x.s, 'sg_slope', 'gap');
      if (!reachable || x.roll('dog') > 0.4) return O('r_freeze', { pose: 'hidden', why: ['why_fence'] });
      body(x.s, { energy: -12 });
      if (x.roll('bite') < 0.3 / mobility(x.s)) { injure(x.s, 'bite', 16, 'dog'); return O('r_bitten', { art: { layers: { dog: 'lunge' } }, pose: 'limp', sound: 'bark', why: ['why_fence'] }); }
      return O('r_chased', { art: { layers: { dog: 'lunge' } }, pose: 'run', sound: 'bark', why: ['why_fence'] });
    } },
  ],
});

ev({
  id: 'C04', cat: 'C', kind: 'urgent',
  text: {
    line: ['Against the familiar wall sits something new: wood, wire, peanut butter.', '熟悉的墙根多了个新东西：木板、铁丝，和花生酱的味道。'],
    line_known: ['The trap is still by the wall. The bait smells fresh.', '捕鼠夹还在墙边，诱饵闻起来是新的。'],
    around: ['Go around the strange object', '绕开这个怪东西'],
    food: ['Go for the food', '去够食物'],
    r_around: ['You give it a wide berth. You\'ll remember it.', '你远远绕开了它。你会记住它的。'],
    r_near: ['You lick the bait. The bar slams down behind you.', '你舔了一口诱饵，铁杆在你身后砸下。'],
    r_hurt: ['Something snaps on your foot. You tear free.', '有东西夹住了你的脚。你挣脱了出来。'],
    r_dead: ['The trap snaps.', '捕鼠夹合上了。'],
    why_trap: ['A trap set where you feed stays until someone takes it away.', '设在你觅食处的夹子，会一直留到有人拿走它。'],
    r_near_again: ['Again the bar slams down a hair behind you. Your luck is wearing thin.', '铁杆又一次在你身后一丝之隔砸下。你的运气快用完了。'],
    why_again: ['Each time you go back to the same trap, the odds are worse than the last.', '每回到同一个夹子一次，胜算就比上一次更低。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && !x.s.trip && !isDependent(x.s) && !!trapPlace(x),
  placeEvent: true,
  where: (x) => trapPlace(x),
  open: (x) => { const t = x.c.trap(x.where, x.day); x.s.flags[`C04_${t.place}_${t.from}_${x.day}`] = 1; x.s.flags.lastTrapCard = x.day; return { time: 'night', line: x.s.mem[x.where]?.trap ? 'line_known' : 'line', art: { scene: PLACES[x.where].scene, layers: { trap: 'set', wall: true } }, pose: 'sniff', sound: 'creak' }; },
  choices: [
    { id: 'around', label: 'around', run: (x) => { know(x.s, x.place, 0); x.s.mem[x.place].trap = true; return O('r_around', { art: { layers: { trap: 'set' } }, pose: 'sniff', why: ['why_trap'], calm: true }); } },
    { id: 'food', label: 'food', run: (x) => {
      // Every reach for this trap's bait is a new gamble, and the odds get worse each time:
      // whoever set it re-baits and re-sets it, and a rat that got away once grows bolder.
      know(x.s, x.place, 0); x.s.mem[x.place].trap = true;
      const t = x.c.trap(x.place, x.day); const key = `trapTries_${x.place}_${t?.from ?? 0}`;
      const tries = x.s.flags[key] ?? 0; x.s.flags[key] = tries + 1;
      const weak = activeInjury(x.s) || stageOf(x.s) === 'old' || x.s.rat.health < 40;
      const pSnap = Math.min(0.85, (0.38 + 0.14 * tries) / mobility(x.s));
      if (x.roll('snap') < pSnap) {
        // a snap trap is built to kill; a quick, healthy rat sometimes gets only a foot caught
        if (x.roll('fatal') < (weak ? 0.8 : 0.55)) { body(x.s, { health: -100 }, 'trap'); return O('r_dead', { death: 'trap', art: { layers: { trap: 'sprung' } }, pose: 'none', sound: 'snap' }); }
        injure(x.s, 'trap', 26, 'trap'); return O('r_hurt', { art: { layers: { trap: 'sprung' } }, pose: 'limp', sound: 'snap', why: ['why_trap', ...(tries ? ['why_again'] : [])], key: true });
      }
      body(x.s, { food: 8 }); return O(tries ? 'r_near_again' : 'r_near', { art: { layers: { trap: 'sprung' } }, pose: 'run', sound: 'snap', why: ['why_trap', ...(tries ? ['why_again'] : [])] });
    } },
  ],
});
function trapPlace(x) {
  const places = [placeOf(x.s), ...nightlySupply(x.s).places];
  const p = places.find((q) => x.c.trap(q, x.day) && (fam(x.s, q) >= 1 || q === placeOf(x.s)));
  if (!p) return null;
  const t = x.c.trap(p, x.day);
  // the first night it is there is news; after that, only now and then
  const seenBefore = Object.keys(x.s.flags).some((k) => k.startsWith(`C04_${p}_${t.from}`));
  if (seenBefore && (x.day - (x.s.flags.lastTrapCard ?? -99) < 40 || x.roll('trapnight') > 0.15)) return null;
  return p;
}

ev({
  id: 'C05', cat: 'C', kind: 'urgent',
  text: {
    line: ['A black box has appeared by the wall. Sweet smell, small door.', '墙边出现了一个黑盒子，气味甜甜的，开着个小门。'],
    avoid: ['Avoid it', '避开它'],
    other: ['Find other food', '另找食物'],
    near: ['Keep foraging nearby', '在附近继续觅食'],
    r_avoid: ['You keep your distance from the box.', '你和这个盒子保持距离。'],
    r_other: ['A longer walk, a cleaner meal.', '多走一段路，吃得干净些。'],
    r_ate: ['You eat. It tastes sweet.', '你吃了。味道是甜的。'],
    r_near: ['You eat around the box and leave.', '你在盒子周围吃了些别的，然后离开。'],
    why_box: ['A box only harms you if you eat from it. Its effects may come days later.', '盒子只有被吃了才会伤人，效果可能几天后才出现。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && !x.s.trip && !isDependent(x.s) && !!baitPlace(x),
  placeEvent: true,
  where: (x) => baitPlace(x),
  open: (x) => { const b = x.c.bait(x.where, x.day); x.s.flags[`C05_${b.place}_${b.from}`] = x.day; return { time: 'night', line: 'line', art: { scene: PLACES[x.where].scene, layers: { bait: true, wall: true } }, pose: 'sniff', sound: 'creak' }; },
  choices: [
    { id: 'avoid', label: 'avoid', run: (x) => { know(x.s, x.place, 0); x.s.mem[x.place].bait = true; return O('r_avoid', { art: { layers: { bait: true } }, pose: 'sniff', why: ['why_box'], calm: true }); } },
    { id: 'other', label: 'other', energy: 6, run: (x) => { x.s.mem[x.place].bait = true; body(x.s, { food: 10 }); return O('r_other', { art: { scene: 'street' }, pose: 'eat', sound: 'chew', why: ['why_box'] }); } },
    { id: 'near', label: 'near', run: (x) => {
      body(x.s, { food: 12 });
      if (x.roll('ingest') < 0.5) { x.s.rat.poison = { day: x.day, onset: x.day + 3 + Math.floor(x.roll('onset') * 4), state: 'latent', dose: 1 }; return O('r_ate', { art: { layers: { bait: 'open' } }, pose: 'eat', why: ['why_box'] }); }
      return O('r_near', { art: { layers: { bait: true } }, pose: 'eat', why: ['why_box'] });
    } },
  ],
});
function baitPlace(x) {
  const p = [placeOf(x.s), ...nightlySupply(x.s).places].find((q) => { const b = x.c.bait(q, x.day); return b && (fam(x.s, q) >= 1 || q === placeOf(x.s)) && !x.s.flags[`C05_${q}_${b.from}`]; });
  return p ?? null;
}

ev({
  id: 'C05B', cat: 'C', kind: 'urgent',
  text: {
    line: ['Days later, you\'re slow. A scratch won\'t stop bleeding.', '几天后，你变得迟缓。一道小擦伤血流不止。'],
    rest: ['Rest in a dry corner', '在干燥的角落休息'],
    keep: ['Keep looking for food', '继续找吃的'],
    r_rest: ['You lie still for days. Slowly, the bleeding stops.', '你一连几天躺着不动。慢慢地，血止住了。'],
    r_keep: ['You find a little food. The weakness stays.', '你找到了一点吃的，可那股虚弱一直在。'],
    r_dead: ['You\'re too slow to get back up.', '你慢得再也站不起来了。'],
    why_poison: ['This is the sweet food from the black box.', '这是黑盒子里那份甜食造成的。'],
  },
  when: (x) => x.s.rat.poison?.state === 'latent' && x.day >= x.s.rat.poison.onset,
  open: (x) => { x.s.rat.poison.state = 'sick'; return { time: 'day', line: 'line', art: { scene: 'nest' }, pose: 'crouch', cue: 'hurt', sound: 'heartbeat' }; },
  choices: [
    { id: 'rest', label: 'rest', run: (x) => poisonOutcome(x, 0.38, 'r_rest') },
    { id: 'keep', label: 'keep', run: (x) => { body(x.s, { food: 8 }); return poisonOutcome(x, 0.5, 'r_keep'); } },
  ],
});
function poisonOutcome(x, pDie, okKey) {
  const s = x.s;
  if (x.roll('poison') < pDie + (s.rat.health < 40 ? 0.15 : 0)) { body(s, { health: -100 }, 'poison'); s.rat.poison.state = 'fatal'; return O('r_dead', { death: 'poison', pose: 'curl', why: ['why_poison'] }); }
  body(s, { health: -25, energy: -20 }, 'poison'); s.rat.poison.state = 'recovering'; s.rat.poison.until = x.day + 14;
  return O(okKey, { pose: 'curl', why: ['why_poison'], key: true });
}

ev({
  id: 'C06', cat: 'C', kind: 'urgent',
  text: {
    line: ['Your leg won\'t take your weight. Every step pulls.', '你的腿撑不住身体，每一步都在扯着疼。'],
    rest: ['Rest', '休息'],
    short: ['Take the short way', '只走近路'],
    keep: ['Keep foraging', '带伤继续找食'],
    r_rest: ['You stay in. The swelling goes down a little.', '你待在窝里，肿消了一点。'],
    r_short: ['Only the nearest bins tonight.', '今晚只去最近的垃圾桶。'],
    r_keep: ['You limp to the alley and back. It hurts more now.', '你一瘸一拐去了趟巷子又回来，现在疼得更厉害了。'],
    r_keep_ok: ['You limp to the alley and back. It holds.', '你一瘸一拐去了趟巷子又回来，伤还撑得住。'],
    why_leg: ['An injured leg makes every route longer and every chase harder.', '受伤的腿让每条路更远，每次逃跑更难。'],
  },
  when: (x) => { const i = activeInjury(x.s); return !!i && i.state === 'fresh' && i.severity >= 12 && x.day - i.day >= 1 && !i.carded && !x.s.travel; },
  open: (x) => { activeInjury(x.s).carded = true; return { time: 'night', line: 'line', art: { scene: homeOk(x.s) ? 'nest' : 'street' }, pose: 'limp', cue: 'hurt', sound: 'heartbeat' }; },
  choices: [
    { id: 'rest', label: 'rest', run: (x) => { body(x.s, { energy: 15, food: -8 }); activeInjury(x.s).state = 'healing'; return O('r_rest', { pose: 'curl', why: ['why_leg'], calm: true }); } },
    { id: 'short', label: 'short', run: (x) => { body(x.s, { food: 8 }); activeInjury(x.s).state = 'healing'; return O('r_short', { art: { scene: 'street' }, pose: 'limp', why: ['why_leg'] }); } },
    { id: 'keep', label: 'keep', run: (x) => {
      body(x.s, { food: 18 });
      if (x.roll('worse') < 0.35) { activeInjury(x.s).state = 'infected'; activeInjury(x.s).carded = false; return O('r_keep', { art: { scene: 'alley' }, pose: 'limp', why: ['why_leg'] }); }
      return O('r_keep_ok', { art: { scene: 'alley' }, pose: 'limp', why: ['why_leg'] });
    } },
  ],
});

ev({
  id: 'C07', cat: 'C', kind: 'urgent',
  text: {
    wound: ['The old bite is hot and swollen.', '旧咬伤又热又肿。'],
    breath: ['Your breath rattles. The cold won\'t leave your chest.', '你的呼吸带着杂音，胸口的寒意散不去。'],
    rest: ['Rest in the dry nest', '在干窝里休息'],
    short: ['Make shorter trips', '缩短行程'],
    near: ['Find food nearby', '在近处找吃的'],
    r_better: ['After a week of rest, it eases.', '休息了一个星期，好转了。'],
    r_same: ['It doesn\'t get better. It doesn\'t get worse.', '没有好转，也没有变坏。'],
    r_worse: ['It\'s worse. You\'re weaker every night.', '更糟了。你一夜比一夜虚弱。'],
    why_dry: ['A dry, warm nest gives a body the best chance.', '干燥温暖的窝，给身体最好的机会。'],
    why_wet: ['Wet and cold keep it from healing.', '湿冷让它好不了。'],
  },
  when: (x) => !x.s.travel && ((activeInjury(x.s)?.state === 'infected' && !activeInjury(x.s).carded) || (x.s.rat.illness && !x.s.rat.illness.carded)),
  open: (x) => {
    const inj = activeInjury(x.s); const wound = inj?.state === 'infected' && !inj.carded;
    if (wound) inj.carded = true; else x.s.rat.illness.carded = true;
    x.s.flags.C07_v = wound ? 'wound' : 'breath';
    return { time: 'night', line: wound ? 'wound' : 'breath', art: { scene: homeOk(x.s) ? 'nest' : 'basement' }, pose: wound ? 'limp' : 'shiver', cue: 'hurt', sound: wound ? 'heartbeat' : 'breath' };
  },
  choices: [
    { id: 'rest', label: 'rest', when: (x) => homeOk(x.s), run: (x) => sickness(x, 0.65, 0.08, { energy: 12, food: -8 }) },
    { id: 'short', label: 'short', run: (x) => sickness(x, 0.4, 0.15, { food: 4 }) },
    { id: 'near', label: 'near', run: (x) => sickness(x, 0.25, 0.3, { food: 14 }) },
  ],
});
function sickness(x, pBetter, pWorse, d) {
  const s = x.s; body(s, d);
  const wet = s.rat.wet > 0 || (homeOk(s) && PLACES[home(s).place].low && city(s).rain(x.day));
  const r = x.roll('course');
  const target = s.flags.C07_v === 'wound' ? activeInjury(s) : s.rat.illness;
  if (r < pBetter && !wet) { if (s.flags.C07_v === 'wound') target.state = 'healing'; else target.trend = -1; return O('r_better', { pose: 'curl', why: ['why_dry'], calm: true }); }
  if (r > 1 - pWorse - (wet ? 0.15 : 0)) { body(s, { health: -14 }, s.flags.C07_v === 'wound' ? 'injury' : 'illness'); if (target) target.trend = 1; return O('r_worse', { pose: 'shiver', why: [wet ? 'why_wet' : 'why_dry'] }); }
  return O('r_same', { pose: 'crouch', why: [wet ? 'why_wet' : 'why_dry'] });
}

ev({
  id: 'C08', cat: 'C', kind: 'urgent',
  text: {
    hunger: ['Your ribs show. You haven\'t eaten properly in days.', '肋骨都露出来了。你已经好几天没好好吃过东西。'],
    thirst: ['Your tongue sticks. Nothing to drink for days.', '舌头发黏。好几天没喝到水了。'],
    cold: ['Your paws are numb. You can\'t get warm.', '爪子冻得发麻，怎么也暖不过来。'],
    weak: ['Hungry, cold and slow. Something has to change.', '又饿又冷又迟缓。必须改变点什么了。'],
    stash: ['Use your stash', '动用存粮'],
    shelter: ['Find shelter nearby', '寻找附近的庇护'],
    save: ['Save your strength', '保存体力'],
    r_stash: ['You eat what you saved. It buys a few nights.', '你吃掉了存下的食物，能撑几晚。'],
    r_shelter: ['Warm pipes, a borrowed corner. You stop shivering.', '暖管旁借来的角落。你不再发抖了。'],
    r_save: ['You stay still and pick at what\'s closest.', '你一动不动，只捡最近的吃。'],
    round: ['One slow round of the bins', '慢慢去垃圾桶转一圈'],
    r_round: ['One slow round, and something to eat at the end of it.', '慢慢转了一圈，最后总算吃上了东西。'],
    r_round_hurt: ['A slow round. A shoe catches you on the way back.', '慢慢转了一圈，回来的路上被一只鞋踢中了。'],
    why_order: ['Hunger, thirst and cold add up. The body keeps the score.', '饥饿、口渴和寒冷会叠加。身体都记着账。'],
  },
  when: (x) => {
    const r = x.s.rat; if (isDependent(x.s) || x.s.travel) return false;
    const needs = r.food < 20 || r.water < 20;
    // weakness from age alone is shown by D10 and the body, not by a warning every fortnight
    const gap = !needs && stageOf(x.s) === 'old' && !r.illness && !activeInjury(x.s) ? 60 : 15;
    return x.day - x.s.lastWarn >= gap && (needs || r.health < 30);
  },
  open: (x) => {
    const r = x.s.rat; x.s.lastWarn = x.day;
    const cold = x.season === 'winter' && (!homeOk(x.s) || home(x.s).insulation < 45);
    const v = [r.food < 20, r.water < 20, cold].filter(Boolean).length >= 2 || r.health < 30 ? 'weak' : r.water < 20 ? 'thirst' : r.food < 20 ? 'hunger' : 'cold';
    x.s.flags.C08_v = v;
    return { time: 'night', line: v, art: { scene: homeOk(x.s) ? 'nest' : 'street', layers: { emptyBox: true } }, pose: v === 'cold' ? 'shiver' : 'crouch', cue: v === 'thirst' ? 'thirsty' : v === 'cold' ? 'cold' : 'hungry', sound: 'heartbeat' };
  },
  choices: [
    { id: 'stash', label: 'stash', when: (x) => atHome(x.s) && cache(x.s) >= 8, run: (x) => { const h = home(x.s); const t = Math.min(h.cache, 35); h.cache -= t; body(x.s, { food: t, water: 6 }); return O('r_stash', { art: { scene: 'nest', layers: { cache: h.cache ? 'small' : false } }, pose: 'eat', sound: 'chew', why: ['why_order'] }); } },
    { id: 'shelter', label: 'shelter', energy: 6, when: (x) => nestPlaces(x.s, x.hood).some((p) => PLACES[p].warm || p === home(x.s)?.place), run: (x) => {
      const p = nestPlaces(x.s, x.hood).find((q) => PLACES[q].warm) ?? home(x.s).place;
      if (p !== home(x.s)?.place) { moveTo(x.s, p, 'temp'); trail(x.s, p, 'temp'); }
      body(x.s, { health: 6, water: 8 }); return O('r_shelter', { art: { scene: 'basement', layers: { boiler: true, pipe: true } }, pose: 'curl', sound: 'boiler', why: ['why_order'] });
    } },
    { id: 'save', label: 'save', run: (x) => { body(x.s, { energy: 12, food: 8, water: 8 }); return O('r_save', { pose: 'crouch', why: ['why_order'] }); } },
    { id: 'round', label: 'round', energy: 6, hidden: true, run: (x) => {
      body(x.s, { food: 16, water: 10, energy: -4 });
      if (x.roll('round') < 0.15) { injure(x.s, 'scrape', 8, 'people'); return O('r_round_hurt', { art: { scene: 'street' }, pose: 'limp', why: ['why_order'] }); }
      return O('r_round', { art: { scene: 'street' }, pose: 'eat', sound: 'chew', why: ['why_order'] });
    } },
  ],
});

/* ===================================================================== D — group, family, moving, time */

ev({
  id: 'D02', cat: 'D', kind: 'story', once: true,
  text: {
    line: ['The others from your nest start slipping out each night.', '和你同窝的伙伴，开始每晚溜出去。'],
    stay: ['Stay with your birth group', '留在出生的群体'],
    alone: ['Explore alone', '独自探索'],
    r_stay: ['You learn the block by following their tails.', '你跟着它们的尾巴，认熟了这片街区。'],
    r_alone: ['Alone, you find a door none of the others know.', '独自一人，你发现了一扇其他伙伴都不知道的门。'],
  },
  when: (x) => ageOf(x.s) >= AGE.independent && ageOf(x.s) < AGE.independent + 25 && !x.s.travel,
  open: () => ({ time: 'night', line: 'line', art: { layers: { others: 3, entranceLight: true } }, pose: 'peek', sound: 'squeak' }),
  choices: [
    { id: 'stay', label: 'stay', run: (x) => {
      for (const c of x.s.companions) if (c.kind === 'sibling') c.kind = 'colony';
      for (const { to } of knownRoutes(x.s, x.s.birth.place)) know(x.s, to, 1);
      learn(x.s, 'birthGroup');
      return O('r_stay', { art: { scene: PLACES[x.s.birth.place].outside ?? 'street', layers: { others: 3 } }, pose: 'run', calm: true });
    } },
    { id: 'alone', label: 'alone', run: (x) => {
      loseCompanions(x.s, 'sibling'); x.s.solitudeFrom = x.day;
      const opts = routesFrom(x.s.birth.place).map((r) => r.to).filter((p) => !PLACES[p].transit);
      const far = opts.flatMap((p) => routesFrom(p).map((r) => r.to)).filter((p) => !PLACES[p].transit && fam(x.s, p) < 1 && p !== x.s.birth.place);
      const pick = far[Math.floor(x.roll('door') * far.length)] ?? opts[0];
      if (pick) know(x.s, pick, 2);
      learn(x.s, 'explorer');
      return O('r_alone', { art: { scene: PLACES[pick]?.scene ?? 'street' }, pose: 'sniff', key: true });
    } },
  ],
});

ev({
  id: 'D03', cat: 'D', kind: 'local', cool: 40,
  text: {
    line: ['Another rat got to the bag first. It turns to face you.', '另一只老鼠先到了袋子边，它转过身来对着你。'],
    back: ['Back off', '退让'],
    share: ['Eat side by side', '一起吃'],
    fight: ['Fight for it', '争抢'],
    r_back: ['You wait. There\'s a crust left when it goes.', '你等着。它走后，还剩一块面包皮。'],
    r_share: ['You eat at opposite ends of the same bag.', '你们各占袋子一头吃着。'],
    r_share_friend: ['Opposite ends of the same bag, then the same way home.', '你们各占袋子一头，吃完又一起往回走。'],
    r_win: ['Teeth, a squeal, and the bag is yours.', '一阵撕咬和尖叫，袋子归你了。'],
    r_lose: ['It\'s bigger than you thought.', '它比你想象的大。'],
    around: ['Go round the edge to the next place', '沿着边上绕到下一处'],
    r_around: ['You keep to the fence and the shadows and leave it the bag. You come out at {place}, with nobody behind you.', '你贴着围栏和阴影绕开，把袋子留给它。你从{place}出来，身后没有谁跟着。'],
    why_around: ['A fight costs blood. A way round costs only a stretch of the night.', '打架要流血，绕路只花一段时间。'],
  },
  when: (x) => stageAtLeast(x.s, 'young') && x.atBase && LIVING.includes(x.hood),
  where: (x) => (seasonal(PLACES[placeOf(x.s)].food, x.season) >= 4 ? placeOf(x.s) : foodPlacesNear(x.s)[0] ?? placeOf(x.s)),
  placeEvent: true,
  open: () => ({ time: 'night', line: 'line', art: { scene: 'alley', layers: { bags: true, rival: true } }, pose: 'stand', sound: 'squeak' }),
  choices: [
    { id: 'back', label: 'back', run: (x) => { body(x.s, { food: 4 }); return O('r_back', { pose: 'crouch', calm: true }); } },
    { id: 'share', label: 'share', run: (x) => {
      body(x.s, { food: 12 });
      if (x.roll('friend') < 0.4) { addCompanion(x.s, 'colony'); return O('r_share_friend', { art: { layers: { bags: true, others: 1 } }, pose: 'eat', key: true }); }
      return O('r_share', { art: { layers: { bags: true, rival: true } }, pose: 'eat', calm: true });
    } },
    { id: 'around', label: 'around', energy: 4, when: (x) => aroundTo(x) != null, run: (x) => {
      const to = aroundTo(x); moveTo(x.s, to, 'out'); know(x.s, to, 0.5); body(x.s, { food: seasonal(PLACES[to].food, x.season) >= 3 ? 8 : 0, energy: -3 });
      return O('r_around', { p: { place: { k: `place.${to}` } }, slots: 1, art: { scene: PLACES[to].scene, layers: { fence: true } }, pose: 'run', ach: ['room_at_the_fence'], why: ['why_around'], key: true });
    } },
    { id: 'fight', label: 'fight', energy: 10, run: (x) => {
      const p = 0.55 * (x.s.rat.health / 80) * mobility(x.s);
      if (x.roll('fight') < p) { body(x.s, { food: 22 }); if (x.roll('bite') < 0.3) injure(x.s, 'bite', 10, 'fight'); return O('r_win', { pose: 'eat', sound: 'squeak' }); }
      injure(x.s, 'bite', 16, 'fight'); return O('r_lose', { pose: 'limp', sound: 'squeak', key: true });
    } },
  ],
});

ev({
  id: 'D04', cat: 'D', kind: 'local', cool: 35,
  text: {
    line: ['A rat lingers near your trail. Its scent is everywhere you go.', '一只老鼠总在你的路线附近徘徊，你走到哪儿都闻得到它。'],
    line_seek: ['Other rats have passed here tonight. One trail is fresh.', '今晚有别的老鼠经过这里，其中一条气味还是新的。'],
    approach: ['Follow the scent', '循着气味去'],
    r_rival: ['Another male is already there. He is bigger, and he lets you know it.', '另一只公鼠已经在那儿了。它比你大，也让你明白了这一点。'],
    r_rival_win: ['Another male is there first. You stand your ground, and he leaves.', '另一只公鼠先到了。你寸步不让，它走了。'],
    why_paternity: ['A male never knows for sure which pups are his. Only a mate who stays makes it certain.', '公鼠永远无法确定哪些幼崽是自己的，只有留下来的伴侣才能让这件事确定。'],
    why_conceive: ['Meeting, mating and a litter are three different things. Not every mating starts one.', '相遇、交配和怀孕是三回事，并不是每次交配都会怀孕。'],
    later: ['Give it space', '先等等'],
    alone: ['Keep to yourself', '继续独自生活'],
    r_mated: ['Two nights of chasing. Then the scent moves on.', '追逐了两夜，然后那股气味走远了。'],
    r_mated_f: ['You find each other by the drain, and then it\'s gone.', '你们在排水口边相遇，然后它就走了。'],
    r_nomatch: ['The other rat slips away into the dark.', '那只老鼠钻进黑暗里，不见了。'],
    r_pair: ['The other rat follows you home, and stays.', '那只老鼠跟着你回了家，留了下来。'],
    r_later: ['Not tonight. There will be other nights.', '不是今晚。还会有别的夜晚。'],
    r_alone: ['You keep your own paths.', '你继续走自己的路。'],
    why_body: ['Thin or hurt, you\'re less likely to be chosen.', '瘦弱或受伤的时候，更不容易被选中。'],
  },
  when: (x) => isMature(x.s) && x.atBase && !x.s.family.pregnancy && !dependentLitter(x.s) && condition(x.s) > 40 && x.day - (x.s.flags.solitaryChoice ?? -999) > 90 && (PLACES[placeOf(x.s)].colony || hasCompanions(x.s)),
  weight: (x) => (isWarmSeason(x.s) ? 1 : x.season === 'winter' ? 0.2 : 0.6),
  open: (x) => ({ time: 'night', line: x.s.card?.type === 'map' || x.s.night?.local?.mate ? 'line_seek' : 'line', art: { scene: PLACES[placeOf(x.s)].scene === 'nest' ? PLACES[placeOf(x.s)].outside : undefined, layers: { stranger: true } }, pose: 'sniff', sound: 'squeak' }),
  choices: [
    { id: 'approach', label: 'approach', energy: 6, run: (x) => {
      const s = x.s; s.family.encounters.push({ day: x.day, place: x.place });
      // a male meets the other males first
      if (s.rat.sex === 'male' && x.roll('rival') < 0.35) {
        const win = x.roll('contest') < 0.45 * (s.rat.health / 80) * mobility(s);
        if (!win) { if (x.roll('bite') < 0.4) injure(s, 'bite', 10, 'fight'); return O('r_rival', { art: { layers: { rival: true } }, pose: 'crouch', sound: 'squeak', why: ['why_body'] }); }
      }
      const p = condition(s) > 55 && !activeInjury(s) ? 0.75 : 0.4;
      if (x.roll('match') >= p) return O('r_nomatch', { pose: 'sniff', why: ['why_body'] });
      s.family.matings.push({ day: x.day, place: x.place });
      if ((s.flags.longAlone || stageOf(s) === 'old') && homeOk(s) && x.roll('pair') < 0.4) {
        const c = addCompanion(s, 'mate', home(s).place); c.place = home(s).place; s.family.paired = x.day;
        if (s.rat.sex === 'female' && x.roll('conceive') < 0.75) { const due = x.day + AGE.gestation[0] + Math.floor(x.roll('due') * 3); s.family.conceptions.push({ day: x.day, due }); s.family.pregnancy = { since: x.day, due, place: x.place }; }
        return O('r_pair', { art: { scene: 'nest', layers: { others: 1 } }, pose: 'curl', key: true });
      }
      if (s.rat.sex === 'female' && x.roll('conceive') < 0.75) {
        const due = x.day + AGE.gestation[0] + Math.floor(x.roll('due') * 3);
        s.family.conceptions.push({ day: x.day, due });
        s.family.pregnancy = { since: x.day, due, place: x.place };
      }
      return O(s.rat.sex === 'female' ? 'r_mated_f' : 'r_mated', { pose: 'stand', calm: true, why: [s.rat.sex === 'male' ? 'why_paternity' : 'why_conceive'] });
    } },
    { id: 'later', label: 'later', run: () => O('r_later', { pose: 'sniff', calm: true }) },
    { id: 'alone', label: 'alone', run: (x) => { x.s.flags.solitaryChoice = x.day; return O('r_alone', { pose: 'run', calm: true }); } },
  ],
});

ev({
  id: 'D05P', cat: 'D', kind: 'urgent',
  text: {
    damp: ['The bedding is damp, and the pups are due soon.', '垫草是潮的，幼崽就要出生了。'],
    dry: ['The pups are due soon. The nest is dry, for now.', '幼崽就要出生了。窝里暂时还是干的。'],
    nonest: ['The pups are due soon, and you have no nest.', '幼崽就要出生了，可你还没有窝。'],
    dry_: ['Prepare a dry nest', '准备干燥的窝'],
    forage: ['Forage nearby', '在附近觅食'],
    find: ['Look for a nest', '去找个窝'],
    r_dry: ['Fresh paper, dry leaves, higher than before. The nest is ready.', '新纸片、干树叶，铺得比以前高。窝准备好了。'],
    r_forage: ['You eat for more than one. The nest stays as it is.', '你吃的是好几张嘴的份。窝还是老样子。'],
    r_find: ['You have a few nights. The map is open.', '你还有几个晚上。地图已经打开。'],
    why_where: ['Where they are born decides how cold and wet their first nights are, and how hard they are to move.', '在哪里出生，决定了它们最初几夜有多冷多湿，以及以后搬起来有多难。'],
  },
  when: (x) => !!x.s.family.pregnancy && x.day >= x.s.family.pregnancy.due - 3 && x.day < x.s.family.pregnancy.due && !x.s.family.pregnancy.warned,
  where: (x) => placeOf(x.s),
  open: (x) => {
    const pr = x.s.family.pregnancy; pr.warned = x.day;
    const h = homeOk(x.s) ? home(x.s) : null;
    const v = !h ? 'nonest' : (PLACES[h.place].low || h.insulation < 50 || (x.s.flags.lastWet ?? -99) > x.day - 20) && !h.floodproof ? 'damp' : 'dry';
    x.s.flags.D05P_v = v;
    return { time: 'night', line: v, art: { scene: h ? 'nest' : PLACES[placeOf(x.s)].scene, layers: v === 'damp' ? { damp: true, bedding: true } : v === 'dry' ? { bedding: 'thick' } : {} }, pose: 'curl', sound: 'heartbeat' };
  },
  choices: [
    { id: 'dry_', label: 'dry_', energy: 10, when: (x) => homeOk(x.s), run: (x) => {
      const h = home(x.s); h.insulation = clamp(h.insulation + 20); h.floodproof = true; x.s.family.pregnancy.prepared = x.day;
      return O('r_dry', { slots: 1, art: { scene: 'nest', layers: { bedding: 'high' } }, pose: 'drag', sound: 'leaves', why: ['why_where'], key: true });
    } },
    { id: 'forage', label: 'forage', energy: 4, run: (x) => { body(x.s, { food: 22, water: 8 }); return O('r_forage', { slots: 1, art: { scene: PLACES[placeOf(x.s)].nestable ? PLACES[placeOf(x.s)].outside : PLACES[placeOf(x.s)].scene, layers: { crumbs: true } }, pose: 'eat', sound: 'chew', why: ['why_where'] }); } },
    { id: 'find', label: 'find', when: (x) => !homeOk(x.s), run: (x) => { x.s.flags.lookForNest = x.day; return O('r_find', { pose: 'sniff', why: ['why_where'], key: true }); } },
  ],
});

ev({
  id: 'D05', cat: 'D', kind: 'urgent',
  text: {
    born: ['{w} pups squeak beneath your belly.', '{w}只幼崽在你肚子底下细细地叫着。'],
    born_one: ['One pup squeaks in the dark.', '黑暗里，一只幼崽细细地叫着。'],
    born_out: ['{w} pups squeak in a corner that isn\'t a nest.', '{w}只幼崽在一个算不上窝的角落里细细地叫着。'],
    nurse: ['Stay and nurse', '留下喂奶'],
    bedding: ['Bring in dry bedding', '叼来干垫草'],
    r_nurse: ['You curl around them and let them feed. Outside, the night goes on without you.', '你蜷起身子护着它们，让它们吃奶。外面的夜晚照常过去，与你无关。'],
    r_bedding: ['Dry paper under them, dry paper over them. They stop shivering.', '身下垫上干纸，身上也盖上干纸。它们不再发抖了。'],
    why_nest: ['Where they are born decides how cold their first nights are.', '在哪里出生，决定了它们最初几夜有多冷。'],
    why_nurse: ['Nursing pups need you back every night. A long trip leaves them hungry and cold.', '吃奶的幼崽每晚都需要你回来。走远了，它们就会又饿又冷。'],
  },
  when: (x) => !!x.s.family.pregnancy && x.day >= x.s.family.pregnancy.due && !x.s.trip,
  where: (x) => (homeOk(x.s) && PLACES[home(x.s).place].hood === PLACES[placeOf(x.s)].hood ? home(x.s).place : placeOf(x.s)),
  open: (x) => {
    // the birth happens once, here, now: a litter with a real number, in a real place
    const n = birth(x);
    const h = homeOk(x.s) && home(x.s).place === placeOf(x.s);
    if (h) x.s.rat.at = { place: placeOf(x.s), spot: 'nest' };
    return { time: 'night', line: n === 1 ? 'born_one' : h ? 'born' : 'born_out', p: { n, w: { en: NUM_EN[n] ?? String(n), zh: NUM_ZH[n] ?? String(n) } }, art: { scene: h ? 'nest' : PLACES[placeOf(x.s)].scene, layers: { pups: Math.min(n, 9), newborn: true } }, pose: 'curl', sound: 'squeak' };
  },
  choices: [
    { id: 'nurse', label: 'nurse', run: (x) => { body(x.s, { energy: 12, food: -4 }); const lit = dependentLitter(x.s); if (lit) lit.lastFed = x.day; return O('r_nurse', { slots: 1, art: { layers: { pups: Math.min(lit?.alive ?? 0, 9), newborn: true } }, pose: 'curl', sound: 'squeak', why: ['why_nurse'], calm: true }); } },
    { id: 'bedding', label: 'bedding', energy: 8, run: (x) => {
      const h = homeOk(x.s) && home(x.s).place === placeOf(x.s) ? home(x.s) : null; if (h) { h.insulation = clamp(h.insulation + 15); h.floodproof = true; }
      const lit = dependentLitter(x.s); if (lit) lit.warm = x.day;
      return O('r_bedding', { slots: 1, art: { layers: { pups: Math.min(lit?.alive ?? 0, 9), newborn: true, bedding: 'new' } }, pose: 'drag', sound: 'leaves', why: ['why_nest'], key: true });
    } },
  ],
});
const NUM_EN = { 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Eleven', 12: 'Twelve' };
const NUM_ZH = { 2: '两', 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八', 9: '九', 10: '十', 11: '十一', 12: '十二' };
/** The one birth of a pregnancy: called once, when the card opens; the pregnancy ends here. */
function birth(x) {
  const s = x.s;
  const base = 6 + Math.floor(x.roll('litter') * 7); // 6–12
  const cond = condition(s);
  const prepared = s.family.pregnancy?.prepared ? 1 : 0;
  const scen = SCENARIOS[s.mode];
  const first = !s.family.litters.some((l) => l.kin === 'own');
  // the classroom start: the first litter is always seven, so every class sees the same nest
  const n = scen?.litter && first ? scen.litter : Math.max(2, Math.round(base * (cond > 60 ? 1 : cond > 40 ? 0.8 : 0.6)) - (homeOk(s) ? 0 : 1) + prepared);
  if (scen?.nurseStorm && first) { const d = x.day + scen.nurseStorm; s.world.events.push({ type: 'storm', from: d, to: d, fixed: true, nurse: true }); s.flags.nurseStorm = d; }
  const h = homeOk(s) && home(s).place === placeOf(s) ? home(s) : null;
  const lit = { id: `L${s.family.litters.length + 1}`, day: x.day, kin: 'own', born: n, alive: n, lost: 0, unknown: 0, independent: 0, moved: 0, state: 'nursing', homeId: h?.id ?? null, place: placeOf(s), lastFed: x.day, coCare: hasCompanions(s) && !!h };
  s.family.litters.push(lit);
  s.family.lastBirth = { day: x.day, n, place: placeOf(s) };
  s.family.pregnancy = null;
  return n;
}

ev({
  id: 'D06', cat: 'D', kind: 'urgent', reach: true, // a mother one step away hears the water reach the pups
  text: {
    line: ['Water has reached the pups\' bedding.', '水已经漫到了幼崽的垫草。'],
    steps: ['Carry them to the steps', '把幼崽叼到台阶上'],
    high: ['Carry pups uphill', '把幼崽叼到高处'],
    surface: ['Use the surface route', '走地面那条路'],
    leave: ['Get out alone', '独自离开'],
    r_start: ['You take the first ones in your mouth. {n} still in the nest.', '你先叼起头几只。窝里还剩 {n} 只。'],
    r_leave: ['You get out alone.', '你独自逃了出去。'],
    why_trips: ['Every trip costs part of the night and your strength. The water keeps rising behind you.', '每一趟都花掉一段夜晚和力气。水在你身后不停上涨。'],
    why_route: ['The way you know decides how close safety is.', '你认得的路，决定了安全离你有多近。'],
    why_unknown: ['Pups you couldn\'t find are recorded as unknown, not as lost.', '没找到的幼崽记作“下落不明”，而不是“死亡”。'],
  },
  when: (x) => !!x.s.flags.litterDanger && x.day - x.s.flags.litterDanger <= 1 && !!dependentLitter(x.s) && !x.s.carry,
  where: (x) => litterPlace(x.s),
  open: (x) => { x.s.flags.litterDanger = null; return { time: 'night', line: 'line', art: { scene: 'nest', layers: { water: 1, pups: Math.min(dependentLitter(x.s).alive, 8), exitLight: true, chipped: learned(x.s, 'redSteps') } }, pose: 'carry', sound: 'flood', ambient: 'storm' }; },
  choices: [
    { id: 'steps', label: 'steps', when: (x) => carryRoutes(x).high?.to === 'lm_steps', run: (x) => startCarry(x, carryRoutes(x).high) },
    { id: 'high', label: 'high', when: (x) => !!carryRoutes(x).high && carryRoutes(x).high.to !== 'lm_steps', run: (x) => startCarry(x, carryRoutes(x).high) },
    { id: 'surface', label: 'surface', when: (x) => !!carryRoutes(x).surface, run: (x) => startCarry(x, carryRoutes(x).surface) },
    { id: 'leave', label: 'leave', hidden: true, run: (x) => {
      const lit = dependentLitter(x.s); lit.unknown += lit.alive; lit.alive = 0; lit.state = 'closed'; lit.end = 'left';
      return O('r_leave', { art: { scene: 'steps', layers: { rain: true } }, pose: 'shiver', why: ['why_unknown'] });
    } },
  ],
});
const litterPlace = (s) => { const l = dependentLitter(s); return s.homes[l.homeId]?.place ?? l.place ?? placeOf(s); };
/** The two ways out of a flooding nest: a short way up that the rat has learned, and the open street. */
function carryRoutes(x) {
  const from = litterPlace(x.s);
  const out = {};
  const dry = (p) => PLACES[p].high || (PLACES[p].nestable && !PLACES[p].low);
  const usable = (route) => !route.long && !x.c.closed(route, x.day) && !(route.needs && !learned(x.s, route.needs));
  for (const { route, to } of routesFrom(from)) {
    if (!usable(route)) continue;
    const known = fam(x.s, to) >= 1;
    if (!out.high && known && dry(to) && route.mode !== 'open') out.high = { route, to, path: [route.id] };
  }
  // the surface way: along the street to somewhere high and dry, two stretches if it takes two (slower, more exposed)
  for (const { route, to: mid } of routesFrom(from)) {
    if (out.surface || !usable(route) || route.mode === 'underground' || PLACES[mid].low) continue;
    if (dry(mid) && route.mode !== 'covered' && (!out.high || out.high.to !== mid)) { out.surface = { route, to: mid, path: [route.id] }; break; }
    for (const { route: r2, to } of routesFrom(mid)) {
      if (to === from || !usable(r2) || r2.mode === 'underground' || r2.needs || !dry(to)) continue;
      out.surface = { route, to, path: [route.id, r2.id], via: mid }; break;
    }
  }
  // nothing high within two stretches: any dry street place
  if (!out.surface) for (const { route, to } of routesFrom(from)) if (usable(route) && ['street', 'open', 'covered'].includes(route.mode) && !PLACES[to].low && to !== out.high?.to) { out.surface = { route, to, path: [route.id] }; break; }
  return out;
}
function startCarry(x, { route, to, path, via }) {
  const s = x.s; const lit = dependentLitter(s);
  s.carry = { lit: lit.id, from: litterPlace(s), to, r: route.id, path: path ?? [route.id], via: via ?? null, left: lit.alive, done: 0, day: x.day };
  note(s, 'carryStart', { to, n: lit.alive });
  return O('r_start', { p: { n: lit.alive }, art: { scene: 'nest', layers: { water: 1, pups: Math.min(lit.alive, 8) } }, pose: 'carry', why: ['why_trips', 'why_route'], key: true });
}

ev({
  id: 'D07', cat: 'D', kind: 'urgent',
  text: {
    line: ['One by one, the pups nose past the burrow entrance.', '幼崽们一只接一只，把鼻子探出了洞口。'],
    watch: ['Watch the entrance', '守着洞口'],
    wall: ['Show them the wall', '带它们认墙'],
    r_watch: ['You sit in the doorway while they sniff at the night. Nobody goes far.', '你守在洞口，看它们嗅着夜色。谁也没走远。'],
    r_wall_same: ['They follow you along the wall your mother once showed you.', '它们跟着你，走上了当年妈妈带你走过的那段墙根。'],
    r_wall: ['They learn the wall, the gap, the smell of the street.', '它们认识了这堵墙、这道缝和街道的气味。'],
    leave_line: ['Your littermate doesn\'t come back to the nest.', '和你同窝长大的伙伴，没有再回到窝里。'],
    follow: ['Follow its scent', '循着它的气味去找'],
    stay: ['Stay', '留下'],
    r_follow: ['The scent ends at the curb. It\'s gone.', '气味在路沿边断了。它走了。'],
    r_stay: ['The nest feels bigger tonight.', '今晚，窝显得大了些。'],
    why_out: ['How they first go out decides which way they will leave for good.', '它们第一次怎么出门，决定了它们以后从哪条路离开。'],
  },
  when: (x) => !!pupsOut(x.s) && !x.s.trip,
  where: (x) => { const l = pupsOut(x.s); return x.s.homes[l.homeId]?.place ?? l.place; },
  open: (x) => {
    const lit = pupsOut(x.s); lit.nosed = x.day; x.s.flags.D07_lit = lit.id;
    return { time: 'night', line: 'line', art: { scene: PLACES[x.where]?.outside ?? PLACES[x.where]?.scene ?? 'shopfront', layers: { pups: Math.min(lit.alive, 8), entranceLight: true, young: true } }, pose: 'stand', sound: 'squeak' };
  },
  choices: [
    { id: 'watch', label: 'watch', run: (x) => { const lit = litById(x); lit.out = 'watch'; return O('r_watch', { slots: 1, art: { layers: { pups: Math.min(lit.alive, 8), young: true } }, pose: 'sniff', why: ['why_out'], calm: true }); } },
    { id: 'wall', label: 'wall', energy: 6, run: (x) => {
      const lit = litById(x); lit.out = 'wall';
      const same = learned(x.s, 'followedMother') && (x.s.homes[lit.homeId]?.place ?? lit.place) === x.s.birth.place;
      if (same) x.s.flags.ledSamePath = x.day;
      return O(same ? 'r_wall_same' : 'r_wall', { slots: 1, art: { scene: PLACES[x.place]?.outside ?? 'street', layers: { pups: Math.min(lit.alive, 8), young: true, wall: true } }, pose: 'run', why: ['why_out'], key: true });
    } },
  ],
});
/** A litter old enough to start nosing out of the nest (about three and a half weeks). */
const pupsOut = (s) => s.family.litters.find((l) => l.kin === 'own' && l.state === 'weaned' && !l.nosed && s.day - l.day >= 24 && l.alive > 0);
const litById = (x) => x.s.family.litters.find((l) => l.id === x.s.flags.D07_lit);

ev({
  id: 'D07I', cat: 'D', kind: 'urgent',
  text: {
    line: ['The nest is quiet. {n} of your pups have gone their own way.', '窝里安静了。你的孩子中有 {n} 只各自走上了自己的路。'],
    line_one: ['The nest is quiet. One of your pups has gone its own way.', '窝里安静了。你的一个孩子走上了自己的路。'],
    line_none: ['The nest is quiet. None of the pups came back to it.', '窝里安静了。没有一只幼崽再回来。'],
    r_ok: ['They are on their own now, out there in the city.', '它们现在独自生活了，就在这座城市的某个地方。'],
    why_indep: ['Only pups that reach this point count as raised.', '只有走到这一步的幼崽，才算养大了。'],
    why_wall: ['They left the way you showed them, along the wall.', '它们是沿着你教过的那段墙根离开的。'],
  },
  when: (x) => !!grownLitter(x.s),
  where: (x) => { const l = grownLitter(x.s); return x.s.homes[l.homeId]?.place ?? l.place ?? placeOf(x.s); },
  open: (x) => {
    const lit = grownLitter(x.s);
    const keep = lit.out === 'wall' ? 0.97 : lit.out === 'watch' ? 0.9 : 0.8;
    const ok = Math.round(lit.alive * keep); lit.unknown += lit.alive - ok; lit.independent = ok; lit.alive = 0; lit.state = 'independent'; lit.grown = x.day;
    x.s.flags.D07I_n = ok; x.s.flags.D07I_wall = lit.out === 'wall';
    if (ok > 0 && !x.s.achNew.includes('all_grown_up')) award(x.s, 'all_grown_up');
    return { time: 'dawn', line: ok === 0 ? 'line_none' : ok === 1 ? 'line_one' : 'line', p: { n: ok }, art: { scene: PLACES[x.where]?.outside ?? PLACES[x.where]?.scene ?? 'street', layers: { emptySpot: true } }, pose: 'sniff', sound: 'wind' };
  },
  choices: [{ id: 'continue', label: 'continue', run: (x) => O('r_ok', { why: ['why_indep', ...(x.s.flags.D07I_wall ? ['why_wall'] : [])], ach: x.s.flags.D07I_n > 0 ? ['all_grown_up'] : [], key: true, calm: true, pose: 'stand' }) }],
});
/** A litter that has reached independence (five weeks). */
const grownLitter = (s) => s.family.litters.find((l) => l.kin === 'own' && ['weaned', 'nursing'].includes(l.state) && s.day - l.day >= AGE.pupIndependent && l.alive > 0);

ev({
  id: 'D07B', cat: 'D', kind: 'local', cool: 120,
  text: TEXT_FROM('D07', ['leave_line', 'follow', 'stay', 'r_follow', 'r_stay']),
  when: (x) => x.atBase && x.s.companions.some((c) => !c.until && ['sibling', 'colony'].includes(c.kind)) && x.roll('leaves') < 0.25,
  open: (x) => { const c = x.s.companions.find((cc) => !cc.until && ['sibling', 'colony'].includes(cc.kind)); c.until = x.day; if (!x.s.companions.some((cc) => !cc.until)) x.s.solitudeFrom = x.day; return { time: 'night', line: 'leave_line', art: { scene: 'nest', layers: { emptySpot: true } }, pose: 'sniff', sound: 'wind' }; },
  choices: [
    { id: 'follow', label: 'follow', energy: 5, run: () => O('r_follow', { art: { scene: 'street' }, pose: 'sniff' }) },
    { id: 'stay', label: 'stay', run: () => O('r_stay', { pose: 'curl', calm: true }) },
  ],
});
function TEXT_FROM(id, keys) { return Object.fromEntries(keys.map((k) => [k, [`@${id}.${k}`, `@${id}.${k}`]])); }

ev({
  id: 'D08', cat: 'D', kind: 'urgent',
  text: {
    lost: ['Nights end hungry here now. What fed you is gone.', '如今这里的夜晚总是饿着结束。曾经喂饱你的东西没了。'],
    homeless: ['There\'s nowhere left to sleep here.', '这里已经没有能睡的地方了。'],
    crowded: ['Too many rats, too few crumbs.', '老鼠太多，碎屑太少。'],
    better: ['You keep thinking of the smell of that other street.', '你总想起另一条街的气味。'],
    stay: ['Stay and adapt', '留下适应'],
    go: ['Move away', '搬走'],
    r_stay: ['You search harder, closer to home.', '你在家附近找得更仔细。'],
    r_stay_home: ['There\'s a gap behind the boiler. You\'ll try it.', '锅炉后面有道缝。你打算试试。'],
    r_go: ['You decide to leave. Where to, the map will tell.', '你决定离开。去哪儿，看地图。'],
    why_stay: ['Staying is still possible. It will take more nights of searching.', '留下也有活路，只是要多花几夜去找。'],
  },
  when: (x) => !x.s.trip && stageAtLeast(x.s, 'young') && !isDependent(x.s) && x.day - (x.s.flags.D08_last ?? -999) > 45 && !!motive(x),
  open: (x) => { const m = motive(x); x.s.flags.D08_v = m; x.s.flags.D08_last = x.day; if (m === 'lost') x.s.flags.D08_lostAsked = x.day; return { time: 'dawn', line: m, art: { scene: homeOk(x.s) ? PLACES[home(x.s).place].outside ?? 'street' : 'street', layers: m === 'lost' ? { lockedLid: true } : m === 'crowded' ? { others: 4 } : {} }, pose: 'sniff', sound: 'wind' }; },
  choices: [
    { id: 'stay', label: 'stay', run: (x) => {
      const near = routesFrom(placeOf(x.s)).map((r) => r.to).filter((p) => !PLACES[p].transit);
      for (const p of near) know(x.s, p, 0.7);
      body(x.s, { energy: -6 });
      if (!homeOk(x.s)) { const alt = nestPlaces(x.s, x.hood).find((p) => x.c.sealAt(p, x.day)?.from !== x.day && p !== home(x.s)?.place) ?? placeOf(x.s); moveTo(x.s, alt, 'temp'); trail(x.s, alt, 'temp'); x.s.flags.homeless = null; return O('r_stay_home', { art: { scene: 'basement' }, pose: 'sniff', why: ['why_stay'] }); }
      x.s.flags.sourceLost = null;
      return O('r_stay', { pose: 'sniff', why: ['why_stay'] });
    } },
    { id: 'go', label: 'go', run: (x) => { x.s.flags.lookForNest = x.day; x.s.flags.leaving = { motive: x.s.flags.D08_v, day: x.day }; return O('r_go', { pose: 'stand', key: true }); } },
  ],
});
function motive(x) {
  const s = x.s;
  if (!homeOk(s) && (s.flags.homeless || s.rat.at.spot === 'temp') && x.day - (s.flags.homeless ?? x.day) >= 2) return 'homeless';
  // a mother with pups in the nest does not leave for a better street; only losing the nest moves her
  if (dependentLitter(s)) return null;
  // losing the main source raises the question once; after that, only real hunger raises it again
  if (s.flags.sourceLost && x.day - s.flags.sourceLost >= 10 && (nightlySupply(s).food < 7 || !s.flags.D08_lostAsked)) return 'lost';
  if (s.companions.filter((c) => !c.until).length >= 3 && nightlySupply(s).food < 8) return 'crowded';
  if (s.flags.wrongStop && fam(s, s.flags.wrongStop.place) >= 2 && homeOk(s) && hoodOf2(home(s).place) !== hoodOf2(s.flags.wrongStop.place) && nightlySupply(s).food < 8) return 'better';
  return null;
}
const hoodOf2 = (p) => PLACES[p].hood;

ev({
  id: 'D09', cat: 'D', kind: 'urgent',
  text: {
    line: ['Dawn in a neighbourhood you don\'t know. Every smell is new.', '在一片陌生的街区迎来黎明。每种气味都是新的。'],
    line_bk: ['Dawn under the bridge. The river smells of salt and diesel.', '在桥下迎来黎明。河水闻起来有盐味和柴油味。'],
    line_lic: ['Dawn by the rail yards. Trucks are already backing up somewhere.', '在铁路调车场边迎来黎明。不知哪里已经有卡车在倒车。'],
    line_mh: ['Dawn on the Bronx side. Other rats have marked every wall.', '在布朗克斯这一侧迎来黎明。每面墙上都有别的老鼠留下的气味。'],
    line_sg: ['Dawn at the top of the ramp. Behind you, the water; ahead, a hill.', '在坡道顶上迎来黎明。身后是水，前面是一道坡。'],
    hide: ['Hide here for the day', '先在这里躲一天'],
    explore: ['Explore for rats and nests', '探一探同类和窝'],
    r_hide: ['Behind a vent by the bridge foot, you sleep through the noise.', '在桥脚边一个通风口后面，你在喧闹声里睡着了。'],
    r_found: ['Up the street: rat trails, and a dry hollow nobody uses.', '沿街往上：有同类的足迹，还有一个没人用的干燥小洞。'],
    r_traces: ['Rat trails everywhere, but nowhere dry yet.', '到处是同类的足迹，但还没找到干燥的地方。'],
    why_new: ['Here, you know nothing yet. Old shortcuts don\'t count.', '在这里，你什么都还不熟。过去的近路不算数。'],
  },
  when: (x) => !!x.s.flags.newHood && x.s.flags.newHood.day >= x.day - 1 && !x.s.trip,
  open: (x) => {
    const h = x.s.flags.newHood.hood; x.s.flags.newHood = null;
    return { time: 'dawn', line: TEXT[`D09.line_${h}`] ? `line_${h}` : 'line', art: { scene: PLACES[placeOf(x.s)].scene, variant: PLACES[placeOf(x.s)].variant, layers: { dawn: true } }, pose: 'sniff', sound: PLACES[placeOf(x.s)].sound };
  },
  choices: [
    { id: 'hide', label: 'hide', run: (x) => { x.s.rat.at = { place: placeOf(x.s), spot: 'temp' }; trail(x.s, placeOf(x.s), 'temp'); body(x.s, { energy: 12 }); return O('r_hide', { slots: 1, pose: 'curl', why: ['why_new'] }); } },
    { id: 'explore', label: 'explore', energy: 8, run: (x) => {
      const hd = x.hood;
      for (const p of Object.keys(PLACES).filter((q) => PLACES[q].hood === hd)) know(x.s, p, 0.6);
      const nest = nestPlaces(x.s, hd).find((p) => !x.c.sealAt(p, x.day));
      if (nest && x.roll('found') < 0.6) { x.s.mem[nest].nestSpot = x.day; return O('r_found', { slots: 1, art: { scene: 'nest', layers: { bedding: 'new' } }, pose: 'sniff', why: ['why_new'], key: true }); }
      return O('r_traces', { slots: 1, pose: 'crouch', why: ['why_new'] });
    } },
  ],
});

/* ===================================================================== K — crossings and each borough's way of life */

/** The bridge or ferry the rat is about to take, from the engine's walk. */
const crossing = (x) => x.s.flags.crossing ?? {};
const crossLeg = (x) => x.s.trip?.legs[x.s.trip.i];
function cross(x, key, extra = {}) {
  const c = crossing(x); const route = ROUTE_BY_ID[c.r];
  walkLeg(x.s, route, c.to);
  x.s.trip.i += 1; x.s.flags.crossingDone = true;
  x.s.counts.cross = x.s.counts.cross ?? {}; x.s.counts.cross[c.r] = (x.s.counts.cross[c.r] ?? 0) + 1;
  if (route.mode === 'ferry') learn(x.s, 'ferry');
  const P = PLACES[c.to];
  const ach = [...(extra.ach ?? [])];
  return O(key, { art: { scene: route.mode === 'ferry' ? 'ferry' : 'bridge', variant: route.mode === 'ferry' ? 'deck' : route.bridge, layers: route.mode === 'ferry' ? {} : { span: true } }, pose: 'run', sound: route.mode === 'ferry' ? 'ferry' : 'bridge', key: !x.s.flags[`crossed_${c.r}`], ...extra, ach, p: { place: c.to } });
}

ev({
  id: 'K_BRIDGE', cat: 'K', kind: 'travel',
  text: {
    manhattan: ['The bridge climbs out over the river. Trains rumble under the walkway.', '大桥向河面上方爬去，人行道下面列车隆隆驶过。'],
    queensboro: ['The bridge runs on and on over the water, with nowhere to stop.', '大桥在水面上一直延伸下去，中途没有地方可以停。'],
    pulaski: ['A short, low bridge over the creek, and wide open.', '一座又短又低的桥横跨小河，四面毫无遮挡。'],
    willis: ['The bridge hums over the river. On the far side: the Bronx.', '大桥在河面上嗡嗡作响。对岸就是布朗克斯。'],
    now: ['Cross now', '现在就过'],
    wait: ['Wait for the footsteps to thin', '等脚步稀疏再走'],
    back: ['Not tonight', '今晚不走了'],
    r_cross: ['Paws on steel, the water far below. You reach the other side.', '爪子踩在钢板上，河水远在脚下。你到了对岸。'],
    r_cross_scare: ['A bicycle wheel, a shout, and you run the rest of the way.', '一个自行车轮、一声叫喊，剩下的路你是跑完的。'],
    r_cross_hurt: ['A shoe catches you near the far end. You limp off the bridge.', '快到对岸时被一只鞋踢中。你一瘸一拐地下了桥。'],
    r_wait: ['The walkway empties. You cross in the quiet, with less of the night left to eat.', '人行道空了下来。你在安静中过了桥，但留给觅食的夜晚少了。'],
    r_wait_late: ['By the time it\'s quiet, dawn is close. You\'ll cross tomorrow night.', '等到安静下来，天快亮了。你明晚再过桥。'],
    r_back: ['You stay by the bridge mouth. There is a dry gap here for the night.', '你留在桥头。这里有一道干燥的缝可以过夜。'],
    why_open: ['A bridge has no cover: early in the night there are more feet; waiting costs you foraging time.', '桥上没有遮挡：入夜早时脚步更多，等待则会花掉觅食的时间。'],
  },
  when: () => false, // only from the map, at a bridge mouth
  open: (x) => { const r = ROUTE_BY_ID[crossing(x).r]; return { time: 'night', line: r.bridge, art: { scene: 'bridge', variant: r.bridge, layers: { span: true } }, pose: 'sniff', sound: 'bridge' }; },
  choices: [
    { id: 'now', label: 'now', run: (x) => {
      const people = (x.s.night?.used ?? 0) <= 1 ? 0.18 : 0.08;
      const r = x.roll('feet');
      if (r < people * 0.35 / mobility(x.s)) { injure(x.s, 'bruise', 10, 'people'); return cross(x, 'r_cross_hurt', { pose: 'limp', why: ['why_open'] }); }
      if (r < people) { body(x.s, { energy: -8 }); return cross(x, 'r_cross_scare', { why: ['why_open'] }); }
      return cross(x, 'r_cross', { why: ['why_open'] });
    } },
    { id: 'wait', label: 'wait', run: (x) => {
      const route = ROUTE_BY_ID[crossing(x).r];
      x.s.night.used += 1;
      if (SLOTS - x.s.night.used >= route.steps) return cross(x, 'r_wait', { why: ['why_open'] });
      const leg = crossLeg(x); if (leg) leg.decided = true;
      x.s.rat.at = { place: placeOf(x.s), spot: 'temp' };
      return O('r_wait_late', { pose: 'curl', art: { layers: {} }, why: ['why_open'] });
    } },
    { id: 'back', label: 'back', run: (x) => { x.s.trip = null; x.s.rat.at = { place: placeOf(x.s), spot: 'temp' }; return O('r_back', { pose: 'curl', calm: true }); } },
  ],
});

ev({
  id: 'K_FERRY', cat: 'K', kind: 'travel',
  text: {
    whitehall: ['The ferry horn sounds. People crowd the ramp, bags at their feet.', '渡轮汽笛响了。人们挤在登船坡道上，包放在脚边。'],
    stgeorge: ['A boat for Manhattan is in. The crowd starts to move.', '开往曼哈顿的船靠岸了，人群开始移动。'],
    board: ['Slip aboard with the crowd', '跟着人群溜上船'],
    wait: ['Wait for the next boat', '等下一班'],
    leave: ['Give up this trip', '放弃这一趟'],
    r_board: ['Under a bench, the deck hums. The city slides away behind you.', '在长椅底下，甲板嗡嗡作响。城市在你身后慢慢远去。'],
    r_board_known: ['Under the same bench as last time. The water goes by.', '还是上次那张长椅底下。水在外面流过。'],
    r_missed: ['The gate swings shut. The boat pulls away without you.', '闸门关上了。船开走了，没有带上你。'],
    r_wait: ['Another boat will come. You find a corner under the benches.', '还会有下一班。你在长椅底下找了个角落。'],
    r_leave: ['You turn away from the water.', '你转身离开了水边。'],
    why_ferry: ['Every boat is a chance. Missing one only costs time: another always comes.', '每一班船都是一次机会。错过一班只是费点时间：总有下一班。'],
  },
  when: () => false,
  open: (x) => ({ time: 'night', line: placeOf(x.s) === 'sg_term' ? 'stgeorge' : 'whitehall', art: { scene: 'ferry', variant: placeOf(x.s) === 'sg_term' ? 'stgeorge' : 'whitehall', layers: { boat: true, people: true } }, pose: 'peek', sound: 'ferry' }),
  choices: [
    { id: 'board', label: 'board', run: (x) => {
      const p = 0.55 + (learned(x.s, 'ferry') ? 0.2 : 0) + (x.s.flags.ferryWait === x.day ? 0.15 : 0) - (x.c.storm(x.day) ? 0.2 : 0);
      if (x.roll('board') < p) return cross(x, learned(x.s, 'ferry') ? 'r_board_known' : 'r_board', { why: ['why_ferry'], ach: ['ferry_rat'] });
      x.s.night.used += 1;
      // the trip pauses: wait for the next boat ("keep going"), or do something here first
      if (x.s.trip) x.s.trip.auto = false;
      return O('r_missed', { art: { scene: 'ferry', layers: { boat: 'leaving' } }, pose: 'crouch', sound: 'ferry', why: ['why_ferry'] });
    } },
    { id: 'wait', label: 'wait', run: (x) => { x.s.night.used += 1; x.s.flags.ferryWait = x.day; if (x.s.trip) x.s.trip.auto = false; x.s.rat.at = { place: placeOf(x.s), spot: 'temp' }; return O('r_wait', { art: { layers: { boat: false } }, pose: 'curl', why: ['why_ferry'] }); } },
    { id: 'leave', label: 'leave', run: (x) => { x.s.trip = null; return O('r_leave', { pose: 'run', calm: true }); } },
  ],
});

ev({
  id: 'K_DUMBO', cat: 'K', kind: 'local', cool: 1,
  text: {
    line: ['The waterfront is quiet. Scraps by the benches, the bridge far behind you.', '滨水区很安静。长椅边有些碎食，大桥远在身后。'],
    line_event: ['The crowd has gone. Food everywhere, and the cover is far away.', '人群散了。到处是吃的，可遮蔽的地方很远。'],
    eat: ['Eat it here', '就地吃'],
    drag: ['Drag it under the bridge', '拖到桥下'],
    uphill: ['Head uphill before dawn', '天亮前回到高处'],
    r_eat: ['You eat in the open, one eye on the sky.', '你在空地上吃，一只眼睛盯着天。'],
    r_eat_chased: ['A dog\'s nose finds you mid-bite. You run for the bridge with your mouth full.', '你正吃着，一只狗的鼻子凑了过来。你叼着满嘴的食物朝桥下跑。'],
    r_drag: ['Under the bridge, in the dark between the pillars, you eat slowly.', '在桥下柱子之间的暗处，你慢慢地吃。'],
    r_uphill: ['Up the cobbles to the dry place above the street. Below, the river keeps rising and falling.', '沿着鹅卵石路爬到街道上方的干燥处。下面，河水一涨一落。'],
    why_open: ['Out here food is easy and cover is far. Every meal is a trade.', '在这里，吃的容易找，遮蔽却很远。每一顿都是一笔交换。'],
    why_high: ['A dry place uphill is a few steps more every night, and worth it in a storm.', '高处的干燥处每晚要多走几步，到了暴风雨时就值了。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && placeOf(x.s) === 'bk_water' && x.atBase,
  where: () => 'bk_water',
  open: (x) => ({ time: 'night', line: x.c.picnic(x.day) || x.c.fair('bk_water', x.day) ? 'line_event' : 'line', art: { scene: 'waterfront', layers: x.c.picnic(x.day) ? { crumbs: true, picnic: 'edge' } : { crumbs: 'few' } }, pose: 'sniff', sound: 'water' }),
  choices: [
    { id: 'eat', label: 'eat', run: (x) => {
      firstBite(x);
      const big = x.c.picnic(x.day) || x.c.fair('bk_water', x.day);
      if (x.roll('exposed') < 0.12) { body(x.s, { food: 8, energy: -10 }); return O('r_eat_chased', { art: { layers: { dog: 'lunge' } }, pose: 'run', sound: 'bark', why: ['why_open'] }); }
      body(x.s, { food: big ? 28 : 14, water: 4 }); know(x.s, 'bk_water', 1);
      return O('r_eat', { art: { layers: { crumbs: 'few' } }, pose: 'eat', sound: 'chew', why: ['why_open'], calm: true });
    } },
    { id: 'drag', label: 'drag', energy: 6, run: (x) => {
      firstBite(x); body(x.s, { food: 12 }); x.s.rat.carried += 10; moveTo(x.s, 'bk_foot', 'temp'); know(x.s, 'bk_foot', 1);
      return O('r_drag', { slots: 1, art: { scene: 'bridge', variant: 'under' }, pose: 'eat', sound: 'chew', why: ['why_open'], calm: true });
    } },
    { id: 'uphill', label: 'uphill', energy: 6, run: (x) => {
      body(x.s, { food: 6 }); moveTo(x.s, 'bk_high', 'temp'); const m = know(x.s, 'bk_high', 1.5); m.nestSpot = m.nestSpot ?? x.day; learn(x.s, 'dumboHigh');
      return O('r_uphill', { slots: 1, art: { scene: 'street', variant: 'cobbles', time: 'dawn' }, pose: 'sniff', why: ['why_high'], key: true });
    } },
  ],
});

ev({
  id: 'K_LIC', cat: 'K', kind: 'local', cool: 1,
  text: {
    line: ['The loading lights are on. Trucks, voices, the smell of boxes.', '装卸灯亮着。卡车、人声，还有纸箱的味道。'],
    line_known: ['You know this dock\'s hours now: the trucks, then the food.', '你已经摸清了这个装卸口的作息：先来卡车，然后是吃的。'],
    watch: ['Watch the dock from the wall', '在墙边观察装卸口'],
    now: ['Go in now', '现在进去'],
    wall: ['Keep to the wall route', '走墙边那条路'],
    r_watch: ['Trucks first, then the food, then the sweepers. You learn the order.', '先是卡车，然后是吃的，再是清扫的人。你记住了这个顺序。'],
    r_now_window: ['Split boxes and dropped bread. You came at exactly the right time.', '裂开的箱子，掉落的面包。你来得正是时候。'],
    r_now_early: ['Too early: boots and pallets everywhere. You run.', '来早了：到处是靴子和托盘。你逃开了。'],
    r_now_late: ['Too late: the dock is swept clean.', '来晚了：装卸口已经扫得干干净净。'],
    r_wall: ['Along the wall: a little, every night, and nobody around.', '沿着墙走：每晚一点点，也没人打扰。'],
    why_sched: ['The dock is worth it in one part of the night only. Learn which, or settle for the wall.', '这个装卸口只在一夜中的某一段值得去。要么摸清是哪一段，要么接受墙边那点吃的。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && placeOf(x.s) === 'q_dock' && x.atBase,
  where: () => 'q_dock',
  open: (x) => ({ time: 'night', line: x.s.mem.q_dock?.sched ? 'line_known' : 'line', art: { scene: 'alley', variant: 'dock', layers: { dockLight: true, bags: true } }, pose: 'peek', sound: 'truck' }),
  choices: [
    { id: 'watch', label: 'watch', when: (x) => !x.s.mem.q_dock?.sched, run: (x) => { know(x.s, 'q_dock', 1); x.s.mem.q_dock.sched = x.day; return O('r_watch', { art: { layers: { dockLight: true } }, pose: 'hidden', why: ['why_sched'], key: true }); } },
    { id: 'now', label: 'now', run: (x) => {
      firstBite(x);
      const slot = (x.s.night?.used ?? 1) - 1; const win = [1, 1, 2, 1][Math.floor(x.day / 91) % 4];
      know(x.s, 'q_dock', 0.5);
      if (slot === win) { body(x.s, { food: x.c.earlyPickup('q_dock', x.day) ? 14 : 26 }); return O('r_now_window', { art: { layers: { bags: true, crumbs: true } }, pose: 'eat', sound: 'chew', why: ['why_sched'], calm: true }); }
      if (slot < win) { body(x.s, { energy: -10 }); if (x.roll('boot') < 0.15 / mobility(x.s)) injure(x.s, 'bruise', 10, 'people'); return O('r_now_early', { art: { layers: { shoes: 'near', dockLight: true } }, pose: 'run', sound: 'steps', why: ['why_sched'] }); }
      body(x.s, { food: 2 }); return O('r_now_late', { art: { layers: { broom: true } }, pose: 'sniff', why: ['why_sched'] });
    } },
    { id: 'wall', label: 'wall', run: (x) => { firstBite(x); body(x.s, { food: 9 }); learn(x.s, 'licWall'); know(x.s, 'q_wall', 1); return O('r_wall', { art: { scene: 'street', variant: 'wall' }, pose: 'eat', sound: 'train', why: ['why_sched'], calm: true }); } },
  ],
});

ev({
  id: 'K_MH', cat: 'K', kind: 'local', cool: 1,
  text: {
    line: ['A fresh scent crosses the edge of the garden.', '一股新鲜的气味穿过花园边缘。'],
    scent: ['Follow the scent', '循着气味去'],
    gather: ['Gather food', '收集食物'],
    edge: ['Take a little from the outer edge', '沿外围少取一点'],
    r_scent_young: ['The scent leads to a hole under the shed. Others live here; you\'ll know them by smell now.', '气味通向小棚底下的一个洞。这里住着别的老鼠，以后你闻得出它们。'],
    r_gather: ['Seeds, a split tomato, dry stalks for bedding. You take what you can carry.', '种子、一个裂开的番茄、能当垫草的干茎。你能叼多少就拿多少。'],
    r_gather_fight: ['Another rat comes out of the beans. You leave with a bitten ear.', '另一只老鼠从豆架里冲出来。你耳朵被咬了一口才离开。'],
    r_edge: ['Along the far wall, nobody else\'s scent. You\'ll use this way when you carry things.', '沿着远处那面墙，没有别的老鼠的气味。以后搬东西时，你就走这条路。'],
    why_traces: ['The garden is shared. Which wall is quiet decides how safe your trips are.', '花园是大家的。哪面墙边安静，决定了你往返有多安全。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && placeOf(x.s) === 'bx_garden' && x.atBase,
  where: () => 'bx_garden',
  open: () => ({ time: 'night', line: 'line', art: { scene: 'garden', layers: { tracks: true, others: 1 } }, pose: 'sniff', sound: 'squeak' }),
  choices: [
    { id: 'scent', label: 'scent', run: (x) => {
      addColony(x, 'bx_garden');
      if (isMature(x.s) && !x.s.family.pregnancy && !(dependentLitter(x.s) && x.s.rat.sex === 'female')) return seekMate(x);
      return O('r_scent_young', { pose: 'sniff', why: ['why_traces'], key: true });
    } },
    { id: 'gather', label: 'gather', energy: 4, run: (x) => {
      firstBite(x);
      if (!learned(x.s, 'quietWall') && x.roll('fight') < 0.18) { injure(x.s, 'bite', 10, 'fight'); body(x.s, { food: 4 }); return O('r_gather_fight', { art: { layers: { rival: true } }, pose: 'limp', sound: 'squeak', why: ['why_traces'] }); }
      body(x.s, { food: 16, water: 4 }); if (homeOk(x.s) && PLACES[home(x.s).place].hood === 'mh') home(x.s).insulation = clamp(home(x.s).insulation + 8);
      return O('r_gather', { art: { layers: { crumbs: 'few' } }, pose: 'carry', sound: 'leaves', why: ['why_traces'], calm: true });
    } },
    { id: 'edge', label: 'edge', when: (x) => !learned(x.s, 'quietWall'), run: (x) => { firstBite(x); body(x.s, { food: 7 }); learn(x.s, 'quietWall'); know(x.s, 'bx_yard', 1); return O('r_edge', { art: { scene: 'alley', variant: 'yard' }, pose: 'sniff', why: ['why_traces'], key: true }); } },
  ],
});

ev({
  id: 'K_SG', cat: 'K', kind: 'local', cool: 1,
  text: {
    crowd: ['A boat has just come in. Crumbs fall wherever the crowd hurries.', '一班船刚靠岸。人群匆匆走过的地方，到处掉着碎屑。'],
    quiet: ['Between boats, the terminal is quiet and swept.', '两班船之间，码头安静，地面扫得干干净净。'],
    eat: ['Eat by the terminal', '在码头边吃'],
    carry: ['Carry food up the slope', '把食物叼上坡'],
    stay: ['Rest by the dock and plan the way back', '在码头边歇着，想好回去的路'],
    r_eat: ['Fries, a bun, half a pretzel. The next boat\'s horn sends you under the benches.', '薯条、面包、半个椒盐卷饼。下一班船的汽笛把你赶回了长椅底下。'],
    r_eat_quiet: ['A few crumbs the sweepers missed.', '清洁工漏掉的几粒碎屑。'],
    r_carry: ['Up the hill, one mouthful at a time. Your stash grows where it is dry.', '一口一口地叼上坡。你的储粮在干燥的地方慢慢多起来。'],
    r_carry_nohome: ['Up the hill with your mouth full. Somewhere dry up there could be a nest.', '你叼着满嘴的食物上了坡。上面某个干燥的地方，也许能做个窝。'],
    r_stay: ['You doze under the benches and listen to the boats. You know their rhythm now.', '你在长椅底下打盹，听着船来船往。你已经摸清了它们的节奏。'],
    why_crowd: ['The food here comes with the crowds. Up the hill, it\'s drier and leaner.', '这里的吃食随人潮而来。坡上更干燥，吃的也更少。'],
  },
  when: (x) => stageAtLeast(x.s, 'weanling') && placeOf(x.s) === 'sg_term' && x.atBase,
  where: () => 'sg_term',
  open: (x) => ({ time: 'night', line: ((x.s.night?.used ?? 1) - 1) === 1 ? 'quiet' : 'crowd', art: { scene: 'ferry', variant: 'stgeorge', layers: { people: ((x.s.night?.used ?? 1) - 1) !== 1, crumbs: true } }, pose: 'peek', sound: 'ferry' }),
  choices: [
    { id: 'eat', label: 'eat', run: (x) => { firstBite(x); const quiet = ((x.s.night?.used ?? 1) - 1) === 1; body(x.s, { food: quiet ? 5 : 20 }); know(x.s, 'sg_term', 1); return O(quiet ? 'r_eat_quiet' : 'r_eat', { pose: 'eat', sound: 'chew', why: ['why_crowd'], calm: true }); } },
    { id: 'carry', label: 'carry', energy: 10, run: (x) => {
      firstBite(x); body(x.s, { food: 8 });
      const h = homeOk(x.s) && home(x.s).place === 'sg_nest' ? home(x.s) : null;
      moveTo(x.s, 'sg_slope', 'out'); moveTo(x.s, 'sg_nest', h ? 'nest' : 'out'); know(x.s, 'sg_nest', 1);
      if (h) { h.cache += 18; x.s.flags.cacheDay = x.day; return O('r_carry', { slots: 1, art: { scene: 'nest', layers: { cache: true } }, pose: 'drag', why: ['why_crowd'], key: true }); }
      x.s.rat.carried += 15; const m = know(x.s, 'sg_nest', 0); m.nestSpot = m.nestSpot ?? x.day;
      return O('r_carry_nohome', { slots: 1, art: { scene: 'slope' }, pose: 'carry', why: ['why_crowd'], key: true });
    } },
    { id: 'stay', label: 'stay', run: (x) => { body(x.s, { energy: 10 }); learn(x.s, 'ferry'); x.s.rat.at = { place: 'sg_term', spot: 'temp' }; return O('r_stay', { pose: 'curl', why: ['why_crowd'], calm: true }); } },
  ],
});

/** The first meal a rat finds for itself (whichever borough it was born in). */
function firstBite(x) {
  if (!x.s.flags.firstBite) { x.s.flags.firstBite = x.day; award(x.s, 'first_bite'); }
  x.s.counts.meals += 1;
}
function addColony(x, place) {
  if (!x.s.companions.some((c) => !c.until && c.place === place)) addCompanion(x.s, 'colony', place);
}
/** Meeting, mating and conceiving, kept apart (used by "Follow the scent"). */
function seekMate(x) {
  return EVENTS.D04.choices.find((c) => c.id === 'approach').run(x);
}

ev({
  id: 'D10', cat: 'D', kind: 'local', cool: 90,
  text: {
    line: ['The walk to the far bins used to be nothing. Now it\'s a long way.', '去远处垃圾桶的路，从前不算什么，如今却很远。'],
    short: ['Take the familiar way', '走熟悉的近道'],
    stash: ['Use your stash', '动用储粮'],
    rest: ['Rest in the nearby hollow', '留下休息'],
    r_short: ['The old shortcut, the one you learned when you were young.', '那条老近道，是你年轻时学会的。'],
    r_stash: ['What you saved in better days feeds you now.', '好日子里存下的食物，如今喂饱了你。'],
    r_rest: ['You let the night go by without you.', '你让这一夜就这样过去。'],
    why_old: ['What you learned early still counts.', '早年学会的东西，到现在还算数。'],
  },
  when: (x) => stageOf(x.s) === 'old' && x.atBase && !x.s.travel,
  weight: () => 1.5,
  open: () => ({ time: 'night', line: 'line', art: { scene: 'street', layers: { longStreet: true } }, pose: 'limp', sound: 'steps' }),
  choices: [
    { id: 'short', label: 'short', when: (x) => Object.keys(x.s.learned).length >= 2 || Object.values(x.s.mem).filter((m) => m.fam >= 3).length >= 2, run: (x) => { body(x.s, { food: 16, energy: -3 }); x.s.flags.oldShortcut = x.day; return O('r_short', { art: { scene: learned(x.s, 'redSteps') ? 'steps' : 'alley', layers: { chipped: learned(x.s, 'redSteps') } }, pose: 'stand', why: ['why_old'], calm: true }); } },
    { id: 'stash', label: 'stash', when: (x) => atHome(x.s) && cache(x.s) >= 10, run: (x) => { const h = home(x.s); const t = Math.min(h.cache, 30); h.cache -= t; body(x.s, { food: t }); return O('r_stash', { art: { scene: 'nest', layers: { cache: 'small' } }, pose: 'eat', why: ['why_old'], calm: true }); } },
    { id: 'rest', label: 'rest', run: (x) => { body(x.s, { energy: 15, food: -6 }); return O('r_rest', { art: { scene: 'nest' }, pose: 'curl', calm: true }); } },
  ],
});

ev({
  id: 'D11', cat: 'D', kind: 'echo', cool: 200,
  text: {
    line: ['This corner smells of your own past.', '这个街角，有你自己过去的气味。'],
    look: ['Look for the old entrance', '寻找旧入口'],
    scent: ['Follow the new scent', '跟随新的气味'],
    r_open: ['The old entrance is still there. You slip back in.', '旧入口还在。你又钻了进去。'],
    r_sealed: ['New cement. The old door is gone.', '新抹的水泥，旧门不见了。'],
    r_taken: ['Someone else lives there now.', '那里现在住着别的鼠。'],
    r_scent: ['You follow it away from what you remember.', '你循着它，离开了你记得的那些地方。'],
    why_memory: ['Only a place you once lived in can be recognized.', '只有住过的地方，才认得出来。'],
  },
  when: (x) => !x.s.travel && x.atBase && Object.values(x.s.homes).some((h) => h.id !== x.s.rat.homeId && PLACES[h.place].hood === x.hood && h.state !== 'ok' && x.day - (h.leftDay ?? h.since) > 60),
  where: (x) => Object.values(x.s.homes).find((h) => h.id !== x.s.rat.homeId && PLACES[h.place].hood === x.hood && h.state !== 'ok')?.place ?? null,
  open: (x) => ({ time: 'night', line: 'line', art: { scene: PLACES[x.where].outside ?? PLACES[x.where].scene }, pose: 'sniff', sound: PLACES[x.where].sound }),
  choices: [
    { id: 'look', label: 'look', run: (x) => {
      const old = Object.values(x.s.homes).find((h) => h.place === x.place && h.id !== x.s.rat.homeId && h.state !== 'ok');
      x.s.flags.D11 = x.day;
      if (old.state === 'sealed' || x.c.sealAt(old.place, x.day)?.from > old.since) return O('r_sealed', { art: { layers: { cement: 'dry' } }, pose: 'sniff', why: ['why_memory'], key: true });
      if (x.roll('taken') < 0.3) return O('r_taken', { pose: 'crouch', why: ['why_memory'] });
      old.state = 'ok'; settle(x.s, old.place); x.s.flags.homeAgain = x.day;
      return O('r_open', { art: { scene: 'nest' }, pose: 'curl', ach: ['home_again'], why: ['why_memory'], key: true });
    } },
    { id: 'scent', label: 'scent', run: (x) => { const n = routesFrom(x.place).map((r) => r.to).find((p) => fam(x.s, p) < 1 && !PLACES[p].transit); if (n) know(x.s, n, 1); return O('r_scent', { pose: 'run' }); } },
  ],
});

/* ===================================================================== glue, limits, last moments */

ev({
  id: 'G01', cat: 'G', kind: 'glue',
  text: {
    spring: ['Weeks pass. The nights get shorter and louder.', '几个星期过去，夜越来越短，也越来越吵。'],
    summer: ['Weeks pass in the heat. The city stays up late.', '几个星期在炎热中过去，城市睡得很晚。'],
    fall: ['Weeks pass. The nights grow longer.', '几个星期过去，夜越来越长。'],
    winter: ['Weeks pass in the cold. The streets go quiet early.', '几个星期在寒冷中过去，街道早早安静下来。'],
    explore: ['Explore a little', '到处看看'],
    keep: ['Keep to your routes', '走熟悉的路'],
    r_explore: ['Around a new corner: another place to eat.', '转过一个新街角：又多了一处能吃东西的地方。'],
    r_explore_none: ['You know these blocks now. Every corner.', '这几个街区你已经熟透了，每个角落都认得。'],
    r_keep: ['Same paths, same smells. Safe.', '同样的路，同样的气味。安全。'],
  },
  open: (x) => ({ time: 'night', line: x.season, art: { scene: PLACES[placeOf(x.s)].scene, layers: { seasonal: true } }, pose: 'sniff', sound: PLACES[placeOf(x.s)].sound }),
  choices: [
    { id: 'explore', label: 'explore', energy: 6, run: (x) => {
      const near = routesFrom(placeOf(x.s)).map((r) => r.to).concat(Object.keys(x.s.mem).flatMap((p) => routesFrom(p).map((r) => r.to)))
        .filter((p) => PLACES[p].hood === x.hood && fam(x.s, p) < 1 && !PLACES[p].transit && (!ROUTE_BY_ID.r_tunnel_steps || p !== 'lm_steps' || learned(x.s, 'redSteps')));
      if (!near.length) { for (const p of Object.keys(x.s.mem)) if (PLACES[p].hood === x.hood) know(x.s, p, 0.5); return O('r_explore_none', { pose: 'stand' }); }
      const p = near[Math.floor(x.roll('where') * near.length)]; know(x.s, p, 1.5);
      return O('r_explore', { art: { scene: PLACES[p].scene, variant: PLACES[p].variant }, pose: 'sniff', key: true });
    } },
    { id: 'keep', label: 'keep', run: (x) => { body(x.s, { energy: 6 }); for (const p of Object.keys(x.s.mem)) if (PLACES[p].hood === x.hood && x.s.mem[p].fam >= 1) know(x.s, p, 0.3); return O('r_keep', { pose: 'stand', calm: true }); } },
  ],
});

ev({
  id: 'S_STILL', cat: 'S', kind: 'story',
  text: {
    line: ['Three years. You\'re still here.', '三年了，你还在这里。'],
    keep: ['Keep living', '继续活下去'],
    stop: ['End the observation here', '在此结束观察'],
  },
  when: (x) => ageOf(x.s) >= AGE.cap && !x.s.flags.pastCap,
  open: (x) => ({ time: 'dawn', line: 'line', art: { scene: homeOk(x.s) ? 'nest' : 'street' }, pose: 'curl', sound: x.s.firstSense }),
  choices: [
    { id: 'keep', label: 'keep', run: (x) => { x.s.flags.pastCap = x.day; return O(null, { calm: true }); } },
    { id: 'stop', label: 'stop', run: () => O(null, { stop: true }) },
  ],
});

/** Last moments that come from the body, not from a choice. One line, one certain cause. */
export const FINAL_TEXT = {
  hunger: ['Too weak to go out, you curl up in the nest.', '你虚弱得出不了门，蜷缩在窝里。'],
  thirst: ['No water tonight, and no strength to find it.', '今晚没有水，也没有力气去找了。'],
  cold: ['The cold settles in, and you stop shivering.', '寒冷沉了下来，你不再发抖了。'],
  illness: ['Each breath is harder. You sleep, and don\'t wake.', '每一口气都更费力。你睡着了，没有再醒来。'],
  injury: ['The wound doesn\'t heal. You stay where it\'s warm.', '伤口一直没有愈合。你留在暖和的地方。'],
  poison: ['You\'re too slow to get back up.', '你慢得再也站不起来了。'],
  age: ['You curl up in the warmest corner, and stay.', '你蜷缩在最暖的角落里，再也没有离开。'],
  flood: ['The water came back, and you were tired.', '水又来了，而你已经很累了。'],
  unknown: ['Your body gives out, quietly.', '你的身体，悄悄地停了下来。'],
};
for (const [k, v] of Object.entries(FINAL_TEXT)) TEXT[`F.${k}`] = { en: v[0], zh: v[1] };

// Resolve shared text references (`@D07.key`).
for (const [k, v] of Object.entries(TEXT)) if (typeof v.en === 'string' && v.en.startsWith('@')) TEXT[k] = TEXT[v.en.slice(1)];

/* ===================================================================== W — the white rat (one story across a life) */
// W1 meet an injured white rat (share / take its food / leave) → W2 days later you are stuck in a
// litter basket, and what comes depends on W1 (it helps / it brings a gang / nobody comes) → W3 the
// friend finds you again. The rat is drawn as the same rat, white; the story is kept in s.story.white.
const whiteOf = (s) => s.story?.white ?? null;

ev({
  id: 'W1', cat: 'W', kind: 'local', once: true,
  text: {
    line: ['A white rat sits beside a crust, one hind leg held off the ground. A pet-shop rat by the look of it: not afraid of the street, and no idea how it works.', '一只白老鼠守着一块面包皮，一条后腿悬着不敢着地。看样子是从宠物店跑出来的：不怕街，也不懂街。'],
    share: ['Share the crust', '分它一半'],
    steal: ['Take the crust', '把面包抢过来'],
    leave: ['Leave it be', '不管它，走开'],
    r_share: ['You eat half and push the rest toward it. It eats watching you, and learns your smell.', '你吃了一半，把剩下的推给它。它一边吃一边盯着你，记住了你的气味。'],
    r_steal: ['It squeals once and does not follow. You eat the whole crust. It watches you go.', '它尖叫了一声，没有追。你吃光了整块面包。它一直看着你走远。'],
    r_leave: ['You go around it. Behind you, it keeps guarding a crust it cannot carry.', '你绕开了它。身后，它还守着那块它搬不动的面包。'],
  },
  when: (x) => stageAtLeast(x.s, 'young') && x.age >= 60 && !x.s.trip && !x.s.carry && !isDependent(x.s),
  weight: () => 6,
  open: () => ({ time: 'night', line: 'line', art: { layers: { white: 'hurt', crust: true }, pose: 'sniff' }, sound: 'squeak' }),
  choices: [
    { id: 'share', label: 'share', run: (x) => {
      body(x.s, { food: 8 }); x.s.story = x.s.story ?? {}; x.s.story.white = { how: 'share', day: x.day, place: x.place };
      return O('r_share', { art: { layers: { white: 'eat', crust: true }, pose: 'eat' }, sound: 'chew', key: true, calm: true });
    } },
    { id: 'steal', label: 'steal', run: (x) => {
      body(x.s, { food: 18 }); x.s.counts.meals += 1; x.s.story = x.s.story ?? {}; x.s.story.white = { how: 'steal', day: x.day, place: x.place };
      return O('r_steal', { art: { layers: { white: 'watch', crust: true }, pose: 'eat' }, sound: 'squeak', key: true });
    } },
    { id: 'leave', label: 'leave', run: (x) => {
      x.s.story = x.s.story ?? {}; x.s.story.white = { how: 'leave', day: x.day, place: x.place };
      return O('r_leave', { art: { layers: { white: 'hurt' }, pose: 'walk' }, sound: 'steps', key: true, calm: true });
    } },
  ],
});

ev({
  id: 'W2', cat: 'W', kind: 'local', once: true,
  text: {
    line: ['You drop into a corner litter basket after a smell, and the inside is too smooth to climb. Footsteps keep passing overhead.', '你循着气味跳进街角的垃圾筐，内壁太滑，爬不上去。头顶的脚步声来来去去。'],
    call: ['Squeak for help', '尖叫求救'],
    climb: ['Climb out alone', '自己往上爬'],
    r_help: ['A white shape at the rim: the rat you fed. It drags a paper cup over the edge, and you climb out on it.', '筐沿上出现一团白影：是你喂过的那只。它把一只纸杯拖过筐沿，你踩着它爬了出来。'],
    r_gang: ['The white rat comes, and not alone. Three rats drop in after it, take everything in the basket and bite you on the way out. When you finally get out, they hold your corner.', '白老鼠来了，还带着别的鼠。三只老鼠跳进来，抢光了筐里的东西，临走咬了你一口。你终于爬出来时，这个街角已经是它们的了。'],
    r_nobody: ['Nobody comes. You squeak until the street goes quiet, then climb a bottle, slip, and climb again.', '没有谁来。你一直叫到街上安静下来，才踩着一个瓶子往上爬，滑下来，再爬。'],
    r_climb: ['Claws in the wire, one bottle, one jump. You are out, alone, and now you know you can be.', '爪子勾住铁丝，踩上一个瓶子，一跳。你出来了，一个人。现在你知道你做得到。'],
    r_fall: ['You fall back twice before a passer-by knocks the basket over. You run, bruised.', '你两次摔回筐底，直到路人碰翻了垃圾筐。你带着伤跑了。'],
    why_white: ['What you did for the white rat came back to you.', '你对白老鼠做过的事，回到了你身上。'],
  },
  when: (x) => { const w = whiteOf(x.s); return !!w && !w.w2 && x.day - w.day >= 4 && !x.s.trip && !x.s.carry && !isDependent(x.s); },
  weight: () => 8,
  open: () => ({ time: 'night', line: 'line', art: { layers: { can: true, shoes: 'near' }, pose: 'crouch' }, sound: 'steps' }),
  choices: [
    { id: 'call', label: 'call', run: (x) => {
      const w = whiteOf(x.s); w.w2 = x.day;
      if (w.how === 'share') {
        w.ally = true; w.helped = x.day;
        return O('r_help', { art: { layers: { can: true, white: 'help' }, pose: 'run' }, sound: 'squeak', key: true, why: ['why_white'], ach: ['white_friend'], calm: true });
      }
      if (w.how === 'steal') {
        w.enemy = x.place; injure(x.s, 'bite', 14, 'rats'); body(x.s, { food: -10, energy: -12 });
        if (x.s.spots?.[x.place]) x.s.spots[x.place].food = 0;
        x.s.mem[x.place] = { ...(x.s.mem[x.place] ?? {}), taken: x.day };
        return O('r_gang', { art: { layers: { can: true, white: 'gang', gang: true }, pose: 'run' }, sound: 'squeak', key: true, why: ['why_white'] });
      }
      body(x.s, { food: -8, energy: -15 });
      return O('r_nobody', { art: { layers: { can: true }, pose: 'crouch' }, sound: 'steps', key: true, why: ['why_white'] });
    } },
    { id: 'climb', label: 'climb', run: (x) => {
      const w = whiteOf(x.s); w.w2 = x.day; w.alone = true;
      if (x.roll('climb') < 0.55 * mobility(x.s) + x.s.rat.energy / 400) {
        body(x.s, { energy: -10 }); learn(x.s, 'selfRescue');
        return O('r_climb', { art: { layers: { can: true }, pose: 'run' }, sound: 'scrape', key: true, calm: true });
      }
      injure(x.s, 'bruise', 8, 'fall'); body(x.s, { energy: -14 });
      return O('r_fall', { art: { layers: { can: true, shoes: 'step' }, pose: 'run' }, sound: 'steps', key: true });
    } },
  ],
});

ev({
  id: 'W3', cat: 'W', kind: 'local', once: true,
  text: {
    line: ['The white rat finds you again. It walks on all four legs now, and it wants you to follow.', '白老鼠又找到了你。它四条腿都能走了，示意你跟上它。'],
    follow: ['Follow it', '跟它走'],
    stay: ['Not tonight', '今晚不去'],
    r_follow: ['It leads you through a gap you never noticed, to {place}, where the food is good and nobody else comes.', '它带你钻过一道你从没留意的缝，到了{place}，那里吃的多，也没别的鼠来。'],
    r_follow_none: ['It leads you round the block and shares what it found. Two of you eat better than one.', '它带你绕了一圈，把找到的东西分给你。两只一起吃，比一只吃得好。'],
    r_stay: ['It sits with you a while, then goes. It will be around.', '它在你身边待了一会儿才走。它会在附近的。'],
  },
  when: (x) => { const w = whiteOf(x.s); return !!w?.ally && x.day - (w.helped ?? x.day) >= 10 && !x.s.trip && !x.s.carry && !isDependent(x.s); },
  weight: () => 5,
  open: () => ({ time: 'night', line: 'line', art: { layers: { white: 'walk' }, pose: 'stand' }, sound: 'squeak' }),
  choices: [
    { id: 'follow', label: 'follow', run: (x) => {
      const near = knownRoutes(x.s).map((r) => r.to); const hd = PLACES[x.place].hood;
      const fresh = Object.keys(PLACES).filter((p) => PLACES[p].hood === hd && p !== x.place && fam(x.s, p) < 1 && seasonal(PLACES[p].food, season(x.s)) >= 4 && !PLACES[p].low);
      const to = fresh[0] ?? near.find((p) => fam(x.s, p) < 1);
      body(x.s, { food: 16 }); x.s.counts.meals += 1;
      if (to) { know(x.s, to, 1.5); x.s.story.white.showed = to; return O('r_follow', { p: { place: { k: `place.${to}` } }, art: { layers: { white: 'walk', crumbs: true }, pose: 'eat' }, sound: 'chew', key: true, calm: true }); }
      return O('r_follow_none', { art: { layers: { white: 'eat', crumbs: true }, pose: 'eat' }, sound: 'chew', key: true, calm: true });
    } },
    { id: 'stay', label: 'stay', run: () => O('r_stay', { art: { layers: { white: 'walk' }, pose: 'stand' }, sound: 'squeak', calm: true }) },
  ],
});

/* ===================================================================== hand-played moments (minigames) */
// Each: params (what the page is given), clamp (the page's report, held to what the game allows),
// auto (the same moment by dice, for "let it play itself" and for the test bots), finish (the outcome).
export const MINIS = {};
export const MINI_OF = { H_NEST: 'nest' };
const num = (v, lo, hi, d = lo) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d);
const mtext = (id, k, en, zh) => { TEXT[`${id}.${k}`] = { en, zh }; };

/* -------- Pizza Challenge (the slice at the subway stairs): hold to drag, turn at the landing, let go to hide */
MINIS.pizza = {
  params: (s) => ({ ally: !!s.story?.white?.ally, people: s.night?.used >= 2 ? 3 : 4, len: 100, sign: MINI_SPOTS.N_SLICE[placeOf(s)]?.sign ?? 'Subway' }),
  clamp: (r) => ({ got: num(r.got, 0, 1, 0), caught: Math.round(num(r.caught, 0, 6, 0)), done: !!r.done, hid: Math.round(num(r.hid, 0, 9, 0)) }),
  auto: (x, p) => { const bad = x.roll('pizzaAuto') < 0.22 - (p.ally ? 0.08 : 0); return { got: bad ? 0.35 : 0.85, caught: bad ? 1 : 0, done: !bad, hid: 2, auto: true }; },
  finish: (x, r, p) => {
    const s = x.s; const total = Math.round(50 * r.got);
    const now = Math.min(total, Math.max(4, Math.round(total * 0.4)));
    if (now > 0) { body(s, { food: now }); s.counts.meals += 1; }
    if (total > now) { dropFood(s, x.place, total - now); note(s, 'here.leftHere', { n: total - now, place: x.place }); }
    if (r.caught >= 3 && x.roll('stomp') < 0.25) { body(s, { health: -100 }, 'stomp'); return O('mini_dead', { death: 'stomp', pose: 'none', sound: 'steps' }); }
    if (r.caught > 0) injure(s, 'bruise', 5 * r.caught, 'people');
    const ach = r.done && r.got >= 0.6 ? ['pizza_rat'] : [];
    if (p.ally) s.story.white.pizza = x.day;
    const k = r.done && r.got >= 0.6 ? (p.ally ? 'mini_full_ally' : 'mini_full') : r.got > 0.15 ? 'mini_part' : 'mini_lost';
    return O(k, { p: { n: total, caught: r.caught }, art: { layers: { pizza: true, ...(p.ally ? { white: 'eat' } : {}) } }, pose: total > 0 ? 'eat' : 'limp', sound: total > 0 ? 'chew' : 'steps', key: true, ach, why: r.caught ? ['why_mini_caught'] : [] });
  },
};
mtext('N_SLICE', 'mini_full', 'All the way down. The slice is bigger than you, and it is yours: {n} worth of food.', '一路拖到了底。披萨比你还大，现在是你的了：够吃 {n}。');
mtext('N_SLICE', 'mini_full_ally', 'You and the white rat drag it down together and share it at the bottom.', '你和白老鼠一起把它拖到底，在楼梯下面分着吃。');
mtext('N_SLICE', 'mini_part', 'Some of it made it down with you: {n} worth. The rest is somewhere on the stairs.', '有一部分跟你一起到了底：够吃 {n}。剩下的落在楼梯上了。');
mtext('N_SLICE', 'mini_lost', 'Feet everywhere. You let go and run. The slice stays on the stairs.', '到处都是脚。你松了口，逃走了。披萨留在了楼梯上。');
mtext('N_SLICE', 'mini_dead', 'Too many feet, too close. You did not let go in time.', '脚太多，太近了。你没来得及松口。');
mtext('N_SLICE', 'why_mini_caught', 'Moving while people pass gets you kicked. Letting go hides you.', '有人经过时还在动，就会挨踢。松手就能藏起来。');

/* -------- Subway Escape (the platform in the tunnel): watch the light and the rumble, cross the tracks, into the crack */
MINIS.subway = {
  params: (s) => ({ lanes: 3, short: false, sign: MINI_SPOTS.N_TRACKS[placeOf(s)]?.sign ?? '' }),
  clamp: (r, p) => ({ reached: !!r.reached, hits: Math.round(num(r.hits, 0, 3, 0)), back: !!r.back }),
  auto: (x, p) => { const ok = x.roll('subAuto') < 0.72 * mobility(x.s); return { reached: ok, hits: ok ? 0 : 1, back: !ok, auto: true }; },
  finish: (x, r, p) => {
    const s = x.s;
    if (r.hits >= 3) { body(s, { health: -100 }, 'train'); return O(x.ev.id === 'B10' ? 'mini_dead' : 'mini_dead', { death: 'train', pose: 'none', sound: 'train' }); }
    if (r.hits > 0) injure(s, 'bruise', 10 * r.hits, 'train');
    if (x.ev.id === 'B10') {
      if (!r.reached) { turnBack(s); return O('r_back', { pose: 'limp', sound: 'train', why: ['why_wait'] }); }
      return O(r.hits ? 'r_run_hurt' : 'r_run', { art: { layers: { lightAhead: false } }, pose: r.hits ? 'limp' : 'run', sound: 'train', why: ['why_wait'] });
    }
    if (!r.reached) return O('mini_back', { pose: r.hits ? 'limp' : 'crouch', sound: 'train', key: !!r.hits });
    // the crack leads across the river (or round the island): those places go on your map
    const to = MINI_SPOTS.N_TRACKS[x.place]?.to ?? ['mn_59'];
    const fresh = to.find((p) => !s.mem[p]) ?? to[0];
    learn(s, 'subwayCrack'); learn(s, `crack_${x.place}`);
    for (const p of to) know(s, p, 1.2);
    return O('mini_through', { p: { place: { k: `place.${fresh}` } }, art: { layers: { lightAhead: true } }, pose: 'run', sound: 'train', key: true, ach: ['subway_runner'], why: ['why_crack'] });
  },
};
mtext('B10', 'mini_dead', 'The light was already on you.', '车灯已经照到了你身上。');
mtext('N_TRACKS', 'mini_dead', 'The light was already on you.', '车灯已经照到了你身上。');
mtext('N_TRACKS', 'mini_through', 'Into the crack. Warm air in your face, and the old tunnel goes all the way to {place}.', '钻进了墙缝。暖风扑面，这条老隧道一直通到{place}。');
mtext('N_TRACKS', 'mini_back', 'You stay on the platform side. The crack will still be there.', '你退回了站台这边。那道缝还会在那里。');
mtext('N_TRACKS', 'why_crack', 'Behind the tiles, old tunnels run under the rivers: a way to places you could not reach before.', '瓷砖后面，老隧道从河底下穿过去：通往你以前到不了的地方。');

/* -------- Build Your Nest (at home): drag what you find into the hollow; warmth, dryness, a hidden way in */
export const NEST_ITEMS = {
  tissue: { warm: 14, dry: 0, safe: 2 }, leaves: { warm: 10, dry: 2, safe: 6 }, cloth: { warm: 18, dry: 2, safe: 2 },
  paper: { warm: 6, dry: 0, safe: 10 }, plastic: { warm: 2, dry: 22, safe: 2 }, cardboard: { warm: 8, dry: 6, safe: 12 },
};
export const NEST_SLOTS = ['floor', 'floor2', 'wallL', 'wallR', 'roof', 'door'];
// where a thing goes matters: plastic keeps water out only on the floor, paper hides you only at the door
const slotBonus = (slot, item) => ({
  floor: { plastic: { dry: 18 }, cloth: { warm: 6 } }, floor2: { plastic: { dry: 12 }, cardboard: { dry: 6 } },
  wallL: { leaves: { warm: 6 } }, wallR: { tissue: { warm: 6 } }, roof: { cardboard: { dry: 10, safe: 6 }, plastic: { dry: 8 } },
  door: { paper: { safe: 14 }, leaves: { safe: 10 }, cardboard: { safe: 10 } },
}[slot]?.[item] ?? {});
export function nestScore(layout) {
  const t = { warm: 10, dry: 0, safe: 10 };
  for (const { slot, item } of layout) {
    const b = NEST_ITEMS[item]; const x = slotBonus(slot, item); if (!b) continue;
    t.warm += b.warm + (x.warm ?? 0); t.dry += b.dry + (x.dry ?? 0); t.safe += b.safe + (x.safe ?? 0);
  }
  return { warm: clamp(t.warm), dry: clamp(t.dry), safe: clamp(t.safe) };
}
MINIS.nest = {
  params: (s) => {
    // what lies around this place: its bedding kind first, then what a city always leaves about
    const kind = { paper: 'paper', leaves: 'leaves', cardboard: 'cardboard', insulation: 'cloth', cloth: 'cloth' }[PLACES[placeOf(s)].bedding?.kind] ?? null;
    const pool = ['tissue', 'leaves', 'cloth', 'paper', 'plastic', 'cardboard'];
    const start = kind ? [kind, ...pool.filter((k) => k !== kind)] : pool;
    const items = [...start, start[0], start[1], start[2]].slice(0, 9);
    const h = home(s);
    return { items, slots: NEST_SLOTS, had: h?.layout ?? [], pups: !!dependentLitter(s) || !!s.family.pregnancy };
  },
  clamp: (r, p) => {
    const left = [...p.items]; const used = new Set(); const layout = [];
    for (const x of Array.isArray(r.layout) ? r.layout.slice(0, NEST_SLOTS.length) : []) {
      const i = left.indexOf(x?.item);
      if (i < 0 || !NEST_SLOTS.includes(x?.slot) || used.has(x.slot)) continue;
      left.splice(i, 1); used.add(x.slot); layout.push({ slot: x.slot, item: x.item });
    }
    return { layout };
  },
  auto: (x, p) => ({ layout: NEST_SLOTS.map((slot, i) => ({ slot, item: p.items[i] })).filter((l) => l.item), auto: true }),
  finish: (x, r, p) => {
    const s = x.s; const h = home(s); const sc = nestScore(r.layout);
    if (!h) return O('r_nohome', { pose: 'sniff' });
    h.layout = r.layout; h.built = x.day;
    h.insulation = Math.max(h.insulation, sc.warm); h.safety = sc.safe; h.dryness = sc.dry; h.floodproof = h.floodproof || sc.dry >= 55;
    body(s, { energy: -Math.min(12, 2 * r.layout.length) });
    const best = sc.warm >= sc.dry && sc.warm >= sc.safe ? 'warm' : sc.dry >= sc.safe ? 'dry' : 'safe';
    return O(r.layout.length >= 4 ? `r_built_${best}` : 'r_thin', { p: { warm: sc.warm, dry: sc.dry, safe: sc.safe }, art: { scene: 'nest', layers: { bedding: 'thick', ...(p.pups ? { pups: 3 } : {}) } }, pose: 'curl', sound: 'leaves', key: !h.firstBuilt, calm: true, ach: sc.warm >= 60 && sc.dry >= 40 && sc.safe >= 40 ? ['nest_builder'] : [], why: ['why_nest'] });
  },
};
ev({
  id: 'H_NEST', cat: 'H', kind: 'home',
  text: {
    line: ['The hollow is bare. Whatever you drag in, you and yours will sleep on.', '窝里空空的。你拖进来什么，你和你的孩子就睡在什么上面。'],
    build: ['Build the nest', '搭窝'],
    r_built_warm: ['Soft and deep. Warmth {warm}, dry {dry}, hidden {safe}.', '又软又厚。保暖 {warm}，防水 {dry}，隐蔽 {safe}。'],
    r_built_dry: ['The floor stays dry now. Warmth {warm}, dry {dry}, hidden {safe}.', '现在地面是干的了。保暖 {warm}，防水 {dry}，隐蔽 {safe}。'],
    r_built_safe: ['From outside, nobody would know anyone lives here. Warmth {warm}, dry {dry}, hidden {safe}.', '从外面看，没人知道这里住着谁。保暖 {warm}，防水 {dry}，隐蔽 {safe}。'],
    r_thin: ['A thin nest, for now. Warmth {warm}, dry {dry}, hidden {safe}.', '暂时是个薄窝。保暖 {warm}，防水 {dry}，隐蔽 {safe}。'],
    r_nohome: ['There is no nest here to build.', '这里没有能搭的窝。'],
    why_nest: ['Warmth helps you rest and keeps pups alive in the cold; a dry floor survives the rain; a hidden way in keeps cats and other rats out.', '保暖让你睡得好，冬天能保住幼崽；地面干，下雨也不怕；入口隐蔽，猫和别的老鼠就找不进来。'],
  },
  when: () => false, // opened from the night screen (Line the nest, or a new nest)
  open: () => ({ time: 'night', line: 'line', art: { scene: 'nest', layers: {} }, pose: 'sniff', sound: 'leaves' }),
  choices: [{ id: 'build', label: 'build', run: () => ({ mini: 'nest' }) }],
});

/** The brief's 37 event types and where each lives (for the docs and tests). */
/* ===================================================================== N — tonight's chances (js/chances.js) */
defineChances(ev, { note, O, body, injure, know, fam, activeInjury, stageOf, stageAtLeast, firstBite, seekMate, homeOk, home, routesFrom, ride: (s, to, how) => rideTo(s, to, how) });

export const CATALOG = {
  A: ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08'],
  B: ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B07', 'B08', 'B09', 'B10'],
  C: ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08'],
  D: ['D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09', 'D10', 'D11'],
  K: ['K_BRIDGE', 'K_FERRY', 'K_DUMBO', 'K_LIC', 'K_MH', 'K_SG', 'D05P', 'D07I'],
  N: CHANCE_IDS,
  W: ['W1', 'W2', 'W3'],
  H: ['H_NEST'],
};
