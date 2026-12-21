// The population vector demo. A monkey reaches from the center to one of 8 targets while n motor
// cortex neurons fire, each cosine-tuned around its own preferred direction (Georgopoulos et al.
// 1982). The population vector is the sum of the preferred directions, each weighted by how far that
// neuron fires above baseline. It's drawn on the left, and on the right it steers a cursor the way a
// brain-computer interface would. Defaults, sliders and presets are set in index.md.

import { colors, makeRng, runDemo, seedFrom, squareBox, viewFor, type Canvases, type Params, type Sim } from "ts/ratlib";

const MAX_NEURONS = 200; // preferred directions made up front. The Neurons slider uses the first n, and its max in index.md should match.
const BIN = 0.1; // seconds between new random draws of the neurons' rates and noise
const SPEED = 1; // cursor speed in target distances per second when the population vector is perfect
const PAUSE = 0.6; // seconds to wait after each reach before the next target
const TIMEOUT = 3; // seconds before a reach that never gets out to the targets ends anyway
const HIT = 0.2; // target radius, in target distances
const HISTORY = 8; // how many earlier reaches stay drawn
const HALF = 1.5; // the reach canvas spans -HALF to HALF target distances
// The neuron canvas has its own units. A spoke is 1 unit long at 45 Hz and is never longer. The
// target dot sits at 1, a perfect population vector reaches 0.85, and lost neurons are crosses at 1.12.
const HALF_N = 1.6, HZ = 1 / 45, TARGET_AT = 1, PV_LEN = 0.85, LOST_AT = 1.12;

const C = {
  above: "#3b82f6", // Tailwind blue-500
  below: "#94a3b8", // slate-400
  past: "#93c5fd", // blue-300
  target: "#ea580c", // orange-600
  text: "#475569", // slate-600
  faint: "#94a3b8", // slate-400
  ring: "#64748b", // slate-500
};

type Ctx = CanvasRenderingContext2D;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const deg = (a: number) => Math.round((Math.abs(wrap(a)) * 180) / Math.PI);

/** Draws an arrow from (x0, y0) to (x1, y1) with a white outline, so it stands out over the spokes. */
function arrow(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color: string, width: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 1) return;
  const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
  const head = Math.min(len, 3 * width + 6), hw = 0.5 * head;
  const bx = x1 - ux * head, by = y1 - uy * head;
  ctx.lineCap = ctx.lineJoin = "round";
  for (const [c, extra] of [["#fff", 2], [color, 0]] as const) {
    ctx.strokeStyle = ctx.fillStyle = c;
    ctx.lineWidth = width + 2 * extra;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(bx, by); ctx.stroke();
    ctx.lineWidth = 2 * extra;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(bx - uy * hw, by + ux * hw); ctx.lineTo(bx + uy * hw, by - ux * hw); ctx.closePath();
    ctx.fill(); if (extra) ctx.stroke();
  }
}

function dot(ctx: Ctx, x: number, y: number, r: number, fill: string | null, stroke?: string): void {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
}

type Key = "line" | "faint" | "dash" | "arrow" | "dot" | "cross";
/** Draws a small legend down from (x, y), with one swatch and label per line. */
function legend(ctx: Ctx, x: number, y: number, fs: number, items: [Key, string, string][]): void {
  ctx.font = `${fs}px system-ui, sans-serif`; ctx.textBaseline = "middle"; ctx.textAlign = "left";
  const sw = 1.4 * fs, lh = 1.35 * fs;
  items.forEach(([key, color, label], i) => {
    const cy = y + i * lh, x1 = x + sw;
    ctx.strokeStyle = color; ctx.lineWidth = key === "arrow" ? 3 : 2; ctx.setLineDash(key === "dash" ? [3, 3] : []);
    if (key === "dot") dot(ctx, x + sw / 2, cy, 0.3 * fs, color);
    else if (key === "arrow") arrow(ctx, x, cy, x1, cy, color, 3);
    else if (key === "cross") cross(ctx, x + sw / 2, cy, 0.3 * fs, color);
    else { ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x1, cy); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.fillStyle = C.text; ctx.fillText(label, x1 + 0.4 * fs, cy);
  });
}

function cross(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.strokeStyle = color; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke();
}

