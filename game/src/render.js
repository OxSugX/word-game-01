// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Canvas text for the HUD and the panels; the Dreamina art is drawn
// as local images (title screen backdrop, play backdrop, mascot).
import { FIELD, FONT, LIVES, PALETTE, WELL } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The well's pixel box, derived from the config: 8 columns by 12 rows of tiles. */
const CELL = WELL.tile + WELL.gap;
const WELL_W = WELL.cols * CELL - WELL.gap;
const WELL_H = WELL.rows * CELL - WELL.gap;
const HUD_X = WELL.x + WELL_W + 40;
const HUD_W = FIELD.width - HUD_X - 40;

/** Title-screen copy: the rules, the controls and the twist, all on screen. */
const TITLE_LINES = [
  'Letters rain down, one tile at a time.',
  'Slide each tile into place — then DROP it.',
  'When a row holds a real word (3+ letters),',
  'the word lights up, clears and scores.',
];
const TWIST_LINE = 'THE TWIST: golden tiles DOUBLE a word — clear 2 words at once for a COMBO!';
const CONTROL_LINES = [
  '← → / A D  move tile      ↓ / S  fast drop      SPACE  drop it now',
  'W / ↑  swap with next tile      P  pause      M  mute',
];
const START_PROMPT = 'Press ENTER or click to play';

