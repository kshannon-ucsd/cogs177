// A rate map shows how fast a cell fires in each part of the box. The box is split into bins, and
// each bin adds up the time the rat spent there, called occupancy, and the spikes. Both are smoothed
// a little and then divided. Bins the rat never visited stay NaN and are drawn blank.

import type { Arena } from "./arena";

export class RateMap {
  readonly bins: number;
  /** Seconds spent in each bin. */
  readonly occupancy: Float64Array;
  /** Spike counts. Cell c, bin b is at [c * bins * bins + b]. */
  readonly spikes: Float64Array;
  private readonly arena: Arena;

  constructor(arena: Arena, nCells: number, bins = 25) {
    this.arena = arena;
    this.bins = bins;
    this.occupancy = new Float64Array(bins * bins);
    this.spikes = new Float64Array(nCells * bins * bins);
  }

  /** Index of the bin under (x, y). Row 0 is the bottom of the box. */
  binAt(x: number, y: number): number {
    const n = this.bins;
    const col = Math.min(n - 1, Math.max(0, Math.floor((x / this.arena.width) * n)));
    const row = Math.min(n - 1, Math.max(0, Math.floor((y / this.arena.height) * n)));
    return row * n + col;
  }

  /** Records dt seconds spent at (x, y) and which cells spiked during that time. */
  add(x: number, y: number, dt: number, spiked: Uint8Array): void {
    const b = this.binAt(x, y);
    const size = this.bins * this.bins;
    this.occupancy[b] += dt;
    for (let c = 0; c < spiked.length; c++) {
      if (spiked[c]) this.spikes[c * size + b] += 1;
    }
  }

  /** One cell's firing rate in each bin in Hz, smoothed by a Gaussian whose standard deviation is `smooth` bins. */
  rates(cell: number, smooth = 1): Float64Array {
    const size = this.bins * this.bins;
    const spikes = this.spikes.subarray(cell * size, (cell + 1) * size);
    const s = blur(spikes, this.bins, smooth);
    const t = blur(this.occupancy, this.bins, smooth);
    const out = new Float64Array(size);
    for (let b = 0; b < size; b++) {
      out[b] = this.occupancy[b] > 0 && t[b] > 0 ? s[b] / t[b] : NaN;
    }
    return out;
  }
}

/** Separable Gaussian blur of an n x n grid. */
function blur(grid: ArrayLike<number>, n: number, sigma: number): Float64Array {
  const out = Float64Array.from(grid);
  if (sigma <= 0) return out;
  const r = Math.ceil(3 * sigma);
  const kernel: number[] = [];
  for (let k = -r; k <= r; k++) kernel.push(Math.exp(-(k * k) / (2 * sigma * sigma)));

  const pass = (src: Float64Array, horizontal: boolean): Float64Array => {
    const dst = new Float64Array(n * n);
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        let sum = 0;
        for (let k = -r; k <= r; k++) {
          const rr = horizontal ? row : row + k;
          const cc = horizontal ? col + k : col;
          if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
          sum += kernel[k + r] * src[rr * n + cc];
        }
        dst[row * n + col] = sum;
      }
    }
    return dst;
  };
  return pass(pass(out, true), false);
}
