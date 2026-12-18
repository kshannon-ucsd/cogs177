---
title: "Rat in a box: grid cells"
summary: "The same rat in a box. Each grid cell fires at many spots, and the spots form a repeating pattern of triangles that covers the whole box."
notebook: extra-credit-notebook-1     # Student Lab notebook for "Go further"

# Starting values. Presets and sliders change these. Names are lower_snake_case.
defaults:
  spacing: 40       # cm, distance between neighbouring fields of a cell's grid
  orientation: 15   # degrees, how far the grid's rows are turned from the bottom wall
  cell: 1           # which cell of the module to show, 1 to 9; each has its own offset (phase)
  speed: 20         # cm/s, the rat's average running speed
  max_rate: 15      # Hz, a cell's peak firing rate
  time_scale: 25    # simulated seconds per real second
  seed: 177         # same seed, same rat path every time

sliders:
  - { param: spacing, label: "Grid spacing", min: 25, max: 100, step: 1, unit: "cm" }
  - { param: orientation, label: "Grid angle", min: 0, max: 59, step: 1, unit: "degrees" }
  - { param: cell, label: "Which cell", min: 1, max: 9, step: 1 }

canvases:
  - { name: path, label: "Path and spikes" }
  - { name: ratemap, label: "Rate map" }

# Each preset starts from the defaults and changes only what it lists. key = keyboard key.
presets:
  - { key: 1, label: "Small grid", params: { spacing: 30 } }
  - { key: 2, label: "Big grid", params: { spacing: 70 } }
  - { key: 3, label: "Neighbour cell", params: { cell: 2 } }

runSheet:
  - "Press **1** (small grid). Point at the red dots piling up in clusters. Give the rate map half a minute to fill in: the clusters sit on the corners of triangles, six around each one. Ask: *how is this different from the place cell, which fired in just one spot?*"
  - "Press **2** (big grid). Same rat, same path, but a cell from lower down (more ventral) in the entorhinal cortex: fewer, bigger fields, farther apart. Ask: *why would the brain keep grids of different sizes?*"
  - "Press **3** (neighbour cell). Same spacing and angle as cell 1, but its fields sit in cell 1's gaps (the white dots). Slide *Which cell* from 1 to 9: each one is the same grid, shifted. Ask: *how many cells does it take so that some cell is firing wherever the rat is?*"
---

In 2005 Torkel Hafting and colleagues in May-Britt and Edvard Moser's lab recorded neurons in a
rat's **medial entorhinal cortex**, the hippocampus's main input from the rest of the cortex. They
found cells that fire at many spots, and the spots form a regular pattern of triangles that covers
the whole box: **grid cells** (Hafting et al. 2005). The Mosers shared the 2014 Nobel Prize with
John O'Keefe, who found place cells.

- **Left, path and spikes:** the rat's path in gray, and a red dot wherever the chosen cell fired.
  Dashed circles mark the middle of each of its fields. The blue **hexagon** joins the six fields
  around one field; each side is one **grid spacing** long.
- **Right, rate map:** as in the place-cell demo, the cell's spikes in each small square divided by
  the time the rat spent there. Yellow fires most, dark blue barely at all. Give it half a minute
  and the pattern shows: every field has six neighbours around it.
- **The model:** three ripples (cosine waves) laid across the box at 60° to each other, added up,
  with anything below zero cut to zero. Wherever all three peak together, the cell has a field,
  and that happens on a grid of triangles. A grid has a **spacing**, an **angle** and an
  **offset** (its phase: where its fields sit).
- **Small grid** and **Big grid:** spacing grows from the top (dorsal) to the bottom (ventral) of
  the entorhinal cortex: about 40 to 70 cm in Hafting et al.'s recordings, and bigger still
  further down. Cells come in groups, called **modules**, that share one spacing and angle.
- **Neighbour cell:** cells in the same module have different offsets, so their fields interleave
  (white dots: where cell 1 fires). A few cells together cover the whole box. Derdikman & Moser
  (2010) describe what happens in a new room: place cells remap, but a module's grids shift
  and turn together, keeping their offsets.

The model simplifies: real grids are a little irregular, their fields differ in strength, and the
nine offsets here are spread evenly, where real ones look scattered. RatInABox, the Python
package the Student Lab notebooks use, builds its grid cells from the same three waves.
