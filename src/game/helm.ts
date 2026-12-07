/**
 * The helm's two levers: thrust (ahead and astern) and ballast (how full the tanks are).
 */

/**
 * The levers the pilot sets, the thrust the hydraulics have actually moved to and the water really in the tanks.
 * Levers stay where they are set, so the boat keeps its course and its ballast while the pilot is elsewhere.
 */
export class Helm {
  thrust = 0 // where the thrust lever is set, from -1 (full astern) to 1 (full ahead)
  ballast: number // where the ballast lever is set: how full the tanks should be, from 0 (empty) to 1 (full)
  actualThrust = 0 // where the hydraulics have got the thrust to
  actualBallast: number // how full the tanks really are, from 0 (empty) to 1 (full)

  /**
   * Starts stopped, with the tanks at a fill and the ballast lever set to it.
   * @param ballast How full the tanks are, from 0 to 1.
   */
  constructor(ballast: number) {
    this.ballast = ballast
    this.actualBallast = ballast
  }

  /**
   * Sets the thrust lever.
   * @param value From -1 (full astern) to 1 (full ahead); clamped.
   */
  setThrust(value: number): void {
    this.thrust = Math.min(1, Math.max(-1, value))
  }

  /**
   * Sets the ballast lever.
   * @param value How full the tanks should be, from 0 (empty) to 1 (full); clamped.
   */
  setBallast(value: number): void {
    this.ballast = Math.min(1, Math.max(0, value))
  }

  /**
   * Moves the thrust towards its lever and the tanks towards theirs for one step. Returns true while either moved,
   * which is when the hydraulics are being used.
   * @param seconds The length of the step.
   * @param leverSpeed How far the thrust can move in one second.
   * @param tankSpeed What share of the tanks can fill or empty in one second.
   * @param canBlow Whether the tanks may empty: blowing them takes power, flooding them doesn't.
   */
  step(seconds: number, leverSpeed: number, tankSpeed: number, canBlow: boolean): boolean {
    const thrustBefore = this.actualThrust
    const ballastBefore = this.actualBallast
    this.actualThrust = Helm.approach(this.actualThrust, this.thrust, leverSpeed * seconds)
    const ballastTarget = canBlow ? this.ballast : Math.max(this.ballast, this.actualBallast)
    this.actualBallast = Helm.approach(this.actualBallast, ballastTarget, tankSpeed * seconds)
    return this.actualThrust !== thrustBefore || this.actualBallast !== ballastBefore
  }

  /**
   * Moves a value towards a target by at most a given amount.
   * @param value Where it is.
   * @param target Where it should get to.
   * @param reach The most it may move.
   */
  private static approach(value: number, target: number, reach: number): number {
    if (Math.abs(target - value) <= reach) {
      return target
    }
    return value + Math.sign(target - value) * reach
  }
}
