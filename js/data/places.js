/**
 * places.js — The five-borough map: borough → neighbourhood → node.
 *
 * Neighbourhoods and their relation across the water are real (Chinatown, Whitehall, the
 * Manhattan, Queensboro, Pulaski and Willis Avenue bridges, the Staten Island Ferry). Nests,
 * the exact nodes inside a neighbourhood and every number are game design:
 *   steps   – how many of a night's three action slots a route takes (short 1, long 2, a bridge 2–3)
 *   energy  – what walking it costs
 *   food    – how much a rat that KNOWS this place finds in one slot of foraging, by season
 *   risks   – how likely people, traffic, cats, hawks or dogs are around (0–1)
 *   shelter – somewhere to sit out a night that is not a nest (a gap, a vent, a doorway)
 *   colony  – other rats are active here: a place to look for a mate
 *
 * `geo` is the real position (lat, lon) used on the city map; `local` is the node's place in the
 * enlarged neighbourhood view, in map units around the neighbourhood's centre.
 */

export const BOROUGHS_INFO = {
  mn: { id: 'mn' }, bk: { id: 'bk' }, qn: { id: 'qn' }, bx: { id: 'bx' }, si: { id: 'si' },
};

/** Neighbourhoods. `deep` marks the one neighbourhood per borough with its own way of life. */
export const HOODS = {
  lm: { id: 'lm', boro: 'mn', deep: true, geo: [40.7158, -73.9975] },   // Chinatown / Lower Manhattan
  wh: { id: 'wh', boro: 'mn', geo: [40.7013, -74.0132] },               // Whitehall Terminal
  m59: { id: 'm59', boro: 'mn', geo: [40.7608, -73.9625] },             // Midtown, 59th St bridge mouth
  eh: { id: 'eh', boro: 'mn', geo: [40.8015, -73.9328] },               // East Harlem, Willis Ave bridge mouth
  way: { id: 'way', boro: 'mn', transit: true, geo: [40.75, -73.97] },  // doorways along the avenues
  bk: { id: 'bk', boro: 'bk', deep: true, geo: [40.7030, -73.9880] },   // DUMBO
  gp: { id: 'gp', boro: 'bk', geo: [40.7385, -73.9525] },               // Greenpoint
  lic: { id: 'lic', boro: 'qn', deep: true, geo: [40.7470, -73.9440] }, // Long Island City
  mh: { id: 'mh', boro: 'bx', deep: true, geo: [40.8085, -73.9230] },   // Mott Haven
  sg: { id: 'sg', boro: 'si', deep: true, geo: [40.6425, -74.0775] },   // St. George
};
/** Neighbourhoods where a rat can really live (the others are places to pass through). */
export const LIVING = ['lm', 'bk', 'lic', 'mh', 'sg'];

const S = (spring, summer, fall, winter) => ({ spring, summer, fall, winter });

