export interface Position {
  x: number;
  y: number;
  z: number;
}

/** Blends two steps, unless the object jumped, as in the cut from orbit to the atmosphere. */
export function interpolatePosition(
  from: Position,
  to: Position,
  alpha: number,
  maxJump: number,
): Position {
  const jumped =
    Math.abs(to.x - from.x) > maxJump ||
    Math.abs(to.y - from.y) > maxJump ||
    Math.abs(to.z - from.z) > maxJump;
  if (jumped) return { x: to.x, y: to.y, z: to.z };
  return {
    x: from.x + (to.x - from.x) * alpha,
    y: from.y + (to.y - from.y) * alpha,
    z: from.z + (to.z - from.z) * alpha,
  };
}
