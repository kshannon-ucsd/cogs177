// The rat's path, a smooth random walk that turns away from walls. As in RatInABox's Agent, speed
// and turning rate each drift randomly as Ornstein-Uhlenbeck processes, and the rat steers away
// from a wall as it gets close. RatInABox keeps speed positive with a Rayleigh transform, and this
// simpler version clamps it instead.

import { type Arena, wallsFrom } from "./arena";
import type { Rng } from "./rng";

export interface Motion {
  /** Mean running speed in m/s. RatInABox's speed_mean defaults to 0.08. */
  speedMean: number;
  /** How much the speed varies, in m/s. */
  speedStd: number;
  /** How long a speed lasts, in seconds. RatInABox's speed_coherence_time defaults to 0.7. */
  speedTau: number;
  /** How hard the rat turns, in rad/s. RatInABox's rotational_velocity_std defaults to 120 deg/s. */
  turnStd: number;
  /** How long a turn lasts, in seconds. RatInABox's rotational_velocity_coherence_time defaults to 0.08. */
  turnTau: number;
  /** The rat starts turning away when it's this close to a wall, in meters. RatInABox's wall_repel_distance defaults to 0.1. */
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
  /** Direction of travel in radians. 0 points east, and angles increase counter-clockwise. */
  heading: number;
  speed: number;
  /** Rotational velocity in rad/s. */
  turn: number;
}

/** Puts a rat at a random spot, facing a random direction. */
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

/** One Ornstein-Uhlenbeck step, which drifts back toward `mean` and adds noise of size `std`. */
function ou(x: number, mean: number, std: number, tau: number, dt: number, rng: Rng): number {
  return x + ((mean - x) * dt) / tau + std * Math.sqrt((2 * dt) / tau) * rng.normal();
}

/** How sharply the rat turns away from walls. A value of 3 spreads its time evenly over the box. */
const WALL_TURN = 3;

/** Moves the rat forward by dt seconds. */
export function stepRat(rat: Rat, arena: Arena, motion: Motion, rng: Rng, dt: number): void {
  rat.turn = ou(rat.turn, 0, motion.turnStd, motion.turnTau, dt, rng);
  rat.speed = Math.max(0.2 * motion.speedMean, ou(rat.speed, motion.speedMean, motion.speedStd, motion.speedTau, dt, rng));
  rat.heading += rat.turn * dt;

  // Near a wall, the rat turns back toward the middle the short way round. It turns harder the
  // closer it is and the more it faces the wall, and it still bends away when running alongside one.
  for (const wall of wallsFrom(arena, rat.x, rat.y)) {
    if (wall.distance >= motion.wallRange) continue;
    const hx = Math.cos(rat.heading);
    const hy = Math.sin(rat.heading);
    const facing = (1 - (hx * wall.nx + hy * wall.ny)) / 2; // 1 when facing the wall, 0 when facing away
    const closeness = 1 - wall.distance / motion.wallRange;
    const side = hx * wall.ny - hy * wall.nx >= 0 ? 1 : -1;
    rat.heading += side * facing * closeness * (rat.speed / motion.wallRange) * WALL_TURN * dt;
  }

  rat.x += rat.speed * Math.cos(rat.heading) * dt;
  rat.y += rat.speed * Math.sin(rat.heading) * dt;
  bounce(rat, arena);
}

/** If the rat still crosses a wall, this reflects it back inside. */
function bounce(rat: Rat, arena: Arena): void {
  if (rat.x < 0) { rat.x = -rat.x; rat.heading = Math.PI - rat.heading; }
  if (rat.x > arena.width) { rat.x = 2 * arena.width - rat.x; rat.heading = Math.PI - rat.heading; }
  if (rat.y < 0) { rat.y = -rat.y; rat.heading = -rat.heading; }
  if (rat.y > arena.height) { rat.y = 2 * arena.height - rat.y; rat.heading = -rat.heading; }
}
