// Ashen Banner — game orchestration: the turn loop in speed order, player
// orders (move / forecast / strike / special / undo / end), enemy activations
// driven by the planner, animation queues, and screen flow from title
// through three chapters to victory or defeat.

import { BOARD_X, BOARD_Y, CHAPTERS, CLASSES, TILE } from './config.js';
import {
  activeUnit, aliveSide, buildOrder, logLine, newCampaign, startChapter,
  unitAt, unitById,
} from './state.js';
import {
  attackTiles, battleOutcome, beginActivation, executeSpecial,
  forecastAttack, inRange, key, pathTo, reachableTiles, resolveStrike,
  specialTargeting, specialTiles, terrainChar,
} from './rules.js';
import { planEnemyTurn, threatenedTiles } from './ai.js';
import { drawBackdrop, drawBoard, tileCenter } from './render.js';
import { drawBanner, drawChapterEnd, drawDefeat, drawHelp, drawHud, drawTitle } from './hud.js';
import { attachInput } from './input.js';
import { ensureAudio, sfx } from './audio.js';
import { SHOT_NAMES, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'ashen-banner';
const shot = params.get('shot');

const g = newCampaign(seed);
const ui = {
  hover: null, hoverButton: null, cursor: { x: 1, y: 3 }, showCursor: false,
  inspected: null, dangerOn: false, busy: false, canUndo: false, forecastKind: null,
};
let buttons = [];
let queue = []; // {delay, fn} sequenced beats: projectile lands, counter, end
let aiPending = false;
let helpReturn = 'battle';
let outcomePending = false;

const play = (name) => { if (!g.muted && sfx[name]) sfx[name](); };
const later = (delay, fn) => queue.push({ at: g.time + delay, fn });
const isBusy = () => Boolean(g.anim) || queue.length > 0 || aiPending;

// --- Effects ---------------------------------------------------------------
function floaterAt(x, y, text, color, size = 24) {
  const c = tileCenter(x, y);
  g.floaters.push({ x: c.x, y: c.y - 34, text, color, size, t: 0, life: 1.15 });
}
function burst(x, y, color, n = 14, speed = 90) {
  const c = tileCenter(x, y);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    g.effects.push({
      kind: 'spark', x: c.x, y: c.y - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      r: 2 + Math.random() * 3, color, t: 0, life: 0.45 + Math.random() * 0.4,
    });
  }
}
function ring(x, y, color, r = 40) {
  const c = tileCenter(x, y);
  g.effects.push({ kind: 'ring', x: c.x, y: c.y, color, r, t: 0, life: 0.55 });
}
function presentStrike(ev) {
  const d = ev.defender;
  if (ev.kind === 'miss') {
    floaterAt(d.x, d.y, 'MISS', '#cfe3ff', 21);
    play('miss');
    return;
  }
  floaterAt(d.x, d.y, (ev.kind === 'crit' ? 'CRIT ' : '') + '-' + ev.dmg,
    ev.kind === 'crit' ? '#ffd94d' : '#ff7a66', ev.kind === 'crit' ? 30 : 25);
  burst(d.x, d.y, ev.kind === 'crit' ? '#ffd94d' : '#ff9d7a', ev.kind === 'crit' ? 22 : 13);
  ring(d.x, d.y, 'rgba(255,150,110,0.9)', 34);
  g.shake = Math.max(g.shake, ev.kind === 'crit' ? 0.7 : 0.35);
  play(ev.kind === 'crit' ? 'crit' : 'sword');
  if (ev.died) {
    burst(d.x, d.y, d.side === 'player' ? '#7ad9d4' : '#ff6b5e', 30, 130);
    floaterAt(d.x, d.y, 'FALLEN', '#ffffff', 22);
    if (d.side === 'enemy') {
      const c = tileCenter(d.x, d.y);
      g.floaters.push({ x: c.x, y: c.y - 62, text: `✦ +${d.cls === 'captain' ? 65 : 25} renown`,
        color: '#ffd94d', size: 17, t: -0.25, life: 1.3 });
    }
    play('death');
  }
}
function presentEvents(events) {
  for (const ev of events) {
    if (ev.kind === 'hit' || ev.kind === 'crit' || ev.kind === 'miss') presentStrike(ev);
    else if (ev.kind === 'heal') {
      floaterAt(ev.target.x, ev.target.y, '+' + ev.dmg, '#7ee08a', 24);
      burst(ev.target.x, ev.target.y, '#7ee08a', 12, 60);
      ring(ev.target.x, ev.target.y, 'rgba(126,224,138,0.9)', 36);
      play('heal');
    } else if (ev.kind === 'buff') {
      floaterAt(ev.target.x, ev.target.y, ev.text, '#9fd0ff', 19);
      ring(ev.target.x, ev.target.y, 'rgba(140,190,255,0.9)', 38);
      play('guard');
    } else if (ev.kind === 'blast') {
      burst(ev.x, ev.y, ev.mage ? '#ff9a3d' : '#e8dcc3', 16, 110);
      ring(ev.x, ev.y, ev.mage ? 'rgba(255,150,60,0.95)' : 'rgba(232,220,195,0.9)', 42);
    } else if (ev.kind === 'burn') {
      floaterAt(ev.target.x, ev.target.y, 'BURN -3', '#ff9a3d', 20);
      burst(ev.target.x, ev.target.y, '#ff9a3d', 12, 70);
      play('fire');
    }
  }
}

