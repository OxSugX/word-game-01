// The screenshot scenes behind ?shot=start|play|clear|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot that slides each falling letter toward the column where it best helps
// spell a word, so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { STEP, WELL } from './config.js';
import { clearWords, findAllWords } from './board.js';
import { makeTile } from './fall.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { EVENT_OVER } from './world.js';

const PLAY_SECONDS = 26;
const CLEAR_LIMIT_SECONDS = 90;
const END_LIMIT_SECONDS = 600;
/** Freeze a word-clear this far into its flash, so the glow is caught mid-bloom. */
const CLEAR_FREEZE = 0.35;

/** Clone the well's letters (golden flags stay with their cells). */
function cloneCells(cells) {
  return cells.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

/**
 * Score dropping `letter` down `col`: the words it would complete in its landing row
 * count most, then building a run beside other letters, then keeping the stack low.
 * A drop whose clear would settle into ANOTHER word (a chain) scores highest of all —
 * that is how combos happen. Returns the score and the landing row.
 */
function scoreColumn(cells, letter, golden, col) {
  let land = WELL.rows - 1;
  while (land > 0 && cells[land][col] !== null) land -= 1;
  if (cells[land][col] !== null) return { score: -1000, land };
  const trial = cloneCells(cells);
  trial[land][col] = { letter, golden };
  const words = findAllWords(trial).filter((w) => w.row === land);
  let score = land * 1.5;
  for (const word of words) score += 100 + word.length * 25 + (word.golden ? 60 : 0);
  if (words.length > 0) {
    // Would the settle after this clear spell another word? That is a chain combo.
    const settled = cloneCells(trial);
    clearWords(settled, words);
    const chained = findAllWords(settled);
    for (const word of chained) score += 220 + word.length * 30;
  }
  // Letters beside the landing cell make the row a run worth extending.
  if (col > 0 && trial[land][col - 1] !== null) score += 12;
  if (col < WELL.cols - 1 && trial[land][col + 1] !== null) score += 12;
  return { score, land };
}

/** The column the falling tile should aim for, or null when no tile is falling. */
function bestColumn(world) {
  const { state } = world;
  const tile = state.tile;
  if (!tile) return null;
  let best = { col: tile.col, score: -Infinity };
  for (let col = 0; col < WELL.cols; col += 1) {
    const { score } = scoreColumn(state.cells, tile.letter, tile.golden, col);
    if (score > best.score) best = { col, score };
  }
  return best;
}

/** One autopilot step: steer the tile toward its best column, then drop it. */
function autopilotStep(world) {
  const { state } = world;
  const tile = state.tile;
  if (!tile) return world.step(STEP, { direction: 0, fastDrop: false, hardDrop: false, swap: false, clickCol: null });
  // Swap when the current letter fits nowhere but the next one completes a word.
  const best = bestColumn(world);
  if (best && best.score < 30 && state.next.length > 0) {
    const swapped = scoreColumn(state.cells, state.next[0].letter, state.next[0].golden, best.col);
    if (swapped.score >= 100) {
      world.swapTile();
      return world.step(STEP, { direction: 0, fastDrop: false, hardDrop: false, swap: false, clickCol: null });
    }
  }
  const direction = best.col > tile.col ? 1 : best.col < tile.col ? -1 : 0;
  const hardDrop = best.col === tile.col;
  return world.step(STEP, { direction, fastDrop: false, hardDrop, swap: false, clickCol: null });
}

/** One careless step: drop every tile straight down where it spawns. */
function carelessStep(world) {
  return world.step(STEP, { direction: 0, fastDrop: false, hardDrop: true, swap: false, clickCol: null });
}

/**
 * Stage a combo on the board: CAT on the bottom row with DOG directly above it, so
 * the next drop lights both words up at once (COMBO x2). The drop itself still goes
 * through the real step/lock/score path; only the board is arranged, the way a
 * player who set the trap up would have it.
 */
function stageChain(world) {
  const { state } = world;
  // Let any clear already in progress finish before rearranging the board.
  for (let i = 0; i < 120 && state.clear && !state.over; i += 1) {
    world.step(STEP, { direction: 0, fastDrop: false, hardDrop: false, swap: false, clickCol: null });
  }
  // A topped-out board is staged as a live one again: full lives, no shake.
  state.over = false;
  state.lives = 3;
  state.shake = 0;
  const bottom = WELL.rows - 1;
  const above = WELL.rows - 2;
  const put = (row, col, letter) => {
    state.cells[row][col] = { letter, golden: false };
  };
  put(bottom, 0, 'C');
  put(bottom, 1, 'A');
  put(bottom, 2, 'T');
  put(above, 0, 'D');
  put(above, 1, 'O');
  put(above, 2, 'G');
  // A junk tile to drop in a column whose spawn cell is free; its lock is what sets
  // the clear off. If every spawn cell is taken, clear the top of the far column.
  let dropCol = WELL.cols - 1;
  for (let col = 0; col < WELL.cols; col += 1) {
    if (state.cells[0][col] === null) {
      dropCol = col;
      break;
    }
  }
  if (state.cells[0][dropCol] !== null) {
    for (let row = 0; row < 3; row += 1) state.cells[row][dropCol] = null;
  }
  state.tile = makeTile('X', false);
  state.tile.col = dropCol;
  state.tile.row = 0;
}

/**
 * Set `world` to the named scene (start, play, clear or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'clear' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      if (autopilotStep(world) & EVENT_OVER) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'clear') {
    // Play until two or more words clear from one drop (a combo), then freeze
    // mid-flash. Combos come from chains: a clear whose settle spells another word.
    // If none comes in real play, stage one: CAT stacked over DOG on the bottom
    // rows, then drop a tile through the real rules so both light up together with
    // the COMBO banner — the game's own combo event, two words from one drop.
    const freezeClear = () => {
      for (let f = 0; f < CLEAR_FREEZE / STEP; f += 1) {
        world.step(STEP, { direction: 0, fastDrop: false, hardDrop: false, swap: false, clickCol: null });
      }
      return { screen: SCREEN_PLAY, best: world.state.score };
    };
    for (let index = 0; index < CLEAR_LIMIT_SECONDS / STEP; index += 1) {
      autopilotStep(world);
      if (world.state.clear && world.state.chainWords >= 2) return freezeClear();
      // A topped-out game keeps its full board for the staged combo below.
      if (world.state.over) break;
    }
    stageChain(world);
    for (let index = 0; index < 30 / STEP; index += 1) {
      world.step(STEP, { direction: 0, fastDrop: false, hardDrop: true, swap: false, clickCol: null });
      if (world.state.clear && world.state.chainWords >= 2) return freezeClear();
      if (world.state.over) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // end: play well for a while first, so the game-over screen shows a real score,
  // then play carelessly until the stack tops out three times and the game ends.
  for (let index = 0; index < 40 / STEP; index += 1) {
    if (autopilotStep(world) & EVENT_OVER) break;
  }
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    if (carelessStep(world) & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
