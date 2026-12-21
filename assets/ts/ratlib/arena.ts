// The box the rat runs in, with four walls. Units are meters, with the origin at the bottom left and
// y pointing up, the same as RatInABox's default 1 m x 1 m Environment.
// A stretchable rectangle for the grid-cell demo, or walls inside the box, would be added here.

export interface Arena {
  width: number;
  height: number;
}

/** How far a wall is from a point, and the wall's normal, which points into the box. */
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