// --- Turn flow -------------------------------------------------------------
function showBanner(title, sub = '') {
  g.banner = title;
  g.bannerSub = sub;
  g.bannerT = 2.2;
}

function checkOutcome() {
  const outcome = battleOutcome(g);
  if (!outcome || g.screen !== 'battle') return false;
  if (outcome === 'won') {
    g.carriedHp = aliveSide(g, 'player').length
      ? g.units.filter((u) => u.side === 'player').map((u) => Math.max(0, u.hp))
      : g.carriedHp;
    g.renown += 50;
    g.screen = 'chapterEnd';
    play('victory');
  } else {
    g.screen = 'defeat';
    play('defeat');
  }
  outcomePending = false;
  return true;
}

function activate(unit) {
  g.activeId = unit.id;
  g.mode = 'move';
  g.forecast = null;
  ui.inspected = null;
  ui.cursor = { x: unit.x, y: unit.y };
  const events = beginActivation(g, unit);
  presentEvents(events);
  if (!unit.alive) {
    outcomePending = true;
    later(0.7, () => { if (!checkOutcome()) advanceTurn(); });
    return;
  }
  if (unit.side === 'player') {
    play('turn');
    logLine(g, `${unit.name} to act (move ${unit.moveLeft}).`);
  } else {
    logLine(g, `${unit.name} advances…`);
    aiPending = true;
    later(0.65, () => runEnemy(unit));
  }
}

function advanceTurn() {
  if (g.screen !== 'battle') return;
  if (checkOutcome()) return;
  for (let guard = 0; guard < 60; guard++) {
    g.turnIndex++;
    if (g.turnIndex >= g.order.length) {
      g.round++;
      if (g.chapterStats) g.chapterStats.rounds = g.round;
      buildOrder(g);
      g.turnIndex = 0;
      logLine(g, `— Round ${g.round} —`);
      showBanner(`Round ${g.round}`, CHAPTERS[g.chapter].title);
    }
    const unit = unitById(g, g.order[g.turnIndex]);
    if (unit && unit.alive) { activate(unit); return; }
  }
}

function claimBeaconIfAble(unit) {
  if (unit.side !== 'player' || g.beaconClaimed) return;
  if (terrainChar(g, unit.x, unit.y) !== 'B') return;
  g.beaconClaimed = true;
  if (g.chapterStats) g.chapterStats.beacon = true;
  g.renown += 30;
  for (const ally of aliveSide(g, 'player')) {
    ally.hp = Math.min(ally.maxHp, ally.hp + 6);
  }
  floaterAt(unit.x, unit.y, 'BEACON +6 ALL', '#ffd94d', 22);
  burst(unit.x, unit.y, '#ffd94d', 26, 110);
  ring(unit.x, unit.y, 'rgba(255,217,77,0.95)', 54);
  logLine(g, `${unit.name} claims the banner beacon — the company mends (+6) and renown grows.`);
  play('beacon');
}

function endActivation() {
  const unit = activeUnit(g);
  if (!unit) return;
  // Brace: ending an activation without striking sets a guard (+3 DEF
  // until the unit's next activation). Holding ground is a real choice —
  // for the ash host too, so a waiting foe is harder to shift.
  if (!unit.acted && unit.alive) {
    unit.guard = Math.max(unit.guard, 2);
    floaterAt(unit.x, unit.y, '⛨ BRACED', '#9fd0ff', 19);
    ring(unit.x, unit.y, 'rgba(140,190,255,0.9)', 36);
    logLine(g, `${unit.name} braces behind their guard (+3 DEF).`);
    play('guard');
  }
  claimBeaconIfAble(unit);
  g.forecast = null;
  g.mode = 'move';
  later(0.25, advanceTurn);
}

