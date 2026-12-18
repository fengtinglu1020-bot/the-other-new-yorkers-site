/**
 * chances.js — What a night can offer. Each night the map lights up two or three places where
 * something is happening right now: roast duck at a kitchen door, cake left after a wedding shoot
 * by the river, a truck backed in early at the loading dock, a whole slice by the subway stairs.
 *
 * A chance is an ordinary event card (one picture, one line, two or three choices), opened by the
 * player from the map. Most choices weigh a gain against a risk the card names; the odds depend
 * on the body and on how well the rat knows the place. Chances last one or two nights, then they
 * are gone. After one is played, the days pass by themselves until the next night worth playing.
 *
 * This file holds the data and the dealing. The cards are registered by events.js (defineChances),
 * so the engine treats them like every other card.
 */
import { dropFood } from './spots.js';
import { PLACES, HOODS, LIVING } from './data/places.js';
import { rollFor } from './rng.js';

const ALL = ['spring', 'summer', 'fall', 'winter'];
const WARM = ['spring', 'summer', 'fall'];

/* Every chance: where, when, how long it lasts, what it is (tags), the teaser on the map, the card. */
/**
 * Where the hand-played moments are, in every borough: subway stairs where a slice gets dropped, and
 * platforms with a crack in the wall across the tracks (the crack leads to a place across the river).
 * All at places that already exist, next to stations that are really there.
 */
export const MINI_SPOTS = {
  N_SLICE: {
    mn_59: { sign: 'Lexington Av / 59 St' }, bx_foot: { sign: '3 Av – 138 St' }, bk_foot: { sign: 'York St' },
    q_plaza: { sign: 'Queens Plaza' }, sg_term: { sign: 'St. George' },
  },
  N_TRACKS: {
    lm_tunnel: { sign: 'Canal St', to: ['mn_59'] }, bx_foot: { sign: '3 Av – 138 St', to: ['mn_eh'] }, bk_foot: { sign: 'York St', to: ['lm_mbe'] },
    q_wall: { sign: 'Court Sq', to: ['mn_59'] }, sg_term: { sign: 'St. George (SIR)', to: ['sg_slope', 'mn_wh'] },
  },
};

