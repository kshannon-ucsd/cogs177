---
title: "Rat in a wheel: time cells"
summary: "A rat runs in place in a wheel, yet its hippocampal cells fire one after another, each at its own moment of the wait."
notebook: extra-credit-notebook-2     # Student Lab notebook for "Go further"

# Starting values. Presets and sliders change these. Names are lower_snake_case.
defaults:
  delay: 15         # s, how long the rat runs in the wheel before it may go to the maze
  n_cells: 40       # cells recorded
  jitter: 0.3       # s, how much each cell's firing time wanders from trial to trial (standard deviation)
  sort: 100         # %, rows in no particular order (0) to sorted by when each cell fires (100)
  max_rate: 15      # Hz, a cell's peak firing rate
  time_scale: 4     # simulated seconds per real second
  seed: 177         # same seed, same cells and spikes every time

sliders:
  - { param: delay, label: "Delay length", min: 6, max: 30, step: 1, unit: "s" }
  - { param: n_cells, label: "Cells recorded", min: 10, max: 80, step: 5 }
  - { param: jitter, label: "Timing jitter", min: 0, max: 3, step: 0.1, unit: "s" }
  - { param: sort, label: "Sort by firing time", min: 0, max: 100, step: 5, unit: "%" }

canvases:
  - { name: wheel, label: "Rat in the wheel" }
  - { name: cells, label: "Cells across the delay" }

# Each preset starts from the defaults and changes only what it lists. key = keyboard key.
presets:
  - { key: 1, label: "The sequence", params: { sort: 100 } }
  - { key: 2, label: "Unsorted", params: { sort: 0 } }
  - { key: 3, label: "Sloppy timing", params: { jitter: 2 } }

runSheet:
  - "Press **1** (the sequence). The rat runs in place, yet the red spikes march down the right panel: each cell fires at its own moment of the wait. Let a few trials go by and a diagonal builds up. Ask: *the rat isn't going anywhere, so what are these cells keeping track of?*"
  - "Press **2** (unsorted). The same cells, listed in no particular order: no pattern. Slowly drag *Sort by firing time* up to 100 % and the rows slide into the diagonal. Ask: *is the sequence in any one cell, or in the group?*"
  - "Press **3** (sloppy timing). Each cell's firing time now wanders by about 2 s from trial to trial. The diagonal blurs and the blue *Read from the cells* bar misses the real time by more: watch the red gap, and compare the *average miss* under the buttons with preset 1. Ask: *what does a clock made of cells need to be good at?*"
---

In 2008 Eva Pastalkova, György Buzsáki and colleagues trained rats to run a maze, turning left
and right on alternate trials. Between trials each rat had to run in a wheel for a while, the
delay. The rat stayed in one place, yet neurons in its hippocampus fired one after another across
the delay, each at its own moment, in much the same order every trial. The order even differed
before left and right turns, so it predicted which way the rat would go. Later work called such
neurons **time cells**: like place cells, but for moments instead of spots. Foster and Knierim (2012)
review how the hippocampus fires cells in sequences and how that may help rats learn routes, and
last class asked how brains measure elapsed time: a chain of cells that always fires in the same
order is one possible clock.

- **Left, rat in the wheel:** the rat runs through the delay, then leaves for the maze and the
  next trial starts. The gray bar is the real time into the delay. The blue bar is the time
  **read from the cells**: a decoder that knows each cell's usual timing looks at which cells
  spiked in the last second and picks the moment that best fits. Red marks how far off it is.
- **Right, cells across the delay:** one row per cell, time running left to right. The colour
  is how fast the cell fires at that moment, averaged over every trial so far and scaled to the
  cell's own peak: yellow is its busiest moment, dark blue barely firing. The white line is now,
  and the red dots are the spikes of the last second, the ones the decoder reads.
- **The model:** each cell has a **time field**, a moment of the delay when it fires hard (a
  bell-shaped bump in firing rate). More cells fire early than late, and later cells fire for
  longer, as in real recordings. Each trial every field shifts a little at random: the jitter.
- **Sorting** (presets 1 and 2): sorted by when they fire, the cells make a diagonal band, the
  sequence. In no particular order the same data looks like scattered blobs, so the sequence
  lives in the group, not in any one cell. The band widens toward the end, so this clock is
  fuzzier for long waits than short ones, much as timing errors grow with the interval in people
  and animals.
- **Sloppy timing** (preset 3): when each field wanders by seconds from trial to trial, the
  band blurs and the time read from the cells misses by more.

The model simplifies a lot: here a clock built into the code drives independent cells and an
ideal decoder reads them, while in the brain the network makes the sequence itself, and how is
still an open question.
