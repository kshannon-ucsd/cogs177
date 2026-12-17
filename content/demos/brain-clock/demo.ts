// Brain clock: a pacemaker–accumulator clock (scalar expectancy theory) times a fixed interval.
// Each trial the pacemaker runs at a slightly different speed; the mouse starts pressing once the
// count nears the count it remembers, and the first press after the target earns food.
// Left: this trial, live. Right: every trial so far, and the average press rate across the trial.
// The numbers live in index.md (defaults, sliders, presets); this file is the simulation.

import { colors, makeRng, runDemo, seedFrom, squareBox, viewFor, type Canvases, type Params, type Sim } from "ts/ratlib";

const START = 2 / 3; // start pressing at this fraction of the remembered count
const JITTER = 0.1; // pulse-to-pulse wobble within a trial (it averages out; the trial's speed doesn't)
const ITI = 2; // s from food to the next trial
const ROWS = 20; // trials shown in the raster
const FLASH = 0.25; // s a pulse lights the pacemaker
const TRAVEL = 0.4; // s a pulse takes to fly to the accumulator
const PRESS_SHOW = 0.2; // s the lever stays down after a press
const MAX_BINS = 64; // 1 s bins for the average press rate
const Y_MAX = 2.5; // presses/s at the top of the average plot
const GHOST_AFTER = 8; // trials a run needs before it is kept as the grey "last run"
const C = {
  light: "#dbeafe", mid: "#bedbff", bright: "#155dfc", grid: "#e2e8f0", axis: "#94a3b8",
  muted: "#64748b", text: "#334155", panel: "#f8fafc", food: "#d97706",
};

interface Trial { presses: number[]; start: number; food: number }
interface Run { bins: Float64Array; done: number }

// The previous run's average, kept across rebuilds so a preset can be compared with what came before.
let lastRun: Run | null = null;
let ghost: Float64Array | null = null;