export const CHANCES = [
  /* ---------------------------------------------------------------- Chinatown */
  {
    id: 'N_DUCK', places: ['lm_alley'], seasons: ALL, nights: 1, tags: ['food', 'risk'],
    teaser: ['Roast duck at the kitchen door. A cat about.', '后厨门口有烤鸭。附近有猫。'],
    line: ['Duck fat drips from a tray by the kitchen door. Somewhere close, a tail flicks.', '后厨门边的托盘上滴着鸭油。不远处，一条尾巴甩了一下。'],
    art: { scene: 'alley', layers: { doorLight: true, cat: 'watching', crumbs: 'many' } }, pose: 'crouch', sound: 'paw',
    choices: [
      { id: 'dash', label: ['Dash for the tray', '冲向托盘'], energy: 8, gain: { food: 35 }, risk: { p: 0.3, cause: 'cat', hurt: 18, die: 0.25 },
        win: ['Crisp skin, still warm. You eat until you can\'t.', '鸭皮还是脆的，还温着。你吃到再也吃不下。'],
        lose: ['Claws catch your flank as you dive under the bins.', '你钻进垃圾桶底下时，爪子划过了你的侧腹。'],
        die: ['The cat was waiting for exactly this.', '那只猫等的就是这一刻。'] },
      { id: 'wait', label: ['Wait for the cat to leave', '等猫走开'], gain: { food: 15 }, miss: 0.35,
        win: ['The cat gets bored. You get the drippings.', '猫等烦了。你吃到了滴下来的油。'],
        missed: ['Dawn comes first. The tray goes back inside.', '天先亮了。托盘被端了回去。'] },
      { id: 'leave', label: ['Leave it to braver rats', '留给胆大的老鼠'], gain: { energy: 5 },
        win: ['You find a quieter corner and a crust nobody wanted.', '你找了个安静的角落，还有一块没人要的面包皮。'] },
    ],
  },
  {
    id: 'N_MAHJONG', places: ['lm_park'], seasons: WARM, nights: 1, tags: ['food'],
    teaser: ['Mahjong in the park. Seeds under the table.', '公园里有人打麻将。桌下有瓜子。'],
    line: ['Tiles clack under a lamp. Sunflower seeds rain down between the players\' shoes.', '灯下麻将牌噼啪作响。瓜子在牌友们的鞋子之间掉了一地。'],
    art: { scene: 'park', layers: { shoes: true, crumbs: 'many' } }, pose: 'peek', sound: 'crowd',
    choices: [
      { id: 'under', label: ['Go under the table', '钻到桌子底下'], gain: { food: 25 }, risk: { p: 0.18, cause: 'stomp', hurt: 12 },
        win: ['Seed after seed. Nobody looks down; they\'re winning and losing.', '一颗接一颗。没人低头看，他们忙着赢和输。'],
        lose: ['A shoe shifts. Your tail is under it.', '一只鞋挪了一下。你的尾巴在它底下。'] },
      { id: 'after', label: ['Wait until they go home', '等他们回家'], gain: { food: 12 },
        win: ['They leave after midnight. Shells, and a few whole seeds.', '他们半夜后才走。一地瓜子壳，还有几颗完整的。'] },
    ],
  },
  {
    id: 'N_FISH', places: ['lm_shop'], seasons: ALL, nights: 1, tags: ['food', 'water'],
    teaser: ['The fish shop dumped its ice. Scraps in it.', '鱼铺倒了一地冰。里面有碎鱼。'],
    line: ['The fish shop next door tips out its ice. Heads and tails glint in the slush.', '隔壁鱼铺把冰倒在路边。鱼头鱼尾在冰水里闪着光。'],
    art: { scene: 'shopfront', layers: { puddle: true, crumbs: 'some' } }, pose: 'sniff', sound: 'drip',
    choices: [
      { id: 'dig', label: ['Dig into the ice', '扒进冰堆里'], gain: { food: 28, water: 20, health: -4 },
        win: ['Cold enough to hurt your paws. Worth it.', '冻得爪子生疼。值得。'] },
      { id: 'edge', label: ['Take what floats to the edge', '吃漂到边上的'], gain: { food: 10, water: 15 },
        win: ['Small bits, but no cold, and no one sees you.', '都是小块，但不冷，也没人看见你。'] },
    ],
  },
  {
    id: 'N_FIRECRACKER', places: ['lm_park'], seasons: ['winter'], nights: 2, tags: ['food', 'risk'],
    teaser: ['Lunar New Year. Dumplings, red paper, noise.', '农历新年。饺子、红纸、鞭炮声。'],
    line: ['Firecrackers shred the night into red paper. Dumplings roll under the benches.', '鞭炮把夜晚炸成一地红纸。饺子滚到了长椅底下。'],
    art: { scene: 'park', layers: { people: true, crumbs: 'many' } }, pose: 'crouch', sound: 'crowd',
    choices: [
      { id: 'into', label: ['Run in while it\'s loud', '趁热闹冲进去'], gain: { food: 40 }, risk: { p: 0.22, cause: 'stomp', hurt: 15 }, key: true,
        win: ['Pork, chives, a whole dumpling. Nobody notices a rat tonight.', '猪肉韭菜馅，一整个饺子。今晚没人注意一只老鼠。'],
        lose: ['A firecracker goes off beside you. You can\'t hear for a while.', '一串鞭炮在你身边炸开。你好一阵听不见声音。'] },
      { id: 'morning', label: ['Wait for the morning quiet', '等清晨安静了'], gain: { food: 18 }, miss: 0.3,
        win: ['The sweepers are slow on a holiday morning.', '节日的早晨，清洁工来得慢。'],
        missed: ['The sweepers come early. Red paper, and nothing else.', '清洁工来得早。只剩红纸。'] },
    ],
  },
  {
    id: 'N_BEAM', places: ['lm_site'], seasons: ALL, nights: 1, tags: ['food', 'risk'],
    teaser: ['Workers left lunch on a beam.', '工人把午饭留在了钢梁上。'],
    line: ['A paper bag sits on a steel beam over the pit. Rice, and something fried.', '一个纸袋放在深坑上方的钢梁上。米饭，还有炸的东西。'],
    art: { scene: 'site', layers: { crumbs: 'some' } }, pose: 'peek', sound: 'creak',
    choices: [
      { id: 'climb', label: ['Climb the beam', '爬上钢梁'], energy: 10, gain: { food: 32 }, risk: { p: 0.22, cause: 'fall', hurt: 20, die: 0.1 },
        win: ['Narrow and cold, then a whole lunch.', '又窄又冰，然后是一整份午饭。'],
        lose: ['Your claws slip on the steel. The ground is a long way down.', '爪子在钢上一滑。地面很远。'],
        die: ['The pit is deeper in the dark.', '黑暗里，那个坑比看上去更深。'] },
      { id: 'below', label: ['Wait for what falls', '在底下等它掉下来'], gain: { food: 10 }, miss: 0.4,
        win: ['The wind does the work. A few grains, a crumb of batter.', '风帮了忙。几粒米，一点面衣碎。'],
        missed: ['Nothing falls. The bag is still there at dawn.', '什么也没掉下来。天亮时袋子还在。'] },
    ],
  },
  {
    id: 'N_NOODLES', places: ['lm_tunnel'], seasons: ALL, nights: 1, tags: ['food', 'water', 'risk'],
    teaser: ['A noodle shop drain backed up. Warm water.', '面馆的下水道倒灌了。水是热的。'],
    line: ['Warm, salty water pours down the drain, and with it, noodles.', '又咸又热的水顺着下水道灌下来，里面全是面条。'],
    art: { scene: 'tunnel', layers: { water: 'rising' } }, pose: 'sniff', sound: 'flood',
    choices: [
      { id: 'swim', label: ['Swim out for the noodles', '游过去吃面'], gain: { food: 26, water: 30 }, risk: { p: 0.15, cause: 'drown', cost: { energy: -20, health: -10 }, die: 0.15 },
        win: ['Noodles by the mouthful, in warm water.', '一口一口的面条，泡在热水里。'],
        lose: ['The current pulls harder than it looked. You barely climb out.', '水流比看上去急。你差点没爬上来。'],
        die: ['The water keeps coming.', '水一直在涨。'] },
      { id: 'drink', label: ['Drink at the edge', '在水边喝'], gain: { water: 25, food: 6 },
        win: ['Salty, warm, and enough.', '咸咸的，温温的，够了。'] },
    ],
  },
  {
    id: 'N_BUS', places: ['lm_mbe'], seasons: ALL, nights: 1, tags: ['travel', 'food'],
    teaser: ['A tour bus by the bridge, its hold open.', '桥边一辆旅游大巴，行李舱开着。'],
    line: ['A tour bus idles under the bridge arch. The luggage hold is open and smells of snacks.', '一辆旅游大巴停在桥拱下。行李舱开着，飘出零食的味道。'],
    art: { scene: 'bridge', variant: 'mouth', layers: { cars: true } }, pose: 'sniff', sound: 'truck',
    choices: [
      { id: 'climb', label: ['Climb into the hold', '钻进行李舱'], gain: { food: 20 }, ride: 'mn_59', key: true,
        win: ['Chips in a torn bag. Then the doors shut and the bus moves. When they open, you are in Midtown.', '一袋破了的薯片。然后舱门关上，车开了。门再打开时，你已经在中城。'] },
      { id: 'sniff', label: ['Sniff around the wheels', '在车轮边闻闻'], gain: { food: 8 },
        win: ['A dropped granola bar, still in its wrapper.', '一根掉落的燕麦棒，包装还没拆。'] },
    ],
  },
  /* ---------------------------------------------------------------- Manhattan, on the way */
  {
    id: 'N_DELI', places: ['mn_way1', 'mn_way2'], seasons: ALL, nights: 2, tags: ['food', 'risk'],
    teaser: ['A deli threw out the day\'s sandwiches.', '一家熟食店扔掉了当天的三明治。'],
    line: ['Behind the deli, a bag of sandwiches nobody bought. The bag is tied. The bin beside it smells of bait.', '熟食店后面，一袋没卖掉的三明治。袋口扎着。旁边的垃圾桶有股毒饵的味道。'],
    art: { scene: 'street', layers: { bags: true } }, pose: 'sniff', sound: 'truck',
    choices: [
      { id: 'chew', label: ['Chew through the bag', '咬开袋子'], gain: { food: 40 }, risk: { p: 0.15, cause: 'poison', cost: { health: -25 } },
        win: ['Turkey, rye, mustard. Three sandwiches deep.', '火鸡、黑麦面包、芥末。连吃了三个。'],
        lose: ['Something in there tasted wrong. Your stomach turns for days.', '里面有东西味道不对。你的胃翻腾了好几天。'] },
      { id: 'crumbs', label: ['Only eat what spilled', '只吃洒出来的'], gain: { food: 15 },
        win: ['Crusts and a pickle. Safe.', '面包边和一根酸黄瓜。安全。'] },
    ],
  },
  {
    id: 'N_SLICE', places: Object.keys(MINI_SPOTS.N_SLICE), seasons: ALL, nights: 2, tags: ['food', 'risk'],
    teaser: ['A whole slice by the subway stairs.', '地铁楼梯口有一整片披萨。'],
    line: ['At the top of the subway stairs: a whole slice of pizza, dropped and forgotten.', '地铁楼梯口：一整片披萨，掉在地上，没人要了。'],
    art: { scene: 'street', layers: { shoes: true, pizza: true } }, pose: 'sniff', sound: 'train',
    choices: [
      { id: 'drag', label: ['Drag it down the stairs', '把它拖下楼梯'], energy: 15, mini: 'pizza', gain: { food: 45 }, risk: { p: 0.2, cause: 'fall', hurt: 15 }, key: true, ach: 'pizza_rat',
        win: ['One step at a time, the slice bigger than you. Someone films it.', '一级一级往下拖，披萨比你还大。有人在拍。'],
        lose: ['You and the slice tumble down six steps. Only the slice is fine.', '你和披萨一起滚下六级台阶。只有披萨没事。'] },
      { id: 'here', label: ['Eat it where it lies', '就地吃'], gain: { food: 28 }, risk: { p: 0.18, cause: 'stomp', hurt: 10 },
        win: ['Cheese, crust, a little sauce. Then the rush hour starts.', '芝士、饼边、一点酱。然后早高峰开始了。'],
        lose: ['A commuter\'s heel. You leave the rest.', '一个通勤族的鞋跟。剩下的你不要了。'] },
    ],
  },
  {
    // the platform in the tunnel under Chinatown: the way uptown, if you can cross
    id: 'N_TRACKS', places: Object.keys(MINI_SPOTS.N_TRACKS), seasons: ALL, nights: 2, tags: ['travel', 'risk'], unless: (s, p) => !!s.learned?.[`crack_${p}`],
    teaser: ['Across the tracks, a crack in the tile wall.', '轨道对面，瓷砖墙上有道缝。'],
    line: ['The platform edge. Across the tracks, a crack in the tile wall breathes warm air from somewhere you have never been.', '站台边上。轨道对面，瓷砖墙上的一道缝往外冒着暖风，风是从你没去过的地方吹来的。'],
    art: { scene: 'tunnel', layers: { tracks: true, lightAhead: true } }, pose: 'peek', sound: 'train',
    choices: [
      { id: 'cross', label: ['Cross the tracks', '穿过轨道'], energy: 6, mini: 'subway', key: true },
      { id: 'stay', label: ['Not tonight', '今晚算了'], gain: { energy: 4 },
        win: ['You watch three trains go by and learn their rhythm.', '你看着三列车开过去，摸清了它们的节奏。'] },
    ],
  },
  {
    id: 'N_CART', places: ['mn_eh'], seasons: WARM, nights: 1, tags: ['food'],
    teaser: ['An elote cart, cooling, by the bridge.', '桥边一辆卖烤玉米的推车，正在冷却。'],
    line: ['A street cart cools by the bridge, corn husks and cheese crumbs piled under it.', '一辆路边推车在桥边冷却，车底下堆着玉米皮和奶酪碎。'],
    art: { scene: 'bridge', variant: 'willis', layers: { crumbs: 'many' } }, pose: 'eat', sound: 'car',
    choices: [
      { id: 'husks', label: ['Go through the husks', '翻玉米皮'], gain: { food: 26 },
        win: ['Kernels, lime, chili. Your nose burns for an hour.', '玉米粒、青柠、辣椒。你的鼻子烧了一个小时。'] },
      { id: 'rest', label: ['Rest before the bridge', '过桥前歇一歇'], gain: { energy: 25, food: 8 },
        win: ['You eat a little and sleep under the cart.', '你吃了一点，在推车底下睡着了。'] },
    ],
  },
  /* ---------------------------------------------------------------- Brooklyn */
  {
    id: 'N_CAKE', places: ['bk_water'], seasons: WARM, nights: 2, tags: ['food', 'risk'],
    teaser: ['Half a wedding cake on a bench by the river.', '河边长椅上有半个婚礼蛋糕。'],
    line: ['A wedding shoot by the river has packed up. Half a cake sits on a bench, facing Manhattan.', '河边拍婚纱的人已经收工。半个蛋糕留在长椅上，正对着曼哈顿。'],
    art: { scene: 'waterfront', layers: { picnic: true } }, pose: 'sniff', sound: 'water',
    choices: [
      { id: 'bench', label: ['Climb onto the bench', '爬上长椅'], gain: { food: 38 }, risk: { p: 0.2, cause: 'dog', hurt: 16 }, key: true,
        win: ['Buttercream, with the whole skyline lit up behind it.', '奶油霜，身后是整片亮着的天际线。'],
        lose: ['A dog on a long leash finds you first.', '一只牵着长绳的狗先发现了你。'] },
      { id: 'ground', label: ['Lick what fell', '舔掉在地上的'], gain: { food: 14 },
        win: ['Frosting on the granite. Sweet enough.', '花岗岩上的糖霜。够甜了。'] },
    ],
  },
  {
    id: 'N_TRUCK', places: ['bk_foot'], seasons: ALL, nights: 1, tags: ['food', 'risk'],
    teaser: ['A food truck under the bridge is closing.', '桥下的餐车要收摊了。'],
    line: ['Under the bridge, a food truck rolls down its shutter. The grease bin by the wheel is warm.', '桥下，一辆餐车拉下了卷帘。车轮边的油桶还是热的。'],
    art: { scene: 'bridge', variant: 'under', layers: { truck: true } }, pose: 'sniff', sound: 'shutter',
    choices: [
      { id: 'bin', label: ['Into the grease bin', '钻进油桶'], gain: { food: 34 }, risk: { p: 0.2, cause: 'illness', cost: { health: -15 } },
        win: ['Fries and fat. Heavy, warm, filling.', '薯条和油。很腻，很暖，很饱。'],
        lose: ['Too much old fat. You are sick by morning.', '陈油吃多了。天亮时你病了。'] },
      { id: 'scraps', label: ['Pick at the scraps', '捡点碎屑'], gain: { food: 12 },
        win: ['A bun, a few fries the pigeons missed.', '一个面包，几根鸽子漏掉的薯条。'] },
    ],
  },
  {
    id: 'N_BAKERY', places: ['bk_gp'], seasons: ALL, nights: 2, tags: ['food', 'risk'],
    teaser: ['A Polish bakery\'s bins: day-old bread.', '波兰面包店的垃圾桶：隔夜面包。'],
    line: ['A Greenpoint bakery puts out yesterday\'s rye. A small black box sits beside the bins.', '绿点一家面包店把昨天的黑麦面包放在了门外。垃圾桶旁边有个黑色小盒子。'],
    art: { scene: 'street', variant: 'industrial', layers: { bags: true, trap: true } }, pose: 'sniff', sound: 'truck',
    choices: [
      { id: 'bread', label: ['Go for the bread', '去吃面包'], gain: { food: 32 }, risk: { p: 0.12, cause: 'trap', hurt: 25, die: 0.35 },
        win: ['Rye and poppy seed, still soft inside.', '黑麦配罂粟籽，里面还是软的。'],
        lose: ['The box snaps. You pull free, but not whole.', '盒子啪地合上。你挣脱了，但受了伤。'],
        die: ['The box was what it looked like.', '那个盒子就是看上去的那样。'] },
      { id: 'carry', label: ['Carry a crust home', '叼一块面包皮回家'], gain: { food: 10 }, cache: 20,
        win: ['A crust as long as you are, carried the long way round.', '一块和你一样长的面包皮，绕远路叼了回来。'] },
    ],
  },
  /* ---------------------------------------------------------------- Queens */
  {
    id: 'N_ORANGES', places: ['q_dock'], seasons: ALL, nights: 1, tags: ['food', 'risk'],
    teaser: ['A truck backed in early. A box split open.', '一辆卡车提早倒进来。一个箱子裂开了。'],
    line: ['A truck backs into the dock before dawn. A box of oranges has split under the trailer.', '天亮前，一辆卡车倒进装卸台。拖车底下，一箱橙子裂开了。'],
    art: { scene: 'alley', variant: 'dock', layers: { dockLight: true, crumbs: 'some' } }, pose: 'crouch', sound: 'truck',
    choices: [
      { id: 'under', label: ['Under the trailer', '钻到拖车底下'], gain: { food: 30, water: 20 }, risk: { p: 0.15, cause: 'traffic', hurt: 20, die: 0.3 },
        win: ['Juice everywhere. You eat until the engine coughs.', '到处是果汁。你一直吃到发动机咳嗽起来。'],
        lose: ['The truck pulls forward. A wheel passes too close.', '卡车往前开。一个轮子擦身而过。'],
        die: ['The truck pulls forward.', '卡车往前开了。'] },
      { id: 'roll', label: ['Wait for one to roll out', '等一个滚出来'], gain: { food: 15, water: 12 }, miss: 0.3,
        win: ['One orange rolls free and stops against the wall.', '一个橙子滚了出来，停在墙边。'],
        missed: ['The workers pick them all up.', '工人把橙子全捡走了。'] },
    ],
  },
  {
    id: 'N_FOODHALL', places: ['q_plaza'], seasons: ALL, nights: 1, tags: ['food'],
    teaser: ['The food hall is closing. A full mop bucket.', '美食广场要关门了。拖把桶满满的。'],
    line: ['The food hall\'s lights go off row by row. A mop bucket by the door is full of rice and sauce.', '美食广场的灯一排一排熄灭。门边的拖把桶里全是米饭和酱汁。'],
    art: { scene: 'shopfront', layers: { shutter: 'half', crumbs: 'some' } }, pose: 'peek', sound: 'shutter',
    choices: [
      { id: 'bucket', label: ['Climb into the bucket', '爬进拖把桶'], gain: { food: 30, water: 10, health: -3 },
        win: ['Fried rice, curry, soap. Mostly rice.', '炒饭、咖喱、肥皂水。主要是米饭。'] },
      { id: 'door', label: ['Wait by the door for the bags', '在门口等垃圾袋'], gain: { food: 18 }, miss: 0.25,
        win: ['The bags come out at one. Dumplings in the first one.', '一点钟垃圾袋拿出来了。第一个袋子里有饺子。'],
        missed: ['They take the bags out the other door.', '他们从另一扇门把垃圾袋拿走了。'] },
    ],
  },
  {
    id: 'N_SEVEN', places: ['q_wall'], seasons: ALL, nights: 1, tags: ['food'],
    teaser: ['Under the 7 train: breakfast falls through.', '7号线高架下：早餐从轨道缝掉下来。'],
    line: ['The 7 train stops overhead. Through the gaps in the tracks, breakfast falls like rain.', '7号线列车停在头顶。透过轨道的缝隙，早餐像下雨一样掉下来。'],
    art: { scene: 'street', variant: 'wall', layers: { train: true, crumbs: 'some' } }, pose: 'peek', sound: 'train',
    choices: [
      { id: 'catch', label: ['Stand under the tracks', '站到轨道下面'], gain: { food: 22 }, risk: { p: 0.12, cause: 'fall', hurt: 8 },
        win: ['A bagel half, a hash brown, a coffee lid full of sugar.', '半个贝果，一块薯饼，一个装满糖的咖啡盖。'],
        lose: ['A coffee cup, not empty, hits you square.', '一个咖啡杯砸中了你，还没喝完。'] },
      { id: 'wall', label: ['Follow the wall instead', '还是沿着墙走'], gain: { food: 10 }, learnPlace: true,
        win: ['The wall runs on. You learn where it goes.', '墙一直延伸下去。你记住了它通向哪里。'] },
    ],
  },
  /* ---------------------------------------------------------------- the Bronx */
  {
    id: 'N_TOMATO', places: ['bx_garden'], seasons: ['summer', 'fall'], nights: 2, tags: ['food', 'risk'],
    teaser: ['Tomatoes split on the vine. The dog is asleep.', '藤上的番茄裂开了。狗在睡觉。'],
    line: ['Tomatoes split on the vine in the garden. The gardener\'s dog sleeps by the shed.', '花园里，藤上的番茄裂开了。园丁的狗睡在小屋边。'],
    art: { scene: 'garden', layers: { dog: 'asleep' } }, pose: 'peek', sound: 'leaves',
    choices: [
      { id: 'vine', label: ['Eat at the vine', '在藤下吃'], gain: { food: 26, water: 20 }, risk: { p: 0.2, cause: 'dog', hurt: 18 },
        win: ['Warm from the day, sweet, more juice than you can drink.', '还带着白天的温度，很甜，汁多得喝不完。'],
        lose: ['The dog wakes before you finish.', '你还没吃完，狗醒了。'] },
      { id: 'drag', label: ['Drag one under the fence', '拖一个到篱笆外'], energy: 8, gain: { food: 14, water: 10 }, cache: 12,
        win: ['Heavy and round. You get it through.', '又沉又圆。你把它拖过去了。'] },
    ],
  },
  {
    id: 'N_PARTY', places: ['bx_yard'], seasons: ['summer'], nights: 1, tags: ['food', 'risk'],
    teaser: ['A block party: music, a grill, kids.', '街区派对：音乐、烤架、小孩。'],
    line: ['A block party spills into the yards: salsa from a speaker, a grill still smoking, kids everywhere.', '街区派对一直开到后院：音箱里放着萨尔萨，烤架还在冒烟，到处都是小孩。'],
    art: { scene: 'alley', variant: 'yard', layers: { shoes: true, crumbs: 'many' } }, pose: 'crouch', sound: 'crowd',
    choices: [
      { id: 'grill', label: ['Under the grill', '钻到烤架下'], gain: { food: 40 }, risk: { p: 0.25, cause: 'stomp', hurt: 14 }, key: true,
        win: ['Chicken skin, rice, a whole plantain. The music covers everything.', '鸡皮、米饭、一整根大蕉。音乐盖过了一切。'],
        lose: ['A kid screams and points. Everyone looks down.', '一个小孩尖叫着指过来。所有人都低头看。'] },
      { id: 'bags', label: ['Wait for the cleanup bags', '等收拾出来的垃圾袋'], gain: { food: 22 }, miss: 0.25,
        win: ['The bags come out heavy and loosely tied.', '垃圾袋拿出来时沉甸甸的，口扎得很松。'],
        missed: ['The party goes until dawn. So do you, waiting.', '派对一直开到天亮。你也一直等到天亮。'] },
    ],
  },
  {
    id: 'N_BODEGA', places: ['bx_yard'], seasons: ALL, nights: 1, tags: ['food', 'risk'],
    teaser: ['The bodega cat is asleep. The back door is open.', '杂货店的猫睡着了。后门开着。'],
    line: ['The bodega\'s back door is propped open. The bodega cat is asleep on a case of soda.', '杂货店的后门用东西撑开着。店猫睡在一箱汽水上。'],
    art: { scene: 'alley', variant: 'yard', layers: { cat: 'asleep', doorLight: true } }, pose: 'crouch', sound: 'paw',
    choices: [
      { id: 'in', label: ['Slip inside', '溜进去'], gain: { food: 36 }, risk: { p: 0.28, cause: 'cat', hurt: 18, die: 0.25 },
        win: ['A torn bag of rice, a split bag of chips. You leave fat and silent.', '一袋破了的大米，一袋裂开的薯片。你吃饱了，悄悄离开。'],
        lose: ['The cat wakes. It is a very good cat.', '猫醒了。它是一只非常称职的猫。'],
        die: ['It is a very good cat.', '它是一只非常称职的猫。'] },
      { id: 'pass', label: ['Not with that cat there', '有那只猫，算了'], gain: { energy: 5 },
        win: ['You go round the long way. The cat never stirs.', '你绕远路走了。猫一动也没动。'] },
    ],
  },
  /* ---------------------------------------------------------------- Staten Island */
  {
    id: 'N_BALLPARK', places: ['sg_term'], seasons: ['summer'], nights: 1, tags: ['food', 'risk'],
    teaser: ['Ballpark night by the ferry. Fireworks.', '渡轮码头边的球场之夜。有烟花。'],
    line: ['The ballpark by the ferry lets out after fireworks. The stands are full of dropped food.', '渡轮码头旁的球场放完烟花散场了。看台上全是掉落的食物。'],
    art: { scene: 'ferry', variant: 'stgeorge', layers: { people: true, crumbs: 'many', boat: false } }, pose: 'peek', sound: 'crowd',
    choices: [
      { id: 'stands', label: ['Into the stands', '钻进看台'], gain: { food: 42 }, risk: { p: 0.15, cause: 'stomp', hurt: 12 }, key: true,
        win: ['Hot dog ends, peanuts, a pretzel bigger than your head.', '热狗头、花生、比你脑袋还大的椒盐卷饼。'],
        lose: ['The last fireworks go off right above you. You run without looking.', '最后一轮烟花就在头顶炸开。你头也不回地跑。'] },
      { id: 'gate', label: ['Wait at the gate', '在门口等'], gain: { food: 20 },
        win: ['Everything that falls on the way to the ferry, falls here.', '去坐渡轮的路上掉的东西，都掉在这里了。'] },
    ],
  },
  {
    id: 'N_LATEBOAT', places: ['sg_term', 'mn_wh'], seasons: ALL, nights: 1, tags: ['travel', 'food'],
    teaser: ['The late boat is almost empty.', '末班船几乎是空的。'],
    line: ['The last boat of the night is almost empty. Crumbs under every bench, and the ramp is down.', '今晚的末班船几乎是空的。每张长椅底下都有碎屑，舷梯放下来了。'],
    art: { scene: 'ferry', variant: 'deck' }, pose: 'peek', sound: 'ferry',
    choices: [
      { id: 'ride', label: ['Ride across', '坐过去'], gain: { food: 22 }, ride: 'other', key: true,
        win: ['Bench to bench across the harbour, eating. The lights of the other side come up.', '一张长椅接一张长椅，边吃边过了港湾。对岸的灯越来越近。'] },
      { id: 'ramp', label: ['Eat on the ramp and get off', '在舷梯上吃完就下船'], gain: { food: 12 },
        win: ['You eat by the gate and are gone before the horn.', '你在闸口边吃完，汽笛响之前就走了。'] },
    ],
  },
  {
    id: 'N_SLOPEGARDEN', places: ['sg_slope'], seasons: ['summer', 'fall'], nights: 2, tags: ['food', 'water'],
    teaser: ['A backyard on the slope, the gate half open.', '坡上一个后院，门半开着。'],
    line: ['Halfway up the slope, a backyard gate hangs open. Beans, squash, a dripping hose.', '坡道半路上，一个后院的门半开着。豆角、南瓜、一根滴水的水管。'],
    art: { scene: 'slope', layers: { fenceGap: true } }, pose: 'sniff', sound: 'drip',
    choices: [
      { id: 'in', label: ['Go in', '进去'], gain: { food: 24, water: 25 }, risk: { p: 0.12, cause: 'dog', hurt: 14 },
        win: ['You drink from the hose and eat a squash flower.', '你在水管下喝水，吃了一朵南瓜花。'],
        lose: ['There is a dog. There is always a dog.', '有狗。总是有狗。'] },
      { id: 'hose', label: ['Just drink at the hose', '只在水管下喝水'], gain: { water: 30 },
        win: ['Cold water, all night if you want it.', '凉水，想喝一整夜都行。'] },
    ],
  },
  /* ---------------------------------------------------------------- anywhere rats live */
  {
    id: 'N_NEST', places: 'nestable', seasons: ALL, nights: 2, tags: ['nest'],
    teaser: ['A dry hollow, freshly empty.', '一个干燥的窝，刚空出来。'],
    line: ['A dry hollow, still warm, with old bedding in it. Whoever lived here has just gone.', '一个干燥的窝，还是温的，里面有旧垫料。住在这里的那只刚走。'],
    art: { scene: 'nest', layers: { bedding: true } }, pose: 'sniff', sound: 'creak',
    choices: [
      { id: 'claim', label: ['Make it yours', '占下它'], gain: { energy: 15 }, nestSpot: true, key: true,
        win: ['You turn three times and lie down. You could live here; on the map, "Settle here" is yours to choose.', '你转了三圈躺下。你可以住在这里；地图上可以选“在这里安家”了。'] },
      { id: 'sniff', label: ['Find out who left', '查查谁走了'], risk: { p: 0.3, cause: 'fight', hurt: 14 }, nestSpot: true,
        win: ['An old female, gone to the river. Nobody is coming back for it.', '一只老母鼠，去河边了。没有谁会回来要它。'],
        lose: ['Whoever left comes back. It wants its nest.', '走掉的那只回来了。它要它的窝。'] },
      { id: 'leave', label: ['Leave it', '不要了'],
        win: ['Somebody else\'s smell. You move on.', '别人的气味。你走开了。'] },
    ],
  },
  {
    id: 'N_SCENT', places: 'colony', seasons: ALL, nights: 1, tags: ['mate'], mature: true, mate: true,
    teaser: ['A fresh scent where the rats gather.', '老鼠聚集的地方有新鲜的气味。'],
    line: ['A fresh scent crosses the path. Someone your age, and not from your nest.', '一股新鲜的气味横穿过小路。和你同龄，不是你窝里的。'],
    art: { scene: 'alley', layers: { others: 1, tracks: true } }, pose: 'sniff', sound: 'squeak',
    choices: [
      { id: 'follow', label: ['Follow the scent', '循着气味去'], mate: true },
      { id: 'ignore', label: ['Not now', '现在不'], gain: { food: 6 },
        win: ['You let it go and look for food instead.', '你没有理会，去找吃的了。'] },
    ],
  },
  {
    id: 'N_RIVAL', places: 'colony', seasons: ALL, nights: 1, tags: ['risk'], mature: true,
    teaser: ['A bigger rat is claiming this corner.', '一只更大的老鼠在占这个角落。'],
    line: ['A bigger rat stands where you always eat, fur up, teeth chattering.', '一只更大的老鼠站在你常吃东西的地方，毛竖着，牙齿咯咯作响。'],
    art: { scene: 'alley', layers: { rival: true } }, pose: 'crouch', sound: 'squeak',
    choices: [
      { id: 'stand', label: ['Stand your ground', '寸步不让'], gain: { food: 20 }, risk: { p: 0.4, cause: 'fight', hurt: 22 }, key: true,
        win: ['You don\'t move. It does. The corner is yours.', '你没动。它动了。这个角落归你了。'],
        lose: ['It bites first and keeps biting.', '它先咬，而且一直咬。'] },
      { id: 'back', label: ['Back off', '退让'], gain: { food: -4 },
        win: ['You find another corner. It is worse.', '你找了别的角落。更差。'] },
    ],
  },
  {
    id: 'N_STRANGER', places: 'colony', seasons: ALL, nights: 1, tags: ['travel'],
    teaser: ['A rat from across the water passes through.', '一只从河对岸来的老鼠路过。'],
    line: ['A stranger passes through, smelling of the river and of places you have never been.', '一只陌生的老鼠路过，身上有河水的味道，还有你从没去过的地方的味道。'],
    art: { scene: 'alley', layers: { others: 1 } }, pose: 'sniff', sound: 'paw',
    choices: [
      { id: 'follow', label: ['Follow it a while', '跟它走一段'], gain: { food: 8 }, showFar: true,
        win: ['It leads you to the edge of your blocks and on. You learn where the far place is.', '它带你走到你的街区边上，又继续往前。你知道了远方那个地方在哪里。'] },
      { id: 'ignore', label: ['Let it go', '让它走'],
        win: ['It\'s gone by morning, and so is the smell.', '天亮时它走了，气味也散了。'] },
    ],
  },
  {
    id: 'N_RAINBAGS', places: 'street', seasons: ALL, nights: 1, tags: ['food'], rain: true,
    teaser: ['Rain split the trash bags on the curb.', '雨水把路边的垃圾袋泡破了。'],
    line: ['The rain has split the bags along the curb. The street is empty; nobody walks in this.', '雨水把路边的垃圾袋都泡破了。街上空无一人，这种天没人出门。'],
    art: { scene: 'street', layers: { bags: true, puddle: true } }, pose: 'eat', sound: 'drip',
    choices: [
      { id: 'eat', label: ['Eat in the rain', '冒雨吃'], gain: { food: 30, water: 15, health: -4 },
        win: ['Soaked and full.', '浑身湿透，肚子饱了。'] },
      { id: 'shelter', label: ['Drag some under cover', '拖一些到遮挡下'], energy: 6, gain: { food: 18 }, cache: 10,
        win: ['Dry food, wet fur.', '食物是干的，毛是湿的。'] },
    ],
  },
];
export const CHANCE_IDS = CHANCES.map((c) => c.id);
const BY_ID = Object.fromEntries(CHANCES.map((c) => [c.id, c]));