function text(ctx: Ctx, s: string, x: number, y: number, fs: number, align: CanvasTextAlign, color = C.text, bold = false): void {
  ctx.font = `${bold ? "600 " : ""}${fs}px system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = "top";
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}

function makeSim(p: Params, canvases: Canvases): Sim {
  const { baseline = 20, depth = 15, seed = 177 } = p;
  let { n_neurons = 50, noise = 10, lost = 0 } = p;
  const arena = squareBox(2 * HALF), neuronArena = squareBox(2 * HALF_N);

  // The neurons, their noise and the order of the targets each get their own seeded stream.
  const cellRng = makeRng(seedFrom(seed, 1));
  const noiseRng = makeRng(seedFrom(seed, 2));
  const trialRng = makeRng(seedFrom(seed, 3));
  const prefX = new Float64Array(MAX_NEURONS), prefY = new Float64Array(MAX_NEURONS);
  const fragile = new Float64Array(MAX_NEURONS); // neurons with the lowest values are lost first
  for (let i = 0; i < MAX_NEURONS; i++) {
    const a = cellRng.uniform(0, 2 * Math.PI);
    prefX[i] = Math.cos(a); prefY[i] = Math.sin(a);
    fragile[i] = cellRng.next();
  }
  const alive = new Uint8Array(MAX_NEURONS);
  const rates = new Float64Array(MAX_NEURONS);
  let n = 0, nAlive = 0;
  const choosePopulation = () => {
    n = Math.min(MAX_NEURONS, Math.max(1, Math.round(n_neurons)));
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => fragile[a] - fragile[b]);
    const nLost = Math.min(n - 1, Math.round((n * lost) / 100));
    alive.fill(0);
    for (let k = nLost; k < n; k++) alive[order[k]] = 1;
    nAlive = n - nLost;
  };

  // Each round visits all 8 targets once in a random order, and then a new round starts.
  const queue: number[] = [];
  const nextTarget = () => {
    if (!queue.length) {
      for (let k = 0; k < 8; k++) queue.splice(Math.floor(trialRng.next() * (k + 1)), 0, k);
    }
    return (queue.pop()! * Math.PI) / 4;
  };
  let target = 0, tx = 1, ty = 0;
  let pvX = 0, pvY = 0; // population vector, scaled so a perfect one has length 1

  // Each working neuron fires at baseline + depth x cos(angle from its preferred direction) + noise.
  const updateRates = () => {
    let sx = 0, sy = 0;
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue;
      const r = Math.max(0, baseline + depth * (prefX[i] * tx + prefY[i] * ty) + noise * noiseRng.normal());
      rates[i] = r;
      sx += (r - baseline) * prefX[i];
      sy += (r - baseline) * prefY[i];
    }
    const perfect = Math.max(1e-9, (nAlive * depth) / 2); // what evenly spread neurons with no noise would add up to
    pvX = sx / perfect; pvY = sy / perfect;
  };

  let cx = 0, cy = 0, pathX = [0], pathY = [0];
  const past: { xs: number[]; ys: number[] }[] = [];
  let reaching = true, phaseTime = 0, binTime = 0;
  let reaches = 0, hits = 0, errSum = 0, lastErr = 0, lastHit = false;
  const newReach = () => {
    if (pathX.length > 1) past.push({ xs: pathX, ys: pathY });
    if (past.length > HISTORY) past.shift();
    target = nextTarget(); tx = Math.cos(target); ty = Math.sin(target);
    cx = cy = 0; pathX = [0]; pathY = [0];
    reaching = true; phaseTime = 0; binTime = 0;
    updateRates();
  };
  const clearScore = () => { reaches = hits = errSum = 0; past.length = 0; };
  choosePopulation();
  newReach();

  return {
    step(dt) {
      phaseTime += dt;
      binTime += dt;
      if (binTime >= BIN) { binTime -= BIN; updateRates(); }
      if (!reaching) {
        if (phaseTime >= PAUSE) newReach();
        return;
      }
      cx += SPEED * pvX * dt;
      cy += SPEED * pvY * dt;
      const d = Math.hypot(cx, cy);
      if (d >= 1) { cx /= d; cy /= d; }
      pathX.push(cx); pathY.push(cy);
      if (d >= 1 || phaseTime >= TIMEOUT) {
        reaches++;
        lastErr = deg(Math.atan2(cy, cx) - target);
        lastHit = Math.hypot(cx - tx, cy - ty) <= HIT;
        hits += lastHit ? 1 : 0;
        errSum += lastErr;
        reaching = false; phaseTime = 0;
      }
    },

    draw() {
      // The left canvas draws each neuron as a spoke toward its preferred direction, as long as its firing rate.
      const v = viewFor(canvases.neurons, neuronArena), ctx = v.ctx;
      const u = v.scale, ox = v.px(HALF_N), oy = v.py(HALF_N);
      const fs = Math.round(Math.min(18, Math.max(12, v.width / 28))), pad = 0.6 * fs;
      ctx.setLineDash([4, 4]); ctx.strokeStyle = C.ring; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(ox, oy, baseline * HZ * u, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = C.target; ctx.lineWidth = 1.5; ctx.setLineDash([2, 4]);
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + tx * TARGET_AT * u, oy - ty * TARGET_AT * u); ctx.stroke(); ctx.setLineDash([]);
      ctx.lineCap = "round";
      ctx.lineWidth = Math.min(5, Math.max(1, u * (n > 60 ? 0.011 : n > 20 ? 0.017 : 0.026)));
      for (const above of [false, true]) {
        ctx.strokeStyle = above ? C.above : C.below;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          if (!alive[i] || rates[i] > baseline !== above) continue;
          const r = Math.min(rates[i] * HZ, 1) * u;
          ctx.moveTo(ox, oy); ctx.lineTo(ox + prefX[i] * r, oy - prefY[i] * r);
        }
        ctx.stroke();
      }
      for (let i = 0; i < n; i++) {
        if (!alive[i]) cross(ctx, ox + prefX[i] * LOST_AT * u, oy - prefY[i] * LOST_AT * u, 0.025 * u, C.faint);
      }
      dot(ctx, ox + tx * TARGET_AT * u, oy - ty * TARGET_AT * u, 0.055 * u, C.target);
      arrow(ctx, ox, oy, ox + pvX * PV_LEN * u, oy - pvY * PV_LEN * u, colors.brand, Math.max(3, 0.035 * u));
      const pvErr = deg(Math.atan2(pvY, pvX) - target);
      text(ctx, `Arrow off by ${pvErr}°`, pad, pad, fs, "left", colors.brand, true);
      text(ctx, nAlive < n ? `${nAlive} of ${n} neurons working` : `${n} neuron${n > 1 ? "s" : ""}`, v.width - pad, pad, fs, "right");
      const lh = 1.35 * fs, bottom = (k: number) => v.height - pad - (k - 0.5) * lh;
      legend(ctx, pad, bottom(3), fs, [["line", C.above, "above baseline"], ["line", C.below, "below baseline"], ["dash", C.ring, "baseline"]]);
      const right: [Key, string, string][] = [["arrow", colors.brand, "population vector"], ["dot", C.target, "target"]];
      if (nAlive < n) right.push(["cross", C.faint, "lost neuron"]);
      ctx.font = `${fs}px system-ui, sans-serif`;
      legend(ctx, v.width - pad - 1.8 * fs - ctx.measureText("population vector").width, bottom(right.length), fs, right);

      // The right canvas shows the 8 targets, earlier reaches, and the cursor the population vector steers.
      const w = viewFor(canvases.reach, arena), c2 = w.ctx;
      const X = (x: number) => w.px(x + HALF), Y = (y: number) => w.py(y + HALF), s = w.scale;
      for (let k = 0; k < 8; k++) dot(c2, X(Math.cos((k * Math.PI) / 4)), Y(Math.sin((k * Math.PI) / 4)), HIT * s, null, "#e2e8f0");
      dot(c2, X(tx), Y(ty), HIT * s, reaching || lastHit ? C.target : "#fed7aa", C.target);
      c2.strokeStyle = C.target; c2.lineWidth = 1.5; c2.setLineDash([2, 4]);
      c2.beginPath(); c2.moveTo(X(0), Y(0)); c2.lineTo(X(tx), Y(ty)); c2.stroke(); c2.setLineDash([]);
      dot(c2, X(0), Y(0), 0.06 * s, null, C.faint);
      c2.lineCap = c2.lineJoin = "round";
      for (const [list, color, lw] of [[past, C.past, 1.5], [[{ xs: pathX, ys: pathY }], colors.brand, Math.max(2, 0.02 * s)]] as const) {
        c2.strokeStyle = color; c2.lineWidth = lw;
        for (const r of list) {
          c2.beginPath(); c2.moveTo(X(r.xs[0]), Y(r.ys[0]));
          for (let i = 1; i < r.xs.length; i++) c2.lineTo(X(r.xs[i]), Y(r.ys[i]));
          c2.stroke();
        }
      }
      dot(c2, X(cx), Y(cy), Math.max(5, 0.05 * s), colors.brand);
      const f2 = Math.round(Math.min(18, Math.max(12, w.width / 28))), p2 = 0.6 * f2;
      text(c2, reaching ? `Reach ${reaches + 1}` : lastHit ? `Hit, ${lastErr}° off` : `Missed by ${lastErr}°`, p2, p2, f2, "left", colors.brand, true);
      text(c2, `${hits} of ${reaches} on target`, w.width - p2, p2, f2, "right");
    },

    // Every slider updates the running sim, and the score resets so it reflects the new settings.
    setParam(name, value) {
      if (name === "n_neurons") n_neurons = value;
      else if (name === "lost") lost = value;
      else if (name === "noise") noise = value;
      else return false;
      choosePopulation();
      updateRates();
      clearScore();
      return true;
    },

    status: () => ({ reaches, hits, "neurons-working": nAlive }),
    readout: (t) =>
      `${t.toFixed(1)} s simulated · ${nAlive} neurons working · ${hits} of ${reaches} reaches on target` +
      (reaches ? ` · average error ${Math.round(errSum / reaches)}°` : ""),
  };
}

runDemo(makeSim);