function beginBattle(chapter) {
  startChapter(g, chapter);
  g.screen = 'battle';
  queue = [];
  aiPending = false;
  outcomePending = false;
  ui.dangerOn = false;
  ui.inspected = null;
  showBanner(CHAPTERS[chapter].title, CHAPTERS[chapter].objective);
  g.turnIndex = -1;
  advanceTurn();
}

function resetCampaign() {
  const difficulty = g.difficulty;
  const muted = g.muted;
  Object.assign(g, newCampaign(seed, difficulty));
  g.muted = muted;
  beginBattle(0);
}

// --- Actions ---------------------------------------------------------------
function animateMove(unit, path, cost, done) {
  if (path.length <= 1) { done && done(); return; }
  unit.moveLeft -= cost;
  unit.movedTiles += path.length - 1;
  g.anim = { unit, path, seg: 0, t: 0, done };
  play('move');
}

function strikeVisual(attacker, defender) {
  const ranged = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y) > 1
    || ['archer', 'mage', 'slinger', 'hexer', 'mender'].includes(attacker.cls);
  if (ranged) {
    const a = tileCenter(attacker.x, attacker.y);
    const b = tileCenter(defender.x, defender.y);
    const color = attacker.cls === 'mage' ? '#ff9a3d'
      : attacker.cls === 'hexer' ? '#7ee0a3'
      : attacker.cls === 'mender' ? '#ffd94d' : '#f0e4c8';
    g.projectiles.push({
      x0: a.x + 10, y0: a.y - 18, x1: b.x, y1: b.y - 10,
      t: 0, dur: 0.3, arc: 34, color, r: attacker.cls === 'mage' ? 5 : 3,
    });
    play(attacker.cls === 'mage' || attacker.cls === 'hexer' ? 'fire' : 'bow');
  } else {
    const dx = Math.sign(defender.x - attacker.x) * 16;
    const dy = Math.sign(defender.y - attacker.y) * 12;
    attacker.lungeX = dx; attacker.lungeY = dy;
    const c = tileCenter(defender.x, defender.y);
    g.effects.push({
      kind: 'slash', x: c.x, y: c.y - 6, angle: Math.atan2(dy, dx || 1),
      color: '#ffffff', t: 0, life: 0.32,
    });
    play('sword');
  }
}

function doAttack(attacker, defender) {
  attacker.acted = true;
  g.forecast = null;
  g.mode = 'move';
  strikeVisual(attacker, defender);
  later(0.32, () => {
    const ev = resolveStrike(g, attacker, defender);
    presentStrike(ev);
    outcomePending = true;
    if (defender.alive && ev.forecast.counter) {
      later(0.55, () => {
        if (!attacker.alive || !defender.alive) return;
        strikeVisual(defender, attacker);
        later(0.3, () => {
          const counter = resolveStrike(g, defender, attacker, { noCounter: true });
          logLine(g, `${defender.name} counters!`);
          presentStrike(counter);
          outcomePending = true;
        });
      });
    }
  });
}

function doSpecial(unit, tile) {
  unit.acted = true;
  g.forecast = null;
  g.mode = 'move';
  const target = unitAt(g, tile.x, tile.y);
  if (target && target.id !== unit.id) strikeVisual(unit, target);
  if (unit.cls === 'mage' || unit.cls === 'archer') play(unit.cls === 'mage' ? 'fire' : 'bow');
  later(0.3, () => {
    const events = executeSpecial(g, unit, tile);
    presentEvents(events);
    outcomePending = true;
  });
}

function runEnemy(unit) {
  aiPending = false;
  if (!unit.alive || g.screen !== 'battle') { advanceTurn(); return; }
  const plan = planEnemyTurn(g, unit);
  animateMove(unit, plan.path, plan.cost, () => {
    later(0.3, () => {
      if (plan.kind === 'attack' && plan.target.alive && inRange(unit, plan.target)) {
        doAttack(unit, plan.target);
        later(1.55, endActivation);
      } else if (plan.kind === 'special') {
        doSpecial(unit, plan.tile);
        later(1.05, endActivation);
      } else {
        logLine(g, `${unit.name} holds position.`);
        later(0.35, endActivation);
      }
    });
  });
  if (plan.path.length <= 1) {
    // animateMove already fired its callback synchronously.
  }
}

