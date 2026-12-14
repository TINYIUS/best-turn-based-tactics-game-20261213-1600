// Painting the battlefield: terrain tiles with hand-drawn detail, distinct
// unit silhouettes per class, movement / range / danger overlays that never
// hide the board, and the particle layer for strikes, fire and healing.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE } from './config.js';
import { tileHash } from './rng.js';
import { key, terrainChar } from './rules.js';

export const tileCenter = (x, y) => ({
  x: BOARD_X + x * TILE + TILE / 2,
  y: BOARD_Y + y * TILE + TILE / 2,
});

const TEAM = {
  player: { main: '#1f8a8c', dark: '#0f4c50', trim: '#f2c14e', cloth: '#2aa7a0' },
  enemy: { main: '#a83232', dark: '#571d22', trim: '#e8dcc3', cloth: '#7c2d34' },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackdrop(ctx, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#1b2436');
  grad.addColorStop(0.55, '#141b28');
  grad.addColorStop(1, '#0e131e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  // Distant ember motes drifting over the vale.
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const hx = tileHash(i, 7, 3), hy = tileHash(i, 13, 5);
    const x = (hx * 1280 + g.time * (6 + hx * 10)) % 1280;
    const y = hy * 720 + Math.sin(g.time * 0.7 + i) * 8;
    ctx.globalAlpha = 0.12 + hx * 0.25;
    ctx.fillStyle = i % 3 ? '#f2a541' : '#ffd98a';
    ctx.beginPath(); ctx.arc(x, y, 1 + hx * 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawTile(ctx, g, x, y) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const ch = terrainChar(g, x, y);
  const v = tileHash(x, y, 1);
  let base;
  if (ch === '~') base = ['#245a7d', '#2a658c', '#1f5173'][Math.floor(v * 3)];
  else if (ch === 'F') base = ['#2e5d3a', '#356843', '#2a5434'][Math.floor(v * 3)];
  else if (ch === 'H') base = ['#8a7a4e', '#948354', '#7e6f47'][Math.floor(v * 3)];
  else if (ch === 'R') base = ['#6d6a5e', '#767264', '#625f54'][Math.floor(v * 3)];
  else base = (x + y) % 2 ? '#4a7a44' : '#527f49';
  if (ch === '.' && v > 0.72) base = '#5c8a4e';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  // Painted light: warm dusk from the top-left, shade pooling bottom-right,
  // so the flat grid reads as a lit field instead of a checkerboard.
  const lg = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
  lg.addColorStop(0, 'rgba(255,214,150,0.13)');
  lg.addColorStop(0.5, 'rgba(255,255,255,0)');
  lg.addColorStop(1, 'rgba(8,18,10,0.20)');
  ctx.fillStyle = lg;
  ctx.fillRect(px, py, TILE, TILE);
  if (ch === '.' || ch === 'B') {
    // Grass tufts and worn dirt, placed by hash so tiles never repeat.
    ctx.strokeStyle = 'rgba(24,58,28,0.55)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const gx = px + 7 + tileHash(x, y, 110 + i) * (TILE - 14);
      const gy = py + 12 + tileHash(x, y, 130 + i) * (TILE - 18);
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 2.5, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 4.5, gy - 7);
      ctx.stroke();
    }
    if (v > 0.55) {
      ctx.fillStyle = 'rgba(122,96,58,0.20)';
      ctx.beginPath();
      ctx.ellipse(px + 18 + v * 34, py + 46 - v * 16, 15, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Painted speckle so no two tiles match.
  for (let i = 0; i < 7; i++) {
    const sx = px + 6 + tileHash(x, y, 10 + i) * (TILE - 12);
    const sy = py + 6 + tileHash(x, y, 30 + i) * (TILE - 12);
    ctx.fillStyle = ch === '~' ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)';
    ctx.beginPath(); ctx.arc(sx, sy, 1.4 + tileHash(x, y, 50 + i) * 2, 0, Math.PI * 2); ctx.fill();
  }
  if (ch === 'F') drawPines(ctx, px, py, x, y);
  else if (ch === 'H') drawHill(ctx, px, py);
  else if (ch === 'R') drawRuins(ctx, px, py, x, y);
  else if (ch === '~') drawRiver(ctx, g, px, py, x, y);
  else if (ch === 'B') drawBeacon(ctx, g, px, py);
  else if (v > 0.8) drawFlowers(ctx, px, py, x, y);
  ctx.strokeStyle = 'rgba(10,16,12,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawPines(ctx, px, py, x, y) {
  ctx.fillStyle = 'rgba(6,24,12,0.35)';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 60, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(46,107,56,0.8)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(px + 10 + tileHash(x, y, 150 + i) * 52, py + 52 + tileHash(x, y, 170 + i) * 14, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const trees = [[18, 52, 42], [48, 58, 52], [34, 38, 34]];
  for (const [ox, oy, h] of trees) {
    const sway = Math.sin(tileHash(x, y, ox) * 6) * 1.5;
    ctx.fillStyle = '#4a3521';
    ctx.fillRect(px + ox - 2, py + oy - 4, 4, 8);
    for (let i = 0; i < 3; i++) {
      const w = h * (0.62 - i * 0.15);
      const top = py + oy - h + i * (h * 0.26);
      ctx.fillStyle = ['#1a3d24', '#256b38', '#35904c'][i];
      ctx.beginPath();
      ctx.moveTo(px + ox - w / 2, top + h * 0.34);
      ctx.lineTo(px + ox + sway, top);
      ctx.lineTo(px + ox + w / 2, top + h * 0.34);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawHill(ctx, px, py) {
  ctx.fillStyle = 'rgba(255,240,200,0.16)';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 46, 30, 18, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(60,48,24,0.55)'; ctx.lineWidth = 2;
  for (const r of [24, 16]) {
    ctx.beginPath(); ctx.ellipse(px + 36, py + 50, r, r * 0.55, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  }
  ctx.fillStyle = '#5d4c2c';
  ctx.beginPath();
  ctx.moveTo(px + 18, py + 54); ctx.lineTo(px + 28, py + 40); ctx.lineTo(px + 38, py + 54); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(px + 24.5, py + 45); ctx.lineTo(px + 28, py + 40); ctx.lineTo(px + 31.5, py + 45); ctx.closePath(); ctx.fill();
}

function drawRuins(ctx, px, py, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(px + 8, py + 52, 56, 10);
  const cols = [[14, 26], [34, 16], [52, 34]];
  for (const [ox, h] of cols) {
    ctx.fillStyle = '#9a9584';
    ctx.fillRect(px + ox, py + 56 - h, 10, h);
    ctx.fillStyle = '#b3ae9c';
    ctx.fillRect(px + ox - 2, py + 52 - h, 14, 5);
    ctx.strokeStyle = 'rgba(40,38,30,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px + ox + 5, py + 56 - h); ctx.lineTo(px + ox + 5, py + 56); ctx.stroke();
  }
  ctx.fillStyle = '#8b8674';
  ctx.save();
  ctx.translate(px + 36 + tileHash(x, y, 9) * 8, py + 62);
  ctx.rotate(0.4);
  ctx.fillRect(-12, -4, 24, 8);
  ctx.restore();
}

function drawRiver(ctx, g, px, py, x, y) {
  ctx.strokeStyle = 'rgba(190,230,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const yy = py + 16 + i * 20;
    const off = Math.sin(g.time * 1.6 + x * 1.3 + y + i * 2) * 4;
    ctx.beginPath();
    ctx.moveTo(px + 8 + off, yy);
    ctx.quadraticCurveTo(px + 24 + off, yy - 5, px + 40 + off, yy);
    ctx.quadraticCurveTo(px + 54 + off, yy + 5, px + 64 + off, yy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(px, py, 3, TILE);
  ctx.fillRect(px + TILE - 3, py, 3, TILE);
  // Sun glints travelling downstream.
  for (let i = 0; i < 4; i++) {
    const gy = py + ((tileHash(x, y, 190 + i) * TILE + g.time * 22) % TILE);
    ctx.fillStyle = 'rgba(255,240,200,0.55)';
    ctx.beginPath();
    ctx.ellipse(px + 14 + tileHash(x, y, 210 + i) * 44, gy, 5, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBeacon(ctx, g, px, py) {
  // A slow pulse of light so the objective tile is findable at a glance.
  const pulse = 0.5 + Math.sin(g.time * 2.4) * 0.5;
  const beam = ctx.createRadialGradient(px + 36, py + 30, 4, px + 36, py + 30, 46);
  beam.addColorStop(0, `rgba(255,217,110,${0.34 + pulse * 0.16})`);
  beam.addColorStop(1, 'rgba(255,217,110,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(px - 8, py - 14, TILE + 16, TILE + 22);
  ctx.strokeStyle = '#cbbd93'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(px + 36, py + 52, 24, 10, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(242,193,78,0.5)';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 52, 30, 13, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(px + 34, py + 8, 4, 46);
  const wave = Math.sin(g.time * 3) * 3;
  ctx.fillStyle = g.beaconClaimed ? '#1f8a8c' : '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(px + 38, py + 9);
  ctx.quadraticCurveTo(px + 52, py + 12 + wave, px + 64, py + 10 + wave);
  ctx.quadraticCurveTo(px + 52, py + 20 + wave, px + 38, py + 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a4d12';
  ctx.beginPath(); ctx.arc(px + 47, py + 16 + wave * 0.5, 3.4, 0, Math.PI * 2); ctx.fill();
}

function drawFlowers(ctx, px, py, x, y) {
  const cols = ['#f2c14e', '#e88bb0', '#f5f0dc'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = cols[i % 3];
    ctx.beginPath();
    ctx.arc(px + 10 + tileHash(x, y, 70 + i) * 52, py + 12 + tileHash(x, y, 90 + i) * 48, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawOverlays(ctx, g, ui) {
  const tile = (x, y, fill, stroke) => {
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2.5; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6); }
  };
  if (ui.reachable) {
    const pulse = 0.5 + Math.sin(g.time * 4) * 0.5;
    for (const node of ui.reachable.values()) {
      if (node.cost === 0) continue;
      tile(node.x, node.y, `rgba(45,150,255,${0.40 + pulse * 0.10})`, 'rgba(160,225,255,0.55)');
      const c = tileCenter(node.x, node.y);
      ctx.fillStyle = 'rgba(235,250,255,0.95)';
      ctx.beginPath(); ctx.arc(c.x, c.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(20,90,180,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
    }
  }
  if (ui.danger) {
    for (const k of ui.danger) {
      const [x, y] = k.split(',').map(Number);
      tile(x, y, 'rgba(220,60,50,0.16)');
      // Diagonal hatch: danger reads even over green, and in a still shot.
      const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
      ctx.save();
      ctx.beginPath(); ctx.rect(px + 2, py + 2, TILE - 4, TILE - 4); ctx.clip();
      ctx.strokeStyle = 'rgba(255,80,60,0.24)'; ctx.lineWidth = 3;
      for (let d = -TILE; d < TILE; d += 18) {
        ctx.beginPath(); ctx.moveTo(px + d, py + TILE); ctx.lineTo(px + d + TILE, py); ctx.stroke();
      }
      ctx.restore();
    }
  }
  if (ui.attackTiles) {
    for (const t of ui.attackTiles) tile(t.x, t.y, 'rgba(255,70,50,0.16)', 'rgba(255,90,70,0.75)');
  }
  if (ui.specialTiles) {
    for (const t of ui.specialTiles) tile(t.x, t.y, 'rgba(190,110,255,0.20)', 'rgba(205,140,255,0.9)');
  }
  if (ui.pathPreview && ui.pathPreview.length > 1) {
    // Thick gold route with an arrowhead: the plan, not just the tiles.
    const pts = ui.pathPreview.map((p) => tileCenter(p.x, p.y));
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(90,58,8,0.85)'; ctx.lineWidth = 8;
    ctx.beginPath();
    pts.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
    ctx.stroke();
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 4.5;
    ctx.setLineDash([1, 9]);
    ctx.beginPath();
    pts.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
    ctx.stroke(); ctx.setLineDash([]);
    const last = pts[pts.length - 1], prev = pts[pts.length - 2];
    const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(last.x + Math.cos(ang) * 13, last.y + Math.sin(ang) * 13);
    ctx.lineTo(last.x + Math.cos(ang + 2.5) * 11, last.y + Math.sin(ang + 2.5) * 11);
    ctx.lineTo(last.x + Math.cos(ang - 2.5) * 11, last.y + Math.sin(ang - 2.5) * 11);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,8,0.9)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  if (ui.hover) tile(ui.hover.x, ui.hover.y, null, 'rgba(255,255,255,0.95)');
  if (ui.cursor && ui.showCursor) {
    const px = BOARD_X + ui.cursor.x * TILE, py = BOARD_Y + ui.cursor.y * TILE;
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
    const L = 14;
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 3, cy + dy * L); ctx.lineTo(cx + dx * 3, cy + dy * 3); ctx.lineTo(cx + dx * L, cy + dy * 3);
      ctx.stroke();
    }
  }
}

// --- Unit silhouettes ------------------------------------------------------
// Each class reads at a glance: shield, bow, pointed hat, halo, horse,
// horns, sling, bent hat, wolf, caped captain. Drawn around (cx, cy) with
// the feet near cy + 20*s.
export function drawUnitFigure(ctx, cls, side, cx, cy, s = 1, time = 0) {
  const t = TEAM[side];
  const bob = Math.sin(time * 2.4 + cx * 0.05) * 1.2 * s;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(s, s);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(12,14,20,0.75)';
  const skin = side === 'player' ? '#e8b98a' : '#c9a37e';
  const body = (w, h, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 20); ctx.lineTo(-w / 2 + 3, -h); ctx.lineTo(w / 2 - 3, -h); ctx.lineTo(w / 2, 20);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  };
  const head = (y = -16, r = 7.5) => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  };
  const eyes = (y = -16) => {
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath(); ctx.arc(-2.6, y, 1.1, 0, Math.PI * 2); ctx.arc(2.6, y, 1.1, 0, Math.PI * 2); ctx.fill();
  };

  switch (cls) {
    case 'knight': case 'captain': {
      if (cls === 'captain') {
        ctx.fillStyle = '#3a1420';
        ctx.beginPath(); ctx.moveTo(-14, 20); ctx.lineTo(-10, -14); ctx.lineTo(10, -14); ctx.lineTo(15, 20); ctx.closePath(); ctx.fill();
      }
      body(24, 6, t.main);
      ctx.fillStyle = t.trim; ctx.fillRect(-12, 2, 24, 4);
      head(-14, 8);
      // Helm with plume (knight) or horns (captain).
      ctx.fillStyle = cls === 'captain' ? '#2c2c34' : '#c8ccd4';
      ctx.beginPath(); ctx.arc(0, -15, 8.5, Math.PI, 0); ctx.fill(); ctx.stroke();
      if (cls === 'knight') {
        ctx.fillStyle = t.trim;
        ctx.beginPath(); ctx.moveTo(-2, -23); ctx.quadraticCurveTo(8, -30, 12, -20); ctx.quadraticCurveTo(4, -20, 0, -18); ctx.closePath(); ctx.fill();
      } else {
        ctx.strokeStyle = '#e8dcc3'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-8, -18); ctx.quadraticCurveTo(-16, -22, -15, -28); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(8, -18); ctx.quadraticCurveTo(16, -22, 15, -28); ctx.stroke();
        ctx.strokeStyle = 'rgba(12,14,20,0.75)'; ctx.lineWidth = 2;
      }
      eyes(-13);
      // Shield front and centre.
      ctx.fillStyle = t.dark;
      ctx.beginPath();
      ctx.moveTo(-11, -4); ctx.lineTo(3, -4); ctx.lineTo(3, 8); ctx.quadraticCurveTo(-4, 18, -11, 8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = t.trim;
      ctx.beginPath(); ctx.arc(-4, 4, 3.4, 0, Math.PI * 2); ctx.fill();
      // Sword raised at the side.
      ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(19, -14); ctx.stroke();
      ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(14, 8); ctx.stroke();
      break;
    }
    case 'archer': case 'slinger': {
      body(20, 4, side === 'player' ? '#3d6b35' : '#5c4a33');
      ctx.fillStyle = side === 'player' ? '#2c5227' : '#463823';
      ctx.beginPath(); ctx.arc(0, -13, 10.5, Math.PI * 0.9, Math.PI * 2.1); ctx.lineTo(8, -4); ctx.lineTo(-8, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
      head(-13, 7);
      ctx.fillStyle = side === 'player' ? '#6d4a26' : '#2c2018';
      ctx.beginPath(); ctx.arc(0, -16.5, 7, Math.PI, 0); ctx.fill();
      eyes(-12);
      if (cls === 'archer') {
        ctx.strokeStyle = '#7a4d22'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(13, -2, 15, -1.25, 1.25); ctx.stroke();
        ctx.strokeStyle = 'rgba(240,240,230,0.9)'; ctx.lineWidth = 1.2;
        const bx = 13 + Math.cos(1.25) * 15, by = Math.sin(1.25) * 15;
        ctx.beginPath(); ctx.moveTo(bx, -2 - by); ctx.lineTo(bx, -2 + by); ctx.stroke();
        ctx.strokeStyle = '#c9a35f'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(24, -2); ctx.stroke();
      } else {
        ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(8, -6); ctx.quadraticCurveTo(20, -18, 24, -8); ctx.stroke();
        ctx.fillStyle = '#9a9584';
        ctx.beginPath(); ctx.arc(24, -7, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#6d5636'; ctx.fillRect(-13, -2, 8, 12); ctx.strokeRect(-13, -2, 8, 12);
      }
      break;
    }
    case 'mage': case 'hexer': {
      body(22, 2, cls === 'mage' ? '#7a3d8f' : '#33304d');
      ctx.fillStyle = cls === 'mage' ? '#f2a541' : '#7ee0a3';
      ctx.beginPath(); ctx.arc(0, 8, 3, 0, Math.PI * 2); ctx.fill();
      head(-13);
      ctx.fillStyle = cls === 'mage' ? '#5c2b70' : '#232138';
      ctx.beginPath();
      if (cls === 'mage') { ctx.moveTo(-11, -16); ctx.lineTo(2, -38); ctx.lineTo(11, -16); }
      else { ctx.moveTo(-11, -16); ctx.quadraticCurveTo(-4, -36, 10, -34); ctx.quadraticCurveTo(2, -26, 11, -16); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillRect(-13, -18, 26, 4); ctx.strokeRect(-13, -18, 26, 4);
      eyes(-12);
      ctx.strokeStyle = '#6d4a26'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(13, 18); ctx.lineTo(16, -20); ctx.stroke();
      const glow = 0.75 + Math.sin(time * 4 + cx) * 0.25;
      ctx.fillStyle = cls === 'mage' ? `rgba(255,150,50,${glow})` : `rgba(110,255,170,${glow})`;
      ctx.beginPath(); ctx.arc(16, -24, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(14.5, -26, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'mender': {
      body(22, 2, '#e8e2d0');
      ctx.fillStyle = t.main; ctx.fillRect(-11, -2, 22, 5);
      head(-14);
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(0, -26, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
      eyes(-13);
      ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(13, 18); ctx.lineTo(13, -16); ctx.stroke();
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(13, -22); ctx.lineTo(13, -10); ctx.moveTo(7, -16); ctx.lineTo(19, -16); ctx.stroke();
      break;
    }
    case 'rider': {
      // Horse.
      ctx.fillStyle = side === 'player' ? '#8a5a34' : '#4c3a30';
      ctx.beginPath(); ctx.ellipse(0, 8, 19, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(12, 4); ctx.lineTo(22, -8); ctx.lineTo(29, -5); ctx.lineTo(24, 3); ctx.lineTo(16, 10);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a2818';
      ctx.beginPath(); ctx.moveTo(13, 2); ctx.quadraticCurveTo(18, -12, 24, -9); ctx.quadraticCurveTo(18, -2, 17, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a2818'; ctx.lineWidth = 3;
      for (const lx of [-13, -6, 8, 15]) {
        ctx.beginPath(); ctx.moveTo(lx, 14); ctx.lineTo(lx + (lx < 0 ? -2 : 2), 24); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-18, 4); ctx.quadraticCurveTo(-26, 10, -24, 20); ctx.stroke();
      ctx.fillStyle = '#1c1c22';
      ctx.beginPath(); ctx.arc(24, -5, 1.4, 0, Math.PI * 2); ctx.fill();
      // Rider with lance and pennant.
      ctx.fillStyle = t.main;
      ctx.beginPath(); ctx.moveTo(-7, 2); ctx.lineTo(-5, -12); ctx.lineTo(5, -12); ctx.lineTo(7, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      head(-18, 6.5);
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.arc(0, -19, 7, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#a87c3f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-16, -20); ctx.lineTo(26, -8); ctx.stroke();
      ctx.fillStyle = t.trim;
      ctx.beginPath(); ctx.moveTo(18, -11); ctx.lineTo(28, -9); ctx.lineTo(19, -5); ctx.closePath(); ctx.fill();
      break;
    }
    case 'brute': {
      body(30, 8, '#5c4632');
      ctx.fillStyle = '#7a5c3d';
      ctx.beginPath(); ctx.ellipse(-16, -4, 7, 10, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(16, -4, 7, 10, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      head(-15, 9);
      ctx.strokeStyle = '#e8dcc3'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-8, -20); ctx.quadraticCurveTo(-17, -24, -16, -31); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -20); ctx.quadraticCurveTo(17, -24, 16, -31); ctx.stroke();
      ctx.strokeStyle = 'rgba(12,14,20,0.75)'; ctx.lineWidth = 2;
      ctx.fillStyle = '#2c2018';
      ctx.fillRect(-6, -9, 12, 5);
      eyes(-16);
      ctx.strokeStyle = '#6d4a26'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(15, 8); ctx.lineTo(24, -12); ctx.stroke();
      ctx.fillStyle = '#4c4c55';
      ctx.save(); ctx.translate(25, -16); ctx.rotate(0.5); ctx.fillRect(-8, -6, 16, 12); ctx.strokeRect(-8, -6, 16, 12); ctx.restore();
      break;
    }
    case 'wolf': {
      ctx.fillStyle = '#3d3d47';
      ctx.beginPath(); ctx.ellipse(-2, 8, 19, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, 2); ctx.lineTo(20, -6); ctx.lineTo(30, -2); ctx.lineTo(29, 4); ctx.lineTo(18, 8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2e2e37';
      ctx.beginPath(); ctx.moveTo(14, -4); ctx.lineTo(16, -13); ctx.lineTo(20, -5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(20, -5); ctx.lineTo(24, -12); ctx.lineTo(26, -4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2e2e37'; ctx.lineWidth = 3.4;
      for (const lx of [-14, -7, 6, 13]) {
        ctx.beginPath(); ctx.moveTo(lx, 14); ctx.lineTo(lx, 24); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-19, 4); ctx.quadraticCurveTo(-29, 0, -30, -8); ctx.stroke();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(23, -2, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8e2d0';
      ctx.beginPath(); ctx.moveTo(27, 3); ctx.lineTo(29, 7); ctx.lineTo(25, 4); ctx.closePath(); ctx.fill();
      break;
    }
    default: {
      body(22, 4, t.main);
      head(-14); eyes(-13);
    }
  }
  ctx.restore();
}

export function drawUnit(ctx, g, unit, ui) {
  const c = tileCenter(unit.px, unit.py);
  const cx = c.x + unit.lungeX, cy = c.y + unit.lungeY;
  // Team disc and shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 24, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
  const t = TEAM[unit.side];
  ctx.fillStyle = t.dark;
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 23, 21, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = t.trim; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 23, 21, 7.5, 0, 0, Math.PI * 2); ctx.stroke();

  if (ui.activeId === unit.id) {
    const pulse = 1 + Math.sin(g.time * 5) * 0.06;
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 23, 27 * pulse, 10 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    const ay = c.y - 52 + Math.sin(g.time * 5) * 3;
    ctx.beginPath(); ctx.moveTo(c.x - 7, ay); ctx.lineTo(c.x + 7, ay); ctx.lineTo(c.x, ay + 9); ctx.closePath(); ctx.fill();
  }
  if (ui.forecastTargetId === unit.id) {
    const pr = 31 + Math.sin(g.time * 6) * 2.5;
    ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(c.x, c.y, pr, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c.x - 38, c.y); ctx.lineTo(c.x - 26, c.y);
    ctx.moveTo(c.x + 26, c.y); ctx.lineTo(c.x + 38, c.y);
    ctx.moveTo(c.x, c.y - 38); ctx.lineTo(c.x, c.y - 26);
    ctx.moveTo(c.x, c.y + 26); ctx.lineTo(c.x, c.y + 38);
    ctx.stroke();
  }

  drawUnitFigure(ctx, unit.cls, unit.side, cx, cy - 2, 1.14, g.time + unit.id);

  // Sword badge: this foe can be struck this activation (now or after moving).
  if (ui.strikeTargets && ui.strikeTargets.has(unit.id) && ui.forecastTargetId !== unit.id) {
    const bobY = Math.sin(g.time * 5 + unit.id) * 2.5;
    ctx.fillStyle = '#c62f22';
    ctx.beginPath(); ctx.arc(c.x + 25, c.y - 34 + bobY, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd9d2'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    const bx2 = c.x + 25, by2 = c.y - 34 + bobY;
    ctx.beginPath();
    ctx.moveTo(bx2 - 4.5, by2 - 4.5); ctx.lineTo(bx2 + 4.5, by2 + 4.5);
    ctx.moveTo(bx2 + 4.5, by2 - 4.5); ctx.lineTo(bx2 - 4.5, by2 + 4.5);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(bx2, by2, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  if (unit.flash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.75, unit.flash);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(cx, cy - 4, 20, 27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // HP bar with the number inside — readable even shrunk.
  const bw = 46, bx = c.x - bw / 2, by = c.y + 29;
  ctx.fillStyle = 'rgba(10,12,18,0.82)';
  roundRect(ctx, bx - 1.5, by - 1.5, bw + 3, 12, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  // Team-coloured HP: your banner teal-green, the ash host red-orange —
  // friend and foe separate at thumbnail size, not only by silhouette.
  ctx.fillStyle = unit.side === 'player'
    ? (frac > 0.25 ? '#3fd68f' : '#f2c14e')
    : (frac > 0.25 ? '#ff6b4a' : '#ff3b30');
  if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 9, 3); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 1; i < 4; i++) ctx.fillRect(bx + (bw * i) / 4, by + 1, 1, 7);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, c.x, by + 5);

  // Status pips: burn, guard, slow.
  let pipX = c.x - 24;
  const pip = (color, glyph) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(pipX, c.y - 30, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText(glyph, pipX, c.y - 29.5);
    pipX += 18;
  };
  if (unit.burn > 0) pip('#e86a2a', '♨');
  if (unit.guard > 0) pip('#3d7ab8', '⛨');
  if (unit.slow > 0) pip('#5b8dd9', '◔');
}

export function drawBoard(ctx, g, ui) {
  // Frame.
  ctx.save();
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake * 8, (Math.random() - 0.5) * g.shake * 8);
  }
  ctx.fillStyle = '#0c1018';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.fill();
  ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 2.5;
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, g, x, y);
  drawOverlays(ctx, g, ui);
  const sorted = [...g.units].filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, g, u, ui);
  drawEffects(ctx, g);
  // Dusk vignette over the field: edges fall away, the fight stays lit.
  const vg = ctx.createRadialGradient(422, 384, 300, 422, 384, 560);
  vg.addColorStop(0, 'rgba(20,16,40,0)');
  vg.addColorStop(1, 'rgba(16,12,34,0.30)');
  ctx.fillStyle = vg;
  ctx.fillRect(BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE);
  ctx.restore();
}

export function drawEffects(ctx, g) {
  for (const p of g.projectiles) {
    const x = p.x0 + (p.x1 - p.x0) * p.t;
    const y = p.y0 + (p.y1 - p.y0) * p.t - Math.sin(p.t * Math.PI) * p.arc;
    ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - (p.x1 - p.x0) * 0.06, y - (p.y1 - p.y0) * 0.06 + Math.cos(p.t * Math.PI) * 4);
    ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x, y, p.r || 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const e of g.effects) {
    const a = 1 - e.t / e.life;
    if (e.kind === 'ring') {
      ctx.strokeStyle = e.color; ctx.globalAlpha = a; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(e.x, e.y, 8 + (e.t / e.life) * e.r, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (e.kind === 'spark') {
      ctx.globalAlpha = a; ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (e.kind === 'slash') {
      ctx.save();
      ctx.translate(e.x, e.y); ctx.rotate(e.angle);
      ctx.globalAlpha = a; ctx.strokeStyle = e.color; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, 26, -0.9 + e.t * 3, 0.4 + e.t * 3); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
    }
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of g.floaters) {
    const a = 1 - f.t / f.life;
    ctx.save();
    ctx.globalAlpha = Math.min(1, a * 1.6);
    const pop = 1 + Math.max(0, 0.45 - f.t * 2.2);
    ctx.font = `900 ${Math.round((f.size || 24) * pop)}px system-ui, sans-serif`;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,10,16,0.9)';
    ctx.strokeText(f.text, f.x, f.y - f.t * 44);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - f.t * 44);
    ctx.restore();
  }
}

export { roundRect, key };
