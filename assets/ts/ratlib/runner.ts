// Runs a demo. It finds the demo's container on the page, wires up the shared controls, and steps
// and draws the simulation on every animation frame. Each demo's demo.ts only has to say how to
// build its simulation from params. archetypes/demos/demo.ts is the smallest example.
//
// For tests, it keeps these attributes up to date: html[data-demo-ready], and on the container,
// data-sim-time, data-active-preset and whatever the sim's status() returns.

import { bindKeys, bindSliders, presenterMode, readConfig, type Params, type Preset } from "./controls";

export type Canvases = Record<string, HTMLCanvasElement>;

export interface Sim {
  /** Advances the simulation by dt seconds. */
  step(dt: number): void;
  /** Redraws every canvas. */
  draw(): void;
  /** Called when a slider moves. Return true if the sim applied the change itself. Otherwise it's rebuilt. */
  setParam?(name: string, value: number): boolean;
  /** Extra data-* attributes for the container, for example { "spike-count": 12 }. */
  status?(): Record<string, string | number>;
  /** One short line of text for [data-readout]. */
  readout?(time: number): string;
}

/** Builds a new simulation from params. It's called on load, on reset, for presets, and for slider changes the sim can't apply itself. */
export type MakeSim = (params: Params, canvases: Canvases) => Sim;

export interface RunOptions {
  /** Simulation time step in seconds. The default is 0.02. */
  dt?: number;
}

export function runDemo(make: MakeSim, opts: RunOptions = {}): void {
  const root = document.querySelector("script[data-demo-config]")?.closest<HTMLElement>("[data-demo]");
  if (!root) return; // not a demo page

  if (presenterMode()) root.querySelector("details[data-run-sheet]")?.setAttribute("open", "");

  const dt = opts.dt ?? 0.02;
  const config = readConfig(root);
  const canvases: Canvases = {};
  root.querySelectorAll<HTMLCanvasElement>("canvas[data-canvas]").forEach((c) => (canvases[c.dataset.canvas!] = c));
  const playButton = root.querySelector<HTMLButtonElement>('[data-action="play"]');
  const playLabel = playButton?.querySelector<HTMLElement>("[data-play-label]") ?? playButton;
  const presetButtons = [...root.querySelectorAll<HTMLButtonElement>("[data-preset]")];
  const readout = root.querySelector<HTMLElement>("[data-readout]");

  let params: Params = { ...config.params };
  let active: Preset | undefined;
  let sim = make(params, canvases);
  let time = 0;
  let carry = 0;
  let playing = true;
  let dirty = true;

  // Updates the test attributes and the readout. It runs every frame and right after a rebuild.
  const publish = () => {
    root.dataset.simTime = time.toFixed(1);
    for (const [k, v] of Object.entries(sim.status?.() ?? {})) root.setAttribute(`data-${k}`, String(v));
    if (readout && sim.readout) readout.textContent = sim.readout(time);
  };

  const rebuild = () => {
    sim = make(params, canvases);
    time = 0;
    carry = 0;
    dirty = true;
    publish();
  };

  const setPlaying = (on: boolean) => {
    playing = on;
    playButton?.setAttribute("aria-pressed", String(on));
    if (playLabel) playLabel.textContent = on ? "Pause" : "Play";
  };

  const setActive = (preset: Preset | undefined) => {
    active = preset;
    presetButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.preset === preset?.key)));
    if (preset) root.dataset.activePreset = preset.key;
    else delete root.dataset.activePreset;
  };

  const sliders = bindSliders(root, (name, value) => {
    params = { ...params, [name]: value };
    if (active && name in active.params) setActive(undefined); // the sliders no longer match the preset
    if (!sim.setParam?.(name, value)) return rebuild();
    dirty = true;
    publish();
  });

  // A preset starts from the front matter defaults, applies its own params on top, and starts playing.
  const applyPreset = (key: string): boolean => {
    const preset = config.presets.find((p) => p.key === key);
    if (!preset) return false;
    params = { ...config.params, ...preset.params };
    sliders.set(params);
    setActive(preset);
    rebuild();
    setPlaying(true);
    return true;
  };

  presetButtons.forEach((b) => b.addEventListener("click", () => applyPreset(b.dataset.preset!)));
  root.querySelector('[data-action="reset"]')?.addEventListener("click", rebuild);
  playButton?.addEventListener("click", () => setPlaying(!playing));
  bindKeys({ preset: applyPreset, reset: rebuild, toggle: () => setPlaying(!playing) });
  new ResizeObserver(() => (dirty = true)).observe(root);
  setPlaying(true);

  let last = performance.now();
  const frame = (now: number) => {
    // Real seconds since the last frame, capped so a hidden tab doesn't jump ahead.
    const elapsed = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (playing) {
      carry += elapsed * (params.time_scale ?? 1);
      while (carry >= dt) {
        sim.step(dt);
        time += dt;
        carry -= dt;
      }
      dirty = true;
    }
    if (dirty) {
      sim.draw();
      dirty = false;
    }
    publish();
    document.documentElement.dataset.demoReady = "true";
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
