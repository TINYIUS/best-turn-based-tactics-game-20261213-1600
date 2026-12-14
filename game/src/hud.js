// The heads-up display: turn-order strip, unit card, damage forecast with
// its reasoning, action buttons, battle log, and the title / help / end
// screens. Buttons are laid out here and handed back for hit-testing, so
// what you see is exactly what you can click.

import { CHAPTERS, CLASSES, DIFFICULTIES, TERRAIN } from './config.js';
import { activeUnit, aliveSide, chapterDef, unitById } from './state.js';
import { specialTargeting, terrainAt } from './rules.js';
import { drawUnitFigure, roundRect } from './render.js';

const PANEL_X = 844;
const PANEL_W = 408;
const INK = '#eef1f6';
const DIM = '#a9b4c6';
const GOLD = '#f2c14e';

function panel(ctx, x, y, w, h, fill = 'rgba(22,29,43,0.94)') {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(138,106,47,0.65)'; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

function text(ctx, str, x, y, size = 15, color = INK, weight = 600, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size = 14, color = DIM, lineH = 19, weight = 500) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    const trial = line ? line + ' ' + w : w;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, size, color, weight);
      yy += lineH; line = w;
    } else line = trial;
  }
  if (line) { text(ctx, line, x, yy, size, color, weight); yy += lineH; }
  return yy;
}

export function drawButton(ctx, b, hovered) {
  const fill = b.disabled ? 'rgba(50,58,74,0.9)'
    : b.primary ? (hovered ? '#c98f1f' : '#a87c1e')
    : b.active ? '#1f6f72'
    : hovered ? '#33415c' : '#26324a';
  ctx.fillStyle = fill;
  roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
  ctx.strokeStyle = b.disabled ? 'rgba(255,255,255,0.12)' : b.primary ? GOLD : 'rgba(190,205,230,0.45)';
  ctx.lineWidth = b.primary ? 2 : 1.4;
  roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + (b.sub ? b.h / 2 - 9 : b.h / 2), b.big ? 19 : 16,
    b.disabled ? '#7d8798' : '#ffffff', 800, 'center');
  if (b.sub) text(ctx, b.sub, b.x + b.w / 2, b.y + b.h / 2 + 12, 11.5, b.disabled ? '#6b7484' : '#d7deea', 600, 'center');
}

function drawTopBar(ctx, g, ui, buttons) {
  panel(ctx, 16, 10, 1248, 76, 'rgba(18,24,37,0.96)');
  // Banner mark.
  ctx.fillStyle = '#5a4632'; ctx.fillRect(34, 22, 4, 52);
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(38, 24); ctx.quadraticCurveTo(54, 28, 68, 25);
  ctx.quadraticCurveTo(54, 36, 38, 38); ctx.closePath(); ctx.fill();
  text(ctx, 'ASHEN BANNER', 80, 34, 24, '#ffffff', 900);
  text(ctx, g.screen === 'battle' || g.screen === 'chapterEnd' ? chapterDef(g).title : 'A turn-based tactics tale', 80, 60, 13.5, DIM, 600);

  // Turn order: every living unit by speed, active one ringed in gold.
  const order = g.order.map((id) => unitById(g, id)).filter((u) => u && u.alive);
  text(ctx, 'TURN ORDER', 402, 26, 11, GOLD, 800, 'center');
  const chipW = 52, startX = 640 - (order.length * chipW) / 2;
  order.forEach((u, i) => {
    const x = startX + i * chipW;
    const isActive = u.id === g.activeId;
    const acted = g.order.indexOf(u.id) < g.turnIndex;
    ctx.save();
    if (acted) ctx.globalAlpha = 0.42;
    ctx.fillStyle = u.side === 'player' ? 'rgba(31,138,140,0.30)' : 'rgba(168,50,50,0.30)';
    roundRect(ctx, x + 3, 36, chipW - 6, 42, 8); ctx.fill();
    if (isActive) {
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
      roundRect(ctx, x + 3, 36, chipW - 6, 42, 8); ctx.stroke();
    }
    drawUnitFigure(ctx, u.cls, u.side, x + chipW / 2, 60, 0.62, g.time + u.id);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x + 8, 72, chipW - 16, 4, 2); ctx.fill();
    ctx.fillStyle = u.side === 'player' ? '#3fd68f' : '#ff6b4a';
    roundRect(ctx, x + 8, 72, (chipW - 16) * Math.max(0, u.hp / u.maxHp), 4, 2); ctx.fill();
    ctx.restore();
    text(ctx, String(u.speed), x + chipW - 9, 44, 10, '#fff', 800, 'center');
  });

  text(ctx, `Round ${g.round}`, 1052, 32, 17, '#ffffff', 800, 'center');
  text(ctx, `✦ ${g.renown} renown`, 1052, 56, 13.5, GOLD, 700, 'center');
  const mk = (id, label, x) => {
    const b = { id, label, x, y: 24, w: 52, h: 48 };
    buttons.push(b); drawButton(ctx, b, ui.hoverButton === id);
  };
  mk('help', '?', 1120);
  mk('mute', g.muted ? '✕♪' : '♪', 1180);
}

