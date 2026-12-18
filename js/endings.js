/**
 * endings.js — The name of a life, and the achievement book.
 *
 * A title is chosen from the life's real record. Every title checks its own evidence:
 * the place, the count, the order of events, who was there. If nothing matches, the ending
 * falls back to a sound or object from the very first card. A life still going gets
 * "A Life Still Unfolding" and no epitaph.
 *
 * The cause of death is kept apart from the title: a rat that escaped a flood may die of
 * old age much later, and its title can still be "The Red Steps".
 */
import { PLACES, HOODS } from './data/places.js';
const boroOf = (p) => HOODS[PLACES[p].hood].boro;
import { AGE, ageOf, stageOf, city, home } from './lib.js';

export const TITLES = {
  red_steps: { en: ['The Red Steps', 'The night you went hungry was the night you found the way out.'], zh: ['红砖台阶', '那个没吃上饭的夜晚，你找到了日后的生路。'] },
  full_nest: { en: ['A Full Nest', 'Your pups followed you down the path your mother once showed you.'], zh: ['子孙满堂', '当年妈妈带你走过的那条路，后来你又带孩子们走了一遍。'] },
  two_winters: { en: ['Two Winters', 'You spent two winters in a crack they sealed before lunch.'], zh: ['两个冬天', '你在这里过了两个冬天，他们一上午就把它填平了。'] },
  moving_address: { en: ['A Moving Address', 'Twice, you came home to a wall where a door used to be.'], zh: ['搬来搬去的地址', '有两次，你回到家，门口只剩下一堵墙。'] },
  room_for_two: { en: ['Room for Two', 'That winter, you could hear another heartbeat beside your own.'], zh: ['两个心跳', '那年冬天，你身边多了一个心跳。'] },
  morning_shift: { en: ['The Morning Shift', 'The shop opened at six the next morning, just as it always had.'], zh: ['早班', '第二天清晨六点，那家店照常开门了。'] },
  winter_alone: { en: ['A Winter Alone', 'On the last night of winter, one set of tracks still led home.'], zh: ['独自过冬', '冬天的最后一夜，雪地里仍有一行脚印通向家。'] },
  one_meal: { en: ['One Small Meal', 'You were just learning to find your own dinner.'], zh: ['一小顿饭', '你才刚学会自己找晚饭。'] },
  one_block: { en: ['A World in One Block', 'It took you a lifetime to learn a block most people cross in a minute.'], zh: ['一个街区的世界', '别人一分钟就能走完的街区，你用了一生才走熟。'] },
  still: { en: ['A Life Still Unfolding', 'The observation ends here. You go on.'], zh: ['仍在继续的一生', '观察到这里结束。你还在继续。'] },
  five_boroughs: { en: ['All Five Boroughs', 'Every bridge you could find, and the ferry too. Then one dry corner to come back to.'], zh: ['走遍五区', '能找到的桥你都过了，渡轮也坐了。最后，总有一个干燥的角落等你回来。'] },
  across_river: { en: ['Across the River', 'You were born on one side of the water and grew old on the other.'], zh: ['河的对岸', '你生在河的这一边，老在河的那一边。'] },
  fb_lm_shop: { en: ['Under the Shutter', 'Above the place you were born, the shutter still rises at six.'], zh: ['卷帘门下', '你出生的地方上面，卷帘门依旧在六点升起。'] },
  fb_lm_shop_closed: { en: ['Under the Shutter', 'Above the place you were born, the shutter stays down now.'], zh: ['卷帘门下', '你出生的地方上面，卷帘门如今不再升起。'] },
  fb_bk_high: { en: ['Under the Bridge', 'Above the place you were born, the trains still cross the river all night.'], zh: ['桥下', '你出生的地方上面，列车整夜依旧过河。'] },
  fb_q_nest: { en: ['By the Loading Dock', 'The trucks you were born beside still back in before dawn.'], zh: ['装卸台边', '你出生时身边的那些卡车，天亮前依旧倒车进来。'] },
  fb_bx_nest: { en: ['Beside the Boiler', 'The boiler you were born beside still hums through the winter.'], zh: ['锅炉旁', '你出生时身边的那台锅炉，整个冬天依旧嗡嗡作响。'] },
  fb_sg_nest: { en: ['Top of the Slope', 'Below the place you were born, the ferry still comes in every half hour.'], zh: ['坡顶', '你出生的地方下面，渡轮依旧每半小时靠一次岸。'] },
};

