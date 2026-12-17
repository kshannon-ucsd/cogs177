// Hemineglect: line bisection and cancellation. After right parietal damage, attention fades
// from right to left across space, measured from the felt midline of the body. A simulated
// patient marks the middle of lines (left canvas) and crosses out lines on a sheet (right).
// The numbers live in index.md (defaults, sliders, presets); this file is the simulation.

import {
  colors, makeRng, runDemo, seedFrom, viewFor, type Canvases, type Params, type Sim, type View,
} from "ts/ratlib";

// Both canvases share one horizontal axis: x in cm across a 30 cm sheet centred on the patient's
// body midline (x = 0, left negative). Each canvas is a 34 x 34 arena; arena x = x + 17.
const BOX = { width: 34, height: 34 };
const HALF = -3; // cm: attention is half-way down this far left of the felt midline
const ROWS = 8; // bisection lines on show
const LINE_EVERY = 1.2; // s between bisection lines
const MARK_AFTER = 0.5; // s from a line appearing to the patient's mark
const CROSS_EVERY = 0.3; // s per crossed-out line
const HOLD = 8; // s a finished sheet stays up before the next one
const COLS = 8;
const TROWS = 5;
const N = COLS * TROWS; // 40 lines on the sheet, 20 each side, as in Albert's test
const PAGE_Y = 4; // arena y of the sheet's bottom edge; the sheet is 21 cm tall
const STRIP = [27, 32]; // arena y of the attention strip's bottom and top
const BLUE = "#1d4ed8"; // Tailwind blue-700
const BLUE_FILL = "#dbeafe"; // blue-100
const TEXT = "#475569"; // slate-600
const RULE = "#cbd5e1"; // slate-300

