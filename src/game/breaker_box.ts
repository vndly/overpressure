/**
 * The breakers of every system, and which of them have tripped.
 */
import {SYSTEM_ROOMS, type RoomId, type SystemId} from '@/game/catalog'
import type {Random} from '@/game/random'

/** A tripped breaker, waiting for its wires to be matched again */
export interface TrippedBreaker {
  system: SystemId // the system it cut off
  puzzleSeed: number // shuffles the wires of this trip's reset puzzle
}

/**
 * Tracks tripped breakers. A system with a tripped breaker gets no power until someone in its
 * room resets the breaker by matching its wires.
 */
export class BreakerBox {
  tripped: TrippedBreaker[] = [] // in the order they tripped

  /**
   * Whether a system's breaker is closed, so the system can draw power.
   * @param system The system to check.
   */
  isOn(system: SystemId): boolean {
    return !this.tripped.some((breaker) => breaker.system === system)
  }

  /**
   * Trips a system's breaker. Returns false when it had already tripped.
   * @param system The system to cut off.
   * @param random Draws the reset puzzle's seed.
   */
  trip(system: SystemId, random: Random): boolean {
    if (!this.isOn(system)) {
      return false
    }
    this.tripped.push({
      system: system,
      puzzleSeed: random.integer(1, 1_000_000),
    })
    return true
  }

  /**
   * Closes a tripped breaker again.
   * @param system The system to restore.
   */
  reset(system: SystemId): void {
    this.tripped = this.tripped.filter((breaker) => breaker.system !== system)
  }

  /**
   * The tripped breakers whose box is in a room.
   * @param room The room to look in.
   */
  trippedIn(room: RoomId): TrippedBreaker[] {
    return this.tripped.filter((breaker) => SYSTEM_ROOMS[breaker.system] === room)
  }
}