const chose = (s, ev, choice) => s.log.some((l) => l.ev === ev && l.choice === choice);

/* ------------------------------------------------------------------ the life's route (人生称号): one of seven, from the record */
export const ROUTES = {
  pizza_rat: { en: ['Pizza Rat', 'You dragged a slice bigger than you down the subway stairs.'], zh: ['披萨鼠', '你把一块比你还大的披萨拖下了地铁楼梯。'] },
  nyc_explorer: { en: ['NYC Explorer', 'You saw more of the city than most rats ever do.'], zh: ['纽约探险家', '你见过的纽约，比大多数老鼠一辈子见的都多。'] },
  rat_king: { en: ['Rat King', 'Other rats made way for you, and some followed.'], zh: ['鼠王', '别的老鼠给你让路，有的还跟着你。'] },
  family_first: { en: ['Family First', 'Everything you found, you carried home.'], zh: ['家庭至上', '你找到的一切，都带回了家。'] },
  subway_legend: { en: ['Subway Legend', 'The tracks, the trains, the cracks in the tile: you knew them all.'], zh: ['地铁传奇', '轨道、列车、瓷砖上的缝：你都摸透了。'] },
  lone_survivor: { en: ['Lone Survivor', 'No colony, no mate, no help, and still you lasted.'], zh: ['独行幸存者', '没有鼠群，没有伴侣，没人帮忙，你还是撑了下来。'] },
  neighborhood_terror: { en: ['Neighborhood Terror', 'You took what you wanted, and the block remembered.'], zh: ['街区恶霸', '你想要什么就抢什么，整条街都记住了你。'] },
  city_pup: { en: ['Born in the City', 'A few weeks and a few blocks: that was the whole of it.'], zh: ['生在纽约', '几个星期，几个街区：这就是全部了。'] },
};
export const ROUTE_ORDER = Object.keys(ROUTES).filter((k) => k !== 'city_pup');
const count = (s, f) => s.log.filter(f).length;
/**
 * Scores every route from what is in the record and picks the highest (ties: the order above).
 * Each score comes with the facts behind it, shown on the poster as "why this title".
 */
export function routeFor(s) {
  const pizzaDown = s.log.filter((l) => l.ev === 'N_SLICE' && l.choice === 'drag' && (l.mini ? l.mini.done && l.mini.got >= 0.6 : /_win$|mini_full/.test(l.result ?? '')));
  const boros = Object.keys(s.boros ?? {}).length;
  const places = new Set(s.trail.map((x) => x.place)).size;
  const km = Math.round((s.counts.km ?? 0) * 10) / 10;
  const friends = (s.companions ?? []).filter((c) => ['colony', 'neighbour'].includes(c.kind)).length + (s.story?.white?.ally ? 1 : 0);
  const won = count(s, (l) => /N_RIVAL\.stand_win|\.r_win$/.test(l.result ?? ''));
  const fights = count(s, (l) => ['fight', 'stand'].includes(l.choice));
  const raised = s.family.litters.filter((l) => l.kin === 'own').reduce((a, l) => a + (l.independent ?? 0), 0);
  const litters = s.family.litters.filter((l) => l.kin === 'own').length;
  const tracks = count(s, (l) => l.ev === 'N_TRACKS' && /mini_through/.test(l.result ?? ''));
  const tunnels = count(s, (l) => l.ev === 'B10') + (s.counts.trains ?? 0);
  const mates = (s.companions ?? []).filter((c) => c.kind === 'mate').length + (s.family.mated ?? 0);
  const alone = s.counts.wintersAlone ?? 0;
  const refused = count(s, (l) => l.ev === 'D04' && l.choice === 'alone');
  const stole = count(s, (l) => l.choice === 'steal') + (s.story?.white?.how === 'steal' ? 1 : 0);
  const age = ageOf(s);
  const R = {
    // a feat done once counts for more than a habit: the slice, the tracks
    pizza_rat: { score: pizzaDown.length * 18 + (s.story?.white?.pizza ? 2 : 0), facts: { n: pizzaDown.length } },
    nyc_explorer: { score: Math.max(0, boros - 1) * 2.5 + Math.min(places, 20) * 0.2 + Math.min(km, 60) * 0.08, facts: { boros, places, km } },
    // a king wins: friends count fully only for a rat that has won its corner
    rat_king: { score: won * 3 + friends * (won > 0 ? 1.5 : 0.4) + (fights >= 3 ? 1 : 0), facts: { friends, won } },
    family_first: { score: raised * 1.2 + litters * 2, facts: { raised, litters } },
    subway_legend: { score: tracks * 10 + tunnels * 0.8, facts: { tracks, tunnels } },
    lone_survivor: { score: refused * 1.5 + alone * 1.5 + (litters === 0 && mates === 0 && age >= 300 ? 3 : 0) + (friends === 0 ? 1.5 : 0), facts: { winters: alone, days: age, refused } },
    neighborhood_terror: { score: stole * 3 + fights * 1.2 + (s.story?.white?.enemy ? 2 : 0), facts: { stole, fights } },
  };
  let best = ROUTE_ORDER[0]; for (const id of ROUTE_ORDER) if (R[id].score > R[best].score) best = id;
  const scores = Object.fromEntries(ROUTE_ORDER.map((id) => [id, Math.round(R[id].score * 10) / 10]));
  // a life too short for any of the seven: said as it was, not dressed up
  if (R[best].score < 3 && age < 75) return { id: 'city_pup', facts: { days: age }, scores };
  if (R[best].score <= 0) best = 'lone_survivor';
  return { id: best, facts: R[best].facts, scores };
}

