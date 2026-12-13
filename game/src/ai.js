// Enemy planning. For every tile the unit can reach, score the best attack
// (or special, or heal) available from there: expected damage, kill value,
// counter risk, cover, and how exposed the tile is to the player's reach.
// The best plan wins; ties break toward the player's weakest unit.

import { CLASSES } from './config.js';
import { aliveSide, unitAt } from './state.js';
import {
  attackTiles, dist, forecastAttack, inRange, key, pathTo,
  reachableTiles, specialTargeting, terrainAt,
} from './rules.js';

function exposure(g, unit, x, y) {
  // Rough danger: player units whose move+range could reach this tile.
  let danger = 0;
  for (const p of aliveSide(g, 'player')) {
    const reach = p.move + p.range[1];
    if (Math.abs(p.x - x) + Math.abs(p.y - y) <= reach) danger += p.atk * 0.35;
  }
  return danger;
}

function attackScore(g, unit, from, target) {
  const ghost = { ...unit, x: from.x, y: from.y };
  const f = forecastAttack(g, ghost, target);
  let score = (f.hit / 100) * f.dmg * 2.2;
  if (f.dmg >= target.hp) score += 26; // secure the kill
  if (target.cls === 'mender' || target.cls === 'mage') score += 5;
  score += (1 - target.hp / target.maxHp) * 7; // finish the wounded
  if (f.counter) score -= (f.counter.hit / 100) * f.counter.dmg * 1.1;
  return score;
}

export function planEnemyTurn(g, unit) {
  const reach = reachableTiles(g, unit);
  const players = aliveSide(g, 'player');
  const spec = specialTargeting(unit);
  let best = null;

  const consider = (plan) => {
    if (!best || plan.score > best.score) best = plan;
  };

  for (const node of reach.values()) {
    const from = { x: node.x, y: node.y };
    const terr = terrainAt(g, node.x, node.y);
    const ground = terr.def * 1.6 + terr.evade * 0.05 - exposure(g, unit, node.x, node.y) * 0.5;
    const nearest = Math.min(...players.map((p) => Math.abs(p.x - node.x) + Math.abs(p.y - node.y)));

    // Plain attacks from here.
    for (const p of players) {
      if (!inRange(unit, p, from)) continue;
      consider({
        kind: 'attack', node, target: p,
        score: attackScore(g, unit, from, p) + ground - node.cost * 0.15,
      });
    }

    // Specials, when off cooldown and clearly worth it.
    if (unit.cooldown === 0) {
      if (unit.cls === 'captain') {
        const wounded = aliveSide(g, 'enemy').filter((u) => u.hp < u.maxHp - 3 && Math.abs(u.x - node.x) + Math.abs(u.y - node.y) <= 3);
        if (wounded.length >= 2) consider({ kind: 'special', node, tile: from, score: 18 + wounded.length * 5 + ground });
      } else if (unit.cls === 'brute') {
        const adjacent = players.filter((p) => Math.abs(p.x - node.x) + Math.abs(p.y - node.y) === 1);
        if (adjacent.length >= 2) consider({ kind: 'special', node, tile: from, score: 16 + adjacent.length * 6 + ground });
      } else if (spec.kind === 'enemy') {
        for (const p of players) {
          const d = Math.abs(p.x - node.x) + Math.abs(p.y - node.y);
          if (d >= spec.min && d <= spec.max) {
            const bonus = unit.cls === 'wolf' ? 9 : 6; // slow / burn value
            consider({ kind: 'special', node, tile: { x: p.x, y: p.y }, target: p, score: attackScore(g, unit, from, p) + bonus + ground });
          }
        }
      }
    }

    // Advancing without attacking: close the distance, prefer cover, and
    // ranged units keep a respectful gap instead of walking into melee.
    const wantsGap = unit.range[0] >= 2 ? 2.5 : 0;
    const advance = -Math.abs(nearest - wantsGap) * 2.4 + ground;
    consider({ kind: 'wait', node, score: advance - 4 });
  }

  if (!best) return { kind: 'wait', path: [{ x: unit.x, y: unit.y }], cost: 0 };
  return { ...best, path: pathTo(best.node), cost: best.node.cost };
}

// Tiles the player threatens next activation, for the danger overlay (key D).
export function threatenedTiles(g) {
  const set = new Set();
  for (const e of aliveSide(g, 'enemy')) {
    const reach = reachableTiles(g, { ...e, moveLeft: e.move });
    for (const node of reach.values()) {
      for (const t of attackTiles(g, e, node)) set.add(key(t.x, t.y));
    }
  }
  return set;
}

export function classTitle(cls) {
  return CLASSES[cls].title;
}

export function nearestPlayer(g, unit) {
  return aliveSide(g, 'player').sort((a, b) => dist(a, unit) - dist(b, unit))[0] || null;
}

export { unitAt };
