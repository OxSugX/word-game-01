// The falling tile: one letter at a time, sliding left/right and dropping into the
// well. The tile is the only thing that moves; the board below never moves on its own.
import { FALL, WELL } from './config.js';

/** A tile: its letter, column, row (fractional while falling) and whether it is golden. */
export function makeTile(letter, golden) {
  return {
    letter,
    golden,
    col: Math.floor(WELL.cols / 2) - 1,
    row: 0,
    // Seconds since the tile last dropped one row; the fall clock.
    fallClock: 0,
    // How far down the tile has visually slid between rows (0..1), for smooth drawing.
    slide: 0,
  };
}

/** Seconds for one row of fall at this level. */
export function secondsPerRow(level) {
  const seconds = FALL.startSecondsPerRow * Math.pow(FALL.perLevel, level - 1);
  return Math.max(FALL.minSecondsPerRow, seconds);
}

/**
 * Advance the falling tile by `dt` seconds. Returns 'lock' when the tile has landed
 * on the stack or the floor and must be placed, otherwise 'fall'. `fast` (holding
 * Down) multiplies the fall speed. The board answers whether a cell is free.
 */
export function stepTile(tile, dt, level, fast, isFree) {
  const speed = fast ? FALL.fastDropMultiplier : 1;
  tile.fallClock += dt * speed;
  const perRow = secondsPerRow(level);
  let locked = false;
  while (tile.fallClock >= perRow) {
    tile.fallClock -= perRow;
    const nextRow = Math.floor(tile.row) + 1;
    if (nextRow >= WELL.rows || !isFree(tile.col, nextRow)) {
      locked = true;
      break;
    }
    tile.row = nextRow;
    tile.slide = 0;
  }
  // Smooth visual slide toward the next row boundary.
  tile.slide = Math.min(1, tile.fallClock / perRow);
  return locked ? 'lock' : 'fall';
}

/** Move the falling tile one column left (-1) or right (+1) when the cell is free. */
export function slideTile(tile, direction, isFree) {
  const next = tile.col + direction;
  if (next < 0 || next >= WELL.cols) return false;
  if (!isFree(next, Math.floor(tile.row))) return false;
  tile.col = next;
  return true;
}

/** Drop the tile instantly to the lowest free row in its column. */
export function hardDrop(tile, isFree) {
  let row = Math.floor(tile.row);
  while (row + 1 < WELL.rows && isFree(tile.col, row + 1)) row += 1;
  tile.row = row;
  return row;
}