function statChip(ctx, x, y, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  roundRect(ctx, x, y, 88, 40, 8); ctx.fill();
  text(ctx, label, x + 44, y + 11, 10.5, DIM, 800, 'center');
  text(ctx, String(value), x + 44, y + 28, 16, '#ffffff', 800, 'center');
}

function drawUnitCard(ctx, g, unit, y) {
  panel(ctx, PANEL_X, y, PANEL_W, 196);
  const c = CLASSES[unit.cls];
  const isActive = unit.id === g.activeId;
  ctx.fillStyle = unit.side === 'player' ? 'rgba(31,138,140,0.35)' : 'rgba(168,50,50,0.35)';
  roundRect(ctx, PANEL_X + 12, y + 12, 74, 84, 10); ctx.fill();
  drawUnitFigure(ctx, unit.cls, unit.side, PANEL_X + 49, y + 62, 1.15, g.time + unit.id);
  text(ctx, unit.name, PANEL_X + 98, y + 26, 21, '#ffffff', 900);
  text(ctx, `${c.title} · ${unit.side === 'player' ? 'Your banner' : 'Ash host'}${isActive ? ' · ACTING' : ''}`,
    PANEL_X + 98, y + 48, 13, isActive ? GOLD : DIM, 700);
  // HP bar.
  const bx = PANEL_X + 98, bw = PANEL_W - 114;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, bx, y + 60, bw, 16, 5); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.side === 'enemy' ? (frac > 0.25 ? '#ff6b4a' : '#ff3b30')
    : frac > 0.5 ? '#3fd68f' : frac > 0.25 ? GOLD : '#e5484d';
  if (frac > 0) { roundRect(ctx, bx, y + 60, bw * frac, 16, 5); ctx.fill(); }
  text(ctx, `HP ${unit.hp} / ${unit.maxHp}`, bx + bw / 2, y + 68, 12, '#ffffff', 800, 'center');
  const status = [
    unit.burn > 0 ? `Burning ${unit.burn}` : '',
    unit.guard > 0 ? 'Guarded +3 DEF' : '',
    unit.slow > 0 ? 'Slowed −2 move' : '',
    isActive ? `Move left ${unit.moveLeft}` : '',
  ].filter(Boolean).join(' · ');
  text(ctx, status || c.weapon, PANEL_X + 98, y + 88, 12.5, status ? '#ffb37a' : DIM, 700);
  const stats = [
    ['ATK', unit.atk], ['DEF', unit.def], ['MOVE', unit.move],
    ['RANGE', unit.range[0] === unit.range[1] ? unit.range[0] : `${unit.range[0]}–${unit.range[1]}`],
  ];
  stats.forEach(([label, v], i) => statChip(ctx, PANEL_X + 12 + i * 96, y + 106, label, v));
  const cd = unit.cooldown > 0 ? ` (ready in ${unit.cooldown})` : ' — READY';
  text(ctx, `★ ${c.special}${cd}`, PANEL_X + 14, y + 162, 14.5, unit.cooldown ? DIM : GOLD, 800);
  wrap(ctx, c.blurb, PANEL_X + 14, y + 181, PANEL_W - 28, 12, DIM, 15, 500);
  return y + 196;
}