// --- Player orders ---------------------------------------------------------
function playerActive() {
  const u = activeUnit(g);
  return u && u.side === 'player' && g.screen === 'battle' && !isBusy() ? u : null;
}

function showForecast(attacker, defender) {
  g.forecast = forecastAttack(g, attacker, defender);
  ui.forecastKind = 'attack';
  g.mode = 'forecast';
  ui.inspected = defender;
  play('select');
}

function onTileClick(x, y) {
  ensureAudio();
  const unit = playerActive();
  if (!unit) return;
  ui.cursor = { x, y };
  const clicked = unitAt(g, x, y);

  if (g.forecast) {
    if (clicked && clicked.id === g.forecast.defender.id) {
      doAttack(unit, clicked);
      return;
    }
    if (clicked && clicked.side === 'enemy' && !unit.acted && inRange(unit, clicked)) {
      showForecast(unit, clicked);
      return;
    }
    g.forecast = null;
    g.mode = 'move';
    return;
  }

  if (g.mode === 'special') {
    const valid = specialTiles(g, unit).some((t) => t.x === x && t.y === y);
    if (valid) { doSpecial(unit, { x, y }); return; }
    play('denied');
    return;
  }

  if (g.mode === 'attack') {
    if (clicked && clicked.side === 'enemy' && inRange(unit, clicked)) {
      showForecast(unit, clicked);
      return;
    }
    play('denied');
    return;
  }

  // Move mode: strike shortcut, then movement, then inspection.
  if (clicked && clicked.side === 'enemy' && !unit.acted && inRange(unit, clicked)) {
    showForecast(unit, clicked);
    return;
  }
  const reach = reachableTiles(g, unit);
  const node = reach.get(key(x, y));
  if (node && node.cost > 0) {
    ui.inspected = null;
    animateMove(unit, pathTo(node), node.cost, () => play('step'));
    return;
  }
  if (clicked && clicked.id !== unit.id) {
    ui.inspected = clicked;
    play('select');
    return;
  }
  ui.inspected = null;
}

function onButton(id) {
  ensureAudio();
  if (id === 'mute') { g.muted = !g.muted; return; }
  if (id === 'help') { helpReturn = g.screen; g.screen = 'help'; return; }
  if (id === 'closeHelp') { g.screen = helpReturn === 'help' ? 'battle' : helpReturn; return; }
  if (id.startsWith('diff:')) { g.difficulty = id.slice(5); play('select'); return; }
  if (id === 'start' || id === 'again') { resetCampaign(); return; }
  if (id === 'next') { beginBattle(g.chapter + 1); return; }

  const unit = playerActive();
  if (!unit) return;
  if (id === 'attack' && !unit.acted) { g.mode = g.mode === 'attack' ? 'move' : 'attack'; play('select'); }
  else if (id === 'special' && !unit.acted && unit.cooldown === 0) {
    if (specialTargeting(unit).kind === 'self') doSpecial(unit, { x: unit.x, y: unit.y });
    else { g.mode = g.mode === 'special' ? 'move' : 'special'; play('select'); }
  } else if (id === 'confirm' && g.forecast) doAttack(unit, g.forecast.defender);
  else if (id === 'cancel') { g.forecast = null; g.mode = 'move'; }
  else if (id === 'undo' && ui.canUndo) {
    unit.x = unit.startX; unit.y = unit.startY;
    unit.px = unit.x; unit.py = unit.y;
    unit.moveLeft = unit.startMoveLeft;
    unit.movedTiles = 0;
    g.forecast = null; g.mode = 'move';
    logLine(g, `${unit.name} retraces their steps.`);
    play('move');
  } else if (id === 'end') endActivation();
}

