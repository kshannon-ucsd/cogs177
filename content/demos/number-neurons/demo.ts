// Number neurons: each trial flashes either the first or the second number of dots, and 20
// neurons tuned to number (preferring 1 to 20 items) respond. A readout compares the neuron
// that prefers the first number with the one that prefers the second: the one that fires more
// is the answer. The numbers live in index.md (defaults, sliders, presets); this file is the simulation.

import { colors, makeRng, poissonSpikes, runDemo, seedFrom, squareBox, viewFor, type Canvases, type Params, type Sim } from "ts/ratlib";

const N = 20; // neurons, preferring 1, 2, ... 20 items
const MAX_DOTS = 16; // the sliders' maximum
const BLANK = 0.3; // s, blank screen before the dots
const ON = 0.8; // s, dots on screen; spikes are counted only now
const TRIAL = 2; // s, a whole trial: blank, dots, then the answer
const HISTORY = 20; // trials in the right/wrong strip

const BLUE = colors.brand; // the first number and its neuron
const AMBER = "#d97706"; // the second number and its neuron
const RIGHT = "#16a34a";
const WRONG = colors.spike;
const TEXT = "#334155";
const MUTED = "#64748b";
const FAINT = "#e2e8f0";
const BAR = "#cbd5e1";
const INK = "#1e293b";
const BOX = squareBox(1); // only for viewFor, which sizes and clears a canvas

type Ctx = CanvasRenderingContext2D;
type Seg = [text: string, color: string, bold?: boolean];
const fontPx = (w: number) => Math.round(Math.min(18, Math.max(12, w / 26))); // bigger on a projector
const font = (px: number, bold = false) => `${bold ? "600 " : ""}${px}px system-ui, sans-serif`;

/** One line of text in several colours, centred on x. */
function drawSegs(ctx: Ctx, segs: Seg[], x: number, y: number, px: number): void {
  let at = x;
  for (const [s, , bold] of segs) {
    ctx.font = font(px, bold);
    at -= ctx.measureText(s).width / 2;
  }
  ctx.textAlign = "left";
  for (const [s, color, bold] of segs) {
    ctx.font = font(px, bold);
    ctx.fillStyle = color;
    ctx.fillText(s, at, y);
    at += ctx.measureText(s).width;
  }
}

/** Strokes straight lines through [x0, y0, x1, y1, ...], dashed if asked. */
function stroke(ctx: Ctx, pts: number[], color: string, width: number, dash: number[] = []): void {
  ctx.save();
  ctx.setLineDash(dash);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
  ctx.restore();
}

