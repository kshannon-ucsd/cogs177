---
title: "Brain clock: dopamine and interval timing"
summary: "A model clock in a mouse's brain counts pulses to tell when 12 seconds are up, and dopamine changes how fast and how reliably it runs."
notebook: ""

# Starting values. Presets and sliders change these. Names are lower_snake_case.
defaults:
  target: 12        # s, the fixed interval: the first press after this earns food
  clock_speed: 100  # %, the pacemaker's speed compared with when the mouse learned the task
  clock_noise: 20   # %, how much the clock's speed varies from one trial to the next
  pulse_rate: 2     # pulses/s at normal speed (slowed down so you can watch each pulse)
  press_rate: 2     # presses/s once the mouse starts pressing
  time_scale: 4     # simulated seconds per real second
  seed: 33          # same seed, same trials every time

sliders:
  - { param: target, label: "Target interval", min: 6, max: 24, step: 1, unit: "s" }
  - { param: clock_speed, label: "Clock speed", min: 50, max: 150, step: 5, unit: "%" }
  - { param: clock_noise, label: "Clock noise", min: 0, max: 50, step: 5, unit: "%" }

canvases:
  - { name: clock, label: "This trial: the clock" }
  - { name: trials, label: "Every trial so far" }

# Each preset starts from the defaults and changes only what it lists. key = keyboard key.
presets:
  - { key: 1, label: "Normal", params: { clock_speed: 100, clock_noise: 20 } }
  - { key: 2, label: "More dopamine", params: { clock_speed: 130 } }
  - { key: 3, label: "Dopamine depleted", params: { clock_noise: 45 } }

runSheet:
  - "Press **1** (normal) and let it run for a dozen trials. Point at the left: the pacemaker ticks, the accumulator fills, and the mouse starts pressing two-thirds of the way to the count it remembers. On the right, each trial is a burst of red, but the average ramps up toward 12 s. Ask: *why doesn't every trial start at the same moment?* Then slide *Target interval* to 24: the new ramp is twice as wide as the grey 12 s one (the **scalar property**)."
  - "Press **2** (more dopamine: the clock runs 30% fast). The remembered count arrives early, so pressing starts early; the grey line is the normal run. Ask: *the clock is wrong, so why does food still come at 12 s?*"
  - "Press **3** (dopamine depleted: a much noisier clock). Some trials start very early, some wait past 12 s, and the average flattens, like Kim et al.'s mice. Ask: *what would you need to fix?* Then tell them: stimulating frontal D1 neurons at 2 Hz brought the ramp back. Press **1** to show what that looks like."
---

How do animals know when a few seconds have passed? A classic answer is the
**pacemaker–accumulator** clock of **scalar expectancy theory**: a pacemaker sends out pulses, an
accumulator counts them, and the animal compares the count with the count it remembers from
earlier trials. Drugs that boost dopamine make animals act early, as if the clock ran fast, and
drugs that block it do the reverse (Meck and colleagues' 2008 review, week 8). In Kim et al. (2017),
mice timed a 12-second **fixed interval**: the first response after 12 s earns a sugar pellet.

- **Left, the clock:** the pacemaker flashes with each pulse and the accumulator fills one notch
  per pulse. The dashed line is the **remembered count**, the pulses that 12 s took in training.
  The mouse starts pressing (red) when the count gets two-thirds of the way there, and the first
  press after 12 s brings food. The strip at the bottom is this trial's timeline.
- **Right, every trial:** each row is one trial, with a red dot per press. Below it, the average
  presses per second at each moment of the trial. Each trial is silence and then steady pressing,
  but the start moves around, so the average **ramps** up toward 12 s. The grey line is the run
  before this one, for comparison.
- **The model:** the clock runs a little faster or slower on each trial (*Clock noise*). A fast
  clock reaches the count early, and the error grows with the interval: double the interval and the
  spread doubles. This is the **scalar property**. The readout shows it: the spread stays about the
  same percentage of the start time, whatever the target or the clock's speed.
- **More dopamine** speeds the clock up by 30%. The remembered count arrives early, so pressing
  starts early. Food still comes at 12 s, so the extra presses are wasted. A *Clock speed* below
  100% shows the opposite, as with dopamine-blocking drugs.
- **Dopamine depleted** makes the clock much less reliable. Some trials start very early and some
  wait past 12 s, so the average flattens: less control over when to act. Kim et al. saw this
  flattening after destroying many dopamine neurons in the VTA (the midbrain area that sends
  dopamine to frontal cortex) with the toxin 6-OHDA. The mice didn't respond less overall, just
  less well timed. Stimulating frontal neurons that carry **D1** dopamine receptors at a slow 2 Hz
  rhythm (but not at 20 Hz) made up for it, bringing the timing back towards normal (press 1 to
  see what that looks like). In mice with normal dopamine it made no difference.

The pacemaker–accumulator is one influential model, not settled fact: nobody has found the
pacemaker. Genovesio et al. (2009) and Mita et al. (2009) recorded neurons in monkeys' frontal
and supplementary motor areas whose firing tracks durations and elapsed time, rising steadily or
peaking at particular moments, and Kim et al.'s stimulation made frontal neurons' ramps stronger.
So newer models read time from how a whole population's activity changes, not from a pulse
count. The pulses here are also slowed down so you can watch them.
