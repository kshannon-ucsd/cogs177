// Cell models. Each one turns where the rat is (or which way it faces) into a firing rate,
// the same way RatInABox's Neurons classes do, so a demo and its notebook agree.
//
// Later, with the same shape (a rates function plus spikes):
// - Head-direction cells (week 3): von Mises tuning around a preferred heading,
//   like RatInABox's HeadDirectionCells. Needs the rat's heading, not its position.
// - Grid cells (week 4): three cosine gratings 60 degrees apart, like RatInABox's GridCells.

import type { Arena } from "./arena";
import type { Rng } from "./rng";

export interface PlaceCells {
  n: number;
  /** Field centres, metres: x of cell i at [2i], y at [2i + 1]. */
  centers: Float64Array;
  /** Field width (the Gaussian's standard deviation), metres. RatInABox: widths, default 0.2. */
  width: number;
  /** Peak firing rate, Hz. RatInABox: max_fr. */
  maxRate: number;
  /** Firing rate far from the field, Hz. RatInABox: min_fr. */
  minRate: number;
}

/** n Gaussian place cells with centres scattered at random over the box (RatInABox's default). */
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

/** Every cell's firing rate (Hz) with the rat at (x, y). Writes into `out` and returns it. */
export function placeRates(cells: PlaceCells, x: number, y: number, out = new Float64Array(cells.n)): Float64Array {
  const twoVar = 2 * cells.width * cells.width;
  for (let i = 0; i < cells.n; i++) {
    const dx = x - cells.centers[2 * i];
    const dy = y - cells.centers[2 * i + 1];
    out[i] = cells.minRate + (cells.maxRate - cells.minRate) * Math.exp(-(dx * dx + dy * dy) / twoVar);
  }
  return out;
}

/** Poisson spikes for one short time step: out[i] is 1 if cell i fired in the last dt seconds. */
export function poissonSpikes(rates: Float64Array, dt: number, rng: Rng, out = new Uint8Array(rates.length)): Uint8Array {
  for (let i = 0; i < rates.length; i++) {
    out[i] = rng.next() < 1 - Math.exp(-rates[i] * dt) ? 1 : 0;
  }
  return out;
}