function onKey(k) {
  ensureAudio();
  const lower = k.toLowerCase();
  if (lower === 'm') { g.muted = !g.muted; return; }
  if (g.screen === 'title' && (k === 'Enter' || k === ' ')) { resetCampaign(); return; }
  if (g.screen === 'help' && (k === 'Escape' || k === 'Enter')) { onButton('closeHelp'); return; }
  if ((g.screen === 'chapterEnd' || g.screen === 'defeat') && k === 'Enter') {
    onButton(g.screen === 'chapterEnd' && g.chapter < CHAPTERS.length - 1 ? 'next' : 'again');
    return;
  }
  if (lower === 'h' || k === '?') { onButton('help'); return; }
  if (g.screen !== 'battle') return;

  const moves = {
    ArrowLeft: [-1, 0], a: null, ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    w: [0, -1], s: null, d: null,
  };
  if (k.startsWith('Arrow') || ['w'].includes(lower)) {
    const [dx, dy] = moves[k] || moves[lower] || [0, 0];
    ui.cursor.x = Math.max(0, Math.min(10, ui.cursor.x + dx));
    ui.cursor.y = Math.max(0, Math.min(7, ui.cursor.y + dy));
    ui.showCursor = true;
    ui.hover = { ...ui.cursor };
    const u = unitAt(g, ui.cursor.x, ui.cursor.y);
    if (u && u.id !== g.activeId) ui.inspected = u;
    return;
  }
  if (k === 'Enter') { onTileClick(ui.cursor.x, ui.cursor.y); return; }
  if (k === 'Escape') {
    if (g.forecast) { g.forecast = null; g.mode = 'move'; }
    else g.mode = 'move';
    return;
  }
  if (lower === 'd') { ui.dangerOn = !ui.dangerOn; play('select'); return; }
  const unit = playerActive();
  if (!unit) return;
  if (k === ' ') endActivation();
  else if (lower === 'a') onButton('attack');
  else if (lower === 's') onButton('special');
  else if (lower === 'u') onButton('undo');
}

// --- Frame -----------------------------------------------------------------
function update(dt) {
  g.time += dt;
  if (g.bannerT > 0) g.bannerT -= dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.2);

  // Sequenced beats, on an absolute clock so a counter scheduled from
  // inside a strike still lands before the end-of-turn beat behind it.
  if (!g.anim) {
    queue.sort((a, b) => a.at - b.at);
    while (queue.length && queue[0].at <= g.time && !g.anim) {
      queue.shift().fn();
    }
  }

  // Walking animation along the path.
  if (g.anim) {
    const anim = g.anim;
    anim.t += dt * 4.2;
    while (anim.t >= 1 && anim.seg < anim.path.length - 1) {
      anim.t -= 1;
      anim.seg++;
      play('step');
    }
    const from = anim.path[anim.seg];
    const to = anim.path[Math.min(anim.seg + 1, anim.path.length - 1)];
    const t = Math.min(1, anim.t);
    anim.unit.px = from.x + (to.x - from.x) * t;
    anim.unit.py = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 0.08;
    if (anim.seg >= anim.path.length - 1) {
      anim.unit.x = to.x; anim.unit.y = to.y;
      anim.unit.px = to.x; anim.unit.py = to.y;
      const done = anim.done;
      g.anim = null;
      done && done();
    }
  }

  for (const u of g.units) {
    if (!g.anim || g.anim.unit !== u) { u.px += (u.x - u.px) * Math.min(1, dt * 14); u.py += (u.y - u.py) * Math.min(1, dt * 14); }
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
    u.lungeX *= Math.max(0, 1 - dt * 7);
    u.lungeY *= Math.max(0, 1 - dt * 7);
  }
  for (const e of g.effects) {
    e.t += dt;
    if (e.kind === 'spark') { e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 260 * dt; }
  }
  g.effects = g.effects.filter((e) => e.t < e.life);
  for (const f of g.floaters) f.t += dt;
  g.floaters = g.floaters.filter((f) => f.t < f.life);
  for (const p of g.projectiles) p.t += dt / p.dur;
  g.projectiles = g.projectiles.filter((p) => p.t < 1);

  if (outcomePending && !isBusy()) checkOutcome();
}

