// Wordfall — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

// The well: 8 columns, 12 rows of square tiles. Tiles fall one at a time; the
// player slides the falling tile left/right and drops it. A horizontal row that
// holds a contiguous valid word (3+ letters) lights up and clears.
export const WELL = {
  cols: 8,
  rows: 12,
  tile: 44,
  x: 92,
  y: 96,
  gap: 2,
};

// The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate.
export const STEP = 1 / 60;

export const LIVES = 3;

/** Falling speed: seconds for a tile to drop one row; shrinks every level. */
export const FALL = {
  startSecondsPerRow: 0.85,
  perLevel: 0.86,
  minSecondsPerRow: 0.22,
  fastDropMultiplier: 6,
};

/** Words cleared to climb a level; speed and golden-tile odds grow with it. */
export const LEVEL = { wordsPerLevel: 4, max: 12 };

/** A golden tile is rare and doubles the word it lands in. */
export const GOLDEN_CHANCE = 0.05;

/** Scoring: a word of length L pays L * 10; a golden tile doubles its word; clearing
 *  N words in one lock multiplies the whole lock by N (combo x2, x3 ...). */
export const SCORE = { perLetter: 10, minWord: 3, maxWord: 7 };

/** How long a found word glows before its tiles pop (seconds), and the top-out rescue. */
export const CLEAR_FLASH = 0.65;
export const TOP_CLEAR_ROWS = 3;

export const PALETTE = {
  backdrop: '#14101f',
  panel: '#221b33',
  panelEdge: '#4a3a6e',
  well: '#1c1626',
  wellEdge: '#5b4a86',
  grid: '#2c2340',
  text: '#f4efff',
  muted: '#a89cc4',
  accent: '#ffd23f',
  accentSoft: '#ffe98a',
  tile: '#7c5cd6',
  tileEdge: '#a78bfa',
  tileText: '#ffffff',
  golden: '#ffc93c',
  goldenEdge: '#fff3b0',
  wordGlow: '#4ade80',
  wordGlowEdge: '#bbf7d0',
  danger: '#f87171',
  combo: '#ff8ad8',
  button: '#6d28d9',
  buttonEdge: '#a78bfa',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wordfall.best';
