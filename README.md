[![make.fun · Make the best maze game](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/sensuals/lantern-labyrinth-01/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/sensuals/lantern-labyrinth-01/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Peta Malam — The Night Chart

Five dark mazes whose parchment map fills in as you walk. Lantern oil
shrinks with every wrong turn, bronze keys open shortcut doors, and violet
teleporters trade a known map for speed. Reach the golden gate efficiently:
every level is timed, counted, and graded S/A/B/C against its optimal par.

Built for the make.fun
[Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200)
bounty ($100, free entry).

## How to play

Open `game/index.html` in a desktop browser, or run `node serve.ts` and
open http://localhost:8080. No network, no build step.

- Arrow keys or WASD: walk (hold to keep walking)
- Space: compass pulse toward the gate (limited, costs score)
- R: restart the level, Enter: next level after the finish panel

## Hand-in

`node main.ts` copies `game/` and `screenshots/` to `/output` and writes
`dossier.json` with the kit's vendored library. Locally:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT. All art is drawn procedurally by the game's own code; no assets.
