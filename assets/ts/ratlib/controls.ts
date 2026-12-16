// Page controls every demo shares: preset buttons and number keys, R to reset, space to
// play/pause, sliders, and presenter mode. layouts/demos/page.html renders the buttons and
// sliders from the demo's front matter; this file only wires them up.

export type Params = Record<string, number>;

export interface Preset {
  key: string;
  label: string;
  params: Params;
}

export interface DemoConfig {
  params: Params;
  presets: Preset[];
}

/** The demo's starting params and presets, from the JSON block the layout writes from front matter. */
export function readConfig(root: HTMLElement): DemoConfig {
  const el = root.querySelector<HTMLScriptElement>("script[data-demo-config]");
  const raw = el ? JSON.parse(el.textContent || "{}") : {};
  const presets: Preset[] = (raw.presets ?? []).map((p: Preset) => ({ ...p, key: String(p.key), params: p.params ?? {} }));
  return { params: raw.params ?? {}, presets };
}

/** ?present=1 turns on presenter mode: big controls, no site chrome, no student notes (demo.css). */
export function presenterMode(): boolean {
  const on = new URLSearchParams(location.search).get("present") === "1";
  if (on) document.documentElement.dataset.present = "true";
  return on;
}

/** True while the user is typing somewhere, so keys must not trigger the demo. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  return target instanceof HTMLInputElement && !["range", "checkbox", "radio", "button"].includes(target.type);
}

export interface KeyHandlers {
  /** Returns true if the key was a preset. */
  preset(key: string): boolean;
  reset(): void;
  toggle(): void;
}

/** Number keys pick presets, R resets, space plays and pauses. */
export function bindKeys(h: KeyHandlers): void {
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
    if (e.key === " ") {
      e.preventDefault(); // don't scroll the page
      if (!e.repeat) h.toggle();
    } else if (e.key === "r" || e.key === "R") {
      h.reset();
    } else if (h.preset(e.key)) {
      e.preventDefault();
    }
  });
  // A focused button "clicks" itself when space comes back up; space already did play/pause.
  document.addEventListener("keyup", (e) => {
    if (e.key === " " && e.target instanceof HTMLButtonElement) e.preventDefault();
  });
}

/** Shows a number with as many decimals as the slider's step. */
function format(value: number, step: string): string {
  const decimals = (step.split(".")[1] ?? "").length;
  return value.toFixed(decimals);
}

export interface Sliders {
  /** Moves the sliders to match params (after a preset). */
  set(params: Params): void;
}

/** Wires each input[data-param]: shows its value in [data-param-value] and reports every change. */
export function bindSliders(root: HTMLElement, onChange: (name: string, value: number) => void): Sliders {
  const sliders = [...root.querySelectorAll<HTMLInputElement>("input[data-param]")];
  const show = (input: HTMLInputElement) => {
    const out = root.querySelector(`[data-param-value="${input.dataset.param}"]`);
    if (out) out.textContent = format(Number(input.value), input.step || "1");
  };
  for (const input of sliders) {
    show(input);
    input.addEventListener("input", () => {
      show(input);
      onChange(input.dataset.param!, Number(input.value));
    });
  }
  return {
    set(params) {
      for (const input of sliders) {
        const value = params[input.dataset.param!];
        if (value === undefined) continue;
        input.value = String(value);
        show(input);
      }
    },
  };
}
