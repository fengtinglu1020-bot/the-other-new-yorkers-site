/**
 * backdrops.js — Optional pictures that replace a drawn background.
 *
 * Every scene is drawn in code (js/art.js), so the game needs no image files. To use your own
 * picture for a place, put the file in assets/backdrops/ and add a line here. The key is the
 * scene name, or "scene:variant" for one variant. Use a 3:2 picture (e.g. 1200 × 800), seen
 * from rat height; the bottom of the picture stays visible on every screen size.
 *
 *   street: 'assets/backdrops/street.jpg',
 *   'alley:restaurant': 'assets/backdrops/ues-alley.jpg',
 *
 * The drawn scene stays underneath: if a file is missing or fails to load, the drawing shows.
 * The rat, the objects of the moment (rice, a trap, water) and the weather are still drawn on top.
 * Scene names: street, alley, shopfront, backdoor, nest, basement, tunnel, steps, platform,
 * site, park, lawn, yard.
 */
export const BACKDROPS = {
};
