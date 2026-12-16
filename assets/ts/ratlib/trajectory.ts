// The rat's path: a smooth random walk that turns away from walls.
// Like RatInABox's Agent: speed and turning rate each drift randomly (Ornstein-Uhlenbeck),
// and the rat steers away from a wall as it gets close. Simplified: speed is kept positive
// by clamping instead of RatInABox's Rayleigh transform.

import { type Arena, wallsFrom } from "./arena";
import type { Rng } from "./rng";

export interface Motion {
  /** Mean running speed, m/s (RatInABox speed_mean 0.08). */
  speedMean: number;
  /** How much the speed varies, m/s. */
  speedStd: number;
  /** How long a speed lasts, s (RatInABox speed_coherence_time 0.7). */
  speedTau: number;
  /** How hard it turns, rad/s (RatInABox rotational_velocity_std 120 deg/s). */
  turnStd: number;
  /** How long a turn lasts, s (RatInABox rotational_velocity_coherence_time 0.08). */
  turnTau: number;
  /** Start turning away this close to a wall, m (RatInABox wall_repel_distance 0.1). */
  wallRange: number;
}

export const defaultMotion: Motion = {
  speedMean: 0.15,
  speedStd: 0.06,
  speedTau: 0.7,
  turnStd: (120 * Math.PI) / 180,
  turnTau: 0.08,
  wallRange: 0.1,
};

export interface Rat {
  x: number;
  y: number;
  /** Direction of travel, radians (0 = east, counter-clockwise). */
  heading: number;
  speed: number;
  /** Rotational velocity, rad/s. */
  turn: number;
}

/** A rat at a random spot, facing a random way. */
export function startRat(arena: Arena, motion: Motion, rng: Rng): Rat {
  const m = motion.wallRange;
  return {
    x: rng.uniform(m, arena.width - m),
    y: rng.uniform(m, arena.height - m),
    heading: rng.uniform(0, 2 * Math.PI),
    speed: motion.speedMean,
    turn: 0,
  };
}

/** One Ornstein-Uhlenbeck step: drift back toward `mean` and add noise of size `std`. */
function ou(x: number, mean: number, std: number, tau: number, dt: number, rng: Rng): number {
  return x + ((mean - x) * dt) / tau + std * Math.sqrt((2 * dt) / tau) * rng.normal();
}

/** How sharply the rat turns away from walls. 3 spreads its time evenly over the box. */
const WALL_TURN = 3;

/** Moves the rat forward by dt seconds. */
export function stepRat(rat: Rat, arena: Arena, motion: Motion, rng: Rng, dt: number): void {
  rat.turn = ou(rat.turn, 0, motion.turnStd, motion.turnTau, dt, rng);
  rat.speed = Math.max(0.2 * motion.speedMean, ou(rat.speed, motion.speedMean, motion.speedStd, motion.speedTau, dt, rng));
  rat.heading += rat.turn * dt;

  // Near a wall: turn back toward the middle the short way round, harder the closer it is
  // and the more it faces the wall. Running alongside a wall still bends away from it.
  for (const wall of wallsFrom(arena, rat.x, rat.y)) {
    if (wall.distance >= motion.wallRange) continue;
    const hx = Math.cos(rat.heading);
    const hy = Math.sin(rat.heading);
    const facing = (1 - (hx * wall.nx + hy * wall.ny)) / 2; // 1 facing the wall, 0 facing away
    const closeness = 1 - wall.distance / motion.wallRange;
    const side = hx * wall.ny - hy * wall.nx >= 0 ? 1 : -1;
    rat.heading += side * facing * closeness * (rat.speed / motion.wallRange) * WALL_TURN * dt;
  }

  rat.x += rat.speed * Math.cos(rat.heading) * dt;
  rat.y += rat.speed * Math.sin(rat.heading) * dt;
  bounce(rat, arena);
}

/** Backstop: if the rat still crosses a wall, reflect it back in. */
function bounce(rat: Rat, arena: Arena): void {
  if (rat.x < 0) { rat.x = -rat.x; rat.heading = Math.PI - rat.heading; }
  if (rat.x > arena.width) { rat.x = 2 * arena.width - rat.x; rat.heading = Math.PI - rat.heading; }
  if (rat.y < 0) { rat.y = -rat.y; rat.heading = -rat.heading; }
  if (rat.y > arena.height) { rat.y = 2 * arena.height - rat.y; rat.heading = -rat.heading; }
}