export const PLACES = {
  /* ======================================================== Manhattan · Chinatown */
  lm_shop: {
    hood: 'lm', scene: 'nest', outside: 'shopfront', nestable: true, low: true, cover: 0.9, colony: true,
    food: S(1, 1, 1, 1), water: { kind: 'pipe', amount: 4 },
    risks: { people: 0.05 }, features: ['shutter', 'drain'], sound: 'shutter', local: [0, 0],
  },
  lm_alley: {
    hood: 'lm', scene: 'alley', cover: 0.4, colony: true,
    food: S(10, 11, 10, 8), water: { kind: 'puddle', amount: 2 },
    risks: { people: 0.6, traffic: 0.2, cat: 0.22 }, features: ['takeout', 'backdoors', 'bins', 'door'], sound: 'steps', local: [48, -20],
  },
  lm_steps: {
    // a dry niche under the top step: high above the drain, somewhere a mother can move a litter
    hood: 'lm', scene: 'steps', high: true, cover: 0.5, shelter: true, nestable: true,
    food: S(1, 1, 1, 0), water: null,
    risks: { people: 0.3 }, features: ['redSteps', 'grate'], sound: 'drip', local: [12, -62],
  },
  lm_tunnel: {
    hood: 'lm', scene: 'tunnel', low: true, cover: 0.7, shelter: true,
    food: S(3, 3, 3, 3), water: { kind: 'drip', amount: 10 },
    risks: { train: 0.1 }, features: ['drain', 'light', 'ledge'], sound: 'drip', local: [-28, 34],
  },
  lm_site: {
    hood: 'lm', scene: 'site', cover: 0.5,
    food: S(1, 1, 1, 1), water: null,
    risks: { people: 0.4, traffic: 0.2 }, features: ['hoarding'], sound: 'steps', local: [70, 36],
  },
  lm_park: {
    hood: 'lm', scene: 'park', cover: S(0.6, 0.7, 0.5, 0.3), colony: true,
    food: S(5, 6, 7, 3), water: { kind: 'fountain', amount: 6, off: ['winter'] },
    risks: { people: 0.3, dog: 0.15, hawk: 0.12 }, features: ['grass', 'bushes', 'leaves'], sound: 'birds', local: [-58, -30],
  },
  lm_mbe: {
    hood: 'lm', scene: 'bridge', variant: 'mouth', cover: 0.45, shelter: true,
    food: S(3, 3, 3, 2), water: null,
    risks: { people: 0.5, traffic: 0.4 }, features: ['bridgeMouth'], sound: 'bridge', local: [96, -58],
  },

  /* ======================================================== Manhattan · the other three ends */
  mn_wh: {
    hood: 'wh', scene: 'ferry', variant: 'whitehall', cover: 0.4, shelter: true,
    food: S(5, 6, 5, 4), water: { kind: 'puddle', amount: 3 },
    risks: { people: 0.8 }, features: ['ferry'], sound: 'ferry', local: [0, 0],
  },
  mn_59: {
    hood: 'm59', scene: 'bridge', variant: 'queensboro', cover: 0.4, shelter: true,
    food: S(5, 5, 5, 4), water: null,
    risks: { people: 0.6, traffic: 0.5 }, features: ['bridgeMouth'], sound: 'bridge', local: [0, 0],
  },
  mn_eh: {
    hood: 'eh', scene: 'bridge', variant: 'willis', cover: 0.45, shelter: true,
    food: S(5, 5, 5, 4), water: null,
    risks: { people: 0.5, traffic: 0.5, cat: 0.1 }, features: ['bridgeMouth'], sound: 'bridge', local: [0, 0],
  },
  mn_way1: {
    hood: 'way', scene: 'street', cover: 0.4, shelter: true, transit: true,
    food: S(3, 3, 3, 2), water: null, geo: [40.7385, -73.9805],
    risks: { people: 0.5, traffic: 0.5 }, features: ['doorway'], sound: 'steps', local: [0, 0],
  },
  mn_way2: {
    hood: 'way', scene: 'street', cover: 0.4, shelter: true, transit: true,
    food: S(3, 3, 3, 2), water: null, geo: [40.7820, -73.9470],
    risks: { people: 0.5, traffic: 0.5 }, features: ['doorway'], sound: 'steps', local: [0, 0],
  },

  /* ======================================================== Brooklyn · DUMBO and Greenpoint */
  bk_foot: {
    hood: 'bk', scene: 'bridge', variant: 'under', cover: 0.75, shelter: true,
    food: S(2, 2, 2, 2), water: { kind: 'drip', amount: 5 },
    risks: { people: 0.2 }, features: ['underBridge'], sound: 'bridge', local: [0, -26],
  },
  bk_water: {
    hood: 'bk', scene: 'waterfront', low: true, cover: 0.25, colony: true,
    food: S(5, 8, 6, 2), water: { kind: 'river', amount: 0 }, picnic: 18,
    risks: { people: 0.5, dog: 0.25, hawk: 0.1 }, features: ['waterfront', 'events'], sound: 'water', local: [-44, 10],
  },
  bk_high: {
    hood: 'bk', scene: 'nest', outside: 'street', nestable: true, high: true, cover: 0.85,
    food: S(1, 1, 1, 1), water: { kind: 'pipe', amount: 5 },
    risks: { people: 0.1 }, features: ['dryNest'], sound: 'wind', local: [42, 24],
  },
  bk_gp: {
    hood: 'gp', scene: 'street', variant: 'industrial', cover: 0.5, shelter: true,
    food: S(4, 4, 4, 3), water: { kind: 'puddle', amount: 3 },
    risks: { people: 0.3, traffic: 0.4, cat: 0.12 }, features: ['bridgeMouth'], sound: 'truck', local: [0, 0],
  },

  /* ======================================================== Queens · Long Island City */
  q_dock: {
    hood: 'lic', scene: 'alley', variant: 'dock', cover: 0.35, colony: true,
    food: S(4, 4, 4, 4), water: { kind: 'puddle', amount: 3 }, loading: 12,
    risks: { people: 0.55, traffic: 0.3, cat: 0.1 }, features: ['dock', 'bags'], sound: 'truck', local: [30, 8],
  },
  q_wall: {
    hood: 'lic', scene: 'street', variant: 'wall', cover: 0.7, shelter: true,
    food: S(4, 4, 4, 3), water: null,
    risks: { people: 0.15 }, features: ['wall', 'bridgeMouth'], sound: 'train', local: [-40, 30],
  },
  q_nest: {
    hood: 'lic', scene: 'nest', outside: 'street', nestable: true, cover: 0.9,
    food: S(1, 1, 1, 1), water: { kind: 'pipe', amount: 5 },
    risks: { people: 0.05 }, features: ['quiet'], sound: 'train', local: [-30, -34],
  },
  q_plaza: {
    hood: 'lic', scene: 'bridge', variant: 'queensboro', cover: 0.4, shelter: true,
    food: S(3, 3, 3, 3), water: null,
    risks: { people: 0.6, traffic: 0.5 }, features: ['bridgeMouth'], sound: 'bridge', local: [44, -38],
  },

  /* ======================================================== The Bronx · Mott Haven */
  bx_foot: {
    hood: 'mh', scene: 'bridge', variant: 'willis', cover: 0.6, shelter: true,
    food: S(2, 2, 2, 2), water: null,
    risks: { people: 0.3, traffic: 0.4 }, features: ['bridgeMouth', 'wallCrack'], sound: 'bridge', local: [-42, 30],
  },
  bx_garden: {
    hood: 'mh', scene: 'garden', cover: S(0.6, 0.75, 0.6, 0.3), colony: true,
    food: S(6, 8, 9, 3), water: { kind: 'hose', amount: 6, off: ['winter'] },
    risks: { people: 0.2, dog: 0.15, hawk: 0.12, cat: 0.12 }, features: ['garden', 'bedding', 'traces'], sound: 'birds', local: [10, -30],
  },
  bx_yard: {
    hood: 'mh', scene: 'alley', variant: 'yard', cover: 0.7,
    food: S(3, 3, 3, 2), water: null,
    risks: { people: 0.1, cat: 0.15 }, features: ['quietWall'], sound: 'wind', local: [-6, 22],
  },
  bx_nest: {
    hood: 'mh', scene: 'nest', outside: 'basement', nestable: true, warm: true, cover: 0.85,
    food: S(1, 1, 1, 1), water: { kind: 'pipe', amount: 8 },
    risks: { people: 0.05 }, features: ['boiler'], sound: 'boiler', local: [40, 16],
  },

  /* ======================================================== Staten Island · St. George */
  sg_term: {
    hood: 'sg', scene: 'ferry', variant: 'stgeorge', cover: 0.4, shelter: true, colony: true,
    food: S(5, 6, 5, 4), water: { kind: 'puddle', amount: 3 },
    risks: { people: 0.7, cat: 0.08 }, features: ['ferry'], sound: 'ferry', local: [30, -22],
  },
  sg_slope: {
    hood: 'sg', scene: 'slope', cover: 0.6, shelter: true,
    food: S(2, 3, 3, 1), water: { kind: 'hose', amount: 5, off: ['winter'] },
    risks: { people: 0.15, dog: 0.3 }, features: ['slope', 'fence'], sound: 'crickets', local: [-6, 4],
  },
  sg_nest: {
    hood: 'sg', scene: 'nest', outside: 'slope', nestable: true, high: true, cover: 0.85,
    food: S(1, 1, 1, 1), water: null,
    risks: { people: 0.05, cat: 0.05 }, features: ['garage'], sound: 'crickets', local: [-40, 28],
  },
};

