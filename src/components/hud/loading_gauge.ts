/**
 * How the loading screen's bar moves. Painting only tells when a whole room is done, so the bar follows an estimate
 * (the rooms done, plus a creep into the room under way) on a critically damped spring that never moves backwards: a
 * room finishing early speeds the bar up rather than making it jump.
 */

const CATCH_UP = 4 // the spring's stiffness, in radians a second: how quickly the bar closes in on the estimate
const FINISH_CATCH_UP = 10 // the stiffness once every room is done, so the bar runs out to the end in about half a second
const CREEP = 0.8 // how far into the share of the room under way the estimate creeps before that room is done
const CREEP_SECONDS = 1 // the time the creep takes to cover about two thirds of that way
const STEP_SECONDS = 1 / 240 // the longest step the spring is moved in, so a slow frame can't shake it
const FULL = 0.998 // a bar this far along counts as full, and is shown full

/** The bar's place and speed */
export interface GaugeMotion {
  position: number // how much of the bar is filled, from 0 to 1
  velocity: number // how fast it fills, in bars a second; never below 0
}

/**
 * How much of the load is likely done: the rooms done, plus a creep into the room under way that slows as it nears
 * most of that room's share, never reaching it.
 * @param roomsDone The rooms whose wear is painted.
 * @param rooms Every room to paint.
 * @param secondsIntoRoom How long the room under way has been painting.
 * @returns From 0 to 1; 1 once every room is done.
 */
export function estimateLoaded(roomsDone: number, rooms: number, secondsIntoRoom: number): number {
  if (roomsDone >= rooms) {
    return 1
  }
  return (roomsDone + CREEP * (1 - Math.exp(-Math.max(0, secondsIntoRoom) / CREEP_SECONDS))) / rooms
}

/**
 * Moves the bar towards the estimate on a critically damped spring, stiffer once every room is done. The bar never
 * moves backwards nor past the end, and shows full once it is nearly there.
 * @param motion The bar's place and speed.
 * @param estimate Where the bar is headed, from 0 to 1.
 * @param seconds The time gone since the last move.
 * @returns The bar's new place and speed.
 */
export function followEstimate(motion: GaugeMotion, estimate: number, seconds: number): GaugeMotion {
  const stiffness = estimate >= 1 ? FINISH_CATCH_UP : CATCH_UP
  let position = motion.position
  let velocity = motion.velocity
  let left = Math.max(0, seconds)
  while (left > 0 && position < 1) {
    const step = Math.min(STEP_SECONDS, left)
    velocity = Math.max(0, velocity + (stiffness * stiffness * (estimate - position) - 2 * stiffness * velocity) * step)
    position = Math.min(1, position + velocity * step)
    left -= step
  }
  if (estimate >= 1 && position >= FULL) {
    return {
      position: 1,
      velocity: 0,
    }
  }
  return {
    position: position,
    velocity: position >= 1 ? 0 : velocity,
  }
}
