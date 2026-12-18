# The Other New Yorkers

A browser story game: you live one rat's life in New York City, night by night.
Each night a few chances light up on a map of the five boroughs. Pick one, cross a
bridge or slip onto the ferry, find a nest, raise pups, and try not to die. Every
choice has a visible cost, risky choices can kill you, and every death ends with a
short scene that explains how it happened. English and Chinese.

**Play:** https://fengtinglu1020-bot.github.io/the-other-new-yorkers-site/

## Team
- Nantong Fu
- Tinglu Feng
- Yuchen Zhou

## How to run locally
It is a static site (HTML, CSS, JavaScript modules, images, sounds). No build step.
Browsers block JS modules opened straight from disk, so serve the folder:

```
python3 -m http.server 8000
```

then open http://localhost:8000

## Project structure
- `index.html` – entry page
- `css/style.css` – all styling
- `js/engine.js` – rat state, needs, health, aging, death rules
- `js/events.js` – the event / choice cards and their outcomes
- `js/chances.js`, `js/hub.js`, `js/map.js` – nightly chances and the five-borough map
- `js/endings.js` – death and ending scenes
- `js/mini.js` – mini-games
- `js/data/` – NYC places and backdrops
- `js/lang/` – English and Chinese text
- `assets/` – illustrations (`pack/`), sound effects (`sfx/`)

## AI assistance
This game was built with heavy use of Claude (Anthropic) as a coding assistant.
The team wrote the requirements, play-tested every version, and directed each round
of changes. See the AI Narrative section of our final report for the full process.