/** Most familiar place of the life (ties go to the place lived in longest). */
export function mostFamiliar(s) {
  const lived = new Set(Object.values(s.homes).map((h) => h.place));
  return Object.entries(s.mem).sort((a, b) => b[1].fam - a[1].fam || (lived.has(b[0]) - lived.has(a[0])))[0]?.[0] ?? s.birth.place;
}

export function titleFor(s) {
  const dead = s.ended && !s.ended.alive;
  const age = ageOf(s);
  const ev = (id, evidence) => ({ id, evidence, scene: sceneFor(s, id), empty: dead && livedAt(s, sceneFor(s, id).place) });

  if (!dead) return { id: 'still', evidence: { age }, scene: sceneFor(s, 'still'), empty: false };

  // The Red Steps: gave up the rice for the wall, and later the steps really saved it from the water
  if (chose(s, 'A01', 'wall') && s.flags.escapedViaSteps) return ev('red_steps', { wall: s.log.find((l) => l.ev === 'A01').day, flood: s.flags.escapedViaSteps });
  // A Full Nest: followed its mother to the entrance, later led its own pups down the same path
  const raised = s.family.litters.filter((l) => l.kin === 'own').reduce((a, l) => a + l.independent, 0);
  if (s.learned.followedMother && s.flags.ledSamePath && raised > 0) return ev('full_nest', { raised });
  // Two Winters: exactly two winters in one crack, sealed in the morning
  const sealedTwo = Object.values(s.homes).find((h) => h.state === 'sealed' && h.winters === 2 && h.sealedAt?.time === 'morning');
  if (sealedTwo) return ev('two_winters', { place: sealedTwo.place, sealed: sealedTwo.sealedAt });
  // A Moving Address: exactly twice came home to a sealed nest
  if (s.counts.seals === 2) return ev('moving_address', { seals: 2 });
  // All Five Boroughs: set foot in every one, and still had a nest to come back to
  if (Object.keys(s.boros ?? {}).length === 5 && home(s)) return ev('five_boroughs', { boros: s.boros });
  // Across the River: born in one borough, settled and grew old in another
  const lastHome = home(s) ?? Object.values(s.homes).sort((a, b) => (b.since ?? 0) - (a.since ?? 0))[0];
  if (lastHome && boroOf(lastHome.place) !== boroOf(s.birth.place) && stageOf(s) === 'old') return ev('across_river', { from: s.birth.place, to: lastHome.place });
  // Room for Two: long alone, then in old age shared a nest through a winter
  if (s.flags.longAlone && s.flags.sharedOldWinter) return ev('room_for_two', { alone: s.flags.longAlone, shared: s.flags.sharedOldWinter });
  // The Morning Shift: knew the shop's six o'clock from childhood, lived beneath it, and the shop still opens
  const underShop = Object.values(s.homes).some((h) => h.place === 'lm_shop') && (home(s)?.place === 'lm_shop' || PLACES[s.rat.at.place].hood === 'lm');
  if (s.learned.shopSchedule && underShop && city(s).shopOpen(s.day + 1)) return ev('morning_shift', { learned: s.learned.shopSchedule.day });
  // A Winter Alone: came through a full winter alone, and is alone at the end
  if ((s.counts.wintersAlone ?? 0) >= 1 && !s.companions.some((c) => !c.until)) return ev('winter_alone', { winters: s.counts.wintersAlone });
  // One Small Meal: had just found its first meal alone
  if (s.flags.firstBite != null && s.day - s.flags.firstBite <= 30 && age < AGE.independent + 40) return ev('one_meal', { firstBite: s.flags.firstBite });
  // A World in One Block: never left one neighbourhood, and learned it well
  const hoods = new Set(s.trail.map((t) => PLACES[t.place].hood));
  const wellKnown = Object.entries(s.mem).filter(([, m]) => m.fam >= 2).length;
  if (hoods.size === 1 && wellKnown >= 3 && age >= 150) return ev('one_block', { places: wellKnown });
  // nothing matched: end on something from the first card
  const fb = s.birth.place === 'lm_shop' && !city(s).shopOpen(s.day) ? 'fb_lm_shop_closed' : `fb_${s.birth.place}`;
  return { id: TITLES[fb] ? fb : 'fb_lm_shop', evidence: { birth: s.birth.place }, scene: { place: s.birth.place, sound: s.firstSense }, empty: dead };
}