function loadImage(src) {
  const image = new Image();
  image.src = src;
  return image;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const images = {
    title: loadImage('assets/title.png'),
    background: loadImage('assets/background.png'),
    mascot: loadImage('assets/mascot.png'),
  };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  /** Map a click's client coordinates to a well column, or null outside the well. */
  function columnAtPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const fx = (x - view.x) / view.scale;
    const fy = (y - view.y) / view.scale;
    if (fx < WELL.x || fx > WELL.x + WELL_W || fy < WELL.y || fy > WELL.y + WELL_H) return null;
    return Math.floor((fx - WELL.x) / CELL);
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + w, y, x + w, y + h, radius);
    context.arcTo(x + w, y + h, x, y + h, radius);
    context.arcTo(x, y + h, x, y, radius);
    context.arcTo(x, y, x + w, y, radius);
    context.closePath();
  }

  function tileXY(col, row) {
    return { x: WELL.x + col * CELL, y: WELL.y + row * CELL };
  }

  function drawTile(letter, col, row, golden, glowing, alpha = 1, yOffset = 0) {
    const { x, y } = tileXY(col, row);
    context.save();
    context.globalAlpha = alpha;
    if (glowing) {
      context.shadowColor = PALETTE.wordGlow;
      context.shadowBlur = 18;
    } else if (golden) {
      context.shadowColor = PALETTE.golden;
      context.shadowBlur = 14;
    }
    const top = golden ? '#ffe98a' : glowing ? '#86efac' : '#8b6fe0';
    const bottom = golden ? '#f5b301' : glowing ? '#22c55e' : '#6d28d9';
    const gradient = context.createLinearGradient(x, y + yOffset, x, y + yOffset + WELL.tile);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    roundRect(x, y + yOffset, WELL.tile, WELL.tile, 9);
    context.fillStyle = gradient;
    context.fill();
    context.shadowBlur = 0;
    context.lineWidth = 2;
    context.strokeStyle = golden ? PALETTE.goldenEdge : glowing ? PALETTE.wordGlowEdge : PALETTE.tileEdge;
    context.stroke();
    if (golden) {
      text('★', x + WELL.tile - 5, y + yOffset + 13, 12, '#fff7cc', 'right', '700 ');
    }
    text(letter, x + WELL.tile / 2, y + yOffset + WELL.tile / 2 + 11, 26, PALETTE.tileText, 'center', '800 ');
    context.restore();
  }

  function drawWell(state) {
    // Backdrop image, dimmed over the backdrop colour, then the well board over it.
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.save();
    context.globalAlpha = 0.35;
    if (images.background.complete && images.background.naturalWidth > 0) {
      context.drawImage(images.background, 0, 0, FIELD.width, FIELD.height);
    }
    context.restore();

    // The well board and its grid.
    roundRect(WELL.x - 10, WELL.y - 10, WELL_W + 20, WELL_H + 20, 14);
    context.fillStyle = PALETTE.well;
    context.fill();
    context.lineWidth = state.danger ? 3 : 2;
    context.strokeStyle = state.danger ? PALETTE.danger : PALETTE.wellEdge;
    context.stroke();
    context.fillStyle = PALETTE.grid;
    for (let row = 0; row < WELL.rows; row += 1) {
      for (let col = 0; col < WELL.cols; col += 1) {
        const { x, y } = tileXY(col, row);
        context.fillRect(x + 1, y + 1, WELL.tile - 2, WELL.tile - 2);
      }
    }

    // Landed tiles; the ones in a clearing word glow.
    const glowing = new Set();
    if (state.clear) {
      for (const word of state.clear.words) {
        for (let i = 0; i < word.length; i += 1) glowing.add(`${word.row}:${word.start + i}`);
      }
    }
    for (let row = 0; row < WELL.rows; row += 1) {
      for (let col = 0; col < WELL.cols; col += 1) {
        const cell = state.cells[row][col];
        if (!cell) continue;
        const isGlowing = glowing.has(`${row}:${col}`);
        const fade = state.clear ? Math.max(0.25, state.clear.timer / 0.65) : 1;
        drawTile(cell.letter, col, row, cell.golden, isGlowing, isGlowing ? fade : 1);
      }
    }

    // Ghost preview: where the falling tile will land.
    if (state.tile && !state.clear) {
      let row = Math.floor(state.tile.row);
      while (row + 1 < WELL.rows && state.cells[row + 1][state.tile.col] === null) row += 1;
      if (row !== Math.floor(state.tile.row)) {
        const { x, y } = tileXY(state.tile.col, row);
        context.save();
        context.setLineDash([5, 5]);
        context.lineWidth = 2;
        context.strokeStyle = PALETTE.muted;
        context.globalAlpha = 0.6;
        roundRect(x + 2, y + 2, WELL.tile - 4, WELL.tile - 4, 8);
        context.stroke();
        context.restore();
      }
      // The falling tile itself, sliding smoothly between rows.
      const { x } = tileXY(state.tile.col, 0);
      const yFloat = WELL.y + (state.tile.row + state.tile.slide) * CELL;
      context.save();
      if (state.tile.golden) {
        context.shadowColor = PALETTE.golden;
        context.shadowBlur = 14;
      }
      const gradient = context.createLinearGradient(x, yFloat, x, yFloat + WELL.tile);
      gradient.addColorStop(0, state.tile.golden ? '#ffe98a' : '#8b6fe0');
      gradient.addColorStop(1, state.tile.golden ? '#f5b301' : '#6d28d9');
      roundRect(x, yFloat, WELL.tile, WELL.tile, 9);
      context.fillStyle = gradient;
      context.fill();
      context.shadowBlur = 0;
      context.lineWidth = 2;
      context.strokeStyle = state.tile.golden ? PALETTE.goldenEdge : PALETTE.tileEdge;
      context.stroke();
      if (state.tile.golden) text('★', x + WELL.tile - 5, yFloat + 13, 12, '#fff7cc', 'right', '700 ');
      text(state.tile.letter, x + WELL.tile / 2, yFloat + WELL.tile / 2 + 11, 26, PALETTE.tileText, 'center', '800 ');
      context.restore();
    }

    // Particles from a word clear.
    if (state.particles) {
      for (const p of state.particles) {
        context.save();
        context.globalAlpha = Math.max(0, p.life);
        context.fillStyle = p.color;
        context.fillRect(p.x, p.y, p.size, p.size);
        context.restore();
      }
    }

    // Floating score texts.
    if (state.floats) {
      for (const f of state.floats) {
        context.save();
        context.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
        text(f.text, f.x, f.y, 26, f.color, 'center', '800 ');
        context.restore();
      }
    }
  }

  function drawHud(state, best) {
    let y = WELL.y + 8;
    text('WORDFALL', HUD_X, y + 26, 34, PALETTE.text, 'left', '800 ');
    y += 56;
    text('SCORE', HUD_X, y, 15, PALETTE.muted, 'left', '700 ');
    text(String(state.score), HUD_X, y + 40, 44, PALETTE.accent, 'left', '800 ');
    y += 62;
    // Last three words found, most recent first, right under the score.
    text(state.recentWords.length > 0 ? state.recentWords.join('  ·  ') : '—', HUD_X, y, 17, state.recentWords.length > 0 ? PALETTE.wordGlow : PALETTE.muted, 'left', '700 ');
    y += 28;
    text(`LEVEL ${state.level}`, HUD_X, y, 22, PALETTE.text, 'left', '700 ');
    text(`words to next level: ${Math.max(0, 4 - (state.wordsFound % 4))}`, HUD_X + 130, y, 15, PALETTE.muted, 'left');
    y += 34;
    text('LIVES', HUD_X, y, 15, PALETTE.muted, 'left', '700 ');
    for (let i = 0; i < LIVES; i += 1) {
      text(i < state.lives ? '♥' : '♡', HUD_X + 70 + i * 30, y + 2, 22, i < state.lives ? '#f87171' : PALETTE.muted, 'left');
    }
    y += 44;
    // Next tiles.
    text('NEXT', HUD_X, y, 15, PALETTE.muted, 'left', '700 ');
    y += 12;
    state.next.forEach((nextTile, i) => {
      const x = HUD_X + i * 58;
      const size = i === 0 ? 48 : 40;
      const yy = y + (i === 0 ? 0 : 4);
      context.save();
      if (nextTile.golden) {
        context.shadowColor = PALETTE.golden;
        context.shadowBlur = 12;
      }
      const gradient = context.createLinearGradient(x, yy, x, yy + size);
      gradient.addColorStop(0, nextTile.golden ? '#ffe98a' : '#8b6fe0');
      gradient.addColorStop(1, nextTile.golden ? '#f5b301' : '#6d28d9');
      roundRect(x, yy, size, size, 9);
      context.fillStyle = gradient;
      context.fill();
      context.shadowBlur = 0;
      context.lineWidth = 2;
      context.strokeStyle = nextTile.golden ? PALETTE.goldenEdge : PALETTE.tileEdge;
      context.stroke();
      text(nextTile.letter, x + size / 2, yy + size / 2 + 10, i === 0 ? 26 : 22, PALETTE.tileText, 'center', '800 ');
      context.restore();
    });
    y += 78;
    // Last word found.
    text('LAST WORD', HUD_X, y, 15, PALETTE.muted, 'left', '700 ');
    text(state.lastWord ? `${state.lastWord}  +${state.lastPoints}` : '—', HUD_X, y + 30, 26, state.lastWord ? PALETTE.wordGlow : PALETTE.muted, 'left', '800 ');
    y += 52;
    text(`WORDS FOUND  ${state.wordsFound}`, HUD_X, y, 18, PALETTE.text, 'left', '700 ');
    y += 30;
    text(`BEST  ${best}`, HUD_X, y, 18, PALETTE.muted, 'left', '700 ');
    y += 44;
    // How to play, small, always on screen while playing.
    text('Clear a row-word to score. Golden ★ tiles double it.', HUD_X, y, 14, PALETTE.muted, 'left');
    text('W swaps with the next tile. SPACE drops now.', HUD_X, y + 20, 14, PALETTE.muted, 'left');
    if (state.muted) text('MUTED (M)', HUD_X, y + 44, 14, PALETTE.muted, 'left', '700 ');
  }

  function drawBanner(state) {
    // Both live in the free top margin, clear of the well and the HUD title.
    if (state.banner && state.banner.timer > 0) {
      const alpha = Math.min(1, state.banner.timer * 2);
      const scale = 1 + Math.max(0, state.banner.timer - 0.7) * 0.4;
      context.save();
      context.globalAlpha = alpha;
      context.translate(FIELD.width / 2, 56);
      context.scale(scale, scale);
      text(state.banner.text, 0, 0, 44, PALETTE.combo, 'center', '900 ');
      context.restore();
    }
    if (state.toast && state.toast.timer > 0) {
      context.save();
      context.globalAlpha = Math.min(1, state.toast.timer * 2);
      text(state.toast.text, WELL.x + WELL_W / 2, 56, 26, PALETTE.accent, 'center', '800 ');
      context.restore();
    }
  }

  function drawPanel(title, lines, prompt, promptColor = PALETTE.accent) {
    const width = 640;
    const height = 120 + lines.length * 32 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.save();
    context.fillStyle = 'rgba(10, 6, 20, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    roundRect(x, y, width, height, 18);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.text, 'center', '800 ');
    lines.forEach((line, i) => {
      text(line.text, FIELD.width / 2, y + 112 + i * 32, line.size ?? 20, line.color ?? PALETTE.text, 'center', line.weight ?? '');
    });
    if (prompt) text(prompt, FIELD.width / 2, y + height - 26, 20, promptColor, 'center', '700 ');
    context.restore();
  }

  function drawTitle(state, best) {
    if (images.title.complete && images.title.naturalWidth > 0) {
      context.drawImage(images.title, 0, 0, FIELD.width, FIELD.height);
    } else {
      context.fillStyle = PALETTE.backdrop;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    context.fillStyle = 'rgba(12, 8, 24, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Dark scrim behind the rules, twist and controls: the muted text must stay
    // readable over the bright waterfall art. Layout and wording are unchanged.
    // The block runs from the first rule line (baseline 200) to the last control
    // line (baseline 398); the scrim is measured from the real text widths.
    const scrimLines = [
      ...TITLE_LINES.map((line) => ({ line, size: 21, weight: '' })),
      { line: TWIST_LINE, size: 20, weight: '800 ' },
      ...CONTROL_LINES.map((line) => ({ line, size: 18, weight: '' })),
    ];
    let scrimWidth = 0;
    for (const entry of scrimLines) {
      context.font = `${entry.weight}${entry.size}px ${FONT}`;
      scrimWidth = Math.max(scrimWidth, context.measureText(entry.line).width);
    }
    roundRect(FIELD.width / 2 - scrimWidth / 2 - 24, 165, scrimWidth + 48, 241, 16);
    context.fillStyle = 'rgba(8, 4, 18, 0.62)';
    context.fill();
    // Mascot at the right, letters raining behind the panel.
    if (images.mascot.complete && images.mascot.naturalWidth > 0) {
      context.save();
      context.globalAlpha = 0.95;
      context.drawImage(images.mascot, FIELD.width - 330, FIELD.height - 330, 300, 300);
      context.restore();
    }
    text('WORDFALL', FIELD.width / 2, 118, 84, PALETTE.text, 'center', '900 ');
    text('letters rain down — spell words before the well fills up', FIELD.width / 2, 152, 22, PALETTE.accentSoft, 'center');
    let y = 200;
    for (const line of TITLE_LINES) {
      text(line, FIELD.width / 2, y, 21, PALETTE.text, 'center');
      y += 30;
    }
    y += 8;
    text(TWIST_LINE, FIELD.width / 2, y, 20, PALETTE.combo, 'center', '800 ');
    y += 44;
    for (const line of CONTROL_LINES) {
      text(line, FIELD.width / 2, y, 18, PALETTE.muted, 'center');
      y += 26;
    }
    y += 18;
    if (best > 0) text(`BEST SCORE  ${best}`, FIELD.width / 2, y, 20, PALETTE.accent, 'center', '700 ');
    // Blinking start prompt.
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink || state.shot) text(START_PROMPT, FIELD.width / 2, FIELD.height - 52, 24, PALETTE.accent, 'center', '800 ');
    text('a word game by OxSugX · no network, no install', FIELD.width / 2, FIELD.height - 22, 14, PALETTE.muted, 'center');
  }

  function drawOver(state, best) {
    drawWell(state);
    drawHud(state, best);
    const isBest = state.score > 0 && state.score >= best;
    drawPanel('GAME OVER', [
      { text: `Score  ${state.score}`, size: 34, color: PALETTE.accent, weight: '800 ' },
      { text: isBest ? '★ NEW BEST! ★' : `Best  ${best}`, size: 22, color: isBest ? PALETTE.combo : PALETTE.muted, weight: '700 ' },
      { text: `Words found  ${state.wordsFound}    ·    Level reached  ${state.level}`, size: 20 },
      { text: state.bestWord ? `Longest word  ${state.bestWord}` : '', size: 20, color: PALETTE.wordGlow },
    ], 'Press ENTER or click to play again');
  }

  function drawPaused() {
    drawPanel('PAUSED', [
      { text: 'Take a breath. The letters wait for you.', size: 20 },
    ], 'Press P to keep playing');
  }

  return {
    images,
    columnAtPoint,
    /** True once every art image has loaded or failed (screenshots wait on this). */
    imagesReady() {
      return Object.values(images).every((image) => image.complete);
    },
    draw(state, screen, best) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = PALETTE.backdrop;
      context.fillRect(0, 0, canvas.width, canvas.height);
      const shake = state.shake > 0 ? state.shake * 6 : 0;
      const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      context.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);
      if (screen === SCREEN_TITLE) {
        drawTitle(state, best);
      } else if (screen === SCREEN_OVER) {
        drawOver(state, best);
      } else {
        drawWell(state);
        drawHud(state, best);
        drawBanner(state);
        if (screen === SCREEN_PAUSED) drawPaused();
      }
    },
  };
}
