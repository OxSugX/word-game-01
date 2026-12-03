// Keyboard and mouse: arrows/WASD slide and fast-drop, Space hard-drops, W or Up
// swaps the falling tile with the next one, P pauses, M mutes, Enter starts and
// restarts. Clicking a column slides the falling tile there; clicking the falling
// tile's own column drops it. Every action is consumed once per press.
import { WELL } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_SWAP = 8;
export const ACTION_HARD_DROP = 16;
export const ACTION_CLICK = 32;

/**
 * Create the input handler. `columnAtPoint` maps a click's client coordinates to a
 * well column (or null when the click is outside the well); main.js wires it to the
 * renderer's view transform.
 */
export function createInput(canvas, columnAtPoint) {
  const keys = new Set();
  const queue = [];

  function press(action, value = null) {
    queue.push({ action, value });
  }

  function keyDown(event) {
    const code = event.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(code);
    switch (code) {
      case 'Enter':
        press(ACTION_CONFIRM);
        break;
      case 'Space':
        press(ACTION_HARD_DROP);
        break;
      case 'KeyP':
      case 'Escape':
        press(ACTION_PAUSE);
        break;
      case 'KeyM':
        press(ACTION_MUTE);
        break;
      case 'KeyW':
      case 'ArrowUp':
        press(ACTION_SWAP);
        break;
      default:
        break;
    }
  }

  function keyUp(event) {
    keys.delete(event.code);
  }

  function pointerDown(event) {
    const column = columnAtPoint(event.clientX, event.clientY);
    if (column === null) return;
    press(ACTION_CLICK, column);
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', pointerDown);

  return {
    /** -1, 0 or 1: the direction the player is holding right now. */
    direction() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      if (left && !right) return -1;
      if (right && !left) return 1;
      return 0;
    },
    /** Is Down / S held for a fast drop? */
    fastDrop() {
      return keys.has('ArrowDown') || keys.has('KeyS');
    },
    /** Queued actions since the last read, in order; the queue is emptied. */
    takeActions() {
      return queue.splice(0, queue.length);
    },
  };
}