const livedAt = (s, place) => Object.values(s.homes).some((h) => h.place === place);
function sceneFor(s, id) {
  if (id === 'red_steps') return { place: 'lm_steps', sound: 'drip' };
  if (id === 'five_boroughs' || id === 'across_river') { const p = home(s)?.place ?? s.rat.at.place; return { place: p, sound: PLACES[p].sound }; }
  if (id === 'winter_alone') return { place: home(s)?.place ?? s.rat.at.place, sound: 'wind', snow: true, tracks: true };
  if (id === 'morning_shift') return { place: 'lm_shop', sound: 'shutter', outside: true };
  if (id === 'two_winters') return { place: Object.values(s.homes).find((h) => h.state === 'sealed')?.place ?? s.rat.at.place, sound: 'scrape', cement: true };
  const p = mostFamiliar(s);
  return { place: p, sound: s.firstCardSense ?? PLACES[p].sound };
}

/* ------------------------------------------------------------------ achievements (kept across lives) */
/**
 * The 24 achievements of the brief, in its order, with stable ids. Each is earned by something the
 * rat actually did, recorded with the day and the place. The collection is kept across lives; nests,
 * stash, map memory and family belong to one life.
 */
export const ACHIEVEMENTS = {
  first_bite: { en: ['First Bite', 'After weaning, find food yourself and actually eat it.'], zh: ['第一口', '断奶后第一次自己找到并吃下食物。'] },
  save_a_bite: { en: ['Save a Bite', 'Carry food you found back to the nest and put it away.'], zh: ['存一口', '把亲自带回来的食物存进窝里。'] },
  warmer_bed: { en: ['A Warmer Bed', 'Bring material home and make the nest warmer or softer.'], zh: ['暖一点的床', '带回材料，让窝真的更保暖或更软。'] },
  home_before_dawn: { en: ['Home Before Dawn', 'Get back to your nest from outside before daylight.'], zh: ['天亮前到家', '从窝外赶在天亮前回到住处。'] },
  new_address: { en: ['A New Address', 'Move into another nest that works and spend a night there.'], zh: ['新住址', '搬进另一处能用的窝，并在那里过夜。'] },
  fresh_water: { en: ['Fresh Water', 'Find a new water source and drink there.'], zh: ['新水源', '发现新的水源，并在那里喝到水。'] },
  gap_in_the_wall: { en: ['A Gap in the Wall', 'Find a shortcut and actually get through it.'], zh: ['墙上的缺口', '发现一条捷径，并真的走通。'] },
  red_brick_secret: { en: ['Red Brick Secret', 'Confirm on the spot that the red-step entrance is usable.'], zh: ['红砖的秘密', '在现场确认红台阶的入口真能走。'] },
  after_closing: { en: ['After Closing', 'Learn when a place has food, and get some at that time.'], zh: ['打烊之后', '摸清一处的觅食时段，并在那个时段真的拿到吃的。'] },
  across_the_water: { en: ['Across the Water', 'Cross to another borough and do something there.'], zh: ['过了河', '真的跨到另一个区，并在那里做一件当地的事。'] },
  five_boroughs: { en: ['Five Boroughs', 'Do something local in each of the five boroughs, in one life.'], zh: ['五个区', '同一只鼠在五个区各做过至少一件当地的事。'] },
  different_door: { en: ['A Different Door', 'When your food source fails, find food somewhere else.'], zh: ['换一扇门', '原来的食源断了以后，从别处真的找到吃的。'] },
  above_waterline: { en: ['Above the Waterline', 'In a flood, leave by a high way you remembered.'], zh: ['水线之上', '涨水时，靠先前记住的高处路线成功离开。'] },
  long_way_round: { en: ['The Long Way Round', 'When the way is closed, go round and still get there.'], zh: ['绕远路', '原路关闭以后，绕路走到原来的目的地。'] },
  under_cover: { en: ['Under Cover', 'Meet a real danger and get through it by taking cover.'], zh: ['躲好了', '遇到明确的危险，躲进掩体里熬过去。'] },
  back_on_my_feet: { en: ['Back on My Feet', 'Rest while hurt, heal, and do again what the injury made hard.'], zh: ['重新站起来', '受伤时好好休养，痊愈后重新做到先前做不了或更费力的事。'] },
  out_of_the_cold: { en: ['Out of the Cold', 'In a cold snap, find warmth and get through the night safely.'], zh: ['躲过寒潮', '寒潮时找到暖和的地方，平安过夜。'] },
  old_shortcut: { en: ['The Old Shortcut', 'Old now, walk again a way you learned when young.'], zh: ['老路', '老了以后，再走一条年轻时亲自认过的路。'] },
  familiar_scent: { en: ['A Familiar Scent', 'On another night, meet and recognise a rat you knew.'], zh: ['熟悉的气味', '在另一个夜晚，遇到并认出一只认识的同类。'] },
  room_at_the_fence: { en: ['Room at the Fence', 'In a fight over territory, leave by a way round the edge.'], zh: ['围栏边上', '遇到领地冲突，沿着外围能走的路离开。'] },
  one_more_trip: { en: ['One More Trip', 'In one move, carry your pups across in two trips.'], zh: ['再跑一趟', '同一次搬窝中，真的完成两趟幼崽转移。'] },
  all_grown_up: { en: ['All Grown Up', 'A pup you cared for actually goes off on its own.'], zh: ['长大了', '自己照料过的一只幼崽真的独立了。'] },
  life_on_this_block: { en: ['A Life on This Block', 'Live on one block through a change of season, and keep eating and coming home there.'], zh: ['这条街上的一生', '在一个街区住过一次换季，变化之后仍在当地觅食、回窝。'] },
  another_new_yorker: { en: ['Another New Yorker', 'Finish two lives with different birth nests or different outcomes.'], zh: ['又一个纽约客', '完成两局出生窝不同、或真实结果不同的鼠生。'] },
};
export const ACH_ORDER = Object.keys(ACHIEVEMENTS);
/** Earlier collections kept from before the 24 (the minigames, the white rat, a full three years). */
export const EXTRA_ACH = {
  pizza_rat: { en: ['Pizza Rat', 'Drag a whole slice down the subway stairs.'], zh: ['披萨鼠', '把一整块披萨拖下地铁楼梯。'] },
  subway_runner: { en: ['Subway Runner', 'Cross the tracks to the crack in the wall.'], zh: ['地铁跑者', '穿过轨道，钻进墙上的那道缝。'] },
  nest_builder: { en: ['Nest Builder', 'Build a nest that is warm, dry and hidden.'], zh: ['筑巢高手', '搭出一个又暖、又干、又隐蔽的窝。'] },
  white_friend: { en: ['A Friend in White', 'Feed a stranger, and be pulled out by it later.'], zh: ['白色的朋友', '分过食物的陌生鼠，后来把你救了出来。'] },
  ferry_rat: { en: ['Ferry Rat', 'Ride the ferry across the harbour.'], zh: ['渡轮鼠', '坐渡轮穿过港湾。'] },
  home_again: { en: ['Home Again', 'Move back into an old nest that is still there.'], zh: ['重回旧居', '重新住回仍然可用的旧窝。'] },
  old_neighbor: { en: ['Old Neighbor', 'Grow old in the neighbourhood where you were born.'], zh: ['老街坊', '在出生的街区度过晚年。'] },
  still_here: { en: ['Still Here', 'Be alive when the three-year observation ends.'], zh: ['还在这里', '三年观察结束时依然活着。'] },
};
export const EXTRA_ORDER = Object.keys(EXTRA_ACH);
/** Ids from earlier versions, read into the new book. */
export const ACH_RENAMED = { back_door_regular: 'after_closing', high_ground: 'above_waterline', winterproof: 'out_of_the_cold', over_the_river: 'across_the_water' };