function makeSim(p: Params, canvases: Canvases): Sim {
  const { first = 4, second = 5, tuning_width = 25, max_rate = 15, base_rate = 2, seed = 177 } = p;
  const pick = (v: number) => Math.min(MAX_DOTS, Math.max(1, Math.round(v)));
  const a = pick(first);
  const b = pick(second);
  const w = tuning_width / 100; // the bell's width on a log scale, about this share of the preferred number

  // A neuron's firing rate (Hz) when n items are shown: a bell around its preferred number,
  // Gaussian on a log scale, so it is wider for bigger numbers.
  const rate = (pref: number, n: number) => {
    const d = Math.log(n / pref);
    return base_rate + (max_rate - base_rate) * Math.exp(-(d * d) / (2 * w * w));
  };

  const trialRng = makeRng(seedFrom(seed, 1)); // which number, and where the dots go
  const spikeRng = makeRng(seedFrom(seed, 2));
  const rates = new Float64Array(N);
  const spiked = new Uint8Array(N);
  const counts = new Float64Array(N); // spikes while the dots were on
  const dotX = new Float64Array(MAX_DOTS), dotY = new Float64Array(MAX_DOTS), dotR = new Float64Array(MAX_DOTS);
  const history = new Uint8Array(HISTORY); // 1 right, 0 wrong; a ring of the last trials
  let t = 0; // s into this trial
  let trialNo = 0, shown = a, guess = 0, trials = 0, correct = 0;
  let onScreen = 0; // the number whose average pattern is drawn (0: none yet)
  let started = false, decided = false, right = false, tie = false;
  const color = (n: number) => (n === a ? BLUE : AMBER);
  const score = () => `right on ${correct} of ${trials} (${Math.round((100 * correct) / trials)}%)`;

  // Dots inside a unit disc. Their total area is drawn at random, whatever the number, and each
  // dot's size and place vary, so the only thing that stays the same is how many there are.
  const layDots = (n: number) => {
    const r0 = Math.sqrt(trialRng.uniform(0.06, 0.16) / n);
    for (let i = 0; i < n; i++) {
      const r = Math.min(0.35, r0 * trialRng.uniform(0.75, 1.25));
      let x = 0, y = 0;
      for (let tries = 0, clear = false; tries < 300 && !clear; tries++) {
        const rho = (0.92 - r) * Math.sqrt(trialRng.next());
        const th = 2 * Math.PI * trialRng.next();
        x = rho * Math.cos(th);
        y = rho * Math.sin(th);
        clear = true;
        for (let j = 0; j < i && clear; j++) clear = Math.hypot(x - dotX[j], y - dotY[j]) > r + dotR[j] + 0.05;
      }
      dotX[i] = x;
      dotY[i] = y;
      dotR[i] = r;
    }
  };

  const newTrial = () => {
    trialNo++;
    started = decided = false;
    shown = trialRng.next() < 0.5 ? a : b;
    for (let i = 0; i < N; i++) rates[i] = rate(i + 1, shown);
    layDots(shown);
  };

  // The readout: whichever of the two neurons fired more is the answer (a tie is a coin flip).
  const decide = () => {
    decided = true;
    if (a === b) return;
    const ka = counts[a - 1], kb = counts[b - 1];
    tie = ka === kb;
    guess = ka > kb ? a : kb > ka ? b : spikeRng.next() < 0.5 ? a : b;
    right = guess === shown;
    history[trials++ % HISTORY] = right ? 1 : 0;
    if (right) correct++;
  };

  newTrial();

  const drawDisplay = () => {
    const { ctx, width: W, height: H } = viewFor(canvases.display, BOX, 0);
    const px = fontPx(W);
    const cx = W / 2, cy = H * 0.4, R = Math.min(W, H) * 0.33;
    ctx.fillStyle = colors.empty;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, 2 * Math.PI);
    ctx.fill();
    ctx.textBaseline = "alphabetic";
    ctx.font = font(px);
    ctx.fillStyle = MUTED;
    ctx.textAlign = "left";
    ctx.fillText(`Trial ${trialNo}`, px * 0.7, px * 1.5);

    if (t < BLANK) {
      const c = px * 0.6; // a fixation cross
      stroke(ctx, [cx - c, cy, cx + c, cy], MUTED, 2);
      stroke(ctx, [cx, cy - c, cx, cy + c], MUTED, 2);
    } else {
      ctx.globalAlpha = decided ? 0.3 : 1; // the dots fade once the flash is over
      ctx.fillStyle = INK;
      ctx.beginPath();
      for (let i = 0; i < shown; i++) {
        ctx.moveTo(cx + (dotX[i] + dotR[i]) * R, cy - dotY[i] * R);
        ctx.arc(cx + dotX[i] * R, cy - dotY[i] * R, dotR[i] * R, 0, 2 * Math.PI);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    const y1 = cy + R + px * 2;
    const line: Seg[] =
      a === b ? [["Pick two different numbers", MUTED]]
      : !decided ? [["Was it ", TEXT], [`${a}`, BLUE, true], [" or ", TEXT], [`${b}`, AMBER, true], [" dots?", TEXT]]
      : [["It was ", TEXT], [`${shown}`, color(shown), true], [tie ? " · a tie, neurons guessed " : " · neurons said ", TEXT],
         [`${guess}`, color(guess), true], [right ? " · right" : " · wrong", right ? RIGHT : WRONG, true]];
    drawSegs(ctx, line, cx, y1, px);
    drawSegs(ctx, [[trials ? score().replace("r", "R") : "No answers yet", MUTED]], cx, y1 + px * 1.6, px);

    // The last trials, oldest on the left: green right, red wrong.
    const s = px * 0.75, gap = px * 0.25, y3 = y1 + px * 2.5;
    const x0 = cx - (HISTORY * (s + gap) - gap) / 2;
    const filled = Math.min(trials, HISTORY);
    ctx.lineWidth = 1;
    for (let k = 0; k < HISTORY; k++) {
      const x = x0 + k * (s + gap);
      if (k < filled) {
        ctx.fillStyle = history[(trials - filled + k) % HISTORY] ? RIGHT : WRONG;
        ctx.fillRect(x, y3, s, s);
      } else {
        ctx.strokeStyle = BAR;
        ctx.strokeRect(x + 0.5, y3 + 0.5, s - 1, s - 1);
      }
    }
  };

  const drawNeurons = () => {
    const { ctx, width: W, height: H } = viewFor(canvases.neurons, BOX, 0);
    const px = fontPx(W);
    const L = px * 3.2, T = px * 3.8, pw = W - L - px * 1.2, ph = H - T - px * 3.6, bw = pw / N;
    const yMax = 5 * Math.ceil((max_rate * ON * 1.6) / 5);
    const X = (pref: number) => L + (pref - 0.5) * bw; // middle of a neuron's bar
    const Y = (count: number) => T + ph * (1 - Math.min(count, yMax) / yMax);
    const dash = [px * 0.4, px * 0.3];
    const both = a === b ? [a] : [a, b];

    ctx.font = font(px);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = MUTED;
    for (let k = 0; k <= yMax; k += 5) {
      stroke(ctx, [L, Math.round(Y(k)) + 0.5, L + pw, Math.round(Y(k)) + 0.5], FAINT, 1);
      ctx.fillText(String(k), L - px * 0.4, Y(k));
    }
    ctx.save();
    ctx.translate(px * 0.8, T + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.fillText("Spikes while the dots are on", 0, 0);
    ctx.restore();

    for (let i = 0; i < N; i++) {
      ctx.fillStyle = i + 1 === a ? BLUE : i + 1 === b ? AMBER : BAR;
      ctx.fillRect(X(i + 1) - bw * 0.36, Y(counts[i]), bw * 0.72, Y(0) - Y(counts[i]));
    }

    // The average pattern for the number on screen: what the bars would show with no noise.
    if (onScreen) {
      const pts: number[] = [];
      for (let q = 1; q <= N + 1e-9; q += 0.1) pts.push(X(q), Y(ON * rate(q, onScreen)));
      stroke(ctx, pts, MUTED, px / 8, dash);
    }
    stroke(ctx, [L, Math.round(Y(0)) + 0.5, L + pw, Math.round(Y(0)) + 0.5], TEXT, 1);

    // The two neurons the readout compares: their spike counts (with a white halo, so the dashed
    // curve can't hide them) and their labels on the axis, in colour.
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = font(px, true);
    ctx.strokeStyle = "white";
    ctx.lineWidth = px / 3;
    ctx.lineJoin = "round";
    for (const n of both) {
      ctx.fillStyle = color(n);
      if (started) {
        ctx.strokeText(String(counts[n - 1]), X(n), Y(counts[n - 1]) - px * 0.4);
        ctx.fillText(String(counts[n - 1]), X(n), Y(counts[n - 1]) - px * 0.4);
      }
      ctx.fillText(String(n), X(n), Y(0) + px * 1.3);
    }
    ctx.font = font(px);
    ctx.fillStyle = MUTED;
    for (const n of [1, 5, 10, 15, 20]) if (Math.abs(n - a) > 1 && Math.abs(n - b) > 1) ctx.fillText(String(n), X(n), Y(0) + px * 1.3);
    ctx.fillText("Neuron's preferred number", L + pw / 2, H - px * 0.7);

    // Legend: the two coloured neurons, and the dashed average.
    ctx.textAlign = "left";
    let x = L;
    for (const n of both) {
      ctx.fillStyle = color(n);
      ctx.fillRect(x, px * 0.6, px * 0.8, px * 0.8);
      ctx.fillStyle = TEXT;
      ctx.fillText(`prefers ${n}`, x + px * 1.2, px * 1.35);
      x += px * 2.4 + ctx.measureText(`prefers ${n}`).width;
    }
    if (onScreen) {
      stroke(ctx, [L, px * 2.45, L + px * 1.6, px * 2.45], MUTED, px / 8, dash);
      ctx.fillText(`average for ${onScreen} dots`, L + px * 2, px * 2.75);
    }
  };

  return {
    step(dt) {
      t += dt;
      if (t >= TRIAL) {
        t -= TRIAL;
        newTrial();
      }
      if (t < BLANK) return;
      if (!started) {
        started = true;
        counts.fill(0);
        onScreen = shown;
      }
      if (t < BLANK + ON) {
        poissonSpikes(rates, dt, spikeRng, spiked);
        for (let i = 0; i < N; i++) counts[i] += spiked[i];
      } else if (!decided) decide();
    },

    draw() {
      drawDisplay();
      drawNeurons();
    },

    // Every slider changes the task, so the sim starts over (and the score with it): no setParam.

    status: () => ({ trials, correct }),
    readout: (time) =>
      `${time.toFixed(1)} s simulated · trial ${trialNo} · ` +
      (a === b ? "pick two different numbers" : `${a} vs ${b}: ${trials ? score() : "no answers yet"}`),
  };
}

runDemo(makeSim);
