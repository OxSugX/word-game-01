# BUILD-PLAN — Wordfall (Make.fun: Build a Word Game People Want to Play)

Slug: `u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01` · $100, 10 paid places
Repo: https://github.com/OxSugX/word-game-01 (created 2026-12-03T08:02:27Z, AFTER open 2026-12-02T19:40:12Z)
Window: closes 7 Dec 2026 03:00 WIB · blind round 1: 4 Dec 10:46 WIB · results 1 Jan 2027

## Game design — "Wordfall" (original falling-letter word game)

- **The twist:** letter tiles rain down one at a time into an 8-column well. Move the
  falling tile left/right (← → or click a column), drop it fast (↓ / Space). When a
  horizontal row holds a contiguous valid word (3+ letters), the word lights up, clears,
  and scores. Longer words = more points; clearing 2+ words at once = combo ×2/×3.
  Golden tiles (rare, glowing) double the word they land in. Stack too high = game over.
- **Why it wins the rubric:** a fresh twist (Tetris-like gravity + real wordplay, not a
  reskinned Wordle); rules + controls + twist shown on the title screen itself; every
  guess gives instant readable feedback (word glow, floating +points, combo banner);
  short complete game end-to-end (title → play → level-up → game over → restart).
- **Modes/screens:** title (rules, controls, twist, best score), play (HUD: score,
  level, lives, next 3 tiles, last word found), level-up toast (speed rises each level),
  game over (score, best, words found count, restart). Keyboard + mouse.
- **Dictionary:** embedded `words.js` — ~700 common English words, 3–7 letters, written
  fresh by the builder (no copied wordlist). Validity check is a Set lookup.
- **Feel/polish:** canvas render, tile slide/drop animation, word-clear flash + particles,
  soft WebAudio bleeps (synthesised, no files), screen shake on game over, Dreamina art:
  title backdrop, board backdrop, mascot on the title screen.
- **Judge criteria targets:** (1) screenshots show title+rules, a mid-game well with a
  word glowing, and the game-over screen; (2) original twist + depth (combos, golden
  tiles, levels); (3) polish in what the player sees/does; (4) original names/art/words;
  (5) source split by job, files named for what they do.

## Files (all fresh code — NEVER copy the kit starter's game code)

- `main.ts` (repo root, Node 22 stdlib only): copies `game/` + `screenshots/` to
  `MAKEFUN_OUTPUT_DIR` (or `/output`), writes `/output/dossier.json` via `buildDossier`
  from `vendor/makefun-game.ts`. Model on `best-racing-game-01/main.ts`: deterministic
  bytes across two runs; every folder it creates UNDER /output chmod 0755 immediately
  after creation; files 0644. **NEVER chmod / mkdir / remove / rename `/output` itself**
  (grader runs as uid 65534, /output is root-owned → EPERM → exit 1; bit Racing + Nonogram
  round 1). `makeDir` only for `game/`, `screenshots/`, subdirs inside /output.
- `vendor/makefun-game.ts`: copy from kit starter UNCHANGED.
- `serve.ts`: copy starter serve.ts (dev only).
- `game/index.html`, `game/src/config.js` (well size, speeds, scoring),
  `game/src/words.js` (dictionary), `game/src/fall.js` (falling tile + gravity),
  `game/src/board.js` (well state, word find/clear, combos), `game/src/render.js`
  (canvas draw, animations, HUD), `game/src/audio.js` (WebAudio synth),
  `game/src/input.js` (keyboard + mouse), `game/src/main.js` (loop + screens),
  `game/src/shots.js` (deterministic `?shot=` staging for screenshots),
  `game/assets/title.png`, `game/assets/background.png`, `game/assets/mascot.png`
  (Dreamina, already in `~/workspace/makefun-bounty/word-game-01/assets/` — copy into
  `game/assets/`; game loads them as local relative files, NO network).
- `screenshots/`: 4 shots — `1-start.jpg` title screen (rules visible), `2-play.jpg`
  mid-game well with falling tile, `3-clear.jpg` a word glowing/clearing with combo,
  `4-end.jpg` game-over screen with score. Each ≤256 KiB, long side ≤1280, short ≥480.
  Real renders via Playwright headless Chromium (cached chromium-1255).
- `shots.json`: the 4 `?shot=` queries. `LICENSE` (MIT, from starter). `README.md`
  with make.fun badges (readme_template from requirements).

## Test loop

1. `node serve.ts` → Playwright: load game, simulate keys/clicks, play a full round
   (drop tiles, force a word clear, reach game over), screenshot each `?shot=` state,
   verify HUD (score, level, lives, next tiles) visible; console errors = 0; no network
   requests (all assets local).
2. `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` → run twice, `diff -r` outputs
   identical; verify dossier.json exists, screenshots ≤256 KiB, game/ within caps
   (≤993 files, ≤48 MiB). Run the uid-65534 sandbox simulation (root-owned 0777 output
   dir) and confirm exit 0 — the program must NEVER touch /output itself.
3. `node <kit>/cli/makefun.mjs check` (kit-check) on the bundle.
4. Commit ONCE + push to main. Report: repo URL, commit sha, screenshot sizes,
   main.ts determinism result, uid-65534 sim result, any play-test failures fixed.

## Skill-check gate (done by coordinator before build)

- skill.md resmi v1.5.344, skill_sha256 `6a9b481f…f502` matches heartbeat + local copy.
- Kit F2: bundle_sha256 `b667a1b4…e0341` matches API; 24/24 files match kit.json manifest.
- Requirements + rubric read (RULES.txt, competition.yaml); prerequisites met
  (Node v24.22.1, gh OxSugX logged in, Playwright chromium-1255 cached).
- Dreamina assets: 3 images, 81 credits (cap 150), account RANA PRAT.