function drawForecast(ctx, g, ui, y) {
  const f = g.forecast;
  panel(ctx, PANEL_X, y, PANEL_W, 142, 'rgba(52,26,30,0.96)');
  const a = f.attacker, d = f.defender;
  text(ctx, ui.forecastKind === 'special' ? `★ ${CLASSES[a.cls].special}` : '⚔ ATTACK FORECAST',
    PANEL_X + 14, y + 18, 13, '#ff9d8a', 900);
  text(ctx, `${a.name}  →  ${d.name}`, PANEL_X + 14, y + 40, 18, '#ffffff', 900);
  const kill = f.lethal ? '  ·  LETHAL' : '';
  text(ctx, `${f.dmg} damage · ${f.hit}% hit · ${f.crit}% crit${kill}`,
    PANEL_X + 14, y + 62, 16.5, f.lethal ? '#ff6b5e' : GOLD, 800);
  text(ctx, f.counter
    ? `Counter: ${f.counter.dmg} damage · ${f.counter.hit}% hit`
    : 'No counter — out of their reach',
  PANEL_X + 14, y + 82, 13.5, DIM, 700);
  text(ctx, f.notes.length ? f.notes.join(' · ') : 'Clean shot, no modifiers',
    PANEL_X + 14, y + 100, 12, '#c8b8a8', 600);
  // HP-after bars: the cost of the trade, readable without arithmetic.
  const hpBar = (unit, after, bx, label) => {
    const bw = 178;
    text(ctx, label, bx, y + 116, 11, DIM, 800);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, bx, y + 123, bw, 11, 4); ctx.fill();
    const keep = Math.max(0, after) / unit.maxHp;
    const lost = Math.max(0, unit.hp - Math.max(0, after)) / unit.maxHp;
    ctx.fillStyle = unit.side === 'player' ? '#3fd68f' : '#ff6b4a';
    if (keep > 0) { roundRect(ctx, bx, y + 123, bw * keep, 11, 4); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,217,77,0.85)';
    if (lost > 0) ctx.fillRect(bx + bw * keep, y + 124, bw * lost, 9);
    text(ctx, after <= 0 ? 'FALLS' : `${unit.hp} → ${after}`, bx + bw, y + 116, 11,
      after <= 0 ? '#ff6b5e' : '#ffffff', 900, 'right');
  };
  hpBar(d, d.hp - f.dmg, PANEL_X + 14, d.name);
  if (f.counter) hpBar(a, a.hp - f.counter.dmg, PANEL_X + 216, `${a.name} (counter)`);
  else text(ctx, 'No counter — safe strike', PANEL_X + 216, y + 126, 12, '#7ee08a', 800);
  return y + 142;
}

