import { CollisionType, type MapConfig } from './types';

export const PLAYER_HALF_W = 5;
export const PLAYER_HALF_H = 5;
export const CORNER_SLIDE_MAX_PX = 4;

export function isCellPassable(
  code: number,
  z: number,
  moveDx = 0,
  moveDy = 0
): boolean {
  switch (code) {
    case CollisionType.WALKABLE:
    case CollisionType.TALL_GRASS:
      return true;
    case CollisionType.LEDGE_SOUTH:
      return z > 0.5 && moveDy >= 0;
    case CollisionType.LEDGE_EAST:
      return z > 0.5 && moveDx >= 0;
    case CollisionType.STREAM_GAP:
      return z > 1.2;
    case CollisionType.SOLID:
    case CollisionType.WATER:
    default:
      return false;
  }
}

export function canOccupyPosition(
  map: MapConfig,
  x: number,
  y: number,
  z: number,
  moveDx = 0,
  moveDy = 0
): boolean {
  const ts = map.tileSize;
  const maxW = map.width * ts;
  const maxH = map.height * ts;

  const left = x - PLAYER_HALF_W;
  const right = x + PLAYER_HALF_W - 0.001;
  const top = y - PLAYER_HALF_H;
  const bottom = y + PLAYER_HALF_H - 0.001;

  if (left < 0 || top < 0 || right >= maxW || bottom >= maxH) {
    return false;
  }

  const minTx = Math.floor(left / ts);
  const maxTx = Math.floor(right / ts);
  const minTy = Math.floor(top / ts);
  const maxTy = Math.floor(bottom / ts);

  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const code = map.layers.collision[ty * map.width + tx];
      if (!isCellPassable(code, z, moveDx, moveDy)) {
        return false;
      }
    }
  }

  // Solid NPC footprints
  for (const npc of map.npcs) {
    const nx = npc.x * ts + ts * 0.5;
    const ny = npc.y * ts + ts * 0.5;
    if (Math.abs(x - nx) < PLAYER_HALF_W + 5 && Math.abs(y - ny) < PLAYER_HALF_H + 5) {
      return false;
    }
  }

  // Solid decorProp footprints (campfires, braziers, barrels, crates, stumps, boulders)
  if (map.decorProps) {
    for (let i = 0; i < map.decorProps.length; i++) {
      const prop = map.decorProps[i];
      const px = prop.x * ts + ts * 0.5;
      const py = prop.y * ts + ts * 0.5;
      if (Math.abs(x - px) < PLAYER_HALF_W + 5 && Math.abs(y - py) < PLAYER_HALF_H + 5) {
        return false;
      }
    }
  }

  return true;
}

export function moveWithCornerSlide(
  map: MapConfig,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number
): { x: number; y: number } {
  let nextX = x;
  let nextY = y;

  // Resolve X axis
  if (dx !== 0) {
    if (canOccupyPosition(map, nextX + dx, nextY, z, dx, 0)) {
      nextX += dx;
    } else if (dy === 0) {
      // Corner slide along Y if overlapping corner by <= 4px
      for (let offset = 1; offset <= CORNER_SLIDE_MAX_PX; offset += 0.5) {
        if (canOccupyPosition(map, nextX + dx, nextY - offset, z, dx, 0)) {
          const nudge = Math.min(offset, Math.abs(dx));
          nextY -= nudge;
          if (canOccupyPosition(map, nextX + dx, nextY, z, dx, 0)) nextX += dx;
          break;
        }
        if (canOccupyPosition(map, nextX + dx, nextY + offset, z, dx, 0)) {
          const nudge = Math.min(offset, Math.abs(dx));
          nextY += nudge;
          if (canOccupyPosition(map, nextX + dx, nextY, z, dx, 0)) nextX += dx;
          break;
        }
      }
    }
  }

  // Resolve Y axis
  if (dy !== 0) {
    if (canOccupyPosition(map, nextX, nextY + dy, z, 0, dy)) {
      nextY += dy;
    } else if (dx === 0) {
      // Corner slide along X if overlapping corner by <= 4px
      for (let offset = 1; offset <= CORNER_SLIDE_MAX_PX; offset += 0.5) {
        if (canOccupyPosition(map, nextX - offset, nextY + dy, z, 0, dy)) {
          const nudge = Math.min(offset, Math.abs(dy));
          nextX -= nudge;
          if (canOccupyPosition(map, nextX, nextY + dy, z, 0, dy)) nextY += dy;
          break;
        }
        if (canOccupyPosition(map, nextX + offset, nextY + dy, z, 0, dy)) {
          const nudge = Math.min(offset, Math.abs(dy));
          nextX += nudge;
          if (canOccupyPosition(map, nextX, nextY + dy, z, 0, dy)) nextY += dy;
          break;
        }
      }
    }
  }

  return { x: nextX, y: nextY };
}

export function nudgeToNearestSafeGround(
  map: MapConfig,
  x: number,
  y: number
): { x: number; y: number } {
  if (canOccupyPosition(map, x, y, 0)) {
    return { x, y };
  }

  const ts = map.tileSize;
  const baseTx = Math.floor(x / ts);
  const baseTy = Math.floor(y / ts);

  let found = false;
  let bestX = 0;
  let bestY = 0;
  let bestDist2 = Number.POSITIVE_INFINITY;
  for (let radius = 1; radius <= 3; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const tx = baseTx + dx;
        const ty = baseTy + dy;
        if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
        const cx = tx * ts + ts * 0.5;
        const cy = ty * ts + ts * 0.5;
        if (canOccupyPosition(map, cx, cy, 0)) {
          const dist2 = (cx - x) * (cx - x) + (cy - y) * (cy - y);
          if (dist2 < bestDist2) {
            found = true;
            bestX = cx;
            bestY = cy;
            bestDist2 = dist2;
          }
        }
      }
    }
    if (found) return { x: bestX, y: bestY };
  }

  return {
    x: map.spawn.x * ts + ts * 0.5,
    y: map.spawn.y * ts + ts * 0.5
  };
}
