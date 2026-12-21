// The phase precession demo. A rat runs laps of a track through one or more place fields while the
// hippocampal theta rhythm keeps going. Each cell fires at an earlier theta phase the farther the rat
// is through its field. The left canvas shows the track, the theta wave and the spikes as they
// happen. The right canvas plots each spike's theta phase against where the rat was, which builds up
// the diagonal band O'Keefe & Recce (1993) found. Defaults, sliders and presets are set in index.md.

import { colors, makeRng, runDemo, seedFrom, squareBox, viewFor, type Canvases, type Params, type Sim } from "ts/ratlib";

const DT = 0.001; // seconds per step. An 8 Hz cycle is 125 steps, so spike phases come out smooth.
const WINDOW = 1.25; // seconds of theta shown on the left, with the newest at the right
const HIST = 2048; // steps of theta kept for drawing. This must be more than WINDOW / DT.
const CAP = 8000; // spikes kept for the plots
const TRACK = 100; // length of one lap in cm
const KAPPA = 3; // von Mises concentration, which sets how tightly spikes lock to the preferred phase
const TAU = 2 * Math.PI;
const UNIT = squareBox(1); // only passed to viewFor so it sizes and clears the canvas. This demo draws in CSS pixels.
const CELL_COLORS = [colors.spike, "#d97706", "#16a34a", "#0891b2", "#7c3aed", "#db2777"];
const SLATE = { 100: "#f1f5f9", 200: "#e2e8f0", 300: "#cbd5e1", 400: "#94a3b8", 500: "#64748b", 600: "#475569" };

// The average of exp(KAPPA (cos - 1)) over a cycle, which is I0(KAPPA) e^-KAPPA. Dividing by it means
// phase locking only moves spikes around within each cycle and doesn't change how many there are.
let i0 = 0;
for (let m = 0, term = 1; m < 30; m++, term *= (KAPPA / 2) ** 2 / (m * m)) i0 += term;
const LOCK_MEAN = i0 * Math.exp(-KAPPA);

type Ctx = CanvasRenderingContext2D;
const fontSize = (w: number) => Math.max(12, Math.min(20, w * 0.03));

