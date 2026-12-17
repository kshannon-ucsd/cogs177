// Rat in a wheel: time cells. Between trials of a memory task a rat runs in a wheel. It stays put,
// yet its hippocampal cells fire one after another across the delay (Pastalkova et al. 2008).
// Left: the rat, the real time into the delay and the time read back from the cells' spikes.
// Right: each cell's firing across the delay, averaged over trials, with the latest spikes.
// The numbers live in index.md (defaults, sliders, presets); this file is the simulation.

import { colormap, colors, makeRng, runDemo, seedFrom, viewFor, type Canvases, type Params, type Sim } from "ts/ratlib";

const DT = 0.02; // s per simulation step
const GAP = 2; // s out in the maze between one delay and the next
const BINS = 60; // time bins across the delay in the heat map
const GUESSES = 100; // moments of the delay the decoder chooses between
const WINDOW = 1; // s of spikes the decoder reads
const GUESS_EVERY = 0.2; // s between guesses
const BASE_RATE = 0.5; // Hz, firing outside a cell's time field
const MAX_SPIKES = 8000; // this trial's spikes kept for drawing
const SPIN = 1.2; // rad/s, the wheel while the rat runs (slow enough not to strobe)
const UNIT = { width: 1, height: 1 }; // viewFor wants an arena; these plots are drawn in pixels
const LUT = Array.from({ length: 101 }, (_, i) => colormap(i / 100));
const SLATE = { light: "#f1f5f9", line: "#cbd5e1", mid: "#94a3b8", text: "#64748b", dark: "#334155" };

type Ctx = CanvasRenderingContext2D;
const fontSize = (s: number) => Math.round(Math.min(17, Math.max(12, s / 28)));