/** How far along an achievement is, for this life (or across lives): {n, of} or null. */
export function achProgress(id, s, lives = []) {
  if (id === 'five_boroughs') return { n: Object.keys(s?.localBoros ?? {}).length, of: 5 };
  if (id === 'one_more_trip') return { n: Math.min(2, s?.carry?.batches ?? 0), of: 2 };
  if (id === 'another_new_yorker') return { n: Math.min(2, distinctLives(lives)), of: 2 };
  return null;
}
/** Finished lives that differ from each other by birth nest or by how they came out. */
export function distinctLives(lives) {
  const seen = new Set();
  for (const l of lives) seen.add(`${l.birth?.place}|${l.route ?? ''}|${l.title ?? ''}|${l.ended?.cause ?? (l.ended?.alive ? 'alive' : '')}`);
  return lives.length >= 2 ? Math.min(seen.size, lives.length) : lives.length;
}

export function achievementsAtEnd(s) {
  const out = [];
  if (stageOf(s) === 'old' && (home(s) ? PLACES[home(s).place].hood : PLACES[s.rat.at.place].hood) === s.birth.hood) out.push('old_neighbor');
  if (ageOf(s) >= AGE.cap) out.push('still_here');
  return out;
}

/* ------------------------------------------------------------------ the review of a life (from its record only) */
const PRIORITY = ['A01', 'D06', 'K_FERRY', 'K_BRIDGE', 'MAP', 'D05P', 'A03', 'K_DUMBO', 'K_LIC', 'K_MH', 'K_SG', 'D07', 'D04', 'B06', 'A02'];
const SKIP = { K_BRIDGE: ['back'], K_FERRY: ['leave', 'wait'], D04: ['later', 'alone'], D06: ['leave'] };

