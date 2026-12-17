---
title: "Hemineglect: attention fades to the left"
summary: "After right parietal damage, a simulated patient marks the middle of a line too far right and crosses out only the lines on the right of a sheet."
notebook: ""

# Starting values. Presets and sliders change these. Names are lower_snake_case.
defaults:
  lesion: 90          # %, how far attention drops on the far left (0 = healthy)
  neck_vibration: 0   # cm, how far left vibrating the left neck muscles moves the felt body midline
  line_length: 20     # cm, length of each line the patient bisects
  gradient_width: 3   # cm, how gradually attention fades from right to left
  time_scale: 1       # simulated seconds per real second
  seed: 177           # same seed, same sheets and the same hand wobble every time

sliders:
  - { param: lesion, label: "Lesion severity", min: 0, max: 100, step: 5, unit: "%" }
  - { param: neck_vibration, label: "Neck vibration", min: 0, max: 10, step: 1, unit: "cm left" }
  - { param: line_length, label: "Line length", min: 6, max: 28, step: 1, unit: "cm" }

canvases:
  - { name: bisection, label: "Line bisection: mark the middle" }
  - { name: cancellation, label: "Cancellation: cross out every line" }

# Each preset starts from the defaults and changes only what it lists. key = keyboard key.
presets:
  - { key: 1, label: "Healthy", params: { lesion: 0 } }
  - { key: 2, label: "Right parietal lesion", params: { lesion: 90 } }
  - { key: 3, label: "Lesion + neck vibration", params: { lesion: 90, neck_vibration: 6 } }

runSheet:
  - "Press **1** (healthy). The blue attention curve is flat. The red marks sit on the grey middle line, and the pen starts on the left and crosses out all 40 lines. Ask: *if a patient ignores the left side of space, what will they do on each test?*"
  - "Press **2** (right parietal lesion). Point at the curve sagging on the left. The marks land about 2 cm right of the middle; the pen starts on the right, leaves most of the left undone and says *Done!* Drag *Line length* up: longer lines, bigger error. Ask: *why doesn't the patient go back for the ones they missed?*"
  - "Press **3** (lesion + neck vibration). Same lesion, but the felt midline (blue dashed) moves left and the curve moves with it: the marks come back toward the middle and more of the left gets crossed out. Ask: *what does this tell us about where the brain measures 'left' from?*"
---

After a stroke damages the right parietal cortex, many patients ignore the left side of space.
They eat from only the right half of the plate and describe only the right half of a room, yet
they aren't blind on the left: things there just fail to reach awareness. This is
**hemispatial neglect**, or **hemineglect** (Driver & Mattingley 1998). Two bedside tests show it
in minutes, and here a simulated patient does both.

- **Top strip, attention:** the model. The blue curve is how much attention each spot across the
  sheet gets, from none at the bottom of the strip to full at the top. After the lesion it fades
  toward the left as a smooth **gradient**, not a sharp cut at the midline. Pouget & Driver (2000)
  tie this to how parietal neurons code space: each hemisphere mostly codes the opposite side, so
  with the right one damaged, the neurons' response to a spot (their **gain**) is weaker the
  farther left it is.
- **Left, line bisection:** the patient marks the middle of each line (red tick); the grey dotted
  line is the true middle. The mark lands at the line's balance point, with each bit of line
  weighing as much as the attention it gets, plus a little hand wobble. The faded left end weighs
  little, so the mark slides right, and more so on longer lines, as in real patients.
- **Right, cancellation:** the patient tries to cross out all 40 short lines. Each line is
  noticed with a chance equal to the attention at its spot, and the pen (red dot) crosses out the
  nearest noticed one each time. Like real patients, it starts on the right and stops with much of
  the left untouched.
- **Neck vibration:** Karnath, Christ & Hartje (1993) vibrated the muscles at the back of the
  left side of the neck, which fools the brain about how the head sits on the trunk. Their patients
  missed fewer targets flashed on the left, and so did turning the trunk 15° left, but turning only
  the head did not. They argued that vibration moves the felt midline of the body to the left, so
  the neglected "left" is measured from the trunk: an **egocentric** (body-centred) frame. The
  slider moves the felt midline (blue dashed line), and the whole curve moves with it.
- **The presets:** **1** a healthy person, **2** a right parietal lesion, and **3** the same lesion
  with left neck vibration: better, but not cured.

The model is one fixed curve in one body-centred frame. Real neglect mixes several frames (eye,
head, trunk, even the object itself) and varies a lot between patients; the size of the vibration
shift here is a guess, and Karnath's patients were tested on flashed targets, not on these two tests.
