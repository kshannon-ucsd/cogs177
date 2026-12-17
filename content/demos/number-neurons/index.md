---
title: "How many dots: number neurons"
summary: "Number neurons each fire most for one preferred number of dots, so at a glance 2 vs 3 is easy to tell apart and 8 vs 9 is hard."
notebook: ""        # a Student Lab notebook name for the "Go further" link, or "" for none

# Starting values. Presets and sliders change these. Names are lower_snake_case.
defaults:
  first: 4          # dots, one of the two numbers to tell apart (shown in blue)
  second: 5         # dots, the other number (shown in orange)
  tuning_width: 25  # %, how wide each neuron's tuning is, as a share of its preferred number (the Weber fraction)
  max_rate: 15      # Hz, a neuron's firing rate for its preferred number
  base_rate: 2      # Hz, its firing rate for numbers far from it
  time_scale: 1     # simulated seconds per real second (one trial takes 2 s)
  seed: 177         # same seed, same trials every time

sliders:
  - { param: first, label: "First number", min: 1, max: 16, step: 1, unit: "dots" }
  - { param: second, label: "Second number", min: 1, max: 16, step: 1, unit: "dots" }
  - { param: tuning_width, label: "Tuning width", min: 10, max: 60, step: 5, unit: "%" }

canvases:
  - { name: display, label: "What the monkey sees" }
  - { name: neurons, label: "Number neurons" }

# Each preset starts from the defaults and changes only what it lists. key = keyboard key.
presets:
  - { key: 1, label: "Small: 2 vs 3", params: { first: 2, second: 3 } }
  - { key: 2, label: "Big: 8 vs 9", params: { first: 8, second: 9 } }
  - { key: 3, label: "Same ratio: 8 vs 12", params: { first: 8, second: 12 } }

runSheet:
  - "Press **1** (2 vs 3). As the dots flash, ask: *2 or 3?* Everyone knows at a glance. Point at the blue and orange bars: the neuron that prefers 2 fires far more than the one that prefers 3, so the readout is nearly always right."
  - "Press **2** (8 vs 9). Ask: *8 or 9? No counting!* Now the two bars are almost the same height, because the bump of activity is wide, and the score sinks towards 50%, a coin flip. Ask: *both pairs differ by one, so why is this one so much harder?*"
  - "Press **3** (8 vs 12). The same ratio as 2 vs 3 (3 to 2), and it's easy again. That's **Weber's law**: the ratio matters, not the difference. Then press **2** again and drag *Tuning width* down to 10%: with sharper neurons, 8 vs 9 gets easier."
---

Monkeys can judge how many dots they saw without counting, and their parietal and prefrontal
cortex has **number neurons**: each fires most for its own **preferred number** of items and
less for numbers further away. Nieder, Diester and Tudusciuc (2006) recorded in the parietal
cortex while monkeys judged how many items they saw, shown all at once or one after another.
Different neurons tracked the items as they came in each way, and once all had been shown,
another group coded how many there were, whichever way they had come.

- **Left, what the monkey sees:** each trial flashes the first or the second number of dots.
  Sizes and positions change every time, so only the number stays the same. Then it shows what
  was there, what the neurons said, and the score so far (green right, red wrong).
- **Right, number neurons:** one bar per neuron, ordered by preferred number: its spikes while
  the dots were on. The dashed curve is the average pattern for that number. The **readout**
  compares just two neurons, the one that prefers the first number (blue) and the one that
  prefers the second (orange), and answers with whichever fired more.
- **The model:** each neuron's rate falls off in a bell shape around its preferred number, and
  the bell is a fixed share of that number wide (*Tuning width*, also called the **Weber
  fraction**). So bells get wider for bigger numbers: the neuron for 2 barely fires for 3, but
  the neuron for 8 fires almost as much for 9. On a logarithmic scale, where 1, 2, 4, 8 and 16
  are evenly spaced, every bell has the same symmetric shape, as real tuning curves do.
- **2 vs 3** is easy and **8 vs 9** is close to a coin flip, though both differ by one.
  **8 vs 12** has the same ratio as 2 vs 3 and is just as easy. Monkeys and people show the same
  pattern: what matters is the ratio of the two numbers, not the difference. This is
  **Weber's law**.
- **Is it really number?** Núñez (2017) argues that this is a sense of *approximate quantity*,
  which many animals share. Exact number (8 is not 9, counting, numerals) is a cultural tool
  that people build with language and symbols, not an evolved capacity.

Each bar here is one neuron, and the readout looks at just two of them. A real brain has
thousands of number neurons, and how it reads them out is still an open question.
