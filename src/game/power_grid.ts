/**
 * The battery and the load on it: what the reactor charges, what the systems draw,
 * and when too much is drawn at once.
 */
import type {Balance} from '@/game/balance'

/**
 * Stores the reactor's energy and pays for every system's draw. An empty battery blacks out every
 * system until it recharges a little; a load above the breaker limit for too long trips a breaker.
 */
export class PowerGrid {
  battery: number // stored energy, from 0 to the battery capacity
  blackout = false // true from the moment the battery runs flat until it recharges past the restart level
  load = 0 // energy per second drawn during the last step, short bursts included
  wasted = 0 // energy per second the full battery could not store during the last step
  private overloadSeconds = 0 // how long the load has stayed above the breaker limit
  private readonly balance: Balance // the mission's balance values

  /**
   * Starts with the battery charged to its starting level.
   * @param balance The mission's balance values.
   */
  constructor(balance: Balance) {
    this.balance = balance
    this.battery = balance.batteryStart
  }

  /** Whether systems can run: the battery isn't blacked out */
  get live(): boolean {
    return !this.blackout
  }

  /** Whether the emergency lamps light the rooms: the battery is low but not flat */
  get emergencyLit(): boolean {
    return !this.blackout && this.battery < this.balance.batteryWarning
  }

  /** Whether the last step's load came near enough to the breaker limit to dip the lights; never in a blackout, where nothing draws */
  get nearOverload(): boolean {
    return this.load >= this.balance.brownoutLoadShare * this.balance.breakerLoadLimit
  }

  /**
   * Charges the battery, pays for this step's steady draw and checks the load against the breaker limit.
   * Returns true when the load has stayed above the limit long enough to trip a breaker.
   * @param seconds The length of the step.
   * @param generation Energy per second the reactor produces.
   * @param draw Energy per second the running systems draw, paid from the battery now.
   * @param burst Energy per second of short bursts already paid for, such as a sonar ping, which only count towards the load.
   */
  step(seconds: number, generation: number, draw: number, burst: number): boolean {
    const charged = this.battery + generation * seconds
    this.wasted = Math.max(0, charged - this.balance.batteryCapacity) / seconds
    this.battery = Math.min(this.balance.batteryCapacity, charged)
    if (this.blackout && this.battery >= this.balance.blackoutRecovery) {
      this.blackout = false
    }
    if (this.blackout) {
      this.load = 0
      this.overloadSeconds = 0
      return false
    }

    const cost = draw * seconds
    if (cost > this.battery) {
      this.battery = 0
      this.blackout = true
      this.load = 0
      this.overloadSeconds = 0
      return false
    }
    this.battery -= cost
    this.load = draw + burst

    if (this.load <= this.balance.breakerLoadLimit) {
      this.overloadSeconds = 0
      return false
    }
    this.overloadSeconds += seconds
    if (this.overloadSeconds < this.balance.overloadGraceSeconds) {
      return false
    }
    this.overloadSeconds = 0
    return true
  }

  /**
   * Pays for a burst of energy at once, such as a sonar ping.
   * Returns false, paying nothing, when the battery is blacked out or holds too little.
   * @param energy The energy the burst needs.
   */
  spend(energy: number): boolean {
    if (this.blackout || this.battery < energy) {
      return false
    }
    this.battery -= energy
    return true
  }
}