/** Sizes and clears a canvas; returns its context, size and drawing helpers scaled to the canvas. */
function surface(canvas: HTMLCanvasElement) {
  const { ctx, width: W, height: H } = viewFor(canvas, squareBox(1), 0);
  const f = Math.max(12, Math.min(22, W / 26)); // font size: 12 px on a phone, up to 22 on a projector
  const text = (s: string, x: number, y: number, align: CanvasTextAlign = "left", color = C.text, weight = 400, size = 1) => {
    ctx.font = `${weight} ${Math.round(size * f)}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(s, x, y);
  };
  const line = (pts: number[], color: string, width = 1, dash: number[] = [], cap: CanvasLineCap = "butt") => {
    ctx.save();
    Object.assign(ctx, { strokeStyle: color, lineWidth: width, lineCap: cap });
    ctx.setLineDash(dash);
    if (pts.length) ctx.beginPath(); // no points: stroke the path already traced
    for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.stroke();
    ctx.restore();
  };
  const dot = (x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  };
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  return { ctx, W, H, f, text, line, dot, rect };
}

function makeSim(p: Params, canvases: Canvases): Sim {
  const { target = 12, clock_speed = 100, clock_noise = 20, pulse_rate = 2, press_rate = 2, seed = 33 } = p;
  if (lastRun && lastRun.done >= GHOST_AFTER) ghost = lastRun.bins.map((b) => b / lastRun!.done);
  const run: Run = { bins: new Float64Array(MAX_BINS), done: 0 };
  lastRun = run;

  // Separate streams, so every setting gets the same sequence of fast and slow trials.
  const trialRng = makeRng(seedFrom(seed, 1));
  const pulseRng = makeRng(seedFrom(seed, 2));
  const pressRng = makeRng(seedFrom(seed, 3));
  const remembered = pulse_rate * target; // the count learned in training, with the clock at normal speed
  const startAt = START * remembered;
  const span = 2 * target; // seconds shown on the time axes
  const history: Trial[] = [];
  const flying = new Float64Array(8).fill(-9); // recent pulse times, for the dots in flight
  let trial: Trial = { presses: [], start: -1, food: -1 };
  let n = 0, t = 0, rate = 1, count = 0, nextPulse = 0, nextPress = 0, lastPulse = -9, fi = 0;
  let sum = 0, sumSq = 0;

  const gap = () => Math.max(0.3, 1 + JITTER * pulseRng.normal()) / rate;
  const newTrial = () => {
    // This trial's clock speed: the slider's speed, wobbled by the clock noise (log-normal, so never < 0).
    const z = Math.max(-2.5, Math.min(2.5, trialRng.normal()));
    rate = pulse_rate * (clock_speed / 100) * Math.exp((clock_noise / 100) * z);
    trial = { presses: [], start: -1, food: -1 };
    n++;
    t = count = 0;
    lastPulse = -9;
    flying.fill(-9);
    nextPulse = gap();
  };
  const eat = (time: number) => {
    trial.food = time;
    for (const s of trial.presses) if (s < MAX_BINS) run.bins[Math.floor(s)]++;
    run.done++;
    sum += trial.start;
    sumSq += trial.start ** 2;
    history.push(trial);
    if (history.length > ROWS) history.shift();
  };
  newTrial();

  const drawClock = () => {
    const { ctx, W, H, f, text, line, dot, rect } = surface(canvases.clock);
    const fed = trial.food >= 0;
    text(`Trial ${n}`, 0.05 * W, 0.065 * H, "left", colors.brand, 600, 1.15);
    text(fed ? `food at ${trial.food.toFixed(1)} s` : `${t.toFixed(1)} s`, 0.95 * W, 0.065 * H, "right", fed ? C.food : colors.brand, 600, 1.15);

    // Pacemaker: a light that flashes with each pulse; pulses fly into the accumulator.
    const px = 0.17 * W, py = 0.345 * H, r = 0.08 * W;
    const bx = 0.43 * W, bw = 0.14 * W, top = 0.13 * H, bot = 0.605 * H;
    line([px + r + 4, py, bx - 6, py], C.grid, 3);
    for (const s of flying) {
      const a = (t - s) / TRAVEL;
      if (!fed && a >= 0 && a < 1) dot(px + r + a * (bx - px - r), py, 0.016 * W, C.bright);
    }
    dot(px, py, r, C.light);
    ctx.globalAlpha = fed ? 0 : Math.max(0, 1 - (t - lastPulse) / FLASH);
    dot(px, py, r, C.bright);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, 2 * Math.PI);
    line([], colors.brand, 2); // strokes the circle just traced

    // Accumulator: one notch per pulse, with the remembered count and the start-pressing point.
    const full = 1.5 * remembered;
    const yc = (c: number) => bot - (Math.min(c, full) / full) * (bot - top);
    rect(bx, top, bw, bot - top, C.panel);
    rect(bx, yc(count), bw, bot - yc(count), C.bright);
    if ((bot - top) / full >= 4) for (let k = 1; k < Math.min(count, full); k++) line([bx, yc(k), bx + bw, yc(k)], C.panel);
    ctx.strokeStyle = C.text;
    ctx.strokeRect(bx, top, bw, bot - top);
    const mark = (c: number, color: string, dash: number[]) => {
      const pts = [bx - 0.02 * W, yc(c), bx + bw + 0.02 * W, yc(c)];
      line(pts, "#fff", 5); // a white halo, so the line shows on the blue fill
      line(pts, color, 2.5, dash);
    };
    mark(remembered, colors.brand, [6, 3]);
    mark(startAt, colors.spike, [3, 3]);
    const pressing = trial.start >= 0;
    text(`remembered: ${Math.round(remembered)}`, 0.6 * W, yc(remembered), "left", colors.brand, 600, 0.9);
    text(`start pressing: ${Math.ceil(startAt)}`, 0.6 * W, yc(startAt), "left", pressing ? colors.spike : C.muted, pressing ? 600 : 400, 0.9);

    // Lever: dips and turns red on each press; a pellet appears when food comes.
    const lx = 0.74 * W, ly = 0.565 * H, len = 0.17 * W;
    const down = t - (trial.presses[trial.presses.length - 1] ?? -9) < PRESS_SHOW;
    const angle = down ? 0.12 : -0.45;
    rect(lx - 0.03 * W, ly, 0.25 * W, 0.035 * H, C.axis);
    line([lx, ly, lx + len * Math.cos(angle), ly + len * Math.sin(angle)], down ? colors.spike : C.text, 0.025 * W, [], "round");
    dot(lx, ly, 0.02 * W, C.text);
    if (fed) dot(0.935 * W, ly - 0.022 * W, 0.022 * W, C.food);

    const cap = 0.675 * H, cap2 = cap + 1.3 * f;
    text("Pacemaker", px, cap, "center", C.text, 600);
    text(`${rate.toFixed(1)} pulses/s`, px, cap2, "center", C.muted);
    text("Accumulator", bx + bw / 2, cap, "center", C.text, 600);
    text(`count ${count}`, bx + bw / 2, cap2, "center", C.muted);
    text("Lever", 0.83 * W, cap, "center", C.text, 600);
    text(fed ? "food!" : `${trial.presses.length} ${trial.presses.length === 1 ? "press" : "presses"}`, 0.83 * W, cap2, "center", fed ? C.food : C.muted, fed ? 600 : 400);

    // Timeline of this trial: presses in red, the target dashed, time so far shaded blue.
    const x0 = 0.08 * W, x1 = 0.94 * W, ty = 0.875 * H, th = 0.035 * H;
    const tx = (s: number) => x0 + (Math.min(s, span) / span) * (x1 - x0);
    text("time in this trial", x0, 0.8 * H, "left", C.muted, 400, 0.9);
    rect(x0, ty - th, tx(fed ? trial.food : t) - x0, th, C.light);
    line([x0, ty, x1, ty], C.axis, 1.5);
    line([tx(target), ty - 1.8 * th, tx(target), ty + 4], colors.brand, 1.5, [4, 3]);
    for (const s of trial.presses) if (s <= span) line([tx(s), ty - th, tx(s), ty], colors.spike, 2);
    text("0 s", x0, 0.93 * H, "left", C.muted, 400, 0.9);
    text(`${target} s`, tx(target), 0.93 * H, "center", colors.brand, 600, 0.9);
    text(`${span} s`, x1, 0.93 * H, "right", C.muted, 400, 0.9);
  };

  const drawTrials = () => {
    const { ctx, W, H, text, line, dot, rect } = surface(canvases.trials);
    const x0 = 0.12 * W, x1 = 0.96 * W, lx = x0 - 0.015 * W;
    const xs = (s: number) => x0 + (Math.min(s, span) / span) * (x1 - x0);
    const rTop = 0.09 * H, rBot = 0.49 * H, rowH = (rBot - rTop) / ROWS;
    const cTop = 0.58 * H, cBot = 0.84 * H;
    const yc = (v: number) => cBot - (Math.min(v, Y_MAX) / Y_MAX) * (cBot - cTop);
    const side = (s: string, y: number) => {
      ctx.save();
      ctx.translate(0.035 * W, y);
      ctx.rotate(-Math.PI / 2);
      text(s, 0, 0, "center", C.muted, 400, 0.9);
      ctx.restore();
    };

    // Raster: one row per trial, a red dot per press, the current trial shaded up to now.
    side("trials", (rTop + rBot) / 2);
    ctx.strokeStyle = C.grid;
    ctx.strokeRect(x0, rTop, x1 - x0, rBot - rTop);
    const rows = trial.food >= 0 ? history : [...history, trial].slice(-ROWS);
    const radius = Math.max(1.5, Math.min(3.5, rowH * 0.32));
    rows.forEach((tr, i) => {
      const y = rTop + (i + 0.5) * rowH;
      if (tr === trial && tr.food < 0) rect(x0, y - rowH / 2, xs(t) - x0, rowH, C.light);
      for (const s of tr.presses) if (s <= span) dot(xs(s), y, radius, colors.spike);
    });
    if (rows.length) text(String(n - rows.length + 1), lx, rTop + 0.5 * rowH, "right", C.muted, 400, 0.85);
    if (rows.length > 1) text(String(n), lx, rTop + (rows.length - 0.5) * rowH, "right", C.muted, 400, 0.85);

    // Average presses per second at each moment of the trial, over every finished trial.
    side("presses/s", (cTop + cBot) / 2);
    for (const v of [1, 2]) line([x0, yc(v), x1, yc(v)], C.grid);
    for (const v of [0, 1, 2]) text(String(v), lx, yc(v), "right", C.muted, 400, 0.85);
    const steps = (val: (i: number) => number, fill?: string, edge?: string) => {
      ctx.beginPath();
      ctx.moveTo(xs(0), fill ? cBot : yc(val(0)));
      for (let i = 0; i < span; i++) {
        ctx.lineTo(xs(i), yc(val(i)));
        ctx.lineTo(xs(i + 1), yc(val(i)));
      }
      if (fill) {
        ctx.lineTo(xs(span), cBot);
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (edge) line([], edge, 2.5); // strokes the path just traced
    };
    const mean = (i: number) => run.bins[i] / run.done;
    if (run.done > 0) steps(mean, C.mid);
    if (ghost) steps((i) => ghost![i], undefined, C.axis);
    if (run.done > 0) steps(mean, undefined, colors.brand);
    else text("the average appears after trial 1", (x0 + x1) / 2, (cTop + cBot) / 2, "center", C.axis, 400, 0.9);
    if (ghost) {
      // Legend in the gap between the plots, left of the target line (always mid-axis).
      const ly = (rBot + cTop) / 2;
      line([x0, ly, x0 + 0.04 * W, ly], colors.brand, 2.5);
      text("this run", x0 + 0.055 * W, ly, "left", C.text, 400, 0.9);
      line([x0 + 0.22 * W, ly, x0 + 0.26 * W, ly], C.axis, 2.5);
      text("last run", x0 + 0.275 * W, ly, "left", C.text, 400, 0.9);
    }

    // Time axis, shared by both plots, and the target.
    line([x0, cBot, x1, cBot], C.axis, 1.5);
    const tick = span <= 16 ? 2 : span <= 32 ? 4 : 8;
    for (let s = 0; s <= span; s += tick) text(String(s), xs(s), 0.885 * H, "center", C.muted, 400, 0.85);
    text("seconds since the trial began", (x0 + x1) / 2, 0.95 * H, "center", C.muted, 400, 0.9);
    line([xs(target), rTop - 0.01 * H, xs(target), cBot], colors.brand, 1.5, [5, 3]);
    text(`target ${target} s`, xs(target), 0.045 * H, "center", colors.brand, 600, 0.95);
  };

  return {
    step(dt) {
      t += dt;
      if (trial.food >= 0) {
        if (t >= trial.food + ITI) newTrial();
        return;
      }
      while (t >= nextPulse) {
        count++;
        lastPulse = flying[fi++ % flying.length] = nextPulse;
        nextPulse += gap();
      }
      if (trial.start < 0 && count >= startAt) trial.start = nextPress = t;
      // Pressing: steady, about press_rate presses/s; the first press after the target gets food.
      while (trial.start >= 0 && trial.food < 0 && t >= nextPress) {
        trial.presses.push(nextPress);
        if (nextPress >= target) eat(nextPress);
        else nextPress += Math.max(0.3, 1 + 0.3 * pressRng.normal()) / press_rate;
      }
    },

    draw() {
      drawClock();
      drawTrials();
    },

    // No setParam: every slider starts a fresh run, so the average shows one setting at a time
    // and the run before it stays on screen in grey for comparison.

    status: () => ({ trials: run.done }),
    readout: (time) => {
      const k = run.done;
      if (k < 2) return `${time.toFixed(1)} s simulated · trial ${n} · the average starts after the first trials`;
      const m = sum / k;
      const sd = Math.sqrt(Math.max(0, sumSq / k - m * m));
      return `${time.toFixed(0)} s simulated · ${k} trials · pressing starts at ${m.toFixed(1)} ± ${sd.toFixed(1)} s, a spread of ${Math.round((100 * sd) / m)}% of the start time`;
    },
  };
}

runDemo(makeSim);
