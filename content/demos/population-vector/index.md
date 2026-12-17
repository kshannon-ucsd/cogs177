---
title: "Reaching: the population vector"
summary: "Each neuron in motor cortex fires most for one direction of reach, and adding up the whole population's votes points to where the arm is going."
notebook: ""

# Starting values. Presets and sliders change these. Names are lower_snake_case.
defaults:
  n_neurons: 50     # neurons recorded, 1 to 200, each with its own preferred direction
  noise: 10         # Hz, how much each neuron's rate wobbles from moment to moment (standard deviation)
  lost: 0           # %, neurons silenced at random, as if by damage or failing electrodes
  baseline: 20      # Hz, a neuron's average rate over all directions
  depth: 15         # Hz, how far above baseline it fires for its preferred direction (and below for the opposite)
  time_scale: 1     # simulated seconds per real second
  seed: 177         # same seed, same neurons and targets every time

sliders:
  - { param: n_neurons, label: "Neurons", min: 1, max: 200, step: 1 }
  - { param: noise, label: "Noise", min: 0, max: 30, step: 1, unit: "Hz" }
  - { param: lost, label: "Neurons lost", min: 0, max: 90, step: 5, unit: "%" }

canvases:
  - { name: neurons, label: "Neurons and their population vector" }
  - { name: reach, label: "Cursor steered by the population vector" }

# Each preset starts from the defaults and changes only what it lists. key = keyboard key.
presets:
  - { key: 1, label: "8 neurons", params: { n_neurons: 8 } }
  - { key: 2, label: "200 neurons", params: { n_neurons: 200 } }
  - { key: 3, label: "Lose half", params: { n_neurons: 200, lost: 50 } }

runSheet:
  - "Press **1** (8 neurons). Point at the spokes on the left: each is one neuron, aimed at its favourite direction and as long as it's firing. The dark arrow adds them up. Ask: *could any one of these neurons tell you where the arm is going?*"
  - "Press **2** (200 neurons). The spokes bulge toward the orange target, the arrow sits on it, and the cursor flies straight. Ask: *each neuron is just as noisy as before, so why is the answer sharper?*"
  - "Press **3** (lose half). 100 neurons go silent (grey crosses), yet the reaches barely change. Ask: *what does that mean for a stroke, or for an implant whose electrodes fail?* Drag *Neurons lost* toward 90 % to find where it breaks."
---

In the 1980s Apostolos Georgopoulos and colleagues recorded neurons in a monkey's motor cortex
while it moved a handle from the centre out to one of eight targets. Each neuron fired most for
one direction, its **preferred direction**, and less the farther the reach was from it. No single
neuron says where the arm is going, but add up every neuron's preferred direction, weighted by how
much its firing rose above its average, and the sum points close to the real reach: the
**population vector**. Schwartz, Moran and Reina (2004) used it while monkeys traced shapes on a
screen that distorted their hand's path: motor cortex mostly followed what the hand actually did,
while some premotor neurons followed what the monkey saw.

- **Left, neurons:** each spoke is one neuron, pointing its preferred direction, as long as its
  firing rate right now. The dashed ring is the average rate, the **baseline**: blue spokes fire
  above it, grey ones below. The dark arrow is the population vector; the orange dot is the target.
- **Right, cursor:** the cursor starts in the middle and moves wherever the population vector
  points, with a fresh vote every tenth of a second; nothing else tells it where the target is.
  That's a **brain–computer interface**: Velliste and colleagues (2008) used a readout like this to
  let monkeys feed themselves with a robotic arm. Light blue lines are the last eight reaches.
- **The model:** each neuron fires at baseline plus a cosine of the angle between the reach and its
  preferred direction, plus random noise. A neuron below baseline votes *against* its direction.
- **8 neurons** wobbles and misses: noise, and gaps between so few preferred directions, push it
  off. **200 neurons** average the noise away. **Lose half** silences 100 of them, and the reaches
  barely suffer: the code fails gently instead of all at once.

Simplified: the arm is a dot, and real motor cortex neurons also care about speed, force, posture
and muscles, not just direction. Omrani and colleagues (2017) review that long-running argument.