function drawHintBox(ctx, g, ui, y) {
  panel(ctx, PANEL_X, y, PANEL_W, 120);
  const active = activeUnit(g);
  let title = 'Orders';
  let body = '';
  if (ui.inspected && ui.inspected.id !== g.activeId) {
    const t = terrainAt(g, ui.inspected.x, ui.inspected.y);
    title = `${ui.inspected.name} — ${t.name}`;
    body = `${CLASSES[ui.inspected.cls].blurb} Standing on ${t.name.toLowerCase()}: ${t.note}.`;
  } else if (active && active.side === 'enemy') {
    title = 'Enemy turn';
    body = `${active.name} is moving. Watch the red tiles — that is where the ash host can strike next (press D to toggle).`;
  } else if (g.mode === 'attack') {
    title = 'Choose a target';
    body = 'Red tiles are in weapon range. Click an enemy to preview damage, hit chance and their counter — then confirm.';
  } else if (g.mode === 'special') {
    title = CLASSES[active.cls].special;
    body = specialTargeting(active).kind === 'ally'
      ? 'Click a wounded ally to mend them. Esc cancels.'
      : 'Purple tiles are valid targets. Splash abilities strike the whole cross. Esc cancels.';
  } else if (active) {
    const t = terrainAt(g, active.x, active.y);
    title = `${active.name} to act — ${t.name}`;
    if (g.chapter === 0 && g.round === 1 && !active.acted) {
      // First-round coaching: three beats, in the order a new player needs.
      title = `① Move  ② Strike  ③ End turn — ${active.name}`;
      body = 'Click a blue tile to move (gold line = your route). Foes with a red ⚔ badge can be struck — '
        + 'click one for the forecast before you commit. No good strike? End turn to Brace (+3 DEF guard).';
    } else {
      body = active.acted
        ? 'Action spent. You may still move with what is left, then End Turn (Space).'
        : 'Blue tiles are reachable; red ⚔ badges mark foes you can strike. Move for position — flanking and high ground pay — or end turn to Brace (+3 DEF).';
    }
    if (ui.hover && (ui.hover.x !== active.x || ui.hover.y !== active.y)) {
      const ht = terrainAt(g, ui.hover.x, ui.hover.y);
      body += `  Hover: ${ht.name} — ${ht.note}${ht.cost > 1 && Number.isFinite(ht.cost) ? `, costs ${ht.cost} move` : ''}.`;
    }
  }
  text(ctx, title, PANEL_X + 14, y + 20, 15.5, '#ffffff', 900);
  wrap(ctx, body, PANEL_X + 14, y + 44, PANEL_W - 28, 13.5, DIM, 19, 500);
  const foes = aliveSide(g, 'enemy').length, ours = aliveSide(g, 'player').length;
  text(ctx, `Your banner ${ours} · Ash host ${foes}${g.beaconClaimed ? ' · Beacon claimed ✦' : ''}`,
    PANEL_X + 14, y + 106, 12.5, GOLD, 700);
  return y + 120;
}

export function drawHud(ctx, g, ui) {
  const buttons = [];
  drawTopBar(ctx, g, ui, buttons);

  // Objective strip: goal, foes remaining as pips, beacon state.
  panel(ctx, PANEL_X, 96, PANEL_W, 52, 'rgba(38,32,20,0.95)');
  text(ctx, '⚑', PANEL_X + 20, 114, 17, GOLD, 900, 'center');
  wrap(ctx, chapterDef(g).objective, PANEL_X + 38, 106, PANEL_W - 50, 13, '#f0e4c8', 16, 700);
  const foesLeft = aliveSide(g, 'enemy').length;
  const foesTotal = g.units.filter((u) => u.side === 'enemy').length;
  text(ctx, 'ASH HOST', PANEL_X + 38, 138, 10, '#ff9d8a', 900);
  for (let i = 0; i < foesTotal; i++) {
    ctx.fillStyle = i < foesLeft ? '#ff6b4a' : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(PANEL_X + 104 + i * 17, 138, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, g.beaconClaimed ? '⚑ Beacon claimed ✦' : '⚑ Beacon: end a turn on it',
    PANEL_X + PANEL_W - 14, 138, 11.5, g.beaconClaimed ? '#7ee08a' : GOLD, 800, 'right');

  const shown = ui.inspected || activeUnit(g);
  let y = 156;
  if (shown) y = drawUnitCard(ctx, g, shown, y) + 8;
  y = (g.forecast ? drawForecast(ctx, g, ui, y) : drawHintBox(ctx, g, ui, y)) + 8;

  // Action buttons.
  const active = activeUnit(g);
  const mine = active && active.side === 'player' && !ui.busy && g.screen === 'battle';
  const bw = (PANEL_W - 8) / 2;
  const defs = g.forecast
    ? [
        { id: 'confirm', label: ui.forecastKind === 'special' ? '★ Unleash!' : '⚔ Strike!', sub: 'Enter to confirm', primary: true, disabled: !mine },
        { id: 'cancel', label: 'Cancel', sub: 'Esc', disabled: !mine },
        { id: 'undo', label: '↩ Undo move', sub: 'Back to start tile', disabled: !mine || !ui.canUndo },
        { id: 'end', label: 'End turn', sub: 'Space', disabled: !mine },
      ]
    : [
        { id: 'attack', label: '⚔ Attack', sub: active ? `${CLASSES[active.cls].weapon} · A` : 'A', active: g.mode === 'attack', disabled: !mine || active.acted },
        { id: 'special', label: active ? `★ ${CLASSES[active.cls].special}` : '★ Special', sub: active && active.cooldown ? `Ready in ${active.cooldown} · S` : 'S', active: g.mode === 'special', disabled: !mine || active.acted || active.cooldown > 0 },
        { id: 'undo', label: '↩ Undo move', sub: 'Back to start tile', disabled: !mine || !ui.canUndo },
        { id: 'end', label: active && !active.acted ? '⛨ Brace & end' : 'End turn ▸',
          sub: active && !active.acted ? 'No strike: +3 DEF guard · Space' : 'Space',
          primary: true, disabled: !mine },
      ];
  defs.forEach((d, i) => {
    const b = { ...d, x: PANEL_X + (i % 2) * (bw + 8), y: y + Math.floor(i / 2) * 54, w: bw, h: 48 };
    buttons.push(b);
    drawButton(ctx, b, ui.hoverButton === b.id);
  });
  y += 112;

  // Battle log.
  panel(ctx, PANEL_X, y, PANEL_W, 720 - y - 14);
  text(ctx, 'BATTLE LOG', PANEL_X + 14, y + 16, 11, GOLD, 900);
  const lines = g.log.slice(-3);
  lines.forEach((line, i) => {
    ctx.font = '550 12.5px system-ui, sans-serif';
    let shown = line;
    while (shown.length > 4 && ctx.measureText(shown).width > PANEL_W - 28) {
      shown = shown.slice(0, -2).trimEnd() + '…';
    }
    text(ctx, shown, PANEL_X + 14, y + 38 + i * 20, 12.5,
      i === lines.length - 1 ? INK : DIM, 550);
  });

  // Bottom hint bar under the board.
  panel(ctx, 16, 684, 812, 28, 'rgba(18,24,37,0.9)');
  text(ctx, 'Click blue tile to move · Click enemy to forecast · A attack · S special · Space end turn · D danger · Arrows + Enter work too',
    422, 698, 12.5, DIM, 600, 'center');
  return buttons;
}

export function drawBanner(ctx, g) {
  if (!g.banner || g.bannerT <= 0) return;
  const a = Math.min(1, g.bannerT * 2, (2.2 - g.bannerT) * 2 + 0.4);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.fillStyle = 'rgba(10,13,20,0.72)';
  ctx.fillRect(0, 300, 1280, 104);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 300, 1280, 2); ctx.fillRect(0, 402, 1280, 2);
  text(ctx, g.banner, 640, 342, 40, '#ffffff', 900, 'center');
  if (g.bannerSub) text(ctx, g.bannerSub, 640, 378, 17, '#e8dcc3', 700, 'center');
  ctx.restore();
}

