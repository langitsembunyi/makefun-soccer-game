# FLOODLIGHT FIVE

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/langitsembunyi/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/langitsembunyi/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

An entry for the [make.fun soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

FLOODLIGHT FIVE is a 5v5 arcade soccer game played under the lights at a
small harbour ground. You lead Harbour City (blue) against Ember United
(red) over two halves: dribble, pass, split the defence with through-balls,
sprint, tackle, and shoot with a charged shot. The match keeps a real
scoreboard and clock, a running match log, a mini radar, throw-ins,
corners, goal kicks, goalkeepers who dive at full stretch, and a full-time
result with scorers, match stats, and a man of the match.

## How to play

- Move: WASD or arrow keys (you always control the Harbour player nearest
  the ball; the ring marks him)
- Sprint: hold Shift (watch the stamina bar)
- Pass: X — plays the ball to the best-placed teammate
- Through-ball: C — splits the defence, playing the furthest teammate into
  space ahead of him
- Shoot: Space — tap for a quick shot, hold to charge power, release to fire
- Pause: P or Esc · Mute: M · Rematch: Enter on the full-time screen

Pick Rookie, Pro, or Legend on the title screen. The game runs offline in
a desktop browser from `game/index.html` with no network requests.

## Layout

- `main.ts` hands the entry in: it copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the vendored
  make.fun library.
- `game/js/` holds the game's own source, one job per file: `config.js`
  (pitch, teams, timings), `rng.js` (seeded randomness), `logic.js`
  (match state, ball physics, rules), `ai.js` (teammate and opponent
  decisions), `input.js` (keyboard and mouse), `audio.js` (procedural
  whistle, kicks, and crowd), `render.js` (canvas drawing), and
  `main.js` (game loop, screens, screenshot staging).