/** The places a chance can be at. */
function placesOf(c) {
  if (Array.isArray(c.places)) return c.places;
  const ids = Object.keys(PLACES).filter((p) => !HOODS[PLACES[p].hood].transit);
  if (c.places === 'nestable') return ids.filter((p) => PLACES[p].nestable);
  if (c.places === 'colony') return ids.filter((p) => PLACES[p].colony);
  if (c.places === 'street') return ids.filter((p) => ['street', 'alley', 'shopfront'].includes(PLACES[p].scene));
  return [];
}

/* ------------------------------------------------------------------ dealing tonight's chances */
/**
 * Two or three chances for tonight: one here or in this neighbourhood, one within a night's walk,
 * and (for an adult with no pups at home) one across the water to pull it somewhere new.
 * `h` gives the engine's view: { here, nightsTo(p), okHere(c, p) }. Deterministic per seed and night.
 */
export function dealChances(s, h) {
  const day = s.day; const roll = (...t) => rollFor(s.seed, s.mode, day, 'chance', ...t);
  const fits = (c, p) => {
    if (!c.seasons.includes(h.season)) return false;
    if (c.rain && !h.rain) return false;
    if (c.mature && !h.mature) return false;
    if (c.mate && !h.canMate) return false;
    if (c.places === 'nestable' && (h.homePlace === p || s.mem[p]?.nestSpot)) return false;
    if (s.cool[c.id] != null && day - s.cool[c.id] < 12) return false; // not the same thing twice in a row
    if (c.unless && c.unless(s, p)) return false;
    return h.okHere(c, p);
  };
  const cands = [];
  for (const c of CHANCES) for (const p of placesOf(c)) if (fits(c, p)) cands.push({ c, p, n: h.nightsTo(p) });
  // what the player has already met a few times fades: each time it was seen halves its weight
  const met = {}; for (const id of s.seen) met[id] = (met[id] ?? 0) + 1;
  const pick = (list, tag) => {
    if (!list.length) return null;
    const w = list.map((x) => (x.c.tags.includes('food') ? 1 : 0.8) * (x.p === h.here ? 1.4 : 1) * 1.3 * Math.max(0.04, 0.5 ** (met[x.c.id] ?? 0)));
    let r = roll(tag) * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < list.length; i += 1) { r -= w[i]; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  };
  const out = [];
  const take = (x) => { if (x && !out.some((o) => o.id === x.c.id || o.place === x.p)) out.push({ id: x.c.id, place: x.p, until: day + x.c.nights - 1 }); };
  const hd = PLACES[h.here].hood;
  take(pick(cands.filter((x) => PLACES[x.p].hood === hd && x.n <= 1), 'near'));
  take(pick(cands.filter((x) => x.n <= 1 && !out.some((o) => o.place === x.p)), 'walk'));
  if (h.roam) take(pick(cands.filter((x) => HOODS[PLACES[x.p].hood].boro !== HOODS[PLACES[h.here].hood].boro && LIVING.includes(PLACES[x.p].hood)), 'far'));
  if (out.length < 2) take(pick(cands.filter((x) => x.n <= 2), 'any'));
  return out;
}

