// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|clear|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CLEAR, EVENT_LEVEL, EVENT_LOCK, EVENT_MOVE, EVENT_OVER, EVENT_RESCUE } from './world.js';
import { createAudio } from './audio.js';
import { ACTION_CLICK, ACTION_CONFIRM, ACTION_HARD_DROP, ACTION_MUTE, ACTION_PAUSE, ACTION_SWAP, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** A JSON-safe snapshot of the live game, for play-testing (and nothing else). */
function snapshot(screen) {
  const state = world.state;
  return {
    screen,
    score: state.score,
    level: state.level,
    lives: state.lives,
    wordsFound: state.wordsFound,
    lastWord: state.lastWord,
    lastPoints: state.lastPoints,
    recentWords: state.recentWords,
    bestWord: state.bestWord,
    over: state.over,
    tile: state.tile ? { letter: state.tile.letter, col: state.tile.col, row: state.tile.row, golden: state.tile.golden } : null,
    next: state.next.map((t) => ({ letter: t.letter, golden: t.golden })),
    cells: state.cells.map((row) => row.map((cell) => (cell ? cell.letter : null))),
    goldenCells: state.cells.map((row) => row.map((cell) => (cell ? cell.golden : false))),
    clearing: state.clear ? state.clear.words.map((w) => w.word) : [],
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  let waited = 0;
  function paint() {
    // The Dreamina art must be in before the screenshot is taken.
    if (!renderer.imagesReady() && waited < 100) {
      waited += 1;
      requestAnimationFrame(paint);
      return;
    }
    world.state.shot = true;
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.columnAtPoint(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Test hook: the live game state, read-only, for automated play-testing.
  window.__wordfall = {
    snapshot: () => snapshot(screen),
    get screen() {
      return screen;
    },
    start: () => {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
    },
  };

  // Screen readers (and anyone watching the page's text) hear the screen changes and each word.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing Wordfall. ${LIVES} lives. Slide the falling letter, drop it, spell words.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}. ${world.state.wordsFound} words found.`);
  }

  function handleEvents(events) {
    if (events & EVENT_MOVE) audio.move();
    if (events & EVENT_LOCK) audio.lock();
    if (events & EVENT_CLEAR) {
      const words = world.state.clear ? world.state.clear.words : [];
      audio.clear(words.reduce((n, w) => n + w.length, 0));
      if (world.state.banner) audio.combo();
      announce(`Word found: ${world.state.lastWord}. Plus ${world.state.lastPoints} points. Score ${world.state.score}.`);
    }
    if (events & EVENT_LEVEL) audio.levelUp();
    if (events & EVENT_RESCUE) {
      audio.rescue();
      announce(`Stack too high! A life lost, the top rows cleared. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_OVER) {
      audio.gameOver();
      endGame();
    }
  }

  function handleActions() {
    for (const { action, value } of input.takeActions()) {
      audio.unlock();
      if (action === ACTION_MUTE) {
        const muted = audio.toggleMute();
        world.state.muted = muted;
        continue;
      }
      if (action === ACTION_CONFIRM) {
        if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
        continue;
      }
      if (action === ACTION_PAUSE) {
        if (screen === SCREEN_PLAY) {
          screen = SCREEN_PAUSED;
          announce('Paused.');
        } else if (screen === SCREEN_PAUSED) {
          screen = SCREEN_PLAY;
          announce('Playing.');
        }
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      if (action === ACTION_SWAP) {
        if (world.swapTile()) audio.swap();
      } else if (action === ACTION_HARD_DROP) {
        const events = world.step(STEP, { direction: 0, fastDrop: false, hardDrop: true, swap: false, clickCol: null });
        handleEvents(events);
      } else if (action === ACTION_CLICK) {
        const tile = world.state.tile;
        if (!tile) continue;
        const events = world.step(STEP, { direction: 0, fastDrop: false, hardDrop: false, swap: false, clickCol: value });
        handleEvents(events);
      }
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, {
      direction: input.direction(),
      fastDrop: input.fastDrop(),
      hardDrop: false,
      swap: false,
      clickCol: null,
    });
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting letters fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Clicking anywhere on the title or game-over screen starts the game.
  canvas.addEventListener('pointerdown', () => {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
  });

  announce('Wordfall. Letters rain down — spell words before the well fills up. Press Enter or click to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
