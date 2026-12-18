---
title: "Rat on a track: phase precession"
summary: "As a rat runs through a place field, the cell fires a little earlier in each cycle of the hippocampus's theta rhythm, so the timing of a spike tells you how far through the field the rat is."
notebook: extra-credit-notebook-2     # Student Lab notebook for "Go further"

# Starting values. Presets and sliders change these. Names are lower_snake_case.
defaults:
  speed: 30          # cm/s, the rat's running speed
  field_length: 40   # cm, the stretch of track where a cell fires (the track is 100 cm)
  theta_freq: 8      # Hz, cycles per second of the theta rhythm
  precession: 300    # degrees, how much earlier in the cycle a cell fires leaving its field than entering it (0 = none)
  n_cells: 1         # place cells, with overlapping fields along the track
  max_rate: 25       # Hz, a cell's firing rate at its field's centre, averaged over a theta cycle
  time_scale: 0.3    # simulated seconds per real second: slow motion, so you can follow each theta cycle
  seed: 177          # same seed, same spikes every time

sliders:
  - { param: speed, label: "Rat speed", min: 10, max: 60, step: 1, unit: "cm/s" }
  - { param: field_length, label: "Field length", min: 20, max: 70, step: 5, unit: "cm" }
  - { param: theta_freq, label: "Theta rhythm", min: 4, max: 12, step: 1, unit: "Hz" }
  - { param: precession, label: "Precession", min: 0, max: 360, step: 30, unit: "°" }

canvases:
  - { name: track, label: "Track, theta rhythm and spikes" }
  - { name: phase, label: "Spike phase vs position" }

# Each preset starts from the defaults and changes only what it lists. key = keyboard key.
presets:
  - { key: 1, label: "One cell", params: { n_cells: 1 } }
  - { key: 2, label: "Run twice as fast", params: { speed: 60 } }
  - { key: 3, label: "Five cells", params: { n_cells: 5 } }

runSheet:
  - "Press **1** (one cell). On the left, each grey stripe or white gap is one theta cycle. Point at the red spikes and the shaded bumps under them: entering the field they fall late in the cycle, at its right end, and they slide left cycle by cycle. On the right, each lap adds dots to a diagonal band. Ask: *if you only knew a spike's phase, could you say where the rat is?*"
  - "Press **2** (twice as fast). The rat now crosses the field in half as many cycles, so the spike moves earlier by a bigger step each cycle, yet the band on the right fills in over the same stretch of track. Ask: *is the phase keeping track of time, or of position?*"
  - "Press **3** (five cells, overlapping fields). In each cycle the cells under the rat fire in the order it meets them, red to violet, top row to bottom: a **theta sequence**, a stretch of the path played in an eighth of a second. On the right, each cell has its own band, shifted along the track. Ask: *what could the brain do with that?* Then drag *Precession* to 0: the bands go flat and the order is gone."
---

In 1993 John O'Keefe and Michael Recce compared place cells' spikes with the **theta rhythm**, a
steady wave of about 8 cycles per second in the hippocampus's **local field potential** (LFP,
the summed electrical activity of many nearby cells) that is strong while a rat runs. They
found **phase precession**: as the rat crosses a cell's place field, the cell fires at an earlier
and earlier point, or **phase**, of each theta cycle. So the timing of a spike says how far through
the field the rat is, which its firing rate alone can't (the rate is the same going in as coming
out).

- **Left, track, theta and spikes:** at the top, the rat (blue) on the track and each cell's
  place field as a coloured bump, higher where the cell fires faster. Below, the theta rhythm over
  the last 1.25 seconds, newest at the right: each grey stripe or white gap is one cycle, trough
  to trough. The cell's spikes appear as dots on the wave and as ticks underneath, over a shaded
  bump in each cycle: the cell's firing rate, how likely it is to fire at each moment. Watch where
  the bump sits in its cycle: late (to the right) as the rat enters the field, earlier and earlier
  as it leaves.
- **Right, spike phase vs position:** every spike, placed by where the rat was (across) and its
  phase in the theta cycle (up, 0° at the start of a cycle to 360° at the end). This lap's spikes
  are dark, earlier laps faint. Lap after lap they pile up into the diagonal band O'Keefe and
  Recce saw.
- **The model:** each cell fires fastest at its field's centre (a bell-shaped, Gaussian bump, as
  in the place-cell demo), and mostly near one preferred phase of theta. That preferred phase
  slides steadily earlier from the field's start to its end. It is set by position, not time.
  Spikes are random, so the band is fuzzy.
- **Run twice as fast** squeezes the field into half as many cycles, so the spike moves earlier
  by a bigger step each cycle, but the band stays on the same stretch of track. O'Keefe and Recce found phase followed
  the rat's position better than the time since it entered the field.
- **Five cells** have overlapping fields. In each cycle they fire in track order: the cell whose
  field the rat is leaving first, the one it is entering last. This **theta sequence** plays the
  stretch of path around the rat within one cycle, many times faster than the rat runs it.
  Fernández-Ruiz and colleagues (2017) found that this timing is shaped by two inputs to CA1, from
  CA3 and from the entorhinal cortex, which arrive at different phases of theta, each with its
  own faster **gamma** rhythm.

What the model simplifies: the phase shift is built straight into each cell, the rat runs at a
steady speed, and the track is drawn straight but joined end to end like a loop. *Why* the phase
advances is next class's question (Maurer and McNaughton 2007 review the models), as are fields
up to about 10 m long at the ventral (lower) end of the hippocampus (Kjelstrup and colleagues
2008): try *Field length* to see what this model predicts for bigger fields.
