// A new demo: a rat random-walks the box. Replace this with your simulation.
// The numbers live in index.md (defaults, sliders, presets). ratlib has the arena, the rat's
// path, cells, rate maps and drawing; content/demos/rat-in-a-box/demo.ts is a full example.

import {
  defaultMotion, drawBox, drawPath, drawRat, makeRng, runDemo, seedFrom, squareBox, startRat,
  stepRat, viewFor, type Canvases, type Params, type Sim,
} from "ts/ratlib";

const TRAIL = 3000; // path points kept

function makeSim(p: Params, canvases: Canvases): Sim {
  const { speed = 20, seed = 1 } = p;
  const arena = squareBox(1);
  const motion = { ...defaultMotion, speedMean: speed / 100, speedStd: (0.4 * speed) / 100 };
  const rng = makeRng(seedFrom(seed, 1));
  const rat = startRat(arena, motion, rng);
  const xs = [rat.x];
  const ys = [rat.y];

  return {
    step(dt) {
      stepRat(rat, arena, motion, rng, dt);
      xs.push(rat.x);
      ys.push(rat.y);
      if (xs.length > TRAIL) {
        xs.shift();
        ys.shift();
      }
    },
    draw() {
      const v = viewFor(canvases.main, arena);
      drawPath(v, xs, ys);
      drawRat(v, rat.x, rat.y, rat.heading);
      drawBox(v, arena);
    },
    readout: (t) => `${t.toFixed(1)} s simulated`,
  };
}

runDemo(makeSim);
