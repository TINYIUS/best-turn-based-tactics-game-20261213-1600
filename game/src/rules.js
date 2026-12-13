// The tactics rules: movement over terrain, attack forecasts (hit, damage,
// crit, counter, and *why*), flanking, high ground, cover, status effects
// and every class special. The AI and the player both play by these.

import { COLS, ROWS, TERRAIN } from './config.js';
import { aliveSide, logLine, unitAt } from './state.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (g, x, y) => TERRAIN[g.map[y][x]];
export const terrainChar = (g, x, y) => g.map[y][x];

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Dijkstra over terrain costs. Enemies block the path entirely; allies may
// be passed through but not stopped on. Returns Map key -> {x,y,cost,prev}.
export function reachableTiles(g, unit) {
  const out = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  out.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of DIRS) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const step = terrainAt(g, x, y).cost;
      if (!Number.isFinite(step)) continue;
      const occupant = unitAt(g, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > unit.moveLeft) continue;
      const k = key(x, y);
      if (out.has(k) && out.get(k).cost <= cost) continue;
      const node = { x, y, cost, prev: cur };
      out.set(k, node);
      frontier.push(node);
    }
  }
  // Cannot end on an occupied tile.
  for (const [k, node] of [...out]) {
    const occ = unitAt(g, node.x, node.y);
    if (occ && occ.id !== unit.id) out.delete(k);
  }
  return out;
}

export function pathTo(node) {
  const path = [];
  let cur = node;
  while (cur) { path.unshift({ x: cur.x, y: cur.y }); cur = cur.prev; }
  return path;
}

export function inRange(unit, target, from = unit) {
  const d = Math.abs(from.x - target.x) + Math.abs(from.y - target.y);
  return d >= unit.range[0] && d <= unit.range[1];
}

// Tiles a unit could attack from where it stands (for the range overlay).
export function attackTiles(g, unit, from = unit) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(from.x - x) + Math.abs(from.y - y);
    if (d >= unit.range[0] && d <= unit.range[1]) tiles.push({ x, y });
  }
  return tiles;
}

function flankBonus(g, attacker, defender) {
  // An ally of the attacker standing beside the defender opens the guard.
  const helper = g.units.some((u) =>
    u.alive && u.side === attacker.side && u.id !== attacker.id &&
    Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1);
  return helper ? { hit: 15, dmg: 1 } : { hit: 0, dmg: 0 };
}

export function chargeBonus(attacker) {
  return attacker.cls === 'rider' && attacker.movedTiles >= 3 ? 3 : 0;
}

