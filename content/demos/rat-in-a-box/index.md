---
title: "Rat in a box: place cells"
summary: "A rat explores a box. Each place cell fires only when the rat is in one spot, its place field."
notebook: extra-credit-notebook-1     # Student Lab notebook for "Go further"

# Starting values. Presets and sliders change these. Names are lower_snake_case.
defaults:
  field_width: 12   # cm, size of each place field (the Gaussian's standard deviation)
  speed: 20         # cm/s, the rat's average running speed
  cell: 1           # which cell to show, 1 to n_cells
  n_cells: 20       # place cells in the box
  room: 1           # which room; a new room moves every field (remapping)
  max_rate: 15      # Hz, a cell's peak firing rate
  time_scale: 5     # simulated seconds per real second
  seed: 177         # same seed, same rat path every time

sliders:
  - { param: field_width, label: "Field width", min: 4, max: 30, step: 1, unit: "cm" }
  - { param: speed, label: "Rat speed", min: 5, max: 50, step: 1, unit: "cm/s" }
  - { param: cell, label: "Which cell", min: 1, max: 20, step: 1 }

canvases:
  - { name: path, label: "Path and spikes" }
  - { name: ratemap, label: "Rate map" }

# Each preset starts from the defaults and changes only what it lists. key = keyboard key.
presets:
  - { key: 1, label: "Small fields", params: { field_width: 6 } }
  - { key: 2, label: "Big fields", params: { field_width: 25 } }
  - { key: 3, label: "New room", params: { room: 2 } }

runSheet:
  - "Press **1** (small fields). Point at the red dots: this cell fires in one small spot and nowhere else. Ask: *what is this cell telling the rest of the brain?*"
  - "Press **2** (big fields). The same cell now fires over a big patch. Ask: *small or big fields, which tells you more exactly where you are?* Watch the rate map on the right fill in."
  - "Press **3** (new room). Same rat, same path, but the field has moved. That's **remapping**: each room gets its own map. Slide *Which cell* to show that every cell moved."
---

In 1971 John O'Keefe and Jonathan Dostrovsky recorded single neurons in a rat's hippocampus and
found cells that fire only when the rat is in one part of its box. They called them
**place cells**, and the spot where a cell fires is its **place field**.

- **Left, path and spikes:** the rat's path in gray, and a red dot wherever the chosen cell
  fired. The dashed circle marks the middle of its field, where it fires hardest.
- **Right, rate map:** the box cut into small squares. Each square shows the cell's spikes
  there divided by the time the rat spent there, in spikes per second. Yellow fires most,
  dark blue barely at all, and blank squares haven't been visited yet. The map gets sharper
  the longer the rat explores.
- **The model:** each cell fires fastest at its field's centre and less the farther away the
  rat is (a bell-shaped, Gaussian bump). Spikes are random, so even inside the field the dots
  are scattered.
- **New room** moves every field to a new spot. Real place cells do this too: it's called
  **remapping**, and it lets the hippocampus keep a separate map for each place you know.

The cells follow the same model as RatInABox, the Python package the Student Lab notebooks use.
