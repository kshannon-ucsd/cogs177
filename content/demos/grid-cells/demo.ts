// The grid cells demo. A rat random-walks a box past one module of grid cells, which is nine cells
// with the same spacing and angle but different offsets. The left canvas draws the chosen cell's
// spikes on the rat's path, and the right canvas builds up its rate map.
// Defaults, sliders and presets are set in index.md.

import {
  RateMap, colors, defaultMotion, drawBox, drawCircle, drawDots, drawHeatmap, drawPath, drawRat,
  makeRng, poissonSpikes, runDemo, seedFrom, squareBox, startRat, stepRat, viewFor,
  type Canvases, type Params, type Sim, type View,
} from "ts/ratlib";

const CM = 0.01; // params are in cm, and ratlib works in meters
const DEG = Math.PI / 180;
const BOX = 1.5; // box size in meters, a bit bigger than the place-cell box so a wide grid still shows a hexagon
const BINS = 36; // rate map squares per side, about 4 cm each
const SAMPLE = 0.1; // seconds between stored path points
const MAX_POINTS = 1800; // path points to keep, which covers the last 3 minutes
const MAX_SPIKES = 6000; // spikes to keep per cell, so the dots stay quick to draw
const MIN_VISIT = 0.3; // squares visited for less than this many seconds don't set the color scale

// Each cell's offset, or phase, measured in grid steps along the grid's two axes. Cells 2 and 3
// sit in the middle of cell 1's triangles, and all nine together cover the box evenly.
const PHASES = [[0, 0], [1, 1], [2, 2], [1, 0], [2, 0], [0, 1], [0, 2], [1, 2], [2, 1]].map(([u, v]) => [u / 3, v / 3]);
const N = PHASES.length;

/** One grid module, made of three waves 60 degrees apart, and where each cell's fields are. */
interface Module {
  spacing: number; // meters between neighbouring fields
  angle: number; // radians from the bottom wall to the grid's first axis
  /** Wave vectors. Wave i's x is at [2i] and its y at [2i + 1]. */
  k: Float64Array;
  /** Each cell's offset as a phase of each wave. Cell c, wave i is at [3c + i]. */
  phase: Float64Array;
  /** Each cell's field centers inside the box or slightly past its edge, as [x0, y0, x1, y1, ...]. */
  fields: number[][];
}

function makeModule(spacing: number, angle: number): Module {
  // Axes a1 and a2, stored in `a` as [a1x, a1y, a2x, a2y], join a field to two neighbours 60 degrees
  // apart. The waves run at 30, 90 and 150 degrees from a1, with a wavelength that makes all three
  // peak together on every field.
  const a = [spacing * Math.cos(angle), spacing * Math.sin(angle), spacing * Math.cos(angle + 60 * DEG), spacing * Math.sin(angle + 60 * DEG)];
  const kLen = (4 * Math.PI) / (Math.sqrt(3) * spacing);
  const k = new Float64Array(6);
  for (let i = 0; i < 3; i++) {
    k[2 * i] = kLen * Math.cos(angle + (30 + 60 * i) * DEG);
    k[2 * i + 1] = kLen * Math.sin(angle + (30 + 60 * i) * DEG);
  }
  const phase = new Float64Array(3 * N);
  const fields: number[][] = [];
  const reach = Math.ceil((2 * BOX) / spacing) + 1;
  const edge = 0.2 * spacing;
  for (let c = 0; c < N; c++) {
    // Cell 1 has a field in the middle of the box, and the other cells are shifted from it.
    const ox = BOX / 2 + PHASES[c][0] * a[0] + PHASES[c][1] * a[2];
    const oy = BOX / 2 + PHASES[c][0] * a[1] + PHASES[c][1] * a[3];
    for (let i = 0; i < 3; i++) phase[3 * c + i] = k[2 * i] * ox + k[2 * i + 1] * oy;
    const list: number[] = [];
    for (let m = -reach; m <= reach; m++) {
      for (let n = -reach; n <= reach; n++) {
        const x = ox + m * a[0] + n * a[2];
        const y = oy + m * a[1] + n * a[3];
        if (x > -edge && x < BOX + edge && y > -edge && y < BOX + edge) list.push(x, y);
      }
    }
    fields.push(list);
  }
  return { spacing, angle, k, phase, fields };
}

