/**
 * Seeded pseudo-random numbers (mulberry32), so a mission and its tests can be replayed exactly.
 */
export class Random {
  state: number // advances on every draw; read and set to carry a mission over to another computer

  /**
   * Starts the sequence.
   * @param seed Any integer; the same seed always gives the same sequence.
   */
  constructor(seed: number) {
    this.state = seed >>> 0
  }

  /**
   * A number in [0, 1).
   */
  next(): number {
    this.state = (this.state + 0x6D2B79F5) >>> 0
    let mixed = this.state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }

  /**
   * True with the given probability.
   * @param probability From 0 (never) to 1 (always).
   */
  chance(probability: number): boolean {
    return this.next() < probability
  }

  /**
   * A whole number between two bounds, both included.
   * @param min The smallest possible result.
   * @param max The largest possible result.
   */
  integer(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1))
  }

  /**
   * One item of a list, or undefined when the list is empty.
   * @param items The list to draw from.
   */
  pick<T>(items: readonly T[]): T | undefined {
    return items[Math.floor(this.next() * items.length)]
  }
}
