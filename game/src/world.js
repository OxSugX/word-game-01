// The game itself: the well, the falling tile, the queue, scoring, levels, lives and
// game over. The renderer only paints this state; main.js only feeds it input and
// turns its events into sound and announcements. Fixed 1/60 s steps, seeded random,
// so the same seed always plays the same game.
import { GOLDEN_CHANCE, LEVEL, LIVES, WELL } from './config.js';
import { cellFree, clearWords, emptyWell, findAllWords, makeClear, placeTile, rescueTop, scoreWords, stackTop } from './board.js';
import { hardDrop, makeTile, slideTile, stepTile } from './fall.js';
import { randomWord } from './words.js';

export const EVENT_LOCK = 1;
export const EVENT_CLEAR = 2;
export const EVENT_LEVEL = 4;
export const EVENT_RESCUE = 8;
export const EVENT_OVER = 16;
export const EVENT_SPAWN = 32;
export const EVENT_MOVE = 64;

/** Seconds a floating "+points" text lives, and a combo banner. */
const FLOAT_LIFE = 1.2;
const BANNER_LIFE = 1.2;
const TOAST_LIFE = 2.0;
const PARTICLE_LIFE = 0.9;
/** Slide repeat while a direction key is held. */
const SLIDE_REPEAT = 0.12;