// Full forecast for one attack, including the counter if the defender can
// reach back. `notes` explains every modifier, so a miss never feels rigged.
export function forecastAttack(g, attacker, defender, opts = {}) {
  const terr = terrainAt(g, defender.x, defender.y);
  const high = terrainChar(g, attacker.x, attacker.y) === 'H';
  const flank = flankBonus(g, attacker, defender);
  const charge = chargeBonus(attacker);
  const notes = [];
  if (terr.evade) notes.push(`${terr.name} cover −${terr.evade}% hit`);
  if (terr.def) notes.push(`${terr.name} +${terr.def} DEF`);
  if (high) notes.push('High ground +10% hit, +2 dmg');
  if (flank.hit) notes.push('Flanked +15% hit, +1 dmg');
  if (charge) notes.push('Charge +3 dmg');
  if (defender.guard > 0) notes.push('Guarded +3 DEF');
  const hit = clamp(85 + attacker.acc - defender.eva - terr.evade + (high ? 10 : 0) + flank.hit, 30, 100);
  const dmg = Math.max(1,
    attacker.atk + (high ? 2 : 0) + flank.dmg + charge
    - defender.def - terr.def - (defender.guard > 0 ? 3 : 0)
    + (opts.dmgBonus || 0));
  const crit = attacker.crit + (flank.hit ? 5 : 0);
  let counter = null;
  if (!opts.noCounter && inRange(defender, attacker)) {
    const cTerr = terrainAt(g, attacker.x, attacker.y);
    const cHigh = terrainChar(g, defender.x, defender.y) === 'H';
    counter = {
      hit: clamp(85 + defender.acc - attacker.eva - cTerr.evade + (cHigh ? 10 : 0), 30, 100),
      dmg: Math.max(1, defender.atk + (cHigh ? 2 : 0) - attacker.def - cTerr.def - (attacker.guard > 0 ? 3 : 0)),
    };
  }
  return { attacker, defender, hit, dmg, crit, counter, notes, lethal: dmg >= defender.hp };
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Resolve one strike. Returns an event the painter turns into motion, sound
// and floating text; the log line always says why it landed or missed.
export function resolveStrike(g, attacker, defender, opts = {}) {
  const f = forecastAttack(g, attacker, defender, opts);
  const roll = g.rng.next() * 100;
  if (roll >= f.hit) {
    const terr = terrainAt(g, defender.x, defender.y);
    const why = terr.evade ? `${terr.name.toLowerCase()} cover` : 'a quick sidestep';
    logLine(g, `${attacker.name} misses ${defender.name} — ${why}. (${f.hit}%)`);
    return { kind: 'miss', attacker, defender, why, forecast: f };
  }
  const crit = g.rng.chance(f.crit);
  const dmg = crit ? Math.round(f.dmg * 1.5) : f.dmg;
  defender.hp -= dmg;
  defender.flash = 1;
  const died = defender.hp <= 0;
  if (died) killUnit(g, defender, attacker);
  logLine(g, `${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' — CRITICAL' : ''}${died ? '. ' + defender.name + ' falls!' : '.'}`);
  return { kind: crit ? 'crit' : 'hit', attacker, defender, dmg, died, forecast: f };
}

export function killUnit(g, unit, killer) {
  unit.hp = 0;
  unit.alive = false;
  if (unit.side === 'enemy') {
    g.kills++; if (g.chapterStats) g.chapterStats.kills++;
    g.renown += unit.cls === 'captain' ? 60 : 20;
  } else {
    g.losses++;
  }
  if (killer && killer.side === 'player') g.renown += 5;
}

export function healUnit(g, healer, target, amount) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  target.flash = 0.6;
  logLine(g, `${healer.name} mends ${target.name} for ${healed} HP.`);
  return healed;
}

// --- Specials -------------------------------------------------------------
// Targeting shape per class, shared by input, AI and the overlay painter.
export function specialTargeting(unit) {
  switch (unit.cls) {
    case 'knight': case 'rider': case 'brute': case 'captain':
      return { kind: 'self' };
    case 'archer': return { kind: 'tile', min: 2, max: 4, splash: true };
    case 'mage': return { kind: 'tile', min: 1, max: 3, splash: true };
    case 'mender': return { kind: 'ally', min: 0, max: 3 };
    case 'slinger': case 'hexer': case 'wolf':
      return { kind: 'enemy', min: unit.range[0], max: unit.range[1] };
    default: return { kind: 'self' };
  }
}

export function specialTiles(g, unit) {
  const t = specialTargeting(unit);
  if (t.kind === 'self') return [{ x: unit.x, y: unit.y }];
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(unit.x - x) + Math.abs(unit.y - y);
    if (d < t.min || d > t.max) continue;
    const occ = unitAt(g, x, y);
    if (t.kind === 'ally' && !(occ && occ.side === unit.side)) continue;
    if (t.kind === 'enemy' && !(occ && occ.side !== unit.side)) continue;
    tiles.push({ x, y });
  }
  return tiles;
}