function makeSim(p: Params, canvases: Canvases): Sim {
  const { delay = 15, n_cells = 40, jitter = 0.3, sort = 100, max_rate = 15, seed = 177 } = p;
  const n = Math.max(1, Math.round(n_cells));

  // Each cell's time field: when in the delay it fires hardest (peak, s) and for how long
  // (width, s). Cell i is the i-th to fire. More cells fire early than late, and later
  // fields are wider, as in the recordings.
  const cellRng = makeRng(seedFrom(seed, 1, n));
  const peak = new Float64Array(n);
  const width = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    peak[i] = delay * (0.03 + 0.94 * ((i + cellRng.uniform(0.2, 0.8)) / n) ** 1.4);
    width[i] = 0.3 + 0.1 * peak[i];
  }
  // shuffled[i]: cell i's row in recording order, which says nothing about when it fires.
  const shuffled = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(cellRng.next() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // The decoder knows each cell's usual timing (its field averaged over trials, which jitter
  // widens), so how many spikes to expect in the WINDOW before each candidate moment.
  const logMu = new Float64Array(n * GUESSES);
  const sumMu = new Float64Array(GUESSES);
  for (let i = 0; i < n; i++) {
    const v = width[i] ** 2 + jitter ** 2;
    const amp = ((max_rate - BASE_RATE) * width[i]) / Math.sqrt(v);
    for (let k = 0; k < GUESSES; k++) {
      let mu = 0;
      for (let j = 0; j < 5; j++) {
        const s = ((k + 0.5) * delay) / GUESSES - (WINDOW * (j + 0.5)) / 5 - peak[i];
        mu += (WINDOW / 5) * (BASE_RATE + amp * Math.exp((-s * s) / (2 * v)));
      }
      logMu[i * GUESSES + k] = Math.log(mu);
      sumMu[k] += mu;
    }
  }

  const spikeRng = makeRng(seedFrom(seed, 2));
  const jitterRng = makeRng(seedFrom(seed, 3));
  const shift = new Float64Array(n); // this trial's shift of each field, s
  const spikes = new Float64Array(n * BINS); // spike counts per cell and bin, all trials
  const occ = new Float64Array(BINS); // seconds spent in each bin, all trials
  const ringLen = Math.round(WINDOW / DT);
  const ring = new Uint8Array(ringLen * n); // the last WINDOW of spikes, for the decoder
  const counts = new Float64Array(n);
  const curT = new Float32Array(MAX_SPIKES);
  const curC = new Uint16Array(MAX_SPIKES);
  const row = new Float64Array(BINS);
  let sortNow = sort / 100;
  let trial = 0, t = 0, inWheel = true, gapT = 0, nCur = 0, slot = 0, sinceGuess = 0;
  let guess = NaN, errSum = 0, errN = 0, total = 0, spin = 0, spinRate = SPIN, stride = 0;

  const newTrial = () => {
    trial++;
    [t, gapT, nCur, sinceGuess, guess, inWheel, spinRate] = [0, 0, 0, 0, NaN, true, SPIN];
    ring.fill(0);
    counts.fill(0);
    for (let i = 0; i < n; i++) shift[i] = jitter * jitterRng.normal();
  };
  newTrial();

  // The likeliest moment given the spike counts in the window (Poisson spikes).
  const decode = () => {
    let best = 0;
    let bestLL = -Infinity;
    for (let k = 0; k < GUESSES; k++) {
      let ll = -sumMu[k];
      for (let i = 0; i < n; i++) if (counts[i]) ll += counts[i] * logMu[i * GUESSES + k];
      if (ll > bestLL) {
        bestLL = ll;
        best = k;
      }
    }
    return ((best + 0.5) * delay) / GUESSES;
  };

  const drawWheel = () => {
    const { ctx, width: W, height: H } = viewFor(canvases.wheel, UNIT);
    const S = Math.min(W, H), f = fontSize(S), pad = S * 0.05;
    text(ctx, `Trial ${trial}`, pad, pad, f, SLATE.dark, "left", 600);
    text(ctx, inWheel ? "running in the wheel" : "out in the maze", W - pad, pad, f, SLATE.text, "right");

    // The wheel on its stand, rungs and spokes turning; the rat runs in place at the bottom.
    const cx = W / 2, cy = S * 0.39, R = S * 0.24, foot = cy + 1.2 * R;
    stroke(ctx, SLATE.line, 3, [[cx - 0.6 * R, foot, cx, cy, cx + 0.6 * R, foot], [cx - 0.85 * R, foot, cx + 0.85 * R, foot]]);
    const rungs: number[][] = [];
    for (let j = 0; j < 24; j++) {
      const c = Math.cos(spin + (j * Math.PI) / 12), s = Math.sin(spin + (j * Math.PI) / 12);
      rungs.push([cx + (j % 4 ? 0.9 : 0) * R * c, cy + (j % 4 ? 0.9 : 0) * R * s, cx + R * c, cy + R * s]);
    }
    stroke(ctx, SLATE.line, 1.5, rungs);
    ctx.strokeStyle = SLATE.dark;
    ctx.lineWidth = 2;
    for (const r of [R, 0.9 * R]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, 2 * Math.PI);
      ctx.stroke();
    }
    if (inWheel) drawRunner(ctx, cx, cy + 0.9 * R - 1, R / 10, stride);

    // Real time into the delay; the time read from the cells, with the miss between them in red.
    const x = pad, w = W - 2 * pad, h = Math.max(8, S * 0.03), now = Math.min(t, delay);
    let y = bar(ctx, "Real time", `${now.toFixed(1)} s`, SLATE.mid, x, S * 0.7, w, h, f, now / delay, SLATE.dark);
    const known = !Number.isNaN(guess);
    y = bar(ctx, "Read from the cells", known ? `${guess.toFixed(1)} s` : "…", colors.brand, x, y + 0.7 * f, w, h, f, known ? guess / delay : 0);
    if (known && inWheel) {
      ctx.fillStyle = colors.spike;
      ctx.fillRect(x + (w * Math.min(guess, now)) / delay, y - h, Math.max(1, (w * Math.abs(guess - now)) / delay), h);
    }
    ticks(ctx, delay, x, y + 4, w, f);
  };

  const drawCells = () => {
    const { ctx, width: W, height: H } = viewFor(canvases.cells, UNIT);
    const S = Math.min(W, H), f = fontSize(S);
    const left = 2.2 * f, top = S * 0.04, pw = W - left - S * 0.04, ph = H - top - 3.4 * f;
    const cw = pw / BINS, rh = ph / n;
    const e = sortNow * sortNow * (3 - 2 * sortNow); // eased, so rows glide into place
    const rowY = (i: number) => top + rh * (shuffled[i] + e * (i - shuffled[i]));

    // One row per cell: its rate in each bin over all trials so far (lightly smoothed),
    // scaled to the row's own peak. Bins no trial has reached yet stay blank.
    ctx.fillStyle = colors.empty;
    ctx.fillRect(left, top, pw, ph);
    for (let i = 0; i < n; i++) {
      let max = 0;
      for (let b = 0; b < BINS; b++) {
        let s = 0, o = 0;
        for (let d = Math.max(0, b - 1); d <= Math.min(BINS - 1, b + 1); d++) {
          s += (d === b ? 2 : 1) * spikes[i * BINS + d];
          o += (d === b ? 2 : 1) * occ[d];
        }
        row[b] = occ[b] > 0 ? s / o : -1;
        max = Math.max(max, row[b]);
      }
      for (let b = 0; b < BINS; b++) {
        if (row[b] < 0) continue;
        ctx.fillStyle = LUT[max > 0 ? Math.round((100 * row[b]) / max) : 0];
        ctx.fillRect(left + b * cw, rowY(i), cw + 0.5, rh + 0.5);
      }
    }

    // Spikes from the last second (what the decoder reads) in red, fading over two more.
    const r = Math.min(3, Math.max(1.5, 0.35 * rh)), clock = inWheel ? t : delay + gapT;
    for (const [from, to, alpha] of [[WINDOW, WINDOW + 2, 0.35], [0, WINDOW, 1]]) {
      ctx.beginPath();
      for (let k = nCur - 1; k >= 0 && clock - curT[k] <= to; k--) {
        if (clock - curT[k] < from) continue;
        const sx = left + (curT[k] / delay) * pw, sy = rowY(curC[k]) + rh / 2;
        ctx.moveTo(sx + r, sy);
        ctx.arc(sx, sy, r, 0, 2 * Math.PI);
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colors.spike;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (inWheel) stroke(ctx, "white", 2, [[left + (t / delay) * pw, top, left + (t / delay) * pw, top + ph]]);
    ctx.strokeStyle = SLATE.dark;
    ctx.lineWidth = 1;
    ctx.strokeRect(left, top, pw, ph);

    const y = ticks(ctx, delay, left, top + ph + 4, pw, f);
    text(ctx, "time into the delay", left + pw / 2, y + 0.3 * f, f, SLATE.text, "center");
    ctx.save();
    ctx.translate(left - 1.6 * f, top + ph / 2);
    ctx.rotate(-Math.PI / 2);
    const label = e > 0.99 ? "cells, sorted by firing time" : e < 0.01 ? "cells, in no particular order" : "cells, sorting…";
    text(ctx, label, 0, 0, f, SLATE.text, "center");
    ctx.restore();
  };

  return {
    step(dt) {
      spin += spinRate * dt;
      if (!inWheel) {
        spinRate *= Math.exp(-dt / 0.3); // the wheel coasts to a stop
        gapT += dt;
        if (gapT >= GAP) newTrial();
        return;
      }
      stride += 2 * Math.PI * 1.5 * dt;
      t += dt;
      const b = Math.min(BINS - 1, Math.floor((t / delay) * BINS));
      occ[b] += dt;
      slot = (slot + 1) % ringLen;
      for (let i = 0; i < n; i++) {
        const z = t - peak[i] - shift[i];
        const rate = BASE_RATE + (max_rate - BASE_RATE) * Math.exp((-z * z) / (2 * width[i] * width[i]));
        const s = spikeRng.next() < 1 - Math.exp(-rate * dt) ? 1 : 0;
        counts[i] += s - ring[slot * n + i];
        ring[slot * n + i] = s;
        if (!s) continue;
        spikes[i * BINS + b]++;
        total++;
        if (nCur < MAX_SPIKES) {
          curT[nCur] = t;
          curC[nCur++] = i;
        }
      }
      sinceGuess += dt;
      if (t >= WINDOW && sinceGuess >= GUESS_EVERY) {
        sinceGuess = 0;
        guess = decode();
        errSum += Math.abs(guess - t);
        errN++;
      }
      if (t >= delay) inWheel = false;
    },

    draw() {
      drawWheel();
      drawCells();
    },

    // Sorting only redraws the same data; anything else starts over.
    setParam(name, value) {
      if (name !== "sort") return false;
      sortNow = value / 100;
      return true;
    },

    status: () => ({ trial, "spike-count": total }),
    readout: () => {
      const where = inWheel ? `${t.toFixed(1)} s into the delay` : "out in the maze";
      const said = inWheel && !Number.isNaN(guess) ? ` · the cells say ${guess.toFixed(1)} s` : "";
      const miss = errN ? ` · average miss ${(errSum / errN).toFixed(1)} s` : "";
      return `Trial ${trial} · ${where}${said}${miss}`;
    },
  };
}

function text(ctx: Ctx, s: string, x: number, y: number, f: number, color: string, align: CanvasTextAlign, weight = 400): void {
  ctx.font = `${weight} ${f}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  ctx.fillText(s, x, y);
}

/** Polylines, each given as [x0, y0, x1, y1, ...]. */
function stroke(ctx: Ctx, color: string, lineWidth: number, lines: number[][]): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const l of lines) {
    ctx.moveTo(l[0], l[1]);
    for (let k = 2; k < l.length; k += 2) ctx.lineTo(l[k], l[k + 1]);
  }
  ctx.stroke();
}

/** A label and value over a bar filled to `frac`. Returns the y just under the bar. */
function bar(ctx: Ctx, label: string, value: string, color: string, x: number, y: number, w: number, h: number, f: number, frac: number, ink = color): number {
  text(ctx, label, x, y, f, ink, "left", 600);
  text(ctx, value, x + w, y, f, ink, "right", 600);
  y += 1.4 * f;
  ctx.fillStyle = SLATE.light;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.min(1, Math.max(0, frac)), h);
  return y + h;
}

/** Seconds marked along a time axis from x to x + w. Returns the y just under the labels. */
function ticks(ctx: Ctx, delay: number, x: number, y: number, w: number, f: number): number {
  const step = delay <= 12 ? 2 : delay <= 24 ? 5 : 10;
  for (let s = 0; s <= delay; s += step) text(ctx, `${s} s`, x + (w * s) / delay, y, f, SLATE.text, "center");
  return y + 1.2 * f;
}

/** A rat running to the right, feet on the floor at (x, y). u is a tenth of the wheel's radius. */
function drawRunner(ctx: Ctx, x: number, y: number, u: number, phase: number): void {
  const swing = 0.8 * u * Math.sin(phase), up = y - 0.2 * u * Math.abs(Math.cos(phase)); // legs swing, body bobs
  ctx.beginPath();
  ctx.moveTo(x - 2.8 * u, up - 1.6 * u);
  ctx.quadraticCurveTo(x - 4 * u, y - 0.6 * u, x - 5 * u, y - 2.2 * u); // tail
  ctx.lineWidth = 0.35 * u;
  ctx.strokeStyle = colors.brand;
  ctx.stroke();
  stroke(ctx, colors.brand, 0.5 * u, [[x + 1.3 * u, y - 1.2 * u, x + 1.3 * u + swing, y], [x - 1.8 * u, y - 1.2 * u, x - 1.8 * u - swing, y]]);
  ctx.fillStyle = colors.brand;
  ctx.beginPath();
  ctx.ellipse(x - 0.4 * u, up - 2 * u, 2.7 * u, 1.3 * u, 0, 0, 2 * Math.PI); // body
  ctx.moveTo(x + 3.87 * u, up - 2.12 * u);
  ctx.ellipse(x + 2.5 * u, up - 2.4 * u, 1.4 * u, 0.95 * u, 0.2, 0, 2 * Math.PI); // head
  ctx.moveTo(x + 2.5 * u, up - 3.3 * u);
  ctx.arc(x + 1.9 * u, up - 3.3 * u, 0.6 * u, 0, 2 * Math.PI); // ear
  ctx.fill();
  for (const [dx, dy, r, color] of [[3.85, -2.1, 0.25, "#fda4af"], [2.9, -2.7, 0.2, "white"]] as const) {
    ctx.fillStyle = color; // nose, eye
    ctx.beginPath();
    ctx.arc(x + dx * u, up + dy * u, r * u, 0, 2 * Math.PI);
    ctx.fill();
  }
}

runDemo(makeSim, { dt: DT });