// --- Full screens ----------------------------------------------------------

function dimScreen(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(8,11,18,${alpha})`;
  ctx.fillRect(0, 0, 1280, 720);
}

export function drawTitle(ctx, g, ui) {
  dimScreen(ctx, 0.45);
  const buttons = [];
  panel(ctx, 290, 84, 700, 552, 'rgba(17,23,36,0.97)');
  // Big banner.
  ctx.fillStyle = '#5a4632'; ctx.fillRect(634, 112, 6, 96);
  const wave = Math.sin(g.time * 2.6) * 5;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(640, 116);
  ctx.quadraticCurveTo(700, 124 + wave, 756, 118 + wave);
  ctx.quadraticCurveTo(700, 148 + wave, 640, 156);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a4d12';
  ctx.beginPath(); ctx.arc(682, 136 + wave * 0.5, 9, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'ASHEN BANNER', 640, 238, 58, '#ffffff', 900, 'center');
  text(ctx, 'Five souls. Three fields. One banner that must not fall.', 640, 276, 17, '#e8dcc3', 700, 'center');
  wrap(ctx, 'Units act in speed order. Terrain, flanking and high ground decide every strike — '
    + 'and the forecast always tells you the odds, and why, before you commit.',
  370, 300, 540, 14.5, DIM, 21, 500);
  // Feature chips: the whole game in one glance.
  const chips = ['⚔ Forecast every strike', '⚑ Claim the beacon', '★ 5 specials', '3 chapters · wounds carry on'];
  let chipX = 640 - 262;
  chips.forEach((label, i) => {
    const w = [168, 140, 92, 196][i];
    if (i === 3) { chipX = 640 - 150; }
    const cy = i < 3 ? 338 : 366;
    if (i === 3) chipX = 640 - w / 2;
    ctx.fillStyle = 'rgba(242,193,78,0.13)';
    roundRect(ctx, chipX, cy - 12, w, 24, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.45)'; ctx.lineWidth = 1;
    roundRect(ctx, chipX, cy - 12, w, 24, 12); ctx.stroke();
    text(ctx, label, chipX + w / 2, cy, 12, '#f0e4c8', 800, 'center');
    chipX += w + 10;
  });
  // Roster parade.
  const roster = ['knight', 'archer', 'mage', 'mender', 'rider'];
  const rosterNames = ['Branna', 'Wren', 'Odile', 'Fen', 'Kael'];
  roster.forEach((cls, i) => {
    const x = 440 + i * 100;
    ctx.fillStyle = 'rgba(31,138,140,0.25)';
    roundRect(ctx, x - 42, 392, 84, 84, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(122,217,212,0.35)'; ctx.lineWidth = 1;
    roundRect(ctx, x - 42, 392, 84, 84, 12); ctx.stroke();
    drawUnitFigure(ctx, cls, 'player', x, 438, 1.05, g.time + i * 2);
    text(ctx, rosterNames[i], x, 466, 12.5, '#ffffff', 900, 'center');
    text(ctx, `★ ${CLASSES[cls].special}`, x, 490, 10.5, GOLD, 800, 'center');
  });
  text(ctx, '① Click blue to move   ② Click a ⚔ foe for the forecast   ③ Space to end / Brace',
    640, 510, 12.5, DIM, 700, 'center');
  // Difficulty picker.
  text(ctx, 'DIFFICULTY', 640, 528, 11, GOLD, 900, 'center');
  Object.entries(DIFFICULTIES).forEach(([keyName, d], i) => {
    const b = {
      id: 'diff:' + keyName, label: d.label, sub: d.note,
      x: 400 + i * 168, y: 540, w: 156, h: 44, active: g.difficulty === keyName,
    };
    buttons.push(b); drawButton(ctx, b, ui.hoverButton === b.id);
  });
  const start = { id: 'start', label: '⚑  Raise the banner', x: 480, y: 590, w: 320, h: 40, primary: true, big: true };
  // Keep the start button inside the panel: shrink panel usage by drawing at 592.
  buttons.push(start); drawButton(ctx, start, ui.hoverButton === 'start');
  return buttons;
}

export function drawHelp(ctx, g, ui) {
  dimScreen(ctx, 0.72);
  panel(ctx, 240, 60, 800, 600, 'rgba(17,23,36,0.98)');
  text(ctx, 'How to command', 640, 102, 34, '#ffffff', 900, 'center');
  const rows = [
    ['Turn order', 'Units act one at a time, fastest first — the strip at the top. Speed is on each chip. On your activation you may move (blue tiles) and take one action, in any order, then End Turn.'],
    ['Forecast', 'Click an enemy in range to see damage, hit %, crit and their counter before you commit. Every modifier is listed: cover, high ground, flanking, guard.'],
    ['Terrain', 'Pinewood: +1 DEF, 18% harder to hit, costs 2 to enter. High ground: +2 damage and +10% hit. Ruins: +2 DEF. Rivers cannot be crossed. End a turn on the banner beacon to claim it: the company heals and renown grows.'],
    ['Flanking', 'Attack a foe with your ally beside them: +15% hit, +1 damage. Archers cannot shoot adjacent tiles; riders hit harder after a 3-tile charge.'],
    ['Brace', 'End a turn without striking and the unit Braces: +3 DEF guard until its next activation. Holding the ford is a plan, not a pass. Foes with a red ⚔ badge can be struck this activation.'],
    ['Specials', 'Each class has one (S): Bulwark, Arrow Rain, Ember Nova (burns), Mend, Swift Gallop. Cooldowns tick on that unit\'s own turns.'],
    ['Keys', 'Arrow keys move the cursor, Enter selects/confirms, A attack, S special, Space end turn, D enemy danger tiles, M mute, Esc cancel.'],
    ['Campaign', 'Three chapters. Survivors carry their wounds (a night\'s rest mends 8). Win renown for kills and beacons; lose everyone and the banner falls.'],
  ];
  let y = 140;
  for (const [title, body] of rows) {
    text(ctx, title, 290, y, 16, GOLD, 900);
    y = wrap(ctx, body, 290, y + 22, 700, 13.5, DIM, 18, 500) + 12;
  }
  const b = { id: 'closeHelp', label: 'Back to the field', x: 520, y: 596, w: 240, h: 46, primary: true };
  drawButton(ctx, b, ui.hoverButton === b.id);
  return [b];
}

export function drawChapterEnd(ctx, g, ui) {
  dimScreen(ctx, 0.55);
  const last = g.chapter >= CHAPTERS.length - 1;
  panel(ctx, 340, 150, 600, 420, 'rgba(17,23,36,0.97)');
  text(ctx, last ? '✦ THE VALE IS FREE ✦' : '⚑ CHAPTER WON', 640, 216, 38, '#ffffff', 900, 'center');
  text(ctx, chapterDef(g).title, 640, 256, 17, '#e8dcc3', 700, 'center');
  const s = g.chapterStats || { kills: 0, rounds: g.round, beacon: false };
  const standing = aliveSide(g, 'player').length;
  const grade = standing === 5 && g.round <= 7 ? 'S' : standing >= 4 ? 'A' : standing >= 3 ? 'B' : 'C';
  ctx.fillStyle = 'rgba(242,193,78,0.16)';
  ctx.beginPath(); ctx.arc(872, 216, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, grade, 872, 210, 30, GOLD, 900, 'center');
  text(ctx, 'GRADE', 872, 234, 9, GOLD, 900, 'center');
  const lines = [
    `Foes felled this chapter: ${s.kills}`,
    `Rounds fought: ${g.round}`,
    s.beacon ? 'Banner beacon claimed ✦' : 'Beacon left unclaimed',
    `Company standing: ${aliveSide(g, 'player').length} of 5`,
    `Renown: ✦ ${g.renown}`,
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 302 + i * 30, 16.5, INK, 700, 'center'));
  // Survivors parade.
  aliveSide(g, 'player').forEach((u, i, arr) => {
    const x = 640 + (i - (arr.length - 1) / 2) * 92;
    drawUnitFigure(ctx, u.cls, 'player', x, 492, 1.0, g.time + u.id);
  });
  const b = last
    ? { id: 'again', label: 'Play the tale again', x: 500, y: 512, w: 280, h: 48, primary: true, big: true }
    : { id: 'next', label: `March on — ${CHAPTERS[g.chapter + 1].title.split('—')[0].trim()} ▸`, x: 470, y: 512, w: 340, h: 48, primary: true, big: true };
  drawButton(ctx, b, ui.hoverButton === b.id);
  return [b];
}

export function drawDefeat(ctx, g, ui) {
  dimScreen(ctx, 0.68);
  panel(ctx, 340, 170, 600, 380, 'rgba(24,16,20,0.97)');
  text(ctx, 'THE BANNER FALLS', 640, 244, 40, '#ff8a7a', 900, 'center');
  wrap(ctx, 'Ash settles over the vale, and the ford keeps its silence. '
    + 'But banners have been raised again for less — check the forecast, '
    + 'use the pinewood, flank the brutes, and mend before it is too late.',
  410, 290, 460, 15, DIM, 22, 500);
  text(ctx, `Reached ${chapterDef(g).title} · Round ${g.round} · ✦ ${g.renown} renown`,
    640, 392, 15.5, GOLD, 800, 'center');
  aliveSide(g, 'enemy').slice(0, 5).forEach((u, i, arr) => {
    const x = 640 + (i - (arr.length - 1) / 2) * 92;
    drawUnitFigure(ctx, u.cls, 'enemy', x, 462, 1.0, g.time + u.id);
  });
  const b = { id: 'again', label: 'Raise it again', x: 510, y: 486, w: 260, h: 48, primary: true, big: true };
  drawButton(ctx, b, ui.hoverButton === b.id);
  return [b];
}

export { TERRAIN };