/** The one choice this life turned on: taken from the log, never made up. Null if there was none. */
export function decisiveChoice(s) {
  const real = s.log.filter((l) => l.choice && !(SKIP[l.ev] ?? []).includes(l.choice));
  const outside = (l) => l.ev !== 'MAP' || boroOf(l.place) !== boroOf(s.birth.place);
  for (const ev of PRIORITY) { const l = real.find((x) => x.ev === ev && outside(x)); if (l) return l; }
  return real.find((l) => l.key) ?? null;
}

/** What became of this rat's family, counted the way My Rat counts it. */
export function familyOutcome(s) {
  const own = s.family.litters.filter((l) => l.kin === 'own');
  const born = own.reduce((a, l) => a + l.born, 0);
  const raised = own.reduce((a, l) => a + (l.independent ?? 0), 0);
  const unknown = own.reduce((a, l) => a + (l.unknown ?? 0), 0);
  const lastRaised = [...own].reverse().find((l) => (l.independent ?? 0) > 0);
  const where = lastRaised ? (s.homes[lastRaised.homeId]?.place ?? lastRaised.place) : null;
  return { born, raised, unknown, litters: own.length, mated: s.family.matings.length, sex: s.rat.sex, where };
}

/** One sentence written from this life: what it turned on, and how it came out. Keys + params for i18n. */
export function lifeLine(s) {
  const d = decisiveChoice(s); const fam = familyOutcome(s);
  let clause = { k: 'life.c.first' };
  // the brief's line: only a rat that had found a high way, and used it when the water came
  if (s.achAt?.above_waterline) clause = { k: 'life.c.uphill' };
  else if (s.mode === 'same-door' && s.log.some((l) => l.ev === 'A03')) clause = { k: 'life.c.door' };
  else if (d?.ev === 'A01') clause = { k: d.choice === 'wall' ? 'life.c.wall' : 'life.c.rice' };
  else if (d?.ev === 'D06') clause = { k: 'life.c.flood' };
  else if (d?.ev === 'K_FERRY') clause = { k: 'life.c.ferry' };
  else if (d?.ev === 'K_BRIDGE') { const b = s.flags.crossed ? Object.entries(s.flags.crossed).sort((a, b2) => a[1] - b2[1])[0]?.[0] : null; clause = { k: 'life.c.bridge', p: { bridge: { k: `bridge.${b ?? 'manhattan'}` } } }; }
  else if (d?.ev === 'MAP') clause = { k: 'life.c.settle', p: { place: { k: `at.${d.place}` } } };
  else if (d?.ev === 'D05P') clause = { k: 'life.c.dry' };
  else if (d) clause = { k: 'life.c.chose', p: { choice: { k: `${d.ev}.${d.choice}` } } };
  const h = home(s) ?? null;
  // the brief's own case: the flooded nest lost, the pups carried up and raised there
  const fl = s.family.litters.find((l) => l.kin === 'own' && l.floodFrom && l.floodHigh && (l.independent ?? 0) > 0);
  const full = fl ? { k: 'life.floodRaised', p: { place: { k: `at.${fl.floodFrom}` }, n: fl.independent } } : null;
  let out;
  if (fam.raised > 0) out = { k: fam.raised === 1 ? 'life.o.raised1' : 'life.o.raised', p: { n: fam.raised, place: { k: `at.${fam.where}` } } };
  else if (fam.born > 0) out = { k: 'life.o.lost', p: { n: fam.born } };
  else if (fam.sex === 'male' && fam.mated > 0) out = { k: 'life.o.sired', p: { n: fam.mated } };
  else out = { k: h ? 'life.o.lived' : 'life.o.wandered', p: { place: { k: `at.${h?.place ?? s.rat.at.place}` } } };
  return { clause, out, full };
}

