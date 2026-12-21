// Cell models. Each one turns the rat's position or heading into a firing rate the same way
// RatInABox's Neurons classes do, so a demo and its notebook agree.
//
// New cell types should follow the same pattern, a rates function plus spikes. Planned ones:
// - Head-direction cells for week 3, with von Mises tuning around a preferred heading like
//   RatInABox's HeadDirectionCells. These need the rat's heading instead of its position.
// - Grid cells for week 4, made of three cosine gratings 60 degrees apart like RatInABox's
//   GridCells. For now the grid-cell demo has its own version in content/demos/grid-cells/demo.ts.

import type { Arena } from "./arena";
import type { Rng } from "./rng";

export interface PlaceCells {
  n: number;
  /** Field centers in meters. Cell i's x is at [2i] and its y at [2i + 1]. */
  centers: Float64Array;
  /** Field width in meters, as the Gaussian's standard deviation. Matches RatInABox's widths, which defaults to 0.2. */
  width: number;
  /** Peak firing rate in Hz. Matches RatInABox's max_fr. */
  maxRate: number;
  /** Firing rate far from the field in Hz. Matches RatInABox's min_fr. */
  minRate: number;
}

/** Makes n Gaussian place cells with centers scattered at random over the box, which is RatInABox's default. */
export function makePlaceCells(
  n: number,
  arena: Arena,
  rng: Rng,
  opts: { width: number; maxRate: number; minRate?: number },
): PlaceCells {
  const centers = new Float64Array(2 * n);
  for (let i = 0; i < n; i++) {
    centers[2 * i] = rng.uniform(0, arena.width);
    centers[2 * i + 1] = rng.uniform(0, arena.height);
  }
  return { n, centers, width: opts.width, maxRate: opts.maxRate, minRate: opts.minRate ?? 0 };
}

/** Every cell's firing rate in Hz with the rat at (x, y). Writes into `out` and returns it. */
export function placeRates(cells: PlaceCells, x: number, y: number, out = new Float64Array(cells.n)): Float64Array {
  const twoVar = 2 * cells.width * cells.width;
  for (let i = 0; i < cells.n; i++) {
    const dx = x - cells.centers[2 * i];
    const dy = y - cells.centers[2 * i + 1];
    out[i] = cells.minRate + (cells.maxRate - cells.minRate) * Math.exp(-(dx * dx + dy * dy) / twoVar);
  }
  return out;
}

/** Draws Poisson spikes for one short time step. out[i] is 1 if cell i fired in the last dt seconds. */
export function poissonSpikes(rates: Float64Array, dt: number, rng: Rng, out = new Uint8Array(rates.length)): Uint8Array {
  for (let i = 0; i < rates.length; i++) {
    out[i] = rng.next() < 1 - Math.exp(-rates[i] * dt) ? 1 : 0;
  }
  return out;
}