/**
 * Routes. Travel happens along these only, in either direction. `steps` is how much of the night
 * it takes (a night has three slots); `mode` decides which dangers are possible on the way:
 * street, underground (closed by floods), open (exposed ground), covered (slow, sheltered),
 * bridge (a crossing scene) and ferry (a boarding scene). `needs` names a memory the rat must have
 * to see the route at all (the red steps; the gap in the new site fence).
 */
export const ROUTES = [
  // Chinatown
  { id: 'r_shop_alley', a: 'lm_shop', b: 'lm_alley', mode: 'street', steps: 1, energy: 4, low: true },
  { id: 'r_alley_steps', a: 'lm_alley', b: 'lm_steps', mode: 'street', steps: 1, energy: 3 },
  { id: 'r_shop_tunnel', a: 'lm_shop', b: 'lm_tunnel', mode: 'underground', steps: 1, energy: 3 },
  { id: 'r_tunnel_steps', a: 'lm_tunnel', b: 'lm_steps', mode: 'underground', steps: 1, energy: 2, needs: 'redSteps' },
  // the seam in the red steps: from the shop's drain straight up to the steps, above the water line
  { id: 'r_shop_seam', a: 'lm_shop', b: 'lm_steps', mode: 'covered', steps: 1, energy: 3, needs: 'redSteps' },
  { id: 'r_alley_site', a: 'lm_alley', b: 'lm_site', mode: 'street', steps: 1, energy: 3 },
  { id: 'r_site_gap', a: 'lm_site', b: 'lm_shop', mode: 'street', steps: 1, energy: 2, needs: 'siteGap' },
  { id: 'r_shop_park', a: 'lm_shop', b: 'lm_park', mode: 'street', steps: 1, energy: 4 },
  { id: 'r_park_steps', a: 'lm_park', b: 'lm_steps', mode: 'open', steps: 1, energy: 4 },
  { id: 'r_alley_mbe', a: 'lm_alley', b: 'lm_mbe', mode: 'street', steps: 1, energy: 4 },
  // Manhattan: down to Whitehall, up the avenues to the two northern bridges
  { id: 'r_park_wh', a: 'lm_park', b: 'mn_wh', mode: 'street', steps: 2, energy: 14 },
  { id: 'r_tunnel_wh', a: 'lm_tunnel', b: 'mn_wh', mode: 'underground', steps: 1, energy: 9 },
  { id: 'r_mbe_way1', a: 'lm_mbe', b: 'mn_way1', mode: 'street', steps: 2, energy: 14 },
  { id: 'r_way1_59', a: 'mn_way1', b: 'mn_59', mode: 'street', steps: 2, energy: 14 },
  { id: 'r_tunnel_59', a: 'lm_tunnel', b: 'mn_59', mode: 'underground', steps: 3, energy: 20 },
  { id: 'r_59_way2', a: 'mn_59', b: 'mn_way2', mode: 'street', steps: 2, energy: 14 },
  { id: 'r_way2_eh', a: 'mn_way2', b: 'mn_eh', mode: 'street', steps: 2, energy: 14 },
  { id: 'r_59_eh', a: 'mn_59', b: 'mn_eh', mode: 'underground', steps: 2, energy: 14 },
  // the four crossings and the ferry
  { id: 'x_manhattan', a: 'lm_mbe', b: 'bk_foot', mode: 'bridge', bridge: 'manhattan', steps: 2, energy: 16 },
  { id: 'x_queensboro', a: 'mn_59', b: 'q_plaza', mode: 'bridge', bridge: 'queensboro', steps: 3, energy: 26 },
  { id: 'x_pulaski', a: 'bk_gp', b: 'q_wall', mode: 'bridge', bridge: 'pulaski', steps: 1, energy: 8 },
  { id: 'x_willis', a: 'mn_eh', b: 'bx_foot', mode: 'bridge', bridge: 'willis', steps: 2, energy: 16 },
  { id: 'x_ferry', a: 'mn_wh', b: 'sg_term', mode: 'ferry', steps: 1, energy: 4 },
  // Brooklyn
  { id: 'r_foot_water', a: 'bk_foot', b: 'bk_water', mode: 'open', steps: 1, energy: 3 },
  { id: 'r_foot_high', a: 'bk_foot', b: 'bk_high', mode: 'street', steps: 1, energy: 4 },
  { id: 'r_water_high', a: 'bk_water', b: 'bk_high', mode: 'street', steps: 1, energy: 6 },
  { id: 'r_foot_gp', a: 'bk_foot', b: 'bk_gp', mode: 'covered', steps: 3, energy: 16 },
  { id: 'r_water_gp', a: 'bk_water', b: 'bk_gp', mode: 'open', steps: 2, energy: 16 },
  // Queens
  { id: 'r_wall_dock', a: 'q_wall', b: 'q_dock', mode: 'street', steps: 1, energy: 4 },
  { id: 'r_wall_nest', a: 'q_wall', b: 'q_nest', mode: 'covered', steps: 1, energy: 3 },
  { id: 'r_dock_nest', a: 'q_dock', b: 'q_nest', mode: 'open', steps: 1, energy: 3 },
  { id: 'r_dock_plaza', a: 'q_dock', b: 'q_plaza', mode: 'street', steps: 1, energy: 4 },
  { id: 'r_nest_plaza', a: 'q_nest', b: 'q_plaza', mode: 'street', steps: 1, energy: 4 },
  // The Bronx
  { id: 'r_bxfoot_garden', a: 'bx_foot', b: 'bx_garden', mode: 'street', steps: 1, energy: 4 },
  { id: 'r_bxfoot_yard', a: 'bx_foot', b: 'bx_yard', mode: 'covered', steps: 1, energy: 3 },
  { id: 'r_yard_nest', a: 'bx_yard', b: 'bx_nest', mode: 'covered', steps: 1, energy: 2 },
  { id: 'r_garden_yard', a: 'bx_garden', b: 'bx_yard', mode: 'street', steps: 1, energy: 3 },
  { id: 'r_garden_nest', a: 'bx_garden', b: 'bx_nest', mode: 'open', steps: 1, energy: 4 },
  // Staten Island
  { id: 'r_term_slope', a: 'sg_term', b: 'sg_slope', mode: 'street', steps: 1, energy: 6 },
  { id: 'r_slope_nest', a: 'sg_slope', b: 'sg_nest', mode: 'street', steps: 1, energy: 6 },
];

