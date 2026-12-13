// Mouse and keyboard, translated into game intentions. The canvas is a
// fixed 1280×720 stage scaled by CSS, so every event is mapped back into
// stage coordinates before hit-testing tiles and buttons.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, VIEW_H, VIEW_W } from './config.js';

export function stagePoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW_W / rect.width),
    y: (event.clientY - rect.top) * (VIEW_H / rect.height),
  };
}

export function tileAtPoint(p) {
  const x = Math.floor((p.x - BOARD_X) / TILE);
  const y = Math.floor((p.y - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function attachInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (event) => {
    const p = stagePoint(canvas, event);
    handlers.onHover(tileAtPoint(p), p);
  });
  canvas.addEventListener('mouseleave', () => handlers.onHover(null, null));
  canvas.addEventListener('click', (event) => {
    const p = stagePoint(canvas, event);
    const button = handlers.getButtons().find(
      (b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h,
    );
    if (button) {
      if (!button.disabled) handlers.onButton(button.id);
      return;
    }
    const tile = tileAtPoint(p);
    if (tile) handlers.onTileClick(tile.x, tile.y);
  });
  window.addEventListener('keydown', (event) => {
    const k = event.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) event.preventDefault();
    handlers.onKey(k);
  });
}
