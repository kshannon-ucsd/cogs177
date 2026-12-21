// The place cells demo. A rat random-walks a 1 m box past n place cells. The left canvas draws the
// chosen cell's spikes on the rat's path, and the right canvas builds up its rate map.
// Defaults, sliders and presets are set in index.md.

import {
  RateMap, defaultMotion, drawBox, drawCircle, drawDots, drawHeatmap, drawPath, drawRat,
  makePlaceCells, makeRng, placeRates, poissonSpikes, runDemo, seedFrom, squareBox, startRat,
  stepRat, viewFor, type Canvases, type Params, type Sim,
} from "ts/ratlib";

const CM = 0.01; // params are in cm, and ratlib works in meters
const SAMPLE = 0.1; // seconds between stored path points
const MAX_POINTS = 6000; // path points to keep, which covers the last 10 minutes

function makeSim(p: Params, canvases: Canvases): Sim {
  const { field_width = 12, speed = 20, cell: chosen = 1, n_cells = 20, room = 1, max_rate = 15, seed = 177 } = p;
  const arena = squareBox(1);
  const motion = { ...defaultMotion, speedMean: speed * CM, speedStd: 0.4 * speed * CM };

  // The path, spikes and fields each use their own seeded stream. The path doesn't depend on the
  // room or the fields, so after "New room" the rat runs the same path past fields in new places.
  const pathRng = makeRng(seedFrom(seed, 1));
  const spikeRng = makeRng(seedFrom(seed, 2));
  const cells = makePlaceCells(n_cells, arena, makeRng(seedFrom(seed, 3, room)), {
    width: field_width * CM,
    maxRate: max_rate,
  });

  const rat = startRat(arena, motion, pathRng);
  const map = new RateMap(arena, cells.n, 25);
  const rates = new Float64Array(cells.n);
  const spiked = new Uint8Array(cells.n);
  const pathX = [rat.x];
  const pathY = [rat.y];
  const spikeX: number[][] = Array.from({ length: cells.n }, () => []);
  const spikeY: number[][] = Array.from({ length: cells.n }, () => []);
  const pick = (v: number) => Math.min(cells.n, Math.max(1, Math.round(v))) - 1;
  let cell = pick(chosen);
  let sinceSample = 0;
  let peak = 0;

  return {
    step(dt) {
      stepRat(rat, arena, motion, pathRng, dt);
      placeRates(cells, rat.x, rat.y, rates);
      poissonSpikes(rates, dt, spikeRng, spiked);
      map.add(rat.x, rat.y, dt, spiked);
      for (let c = 0; c < cells.n; c++) {
        if (!spiked[c]) continue;
        spikeX[c].push(rat.x);
        spikeY[c].push(rat.y);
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
      const left = viewFor(canvases.path, arena);
      drawPath(left, [...pathX, rat.x], [...pathY, rat.y]);
      drawCircle(left, cells.centers[2 * cell], cells.centers[2 * cell + 1], cells.width);
      drawDots(left, spikeX[cell], spikeY[cell]);
      drawRat(left, rat.x, rat.y, rat.heading);
      drawBox(left, arena);

      const right = viewFor(canvases.ratemap, arena);
      const r = map.rates(cell, 1);
      peak = 0;
      for (const v of r) if (v > peak) peak = v;
      drawHeatmap(right, arena, r, map.bins, peak);
      drawBox(right, arena);
    },

    // Changing the cell or speed updates the running sim. Anything else, like field width or room, starts it over.
    setParam(name, value) {
      if (name === "cell") cell = pick(value);
      else if (name === "speed") Object.assign(motion, { speedMean: value * CM, speedStd: 0.4 * value * CM });
      else return false;
      return true;
    },

    status: () => ({ "spike-count": spikeX[cell].length }),
    readout: (t) =>
      `${t.toFixed(1)} s simulated · cell ${cell + 1}: ${spikeX[cell].length} spikes · rate map peak ${peak.toFixed(1)} Hz`,
  };
}

runDemo(makeSim);
