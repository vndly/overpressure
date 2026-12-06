/**
 * The pressure hull: its strength, the leaks in it and the water they let in.
 */
import type {Balance} from '@/game/balance'
import type {RoomId} from '@/game/catalog'

/** An open seam letting water into a room */
export interface Leak {
  id: number // unique within the mission
  room: RoomId // where it is welded shut
  weldSeconds: number // welding done on it so far
}

/**
 * Hull strength, open leaks and the flood level. The hull weakens below the depth limit and in collisions;
 * leaks fill the bilge until it is pumped out; at a flood level of 100 the boat is lost.
 */
export class Hull {
  strength = 100 // from 0 (crushed) to 100
  flood = 0 // water aboard, from 0 to 100
  leaks: Leak[] = [] // open leaks, oldest first
  private nextLeakId = 1 // the id the next leak gets
  private readonly balance: Balance // the mission's balance values

  /**
   * Starts sound and dry.
   * @param balance The mission's balance values.
   */
  constructor(balance: Balance) {
    this.balance = balance
  }

  /** Tonnes of water aboard */
  get waterMass(): number {
    return (this.flood / 100) * this.balance.waterMassAtFull
  }

  /**
   * Weakens the hull.
   * @param amount Strength lost.
   */
  damage(amount: number): void {
    this.strength = Math.max(0, this.strength - amount)
  }

  /**
   * Opens a leak.
   * @param room The room the water comes in.
   */
  openLeak(room: RoomId): Leak {
    const leak: Leak = {
      id: this.nextLeakId++,
      room: room,
      weldSeconds: 0,
    }
    this.leaks.push(leak)
    return leak
  }

  /**
   * Welds a leak for one step. Returns true when the leak is sealed and gone.
   * @param leakId The leak being welded.
   * @param seconds The length of the step.
   */
  weld(leakId: number, seconds: number): boolean {
    const leak = this.leaks.find((candidate) => candidate.id === leakId)
    if (leak === undefined) {
      return false
    }
    leak.weldSeconds += seconds
    if (leak.weldSeconds < this.balance.weldSeconds) {
      return false
    }
    this.leaks = this.leaks.filter((candidate) => candidate.id !== leakId)
    return true
  }

  /**
   * Pumps water out of the bilge.
   * @param strokes Strokes of the bilge pump, where 1 is one full stroke.
   */
  pump(strokes: number): void {
    this.flood = Math.max(0, this.flood - strokes * this.balance.pumpPerStroke)
  }

  /**
   * Lets water in through every open leak for one step, and weakens the hull while it is below the
   * depth limit. Returns true when the depth opened a new seam this step; the caller decides where.
   * @param seconds The length of the step.
   * @param depth The boat's depth in metres.
   * @param leakRoll A number in [0, 1) drawn for this step's chance of a seam opening.
   */
  step(seconds: number, depth: number, leakRoll: number): boolean {
    this.flood = Math.min(100, this.flood + this.leaks.length * this.balance.floodPerLeakPerSecond * seconds)
    const below = depth - this.balance.depthLimit
    if (below <= 0) {
      return false
    }
    this.damage((this.balance.depthDamagePerSecond + below * this.balance.depthDamagePerMetre) * seconds)
    return leakRoll < this.balance.depthLeakChancePerSecond * seconds
  }
}