function makeSim(p: Params, canvases: Canvases): Sim {
  const { lesion = 90, neck_vibration = 0, line_length = 20, gradient_width = 3, seed = 177 } = p;
  let severity = lesion / 100;
  let felt = -neck_vibration; // the felt body midline, cm: vibration moves it left
  let length = line_length;
  const width = Math.max(0.5, gradient_width);

  // The model: attention at x is full on the right and fades to (100 - lesion)% on the far left,
  // a smooth (logistic) gradient placed relative to the felt midline, not to the sheet.
  const attention = (x: number) => 1 - severity / (1 + Math.exp((x - felt - HALF) / width));

  // Line bisection. Lines are centred on the body midline. The mark lands at the line's balance
  // point, each bit of line weighted by its attention, plus a little hand wobble.
  const wobble = makeRng(seedFrom(seed, 2));
  const lens = new Float64Array(ROWS);
  const marks = new Float64Array(ROWS);
  lens[0] = length;
  let nLines = 1;
  let lineT = 0;
  let marked = false;
  const bisect = (len: number) => {
    let sum = 0;
    let sumX = 0;
    for (let k = 0; k < 60; k++) {
      const x = ((k + 0.5) / 60 - 0.5) * len;
      sum += attention(x);
      sumX += attention(x) * x;
    }
    return Math.max(-len / 2, Math.min(len / 2, sumX / sum + 0.025 * len * wobble.normal()));
  };
  const meanMark = () => {
    let sum = 0;
    let n = 0;
    for (let k = Math.max(0, nLines - ROWS); k < nLines; k++) {
      if (k === nLines - 1 && !marked) continue;
      sum += marks[k % ROWS];
      n++;
    }
    return n ? sum / n : NaN;
  };
  const offset = (m: number) =>
    Math.abs(m) < 0.05 ? "on the middle" : `${Math.abs(m).toFixed(1)} cm ${m > 0 ? "right" : "left"} of the middle`;

  // Cancellation. A jittered grid of short lines; line i is noticed while luck[i] < its attention,
  // so it is noticed with a chance equal to the attention there. The pen starts at the most
  // noticeable line (leftmost on a tie) and then crosses out the nearest noticed one each time.
  const tx = new Float64Array(N);
  const ty = new Float64Array(N);
  const tilt = new Float64Array(N);
  const stroke = new Float64Array(N);
  const luck = new Float64Array(N);
  const crossed = new Uint8Array(N);
  const order = new Int16Array(N);
  let sheet = 0;
  let nCrossed = 0;
  let nLeft = 0; // crossed out on the left half
  let target = -1;
  let penT = 0;
  let idle = 0;
  let penX = 0;
  let penY = 0;
  const newSheet = () => {
    const r = makeRng(seedFrom(seed, 1, sheet)); // same sheet whatever the params
    for (let i = 0; i < N; i++) {
      tx[i] = -15 + (3.75 * (i % COLS + 0.5 + r.uniform(-0.3, 0.3)));
      ty[i] = 0.3 + 3.6 * (Math.floor(i / COLS) + 0.5 + r.uniform(-0.3, 0.3));
      tilt[i] = r.uniform(0, Math.PI);
      stroke[i] = tilt[i] + Math.PI / 2 + r.uniform(-0.4, 0.4);
      luck[i] = r.next();
    }
    crossed.fill(0);
    nCrossed = 0;
    nLeft = 0;
    target = -1;
    idle = 0;
  };
  newSheet();
  const pick = () => {
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < N; i++) {
      if (crossed[i] || luck[i] >= attention(tx[i])) continue;
      const score = nCrossed === 0 ? 0.0005 * tx[i] - attention(tx[i]) : (tx[i] - penX) ** 2 + (ty[i] - penY) ** 2;
      if (score < bestScore) {
        best = i;
        bestScore = score;
      }
    }
    return best;
  };

  // Drawing helpers, in sheet cm (x) and arena units (y, up).
  const open = (canvas: HTMLCanvasElement) => {
    const v = viewFor(canvas, BOX);
    v.ctx.font = `${Math.round(Math.min(18, Math.max(12, v.width / 28)))}px system-ui, sans-serif`;
    v.ctx.textBaseline = "middle";
    return v;
  };
  const X = (v: View, x: number) => v.px(x + BOX.width / 2);
  const say = (v: View, s: string, x: number, y: number, align: CanvasTextAlign = "center", color = TEXT) => {
    v.ctx.textAlign = align;
    v.ctx.fillStyle = color;
    v.ctx.fillText(s, X(v, x), v.py(y));
  };
  const rule = (
    v: View, x0: number, y0: number, x1: number, y1: number, color: string, w: number, dash: number[] = [],
  ) => {
    const { ctx } = v;
    ctx.save();
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(X(v, x0), v.py(y0));
    ctx.lineTo(X(v, x1), v.py(y1));
    ctx.stroke();
    ctx.restore();
  };
  // A short straight mark centred on (x, y), `half` long each way at `angle`.
  const tick = (v: View, x: number, y: number, angle: number, half: number, color: string, w: number) => {
    const [dx, dy] = [half * Math.cos(angle), half * Math.sin(angle)];
    rule(v, x - dx, y - dy, x + dx, y + dy, color, w);
  };
  // Top of each canvas: attention across the sheet, the true middle and the felt midline.
  const drawModel = (v: View, bottom: number) => {
    const { ctx } = v;
    const [y0, y1] = STRIP;
    const curve = () => {
      ctx.beginPath();
      for (let k = 0; k <= 60; k++) ctx.lineTo(X(v, -15 + k / 2), v.py(y0 + (y1 - y0) * attention(-15 + k / 2)));
    };
    curve();
    ctx.lineTo(X(v, 15), v.py(y0));
    ctx.lineTo(X(v, -15), v.py(y0));
    ctx.fillStyle = BLUE_FILL;
    ctx.fill();
    curve();
    ctx.strokeStyle = BLUE;
    ctx.lineWidth = 2;
    ctx.stroke();
    rule(v, -15, y0, 15, y0, RULE, 1);
    rule(v, -15, y1, 15, y1, RULE, 1, [2, 3]);
    rule(v, 0, bottom, 0, y1, colors.path, 1.5, [2, 3]);
    rule(v, felt, bottom, felt, y1, BLUE, 1.5, [6, 4]);
    say(v, "attention", 15, y1 + 1.1, "right", BLUE);
    say(v, "middle", 0.4, y1 + 1.1, "left");
    say(v, "felt midline", felt - 0.4, y1 + 1.1, "right", BLUE);
  };

  return {
    step(dt) {
      lineT += dt;
      if (!marked && lineT >= MARK_AFTER) {
        marks[(nLines - 1) % ROWS] = bisect(lens[(nLines - 1) % ROWS]);
        marked = true;
      }
      if (lineT >= LINE_EVERY) {
        lens[nLines % ROWS] = length;
        nLines++;
        lineT = 0;
        marked = false;
      }

      if (target >= 0 && (penT += dt) >= CROSS_EVERY) {
        crossed[target] = 1;
        order[nCrossed++] = target;
        if (tx[target] < 0) nLeft++;
        penX = tx[target];
        penY = ty[target];
        target = -1;
      }
      if (target < 0) {
        target = pick();
        if (target >= 0) {
          if (nCrossed === 0) {
            penX = tx[target];
            penY = ty[target];
          }
          penT = 0;
          idle = 0;
        } else if ((idle += dt) >= HOLD) {
          sheet++;
          newSheet();
        }
      }
    },

    draw() {
      const b = open(canvases.bisection);
      drawModel(b, 6.2);
      const shown = Math.min(nLines, ROWS);
      for (let j = 0; j < shown; j++) {
        const k = nLines - shown + j;
        const y = 24.2 - 2.4 * j;
        tick(b, 0, y, 0, lens[k % ROWS] / 2, colors.wall, 2);
        if (k < nLines - 1 || marked) tick(b, marks[k % ROWS], y, Math.PI / 2, 0.8, colors.spike, 3);
      }
      const m = meanMark();
      if (!Number.isNaN(m)) {
        rule(b, 0, 4.6, m, 4.6, colors.spike, 2);
        if (Math.abs(m) > 0.4) {
          const [tip, y, head] = [X(b, m), b.py(4.6), Math.sign(m) * 0.7 * b.scale];
          b.ctx.fillStyle = colors.spike;
          b.ctx.beginPath();
          b.ctx.moveTo(tip, y);
          b.ctx.lineTo(tip - head, y - Math.abs(head) / 2);
          b.ctx.lineTo(tip - head, y + Math.abs(head) / 2);
          b.ctx.fill();
        }
        say(b, `average mark: ${offset(m)}`, 0, 2.2, "center", colors.spike);
      }

      const c = open(canvases.cancellation);
      c.ctx.strokeStyle = RULE;
      c.ctx.lineWidth = 1;
      c.ctx.strokeRect(X(c, -15), c.py(PAGE_Y + 21), 30 * c.scale, 21 * c.scale);
      drawModel(c, PAGE_Y);
      const done = target < 0 && nCrossed > 0;
      say(c, `Sheet ${sheet + 1}`, -14.4, PAGE_Y + 19.8, "left");
      say(c, done ? "“Done!”" : "crossing out…", 14.4, PAGE_Y + 19.8, "right", done ? colors.spike : TEXT);
      for (let i = 0; i < N; i++) tick(c, tx[i], PAGE_Y + ty[i], tilt[i], 0.75, colors.wall, 1.5);
      const ctx = c.ctx;
      ctx.strokeStyle = "rgba(220, 38, 38, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 0; k < nCrossed; k++) ctx.lineTo(X(c, tx[order[k]]), c.py(PAGE_Y + ty[order[k]]));
      const f = target >= 0 ? Math.min(1, penT / CROSS_EVERY) : 0;
      const pen = target >= 0 ? [penX + f * (tx[target] - penX), penY + f * (ty[target] - penY)] : null;
      if (pen) ctx.lineTo(X(c, pen[0]), c.py(PAGE_Y + pen[1]));
      ctx.stroke();
      for (let k = 0; k < nCrossed; k++) {
        const i = order[k];
        tick(c, tx[i], PAGE_Y + ty[i], stroke[i], 0.85, colors.spike, 2.5);
      }
      if (pen) {
        ctx.fillStyle = colors.spike;
        ctx.beginPath();
        ctx.arc(X(c, pen[0]), c.py(PAGE_Y + pen[1]), 4, 0, 2 * Math.PI);
        ctx.fill();
      }
      say(c, `left: ${nLeft} of 20 crossed`, -7.5, 2.2);
      say(c, `right: ${nCrossed - nLeft} of 20 crossed`, 7.5, 2.2);
    },

    // Every slider changes live: the next mark and the next pick use the new attention curve.
    setParam(name, value) {
      if (name === "lesion") severity = value / 100;
      else if (name === "neck_vibration") felt = -value;
      else if (name === "line_length") length = value;
      else return false;
      return true;
    },

    status: () => ({ lines: nLines, crossed: nCrossed, sheet: sheet + 1 }),
    readout: (t) => {
      const m = meanMark();
      const bis = Number.isNaN(m) ? "…" : `marks ${offset(m)}`;
      const can = `sheet ${sheet + 1}: left ${nLeft}/20, right ${nCrossed - nLeft}/20 crossed out`;
      return `${t.toFixed(1)} s simulated · ${bis} · ${can}`;
    },
  };
}

runDemo(makeSim);