// Execute a special at a tile. Returns a list of strike/heal events.
export function executeSpecial(g, unit, tile) {
  const events = [];
  const at = (x, y) => unitAt(g, x, y);
  switch (unit.cls) {
    case 'knight': {
      for (const u of g.units) {
        if (u.alive && u.side === unit.side && dist(u, unit) <= 1) {
          u.guard = Math.max(u.guard, 2);
          events.push({ kind: 'buff', target: u, text: 'GUARD' });
        }
      }
      logLine(g, `${unit.name} raises the Bulwark — nearby allies are guarded.`);
      break;
    }
    case 'rider': {
      unit.moveLeft += 3;
      unit.atk += 0; // charge bonus comes from tiles actually ridden
      events.push({ kind: 'buff', target: unit, text: '+3 MOVE' });
      logLine(g, `${unit.name} spurs into a Swift Gallop (+3 move).`);
      break;
    }
    case 'brute': {
      logLine(g, `${unit.name} slams the ground!`);
      for (const u of [...g.units]) {
        if (u.alive && u.side !== unit.side && dist(u, unit) === 1) {
          events.push(resolveStrike(g, unit, u, { noCounter: true, dmgBonus: -2 }));
        }
      }
      break;
    }
    case 'captain': {
      for (const u of g.units) {
        if (u.alive && u.side === unit.side && u.hp < u.maxHp && dist(u, unit) <= 3) {
          const healed = healUnit(g, unit, u, 8);
          events.push({ kind: 'heal', target: u, dmg: healed });
        }
      }
      logLine(g, `${unit.name} rallies the ash host.`);
      break;
    }
    case 'archer': case 'mage': {
      const isMage = unit.cls === 'mage';
      logLine(g, isMage ? `${unit.name} calls an Ember Nova!` : `${unit.name} looses Arrow Rain!`);
      const cells = [tile, ...DIRS.map(([dx, dy]) => ({ x: tile.x + dx, y: tile.y + dy }))]
        .filter((c) => inBoard(c.x, c.y));
      for (const c of cells) {
        const occ = at(c.x, c.y);
        events.push({ kind: 'blast', x: c.x, y: c.y, mage: isMage });
        if (occ && occ.side !== unit.side) {
          const ev = resolveStrike(g, unit, occ, { noCounter: true, dmgBonus: c === tile ? 0 : -3 });
          if (isMage && occ.alive && ev.kind !== 'miss') occ.burn = Math.max(occ.burn, 2);
          events.push(ev);
        }
      }
      break;
    }
    case 'mender': {
      const target = at(tile.x, tile.y);
      if (target) {
        const healed = healUnit(g, unit, target, 12);
        target.burn = 0; target.slow = 0;
        events.push({ kind: 'heal', target, dmg: healed });
      }
      break;
    }
    case 'slinger': case 'hexer': case 'wolf': {
      const target = at(tile.x, tile.y);
      if (target) {
        const bonus = unit.cls === 'wolf' ? 3 : -1;
        const ev = resolveStrike(g, unit, target, { noCounter: unit.cls !== 'wolf', dmgBonus: bonus });
        if (target.alive && ev.kind !== 'miss') {
          if (unit.cls === 'slinger') target.slow = Math.max(target.slow, 1);
          if (unit.cls === 'hexer') { target.burn = Math.max(target.burn, 2); target.slow = Math.max(target.slow, 1); }
        }
        events.push(ev);
      }
      break;
    }
  }
  unit.cooldown = ({ knight: 3, archer: 3, mage: 3, mender: 2, rider: 3, brute: 3, slinger: 3, hexer: 3, wolf: 2, captain: 3 })[unit.cls];
  return events;
}

// Start-of-activation upkeep: burn ticks, guard fades, cooldowns cool.
export function beginActivation(g, unit) {
  unit.moveLeft = Math.max(1, unit.move - (unit.slow > 0 ? 2 : 0));
  if (unit.slow > 0) unit.slow--;
  unit.movedTiles = 0;
  unit.acted = false;
  unit.startX = unit.x; unit.startY = unit.y; unit.startMoveLeft = unit.moveLeft;
  if (unit.cooldown > 0) unit.cooldown--;
  if (unit.guard > 0) unit.guard--;
  const events = [];
  if (unit.burn > 0 && unit.alive) {
    unit.burn--;
    unit.hp -= 3;
    unit.flash = 1;
    logLine(g, `${unit.name} burns for 3.`);
    events.push({ kind: 'burn', target: unit, dmg: 3 });
    if (unit.hp <= 0) {
      killUnit(g, unit, null);
      logLine(g, `${unit.name} falls to the flames!`);
      events[0].died = true;
    }
  }
  return events;
}

export function battleOutcome(g) {
  if (aliveSide(g, 'enemy').length === 0) return 'won';
  if (aliveSide(g, 'player').length === 0) return 'lost';
  return null;
}
