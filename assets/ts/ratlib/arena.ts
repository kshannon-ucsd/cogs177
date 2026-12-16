// The environment: a square box with four walls. Units are metres, origin bottom-left, y up
// (the same as RatInABox's default 1 m x 1 m Environment).
// Later: a rectangle you can stretch (grid-cell demo) or walls inside the box go here.

export interface Arena {
  width: number;
  height: number;
}

/** A wall seen from a point: how far away it is, and its normal pointing into the box. */
export interface WallView {
  distance: number;
  nx: number;
  ny: number;
}

export function squareBox(size = 1): Arena {
  return { width: size, height: size };
}

/** Distance to each of the four walls from (x, y), with each wall's inward normal. */
export function wallsFrom(arena: Arena, x: number, y: number): WallView[] {
  return [
    { distance: x, nx: 1, ny: 0 }, // left
    { distance: arena.width - x, nx: -1, ny: 0 }, // right
    { distance: y, nx: 0, ny: 1 }, // bottom
    { distance: arena.height - y, nx: 0, ny: -1 }, // top
  ];
}

export function inside(arena: Arena, x: number, y: number): boolean {
  return x >= 0 && x <= arena.width && y >= 0 && y <= arena.height;
}
