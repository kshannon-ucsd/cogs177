---
title: "{{ replace .File.ContentBaseName "-" " " | title }}"
summary: "One sentence for students: what this demo shows."
notebook: ""        # a Student Lab notebook name for the "Go further" link, or "" for none

# To use it in class, add `demo: {{ .File.ContentBaseName }}` to a day in data/<term>/calendar.yaml.
# It then opens with that week; until then it is always open.

# Starting values. Presets and sliders change these. Names are lower_snake_case.
defaults:
  speed: 20         # cm/s, the rat's average running speed
  time_scale: 2     # simulated seconds per real second
  seed: 1           # same seed, same rat path every time

sliders:
  - { param: speed, label: "Rat speed", min: 5, max: 50, step: 1, unit: "cm/s" }

canvases:
  - { name: main, label: "The box" }

# Each preset starts from the defaults and changes only what it lists. key = keyboard key.
presets:
  - { key: 1, label: "Slow", params: { speed: 8 } }
  - { key: 2, label: "Fast", params: { speed: 40 } }

runSheet:
  - "Press **1**. Point out what to look at."
  - "Press **2**. Ask the class what changed, and why."
---

What's going on, for students: a few short paragraphs on what they're seeing and why it matters.
Presenter mode (`?present=1`) hides this part.
