/**
 * Fires aboard: where they burn, how big they have grown, and how they are put out.
 */
import type {Balance} from '@/game/balance'
import {ROOMS_BOW_TO_STERN, type RoomId} from '@/game/catalog'
import type {Random} from '@/game/random'

/** A fire burning in a room */
export interface Fire {
  id: number // unique within the mission
  room: RoomId // where it burns
  size: number // from 0 (out) to 1 (fully grown)
}

const SMOKE_TIME_CONSTANTS = 3 // a smoke time spans this many time constants: by its end the smoke is within 5% of its fire
const LAST_WISPS = 0.01 // smoke thinner than this, with its fire out, is gone: too faint to see

/**
 * Every fire aboard. A fire grows while left alone, burns oxygen in proportion to its size, and once
 * fully grown may spread to a neighbouring room; the extinguisher shrinks it until it goes out. Each room's smoke
 * follows its fire's size, thickening over the build time and clearing over the clear time once the fire is out.
 */
export class FireWatch {
  fires: Fire[] = [] // burning fires, oldest first
  smoke: Record<RoomId, number> = {
    control: 0,
    pilot: 0,
    engine: 0,
    maintenance: 0,
    mining: 0,
    damage: 0,
  } // smoke in each room, from 0 (clear) to 1 (as thick as a fully grown fire makes it)
  nextFireId = 1 // the id the next fire gets
  private readonly balance: Balance // the mission's balance values

  /**
   * Starts with no fires.
   * @param balance The mission's balance values.
   */
  constructor(balance: Balance) {
    this.balance = balance
  }

  /** The sizes of every fire added up, where 1 is one fully grown fire */
  get totalSize(): number {
    return this.fires.reduce((sum, fire) => sum + fire.size, 0)
  }

  /**
   * Starts a fire in a room, or feeds the one already burning there. Returns the room's fire.
   * @param room The room that catches fire.
   */
  ignite(room: RoomId): Fire {
    const burning = this.fires.find((fire) => fire.room === room)
    if (burning !== undefined) {
      burning.size = Math.min(1, burning.size + this.balance.fireStartIntensity)
      return burning
    }
    const fire: Fire = {
      id: this.nextFireId++,
      room: room,
      size: this.balance.fireStartIntensity,
    }
    this.fires.push(fire)
    return fire
  }

  /**
   * Grows every fire for one step and lets fully grown ones spread. Returns the rooms that newly caught fire.
   * @param seconds The length of the step.
   * @param random Decides whether and where a fire spreads; with none, no fire spreads, as on a computer that leaves
   * that to the host's.
   * @param growthShare The share of their normal growth the fires make, less when starved of air; their spread is
   * left alone.
   */
  step(seconds: number, random: Random | null, growthShare = 1): RoomId[] {
    const spreadTo: RoomId[] = []
    for (const fire of [...this.fires]) {
      fire.size = Math.min(1, fire.size + this.balance.fireGrowthPerSecond * growthShare * seconds)
      if (random === null || fire.size < 1 || !random.chance(this.balance.fireSpreadChancePerSecond * seconds)) {
        continue
      }
      const index = ROOMS_BOW_TO_STERN.indexOf(fire.room)
      const neighbours = [
        ROOMS_BOW_TO_STERN[index - 1],
        ROOMS_BOW_TO_STERN[index + 1],
      ].filter((room): room is RoomId => room !== undefined && !this.fires.some((other) => other.room === room))
      const room = random.pick(neighbours)
      if (room !== undefined) {
        this.ignite(room)
        spreadTo.push(room)
      }
    }
    this.settleSmoke(seconds)
    return spreadTo
  }

  /**
   * Moves each room's smoke towards its fire's size for one step: up over the build time, down over the clear time.
   * @param seconds The length of the step.
   */
  private settleSmoke(seconds: number): void {
    for (const room of ROOMS_BOW_TO_STERN) {
      const target = this.fires.find((fire) => fire.room === room)?.size ?? 0
      const current = this.smoke[room]
      const smokeSeconds = target > current ? this.balance.smokeBuildSeconds : this.balance.smokeClearSeconds
      const settled = target + (current - target) * Math.exp(-seconds * SMOKE_TIME_CONSTANTS / smokeSeconds)
      // The last wisps of a fire that is out vanish rather than thin out forever
      this.smoke[room] = target === 0 && settled < LAST_WISPS ? 0 : settled
    }
  }

  /**
   * Sprays a fire for one step. Returns true when it is out and gone.
   * @param fireId The fire being sprayed.
   * @param seconds The length of the step.
   */
  extinguish(fireId: number, seconds: number): boolean {
    const fire = this.fires.find((candidate) => candidate.id === fireId)
    if (fire === undefined) {
      return false
    }
    fire.size -= this.balance.extinguishPerSecond * seconds
    if (fire.size > 0) {
      return false
    }
    this.fires = this.fires.filter((candidate) => candidate.id !== fireId)
    return true
  }
}