/* ------------------------------------------------------------------ the cards */
/** Registered by events.js: each chance becomes an ordinary card. `k` holds the helpers it needs. */
export function defineChances(ev, k) {
  for (const c of CHANCES) {
    const text = { line: c.line, teaser: c.teaser };
    for (const ch of c.choices) {
      text[ch.id] = ch.label;
      if (ch.win) text[`${ch.id}_win`] = ch.win;
      if (ch.lose) text[`${ch.id}_lose`] = ch.lose;
      if (ch.die) text[`${ch.id}_die`] = ch.die;
      if (ch.missed) text[`${ch.id}_miss`] = ch.missed;
    }
    ev({
      id: c.id, cat: 'N', kind: 'chance', text,
      // never dealt at random: only opened from the map, at its place
      when: (x) => k.stageAtLeast(x.s, 'weanling'),
      open: (x) => ({ time: 'night', line: 'line', art: { ...c.art, layers: { ...(c.art.layers ?? {}) } }, pose: c.pose, sound: c.sound }),
      choices: c.choices.map((ch) => ({ id: ch.id, label: ch.id, energy: ch.energy, run: (x) => runChoice(x, c, ch, k) })),
    });
  }
}

function runChoice(x, c, ch, k) {
  const s = x.s; const O = k.O;
  s.flags.chanceDone = c.id;
  k.know(s, x.place, 0.5);
  if (ch.mate) return k.seekMate(x);
  if (ch.mini && !s.flags.noMini) return { mini: ch.mini };
  // what can go wrong: the card said so; knowing the place well helps, a weak body doesn't
  if (ch.risk) {
    let p = ch.risk.p;
    if (k.fam(s, x.place) >= 3) p -= 0.06;
    if (s.rat.health < 40 || k.activeInjury(s) || s.rat.energy < 20) p += 0.12;
    if (k.stageOf(s) === 'old') p += 0.08;
    if (x.roll('risk') < Math.max(0.03, p)) {
      const r = ch.risk;
      if (r.die && x.roll('die') < r.die + (s.rat.health < 35 ? 0.2 : 0)) { k.body(s, { health: -100 }, r.cause); return O(`${ch.id}_die`, { death: r.cause, pose: 'none' }); }
      if (r.hurt) k.injure(s, r.cause === 'fall' || r.cause === 'stomp' ? 'sprain' : 'bite', r.hurt, r.cause);
      if (r.cost) k.body(s, r.cost, r.cause);
      if (ch.nestSpot) { /* the owner came back: the nest is not free after all */ }
      return O(`${ch.id}_lose`, { pose: r.hurt ? 'limp' : 'run', key: true, sound: c.sound });
    }
  }
  if (ch.miss && x.roll('miss') < ch.miss) { k.body(s, { energy: -4 }); return O(`${ch.id}_miss`, { pose: 'curl', calm: true }); }
  if (ch.gain) {
    // a few mouthfuls on the spot; the rest is still lying there: eat it, carry it, or leave it
    const f = ch.gain.food ?? 0;
    const now = f > 0 && !ch.ride ? Math.min(f, Math.max(4, Math.round(f * 0.4))) : f;
    k.body(s, { ...ch.gain, food: now });
    if (f > now) { dropFood(s, x.place, f - now); k.note(s, 'here.leftHere', { n: f - now, place: x.place }); }
    if (f > 0) k.firstBite(x);
  }
  if (ch.cache) { const h = k.homeOk(s) ? k.home(s) : null; if (h) h.cache += ch.cache; else s.rat.carried += ch.cache; }
  if (ch.nestSpot) { const m = k.know(s, x.place, 1); m.nestSpot = m.nestSpot ?? x.day; }
  if (ch.learnPlace) for (const { to } of k.routesFrom(x.place)) k.know(s, to, 0.5);
  if (ch.showFar) { const far = Object.keys(PLACES).filter((p) => LIVING.includes(PLACES[p].hood) && PLACES[p].colony && !(s.mem[p]?.fam > 0)); if (far.length) k.know(s, far[Math.floor(x.roll('far') * far.length)], 0.3); }
  if (ch.ride) {
    // carried somewhere without walking: a bus to Midtown, the ferry to the other side
    const to = ch.ride === 'other' ? (x.place === 'sg_term' ? 'mn_wh' : 'sg_term') : ch.ride;
    k.ride(s, to, ch.ride === 'other' ? 'ferry' : 'bus');
  }
  if (ch.ach && !s.achNew.includes(ch.ach)) s.achNew.push(ch.ach);
  return O(`${ch.id}_win`, { pose: (ch.gain?.food ?? 0) > 0 ? 'eat' : 'curl', sound: (ch.gain?.food ?? 0) > 0 ? 'chew' : c.sound, key: !!ch.key, calm: !ch.key });
}

export const chanceDef = (id) => BY_ID[id];