function boardUi() {
  const unit = activeUnit(g);
  const mine = unit && unit.side === 'player' && g.screen === 'battle';
  const reach = mine && unit.moveLeft > 0 && g.mode !== 'special'
    ? reachableTiles(g, unit) : null;
  let pathPreview = null;
  if (reach && ui.hover) {
    const node = reach.get(key(ui.hover.x, ui.hover.y));
    if (node && node.cost > 0) pathPreview = pathTo(node);
  }
  // Foes strikable this activation — from here, or after any blue move.
  let strikeTargets = null;
  if (mine && !unit.acted && g.mode !== 'special') {
    strikeTargets = new Set();
    const froms = reach ? [...reach.values()] : [unit];
    for (const foe of g.units) {
      if (!foe.alive || foe.side !== 'enemy') continue;
      if (froms.some((f) => inRange(unit, foe, f))) strikeTargets.add(foe.id);
    }
  }
  return {
    strikeTargets,
    activeId: g.activeId,
    forecastTargetId: g.forecast ? g.forecast.defender.id : null,
    reachable: reach,
    attackTiles: mine && g.mode === 'attack' ? attackTiles(g, unit) : null,
    specialTiles: mine && g.mode === 'special' ? specialTiles(g, unit) : null,
    danger: ui.dangerOn && g.screen === 'battle' ? threatenedTiles(g) : null,
    hover: ui.hover,
    cursor: ui.cursor,
    showCursor: ui.showCursor,
    pathPreview,
  };
}

function draw() {
  drawBackdrop(ctx, g);
  drawBoard(ctx, g, boardUi());
  const unit = activeUnit(g);
  ui.busy = isBusy();
  ui.canUndo = Boolean(unit && unit.side === 'player' && !unit.acted
    && (unit.x !== unit.startX || unit.y !== unit.startY));
  ui.forecastKind = ui.forecastKind || 'attack';
  if (g.screen === 'title') buttons = drawTitle(ctx, g, ui);
  else if (g.screen === 'help') { drawHud(ctx, g, ui); buttons = drawHelp(ctx, g, ui); }
  else if (g.screen === 'chapterEnd') { drawHud(ctx, g, ui); buttons = drawChapterEnd(ctx, g, ui); }
  else if (g.screen === 'defeat') { drawHud(ctx, g, ui); buttons = drawDefeat(ctx, g, ui); }
  else buttons = drawHud(ctx, g, ui);
  drawBanner(ctx, g);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

// --- Boot ------------------------------------------------------------------
startChapter(g, 0);
g.screen = 'title';
g.turnIndex = 0;
g.activeId = g.order[0];
logLine(g, 'The ash host holds the ford. Raise the banner.');

if (shot && SHOT_NAMES.includes(shot)) {
  const byName = (name) => g.units.find((u) => u.name === name);
  stageShot(shot, {
    g,
    beginChapter: (i) => { startChapter(g, i); g.screen = 'battle'; queue = []; aiPending = false; },
    place: (name, x, y) => { const u = byName(name); u.x = x; u.y = y; u.px = x; u.py = y; },
    hurt: (name, hp) => { byName(name).hp = hp; },
    activate: (name) => {
      const u = byName(name);
      g.turnIndex = g.order.indexOf(u.id);
      g.activeId = u.id;
      beginActivation(g, u);
      u.cooldown = 0;
      ui.cursor = { x: u.x, y: u.y };
    },
    showForecast: (a, d) => showForecast(byName(a), byName(d)),
    log: (line) => logLine(g, line),
    hover: (x, y) => { ui.hover = { x, y }; },
    blast: (x, y) => {
      for (const [cx, cy] of [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        burst(cx, cy, '#ff9a3d', 10, 90);
        ring(cx, cy, 'rgba(255,150,60,0.95)', 40);
      }
      g.effects.forEach((e) => { e.t = e.life * 0.12; });
    },
    floater: (x, y, text, color) => {
      floaterAt(x, y, text, color, 26);
      g.floaters[g.floaters.length - 1].t = 0.08;
    },
    danger: (on) => { ui.dangerOn = on; },
    burn: (name) => { byName(name).burn = 2; },
    guard: (name) => { byName(name).guard = 2; },
    fellAllEnemies: () => {
      for (const u of g.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    },
  });
  g.banner = null;
  g.bannerT = 0;
}

attachInput(canvas, {
  getButtons: () => buttons,
  onButton,
  onTileClick,
  onKey,
  onHover: (tile, point) => {
    ui.hover = tile;
    ui.showCursor = false;
    ui.hoverButton = point
      ? (buttons.find((b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) || {}).id || null
      : null;
    if (tile && g.screen === 'battle' && !g.forecast) {
      const u = unitAt(g, tile.x, tile.y);
      ui.inspected = u && u.id !== g.activeId ? u : null;
    }
    canvas.style.cursor = ui.hoverButton ? 'pointer' : 'default';
  },
});

// Handle for automated play-testing; harmless in the shipped game.
window.__ashen = { g, ui, onTileClick, onButton, onKey, resetCampaign, activeUnit: () => activeUnit(g) };

requestAnimationFrame(frame);
