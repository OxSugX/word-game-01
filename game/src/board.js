// The well: the grid of landed tiles, the word finder, the clearer and the scorer.
// A cell is null or { letter, golden }. Words are found per row: each maximal run of
// letters is scanned left to right, taking the longest valid word at each position
// (3 to 7 letters), so a row can clear several words at once — that is a combo.
import { CLEAR_FLASH, SCORE, TOP_CLEAR_ROWS, WELL } from './config.js';
import { isWord } from './words.js';

/** An empty well: rows of null cells. */
export function emptyWell() {
  const cells = [];
  for (let row = 0; row < WELL.rows; row += 1) cells.push(new Array(WELL.cols).fill(null));
  return cells;
}

/** Is (col, row) inside the well and empty? */
export function cellFree(cells, col, row) {
  if (col < 0 || col >= WELL.cols || row < 0 || row >= WELL.rows) return false;
  return cells[row][col] === null;
}

/** Place a tile's letter into the well. */
export function placeTile(cells, col, row, letter, golden) {
  cells[row][col] = { letter, golden };
}

/**
 * Find the words in one row. Returns the words found, each { word, row, start, length,
 * golden } — golden when any of its tiles is a golden tile. The scan takes the longest
 * valid word at each position, then continues after it, so "CATDOG" in one row clears
 * as CAT + DOG (a combo), not as nothing.
 */
export function findWordsInRow(cells, row) {
  const found = [];
  let col = 0;
  while (col < WELL.cols) {
    if (cells[row][col] === null) {
      col += 1;
      continue;
    }
    // The maximal run of letters starting here.
    let runEnd = col;
    while (runEnd < WELL.cols && cells[row][runEnd] !== null) runEnd += 1;
    let at = col;
    while (at < runEnd) {
      let word = null;
      const maxLen = Math.min(SCORE.maxWord, runEnd - at);
      for (let len = maxLen; len >= SCORE.minWord; len -= 1) {
        let text = '';
        for (let i = 0; i < len; i += 1) text += cells[row][at + i].letter;
        if (isWord(text)) {
          word = { word: text, row, start: at, length: len, golden: false };
          for (let i = 0; i < len; i += 1) {
            if (cells[row][at + i].golden) word.golden = true;
          }
          break;
        }
      }
      if (word) {
        found.push(word);
        at += word.length;
      } else {
        at += 1;
      }
    }
    col = runEnd;
  }
  return found;
}

/** Find every word on the board, row by row, top to bottom. */
export function findAllWords(cells) {
  const found = [];
  for (let row = 0; row < WELL.rows; row += 1) found.push(...findWordsInRow(cells, row));
  return found;
}

/** Remove the tiles of the given words, then let every column settle (gravity). */
export function clearWords(cells, words) {
  for (const word of words) {
    for (let i = 0; i < word.length; i += 1) cells[word.row][word.start + i] = null;
  }
  settle(cells);
}

/** Drop every floating tile down its column until it rests. */
export function settle(cells) {
  for (let col = 0; col < WELL.cols; col += 1) {
    let write = WELL.rows - 1;
    for (let row = WELL.rows - 1; row >= 0; row -= 1) {
      if (cells[row][col] !== null) {
        if (write !== row) {
          cells[write][col] = cells[row][col];
          cells[row][col] = null;
        }
        write -= 1;
      }
    }
  }
}

/**
 * Score one lock's clears: each word pays length * 10, doubled when golden; clearing
 * N words in one lock multiplies the whole lock by N (the combo). Returns
 * { points, combo } where combo is 1 for a single word, 2 for two, and so on.
 */
export function scoreWords(words) {
  let points = 0;
  for (const word of words) {
    let wordPoints = word.length * SCORE.perLetter;
    if (word.golden) wordPoints *= 2;
    points += wordPoints;
  }
  const combo = words.length;
  return { points: points * combo, combo };
}

/** The top-out rescue: lose a life and clear the top rows so play can continue. */
export function rescueTop(cells) {
  for (let row = 0; row < TOP_CLEAR_ROWS; row += 1) {
    for (let col = 0; col < WELL.cols; col += 1) cells[row][col] = null;
  }
  settle(cells);
}

/** How high the stack reaches: the topmost occupied row, or -1 when the well is empty. */
export function stackTop(cells) {
  for (let row = 0; row < WELL.rows; row += 1) {
    for (let col = 0; col < WELL.cols; col += 1) {
      if (cells[row][col] !== null) return row;
    }
  }
  return -1;
}

/** A clear in progress: the words still glowing, and seconds left on the flash. */
export function makeClear(words) {
  return { words, timer: CLEAR_FLASH };
}