export function createWorld(random) {
  const state = {
    cells: emptyWell(),
    tile: null,
    next: [],
    score: 0,
    level: 1,
    lives: LIVES,
    wordsFound: 0,
    lastWord: '',
    lastPoints: 0,
    /** The last three words cleared, most recent first, for the HUD ticker. */
    recentWords: [],
    bestWord: '',
    clear: null,
    /** Chain clears: words cleared by one drop plus the words the settle then forms. */
    chain: 0,
    chainWords: 0,
    floats: [],
    particles: [],
    banner: null,
    toast: null,
    shake: 0,
    danger: false,
    over: false,
  };
  let slideDirection = 0;
  let slideTimer = 0;
  /**
   * The letter stream: letters are dealt from shuffled dictionary words (two words
   * at a time), so the tiles on screen can always spell real words — the game is
   * about catching the right letters, not waiting for them to show up.
   */
  let letterStream = [];

  function drawLetter() {
    if (letterStream.length === 0) {
      letterStream = [randomWord(random), randomWord(random)].join('').split('');
      for (let i = letterStream.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [letterStream[i], letterStream[j]] = [letterStream[j], letterStream[i]];
      }
    }
    return letterStream.pop();
  }

  function drawTile() {
    return { letter: drawLetter(), golden: random() < GOLDEN_CHANCE };
  }

  function reset() {
    state.cells = emptyWell();
    state.next = [drawTile(), drawTile(), drawTile()];
    state.score = 0;
    state.level = 1;
    state.lives = LIVES;
    state.wordsFound = 0;
    state.lastWord = '';
    state.lastPoints = 0;
    state.recentWords = [];
    state.bestWord = '';
    state.clear = null;
    state.chain = 0;
    state.chainWords = 0;
    state.floats = [];
    state.particles = [];
    state.banner = null;
    state.toast = null;
    state.shake = 0;
    state.danger = false;
    state.over = false;
    slideDirection = 0;
    slideTimer = 0;
    spawnTile();
  }

  /** Put the next queued tile into play. Returns 'ok', 'rescue' or 'over'. */
  function spawnTile() {
    const queued = state.next.shift();
    state.next.push(drawTile());
    const tile = makeTile(queued.letter, queued.golden);
    state.tile = tile;
    if (!cellFree(state.cells, tile.col, 0)) {
      // The stack has topped out: lose a life and clear the top rows; out of lives
      // means the game is over.
      state.lives -= 1;
      state.shake = 1;
      if (state.lives <= 0) {
        state.over = true;
        state.tile = null;
        return 'over';
      }
      rescueTop(state.cells);
      state.tile = makeTile(queued.letter, queued.golden);
      return 'rescue';
    }
    return 'ok';
  }

  /**
   * Score and stage a clear: points, floating text, particles, the combo banner and
   * the level check. Returns EVENT_CLEAR plus EVENT_LEVEL when a level is gained.
   * A chain clear (words the settle formed) adds to the running chain total, so the
   * banner reads COMBO x2/x3 for everything one drop cleared.
   */
  function applyClear(words) {
    const { points, combo } = scoreWords(words);
    state.score += points;
    state.wordsFound += words.length;
    state.lastWord = words.map((w) => w.word).join(' + ');
    state.lastPoints = points;
    state.recentWords = [...words.map((w) => w.word), ...state.recentWords].slice(0, 3);
    if (words.some((w) => w.length > (state.bestWord?.length ?? 0))) {
      state.bestWord = words.reduce((a, b) => (b.length > a.length ? b : a), words[0]).word;
    }
    // Floating "+points" over the first cleared word, particles on every tile.
    const first = words[0];
    const fx = WELL.x + (first.start + first.length / 2) * (WELL.tile + WELL.gap);
    const fy = WELL.y + first.row * (WELL.tile + WELL.gap);
    state.floats.push({ text: `+${points}`, x: fx, y: fy, life: FLOAT_LIFE, color: words[0].golden ? '#ffd23f' : '#4ade80' });
    for (const word of words) {
      for (let i = 0; i < word.length; i += 1) {
        const px = WELL.x + (word.start + i) * (WELL.tile + WELL.gap) + WELL.tile / 2;
        const py = WELL.y + word.row * (WELL.tile + WELL.gap) + WELL.tile / 2;
        for (let p = 0; p < 6; p += 1) {
          state.particles.push({
            x: px, y: py,
            vx: (random() - 0.5) * 260, vy: -60 - random() * 180,
            size: 3 + random() * 5, life: PARTICLE_LIFE,
            color: word.golden ? '#ffd23f' : '#4ade80',
          });
        }
      }
    }
    state.chainWords += words.length;
    if (state.chainWords >= 2) {
      state.banner = { text: `COMBO x${state.chainWords}!`, timer: BANNER_LIFE };
    } else if (combo >= 2) {
      state.banner = { text: `COMBO x${combo}!`, timer: BANNER_LIFE };
    }
    state.clear = makeClear(words);
    let events = EVENT_CLEAR;
    // Level up every few words found.
    const nextLevel = Math.min(LEVEL.max, 1 + Math.floor(state.wordsFound / LEVEL.wordsPerLevel));
    if (nextLevel > state.level) {
      state.level = nextLevel;
      state.toast = { text: `LEVEL ${state.level} — FASTER!`, timer: TOAST_LIFE };
      events |= EVENT_LEVEL;
    }
    return events;
  }

  /** The falling tile has landed: place it, find words, score, or spawn the next. */
  function lockTile() {
    const tile = state.tile;
    if (!tile) return 0;
    const row = Math.floor(tile.row);
    placeTile(state.cells, tile.col, row, tile.letter, tile.golden);
    state.tile = null;
    let events = EVENT_LOCK;
    const words = findAllWords(state.cells);
    if (words.length > 0) {
      state.chain = 1;
      state.chainWords = 0;
      events |= applyClear(words);
    } else {
      const result = spawnTile();
      if (result === 'over') events |= EVENT_OVER;
      else if (result === 'rescue') events |= EVENT_RESCUE;
      else events |= EVENT_SPAWN;
    }
    state.danger = stackTop(state.cells) <= 2;
    return events;
  }

  /** Slide the falling tile toward a column, as far as the stack allows. */
  function slideToColumn(target) {
    const tile = state.tile;
    if (!tile) return;
    while (tile.col < target) {
      if (!slideTile(tile, 1, (c, r) => cellFree(state.cells, c, r))) break;
    }
    while (tile.col > target) {
      if (!slideTile(tile, -1, (c, r) => cellFree(state.cells, c, r))) break;
    }
  }

  /** Swap the falling tile with the next queued tile. */
  function swapTile() {
    const tile = state.tile;
    if (!tile) return false;
    const queued = state.next[0];
    const held = { letter: tile.letter, golden: tile.golden };
    tile.letter = queued.letter;
    tile.golden = queued.golden;
    state.next[0] = held;
    return true;
  }

  function updateEffects(dt) {
    for (const f of state.floats) {
      f.y -= 34 * dt;
      f.life -= dt / FLOAT_LIFE;
    }
    state.floats = state.floats.filter((f) => f.life > 0);
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.life -= dt / PARTICLE_LIFE;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    if (state.banner) {
      state.banner.timer -= dt;
      if (state.banner.timer <= 0) state.banner = null;
    }
    if (state.toast) {
      state.toast.timer -= dt;
      if (state.toast.timer <= 0) state.toast = null;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
  }

  /**
   * Advance the game one fixed step. `input` is { direction, fastDrop, hardDrop, swap,
   * clickCol } for this step. Returns an event bitmask.
   */
  function step(dt, input) {
    updateEffects(dt);
    let events = 0;
    if (state.over) return events;
    if (state.clear) {
      state.clear.timer -= dt;
      if (state.clear.timer <= 0) {
        clearWords(state.cells, state.clear.words);
        state.clear = null;
        // Chain: the settle may have formed new words — clear those too, as one combo.
        const chained = findAllWords(state.cells);
        if (chained.length > 0) {
          state.chain += 1;
          events |= applyClear(chained);
          return events;
        }
        state.chain = 0;
        state.chainWords = 0;
        const result = spawnTile();
        if (result === 'over') events |= EVENT_OVER;
        else if (result === 'rescue') events |= EVENT_RESCUE;
        else events |= EVENT_SPAWN;
      }
      return events;
    }
    if (!state.tile) return events;

    // Sliding: an immediate move on a direction change, then a repeat while held.
    const direction = input.direction ?? 0;
    if (direction !== slideDirection) {
      slideDirection = direction;
      slideTimer = 0;
      if (direction !== 0 && slideTile(state.tile, direction, (c, r) => cellFree(state.cells, c, r))) {
        events |= EVENT_MOVE;
      }
    } else if (direction !== 0) {
      slideTimer += dt;
      if (slideTimer >= SLIDE_REPEAT) {
        slideTimer = 0;
        if (slideTile(state.tile, direction, (c, r) => cellFree(state.cells, c, r))) events |= EVENT_MOVE;
      }
    }
    if (input.clickCol !== null && input.clickCol !== undefined) {
      if (input.clickCol === state.tile.col) {
        hardDrop(state.tile, (c, r) => cellFree(state.cells, c, r));
        events |= lockTile();
        return events;
      }
      slideToColumn(input.clickCol);
    }
    if (input.swap) swapTile();
    if (input.hardDrop) {
      hardDrop(state.tile, (c, r) => cellFree(state.cells, c, r));
      events |= lockTile();
      return events;
    }
    const result = stepTile(state.tile, dt, state.level, input.fastDrop ?? false, (c, r) => cellFree(state.cells, c, r));
    if (result === 'lock') events |= lockTile();
    return events;
  }

  return { state, reset, step, spawnTile, lockTile, slideToColumn, swapTile };
}
