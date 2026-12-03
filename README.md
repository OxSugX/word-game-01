# word-game-01

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/OxSugX/word-game-01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/OxSugX/word-game-01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Wordfall** — an original falling-letter word game. Letter tiles rain down one at a time into an 8-column well. Slide each tile left or right, drop it, and when a horizontal row holds a real word (3+ letters) the word lights up, clears and scores. Longer words pay more; clearing two or more words in one drop is a combo; rare golden tiles double the word they land in. Levels speed the rain up; stack too high three times and the game is over.

## The twist

Tetris-like gravity meets real wordplay: you don't pick letters from a rack, you catch them as they fall and spell with what the sky gives you. A swap key (W) trades the falling tile with the next one, so every drop is a small decision — spell now, or set up a bigger word.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Play with keyboard (← → / A D move, ↓ / S fast drop, SPACE drop now, W swap with next tile, P pause, M mute) or mouse (click a column to slide the tile there, click its own column to drop it). No network, no install, no build step.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. Deterministic: two runs write identical bytes.

## Layout

- `game/index.html` — page, canvas, status line
- `game/src/config.js` — well size, speeds, scoring, palette
- `game/src/words.js` — the dictionary (~1,500 common English words, 3–7 letters)
- `game/src/random.js` — seeded random (same seed, same game)
- `game/src/fall.js` — the falling tile: slide, fast drop, hard drop
- `game/src/board.js` — the well, word finding, clearing, combos, scoring
- `game/src/world.js` — the game itself: queue, levels, lives, game over
- `game/src/render.js` — canvas drawing, HUD, screens, Dreamina art
- `game/src/audio.js` — synthesised WebAudio bleeps, no audio files
- `game/src/input.js` — keyboard + mouse
- `game/src/main.js` — boot, the one loop, screens
- `game/src/shots.js` — deterministic `?shot=` staging for screenshots
- `game/assets/` — Dreamina title, background and mascot art (local files)
- `screenshots/` — four real renders of the game (title, mid-game, word clear, game over)