export const ROUTE_BY_ID = Object.fromEntries(ROUTES.map((r) => [r.id, r]));
for (const r of ROUTES) {
  // a route that leaves its neighbourhood is a long one (not part of an ordinary night's rounds)
  r.long = PLACES[r.a].hood !== PLACES[r.b].hood;
  r.nights = r.long ? Math.ceil(r.steps / 3) : 0;
}

/** The nest a rat is born into, by neighbourhood. */
export const BIRTH_NESTS = { lm: ['lm_shop'], bk: ['bk_high'], lic: ['q_nest'], mh: ['bx_nest'], sg: ['sg_nest'] };

export const placeAt = (id) => PLACES[id];
export const hoodOf = (id) => PLACES[id]?.hood;
export const boroOf = (id) => HOODS[PLACES[id]?.hood]?.boro;
export const has = (id, feature) => !!PLACES[id]?.features?.includes(feature);
export const seasonal = (v, season) => (v && typeof v === 'object' ? v[season] : v);

/** Routes touching a place (both directions), as {route, to}. */
export function routesFrom(placeId) {
  const out = [];
  for (const r of ROUTES) {
    if (r.a === placeId) out.push({ route: r, to: r.b });
    else if (r.b === placeId) out.push({ route: r, to: r.a });
  }
  return out;
}
