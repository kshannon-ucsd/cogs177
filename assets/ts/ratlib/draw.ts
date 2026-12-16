// Canvas 2D drawing: the box, the rat's path, spikes and heatmaps.
// Everything is drawn in metres through a View, which maps the arena onto the canvas (y up).

import type { Arena } from "./arena";

export const colors = {
  navy: "#182b49",
  gold: "#ffcd00",
  path: "#cbd5e1",
  spike: "#dc2626",
  wall: "#334155",
  empty: "#f1f5f9",
};

export interface View {
  ctx: CanvasRenderingContext2D;
  /** Canvas size in CSS pixels. */
  width: number;
  height: number;
  /** Pixels per metre. */
  scale: number;
  px(x: number): number;
  py(y: number): number;
}

/**
 * Sizes the canvas for the screen (sharp on high-DPI displays), clears it, and returns a View
 * that fits the arena inside with `pad` pixels to spare.
 */
export function viewFor(canvas: HTMLCanvasElement, arena: Arena, pad = 8): View {
  const ctx = canvas.getContext("2d")!;
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 300;
  const height = canvas.clientHeight || width;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const scale = Math.min((width - 2 * pad) / arena.width, (height - 2 * pad) / arena.height);
  const left = (width - scale * arena.width) / 2;
  const top = (height - scale * arena.height) / 2;
  return {
    ctx,
    width,
    height,
    scale,
    px: (x) => left + x * scale,
    py: (y) => top + (arena.height - y) * scale,
  };
}

export function drawBox(v: View, arena: Arena): void {
  v.ctx.strokeStyle = colors.wall;
  v.ctx.lineWidth = 2;
  v.ctx.strokeRect(v.px(0), v.py(arena.height), arena.width * v.scale, arena.height * v.scale);
}

/** A line through the points (xs[i], ys[i]). */
export function drawPath(v: View, xs: ArrayLike<number>, ys: ArrayLike<number>, color = colors.path, lineWidth = 1): void {
  if (xs.length < 2) return;
  const { ctx } = v;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(v.px(xs[0]), v.py(ys[0]));
  for (let i = 1; i < xs.length; i++) ctx.lineTo(v.px(xs[i]), v.py(ys[i]));
  ctx.stroke();
}

/** A filled dot at each point, e.g. where a cell spiked. */
export function drawDots(v: View, xs: ArrayLike<number>, ys: ArrayLike<number>, color = colors.spike, radius = 2.5): void {
  const { ctx } = v;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < xs.length; i++) {
    const x = v.px(xs[i]);
    const y = v.py(ys[i]);
    ctx.moveTo(x + radius, y);
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
  }
  ctx.fill();
}

/** The rat: a dot with a short line showing which way it's heading. */
export function drawRat(v: View, x: number, y: number, heading: number): void {
  const { ctx } = v;
  const r = Math.max(5, v.scale * 0.02);
  ctx.strokeStyle = colors.navy;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(v.px(x), v.py(y));
  ctx.lineTo(v.px(x) + 2.2 * r * Math.cos(heading), v.py(y) - 2.2 * r * Math.sin(heading));
  ctx.stroke();
  ctx.fillStyle = colors.navy;
  ctx.beginPath();
  ctx.arc(v.px(x), v.py(y), r, 0, 2 * Math.PI);
  ctx.fill();
}

/** A dashed circle, e.g. a place field's centre and width. */
export function drawCircle(v: View, x: number, y: number, radius: number, color = colors.navy): void {
  const { ctx } = v;
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(v.px(x), v.py(y), radius * v.scale, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

/**
 * An n x n grid of values over the arena (row 0 at the bottom), coloured from 0 to `max`.
 * NaN cells are drawn as empty.
 */
export function drawHeatmap(v: View, arena: Arena, values: ArrayLike<number>, n: number, max: number): void {
  const { ctx } = v;
  const cw = (arena.width / n) * v.scale;
  const ch = (arena.height / n) * v.scale;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const value = values[row * n + col];
      ctx.fillStyle = Number.isNaN(value) ? colors.empty : colormap(max > 0 ? value / max : 0);
      // +0.5 px overlap hides hairline seams between cells.
      ctx.fillRect(v.px((col * arena.width) / n), v.py(((row + 1) * arena.height) / n), cw + 0.5, ch + 0.5);
    }
  }
}

/** A short label in the top-left corner. */
export function drawLabel(v: View, text: string): void {
  const { ctx } = v;
  ctx.font = "12px ui-sans-serif, system-ui, sans-serif";
  ctx.fillStyle = colors.wall;
  ctx.textBaseline = "top";
  ctx.fillText(text, 12, 12);
}

// Viridis, sampled at five points: dark blue (silent) to yellow (firing hard).
const STOPS = [
  [68, 1, 84],
  [59, 82, 139],
  [33, 145, 140],
  [94, 201, 98],
  [253, 231, 37],
];

/** t in [0, 1] to a CSS colour. */
export function colormap(t: number): string {
  const s = Math.min(1, Math.max(0, t)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(s));
  const f = s - i;
  const [r, g, b] = STOPS[i].map((c, k) => Math.round(c + f * (STOPS[i + 1][k] - c)));
  return `rgb(${r},${g},${b})`;
}
