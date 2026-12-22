# lagoon-lantern-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/MiftzAff/lagoon-lantern-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/MiftzAff/lagoon-lantern-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

🏮 **Lagoon Lantern Grand Prix** — a sunset harbour kart racer in the
browser. Eight karts, three laps around a lantern-lit lagoon: drift
the hairpins to charge blue/orange/violet mini-boosts, tuck into a
rival's slipstream, grab glowing item boxes for comeback weapons
(sunberry boost, bubble shield, ink slick, comet chaser), ride the
boost pads down the causeway — and if you are brave, cut the eastern
hairpin across the wooden pier while everyone else takes the long
way round. Cross the checkered line first.

- **Drive** WASD / arrows · **Drift** SHIFT while steering (release to boost)
- **Item** SPACE or click · **Pause** P · **Mute** M · **Restart** R
- **T** on the title screen flips to the Moonlit mirrored circuit
- **1 / 2 / 3** on the title screen picks 50cc / 100cc / 150cc

Seven rivals (Momo, Tika, Bimo, Sari, Raka, Nia, Joko) each keep
their own racing line, drift the hairpins, fire items with intent,
and rubber-band just enough to keep the pack a race. Item draws are
weighted by position — leaders defend, trailers attack — so last
place is never a life sentence. Engine hum, item chimes and a
finish fanfare are synthesized live; no assets, no network.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` in desktop Chrome. Tests: `node --test tests/race-logic.test.mjs`.

## Layout

- `game/src/track-geometry.js` — the lagoon spline, pier cut, grid, item rows
- `game/src/kart-physics.js` — grip, drift tiers, slipstream, one-spin hits
- `game/src/items-and-hazards.js` — position-weighted items, comets, ink
- `game/src/rival-drivers.js` — seven personalities on racing lines
- `game/src/race-director.js` — countdown, laps, positions, finish
- `game/src/harbour-scenery.js` — water, island, kerbs, pier, palms, boats
- `game/src/kart-painter.js` — karts, flames, sparks, shields, name tags
- `game/src/hud-and-screens.js` — lap/position, minimap, standings, podium
- `game/src/main.js` — camera, input, synth sound, particles, shot scenes

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