/** Every cell's rate in Hz with the rat at (x, y). The three waves are added up and negative sums are set to zero. */
function gridRates(mod: Module, maxRate: number, x: number, y: number, out: Float64Array): void {
  const { k, phase } = mod;
  const p0 = k[0] * x + k[1] * y;
  const p1 = k[2] * x + k[3] * y;
  const p2 = k[4] * x + k[5] * y;
  for (let c = 0; c < N; c++) {
    const sum = Math.cos(p0 - phase[3 * c]) + Math.cos(p1 - phase[3 * c + 1]) + Math.cos(p2 - phase[3 * c + 2]);
    out[c] = sum > 0 ? (maxRate * sum) / 3 : 0;
  }
}

const inBox = (x: number, y: number, margin = 0) => x >= margin && x <= BOX - margin && y >= margin && y <= BOX - margin;

/** Limits drawing to the inside of the box until ctx.restore(). */
function clipToBox(v: View): void {
  v.ctx.save();
  v.ctx.beginPath();
  v.ctx.rect(v.px(0), v.py(BOX), BOX * v.scale, BOX * v.scale);
  v.ctx.clip();
}

/** Marks cell 1's fields with small white dots with a dark rim, so another cell can be compared with it. */
function drawMarks(v: View, xy: number[]): void {
  const { ctx } = v;
  const r = Math.max(3.5, v.width / 100);
  ctx.beginPath();
  for (let i = 0; i < xy.length; i += 2) {
    if (!inBox(xy[i], xy[i + 1])) continue;
    ctx.moveTo(v.px(xy[i]) + r, v.py(xy[i + 1]));
    ctx.arc(v.px(xy[i]), v.py(xy[i + 1]), r, 0, 2 * Math.PI);
  }
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = colors.wall;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** Joins the six fields around the one nearest the middle into a hexagon and labels one side. */
function drawHexagon(v: View, mod: Module, xy: number[]): void {
  let hx = 0, hy = 0, best = Infinity;
  for (let i = 0; i < xy.length; i += 2) {
    const d = (xy[i] - BOX / 2) ** 2 + (xy[i + 1] - BOX / 2) ** 2;
    if (d < best) [best, hx, hy] = [d, xy[i], xy[i + 1]];
  }
  const corner = (j: number) => [hx + mod.spacing * Math.cos(mod.angle + j * 60 * DEG), hy + mod.spacing * Math.sin(mod.angle + j * 60 * DEG)];
  const { ctx } = v;
  ctx.strokeStyle = colors.brand;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let j = 0; j <= 6; j++) {
    const [x, y] = corner(j);
    if (j === 0) ctx.moveTo(v.px(x), v.py(y));
    else ctx.lineTo(v.px(x), v.py(y));
  }
  ctx.stroke();

  // Each side is one spacing long, so the lowest side that's well inside the box is labelled with
  // the spacing. The label sits a little outside that side, in the gap between fields.
  const size = Math.round(Math.min(18, Math.max(12, v.width / 30)));
  const out = (0.9 * size) / v.scale;
  let label: number[] | undefined;
  for (let j = 0; j < 6; j++) {
    const [x0, y0] = corner(j);
    const [x1, y1] = corner(j + 1);
    const normal = mod.angle + (60 * j + 30) * DEG;
    const [mx, my] = [(x0 + x1) / 2 + out * Math.cos(normal), (y0 + y1) / 2 + out * Math.sin(normal)];
    if (inBox(mx, my, 0.08) && (!label || my < label[1])) label = [mx, my];
  }
  if (!label) return;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const text = `${Math.round(mod.spacing / CM)} cm`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#ffffff";
  ctx.strokeText(text, v.px(label[0]), v.py(label[1]));
  ctx.fillStyle = colors.brand;
  ctx.fillText(text, v.px(label[0]), v.py(label[1]));
}

