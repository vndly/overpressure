/**
 * The pressure hull: its strength, the leaks in it and the water they let into each room.
 */
import type {Balance} from '@/game/balance'
import {ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'

/** An open seam letting water into a room */
export interface Leak {
  id: number // unique within the mission
  room: RoomId // where it is welded shut
  size: number // how wide the breach is, from 0 (shut) to 1 (the largest); welding shrinks it
}

/**
 * Hull strength, open leaks and the water in each room. The hull weakens below the depth limit and in collisions;
 * each leak fills its own room, faster the larger it is, and the water stays there until it is pumped out of that
 * room. Every room's water together is the flood level; at 100 the boat is lost.
 */
export class Hull {
  strength = 100 // from 0 (crushed) to 100
  water: Record<RoomId, number> = {
    control: 0,
    pilot: 0,
    engine: 0,
    maintenance: 0,
    mining: 0,
    damage: 0,
  } // water standing in each room, on the flood level's scale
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

  /** Water aboard, from 0 to 100: every room's water together */
  get flood(): number {
    return ROOMS_BOW_TO_STERN.reduce((total, room) => total + this.water[room], 0)
  }

  /** Tonnes of water aboard */
  get waterMass(): number {
    return (this.flood / 100) * this.balance.waterMassAtFull
  }

  /** Tonnes of water standing in each room */
  get waterMasses(): Record<RoomId, number> {
    return {
      control: this.waterMassIn('control'),
      pilot: this.waterMassIn('pilot'),
      engine: this.waterMassIn('engine'),
      maintenance: this.waterMassIn('maintenance'),
      mining: this.waterMassIn('mining'),
      damage: this.waterMassIn('damage'),
    }
  }

  /**
   * Tonnes of water standing in one room.
   * @param room The room.
   */
  waterMassIn(room: RoomId): number {
    return (this.water[room] / 100) * this.balance.waterMassAtFull
  }

  /**
   * Weakens the hull.
   * @param amount Strength lost.
   */
  damage(amount: number): void {
    this.strength = Math.max(0, this.strength - amount)
  }

  /**
   * Opens a leak, held between the smallest breach and the largest.
   * @param room The room the water comes in.
   * @param size How wide the breach is, where 1 is the largest; the largest unless told.
   */
  openLeak(room: RoomId, size = 1): Leak {
    const leak: Leak = {
      id: this.nextLeakId++,
      room: room,
      size: this.breachSize(size),
    }
    this.leaks.push(leak)
    return leak
  }

  /**
   * Welds a leak for one step, shrinking it, slower the deeper the water in its room. Returns true when the leak is
   * sealed and gone.
   * @param leakId The leak being welded.
   * @param seconds The length of the step.
   */
  weld(leakId: number, seconds: number): boolean {
    const leak = this.leaks.find((candidate) => candidate.id === leakId)
    if (leak === undefined) {
      return false
    }
    // Welding never stops, but at the half-speed water level it goes at half speed
    leak.size -= seconds / (this.balance.weldSeconds * (1 + this.water[leak.room] / this.balance.weldHalfSpeedWater))
    if (leak.size > 0) {
      return false
    }
    this.leaks = this.leaks.filter((candidate) => candidate.id !== leakId)
    return true
  }

  /**
   * Pumps water out of one room for one step.
   * @param room The room the pump is in.
   * @param seconds The length of the step.
   */
  pump(room: RoomId, seconds: number): void {
    this.water[room] = Math.max(0, this.water[room] - this.balance.pumpPerSecond * seconds)
  }

  /**
   * Lets water into each leak's room for one step, until the boat is full, and weakens the hull while it is
   * below the depth limit. Returns the size of the seam the depth opened this step, larger the farther below the
   * limit, or null when none opened; the caller decides where it opens.
   * @param seconds The length of the step.
   * @param depth The boat's depth in metres.
   * @param leakRoll A number in [0, 1) drawn for this step's chance of a seam opening.
   */
  step(seconds: number, depth: number, leakRoll: number): number | null {
    for (const leak of this.leaks) {
      const inflow = this.balance.floodPerLeakPerSecond * leak.size * seconds
      this.water[leak.room] += Math.max(0, Math.min(inflow, 100 - this.flood))
    }
    const below = depth - this.balance.depthLimit
    if (below <= 0) {
      return null
    }
    this.damage((this.balance.depthDamagePerSecond + below * this.balance.depthDamagePerMetre) * seconds)
    if (leakRoll >= this.balance.depthLeakChancePerSecond * seconds) {
      return null
    }
    return this.breachSize(below / this.balance.depthLeakFullSizeBelow)
  }

  /**
   * A breach size held between the smallest breach and the largest.
   * @param size The size asked for, where 1 is the largest.
   */
  private breachSize(size: number): number {
    return Math.min(1, Math.max(this.balance.smallestLeakSize, size))
  }
}
