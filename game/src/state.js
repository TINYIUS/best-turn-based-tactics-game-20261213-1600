// Campaign and battle state: who is on the field, whose activation it is,
// and the turn-order queue built from unit speed. Pure data plus small
// constructors — the rules engine and the painter read this, never invent it.

import { CHAPTERS, CLASSES, DIFFICULTIES, ROSTER } from './config.js';
import { makeRng } from './rng.js';

let nextId = 1;

export function makeUnit(cls, name, side, x, y, difficulty) {
  const c = CLASSES[cls];
  const hpScale = side === 'enemy' ? DIFFICULTIES[difficulty].enemyHp : 1;
  const atkBonus = side === 'enemy' ? DIFFICULTIES[difficulty].enemyAtk : 0;
  const maxHp = Math.round(c.hp * hpScale);
  return {
    id: nextId++, cls, name, side, x, y,
    hp: maxHp, maxHp,
    atk: c.atk + atkBonus, def: c.def, move: c.move, speed: c.speed,
    range: [...c.range], acc: c.acc, eva: c.eva, crit: c.crit,
    moveLeft: 0, movedTiles: 0, acted: false, cooldown: 0,
    burn: 0, guard: 0, slow: 0,
    alive: true, flash: 0, lungeX: 0, lungeY: 0,
    px: x, py: y, // painted position, eases toward x/y while walking
    startX: x, startY: y, startMoveLeft: 0,
  };
}

export function newCampaign(seed, difficulty = 'banner') {
  return {
    seed, difficulty,
    rng: makeRng(seed),
    chapter: 0,
    screen: 'title', // title | battle | chapterEnd | victory | defeat | help
    units: [], map: [], order: [], turnIndex: 0, round: 1,
    activeId: null, mode: 'move', // move | attack | special | forecast
    hover: null, cursor: { x: 1, y: 3 }, forecast: null, forecastKind: null,
    beaconClaimed: false, renown: 0, kills: 0, losses: 0,
    log: [], effects: [], floaters: [], projectiles: [],
    anim: null, aiTimer: 0, banner: null, bannerT: 0, shake: 0,
    time: 0, muted: false, startedAt: 0, chapterStats: null,
    carriedHp: null, // player hp carried between chapters, by roster index
  };
}

export function chapterDef(g) {
  return CHAPTERS[g.chapter];
}

export function startChapter(g, index) {
  g.chapter = index;
  const def = CHAPTERS[index];
  g.map = def.map.map((row) => row.split(''));
  g.units = [];
  ROSTER.forEach((r, i) => {
    const [x, y] = def.spawns[i];
    const u = makeUnit(r.cls, r.name, 'player', x, y, g.difficulty);
    if (g.carriedHp && g.carriedHp[i] != null) {
      // Survivors keep their wounds, softened by a night's rest.
      u.hp = Math.min(u.maxHp, Math.max(6, g.carriedHp[i] + 8));
    }
    g.units.push(u);
  });
  for (const [cls, name, x, y] of def.enemies) {
    g.units.push(makeUnit(cls, name, 'enemy', x, y, g.difficulty));
  }
  g.round = 1;
  g.beaconClaimed = false;
  g.forecast = null;
  g.mode = 'move';
  g.effects = []; g.floaters = []; g.projectiles = []; g.anim = null;
  g.chapterStats = { kills: 0, rounds: 1, beacon: false };
  buildOrder(g);
  g.turnIndex = -1;
  logLine(g, def.title);
  logLine(g, def.objective);
}

export function buildOrder(g) {
  g.order = g.units
    .filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1))
    .map((u) => u.id);
}

export function unitById(g, id) {
  return g.units.find((u) => u.id === id) || null;
}

export function activeUnit(g) {
  return unitById(g, g.activeId);
}

export function unitAt(g, x, y) {
  return g.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function aliveSide(g, side) {
  return g.units.filter((u) => u.alive && u.side === side);
}

export function logLine(g, text) {
  g.log.push(text);
  if (g.log.length > 40) g.log.shift();
}
