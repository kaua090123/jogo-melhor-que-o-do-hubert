import type { WorldCollider } from '../world/worldBuilder';

export function resolveCircleCollisions(
  x: number,
  z: number,
  radius: number,
  colliders: WorldCollider[]
): { x: number; z: number } {
  let nx = Math.max(-56, Math.min(56, x));
  let nz = Math.max(-90, Math.min(86, z));

  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders) {
      if (c.height <= 0) continue;
      if (c.type === 'circle') {
        const dx = nx - c.x;
        const dz = nz - c.z;
        const minDist = radius + c.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.001;
          const push = minDist - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
        }
      } else {
        const closestX = Math.max(c.x - c.halfW, Math.min(nx, c.x + c.halfW));
        const closestZ = Math.max(c.z - c.halfD, Math.min(nz, c.z + c.halfD));
        const dx = nx - closestX;
        const dz = nz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = radius - dist;
            nx += (dx / dist) * push;
            nz += (dz / dist) * push;
          } else {
            // Inside AABB: push out shortest axis
            const ox = c.halfW + radius - Math.abs(nx - c.x);
            const oz = c.halfD + radius - Math.abs(nz - c.z);
            if (ox < oz) {
              nx += nx >= c.x ? ox : -ox;
            } else {
              nz += nz >= c.z ? oz : -oz;
            }
          }
        }
      }
    }
  }
  return { x: nx, z: nz };
}

/**
 * Ray-march segment from target (tx, tz) to desired camera (cx, cz)
 * against blocking world colliders to keep camera outside solid walls.
 */
export function clampCameraAgainstWalls(
  tx: number,
  ty: number,
  tz: number,
  cx: number,
  cy: number,
  cz: number,
  colliders: WorldCollider[]
): { x: number; y: number; z: number } {
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const px = tx + (cx - tx) * t;
    const py = ty + (cy - ty) * t;
    const pz = tz + (cz - tz) * t;
    for (const c of colliders) {
      if (!c.blocksCamera) continue;
      if (py > c.height + 0.2) continue;
      if (c.type === 'circle') {
        const d = Math.hypot(px - c.x, pz - c.z);
        if (d < c.radius + 0.25) {
          const safeT = Math.max(0.18, (i - 1) / steps);
          return {
            x: tx + (cx - tx) * safeT,
            y: ty + (cy - ty) * safeT,
            z: tz + (cz - tz) * safeT,
          };
        }
      } else {
        if (Math.abs(px - c.x) < c.halfW + 0.2 && Math.abs(pz - c.z) < c.halfD + 0.2) {
          const safeT = Math.max(0.18, (i - 1) / steps);
          return {
            x: tx + (cx - tx) * safeT,
            y: ty + (cy - ty) * safeT,
            z: tz + (cz - tz) * safeT,
          };
        }
      }
    }
  }
  return { x: cx, y: cy, z: cz };
}
