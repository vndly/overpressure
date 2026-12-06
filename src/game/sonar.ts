/**
 * The active sonar: pings, and the returns they leave on the scope.
 */
import type {Balance} from '@/game/balance'
import type {MissionMap, Point} from '@/game/mission_map'

/** What sent a return back */
export type ReturnKind = 'rock' | 'mine' | 'deposit'

/** One echo on the scope */
export interface SonarReturn extends Point {
  kind: ReturnKind // what echoed
  appearsAt: number // mission time at which the ping's ring reaches it and it lights up
}

/** Where and when the last ping went out */
export interface Ping extends Point {
  time: number // mission time it went out
}

/**
 * Sends pings that light up rock faces, mines and deposits in range for a few seconds.
 * Each ping costs a burst of energy and the sonar needs a moment before the next.
 */
export class Sonar {
  cooldown = 0 // seconds before the sonar can ping again
  burstSeconds = 0 // seconds left of the last ping's energy burst
  lastPing: Ping | null = null // the latest ping, for drawing its ring
  returns: SonarReturn[] = [] // echoes still glowing or about to light up
  private readonly balance: Balance // the mission's balance values

  /**
   * Starts ready to ping.
   * @param balance The mission's balance values.
   */
  constructor(balance: Balance) {
    this.balance = balance
  }

  /** Whether a ping can go out now */
  get ready(): boolean {
    return this.cooldown <= 0
  }

  /**
   * Sends a ping from a point: every rock face, mine and deposit in range echoes once the ring reaches it.
   * The caller has paid for it.
   * @param time The mission time.
   * @param origin Where the boat is.
   * @param map The seabed.
   * @param mines Mines still in the water.
   * @param deposits Deposits still on the seabed.
   */
  ping(time: number, origin: Point, map: MissionMap, mines: readonly Point[], deposits: readonly Point[]): void {
    this.cooldown = this.balance.sonarCooldown
    this.burstSeconds = this.balance.sonarPingSeconds
    this.lastPing = {
      x: origin.x,
      y: origin.y,
      time: time,
    }
    const echoes: SonarReturn[] = []
    const add = (point: Point, kind: ReturnKind): void => {
      const distance = Math.hypot(point.x - origin.x, point.y - origin.y)
      if (distance <= this.balance.sonarRange) {
        echoes.push({
          x: point.x,
          y: point.y,
          kind: kind,
          appearsAt: time + distance / this.balance.sonarRingSpeed,
        })
      }
    }
    map.rockFaces.forEach((face) => add(face, 'rock'))
    mines.forEach((mine) => add(mine, 'mine'))
    deposits.forEach((deposit) => add(deposit, 'deposit'))
    this.returns = [
      ...this.returns,
      ...echoes,
    ]
  }

  /**
   * Counts down the cooldown and burst, and drops faded returns.
   * @param seconds The length of the step.
   * @param time The mission time after the step.
   */
  step(seconds: number, time: number): void {
    this.cooldown = Math.max(0, this.cooldown - seconds)
    this.burstSeconds = Math.max(0, this.burstSeconds - seconds)
    if (this.returns.length > 0) {
      this.returns = this.returns.filter((echo) => time - echo.appearsAt < this.balance.sonarFadeSeconds)
    }
  }
}