/* ------------------------------------------------------------------ how it died (from the record only) */
/** The animation that plays for each cause. */
export const DEATH_FX = {
  cat: 'pounce', dog: 'pounce', hawk: 'wings', traffic: 'headlights', trap: 'snap', poison: 'drain', illness: 'drain',
  hunger: 'fade', thirst: 'fade', cold: 'frost', flood: 'water', drown: 'water', fall: 'fall', stomp: 'shoe', people: 'shoe',
  fight: 'red', injury: 'red', age: 'dusk', unknown: 'fade',
};
const SEVERE = { cat: 1, dog: 1, hawk: 1, traffic: 1, trap: 1, fall: 1, stomp: 1, people: 1, drown: 1 };
// these never take a rat all at once, even when the last step was a choice
const SLOW = { poison: 1, illness: 1, hunger: 1, thirst: 1, cold: 1, age: 1 };

/**
 * Everything the death card says, taken from the state: the cause, the last choice if there was
 * one, what wore the body down in its last week (health lost, by cause), wounds that never healed,
 * how empty it was, the weather that night, where and how old. Nothing here is invented.
 */
export function deathReport(s) {
  const e = s.ended ?? {}; const cause = e.cause ?? 'unknown'; const c = city(s);
  const last = [...s.log].reverse().find((l) => (e.ev ? l.ev === e.ev && l.choice === e.choice : l.ev === 'F'));
  const by = {};
  for (const l of s.losses.filter((x) => x.day >= s.day - 7)) by[l.cause] = (by[l.cause] ?? 0) + l.n;
  const week = Object.entries(by).map(([k, n]) => ({ cause: k, n: Math.round(n) })).filter((x) => x.n >= 3).sort((a, b) => b.n - a.n).slice(0, 3);
  const wounds = s.rat.injuries.filter((i) => i.state !== 'healed' && i.day < s.day).map((i) => ({ kind: i.kind, day: i.day, cause: i.cause ?? 'unknown', ago: s.day - i.day })).slice(-2);
  const r = s.rat;
  // on the spot: the choice itself killed, or the cause took most of the health in one go this week
  const sudden = !SLOW[cause] && (!!e.direct || (week[0]?.cause === cause && week[0].n >= 50));
  // a cat, a car, a foot that left a wound, and the wound killed later
  const lingering = !sudden && !!SEVERE[cause];
  return {
    cause, fx: lingering ? 'red' : DEATH_FX[cause] ?? 'fade', sudden, lingering, direct: !!e.direct,
    day: s.day, age: ageOf(s), stage: stageOf(s), place: s.rat.at.place, season: s.card?.season ?? null,
    choice: e.ev && e.choice && e.choice !== 'continue' ? { ev: e.ev, choice: e.choice } : null,
    result: last?.result ?? null,
    week, wounds,
    body: { food: Math.round(r.food), water: Math.round(r.water), energy: Math.round(r.energy) },
    weather: { cold: c.cold(s.day), storm: c.storm(s.day), heat: c.heat(s.day), rain: c.rain(s.day) },
    old: stageOf(s) === 'old',
  };
}