function label(ctx: Ctx, s: string, x: number, y: number, size: number, align: CanvasTextAlign = "left", color = SLATE[600]) {
  ctx.font = `${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
}

function line(ctx: Ctx, color: string, width: number, ax: number, ay: number, bx: number, by: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

/** Fills the current path with a see-through color. */
function shade(ctx: Ctx, color: string, alpha: number) {
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function makeSim(p: Params, canvases: Canvases): Sim {
  const { field_length: len = 40, n_cells = 1, max_rate = 25, seed = 177 } = p;
  let { speed = 30, theta_freq: freq = 8, precession: advance = 300 } = p;

  // The fields are all the same length and centerd on the middle of the track. They're a third of a
  // field apart, or closer if they wouldn't fit, so the rat can be in up to three at once.
  const n = Math.max(1, Math.min(CELL_COLORS.length, Math.round(n_cells)));
  const sigma = len / 5; // the field's edges are 2.5 standard deviations out
  const spacing = n > 1 ? Math.min(len / 3, (TRACK - len) / (n - 1)) : 0;
  const centres = Array.from({ length: n }, (_, i) => TRACK / 2 + (i - (n - 1) / 2) * spacing);
  const peakRate = max_rate / LOCK_MEAN; // the highest rate a cell reaches, mid-field at its preferred phase
  const rng = makeRng(seedFrom(seed, 1));

  let x = Math.max(0, centres[0] - len / 2 - 10); // start just before the first field
  let [lap, t, theta, cycle, steps, count] = [1, 0, 0, 0, 0, 0]; // theta is in radians, with 0 at the trough
  const histTheta = new Float32Array(HIST);
  const histCycle = new Int32Array(HIST);
  const histRate = new Float32Array(HIST * n); // each cell's firing rate, for the shading
  const spPos = new Float32Array(CAP);
  const spPhase = new Float32Array(CAP); // degrees
  const spTime = new Float64Array(CAP);
  const spCell = new Uint8Array(CAP);
  const spLap = new Int32Array(CAP);

  function drawLeft() {
    const { ctx, width: W, height: H } = viewFor(canvases.track, UNIT, 0);
    const fs = fontSize(W);
    const [x0, x1] = [fs * 1.2, W - fs * 1.2];
    const tx = (pos: number) => x0 + (pos / TRACK) * (x1 - x0);

    // Draw the track, each field as a bump that's taller where the cell fires faster, this lap's
    // spikes, and the rat.
    const trackY = H * 0.25;
    label(ctx, "Track: the rat runs laps →", x0, fs * 1.3, fs);
    for (let c = 0; c < n; c++) {
      const [from, to] = [Math.max(0, centres[c] - 0.75 * len), Math.min(TRACK, centres[c] + 0.75 * len)];
      ctx.beginPath();
      for (let pos = from; pos <= to; pos += 0.5) {
        ctx.lineTo(tx(pos), trackY - H * 0.12 * Math.exp(-((pos - centres[c]) ** 2) / (2 * sigma * sigma)));
      }
      ctx.strokeStyle = CELL_COLORS[c];
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.lineTo(tx(to), trackY);
      ctx.lineTo(tx(from), trackY);
      shade(ctx, CELL_COLORS[c], 0.15);
    }
    ctx.lineCap = "round";
    line(ctx, SLATE[300], fs * 0.5, x0, trackY, x1, trackY);
    ctx.lineCap = "butt";
    for (let j = count - 1; j >= Math.max(0, count - CAP) && spLap[j % CAP] === lap; j--) {
      const sx = tx(spPos[j % CAP]);
      line(ctx, CELL_COLORS[spCell[j % CAP]], 1.5, sx, trackY + fs * 0.6, sx, trackY + fs * 1.4);
    }
    ctx.fillStyle = colors.brand;
    ctx.beginPath();
    ctx.arc(tx(x), trackY, fs * 0.5, 0, TAU);
    ctx.fill();

    // Draw the last WINDOW seconds of theta. Every other cycle is shaded from trough to trough so the
    // cycles are easy to tell apart.
    const [wTop, wBot, rTop, rBot] = [H * 0.42, H * 0.58, H * 0.66, H * 0.88];
    const [mid, amp, rowH] = [(wTop + wBot) / 2, (wBot - wTop) / 2, (rBot - rTop) / n];
    const indexAt = (px: number) => steps - 1 - Math.round(((x1 - px) / (x1 - x0)) * (WINDOW / DT));
    label(ctx, "Theta rhythm (LFP)", x0, wTop - fs * 1.3, fs);
    ctx.fillStyle = SLATE[100];
    for (let px = Math.ceil(x0), start = -1; px <= x1 + 1; px++) {
      const i = px <= x1 ? indexAt(px) : -1;
      const odd = i >= 0 && histCycle[i % HIST] % 2 === 1;
      if (odd && start < 0) start = px;
      if (!odd && start >= 0) ctx.fillRect(start, wTop - fs * 0.5, px - start, rBot - wTop + fs);
      if (!odd) start = -1;
    }
    ctx.beginPath();
    for (let px = Math.ceil(x0); px <= x1; px++) {
      const i = indexAt(px);
      if (i >= 0) ctx.lineTo(px, mid + amp * Math.cos(histTheta[i % HIST]));
    }
    ctx.strokeStyle = SLATE[500];
    ctx.lineWidth = 2;
    ctx.stroke();

    // Under the wave, each cell gets a row with its firing rate shaded and its spikes as ticks. The
    // rate has a bump in each cycle that slides earlier from one cycle to the next. Each spike is
    // also drawn as a dot on the wave.
    label(ctx, n > 1 ? "Spikes and firing rate, a row per cell" : "Spikes and firing rate", x0 + 2, rTop - fs * 0.35, fs * 0.9, "left", SLATE[500]);
    for (let c = 0; c < n; c++) {
      const base = rTop + (c + 0.95) * rowH;
      ctx.beginPath();
      ctx.moveTo(x1, base);
      let px = Math.floor(x1);
      for (let i = indexAt(px); px >= x0 && i >= 0; i = indexAt(--px)) {
        ctx.lineTo(px, base - 0.8 * rowH * Math.min(1, histRate[c * HIST + (i % HIST)] / peakRate));
      }
      ctx.lineTo(px + 1, base);
      shade(ctx, CELL_COLORS[c], 0.25);
    }
    const dot = Math.max(2.5, Math.min(4.5, W * 0.007));
    for (let j = count - 1; j >= Math.max(0, count - CAP) && t - spTime[j % CAP] <= WINDOW; j--) {
      const k = j % CAP;
      const px = x1 - ((t - spTime[k]) / WINDOW) * (x1 - x0);
      const row = rTop + spCell[k] * rowH;
      line(ctx, CELL_COLORS[spCell[k]], 2, px, row + rowH * 0.1, px, row + rowH * 0.95);
      ctx.fillStyle = CELL_COLORS[spCell[k]];
      ctx.beginPath();
      ctx.arc(px, mid + amp * Math.cos((spPhase[k] * Math.PI) / 180), dot, 0, TAU);
      ctx.fill();
    }
    label(ctx, `${WINDOW} s ago`, x0, rBot + fs * 1.3, fs, "left", SLATE[500]);
    label(ctx, "now", x1, rBot + fs * 1.3, fs, "right", SLATE[500]);
  }

  function drawRight() {
    const { ctx, width: W, height: H } = viewFor(canvases.phase, UNIT, 0);
    const fs = fontSize(W);
    const [left, right, top, bottom] = [fs * 4.2, W - fs, fs * 1.5 + n * fs * 0.5, H - fs * 3.2];
    const px = (pos: number) => left + (pos / TRACK) * (right - left);
    const py = (deg: number) => bottom - (deg / 360) * (bottom - top);

    // Draw the grid and axes, and show each field's extent as a bar above the plot.
    for (let d = 90; d < 360; d += 90) line(ctx, SLATE[200], 1, left, py(d), right, py(d));
    for (let pos = 20; pos < TRACK; pos += 20) line(ctx, SLATE[200], 1, px(pos), top, px(pos), bottom);
    for (const d of [0, 180, 360]) label(ctx, `${d}°`, left - fs * 0.4, py(d), fs, "right", SLATE[500]);
    for (let pos = 0; pos <= TRACK; pos += 20) label(ctx, String(pos), px(pos), bottom + fs * 0.9, fs, "center", SLATE[500]);
    label(ctx, "Where the rat was (cm along the track)", (left + right) / 2, bottom + fs * 2.3, fs, "center");
    ctx.save();
    ctx.translate(fs * 0.9, (top + bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    label(ctx, "Theta phase of the spike", 0, 0, fs, "center");
    ctx.restore();
    label(ctx, "late in the cycle", left + fs * 0.4, top + fs * 0.8, fs * 0.9, "left", SLATE[400]);
    label(ctx, "early", left + fs * 0.4, bottom - fs * 0.8, fs * 0.9, "left", SLATE[400]);
    for (let c = 0; c < n; c++) {
      const [a, b] = [px(Math.max(0, centres[c] - len / 2)), px(Math.min(TRACK, centres[c] + len / 2))];
      ctx.beginPath();
      ctx.rect(a, fs * 0.5 + c * fs * 0.5, b - a, fs * 0.3);
      shade(ctx, CELL_COLORS[c], 0.6);
    }
    label(ctx, n > 1 ? "fields" : "field", left - fs * 0.4, fs * 0.65 + ((n - 1) * fs * 0.5) / 2, fs * 0.9, "right", SLATE[500]);

    // Draw every spike, with this lap's dark and earlier laps' faint.
    const r = Math.max(2, Math.min(4, W * 0.0065));
    for (const now of [false, true]) {
      for (let c = 0; c < n; c++) {
        ctx.beginPath();
        for (let j = Math.max(0, count - CAP); j < count; j++) {
          const k = j % CAP;
          if (spCell[k] !== c || (spLap[k] === lap) !== now) continue;
          ctx.moveTo(px(spPos[k]) + r, py(spPhase[k]));
          ctx.arc(px(spPos[k]), py(spPhase[k]), r, 0, TAU);
        }
        shade(ctx, CELL_COLORS[c], now ? 1 : 0.45);
      }
    }

    // A dashed line where the rat is now, and the plot's frame.
    ctx.setLineDash([4, 4]);
    line(ctx, "rgba(28, 57, 142, 0.5)", 1, px(x), top, px(x), bottom); // colors.brand at half opacity
    ctx.setLineDash([]);
    ctx.strokeStyle = SLATE[400];
    ctx.strokeRect(left, top, right - left, bottom - top);
  }

  return {
    step(dt) {
      t += dt;
      x += speed * dt;
      if (x >= TRACK) [x, lap] = [x - TRACK, lap + 1]; // the track is a loop, so the rat leaves the right end and comes back on at the left
      theta += TAU * freq * dt;
      if (theta >= TAU) [theta, cycle] = [theta - TAU, cycle + 1];
      const slot = steps++ % HIST;
      histTheta[slot] = theta;
      histCycle[slot] = cycle;
      for (let c = 0; c < n; c++) {
        const d = x - centres[c];
        let rate = 0; // silent when far outside the field
        if (Math.abs(d) < 0.75 * len) {
          // The rate is a bump over the field times a pull toward the preferred phase. The preferred
          // phase slides from late in the cycle as the rat enters the field to early as it leaves.
          const through = Math.min(1, Math.max(0, d / len + 0.5));
          const pref = ((180 + advance / 2 - advance * through) * Math.PI) / 180;
          rate = peakRate * Math.exp(-(d * d) / (2 * sigma * sigma)) * Math.exp(KAPPA * (Math.cos(theta - pref) - 1));
        }
        histRate[c * HIST + slot] = rate;
        if (rate === 0 || rng.next() >= rate * dt) continue;
        const k = count++ % CAP;
        [spPos[k], spPhase[k], spTime[k], spCell[k], spLap[k]] = [x, (theta * 180) / Math.PI, t, c, lap];
      }
    },

    draw() {
      drawLeft();
      drawRight();
    },

    // Speed, theta frequency and precession update the running sim. Field length starts it over.
    setParam(name, value) {
      if (name === "speed") speed = value;
      else if (name === "theta_freq") freq = value;
      else if (name === "precession") advance = value;
      else return false;
      return true;
    },

    status: () => ({ "spike-count": count, lap, "rat-cm": Math.round(x) }),
    readout: (time) =>
      `${time.toFixed(1)} s simulated · lap ${lap} · ${count} spikes · ` +
      `${(speed / freq).toFixed(1)} cm run per theta cycle, ${Math.round((len * freq) / speed)} cycles to cross a field`,
  };
}

runDemo(makeSim, { dt: DT });