function makeSim(p: Params, canvases: Canvases): Sim {
  const { spacing = 40, orientation = 15, cell: chosen = 1, speed = 20, max_rate = 15, seed = 177 } = p;
  const arena = squareBox(BOX);
  const motion = { ...defaultMotion, speedMean: speed * CM, speedStd: 0.4 * speed * CM };
  const mod = makeModule(spacing * CM, orientation * DEG);

  // The path and spikes use separate seeded streams. The path doesn't depend on the grid, so every
  // preset runs the same path.
  const pathRng = makeRng(seedFrom(seed, 1));
  const spikeRng = makeRng(seedFrom(seed, 2));
  const rat = startRat(arena, motion, pathRng);
  const map = new RateMap(arena, N, BINS);
  const rates = new Float64Array(N);
  const spiked = new Uint8Array(N);
  const counts = new Uint32Array(N);
  const pathX = [rat.x];
  const pathY = [rat.y];
  const spikeX: number[][] = Array.from({ length: N }, () => []);
  const spikeY: number[][] = Array.from({ length: N }, () => []);
  const pick = (v: number) => Math.min(N, Math.max(1, Math.round(v))) - 1;
  let cell = pick(chosen);
  let sinceSample = 0;
  let peak = 0;

  return {
    step(dt) {
      stepRat(rat, arena, motion, pathRng, dt);
      gridRates(mod, max_rate, rat.x, rat.y, rates);
      poissonSpikes(rates, dt, spikeRng, spiked);
      map.add(rat.x, rat.y, dt, spiked);
      for (let c = 0; c < N; c++) {
        if (!spiked[c]) continue;
        counts[c]++;
        spikeX[c].push(rat.x);
        spikeY[c].push(rat.y);
        if (spikeX[c].length > MAX_SPIKES + 500) {
          spikeX[c].splice(0, 500);
          spikeY[c].splice(0, 500);
        }
      }
      sinceSample += dt;
      if (sinceSample >= SAMPLE) {
        sinceSample -= SAMPLE;
        pathX.push(rat.x);
        pathY.push(rat.y);
        if (pathX.length > MAX_POINTS + 500) {
          pathX.splice(0, 500);
          pathY.splice(0, 500);
        }
      }
    },

    draw() {
      const fields = mod.fields[cell];
      const left = viewFor(canvases.path, arena);
      drawPath(left, [...pathX, rat.x], [...pathY, rat.y]);
      if (cell > 0) drawMarks(left, mod.fields[0]);
      drawDots(left, spikeX[cell], spikeY[cell], colors.spike, Math.max(2.5, left.width / 200));
      clipToBox(left);
      for (let i = 0; i < fields.length; i += 2) drawCircle(left, fields[i], fields[i + 1], 0.2 * mod.spacing);
      drawHexagon(left, mod, fields);
      left.ctx.restore();
      drawRat(left, rat.x, rat.y, rat.heading);
      drawBox(left, arena);

      const right = viewFor(canvases.ratemap, arena);
      const r = map.rates(cell, 1);
      // The color scale tops out at the highest rate among well-visited squares. Otherwise a square
      // crossed once with one lucky spike would turn yellow and wash out the real fields.
      peak = 0;
      for (let b = 0; b < r.length; b++) if (map.occupancy[b] >= MIN_VISIT && r[b] > peak) peak = r[b];
      if (peak === 0) for (const v of r) if (v > peak) peak = v;
      drawHeatmap(right, arena, r, map.bins, peak);
      if (cell > 0) drawMarks(right, mod.fields[0]);
      drawBox(right, arena);
    },

    // Changing the cell or speed updates the running sim. Spacing and angle build a new module and start over.
    setParam(name, value) {
      if (name === "cell") cell = pick(value);
      else if (name === "speed") Object.assign(motion, { speedMean: value * CM, speedStd: 0.4 * value * CM });
      else return false;
      return true;
    },

    status: () => ({ "spike-count": counts[cell] }),
    readout: (t) =>
      `${t.toFixed(1)} s simulated · cell ${cell + 1}: ${counts[cell]} spikes · rate map peak ${peak.toFixed(1)} Hz` +
      (cell > 0 ? " · white dots: cell 1's fields" : ""),
  };
}

runDemo(makeSim);
