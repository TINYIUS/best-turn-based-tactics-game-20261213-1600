# Ashen Banner

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/TINYIUS/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/TINYIUS/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

Bounty page: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600


Five souls. Three fields. One banner that must not fall.

**Ashen Banner** is an original turn-based tactics game that runs offline in a
desktop browser from static files. Ser Branna's company — a banner knight, a
thorn archer, an embercaller, a field mender and a vale rider — fights the ash
host across a river ford, a ruined road and the Ash Captain's last stand.

## How it plays

- **Turn order** — units act one at a time, fastest first; the strip at the
  top shows every living unit by speed, the acting one ringed in gold. On an
  activation you may move and take one action, in any order, then end the turn.
- **Move** — blue tiles are reachable, priced by terrain: pinewood and high
  ground cost 2, rivers cannot be crossed, enemies block the path. You can
  undo a move before acting.
- **Forecast before you strike** — click an enemy in range to see damage, hit
  chance, crit and their counter, with every modifier named: pinewood cover,
  ruins, high ground, flanking, guard — plus HP-after bars for both sides of
  the trade. A miss always tells you why. Foes you can strike this activation
  (now or after moving) wear a red ⚔ badge; hovering a blue tile draws your
  gold route before you commit.
- **Positioning pays** — flanking (+15% hit, +1 damage), high ground
  (+2 damage, +10% hit), cover, and the rider's 3-tile charge all change the
  plan. Archers cannot shoot adjacent tiles; press **D** to see every tile the
  enemy threatens next.
- **Specials** — Bulwark, Arrow Rain, Ember Nova (sets the cross burning),
  Mend, and Swift Gallop, each on its own cooldown. Enemies answer with slams,
  tar shots, withering hexes and the Captain's rally.
- **The beacon** — end a turn on the banner beacon to claim it: the company
  mends and renown grows. Survivors carry their wounds into the next chapter.
- **Brace** — end a turn without striking and the unit Braces for +3 DEF
  guard until its next activation. Holding the ford is a plan, not a pass —
  and the ash host braces too. Each chapter ends with an S–C grade.
- **Keys** — arrows + Enter, **A** attack, **S** special, **Space** end turn,
  **D** danger tiles, **U** undo, **M** mute, **H** help, **Esc** cancel.
  Three difficulties: Story, Banner, Ash.

Every name, map, silhouette and sound is original: units are drawn
parametrically on canvas (the knight's shield and plume, the wolf's ears, the
rider's pennant) and all audio is synthesised with WebAudio — no asset files.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Or open `game/index.html` through any static file server. No build step, no
network requests. Add `?seed=anything` for a repeatable battle, or
`?shot=cover|nova|captain|victory` for the staged screenshot scenes.

## Layout

- `game/index.html` — the page; `game/src/` holds one job per file:
  `config` (terrain, classes, chapters), `state` (campaign, turn order),
  `rules` (movement, forecasts, specials, status), `ai` (enemy planning),
  `render` (terrain, silhouettes, overlays, effects), `hud` (turn strip,
  unit card, forecast, buttons, screens), `input`, `audio`, `rng`,
  `shots` (screenshot staging), `main` (turn loop and orders).
- `main.ts` — the hand-in: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four real renders: the forecast cover, Ember Nova, the
  Captain fight, and victory.

MIT licensed; see `LICENSE`.
